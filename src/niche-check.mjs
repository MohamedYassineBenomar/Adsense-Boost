#!/usr/bin/env node
// Crowding check for a niche idea, before buying a domain.
// Give it the obvious .com names for the idea. It reports which are registered, when,
// and whether they already host a live site with AdSense code.
//
//   npm run niche -- materialtally sqftmath tapeandtally
//   npm run niche -- --file names.txt            (one or more names per line, # starts a comment)
//   npm run niche -- --json name1 name2 > out.json
//   npm run niche -- --no-probe name1 name2      (registry lookup only, much faster)
//
// Registration data comes from the .com registry (Verisign RDAP). Needs `curl`.
import fs from 'node:fs';
import { execFile } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';
const PARKED = /domain is for sale|buy this domain|steht zum verkauf|parked domain|coming soon|under construction/i;

const curl = (args, timeout = 40000) =>
  new Promise((resolve) => {
    execFile('curl', ['-s', ...args], { timeout, maxBuffer: 8 * 1024 * 1024 }, (err, stdout) => resolve(err ? '' : String(stdout)));
  });

/** Registration date (YYYY-MM-DD) from a Verisign RDAP response body, or null. */
export function registrationDate(body) {
  try {
    const event = (JSON.parse(body).events || []).find((e) => e.eventAction === 'registration');
    return event ? String(event.eventDate).slice(0, 10) : null;
  } catch {
    return null;
  }
}

/** What a home page tells us: title, AdSense code, parked or not. */
export function readHomePage(html) {
  const title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '';
  return {
    title: title.replace(/\s+/g, ' ').trim().slice(0, 100),
    adsense: /adsbygoogle|ca-pub-\d{16}/.test(html),
    parked: PARKED.test(html.slice(0, 20000)),
  };
}

async function lookup(name, probe) {
  const out = await curl(['--max-time', '20', '-w', '\n%{http_code}', `https://rdap.verisign.com/com/v1/domain/${name}.com`]);
  const cut = out.lastIndexOf('\n');
  const code = out.slice(cut + 1).trim();
  if (code === '404') return { name, status: 'free' };
  if (code !== '200') return { name, status: 'unknown' };
  const row = { name, status: 'registered', registered: registrationDate(out.slice(0, cut)) };
  if (!probe) return row;
  const res = await curl(['-L', '--max-time', '25', '-A', UA, '-w', '\n%{http_code}', `https://${name}.com/`]);
  const end = res.lastIndexOf('\n');
  const html = res.slice(0, Math.max(end, 0));
  const http = Number(res.slice(end + 1)) || 0;
  // An error page (blocked, rate-limited, login wall) or a near-empty page tells us nothing.
  if (http < 200 || http > 299 || html.length < 500) return { ...row, live: false, http };
  const page = readHomePage(html);
  const sitemap = await curl(['-L', '--max-time', '20', '-A', UA, `https://${name}.com/sitemap.xml`]);
  return { ...row, live: !page.parked, ...page, sitemapUrls: (sitemap.match(/<loc>/g) || []).length };
}

/** Totals for a list of lookup rows. `now` is a Date. */
export function summarize(rows, now = new Date()) {
  const yearAgo = new Date(now);
  yearAgo.setUTCFullYear(yearAgo.getUTCFullYear() - 1);
  const since = yearAgo.toISOString().slice(0, 10);
  const registered = rows.filter((r) => r.status === 'registered');
  return {
    names: rows.length,
    registered: registered.length,
    free: rows.filter((r) => r.status === 'free').length,
    registeredLast12Months: registered.filter((r) => r.registered && r.registered >= since).length,
    liveSites: registered.filter((r) => r.live).length,
    withAdSenseCode: registered.filter((r) => r.live && r.adsense).length,
  };
}

async function pool(items, size, fn) {
  const results = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: size }, async () => {
      while (next < items.length) {
        const i = next++;
        results[i] = await fn(items[i]);
      }
    })
  );
  return results;
}

async function main() {
  const argv = process.argv.slice(2);
  const json = argv.includes('--json');
  const probe = !argv.includes('--no-probe');
  const fileAt = argv.indexOf('--file');
  let names = argv.filter((a, i) => !a.startsWith('--') && i !== fileAt + 1);
  if (fileAt >= 0) {
    const text = fs.readFileSync(argv[fileAt + 1], 'utf8');
    names = names.concat(text.split('\n').flatMap((line) => line.replace(/#.*/, '').trim().split(/\s+/)).filter(Boolean));
  }
  names = [...new Set(names.map((n) => n.toLowerCase().replace(/\.com$/, '')))].filter((n) => /^[a-z0-9-]+$/.test(n));
  if (!names.length) {
    console.error('Usage: npm run niche -- name1 name2 ...   (the obvious .com names for your niche idea, without ".com")');
    process.exit(1);
  }

  const rows = await pool(names, 4, (n) => lookup(n, probe));
  const totals = summarize(rows);
  if (json) {
    console.log(JSON.stringify({ checked: new Date().toISOString().slice(0, 10), totals, rows }, null, 2));
    return;
  }

  const order = (r) => (r.status === 'registered' ? r.registered || '' : 'zzzz');
  for (const r of [...rows].sort((a, b) => order(a).localeCompare(order(b)))) {
    if (r.status !== 'registered') {
      console.log(`${r.status.toUpperCase().padEnd(11)} ${r.name}.com`);
      continue;
    }
    const site = !probe ? '' : r.live ? `live${r.adsense ? ', AdSense code' : ''}${r.sitemapUrls ? `, ${r.sitemapUrls} URLs in sitemap` : ''} · ${r.title}` : 'no live site';
    console.log(`${(r.registered || '?').padEnd(11)} ${(r.name + '.com').padEnd(32)} ${site}`);
  }
  console.log(`\n${totals.names} names: ${totals.registered} registered (${totals.registeredLast12Months} in the last 12 months), ${totals.free} free.`);
  if (probe) console.log(`${totals.liveSites} host a live site, ${totals.withAdSenseCode} of them with AdSense code.`);
  console.log('Many recent registrations with live sites means the idea is already being copied. Read a few of the sites before you decide.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}

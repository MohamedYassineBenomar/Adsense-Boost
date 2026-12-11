// After a production build on Cloudflare Pages: keep each lawn page's sitemap date until what the page
// says really changes, and send the changed URLs to IndexNow (Bing, Yandex, Naver, Seznam and others).
//
// The build writes dist/fingerprints.json (a hash of each page's dates and statuses). This script fetches
// the same file from the live site, which is the previous build, and compares:
//   - unchanged page: it keeps its earlier sitemap date
//   - changed or new page: today's date, and its URL goes to IndexNow
//   - page that is gone (removed or moved, see public/_redirects): its URL goes to IndexNow too, so the
//     search engines come back, find the 404 or the redirect and drop the old address sooner
// Pings go out only from Cloudflare builds of the production branch (indexNow.productionBranch in
// site.config.json). The key is public by design and is served at /<key>.txt.
// This step never fails the build: any problem is logged and the deploy goes ahead.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadConfig } from './lib/config.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const INDEXNOW = 'https://api.indexnow.org/indexnow';

/** Merge this build's fingerprints with the previous build's: unchanged pages keep their date. */
export function merge(current, previous, today) {
  const pages = {};
  const changed = [];
  for (const [p, cur] of Object.entries(current.pages)) {
    const old = previous?.pages?.[p];
    const same = Boolean(old && old.h === cur.h && old.lastmod);
    pages[p] = { ...cur, lastmod: same ? old.lastmod : today };
    if (!same) changed.push(p);
  }
  const removed = Object.keys(previous?.pages || {}).filter((p) => !current.pages[p]);
  return { pages, changed, removed };
}

/** Put each managed page's date into the sitemap; other pages keep the date the build gave them. */
export function restamp(xml, siteUrl, pages) {
  return xml.replace(/<url><loc>([^<]+)<\/loc>(?:<lastmod>[^<]*<\/lastmod>)?/g, (all, loc) => {
    const page = loc.startsWith(siteUrl) ? pages[loc.slice(siteUrl.length)] : null;
    return page?.managed ? `<url><loc>${loc}</loc><lastmod>${page.lastmod}</lastmod>` : all;
  });
}

async function main({ root = ROOT, env = process.env, log = console.log } = {}) {
  const cfg = loadConfig(root);
  const dist = path.join(root, 'dist');
  const file = path.join(dist, 'fingerprints.json');
  if (!fs.existsSync(file)) return log('freshness: no fingerprints.json, skipped');
  const current = JSON.parse(fs.readFileSync(file, 'utf8'));
  const onCloudflare = env.CF_PAGES === '1';
  const production = onCloudflare && Boolean(cfg.indexNow.productionBranch) && env.CF_PAGES_BRANCH === cfg.indexNow.productionBranch;

  let previous = null;
  let firstRun = false;
  if (onCloudflare || env.FRESHNESS_LIVE === '1') {
    try {
      const res = await fetch(`${cfg.site.url}/fingerprints.json`, { signal: AbortSignal.timeout(15000), headers: { 'user-agent': 'lawn-timing-build (static site)' } });
      if (res.ok) previous = await res.json();
      else if (res.status === 404) firstRun = true;
      else log(`freshness: live fingerprints returned HTTP ${res.status}`);
    } catch (err) {
      log(`freshness: live fingerprints unavailable (${err.message})`);
    }
  }

  const { pages, changed, removed } = merge(current, previous, current.built);
  fs.writeFileSync(file, JSON.stringify({ ...current, pages }));
  const sitemapFile = path.join(dist, 'sitemap.xml');
  fs.writeFileSync(sitemapFile, restamp(fs.readFileSync(sitemapFile, 'utf8'), cfg.site.url, pages));
  log(`freshness: ${changed.length} of ${Object.keys(pages).length} pages changed${removed.length ? `, ${removed.length} gone` : ''}${previous ? '' : ' (no earlier build to compare with)'}`);

  if (!production || !cfg.indexNow.key || !(changed.length + removed.length)) return;
  // Without the previous build's prints every page looks changed: ping all of them only on the first run.
  if (!previous && !firstRun) return log('freshness: IndexNow skipped, the previous build could not be read');
  const host = new URL(cfg.site.url).host;
  const urlList = [...changed, ...removed].map((p) => cfg.site.url + p).slice(0, 10000);
  try {
    const res = await fetch(INDEXNOW, {
      method: 'POST',
      headers: { 'content-type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ host, key: cfg.indexNow.key, keyLocation: `${cfg.site.url}/${cfg.indexNow.key}.txt`, urlList }),
      signal: AbortSignal.timeout(20000),
    });
    log(`IndexNow: sent ${urlList.length} URL(s), HTTP ${res.status}`);
  } catch (err) {
    log(`IndexNow: not sent (${err.message})`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => console.log(`freshness: skipped (${err.message})`));
}

export { main };

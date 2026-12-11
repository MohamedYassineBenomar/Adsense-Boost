#!/usr/bin/env node
// AdSense readiness audit: builds the production site, then checks config, content and output.
// Exit code 1 if anything would block approval or hurt earnings.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from './build.mjs';
import { listFiles } from './lib/util.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function audit({ root = ROOT, outDir = path.join(root, 'dist'), now = new Date() } = {}) {
  const built = build({ root, outDir, now, log: () => {} });
  const { cfg, content } = built;
  const { site, adsense } = cfg;
  const { articles, pages, drafts } = content;
  const issues = [];
  let passed = 0;
  const check = (ok, level, msg) => (ok ? passed++ : issues.push({ level, msg }));
  const rel = (f) => path.relative(root, f);

  // --- Config ---------------------------------------------------------------
  check(adsense.valid, 'error', 'adsense.client is not set. Put your publisher ID (pub- + 16 digits) in site.config.json. Find it in AdSense → Account → Settings → Account information.');
  check(/^https:\/\//.test(site.url) && !/example\.com|localhost/.test(site.url), 'error', `site.url is "${site.url}". Use your own domain over https (AdSense only approves domains you own).`);
  check(site.contactEmail && !/example\.com/.test(site.contactEmail), 'error', 'site.contactEmail is a placeholder. Use a real address you read.');
  check(site.author.name !== 'Your Name' && !/one-line credentials/.test(site.author.bio || ''), 'warn', 'site.author is still the placeholder. A real name and credentials help trust (E-E-A-T) and approval.');
  if (adsense.valid && !Object.values(adsense.units).some((u) => /^\d+$/.test(u.slot))) {
    issues.push({ level: 'info', msg: 'No manual ad units configured, so ads will come from Auto ads only. That is the right way to start; add slot IDs later to test manual placements.' });
  }
  const r = adsense.inArticle;
  check(r.minWordsBetween >= 250 && r.max <= 5, 'warn', 'In-article ad rules are aggressive (fewer than 250 words between ads, or more than 5 ads). Dense ads lower viewability and RPM, and can breach the Better Ads Standards.');

  // --- Required pages -------------------------------------------------------
  const page = (slug) => pages.find((p) => p.slug === slug);
  for (const slug of ['about', 'contact', 'privacy-policy']) check(page(slug), 'error', `Missing required page content/pages/${slug}.md.`);
  for (const slug of ['terms', 'disclaimer']) check(page(slug), 'warn', `Missing recommended page content/pages/${slug}.md.`);
  const privacy = page('privacy-policy');
  if (privacy) check(/cookie/i.test(privacy.body) && /google/i.test(privacy.body), 'error', 'The privacy policy must explain that Google and other vendors use cookies to serve ads (AdSense requirement).');

  // --- Placeholders left in published content ------------------------------
  for (const doc of [...articles, ...pages]) {
    const text = [doc.title, doc.description, doc.body, ...doc.faq.map((f) => f.q + f.a)].join('\n');
    check(!/\bTODO\b/.test(text), 'error', `${rel(doc.file)} still contains "TODO" placeholder text.`);
  }

  // --- Content volume and quality ------------------------------------------
  const n = articles.length;
  const areaPages = built?.stats?.areas || 0;
  if (areaPages) {
    // A data site: the area pages are the content; reviewers still look for real editorial pages.
    if (n < 5) issues.push({ level: 'error', msg: `${areaPages} area pages but only ${n} guide(s). Add at least 5 substantial guides that explain the timing rules, so the site isn't judged as data pages only.` });
    else passed++;
  } else if (n < 10) issues.push({ level: 'error', msg: `Only ${n} published article(s). "Low value content" is the most common rejection: publish 20–30 substantial, original pages before you apply.` });
  else if (n < 20) issues.push({ level: 'warn', msg: `${n} published articles. Approval is much more likely at 20–30+ substantial pages.` });
  else passed++;

  const seenTitles = new Map();
  const seenDescriptions = new Map();
  for (const a of articles) {
    const f = rel(a.file);
    if (a.words < 300) issues.push({ level: 'error', msg: `${f}: thin content (${a.words} words). Expand it to genuinely answer the query, merge it into another page, or set draft: true.` });
    else check(a.words >= 600, 'warn', `${f}: ${a.words} words. Pages under ~600 words rarely rank for competitive queries.`);

    if (!a.description) issues.push({ level: 'error', msg: `${f}: missing description (meta description / search snippet).` });
    else check(a.description.length >= 70 && a.description.length <= 160, 'warn', `${f}: description is ${a.description.length} characters; aim for 70–160.`);

    const title = a.seoTitle || `${a.title} | ${site.name}`;
    check(title.length <= 65, 'warn', `${f}: <title> is ${title.length} characters ("${title}"); Google truncates around 60. Set a shorter seoTitle.`);
    check(a.category, 'warn', `${f}: no category. Categories build topical hubs and internal links.`);
    check(!/!\[\s*\]\(/.test(a.body), 'warn', `${f}: image without alt text.`);
    const internalLinks = (a.body.match(/\]\(\/[^)]*\)/g) || []).length;
    check(internalLinks >= 2, 'warn', `${f}: ${internalLinks} internal link(s) in the body. Link to 2+ related pages to raise pages per session (each extra pageview is extra ad revenue).`);
    if (now - a.updated > 365 * 864e5) issues.push({ level: 'info', msg: `${f}: not updated in over a year. Refresh facts and the "updated" date.` });

    for (const [map, key, label] of [[seenTitles, a.title.toLowerCase(), 'title'], [seenDescriptions, a.description.toLowerCase(), 'description']]) {
      if (!key) continue;
      check(!map.has(key), 'error', `${f}: duplicate ${label} (also used by ${map.get(key)}).`);
      map.set(key, f);
    }
  }
  if (drafts.length) issues.push({ level: 'info', msg: `${drafts.length} draft/scheduled article(s) not published yet.` });

  // --- Built output ---------------------------------------------------------
  const adsTxtFile = path.join(outDir, 'ads.txt');
  if (adsense.valid) {
    const ok = fs.existsSync(adsTxtFile) && fs.readFileSync(adsTxtFile, 'utf8').includes(adsense.pubId);
    check(ok, 'error', 'ads.txt is missing or does not contain your publisher ID.');
  }

  const htmlFiles = listFiles(outDir, '.html');
  const exists = (p) => {
    const target = path.join(outDir, decodeURIComponent(p));
    if (!target.startsWith(outDir)) return false;
    return fs.existsSync(p.endsWith('/') ? path.join(target, 'index.html') : target) || fs.existsSync(path.join(target, 'index.html'));
  };
  const broken = [];
  for (const file of htmlFiles) {
    const html = fs.readFileSync(file, 'utf8');
    const page404 = file.endsWith('404.html');
    const where = path.relative(outDir, file);
    const urlPath = '/' + where.replace(/index\.html$/, '');
    if (!page404) {
      check((html.match(/<h1[\s>]/g) || []).length === 1, 'warn', `${where}: should have exactly one <h1>.`);
      check(/<meta name="description" content="[^"]{20,}">/.test(html), 'warn', `${where}: missing or very short meta description.`);
    }
    check(Buffer.byteLength(html) < 200_000, 'warn', `${where}: HTML is ${(Buffer.byteLength(html) / 1024).toFixed(0)} KB; keep pages light for Core Web Vitals.`);
    for (const m of html.matchAll(/href="(\/[^"#?]*)/g)) {
      if (!exists(m[1])) broken.push(`${urlPath} → ${m[1]}`);
    }
  }
  if (broken.length) issues.push({ level: 'error', msg: `Broken internal links:\n      ${[...new Set(broken)].join('\n      ')}` });
  else passed++;

  return { site, issues, passed, articles: n, words: articles.reduce((s, a) => s + a.words, 0) };
}

function print(result) {
  const tty = process.stdout.isTTY;
  const c = (code, s) => (tty ? `\x1b[${code}m${s}\x1b[0m` : s);
  const groups = [
    ['error', c('31', '✖'), 'Errors: fix these before you apply'],
    ['warn', c('33', '▲'), 'Warnings: fix these to rank and earn more'],
    ['info', c('36', '•'), 'Notes'],
  ];
  const count = (lvl) => result.issues.filter((i) => i.level === lvl).length;
  console.log(`\n${c('1', 'AdSense readiness audit')}: ${result.site.name} (${result.site.url})`);
  console.log(`${result.articles} articles · ${result.words.toLocaleString('en-US')} words · ${c('32', `✔ ${result.passed} checks passed`)} · ${count('error')} errors · ${count('warn')} warnings\n`);
  for (const [lvl, icon, heading] of groups) {
    const list = result.issues.filter((i) => i.level === lvl);
    if (!list.length) continue;
    console.log(c('1', heading));
    for (const i of list) console.log(`  ${icon} ${i.msg}`);
    console.log('');
  }
  if (count('error')) console.log(`${c('31', 'NOT READY')}: fix the errors above, then run \`npm run audit\` again.\n`);
  else console.log(`${c('32', 'READY TO APPLY')}: deploy, then add the site in AdSense → Sites. See PLAYBOOK.md for what to do while you wait.\n`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const result = audit();
    print(result);
    process.exit(result.issues.some((i) => i.level === 'error') ? 1 : 0);
  } catch (err) {
    console.error(`Audit failed: ${err.message}`);
    process.exit(1);
  }
}

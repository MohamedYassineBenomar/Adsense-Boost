#!/usr/bin/env node
// Static site build: content/*.md + site.config.json -> dist/
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadConfig } from './lib/config.mjs';
import { loadContent, related } from './lib/content.mjs';
import { renderMarkdown } from './lib/markdown.mjs';
import { renderTool } from './lib/tools.mjs';
import { adUnit, adsTxt } from './lib/ads.mjs';
import { articlePage, homePage, categoryPage, staticPage, notFoundPage } from './lib/templates.mjs';
import { writeFile, copyDir, esc, isoDate } from './lib/util.mjs';
import { loadLawn, buildLawn, expandLawnTables } from './lawn/pages.mjs';
import { STATES } from './lawn/lib.mjs';
import { scene, sceneAlt, SEASON_NAMES } from './lib/art.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Files whose code decides what the pages say (not how they look). */
const CONTENT_CODE = ['src/lawn/pages.mjs', 'src/lawn/rules.mjs', 'src/lawn/schedule.mjs', 'src/lawn/render-parts.mjs', 'src/lib/templates.mjs'];
const shortHash = (s) => crypto.createHash('sha1').update(String(s)).digest('hex').slice(0, 16);

function sitemap(cfg, entries) {
  const image = (u) => `<image:image><image:loc>${esc(cfg.site.url + u)}</image:loc></image:image>`;
  const urls = entries
    .map((e) => `<url><loc>${esc(cfg.site.url + e.path)}</loc>${e.lastmod ? `<lastmod>${isoDate(e.lastmod)}</lastmod>` : ''}${(e.images || []).map(image).join('')}</url>`)
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${urls}\n</urlset>\n`;
}

/** Photos listed in data/photos.json whose crops exist in public/photos/ (made by `npm run art`). */
function loadPhotos(root, pub) {
  const file = path.join(root, 'data', 'photos.json');
  if (!fs.existsSync(file)) return {};
  const photos = {};
  for (const [key, p] of Object.entries(JSON.parse(fs.readFileSync(file, 'utf8')))) {
    const url = (suffix) => `/photos/${key}-${suffix}.jpg`;
    if (!pub(url('1200').slice(1)) || !pub(url('640').slice(1))) continue;
    photos[key] = { ...p, key, url: url('1200'), small: url('640'), images: ['sq', '43', '1200'].map(url).filter((u) => pub(u.slice(1))) };
  }
  return photos;
}

function rss(cfg, articles) {
  const { site } = cfg;
  const items = articles
    .slice(0, 20)
    .map(
      (a) => `<item><title>${esc(a.title)}</title><link>${esc(site.url + a.url)}</link><guid>${esc(site.url + a.url)}</guid><pubDate>${a.date.toUTCString()}</pubDate><description>${esc(a.description)}</description></item>`
    )
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
<title>${esc(site.name)}</title><link>${esc(site.url)}/</link><description>${esc(site.description || site.tagline || '')}</description><language>${esc(site.language)}</language>
${items}
</channel></rss>
`;
}

const HEADERS = `/assets/*
  Cache-Control: public, max-age=31536000, immutable

/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
`;

export function build({ root = ROOT, outDir = path.join(root, 'dist'), dev = false, now = new Date(), log = console.log } = {}) {
  const started = Date.now();
  const cfg = loadConfig(root);
  const content = loadContent(root, cfg, { dev, now });
  const { articles, pages, categories } = content;

  const toolsJs = fs.readFileSync(path.join(root, 'src', 'assets', 'tools.js'));
  const toolsSrc = `/assets/tools.${crypto.createHash('sha256').update(toolsJs).digest('hex').slice(0, 10)}.js`;
  const css = fs.readFileSync(path.join(root, 'src', 'assets', 'style.css'), 'utf8').replace(/\s*\n\s*/g, '').replace(/\/\*.*?\*\//g, '');
  const lawn = loadLawn(root);
  const lawnJs = lawn ? fs.readFileSync(path.join(root, 'src', 'assets', 'lawn.js')) : null;
  const lawnSrc = lawn ? `/assets/lawn.${crypto.createHash('sha256').update(lawnJs).digest('hex').slice(0, 10)}.js` : null;
  const pub = (p) => fs.existsSync(path.join(root, 'public', p));
  // A hash of the code that shapes page content: a change to it counts as a change to every page.
  const code = crypto.createHash('sha1');
  for (const f of CONTENT_CODE) if (fs.existsSync(path.join(root, f))) code.update(fs.readFileSync(path.join(root, f)));
  const ctx = { codeHash: code.digest('hex').slice(0, 12), cfg, articles, pages, categories, dev, css, toolsSrc, lawnSrc, stateNames: STATES, icons: pub('apple-touch-icon.png'), ogImage: (name) => (pub(`og/${name}.png`) ? `/og/${name}.png` : undefined), photos: loadPhotos(root, pub), extraNav: lawn?.map ? [{ name: 'Map', url: '/map/' }] : [] };
  // Artwork: a guide with `art: <season> <icon>` gets an illustration, and its share image if one was made (npm run art).
  for (const a of articles) {
    if (a.art) {
      const [season, icon] = a.art.split(/\s+/);
      a.artSvg = scene({ season, icon });
      a.artUrl = `/img/${a.slug}.svg`;
      a.artAlt = sceneAlt({ season, icon });
    }
    // A photo beats the drawn share image: search engines show it next to the result.
    a.photo = ctx.photos[a.photoKey || a.slug] || null;
    if (!a.image && a.photo) { a.image = a.photo.url; a.images = a.photo.images; }
    if (!a.image && pub(`og/${a.slug}.png`)) a.image = `/og/${a.slug}.png`;
  }
  if (!cfg.site.image && pub('og/default.png')) cfg.site.image = '/og/default.png';
  if (lawn) {
    const taken = new Set([...articles, ...pages].map((x) => x.slug));
    const clash = lawn.areas.find((a) => taken.has(a.slug));
    if (clash) throw new Error(`Area slug "${clash.slug}" is also used by an article or page`);
  }

  fs.rmSync(outDir, { recursive: true, force: true });
  copyDir(path.join(root, 'public'), outDir);
  writeFile(path.join(outDir, toolsSrc), toolsJs);
  for (const a of articles) if (a.artSvg) writeFile(path.join(outDir, a.artUrl), a.artSvg);
  for (const season of SEASON_NAMES) writeFile(path.join(outDir, 'img', `season-${season}.svg`), scene({ season, icon: 'calendar' }));
  if (lawn) writeFile(path.join(outDir, lawnSrc), lawnJs);

  const out = (p, html) => writeFile(path.join(outDir, p, p.endsWith('.html') ? '' : 'index.html'), html);
  const stats = { articles: articles.length, pages: pages.length, inArticleAds: 0, words: 0, areas: lawn ? lawn.areas.length : 0 };

  for (const a of articles) {
    const rendered = renderMarkdown(expandLawnTables(a.body, lawn), {
      ad: a.noads ? null : () => adUnit(cfg, 'inArticle', ctx),
      rules: cfg.adsense.inArticle,
      siteUrl: cfg.site.url,
    });
    stats.inArticleAds += rendered.ads;
    stats.words += a.words;
    const toolHtml = a.tool ? renderTool(a.tool, cfg) : '';
    out(a.url, articlePage(ctx, a, rendered, related(a, articles), toolHtml));
  }
  for (const p of pages) out(p.url, staticPage(ctx, p, renderMarkdown(p.body, { siteUrl: cfg.site.url })));
  for (const c of categories) out(c.url, categoryPage(ctx, c));
  const lawnOut = lawn ? buildLawn({ ctx, lawn, outDir, now, out }) : null;
  out('/', lawnOut ? lawnOut.home() : homePage(ctx));
  out('404.html', notFoundPage(ctx));

  const entries = [
    { path: '/', lastmod: articles[0]?.updated, ...(lawnOut ? { managed: true, fp: [lawnOut.homeFp, articles.slice(0, 12).map((a) => a.slug)] } : {}) },
    ...articles.filter((a) => !a.noindex).map((a) => ({ path: a.url, lastmod: a.updated, images: a.photo ? [a.photo.url] : [], fp: [isoDate(a.updated), a.title, shortHash(a.body)] })),
    ...categories.map((c) => ({ path: c.url, lastmod: c.articles.reduce((d, a) => (a.updated > d ? a.updated : d), c.articles[0].updated) })),
    ...pages.filter((p) => !p.noindex).map((p) => ({ path: p.url })),
    ...(lawnOut ? lawnOut.entries : []),
  ];
  writeFile(path.join(outDir, 'sitemap.xml'), sitemap(cfg, entries));
  // What each page says, hashed: src/freshness.mjs compares it with the live site after a production build.
  const prints = entries.map((e) => [e.path, { h: shortHash(JSON.stringify(e.fp ?? [e.lastmod ? isoDate(e.lastmod) : null])), ...(e.managed ? { managed: true } : {}) }]);
  writeFile(path.join(outDir, 'fingerprints.json'), JSON.stringify({ built: isoDate(now), pages: Object.fromEntries(prints) }));
  writeFile(path.join(outDir, 'feed.xml'), rss(cfg, articles));
  writeFile(path.join(outDir, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${cfg.site.url}/sitemap.xml\n`);
  writeFile(path.join(outDir, '_headers'), HEADERS);
  const ads = adsTxt(cfg);
  if (ads) writeFile(path.join(outDir, 'ads.txt'), ads);

  const adStatus = cfg.adsense.valid
    ? `AdSense on (${cfg.adsense.client}), ${Object.values(cfg.adsense.units).filter((u) => /^\d+$/.test(u.slot)).length} manual unit(s) configured`
    : 'AdSense off: set adsense.client in site.config.json';
  log(
    `Built ${stats.articles} articles, ${categories.length} categories, ${stats.pages} pages${stats.areas ? `, ${stats.areas} area pages` : ''} (${stats.words.toLocaleString('en-US')} words) → ${path.relative(process.cwd(), outDir) || outDir} in ${Date.now() - started} ms` +
      `\n${adStatus}${dev ? ' · dev preview: drafts included, ad placeholders shown' : ''}` +
      (content.drafts.length && !dev ? `\n${content.drafts.length} draft/scheduled article(s) not published` : '')
  );
  return { cfg, content, stats, outDir };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    build({ dev: process.argv.includes('--dev') });
  } catch (err) {
    console.error(`Build failed: ${err.message}`);
    process.exit(1);
  }
}

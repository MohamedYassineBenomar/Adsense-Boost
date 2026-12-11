#!/usr/bin/env node
// Renders the artwork that has to exist as image files: the favicons and the share images
// (the picture a link shows in search results, chat apps and social networks).
//
//   npm run art
//
// Run it after adding a guide or changing src/lib/art.mjs, then commit public/.
// It needs Playwright with Chromium on this machine. The site build does not: it only copies the files.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { loadConfig } from './lib/config.mjs';
import { loadContent } from './lib/content.mjs';
import { esc } from './lib/util.mjs';
import { logoMark, scene, skyTop, BRAND } from './lib/art.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pub = (...p) => path.join(root, 'public', ...p);
const cfg = loadConfig(root);
const { articles } = loadContent(root, cfg, { dev: true });
const { chromium } = createRequire(import.meta.url)('playwright');

// Single quotes only: the list goes inside a double-quoted style attribute.
const FONT = "Inter, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";
const [first, second] = /^([A-Z][a-z]+)([A-Z][a-z]+)$/.exec(cfg.site.name)?.slice(1) || [cfg.site.name, ''];

/** A 1200 × 630 share image: the site name, a title and the season's illustration. */
function shareHtml({ title, season, icon }) {
  const size = title.length > 44 ? 50 : title.length > 30 ? 58 : 66;
  return `<body style="margin:0;width:1200px;height:630px;position:relative;overflow:hidden;background:${skyTop(season)};font-family:${FONT};color:${BRAND.ink}">
<div style="position:absolute;left:0;top:210px;line-height:0">${scene({ season, icon, radius: 0 })}</div>
<div style="position:absolute;left:64px;top:46px;display:flex;align-items:center;gap:14px;font-weight:800;font-size:30px;letter-spacing:-.01em">${logoMark({ size: 46 })}<span>${esc(first)}<span style="color:${BRAND.green}">${esc(second)}</span></span></div>
<h1 style="position:absolute;left:64px;top:112px;margin:0;width:900px;font-size:${size}px;line-height:1.12;font-weight:800;letter-spacing:-.02em">${esc(title)}</h1>
</body>`;
}

const browser = await chromium.launch();
async function png(file, html, width, height, { transparent = false } = {}) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  await page.setContent(html);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  await page.screenshot({ path: file, omitBackground: transparent });
  await page.close();
  console.log(`  ${path.relative(root, file)}  ${Math.round(fs.statSync(file).size / 1024)} KB`);
}
const iconHtml = (size, radius) => `<body style="margin:0;line-height:0">${logoMark({ size, radius })}</body>`;

console.log('Favicons');
fs.writeFileSync(pub('favicon.svg'), logoMark({ size: 32 }) + '\n');
await png(pub('favicon-48.png'), iconHtml(48, 7), 48, 48, { transparent: true });
await png(pub('icon-192.png'), iconHtml(192, 7), 192, 192, { transparent: true });
await png(pub('icon-512.png'), iconHtml(512, 7), 512, 512, { transparent: true });
await png(pub('apple-touch-icon.png'), iconHtml(180, 0), 180, 180); // iOS rounds the corners itself
fs.writeFileSync(
  pub('site.webmanifest'),
  JSON.stringify({ name: cfg.site.name, short_name: cfg.site.name, start_url: '/', display: 'browser', background_color: '#ffffff', theme_color: BRAND.green, icons: [192, 512].map((s) => ({ src: `/icon-${s}.png`, sizes: `${s}x${s}`, type: 'image/png' })) }, null, 2) + '\n',
);

console.log('Share images');
await png(pub('og', 'default.png'), shareHtml({ title: cfg.site.headline || cfg.site.tagline || cfg.site.name, season: 'spring', icon: 'calendar' }), 1200, 630);
for (const a of articles) {
  if (!a.art) continue;
  const [season, icon] = a.art.split(/\s+/);
  await png(pub('og', `${a.slug}.png`), shareHtml({ title: a.title, season, icon }), 1200, 630);
}
await browser.close();

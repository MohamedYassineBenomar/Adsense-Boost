#!/usr/bin/env node
// Renders the artwork that has to exist as image files: the favicons, the share images
// (the picture a link shows in chat apps and social networks) and the crops of each photo
// listed in data/photos.json (the picture search engines show next to a result).
//
//   npm run art
//
// Run it after adding a guide, changing the list of areas or changing src/lib/art.mjs, then commit public/.
// It needs Playwright with Chromium on this machine. The site build does not: it only copies the files.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { loadConfig } from './lib/config.mjs';
import { loadContent } from './lib/content.mjs';
import { esc, slugify } from './lib/util.mjs';
import { feature, mesh } from 'topojson-client';
import { geoPath } from 'd3-geo';
import { STATES } from './lawn/lib.mjs';
import { loadLawn } from './lawn/pages.mjs';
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
// Map share images, 1200 × 675 (16:9, the shape Google Discover and large link previews use): one per
// state page, zoomed on the state with a dot for each area, and one each for the home page, the map and
// the weekly page. Drawn from the same US map as /map/. Run again after changing the list of areas.
const lawn = loadLawn(root);
const usFile = path.join(root, 'node_modules', 'us-atlas', 'states-albers-10m.json');
if (lawn?.map && fs.existsSync(usFile)) {
  console.log('Map share images');
  const us = JSON.parse(fs.readFileSync(usFile, 'utf8'));
  const draw = geoPath();
  const round = (d) => d.replace(/(\d+\.\d)\d+/g, '$1');
  const nation = round(draw(feature(us, us.objects.nation)));
  const borders = round(draw(mesh(us, us.objects.states, (x, y) => x !== y)));
  const shapes = new Map(feature(us, us.objects.states).features.map((f) => [slugify(f.properties.name), f]));
  const pointsOf = (list) => list.map((m) => lawn.map.points[m.slug]).filter(Boolean);
  // The US map, or a frame zoomed on one state (neighbours kept, in the background colour).
  const mapSvg = ({ state, dots }) => {
    let box = [0, 0, lawn.map.width, lawn.map.height];
    let [w, h] = [600, Math.round((600 * lawn.map.height) / lawn.map.width)];
    if (state) {
      [w, h] = [600, 520];
      const [[x0, y0], [x1, y1]] = draw.bounds(state);
      const cx = (x0 + x1) / 2;
      const cy = (y0 + y1) / 2;
      let bw = Math.max(x1 - x0, 60) * 1.4;
      let bh = Math.max(y1 - y0, 60) * 1.4;
      if (bw / bh > w / h) bh = (bw * h) / w;
      else bw = (bh * w) / h;
      box = [cx - bw / 2, cy - bh / 2, bw, bh];
    }
    const px = box[2] / w; // map units per pixel
    const shape = state ? round(draw(state)) : '';
    const [sx0, , sx1] = state ? draw.bounds(state).flat() : [];
    const tiny = state && (sx1 - sx0) / px < 28;
    const [cx, cy] = state ? draw.centroid(state) : [];
    const dot = (r, fill, stroke) => ([x, y]) => `<circle cx="${x}" cy="${y}" r="${(r * px).toFixed(2)}" fill="${fill}"${stroke ? ` stroke="${stroke}" stroke-width="${(1.5 * px).toFixed(2)}"` : ''}/>`;
    // Zoomed frames cut neighbouring states at the edge: fade the outer 12% into the background.
    const fade = 'linear-gradient(to right,transparent,#000 12%,#000 88%,transparent),linear-gradient(to bottom,transparent,#000 12%,#000 88%,transparent)';
    return {
      w,
      h,
      style: state ? `-webkit-mask-image:${fade};-webkit-mask-composite:source-in;mask-image:${fade};mask-composite:intersect;` : '',
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.map((v) => v.toFixed(1)).join(' ')}" width="${w}" height="${h}" style="overflow:hidden"><path d="${nation}" fill="#dfe9e2"/>${shape ? `<path d="${shape}" fill="${BRAND.green}"/>` : ''}<path d="${borders}" fill="none" stroke="#fff" stroke-width="${(2 * px).toFixed(2)}"/>${tiny ? `<circle cx="${cx}" cy="${cy}" r="${(26 * px).toFixed(2)}" fill="none" stroke="${BRAND.green}" stroke-width="${(4 * px).toFixed(2)}"/>` : ''}${dots.map(state ? dot(5, '#fff', BRAND.green) : dot(3.4, BRAND.green)).join('')}</svg>`,
    };
  };
  const card = ({ title, sub, state, dots }) => {
    const size = title.length > 30 ? 52 : title.length > 20 ? 60 : 68;
    const map = mapSvg({ state, dots });
    return `<body style="margin:0;width:1200px;height:675px;position:relative;overflow:hidden;background:#f4f8f5;font-family:${FONT};color:${BRAND.ink}">
<div style="position:absolute;right:48px;top:${Math.round((675 - map.h) / 2)}px;line-height:0;${map.style}">${map.svg}</div>
<div style="position:absolute;left:64px;top:52px;display:flex;align-items:center;gap:14px;font-weight:800;font-size:30px;letter-spacing:-.01em">${logoMark({ size: 46 })}<span>${esc(first)}<span style="color:${BRAND.green}">${esc(second)}</span></span></div>
<h1 style="position:absolute;left:64px;top:150px;margin:0;width:450px;font-size:${size}px;line-height:1.08;font-weight:800;letter-spacing:-.02em">${esc(title)}</h1>
<p style="position:absolute;left:64px;bottom:64px;margin:0;width:440px;font-size:25px;line-height:1.35;color:#4a5568">${esc(sub)}</p>
</body>`;
  };
  const all = pointsOf(lawn.areas);
  const many = `${Math.floor(lawn.areas.length / 50) * 50}+`; // stays true as areas are added
  await png(pub('og', 'home.png'), card({ title: cfg.site.headline || cfg.site.name, sub: `Crabgrass preventer, fertilizer and grass seed dates for ${many} US areas, from NOAA weather data`, dots: all }), 1200, 675);
  await png(pub('og', 'map.png'), card({ title: 'Live lawn care map', sub: `What to do now in ${many} US areas, updated every day from NOAA weather data`, dots: all }), 1200, 675);
  await png(pub('og', 'week.png'), card({ title: 'This week in your lawn', sub: 'Lawn jobs open now or opening within 7 days, city by city, updated every day', dots: all }), 1200, 675);
  for (const [code, name] of Object.entries(STATES)) {
    const list = lawn.areas.filter((m) => m.state === code);
    const state = shapes.get(slugify(name));
    if (!list.length || !state) continue;
    // Up to three areas: name them ("for Anchorage"); more: count them ("for 38 areas in Texas").
    const place = (m) => (m.state === 'DC' ? `${m.name}, DC` : m.name);
    const names = list.map(place);
    const what = list.length > 3 ? `${list.length} areas in ${code === 'DC' ? 'the District of Columbia' : name}` : names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0];
    await png(pub('og', `state-${slugify(name)}.png`), card({ title: `${name} lawn care calendar`, sub: `Crabgrass preventer, fertilizer and grass seed dates for ${what}, from NOAA weather data`, state, dots: pointsOf(list) }), 1200, 675);
  }
}

// Photos: photos-src/<key>.jpg is the original; data/photos.json holds its credit and focus point.
const PHOTO_SIZES = [['1200', 1200, 675], ['640', 640, 360], ['43', 1200, 900], ['sq', 900, 900]];
const photoFile = path.join(root, 'data', 'photos.json');
const photos = fs.existsSync(photoFile) ? JSON.parse(fs.readFileSync(photoFile, 'utf8')) : {};
if (Object.keys(photos).length) console.log('Photos');
for (const [key, p] of Object.entries(photos)) {
  const src = ['jpg', 'jpeg', 'png', 'webp'].map((ext) => path.join(root, 'photos-src', `${key}.${ext}`)).find((f) => fs.existsSync(f));
  if (!src) { console.log(`  ${key}: no file in photos-src/, skipped`); continue; }
  const data = `data:image/${path.extname(src).slice(1).replace('jpg', 'jpeg')};base64,${fs.readFileSync(src).toString('base64')}`;
  for (const [suffix, width, height] of PHOTO_SIZES) {
    const file = pub('photos', `${key}-${suffix}.jpg`);
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
    await page.setContent(`<body style="margin:0"><img src="${data}" style="display:block;width:${width}px;height:${height}px;object-fit:cover;object-position:${(suffix === 'sq' && p.focusSquare) || p.focus || '50% 50%'}"></body>`);
    await page.waitForFunction(() => document.images[0].complete && document.images[0].naturalWidth > 0);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    await page.screenshot({ path: file, type: 'jpeg', quality: 70 });
    await page.close();
    console.log(`  ${path.relative(root, file)}  ${Math.round(fs.statSync(file).size / 1024)} KB`);
  }
}
await browser.close();

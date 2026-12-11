#!/usr/bin/env node
// Builds the US base map for the /map/ page. Run after `npm run lawn:prepare` (once a year is enough):
//
//   npm run lawn:map
//
// Uses the Census Bureau's 2017 cartographic state boundaries as redistributed by the us-atlas package,
// already projected with d3.geoAlbersUsa to a 975 × 610 viewport. Each area's city is projected the same
// way. Writes:
//   public/img/us-base.svg   the states, drawn once and cached by browsers
//   data/lawn/us-map.json    each area's position on that map
// The site build only reads these two files, so the Cloudflare build needs none of these packages.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { feature, mesh } from 'topojson-client';
import { geoAlbersUsa, geoPath } from 'd3-geo';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const require = createRequire(import.meta.url);
const us = require('us-atlas/states-albers-10m.json');
const { areas } = JSON.parse(fs.readFileSync(path.join(root, 'data', 'lawn', 'areas.json'), 'utf8'));

const W = 975;
const H = 610;
// Round coordinates to one decimal: a fifth of the file size, no visible change.
const round = (d) => d.replace(/-?\d+\.\d+/g, (n) => String(Math.round(Number(n) * 10) / 10));
const draw = geoPath();
const land = round(draw(feature(us, us.objects.nation)));
const borders = round(draw(mesh(us, us.objects.states, (a, b) => a !== b)));

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
<path d="${land}" fill="#eef3ef" stroke="#aebbb2" stroke-width="1"/>
<path d="${borders}" fill="none" stroke="#c9d3cc" stroke-width="1" stroke-linejoin="round"/>
</svg>
`;
fs.writeFileSync(path.join(root, 'public', 'img', 'us-base.svg'), svg);

const project = geoAlbersUsa().scale(1300).translate([487.5, 305]);
const points = {};
let missing = 0;
for (const a of areas) {
  const p = project([a.lon, a.lat]);
  if (!p) { missing += 1; continue; }
  points[a.slug] = [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10];
}
const out = { width: W, height: H, source: 'US Census Bureau cartographic state boundaries 2017, via us-atlas (ISC)', points };
fs.writeFileSync(path.join(root, 'data', 'lawn', 'us-map.json'), JSON.stringify(out) + '\n');
console.log(`us-base.svg ${Math.round(svg.length / 1024)} KB, ${Object.keys(points).length} areas placed, ${missing} outside the map`);

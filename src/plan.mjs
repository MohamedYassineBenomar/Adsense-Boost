#!/usr/bin/env node
// Revenue planner: traffic and content needed for a monthly AdSense income goal,
// using Google's own published estimates (data/adsense-rpm-estimates.json).
//
//   npm run plan -- --goal 1000
//   npm run plan -- --goal 1000 --category "Home & Garden" --region AMER
//   npm run plan -- --goal 1000 --rpm 4.5          (your real page RPM, once you have data)
//
//   --goal      monthly income target in USD                        (default 1000)
//   --category  one of Google's 25 content categories               (default: show the top ones)
//   --region    AMER | EMEA | APAC: where most visitors live        (default: show all three)
//   --rpm       your own page RPM; overrides Google's estimate
//   --views     average monthly pageviews per page once it ranks    (default 300)
//   --rate      pages you can publish per week                      (default 5)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'adsense-rpm-estimates.json'), 'utf8'));
const REGIONS = Object.keys(data.regions);

const args = Object.fromEntries(
  process.argv.slice(2).reduce((pairs, a, i, all) => (a.startsWith('--') ? [...pairs, [a.slice(2), all[i + 1]]] : pairs), [])
);
const num = (v, d) => (v != null && Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : d);
const goal = num(args.goal, 1000);
const views = num(args.views, 300);
const rate = num(args.rate, 5);
const ownRpm = num(args.rpm, null);
const region = args.region ? String(args.region).toUpperCase() : null;

const int = (n) => Math.ceil(n).toLocaleString('en-US');
const pad = (s, w) => String(s).padStart(w);
const pageviews = (rpm) => (goal / rpm) * 1000;

if (region && !REGIONS.includes(region)) {
  console.error(`Unknown region "${args.region}". Use one of: ${REGIONS.join(', ')}`);
  process.exit(1);
}
const wanted = args.category ? String(args.category).toLowerCase() : null;
const rows = wanted ? data.estimates.filter((e) => e.category.toLowerCase().includes(wanted)) : data.estimates;
if (wanted && !rows.length) {
  console.error(`Unknown category "${args.category}". Categories: ${data.estimates.map((e) => e.category).join(', ')}`);
  process.exit(1);
}

console.log(`\nGoal: $${goal.toLocaleString('en-US')}/month · each page averages ${views.toLocaleString('en-US')} pageviews/month · you publish ${rate}/week\n`);

if (ownRpm) {
  const pv = pageviews(ownRpm);
  console.log(`At your page RPM of $${ownRpm}: ${int(pv)} pageviews/month (${int(pv / 30)}/day) ≈ ${int(pv / views)} pages ≈ ${int(pv / views / rate)} weeks of publishing\n`);
} else {
  const cols = region ? [region] : REGIONS;
  const sortBy = region || 'AMER';
  const list = [...rows].sort((a, b) => b[sortBy] - a[sortBy]).slice(0, wanted ? rows.length : 10);
  console.log(`Pageviews per month needed, by Google's estimated RPM (${cols.map((c) => `${c} = ${data.regions[c]}`).join('; ')})\n`);
  console.log(`${'Category'.padEnd(26)}${cols.map((c) => pad(`${c} RPM`, 10) + pad('pageviews', 12)).join('')}`);
  for (const e of list) {
    console.log(`${e.category.padEnd(26)}${cols.map((c) => pad('$' + e[c].toFixed(2), 10) + pad(int(pageviews(e[c])), 12)).join('')}`);
  }
  if (!wanted) console.log(`\n(Top 10 of ${data.estimates.length} categories. Use --category to see one, --region to pick a region.)`);
  if (wanted && region && list.length === 1) {
    const pv = pageviews(list[0][region]);
    console.log(`\n≈ ${int(pv / 30)} pageviews/day ≈ ${int(pv / views)} pages ≈ ${int(pv / views / rate)} weeks of publishing`);
  }
}

console.log(`
Source: ${data.source}, retrieved ${data.retrieved}.
These are Google's own estimates, not promises: real RPM moves with visitor country, season, device and layout.
Ahrefs (2025): only 1.74% of new pages reached Google's top 10 within a year, so plan for many pages and for months, not weeks.
Once you have real data, use your own page RPM from AdSense → Reports with --rpm.
`);

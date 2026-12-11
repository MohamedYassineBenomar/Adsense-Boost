#!/usr/bin/env node
// Climate summary for every area: 25 seasons of daily temperatures from the area's NOAA station.
// Run once a year (after January), after `npm run lawn:prepare`:
//
//   npm run lawn:climate
//
// Writes data/lawn/climate/<slug>.json with:
//   frost      typical last spring frost and first fall frost (32°F), from the station's own record
//   normals    smoothed daily normal max/min temperatures (°F)
//   gdd32      growing degree days, base 32°F, accumulated from Feb 15: 10th/50th/90th percentile curves
//   gdd50      growing degree days, base 50°F, accumulated from Jan 1 (insect models count from Jan 1): 50th percentile
// Raw station data is cached in .cache/acis/ so the summary can be recomputed without downloading again.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { fetchRetry, pool } from './lib.mjs';
import { byYear, completeness, cumulative, doy, gdd, lastFrost, firstFrost, percentile, percentileCurve, smoothYear, mmdd } from './model.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CACHE = path.join(ROOT, '.cache', 'acis');
const OUT = path.join(ROOT, 'data', 'lawn', 'climate');
export const FIRST_YEAR = 2001;
export const LAST_YEAR = 2025;
export const GDD_START = doy('02-15');
export const GDD50_START = 0; // Jan 1
const MIN_COMPLETE = 0.9; // a year needs 90% of its days to count

async function stationRows(id) {
  fs.mkdirSync(CACHE, { recursive: true });
  const file = path.join(CACHE, `${id}-${FIRST_YEAR}-${LAST_YEAR}.json`);
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8'));
  const res = await fetchRetry('https://data.rcc-acis.org/StnData', {
    method: 'POST',
    body: { sid: id, sdate: `${FIRST_YEAR}-01-01`, edate: `${LAST_YEAR}-12-31`, elems: 'maxt,mint' },
    timeoutMs: 120000,
  });
  if (!res.data) throw new Error(`no data for ${id}: ${JSON.stringify(res).slice(0, 200)}`);
  fs.writeFileSync(file, JSON.stringify(res.data));
  return res.data;
}

const round = (a, d = 0) => a.map((x) => (x == null ? null : Number(x.toFixed(d))));

/** Summarise one station's daily rows. Exported for tests. */
export function summarize(rows) {
  const years = Object.entries(byYear(rows))
    .filter(([y]) => Number(y) >= FIRST_YEAR && Number(y) <= LAST_YEAR)
    .map(([y, d]) => ({ y: Number(y), ...d }))
    .filter((d) => completeness(d) >= MIN_COMPLETE);
  if (years.length < 10) return null;

  // Daily normals: mean of each calendar day over the years, smoothed with a 15-day window.
  const mean = (key) => Array.from({ length: 365 }, (_, i) => {
    const v = years.map((d) => d[key][i]).filter((x) => x != null);
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
  });
  const tmax = smoothYear(mean('max'));
  const tmin = smoothYear(mean('min'));

  // Frost: last day <= 32°F from Jan 1 to Jul 31; first from Aug 1 to Dec 31.
  const springs = years.map((d) => lastFrost(d.min, 0, doy('07-31')));
  const falls = years.map((d) => firstFrost(d.min, doy('08-01'), 364));
  const frostYears = springs.filter((x) => x != null).length;

  // GDD curves (base 32 from Feb 15, base 50 from Jan 1); missing days are filled with the normal day's GDD.
  const curve = (d, base, start) => {
    const daily = d.max.map((mx, i) => gdd(mx, d.min[i], base));
    return cumulative(daily, start, (i) => gdd(tmax[i], tmin[i], base) ?? 0);
  };
  const g32 = years.map((d) => curve(d, 32, GDD_START));
  const g50 = years.map((d) => curve(d, 50, GDD50_START));

  const frostDate = (list, p) => {
    const v = percentile(list.filter((x) => x != null), p);
    return v == null ? null : mmdd(v);
  };
  return {
    years: years.length,
    period: `${years[0].y}–${years[years.length - 1].y}`,
    frost: {
      yearsWithFrost: frostYears,
      lastSpring: { median: frostDate(springs, 50), late: frostDate(springs, 90) },
      firstFall: { median: frostDate(falls, 50), early: frostDate(falls, 10) },
    },
    normals: { tmax: round(tmax), tmin: round(tmin) },
    gdd32: { p10: round(percentileCurve(g32, 10)), p50: round(percentileCurve(g32, 50)), p90: round(percentileCurve(g32, 90)) },
    gdd50: { p50: round(percentileCurve(g50, 50)) },
  };
}

export async function climate({ log = console.log, only } = {}) {
  const { areas } = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'lawn', 'areas.json'), 'utf8'));
  fs.mkdirSync(OUT, { recursive: true });
  const list = only ? areas.filter((a) => only.includes(a.slug)) : areas;
  let done = 0;
  const failed = [];
  await pool(list, 3, async (a) => {
    // The area's station first, then its alternates, until one has a complete enough record.
    const errors = [];
    for (const st of [a.station, ...(a.alternates || [])]) {
      try {
        const s = summarize(await stationRows(st.id));
        if (!s) throw new Error('not enough complete years');
        const station = { id: st.id, name: st.name, lat: st.lat, lon: st.lon, elev: st.elev, km: st.km };
        fs.writeFileSync(path.join(OUT, `${a.slug}.json`), JSON.stringify({ slug: a.slug, station, ...s }) + '\n');
        errors.length = 0;
        break;
      } catch (e) {
        errors.push(`${st.id}: ${e.message}`);
      }
    }
    if (errors.length) failed.push(`${a.slug}: ${errors.join('; ')}`);
    if (++done % 50 === 0) log(`${done}/${list.length}`);
  });
  log(`Climate written for ${list.length - failed.length} of ${list.length} areas.`);
  if (failed.length) log(`Failed:\n  ${failed.join('\n  ')}`);
  return failed;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const only = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  climate({ only: only.length ? only : undefined }).catch((e) => { console.error(e); process.exit(1); });
}

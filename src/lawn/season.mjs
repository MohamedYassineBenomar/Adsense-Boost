#!/usr/bin/env node
// Live data for the current season, refreshed daily before each build:
//
//   npm run lawn:season
//
// For each area: this year's observed daily max/min from its NOAA station (ACIS, usually 1 day behind)
// and the National Weather Service 7-day forecast. Writes data/lawn/season/<slug>.json (not committed).
// Best effort: an area that fails keeps its previous file, and the site falls back to typical dates.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { fetchRetry, pool } from './lib.mjs';
import { num } from './model.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = path.join(ROOT, 'data', 'lawn', 'season');
const NWS_UA = 'lawn-timing-site (daily lawn timing from public NOAA data)';

/** NWS forecast periods -> [{ date, max, min }] for whole days (daytime high, following night low). */
export function forecastDays(periods) {
  const days = new Map();
  for (const p of periods || []) {
    const date = String(p.startTime).slice(0, 10);
    const t = p.temperatureUnit === 'C' ? p.temperature * 9 / 5 + 32 : p.temperature;
    if (p.isDaytime) days.set(date, { ...(days.get(date) || {}), date, max: t });
    else {
      // A night belongs to the day it starts on.
      days.set(date, { ...(days.get(date) || {}), date, min: t });
    }
  }
  return [...days.values()].filter((d) => d.max != null && d.min != null).sort((a, b) => a.date.localeCompare(b.date));
}

export async function season({ today = new Date(), log = console.log } = {}) {
  const { areas } = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'lawn', 'areas.json'), 'utf8'));
  fs.mkdirSync(OUT, { recursive: true });
  const year = today.getUTCFullYear();
  const yesterday = new Date(today.getTime() - 86400000).toISOString().slice(0, 10);
  let ok = 0;
  let forecasts = 0;
  await pool(areas, 4, async (a) => {
    const climateFile = path.join(ROOT, 'data', 'lawn', 'climate', `${a.slug}.json`);
    if (!fs.existsSync(climateFile)) return;
    const station = JSON.parse(fs.readFileSync(climateFile, 'utf8')).station;
    try {
      const res = await fetchRetry('https://data.rcc-acis.org/StnData', {
        method: 'POST',
        body: { sid: station.id, sdate: `${year}-01-01`, edate: yesterday, elems: 'maxt,mint' },
        retries: 3,
      });
      const observed = (res.data || []).map(([d, mx, mn]) => [d, num(mx), num(mn)]);
      let forecast = [];
      if (a.forecast) {
        try {
          const f = await fetchRetry(a.forecast, { headers: { 'user-agent': NWS_UA, accept: 'application/geo+json' }, retries: 2 });
          forecast = forecastDays(f.properties?.periods);
          if (forecast.length) forecasts++;
        } catch { /* forecast is optional */ }
      }
      fs.writeFileSync(path.join(OUT, `${a.slug}.json`), JSON.stringify({ slug: a.slug, fetched: today.toISOString(), station: station.id, year, observed, forecast }) + '\n');
      ok++;
    } catch (e) {
      log(`  ${a.slug}: ${e.message}`);
    }
  });
  log(`Season data for ${ok} of ${areas.length} areas (${forecasts} with a forecast).`);
  return ok;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  season().catch((e) => { console.error(e); process.exit(1); });
}

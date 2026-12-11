#!/usr/bin/env node
// Builds the list of areas the lawn site covers. Run rarely (once a year is enough):
//
//   npm run lawn:prepare
//
// 1. US cities with 50,000+ people (Census population estimates + Census Gazetteer coordinates).
// 2. Official weather stations with a long daily temperature record (NOAA, via the ACIS web service).
// 3. Each city is assigned to its nearest such station within MAX_KM. One station = one area page,
//    named after its largest city; the other cities are listed on that page.
// 4. Every ZIP code area (Census ZCTA) is mapped to its nearest area, for the ZIP finder.
// 5. The National Weather Service forecast URL of each area is looked up once and stored.
//
// Writes data/lawn/areas.json and data/lawn/zips.json. Downloads are cached in .cache/.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { STATES, nearest, fetchRetry, pool, unzipFirst, parseTable, cleanPlaceName, titleCaseStation } from './lib.mjs';
import { slugify } from '../lib/util.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CACHE = path.join(ROOT, '.cache', 'census');
const OUT = path.join(ROOT, 'data', 'lawn');
const MIN_POP = 50000; // plus each state's largest city
const MAX_KM = 40; // a city further than this from any qualifying station gets no page
const ZIP_MAX_KM = 120; // ZIPs further than this from every area are left out of the finder
const RECORD_START = '2001-01-01'; // stations must have data since then (25 seasons of climate)
const NWS_UA = 'lawn-timing-site (daily lawn timing from public NOAA data)';

const CENSUS = {
  pop: 'https://www2.census.gov/programs-surveys/popest/datasets/2020-2024/cities/totals/sub-est2024.csv',
  places: 'https://www2.census.gov/geo/docs/maps-data/data/gazetteer/2024_Gazetteer/2024_Gaz_place_national.zip',
  zcta: 'https://www2.census.gov/geo/docs/maps-data/data/gazetteer/2024_Gazetteer/2024_Gaz_zcta_national.zip',
};

async function cached(url) {
  fs.mkdirSync(CACHE, { recursive: true });
  const file = path.join(CACHE, path.basename(url));
  if (!fs.existsSync(file)) {
    console.log(`Downloading ${url}`);
    fs.writeFileSync(file, Buffer.from(await fetchRetry(url, { text: true, timeoutMs: 300000 })));
  }
  const buf = fs.readFileSync(file);
  return (file.endsWith('.zip') ? unzipFirst(buf) : buf).toString('latin1');
}


async function loadCities() {
  const pop = parseTable(await cached(CENSUS.pop), ',');
  const gaz = parseTable(await cached(CENSUS.places), '\t');
  const coords = new Map(gaz.map((g) => [g.GEOID, g]));
  // Cities over MIN_POP, plus the largest city of each state, so every state is covered.
  const places = pop.filter((r) => r.SUMLEV === '162');
  const topOfState = new Map();
  for (const r of places) {
    const best = topOfState.get(r.STATE);
    if (!best || Number(r.POPESTIMATE2024) > Number(best.POPESTIMATE2024)) topOfState.set(r.STATE, r);
  }
  const keep = new Set(topOfState.values());
  return places
    .filter((r) => Number(r.POPESTIMATE2024) >= MIN_POP || keep.has(r))
    .map((r) => {
      const g = coords.get(r.STATE + r.PLACE);
      if (!g || !STATES[g.USPS]) return null;
      return { name: cleanPlaceName(r.NAME), state: g.USPS, population: Number(r.POPESTIMATE2024), lat: Number(g.INTPTLAT), lon: Number(g.INTPTLONG) };
    })
    .filter(Boolean)
    .sort((a, b) => b.population - a.population);
}

async function loadStations(today) {
  const recent = new Date(today.getTime() - 10 * 86400000).toISOString().slice(0, 10);
  const states = Object.keys(STATES);
  const perState = await pool(states, 4, async (st) => {
    const res = await fetchRetry('https://data.rcc-acis.org/StnMeta', { method: 'POST', body: { state: st, meta: 'name,sids,ll,elev,valid_daterange', elems: 'maxt,mint' } });
    return (res.meta || []).map((s) => ({ ...s, state: st }));
  });
  const out = [];
  for (const s of perState.flat()) {
    const sids = Object.fromEntries((s.sids || []).map((x) => x.split(' ').reverse()));
    const id = (sids['6'] && sids['6'].startsWith('USW')) ? sids['6'] : sids['5'];
    if (!id || !sids['1'] || !s.ll) continue; // first-order / airport stations only (WBAN + airport or GHCN id)
    const ranges = s.valid_daterange || [];
    const ok = ranges.length === 2 && ranges.every((r) => r.length === 2 && r[0] <= RECORD_START && r[1] >= recent);
    if (!ok) continue;
    out.push({ id, name: titleCaseStation(s.name), state: s.state, lat: s.ll[1], lon: s.ll[0], elev: s.elev ?? null });
  }
  return out;
}

async function loadZips() {
  return parseTable(await cached(CENSUS.zcta), '\t').map((z) => ({ zip: z.GEOID, lat: Number(z.INTPTLAT), lon: Number(z.INTPTLONG) }));
}

export async function prepare({ today = new Date(), log = console.log } = {}) {
  const [cities, stations, zips] = await Promise.all([loadCities(), loadStations(today), loadZips()]);
  log(`${cities.length} cities with ${MIN_POP.toLocaleString('en-US')}+ people, ${stations.length} qualifying stations, ${zips.length} ZIP areas`);

  const byStation = new Map();
  let unassigned = 0;
  for (const city of cities) {
    // Prefer a station in the same state, so a page is never filed under a neighbouring state's weather.
    const sameState = stations.filter((s) => s.state === city.state);
    const hit = nearest([city.lat, city.lon], sameState.length ? sameState : stations);
    if (!hit || hit.km > MAX_KM) { unassigned++; continue; }
    if (!byStation.has(hit.item.id)) byStation.set(hit.item.id, { station: hit.item, cities: [] });
    byStation.get(hit.item.id).cities.push({ name: city.name, state: city.state, population: city.population, lat: city.lat, lon: city.lon, km: Math.round(hit.km) });
  }

  const used = new Set();
  const areas = [...byStation.values()].map(({ station, cities: list }) => {
    list.sort((a, b) => b.population - a.population);
    const main = list[0];
    let slug = `${slugify(main.name)}-${main.state.toLowerCase()}`;
    while (used.has(slug)) slug += '-2';
    used.add(slug);
    return {
      slug,
      name: main.name,
      state: main.state,
      stateName: STATES[main.state],
      lat: main.lat,
      lon: main.lon,
      population: list.reduce((n, c) => n + c.population, 0),
      station: { ...station, km: main.km },
      // Next-nearest qualifying stations, used if this one's record turns out to have gaps.
      alternates: stations
        .filter((s) => s.id !== station.id && (s.state === main.state || !stations.some((x) => x.state === main.state)))
        .map((s) => ({ ...s, km: Math.round(nearest([main.lat, main.lon], [s]).km) }))
        .filter((s) => s.km <= MAX_KM + 30)
        .sort((x, y) => x.km - y.km)
        .slice(0, 3),
      cities: list.map(({ name, state, population, km }) => ({ name, state, population, km })),
    };
  }).sort((a, b) => b.population - a.population);
  log(`${areas.length} areas; ${unassigned} cities had no qualifying station within ${MAX_KM} km`);

  // Forecast endpoint for each area (api.weather.gov points lookup; stable, so stored once).
  await pool(areas, 4, async (a) => {
    try {
      const p = await fetchRetry(`https://api.weather.gov/points/${a.lat.toFixed(4)},${a.lon.toFixed(4)}`, { headers: { 'user-agent': NWS_UA, accept: 'application/geo+json' }, retries: 2 });
      a.forecast = p.properties?.forecast || null;
      a.timeZone = p.properties?.timeZone || null;
    } catch {
      a.forecast = null;
    }
  });
  log(`${areas.filter((a) => a.forecast).length} areas have a National Weather Service forecast URL`);

  // ZIP finder: nearest area to each ZIP (by the area's main city), within ZIP_MAX_KM.
  const points = areas.map((a, i) => ({ i, lat: a.lat, lon: a.lon }));
  const zipMap = {};
  for (const z of zips) {
    const hit = nearest([z.lat, z.lon], points);
    if (hit && hit.km <= ZIP_MAX_KM) zipMap[z.zip] = [hit.item.i, Math.round(hit.km)];
  }
  log(`${Object.keys(zipMap).length} of ${zips.length} ZIP areas are within ${ZIP_MAX_KM} km of an area`);

  fs.mkdirSync(OUT, { recursive: true });
  const meta = { generated: today.toISOString().slice(0, 10), sources: { cities: CENSUS.pop, coordinates: CENSUS.places, zips: CENSUS.zcta, stations: 'https://data.rcc-acis.org/StnMeta', forecast: 'https://api.weather.gov' }, minPopulation: MIN_POP, maxKm: MAX_KM };
  fs.writeFileSync(path.join(OUT, 'areas.json'), JSON.stringify({ ...meta, areas }, null, 1) + '\n');
  fs.writeFileSync(path.join(OUT, 'zips.json'), JSON.stringify({ generated: meta.generated, note: '[area index in areas.json, km]', zips: zipMap }) + '\n');
  return { areas, zipCount: Object.keys(zipMap).length };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  prepare().catch((e) => { console.error(e); process.exit(1); });
}

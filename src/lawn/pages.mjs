// Renders the lawn timing pages: one page per area, one per state, the ZIP lookup files and calendar feeds.
import fs from 'node:fs';
import path from 'node:path';
import { esc, slugify, writeFile, isoDate } from '../lib/util.mjs';
import { layout, crumbs, breadcrumbLd } from '../lib/templates.mjs';
import { adUnit } from '../lib/ads.mjs';
import { doy, label } from './model.mjs';
import { schedule, seasonGdd, dateOf, windowFor } from './schedule.mjs';
import { ics, gddChart, rangeLabel } from './render-parts.mjs';
import { RULES, GRASS, defaultGrass } from './rules.mjs';

const STATUS_CLASS = { open: 'st st--open', upcoming: 'st st--soon', passed: 'st st--done', na: 'st st--na' };

/** Load areas with their climate and (optional) season data. Areas without climate data are skipped. */
export function loadLawn(root) {
  const dir = path.join(root, 'data', 'lawn');
  const file = path.join(dir, 'areas.json');
  if (!fs.existsSync(file)) return null;
  const { areas, generated } = JSON.parse(fs.readFileSync(file, 'utf8'));
  const read = (sub, slug) => {
    const f = path.join(dir, sub, `${slug}.json`);
    return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null;
  };
  const list = areas
    .map((a, index) => ({ ...a, index, climate: read('climate', a.slug), season: read('season', a.slug) }))
    .filter((a) => a.climate);
  const zips = JSON.parse(fs.readFileSync(path.join(dir, 'zips.json'), 'utf8')).zips;
  return { areas: list, zips, generated };
}

export const stateSlug = (state, names) => slugify(names[state]);

/** Everything a page needs about one area, computed once. */
function areaModel(a, now) {
  const grass = defaultGrass(a.climate, a.state);
  const plans = Object.fromEntries(Object.keys(GRASS).map((g) => [g, schedule(RULES, a.climate, a.season, now, g)]));
  const next = (g) => plans[g].find((s) => s.status.key === 'open') || plans[g].find((s) => s.status.key === 'upcoming');
  return { ...a, grass, plans, next };
}

function scheduleTable(plan, area) {
  const rows = plan
    .map(({ rule, win, status }) => {
      const when = win ? rangeLabel(win) : '—';
      const basis = !win ? '' : win.basis === 'observed' ? 'this season' : win.basis === 'forecast' ? 'forecast' : 'typical year';
      const note = win?.tooWarm && rule.warmNote ? `<br><small>${esc(rule.warmNote)}</small>` : '';
      return `<tr><th scope="row"><a href="${rule.guide}">${esc(rule.title)}</a>${note}</th><td>${esc(when)}${basis ? `<br><small>${basis}</small>` : ''}</td><td><span class="${STATUS_CLASS[status.key]}">${esc(status.text)}</span></td></tr>`;
    })
    .join('');
  return `<div class="table-wrap"><table class="plan"><caption class="sr">Lawn care schedule for ${esc(area.name)}</caption><thead><tr><th scope="col">Task</th><th scope="col">Best window</th><th scope="col">Status</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

function nowBox(m, now) {
  const n = m.next(m.grass);
  const fetched = m.season?.fetched ? new Date(m.season.fetched) : null;
  const fresh = fetched ? `Weather data updated ${esc(fetched.toUTCString().slice(5, 16))}.` : 'Typical dates from 25 years of records.';
  if (!n) return `<div class="now"><p><strong>Nothing due right now.</strong> The next season's dates appear here as soon as they are known.</p><p class="now__src">${fresh}</p></div>`;
  return `<div class="now now--${n.status.key}"><p class="now__label">${n.status.key === 'open' ? 'Right now' : 'Next up'} · ${esc(GRASS[m.grass].name)}</p><p class="now__task"><a href="${n.rule.guide}">${esc(n.rule.title)}</a>: <strong>${esc(n.status.text)}</strong></p><p class="now__src">Window ${esc(rangeLabel(n.win))} (${n.win.basis === 'typical' ? 'typical year' : n.win.basis === 'forecast' ? 'from the forecast' : 'this season'}). ${fresh}</p></div>`;
}

function frostBlock(c) {
  const f = c.frost;
  if (!f.lastSpring.median || f.yearsWithFrost < c.years / 2) {
    return `<p>Frost is rare here: ${f.yearsWithFrost} of the last ${c.years} winters had a night at 32°F or below.</p>`;
  }
  const d = (mmdd) => label(doy(mmdd));
  return `<div class="frost"><div><p class="frost__k">Last spring frost</p><p class="frost__v">${d(f.lastSpring.median)}</p><p class="frost__n">In 1 year in 10 it came after ${d(f.lastSpring.late)}.</p></div><div><p class="frost__k">First fall frost</p><p class="frost__v">${d(f.firstFall.median)}</p><p class="frost__n">In 1 year in 10 it came before ${d(f.firstFall.early)}.</p></div></div>
<p class="small">Middle date of the last and first nights at 32°F or below, ${esc(c.period)}.</p>`;
}

function calendarLinks(cfg, m, g) {
  const feed = `${cfg.site.url.replace(/^https?:/, 'webcal:')}/${m.slug}/${g}.ics`;
  const google = `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(feed)}`;
  return `<a class="btn" href="${esc(google)}" rel="nofollow">Add to Google Calendar</a> <a class="btn btn--ghost" href="${esc(feed)}" rel="nofollow">Apple / Outlook</a> <a class="small" href="/${m.slug}/${g}.ics" rel="nofollow" download>Download .ics</a>`;
}

export function areaPage(ctx, m, others, now) {
  const { cfg, stateNames } = ctx;
  const year = now.getUTCFullYear();
  const st = { name: stateNames[m.state], url: `/states/${stateSlug(m.state, stateNames)}/` };
  const trail = [{ name: 'Home', url: '/' }, st, { name: m.name, url: `/${m.slug}/` }];
  const c = m.climate;
  const crab = RULES.find((r) => r.id === 'crabgrass-preventer');
  const today = doy(now);
  const crabWin = windowFor(crab, c, m.season?.year === year ? m.season : null, { today });
  const current = m.season?.year === year ? seasonGdd(c, m.season, 32, doy(crab.when.start), today) : null;
  const also = m.cities.slice(1);
  const station = c.station;

  const panels = Object.entries(GRASS)
    .map(([g, info]) => `<div data-grass-panel="${g}"${g === m.grass ? '' : ' hidden'}><p class="small">${esc(info.examples)}.</p>${scheduleTable(m.plans[g], m)}<p class="cal">${calendarLinks(cfg, m, g)}</p></div>`)
    .join('');

  const main = `<article class="article area">
${crumbs(trail)}
<h1>${esc(m.name)}, ${esc(m.state)} lawn care schedule ${year}</h1>
<p class="lede">When to put down crabgrass preventer, fertilize, seed and treat for grubs in ${esc(m.name)}, worked out from ${c.years} years of NOAA weather records and updated daily with this season's temperatures and the National Weather Service forecast.</p>
${nowBox(m, now)}
<section>
<h2 id="schedule">Your ${year} schedule</h2>
<div class="switch" data-grass-switch role="group" aria-label="Grass type">${Object.entries(GRASS).map(([g, info]) => `<button type="button" data-grass="${g}" aria-pressed="${g === m.grass}">${esc(info.name)}</button>`).join('')}</div>
${panels}
<p class="small">Not sure which grass you have? Lawns in ${esc(stateNames[m.state])} are mostly ${esc(GRASS[m.grass].name.toLowerCase())}. See <a href="/cool-season-vs-warm-season-grass/">how to tell them apart</a>.</p>
</section>
${adUnit(cfg, 'inArticle', ctx)}
<section>
<h2 id="crabgrass">Crabgrass preventer timing in ${esc(m.name)}</h2>
<p>${crabWin && !crabWin.tooWarm ? `In a typical year the window runs <strong>${esc(rangeLabel(windowFor(crab, c, null)))}</strong>. ` : ''}${esc(crab.chartNote)}</p>
${gddChart({ climate: c, current, from: crab.when.from, to: crab.when.to, start: crab.when.start, year, today: doy(now) })}
</section>
<section>
<h2 id="frost">Frost dates</h2>
${frostBlock(c)}
</section>
${adUnit(cfg, 'afterContent', ctx)}
${also.length ? `<section><h2 id="covers">This page also covers</h2><p class="chips">${also.map((x) => `<span>${esc(x.name)}</span>`).join('')}</p><p class="small">Cities within ${cfg.lawn?.maxKm || 40} km of the same weather station.</p></section>` : ''}
<section class="method">
<h2 id="method">How these dates are worked out</h2>
<ul>
<li><strong>Weather station:</strong> ${esc(station.name)} (NOAA station ${esc(station.id)}), ${station.km} km from ${esc(m.name)}.</li>
<li><strong>Typical dates:</strong> daily high and low temperatures for ${esc(c.period)} (${c.years} complete years), from NOAA records served by the Regional Climate Centers' ACIS service.</li>
<li><strong>This season:</strong> observed temperatures up to yesterday, then the National Weather Service 7-day forecast, then the typical rate for the days after that.</li>
<li><strong>Timing rules:</strong> from university extension and turfgrass programs; each task's guide names its source.</li>
</ul>
<p class="small">Local conditions vary: south-facing slopes and areas near pavement warm up earlier than shaded or low-lying spots. Always follow the product label.</p>
</section>
${others.length ? `<section><h2>Other areas in ${esc(stateNames[m.state])}</h2><p class="chips">${others.map((o) => `<a href="/${o.slug}/">${esc(o.name)}</a>`).join('')}</p></section>` : ''}
</article>`;

  const n = m.next(m.grass);
  const desc = `${m.name}, ${m.state} lawn care dates for ${year}: crabgrass preventer${crabWin && !crabWin.tooWarm ? ` (typically ${rangeLabel(windowFor(crab, c, null))})` : ''}, fertilizer, grass seed and grub control, from NOAA data, updated daily.`;
  return layout(ctx, {
    path: `/${m.slug}/`,
    title: `${m.name}, ${m.state} Lawn Care Schedule ${year}`,
    fullTitle: `${m.name}, ${m.state} Lawn Care Schedule ${year}: Crabgrass Preventer & Fertilizer Dates`,
    description: desc,
    main,
    sidebar: false,
    hasLawnJs: true,
    ld: {
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'WebPage', name: `${m.name}, ${m.state} lawn care schedule ${year}`, description: desc, dateModified: isoDate(now), about: n ? n.rule.title : 'Lawn care timing' },
        breadcrumbLd(cfg, trail),
      ],
    },
  });
}

export function statePage(ctx, state, areas, now) {
  const { cfg, stateNames } = ctx;
  const name = stateNames[state];
  const url = `/states/${stateSlug(state, stateNames)}/`;
  const trail = [{ name: 'Home', url: '/' }, { name, url }];
  const crab = RULES.find((r) => r.id === 'crabgrass-preventer');
  const rows = areas
    .map((m) => {
      const w = windowFor(crab, m.climate, null);
      const f = m.climate.frost;
      const fd = (x) => (x ? label(doy(x)) : '—');
      return `<tr><th scope="row"><a href="/${m.slug}/">${esc(m.name)}</a></th><td>${w && !w.tooWarm ? esc(rangeLabel(w)) : 'Before mid-February'}</td><td>${fd(f.lastSpring.median)}</td><td>${fd(f.firstFall.median)}</td></tr>`;
    })
    .join('');
  const main = `<article class="article">
${crumbs(trail)}
<h1>Lawn care timing in ${esc(name)}</h1>
<p class="lede">Crabgrass preventer windows and frost dates for ${areas.length} ${areas.length === 1 ? 'area' : 'areas'} in ${esc(name)}, from NOAA weather records. Open your city for the full schedule, updated daily.</p>
<form class="finder" data-zip-finder><label for="zip-s">Your ZIP code</label><div class="finder__row"><input id="zip-s" name="zip" inputmode="numeric" autocomplete="postal-code" pattern="[0-9]{5}" maxlength="5" placeholder="e.g. 43215"><button type="submit">Show my dates</button></div><p class="finder__msg" data-zip-msg aria-live="polite"></p></form>
<div class="table-wrap"><table class="plan"><thead><tr><th scope="col">Area</th><th scope="col">Crabgrass preventer (typical)</th><th scope="col">Last spring frost</th><th scope="col">First fall frost</th></tr></thead><tbody>${rows}</tbody></table></div>
${adUnit(cfg, 'afterContent', ctx)}
</article>`;
  return layout(ctx, {
    path: url,
    title: `${name} Lawn Care Calendar: Crabgrass Preventer & Frost Dates by City`,
    description: `Typical crabgrass preventer windows and frost dates for ${areas.length} areas in ${name}, from NOAA data, with a daily-updated lawn schedule for each city.`,
    main,
    sidebar: false,
    hasLawnJs: true,
    ld: { '@context': 'https://schema.org', '@graph': [breadcrumbLd(cfg, trail)] },
  });
}

/** Home page body for the lawn site: ZIP finder, what is open now, states. */
export function lawnHome(ctx, models, now) {
  const { cfg, stateNames } = ctx;
  const { site } = cfg;
  const open = models
    .map((m) => ({ m, s: m.next(m.grass) }))
    .filter((x) => x.s && x.s.status.key === 'open')
    .slice(0, 24);
  const states = [...new Set(models.map((m) => m.state))].sort((a, b) => stateNames[a].localeCompare(stateNames[b]));
  const guides = ctx.articles.slice(0, 12);
  const main = `<section class="hero"><h1>${esc(site.headline)}</h1><p class="lede">${esc(site.intro)}</p>
<form class="finder finder--big" data-zip-finder><label for="zip">Your ZIP code</label><div class="finder__row"><input id="zip" name="zip" inputmode="numeric" autocomplete="postal-code" pattern="[0-9]{5}" maxlength="5" placeholder="e.g. 43215" required><button type="submit">Show my dates</button></div><button type="button" class="linkish" data-geo>Use my location</button><p class="finder__msg" data-zip-msg aria-live="polite"></p></form></section>
${open.length ? `<section><h2>Open now (${esc(now.toUTCString().slice(5, 16))})</h2><ul class="opennow">${open.map(({ m, s }) => `<li><a href="/${m.slug}/">${esc(m.name)}, ${esc(m.state)}</a>: ${esc(s.rule.short)}</li>`).join('')}</ul></section>` : ''}
${adUnit(cfg, 'listing', ctx)}
<section><h2>Browse by state</h2><p class="chips">${states.map((s) => `<a href="/states/${stateSlug(s, stateNames)}/">${esc(stateNames[s])}</a>`).join('')}</p></section>
${guides.length ? `<section><h2>Guides</h2><ul class="cards">${guides.map((a) => `<li class="card"><a href="${a.url}"><strong>${esc(a.title)}</strong><span>${esc(a.description)}</span></a></li>`).join('')}</ul></section>` : ''}`;
  return layout(ctx, {
    path: '/',
    title: site.name,
    fullTitle: `${site.name}: ${site.tagline}`,
    description: site.description,
    main,
    sidebar: false,
    hasLawnJs: true,
    ld: {
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'WebSite', name: site.name, url: site.url + '/', inLanguage: site.language },
        { '@type': 'Organization', name: site.name, url: site.url + '/' },
      ],
    },
  });
}

/** Write every lawn page, the ZIP lookup files and the calendar feeds. Returns sitemap entries. */
export function buildLawn({ ctx, lawn, outDir, now, out }) {
  const { cfg } = ctx;
  const models = lawn.areas.map((a) => areaModel(a, now));
  const byState = new Map();
  for (const m of models) {
    if (!byState.has(m.state)) byState.set(m.state, []);
    byState.get(m.state).push(m);
  }
  const entries = [];
  const generated = new Date(`${lawn.generated}T00:00:00Z`);

  for (const m of models) {
    const others = byState.get(m.state).filter((o) => o !== m).slice(0, 30);
    out(`/${m.slug}/`, areaPage(ctx, m, others, now));
    entries.push({ path: `/${m.slug}/`, lastmod: m.season ? now : generated });
    for (const g of Object.keys(GRASS)) {
      const events = m.plans[g]
        .filter((s) => s.win && s.status.key !== 'na' && !s.win.tooWarm)
        .map((s) => ({
          uid: `${m.slug}-${g}-${s.rule.id}-${s.year}@${cfg.site.url.replace(/^https?:\/\//, '')}`,
          title: `Lawn: ${s.rule.short}`,
          start: dateOf(s.year, s.win.start),
          end: dateOf(s.year, s.win.end),
          description: `${s.rule.title} window for ${m.name}, ${m.state} (${GRASS[g].name.toLowerCase()}). ${s.rule.calendarNote || ''}`.trim(),
          url: `${cfg.site.url}/${m.slug}/`,
        }));
      writeFile(path.join(outDir, m.slug, `${g}.ics`), ics({ name: `Lawn care: ${m.name}, ${m.state}`, events, now }));
    }
  }
  for (const [state, list] of byState) {
    const url = `/states/${stateSlug(state, ctx.stateNames)}/`;
    out(url, statePage(ctx, state, list.sort((a, b) => b.population - a.population), now));
    entries.push({ path: url, lastmod: generated });
  }

  // ZIP finder data: /zip/<first 3 digits>.json -> { zip: [slug, km] }, and /zip/areas.json for geolocation.
  const shards = {};
  const bySlug = new Map(lawn.areas.map((a) => [a.index, a.slug]));
  for (const [zip, [i, km]] of Object.entries(lawn.zips)) {
    const slug = bySlug.get(i);
    if (!slug) continue;
    (shards[zip.slice(0, 3)] ||= {})[zip] = [slug, km];
  }
  for (const [k, v] of Object.entries(shards)) writeFile(path.join(outDir, 'zip', `${k}.json`), JSON.stringify(v));
  writeFile(path.join(outDir, 'zip', 'areas.json'), JSON.stringify(models.map((m) => [m.slug, Number(m.lat.toFixed(3)), Number(m.lon.toFixed(3))])));

  return { models, entries, home: () => lawnHome(ctx, models, now) };
}

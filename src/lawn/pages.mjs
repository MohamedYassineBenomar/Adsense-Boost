// Renders the lawn timing pages: one page per area, one per state, the ZIP lookup files and calendar feeds.
import fs from 'node:fs';
import path from 'node:path';
import { esc, slugify, writeFile, isoDate } from '../lib/util.mjs';
import { layout, crumbs, breadcrumbLd, photoFigure } from '../lib/templates.mjs';
import { adUnit } from '../lib/ads.mjs';
import { useIcon, seasonName } from '../lib/art.mjs';
import { doy, label, mmdd } from './model.mjs';
import { schedule, seasonGdd, dateOf, windowFor, seasonOf, gddSpread } from './schedule.mjs';
import { ics, gddChart, rangeLabel } from './render-parts.mjs';
import { RULES, GRASS, defaultGrass } from './rules.mjs';

const STATUS_CLASS = { open: 'st st--open', upcoming: 'st st--soon', passed: 'st st--done', na: 'st st--na' };
const LONG_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** "March 25" for a day of year. Days outside 0-364 wrap into the neighbouring year. */
function longLabel(n) {
  const [mo, day] = mmdd(((Math.round(n) % 365) + 365) % 365).split('-').map(Number);
  return `${LONG_MONTHS[mo - 1]} ${day}`;
}
const longRange = (w) => `${longLabel(w.start)} to ${longLabel(w.end)}`;
const CRAB = RULES.find((r) => r.id === 'crabgrass-preventer');

/** A rule's typical-year window for an area's default grass, or null where it does not apply or the model does not fit. */
function typicalWin(m, id) {
  const rule = RULES.find((r) => r.id === id);
  if (!rule || (rule.grass !== 'all' && rule.grass !== m.grass)) return null;
  const w = windowFor(rule, m.climate, null);
  return w && !w.tooWarm ? { rule, w } : null;
}

/**
 * How far this season's crabgrass window has moved from the typical year once this season's own
 * temperatures count (positive = early). Null until a week of this season's count exists, or where
 * the model does not fit.
 */
export function seasonShift(m, now) {
  const { year, today } = seasonOf(now);
  if (m.season?.year !== year) return null;
  const typical = windowFor(CRAB, m.climate, null);
  const live = windowFor(CRAB, m.climate, m.season, { today });
  if (!typical || !live || typical.tooWarm || live.tooWarm) return null;
  const start = doy(CRAB.when.start);
  const { observedTo } = seasonGdd(m.climate, m.season, CRAB.when.base, start, today);
  if (observedTo < start + 7) return null;
  return { days: typical.start - live.start, typical, live, today };
}

function shiftLine(m, s) {
  const verb = s.live.start <= s.today ? 'opened' : 'opens';
  if (Math.abs(s.days) < 3) return `This season is running about on schedule in ${m.name}: the crabgrass preventer window ${verb} ${longLabel(s.live.start)}, close to the typical ${longLabel(s.typical.start)}.`;
  return `This season is running about ${Math.abs(s.days)} days ${s.days > 0 ? 'early' : 'late'} in ${m.name}: the crabgrass preventer window ${verb} ${longLabel(s.live.start)}, against ${longLabel(s.typical.start)} in a typical year.`;
}

/** One quotable answer for the top of an area page: the main dates, the reason and the source. */
function answerBox(m, shift) {
  const crab = typicalWin(m, CRAB.id);
  const seed = typicalWin(m, m.grass === 'cool' ? 'seed-cool' : 'seed-warm');
  const feed = typicalWin(m, m.grass === 'cool' ? 'fall-fertilizer-cool' : 'first-fertilizer-warm');
  const parts = [];
  if (crab) {
    const note = CRAB.stateNotes?.[m.state];
    parts.push(`Put down crabgrass preventer from ${longRange(crab.w)} in a typical year, before crabgrass seeds sprout (Michigan State University degree-day model${crab.w.early ? ', set earlier for mild winters as southern extension calendars advise' : ''}).${note?.short ? ` ${note.short}` : ''}`);
  }
  const more = [];
  if (seed) more.push(`sow seed from ${longRange(seed.w)}`);
  if (feed) more.push(`give the ${m.grass === 'cool' ? 'main feeding of the year' : 'first feeding'} from ${longRange(feed.w)}`);
  if (more.length) parts.push(`For ${GRASS[m.grass].name.toLowerCase()}, ${more.join(' and ')}.`);
  if (!parts.length) return '';
  return `<div class="answer"><p><strong>Short answer for ${esc(m.name)}:</strong> ${esc(parts.join(' '))}</p>${shift ? `<p class="answer__live">${esc(shiftLine(m, shift))}</p>` : ''}</div>`;
}

/** Date-and-time planner: the open and coming jobs, for the script that builds a calendar event. */
function plannerBlock(cfg, m) {
  const data = Object.fromEntries(
    Object.keys(GRASS).map((g) => [
      g,
      m.plans[g]
        .filter((s) => s.win && !s.win.tooWarm && (s.status.key === 'open' || s.status.key === 'upcoming'))
        .map((s) => ({ t: s.rule.short, s: isoDate(dateOf(s.year, s.win.start)), e: isoDate(dateOf(s.year, s.win.end)), l: rangeLabel(s.win) })),
    ])
  );
  if (!Object.values(data).some((list) => list.length)) return '';
  const json = JSON.stringify({ grass: m.grass, plans: data }).replace(/</g, '\\u003c');
  return `<form class="planner" data-planner data-city="${esc(`${m.name}, ${m.state}`)}" data-url="${esc(`${cfg.site.url}/${m.slug}/`)}" hidden>
<h3 id="plan">Pick your day</h3>
<p class="small">Choosing a day and a time makes a job more likely to get done. Pick one inside the window and save it to your calendar with a reminder.</p>
<div class="planner__row"><label>Job<select data-plan-task></select></label><label>Day<input type="date" data-plan-day></label><label>Time<input type="time" value="09:00" step="900" data-plan-time></label></div>
<p class="planner__out"><a class="btn" data-plan-google href="#" rel="nofollow noopener" target="_blank">Google Calendar</a> <a class="btn btn--ghost" data-plan-ics href="#" rel="nofollow" download="lawn-plan.ics">Apple / Outlook</a></p>
</form>
<script type="application/json" data-plan-data>${json}</script>`;
}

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
  const mapFile = path.join(dir, 'us-map.json');
  const map = fs.existsSync(mapFile) ? JSON.parse(fs.readFileSync(mapFile, 'utf8')) : null;
  return { areas: list, zips, generated, map };
}

export const stateSlug = (state, names) => slugify(names[state]);

/**
 * Guide shortcode: a line `{{lawn-table rule-id [rule-id…]}}` in an article becomes a table of typical
 * windows for the largest areas, one column per rule, linking each city to its live page.
 * Add the word `dated` to list the largest areas where the first rule has a date (for regional rules).
 */
export function expandLawnTables(body, lawn, { count = 20 } = {}) {
  if (!lawn || !body.includes('{{lawn-table')) return body;
  const bySize = [...lawn.areas].sort((a, b) => b.population - a.population);
  const dated = (r, a) => {
    const w = a.climate ? windowFor(r, a.climate, null) : null;
    return w && !w.tooWarm ? w : null;
  };
  return body.replace(/^\{\{lawn-table ([a-z0-9 -]+)\}\}$/gm, (line, ids) => {
    const words = ids.trim().split(/\s+/);
    const rules = words.filter((id) => id !== 'dated').map((id) => {
      const r = RULES.find((x) => x.id === id);
      if (!r) throw new Error(`lawn-table: unknown rule "${id}"`);
      return r;
    });
    const biggest = (words.includes('dated') ? bySize.filter((a) => dated(rules[0], a)) : bySize).slice(0, count);
    const head = rules.map((r) => `<th scope="col">${esc(r.grass === 'all' ? r.short : `${r.short} (${GRASS[r.grass].name.toLowerCase()})`)}</th>`).join('');
    const rows = biggest
      .map((a) => {
        const cells = rules.map((r) => {
          const w = dated(r, a);
          return `<td>${w ? esc(rangeLabel(w)) : '—'}</td>`;
        });
        return `<tr><th scope="row"><a href="/${a.slug}/">${esc(a.name)}, ${esc(a.state)}</a></th>${cells.join('')}</tr>`;
      })
      .join('');
    return `<div class="table-wrap"><table class="plan"><thead><tr><th scope="col">City</th>${head}</tr></thead><tbody>${rows}</tbody></table></div>`;
  });
}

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
      return `<tr><th scope="row">${useIcon(rule.icon)}<a href="${rule.guide}">${esc(rule.title)}</a></th><td>${esc(when)}${basis ? `<br><small>${basis}</small>` : ''}</td><td><span class="${STATUS_CLASS[status.key]}">${esc(status.text)}</span></td></tr>`;
    })
    .join('');
  return `<div class="table-wrap"><table class="plan"><caption class="sr">Lawn care schedule for ${esc(area.name)}</caption><thead><tr><th scope="col">Task</th><th scope="col">Best window</th><th scope="col">Status</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

/** Every source the timing rules use, once each, as links. */
function sourceLinks() {
  const seen = new Map();
  for (const r of RULES) {
    const notes = Object.values(r.stateNotes || {}).map((n) => n.source);
    for (const src of [r.source, ...(r.also || []), ...notes]) if (src && !seen.has(src.url)) seen.set(src.url, src);
  }
  return [...seen.values()].map((src) => `<a href="${esc(src.url)}" rel="noopener">${esc(src.name)}</a>`).join('; ');
}

function nowBox(m, now) {
  const n = m.next(m.grass);
  const fetched = m.season?.fetched ? new Date(m.season.fetched) : null;
  const fresh = fetched ? `Weather data updated ${esc(fetched.toUTCString().slice(5, 16))}.` : 'Typical dates from 25 years of records.';
  if (!n) return `<div class="now"><p><strong>Nothing due right now.</strong> The next season's dates appear here as soon as they are known.</p><p class="now__src">${fresh}</p></div>`;
  return `<div class="now now--${n.status.key}"><p class="now__label">${n.status.key === 'open' ? 'Right now' : 'Next up'} · ${esc(GRASS[m.grass].name)}</p><p class="now__task">${useIcon(n.rule.icon, 'ic ic--lg')}<a href="${n.rule.guide}">${esc(n.rule.title)}</a>: <strong>${esc(n.status.text)}</strong></p><p class="now__src">Window ${esc(rangeLabel(n.win))} (${n.win.basis === 'typical' ? 'typical year' : n.win.basis === 'forecast' ? 'from the forecast' : 'this season'}). ${fresh}</p></div>`;
}

/** Short answers to the questions people search for, from this area's typical dates. */
function qaBlock(m) {
  const typicalPlan = schedule(RULES, m.climate, null, new Date(Date.UTC(2001, 0, 1)), m.grass);
  const items = typicalPlan
    .filter((s) => s.win && s.rule.question && !s.win.tooWarm)
    .map(({ rule, win }) => {
      const q = rule.question.replace('{city}', m.name);
      const a = `In a typical year, ${rangeLabel(win)} for ${GRASS[m.grass].name.toLowerCase()} in ${m.name}. ${rule.calendarNote || ''}`;
      return `<details><summary>${esc(q)}</summary><p>${esc(a.trim())} <a href="${rule.guide}">Why this timing</a>.</p></details>`;
    });
  const f = m.climate.frost;
  if (f.lastSpring.median && f.yearsWithFrost >= m.climate.years / 2) {
    items.push(`<details><summary>${esc(`When is the last frost in ${m.name}?`)}</summary><p>${esc(`The middle date of the last spring frost (32°F) at ${m.climate.station.name} is ${label(doy(f.lastSpring.median))}, from ${m.climate.period}. In 1 year in 10 it came after ${label(doy(f.lastSpring.late))}.`)}</p></details>`);
  }
  return items.length ? `<section class="faq"><h2 id="questions">Quick answers for ${esc(m.name)}</h2>${items.join('')}</section>` : '';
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
  const { year, today } = seasonOf(now);
  const st = { name: stateNames[m.state], url: `/states/${stateSlug(m.state, stateNames)}/` };
  const trail = [{ name: 'Home', url: '/' }, st, { name: m.name, url: `/${m.slug}/` }];
  const c = m.climate;
  const crab = RULES.find((r) => r.id === 'crabgrass-preventer');
  const crabWin = windowFor(crab, c, m.season?.year === year ? m.season : null, { today });
  const spread = gddSpread(crab, c);
  const current = m.season?.year === year ? seasonGdd(c, m.season, 32, doy(crab.when.start), today) : null;
  const also = m.cities.slice(1);
  const station = c.station;
  const photo = ctx.photos?.[`grass-${m.grass}`] || null;
  const shift = seasonShift(m, now);
  const stateNote = crab.stateNotes?.[m.state];

  const panels = Object.entries(GRASS)
    .map(([g, info]) => `<div data-grass-panel="${g}"${g === m.grass ? '' : ' hidden'}><p class="small">${esc(info.examples)}.</p>${scheduleTable(m.plans[g], m)}<p class="cal">${calendarLinks(cfg, m, g)}</p></div>`)
    .join('');

  const main = `<article class="article area">
${crumbs(trail)}
<h1>${esc(m.name)}, ${esc(m.state)} lawn care schedule ${year}</h1>
${answerBox(m, shift)}
<p class="lede">When to put down crabgrass preventer, fertilize, seed, spray weeds, dethatch and treat for grubs in ${esc(m.name)}, worked out from ${c.years} years of NOAA weather records and updated daily with this season's temperatures and the National Weather Service forecast.</p>
${nowBox(m, now)}
<section>
<h2 id="schedule">Your ${year} schedule</h2>
<div class="switch" data-grass-switch role="group" aria-label="Grass type">${Object.entries(GRASS).map(([g, info]) => `<button type="button" data-grass="${g}" aria-pressed="${g === m.grass}">${esc(info.name)}</button>`).join('')}</div>
${panels}
${plannerBlock(cfg, m)}
<p class="small">Not sure which grass you have? This page starts with ${esc(GRASS[m.grass].name.toLowerCase())}, the better fit for ${esc(m.name)}'s climate. See <a href="/cool-season-vs-warm-season-grass/">how to tell them apart</a>.</p>
${photo ? photoFigure(photo, { cls: 'art--inline', sizes: '(min-width: 620px) 560px, 100vw' }) : ''}
</section>
${adUnit(cfg, 'inArticle', ctx)}
<section>
<h2 id="crabgrass">Crabgrass preventer timing in ${esc(m.name)}</h2>
${shift ? `<p><strong>${esc(shiftLine(m, shift))}</strong></p>` : ''}
<p>${crabWin && !crabWin.tooWarm ? `In a typical year the window runs <strong>${esc(rangeLabel(windowFor(crab, c, null)))}</strong>. ` : ''}${esc(crab.chartNote)}</p>
${crabWin?.early ? `<p>${esc(crab.earlyNote)}</p>` : ''}
${stateNote ? `<p class="note">${esc(stateNote.text)} <a href="${esc(stateNote.source.url)}" rel="noopener">${esc(stateNote.source.name)}</a>.</p>` : ''}
${spread ? `<p>The date moves with the weather. Over ${c.years} years of records the window opened by about <strong>${esc(label(spread.early))}</strong> in the earliest springs (1 year in 10) and not until about <strong>${esc(label(spread.late))}</strong> in the latest: a swing of ${spread.late - spread.early} days. <a href="/crabgrass-timing-by-year/">See how other cities compare</a>.</p>` : ''}
${gddChart({ climate: c, current, from: crab.when.from, to: crab.when.to, start: crab.when.start, year, today })}
</section>
<section>
<h2 id="frost">Frost dates</h2>
${frostBlock(c)}
</section>
${adUnit(cfg, 'afterContent', ctx)}
${qaBlock(m)}
${also.length ? `<section><h2 id="covers">This page also covers</h2><p class="chips">${also.map((x) => `<span>${esc(x.name)}</span>`).join('')}</p><p class="small">Cities within ${cfg.lawn?.maxKm || 40} km of the same weather station.</p></section>` : ''}
<section class="method">
<h2 id="method">How these dates are worked out</h2>
<ul>
<li><strong>Weather station:</strong> ${esc(station.name)} (NOAA station ${esc(station.id)}), ${station.km} km from ${esc(m.name)}.</li>
<li><strong>Typical dates:</strong> daily high and low temperatures for ${esc(c.period)} (${c.years} complete years), from NOAA records served by the Regional Climate Centers' ACIS service.</li>
<li><strong>This season:</strong> observed temperatures up to yesterday, then the National Weather Service 7-day forecast, then the typical rate for the days after that.</li>
<li><strong>Timing rules:</strong> from university extension and turfgrass programs, listed below; each task's guide explains its rule.</li>
</ul>
<p class="small">Sources: ${sourceLinks()}.</p>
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
    image: photo?.url,
    ld: {
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'WebPage', name: `${m.name}, ${m.state} lawn care schedule ${year}`, description: desc, dateModified: isoDate(now), about: n ? n.rule.title : 'Lawn care timing', ...(photo ? { image: photo.images.map((u) => cfg.site.url + u) } : {}) },
        breadcrumbLd(cfg, trail),
      ],
    },
  });
}

export function statePage(ctx, state, areas, now) {
  const { cfg, stateNames } = ctx;
  const name = stateNames[state];
  const { year } = seasonOf(now);
  const url = `/states/${stateSlug(state, stateNames)}/`;
  const trail = [{ name: 'Home', url: '/' }, { name, url }];
  const crab = RULES.find((r) => r.id === 'crabgrass-preventer');
  const typical = (id, m) => {
    const r = RULES.find((x) => x.id === id);
    return r && (r.grass === 'all' || r.grass === m.grass) ? windowFor(r, m.climate, null) : null;
  };
  const cell = (w, early = false) => (w && !w.tooWarm ? esc(rangeLabel(w)) : w?.tooWarm && early ? 'Before mid-February' : '—');
  const grassShort = { cool: 'Cool', warm: 'Warm' };

  const jobRows = areas
    .map((m) => {
      const feed = typical(m.grass === 'warm' ? 'first-fertilizer-warm' : 'spring-fertilizer-cool', m);
      const seed = typical(m.grass === 'warm' ? 'seed-warm' : 'seed-cool', m);
      return `<tr><th scope="row"><a href="/${m.slug}/">${esc(m.name)}</a></th><td data-label="Main grass">${grassShort[m.grass]}</td><td data-label="Crabgrass preventer">${cell(windowFor(crab, m.climate, null), true)}</td><td data-label="Spring fertilizer">${cell(feed)}</td><td data-label="Grass seed">${cell(seed)}</td><td data-label="Grub control">${cell(typical('grub-preventive', m))}</td></tr>`;
    })
    .join('');
  const frostRows = areas
    .map((m) => {
      const f = m.climate.frost;
      const fd = (x) => (x ? label(doy(x)) : '—');
      return `<tr><th scope="row"><a href="/${m.slug}/">${esc(m.name)}</a></th><td data-label="Last spring frost">${fd(f.lastSpring.median)}</td><td data-label="First fall frost">${fd(f.firstFall.median)}</td></tr>`;
    })
    .join('');

  const main = `<article class="article">
${crumbs(trail)}
<h1>${esc(name)} lawn care calendar ${year}</h1>
<p class="lede">When to put down pre-emergent, fertilize, plant grass seed, aerate and treat for grubs in ${esc(name)}: typical dates for ${areas.length} ${areas.length === 1 ? 'area' : 'areas'}, worked out from 25 years of NOAA weather records. Open your city for its full schedule, updated daily.</p>
${stateSummary(name, areas, crab)}
<form class="finder" data-zip-finder><label for="zip-s">Your ZIP code</label><div class="finder__row"><input id="zip-s" name="zip" inputmode="numeric" autocomplete="postal-code" pattern="[0-9]{5}" maxlength="5" placeholder="e.g. 43215"><button type="submit">Show my dates</button></div><p class="finder__msg" data-zip-msg aria-live="polite"></p></form>
${stateQuestions(name, areas)}
${adUnit(cfg, 'inArticle', ctx)}
<section>
<h2 id="by-city">Main lawn jobs by city</h2>
<p class="small">Typical-year windows for each area's main grass type. Each city's page shows this season's dates, updated daily from observed temperatures and the National Weather Service forecast.</p>
<div class="table-wrap"><table class="plan plan--labels"><thead><tr><th scope="col">Area</th><th scope="col">Grass</th><th scope="col">Crabgrass preventer</th><th scope="col">Spring fertilizer</th><th scope="col">Grass seed</th><th scope="col">Grub control</th></tr></thead><tbody>${jobRows}</tbody></table></div>
</section>
<section>
<h2 id="frost">Frost dates in ${esc(name)}</h2>
<p class="small">Middle dates of the last spring frost and first fall frost (32°F) at each area's NOAA station.</p>
<div class="table-wrap"><table class="plan plan--labels"><thead><tr><th scope="col">Area</th><th scope="col">Last spring frost</th><th scope="col">First fall frost</th></tr></thead><tbody>${frostRows}</tbody></table></div>
</section>
${adUnit(cfg, 'afterContent', ctx)}
<section class="method">
<h2 id="method">Where these dates come from</h2>
<p class="small">Each area uses its nearest NOAA weather station with a long, complete record. The timing rules come from university extension and turfgrass programs: ${sourceLinks()}. Local conditions vary; always follow the product label.</p>
</section>
</article>`;
  const desc = `When to apply pre-emergent, fertilize, seed, aerate and treat grubs in ${name}: typical dates for ${areas.length} ${areas.length === 1 ? 'area' : 'areas'} from 25 years of NOAA data, plus a daily-updated schedule for each city.`;
  const image = ctx.ogImage?.(`state-${stateSlug(state, stateNames)}`);
  return layout(ctx, {
    path: url,
    image,
    title: `${name} Lawn Care Calendar ${year}`,
    fullTitle: `${name} Lawn Care Calendar ${year}: Pre-Emergent, Fertilizer & Grass Seed Dates`,
    description: desc,
    main,
    sidebar: false,
    hasLawnJs: true,
    ld: {
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'WebPage', name: `${name} lawn care calendar ${year}`, description: desc, ...(image ? { primaryImageOfPage: cfg.site.url + image } : {}) },
        breadcrumbLd(cfg, trail),
      ],
    },
  });
}

/**
 * One short section per question people search for ("When should I plant grass seed in Ohio?"),
 * answered with the state's own spread of typical dates, earliest area to latest.
 */
function stateQuestions(name, areas) {
  const mixed = new Set(areas.map((m) => m.grass)).size > 1;
  const groups = new Map();
  for (const rule of RULES) {
    if (!rule.question) continue;
    const members = areas.filter((m) => rule.grass === 'all' || rule.grass === m.grass);
    if (!members.length) continue;
    const wins = members.map((m) => ({ m, w: windowFor(rule, m.climate, null) }));
    const dated = wins.filter((x) => x.w && !x.w.tooWarm).sort((a, b) => a.w.start - b.w.start);
    const tooWarm = wins.filter((x) => x.w?.tooWarm);
    const none = wins.filter((x) => !x.w);
    if (!dated.length && !tooWarm.length) continue;
    const parts = [];
    const n = members.length;
    if (dated.length === 1) {
      parts.push(`In a typical year the window is ${rangeLabel(dated[0].w)} in ${dated[0].m.name}.`);
    } else if (dated.length) {
      const first = dated[0];
      const last = dated[dated.length - 1];
      if (last.w.start - first.w.start >= 3) {
        parts.push(`In a typical year the window opens earliest in ${first.m.name} (${rangeLabel(first.w)}) and latest in ${last.m.name} (${rangeLabel(last.w)}).`);
      } else {
        parts.push(`In a typical year the window runs about ${rangeLabel(dated[Math.floor(dated.length / 2)].w)} across ${dated.length === n ? `all ${n}` : dated.length} areas.`);
      }
    }
    if (tooWarm.length) {
      const names = tooWarm.slice(0, 3).map((x) => x.m.name).join(', ');
      parts.push(`In ${tooWarm.length === 1 ? names : `${tooWarm.length} areas (${names}${tooWarm.length > 3 ? ' and others' : ''})`}, winters are warm enough that it opens before mid-February.`);
    }
    if (none.length && rule.naText) {
      const why = rule.naText.replace(/^Not timed here:\s*/i, '').replace(/\.?$/, '.');
      parts.push(`No date for ${none.length} of ${n} areas. ${why.charAt(0).toUpperCase()}${why.slice(1)}`);
    }
    const own = rule.stateNotes?.[areas[0]?.state];
    if (own) parts.push(own.text);
    const question = rule.question.replace('{city}', name);
    const text = parts.join(' ');
    const line = mixed && rule.grass !== 'all' ? `${GRASS[rule.grass].name}: ${text.charAt(0).toLowerCase()}${text.slice(1)}` : text;
    if (!groups.has(question)) groups.set(question, { guide: rule.guide, lines: [] });
    groups.get(question).lines.push(line);
  }
  if (!groups.size) return '';
  const sections = [...groups.entries()].map(([q, g]) => {
    const more = ` <a href="${g.guide}">How this is timed</a>.`;
    const body = g.lines.length > 1 ? `<ul>${g.lines.map((l, i) => `<li>${esc(l)}${i === g.lines.length - 1 ? more : ''}</li>`).join('')}</ul>` : `<p>${esc(g.lines[0])}${more}</p>`;
    return `<h3>${esc(q)}</h3>${body}`;
  });
  return `<section><h2 id="when">When to do each lawn job in ${esc(name)}</h2>${sections.join('\n')}</section>`;
}

/** One paragraph of facts that differ from state to state: earliest and latest windows, frost spread. */
function stateSummary(name, areas, crab) {
  const wins = areas
    .map((m) => ({ m, w: windowFor(crab, m.climate, null) }))
    .filter((x) => x.w && !x.w.tooWarm)
    .sort((a, b) => a.w.start - b.w.start);
  const parts = [];
  if (wins.length >= 2 && wins[wins.length - 1].w.start - wins[0].w.start >= 3) {
    const first = wins[0];
    const last = wins[wins.length - 1];
    parts.push(`In a typical year the crabgrass preventer window opens first in ${first.m.name} (around ${label(first.w.start)}) and last in ${last.m.name} (around ${label(last.w.start)}), ${last.w.start - first.w.start} days apart.`);
  } else if (wins.length) {
    parts.push(`In a typical year the crabgrass preventer window opens around ${label(wins[0].w.start)}.`);
  }
  const frosts = areas.filter((m) => m.climate.frost.lastSpring.median && m.climate.frost.yearsWithFrost >= m.climate.years / 2)
    .map((m) => ({ m, d: doy(m.climate.frost.lastSpring.median) }))
    .sort((a, b) => a.d - b.d);
  if (frosts.length >= 2 && frosts[frosts.length - 1].d - frosts[0].d >= 3) {
    parts.push(`The last spring frost usually comes by ${label(frosts[0].d)} in ${frosts[0].m.name} but not until ${label(frosts[frosts.length - 1].d)} in ${frosts[frosts.length - 1].m.name}.`);
  }
  const warm = areas.filter((m) => defaultGrass(m.climate) === 'warm').length;
  parts.push(warm === areas.length ? `Lawns across ${name} are mostly warm-season grass.` : warm === 0 ? `Lawns across ${name} are mostly cool-season grass.` : `${name} spans both: ${warm} of these areas are mostly warm-season grass, the rest cool-season.`);
  const spread = areas.length > 1 && (wins.length >= 2 && wins[wins.length - 1].w.start - wins[0].w.start >= 3);
  return `<p>${esc(parts.join(' '))}${spread ? ' That spread is why one calendar for the whole state gets the timing wrong.' : ''}</p>`;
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
  const main = `<section class="hero hero--art"><h1>${esc(site.headline)}</h1><p class="lede">${esc(site.intro)}</p>
<form class="finder finder--big" data-zip-finder><label for="zip">Your ZIP code</label><div class="finder__row"><input id="zip" name="zip" inputmode="numeric" autocomplete="postal-code" pattern="[0-9]{5}" maxlength="5" placeholder="e.g. 43215" required><button type="submit">Show my dates</button></div><button type="button" class="linkish" data-geo>Use my location</button><p class="finder__msg" data-zip-msg aria-live="polite"></p></form>
<figure class="art art--hero"><img src="/img/season-${seasonName(now)}.svg" alt="Illustration: a house and lawn in ${seasonName(now)}" width="1200" height="420" decoding="async"></figure></section>
${open.length ? `<section><h2>Open now (${esc(now.toUTCString().slice(5, 16))})</h2><ul class="opennow">${open.map(({ m, s }) => `<li><a href="/${m.slug}/">${esc(m.name)}, ${esc(m.state)}</a>: ${esc(s.rule.short)}</li>`).join('')}</ul><p><a href="/this-week/">Everything open this week, by task →</a> · <a href="/map/">See it on the map →</a></p></section>` : '<section><p><a href="/this-week/">This week in lawn care →</a> · <a href="/map/">Lawn care map →</a></p></section>'}
${adUnit(cfg, 'listing', ctx)}
<section><h2>Browse by state</h2><p class="chips">${states.map((s) => `<a href="/states/${stateSlug(s, stateNames)}/">${esc(stateNames[s])}</a>`).join('')}</p></section>
${guides.length ? `<section><h2>Guides</h2><ul class="cards">${guides.map((a) => `<li class="card"><a href="${a.url}">${a.art ? useIcon(a.art.split(/\s+/)[1], 'ic ic--chip') : ''}<strong>${esc(a.title)}</strong><span>${esc(a.description)}</span></a></li>`).join('')}</ul></section>` : ''}`;
  return layout(ctx, {
    path: '/',
    image: ctx.ogImage?.('home'),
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

/** Nationwide view: for each task, the areas where its window is open now or opens within 7 days. */
/** Tasks on the map: one per job, taking whichever rule fits each area's main grass. */
const MAP_TASKS = [
  { key: 'crabgrass', name: 'Crabgrass preventer', ids: ['crabgrass-preventer'] },
  { key: 'feed', name: 'Spring fertilizer', ids: ['spring-fertilizer-cool', 'first-fertilizer-warm'] },
  { key: 'weeds', name: 'Spring weed killer', ids: ['broadleaf-spring-cool'] },
  { key: 'mow', name: 'First mowing', ids: ['mow-first-cool', 'mow-first-warm'] },
  { key: 'grubs', name: 'Grub control', ids: ['grub-preventive'] },
  { key: 'seed', name: 'Grass seed', ids: ['seed-cool', 'seed-warm'] },
  { key: 'aerate', name: 'Aeration', ids: ['aerate-cool', 'aerate-warm'] },
  { key: 'fallfeed', name: 'Fall fertilizer', ids: ['fall-fertilizer-cool'] },
  { key: 'fallweeds', name: 'Fall weed killer', ids: ['broadleaf-fall-cool'] },
  { key: 'dormant', name: 'Dormant seeding', ids: ['dormant-seed-cool'] },
];
const MAP_STATES = [
  ['o', 'Open now'],
  ['s', 'Opens within 14 days'],
  ['l', 'Later this season'],
  ['d', 'Done for this year'],
  ['n', 'No date here'],
];

/** The /map/ page: every area as a dot, coloured by where it stands for the chosen job. Rebuilt daily. */
export function mapPage(ctx, models, map, now) {
  const { cfg } = ctx;
  const day = now.toUTCString().slice(5, 16);
  const code = (m, task) => {
    const s = m.plans[m.grass].find((x) => task.ids.includes(x.rule.id) && x.win);
    if (!s || s.win.tooWarm) return 'n';
    if (s.status.key === 'open') return 'o';
    if (s.status.key === 'upcoming') return s.status.days <= 14 ? 's' : 'l';
    return s.status.key === 'passed' ? 'd' : 'n';
  };
  const placed = models.filter((m) => map.points[m.slug]);
  const codes = new Map(placed.map((m) => [m.slug, MAP_TASKS.map((t) => code(m, t)).join('')]));
  const counts = MAP_TASKS.map((t, i) => Object.fromEntries(MAP_STATES.map(([k]) => [k, placed.filter((m) => codes.get(m.slug)[i] === k).length])));
  // Open on the job that is most active right now.
  let first = 0;
  counts.forEach((c, i) => { if (c.o * 2 + c.s > counts[first].o * 2 + counts[first].s) first = i; });
  const dots = placed
    .sort((a, b) => a.population - b.population)
    .map((m) => {
      const [x, y] = map.points[m.slug];
      const z = m.population > 1000000 ? 3 : m.population > 300000 ? 2 : 1;
      const c = codes.get(m.slug);
      return `<a href="/${m.slug}/"><circle class="z${z}" cx="${x}" cy="${y}" r="${3.5 + z}" data-s="${c}" data-st="${c[first]}"><title>${esc(m.name)}, ${esc(m.state)}</title></circle></a>`;
    })
    .join('');
  const legend = MAP_STATES.map(([k, label]) => `<li><span class="usmap__key" data-st="${k}"></span>${esc(label)} <b data-count="${k}">${counts[first][k]}</b></li>`).join('');
  const buttons = MAP_TASKS.map((t, i) => `<button type="button" data-task="${i}" aria-pressed="${i === first}">${esc(t.name)}</button>`).join('');
  const summary = MAP_TASKS.map((t, i) => {
    const open = placed.filter((m) => codes.get(m.slug)[i] === 'o').sort((a, b) => b.population - a.population);
    const soon = placed.filter((m) => codes.get(m.slug)[i] === 's').sort((a, b) => b.population - a.population);
    const names = (list) => list.slice(0, 8).map((m) => `<a href="/${m.slug}/">${esc(m.name)}, ${esc(m.state)}</a>`).join(', ') + (list.length > 8 ? ' and others' : '');
    const bits = [];
    if (open.length) bits.push(`open now in ${open.length} ${open.length === 1 ? 'area' : 'areas'} (${names(open)})`);
    if (soon.length) bits.push(`opening within 14 days in ${soon.length} (${names(soon)})`);
    const later = counts[i].l;
    if (!bits.length) bits.push(later ? `not open anywhere yet; opens later this season in ${later} areas` : 'not open anywhere right now');
    return `<li><strong>${esc(t.name)}:</strong> ${bits.join('; ')}.</li>`;
  }).join('');
  const main = `<article class="article article--wide">
${crumbs([{ name: 'Home', url: '/' }, { name: 'Map', url: '/map/' }])}
<h1>Lawn care map: what to do now across the US</h1>
<p class="lede">Where each lawn job's window is open today, opening soon or done, for ${placed.length} US areas and each area's main grass type. Worked out from 25 years of NOAA records, this season's temperatures and the National Weather Service forecast. Updated ${esc(day)}.</p>
<div class="switch switch--wrap" data-map-switch role="group" aria-label="Lawn job">${buttons}</div>
<figure class="usmap" data-map>
<p class="usmap__now">Showing: <strong data-map-task>${esc(MAP_TASKS[first].name)}</strong></p>
<div class="usmap__frame"><img src="/img/us-base.svg" alt="" width="${map.width}" height="${map.height}"><svg viewBox="0 0 ${map.width} ${map.height}" role="img" aria-label="Map of US areas coloured by lawn job status">${dots}</svg></div>
<figcaption><ul class="usmap__legend">${legend}</ul><p class="small">Tap a dot to open that area's full schedule. Dot size follows city population.</p></figcaption>
</figure>
<script type="application/json" data-map-counts>${JSON.stringify({ counts, names: MAP_TASKS.map((t) => t.name) })}</script>
${adUnit(cfg, 'inArticle', ctx)}
<section>
<h2 id="today">Today, job by job</h2>
<ul>${summary}</ul>
<p><a href="/this-week/">This week in lawn care, by task →</a></p>
</section>
<section class="method">
<h2 id="method">How the map works</h2>
<p class="small">Each dot is one area: the cities within ${cfg.lawn?.maxKm || 40} km of a NOAA weather station with a long record. Its colour comes from the same dates as the area's own page, for the grass type that fits its climate best, so a cool-season job shows no date where lawns are mostly warm-season grass. Base map: US Census Bureau cartographic boundaries. Timing rules: ${sourceLinks()}.</p>
</section>
${adUnit(cfg, 'afterContent', ctx)}
</article>`;
  return layout(ctx, {
    path: '/map/',
    image: ctx.ogImage?.('map'),
    title: 'Lawn Care Map: What to Do Now Across the US',
    fullTitle: 'Lawn Care Map: When to Apply Pre-Emergent, Fertilize and Seed, Live by City',
    description: `Live US map of lawn care timing for ${placed.length} areas: where crabgrass preventer, fertilizer, grass seed, grub control and aeration windows are open now or opening soon. Updated daily.`,
    main,
    sidebar: false,
    hasLawnJs: true,
  });
}

export function weekPage(ctx, models, now) {
  const { cfg } = ctx;
  const day = now.toUTCString().slice(0, 16);
  const groups = new Map();
  for (const m of models) {
    for (const s of m.plans[m.grass]) {
      if (!s.win || s.win.tooWarm) continue;
      const soon = s.status.key === 'upcoming' && s.status.days <= 7;
      if (s.status.key !== 'open' && !soon) continue;
      const key = s.rule.short;
      if (!groups.has(key)) groups.set(key, { rule: s.rule, open: [], soon: [] });
      groups.get(key)[soon ? 'soon' : 'open'].push({ m, s });
    }
  }
  const link = ({ m, s }) => `<a href="/${m.slug}/">${esc(m.name)}, ${esc(m.state)}</a>${s.status.key === 'upcoming' ? ` <small>(in ${s.status.days} d)</small>` : ''}`;
  const sections = [...groups.values()]
    .sort((a, b) => b.open.length + b.soon.length - (a.open.length + a.soon.length))
    .map((g) => `<section><h2>${useIcon(g.rule.icon, 'ic ic--lg')}${esc(g.rule.short)}</h2>
${g.open.length ? `<p><strong>Open now in ${g.open.length} ${g.open.length === 1 ? 'area' : 'areas'}:</strong> ${g.open.map(link).join(', ')}.</p>` : ''}
${g.soon.length ? `<p><strong>Opens within 7 days in ${g.soon.length}:</strong> ${g.soon.map(link).join(', ')}.</p>` : ''}
<p class="small"><a href="${g.rule.guide}">How ${esc(g.rule.short.toLowerCase())} timing works</a></p></section>`)
    .join('\n');
  const main = `<article class="article">
${crumbs([{ name: 'Home', url: '/' }, { name: 'This week', url: '/this-week/' }])}
<h1>This week in lawn care</h1>
<p class="lede">Lawn jobs whose window is open now or opens in the next 7 days, across ${models.length} US areas, for each area's main grass type. Updated ${esc(day)} from NOAA data and the National Weather Service forecast. <a href="/map/">See it on the map</a>.</p>
${sections || '<p>No lawn windows are open anywhere right now: most lawns are dormant. The spring windows start opening in the South in February.</p>'}
${adUnit(cfg, 'afterContent', ctx)}
</article>`;
  return layout(ctx, {
    path: '/this-week/',
    image: ctx.ogImage?.('week'),
    title: 'This Week in Lawn Care: What to Do Now, by City',
    description: `Lawn care tasks open now or opening this week in ${models.length} US areas: crabgrass preventer, fertilizer, grass seed, weed killer, grub control. Updated daily.`,
    main,
    sidebar: false,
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
  // Fingerprints of what each page says (dates and statuses, plus the page code), so the sitemap date
  // and IndexNow move only on a real change, not on the daily countdown.
  const code = ctx.codeHash || '';
  const plansSig = (m) => Object.values(m.plans).map((plan) => plan.map((s) => [s.rule.id, s.win?.start ?? null, s.win?.end ?? null, s.status.key]));
  const statusSig = models.map((m) => [m.slug, m.plans[m.grass].map((s) => s.status.key[0]).join('')]);

  for (const m of models) {
    const others = byState.get(m.state).filter((o) => o !== m).slice(0, 30);
    out(`/${m.slug}/`, areaPage(ctx, m, others, now));
    entries.push({ path: `/${m.slug}/`, lastmod: m.season ? now : generated, managed: true, fp: [code, plansSig(m), seasonShift(m, now)?.days ?? null] });
    for (const g of Object.keys(GRASS)) {
      const events = m.plans[g]
        .filter((s) => s.win && s.status.key !== 'na' && !s.win.tooWarm)
        .map((s) => {
          const url = `${cfg.site.url}/${m.slug}/`;
          const basis = s.win.basis === 'typical' ? 'typical year' : "from this season's weather";
          return {
            uid: `${m.slug}-${g}-${s.rule.id}-${dateOf(s.year, s.win.end).getUTCFullYear()}@${cfg.site.url.replace(/^https?:\/\//, '')}`,
            title: `${s.rule.short} window · ${m.name}`,
            start: dateOf(s.year, s.win.start),
            end: dateOf(s.year, s.win.end),
            description: `Your ${s.rule.short.toLowerCase()} window in ${m.name}, ${m.state} is set: ${rangeLabel(s.win)} (${basis}, ${GRASS[g].name.toLowerCase()}). ${s.rule.calendarNote || ''} The dates move with the weather, so check the latest before you buy or apply.`.replace(/\s+/g, ' ').trim(),
            url,
            // Two reminders: three days ahead to get ready, then the opening day (9 a.m. local time).
            alarms: [
              { trigger: '-P2DT15H', text: `${s.rule.short} window in ${m.name} opens in 3 days. Today's dates: ${url}` },
              { trigger: 'PT9H', text: `${s.rule.short} window in ${m.name} is open. Latest dates: ${url}` },
            ],
          };
        });
      writeFile(path.join(outDir, m.slug, `${g}.ics`), ics({ name: `Lawn care: ${m.name}, ${m.state}`, events, now }));
    }
  }
  for (const [state, list] of byState) {
    const url = `/states/${stateSlug(state, ctx.stateNames)}/`;
    out(url, statePage(ctx, state, list.sort((a, b) => b.population - a.population), now));
    entries.push({ path: url, lastmod: generated, managed: true, fp: [code, state, list.map((m) => m.slug)] });
  }

  out('/this-week/', weekPage(ctx, models, now));
  entries.push({ path: '/this-week/', lastmod: now, managed: true, fp: [code, statusSig] });
  if (lawn.map) {
    out('/map/', mapPage(ctx, models, lawn.map, now));
    entries.push({ path: '/map/', lastmod: now, managed: true, fp: [code, statusSig] });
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

  return { models, entries, homeFp: [code, statusSig], home: () => lawnHome(ctx, models, now) };
}

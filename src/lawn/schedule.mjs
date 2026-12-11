// Turns timing rules + an area's climate + this season's data into dated windows with a status.
import { cumulative, crossing, doy, gdd, label, mmdd } from './model.mjs';

const DAY = 86400000;

/** UTC Date for a day-of-year in a given year. Negative days fall in the year before, days past 364 in the year after. */
export function dateOf(year, d) {
  if (d < 0) return dateOf(year - 1, d + 365);
  if (d > 364) return dateOf(year + 1, d - 365);
  const [m, day] = mmdd(d).split('-').map(Number);
  return new Date(Date.UTC(year, m - 1, day));
}

/**
 * GDD series for this season: observed days, then forecast days, then typical (median) daily increments.
 * Returns { series: [365], observedTo, forecastTo } where the indexes are days of year.
 */
export function seasonGdd(climate, season, base, start, today = 364) {
  const curve = base === 32 ? climate.gdd32.p50 : climate.gdd50.p50;
  const typical = (i) => (i > 0 ? Math.max(0, (curve[i] ?? 0) - (curve[i - 1] ?? 0)) : 0);
  const daily = new Array(365).fill(null);
  let observedTo = -1;
  let forecastTo = -1;
  if (season) {
    for (const [date, mx, mn] of season.observed || []) {
      if (date.endsWith('-02-29')) continue;
      const v = gdd(mx, mn, base);
      if (v == null) continue;
      const i = doy(date);
      if (i >= today) continue; // only days before today count as observed
      daily[i] = v;
      observedTo = Math.max(observedTo, i);
    }
    for (const f of season.forecast || []) {
      if (!f.date.startsWith(String(season.year)) || f.date.endsWith('-02-29')) continue;
      const i = doy(f.date);
      if (i <= observedTo || i < today) continue;
      daily[i] = gdd(f.max, f.min, base);
      forecastTo = Math.max(forecastTo, i);
    }
  }
  // Missing observed days are filled with the typical increment; days after the data use it too.
  const series = cumulative(daily, start, typical);
  return { series, observedTo, forecastTo: Math.max(forecastTo, observedTo) };
}

/** First day of year on which a smoothed normal series crosses `value` going up (spring) or down (fall). */
export function normalCrossing(values, value, direction, from = 0, to = 364) {
  for (let i = Math.max(from, 1); i <= to; i++) {
    if (direction === 'up' && values[i - 1] < value && values[i] >= value) return i;
    if (direction === 'down' && values[i - 1] > value && values[i] <= value) return i;
  }
  return null;
}

/**
 * Window for one rule, in days of year, with how it was found:
 *   basis: 'observed' (already happened this season), 'forecast', or 'typical' (from 25 years of records).
 * Returns null when the rule does not apply to this climate (e.g. a frost rule where frost is rare).
 */
export function windowFor(rule, climate, season, { live = true, today = 364 } = {}) {
  if (rule.applies && !rule.applies(climate)) return null;
  const win = windowOf(rule.when, climate, season, { live, today });
  if (win || !rule.fallback) return win;
  return windowOf(rule.fallback, climate, season, { live, today });
}

/**
 * How far a degree-day window's opening day moves from year to year: the day by which the count had
 * reached `from` in 1 year in 10 (an early spring), in half of the years, and in 9 years in 10 (a late
 * spring). Base 32°F only, and only where the count is used as it stands: the warm-winter variants are
 * cut short by the counting start date, so their spread would be understated.
 */
export function gddSpread(rule, climate) {
  const w = rule.when;
  if (w.type !== 'gdd' || w.base !== 32) return null;
  const win = windowFor(rule, climate, null);
  if (!win || win.tooWarm || win.early) return null;
  const start = doy(w.start);
  const [early, typical, late] = [climate.gdd32.p90, climate.gdd32.p50, climate.gdd32.p10].map((curve) => crossing(curve, w.from, start));
  if (early == null || typical == null || late == null) return null;
  return { early, typical, late };
}

/** Which `early` variant of a gdd rule fits this climate, if any. */
export function earlyVariant(w, climate) {
  if (!w.early) return null;
  const mean = climate.normals.tmax.map((mx, i) => (mx + climate.normals.tmin[i]) / 2);
  const typical = crossing(w.base === 32 ? climate.gdd32.p50 : climate.gdd50.p50, w.from, doy(w.start));
  for (const e of w.early) {
    if (e.minMean != null && Math.min(...mean) >= e.minMean) return e;
    if (e.typicalBy != null && typical != null && typical <= doy(e.typicalBy)) return e;
  }
  return null;
}

function windowOf(w, climate, season, { live, today }) {
  if (w.type === 'gdd') {
    const start = doy(w.start);
    const { series, observedTo, forecastTo } = seasonGdd(climate, live ? season : null, w.base, start, today);
    const a = crossing(series, w.from, start);
    const b = crossing(series, w.to, start);
    if (a == null) return null;
    const basisOf = (i) => (i == null ? 'typical' : i <= observedTo ? 'observed' : i <= forecastTo ? 'forecast' : 'typical');
    const early = earlyVariant(w, climate);
    if (early) {
      // Warm winters: the window is the weeks before the count reaches `from`, which still moves with this season.
      return { start: clampDay(a - early.fromLead), end: clampDay(a - early.toLead), basis: basisOf(a), endBasis: basisOf(a), early: true };
    }
    // A window that opens on the very first counting day means the threshold is usually met earlier
    // than the model's start: the model does not fit this climate.
    if (a <= start + 1) return { start: a, end: b ?? 364, basis: basisOf(a), endBasis: basisOf(b), tooWarm: true };
    return { start: a, end: b ?? Math.min(364, a + 21), basis: basisOf(a), endBasis: basisOf(b) };
  }
  if (w.type === 'frost') {
    const f = climate.frost;
    const anchor = w.anchor === 'lastSpring' ? f.lastSpring.median : f.firstFall.median;
    if (!anchor || f.yearsWithFrost < climate.years / 2) return null;
    const base = doy(anchor);
    return { start: clampDay(base + w.fromDays), end: clampDay(base + w.toDays), basis: 'typical' };
  }
  if (w.type === 'normal') {
    const { tmax, tmin } = climate.normals;
    const series = w.measure === 'max' ? tmax : w.measure === 'min' ? tmin : tmax.map((mx, i) => (mx + tmin[i]) / 2);
    const direction = w.direction || 'up';
    // A falling crossing is the fall one: start looking in July, so a winter wobble cannot match.
    const from = normalCrossing(series, w.from, direction, direction === 'down' ? 181 : 0);
    if (from == null) return null;
    if (w.before) return { start: from - w.before, end: from, basis: 'typical' };
    let end = w.to != null ? normalCrossing(series, w.to, direction, from) : null;
    if (end == null && w.requireTo) return null;
    if (end == null) end = from + (w.days || 30);
    return { start: from, end: clampDay(end), basis: 'typical' };
  }
  if (w.type === 'cold') {
    // The cold season: from `lead` days after the normal daily mean falls to `below` in fall until `lead`
    // days before it rises back in late winter. It opens in the calendar year before the season year,
    // so `start` is negative (days before January 1).
    const { tmax, tmin } = climate.normals;
    const mean = tmax.map((mx, i) => (mx + tmin[i]) / 2);
    const down = normalCrossing(mean, w.below, 'down', 181, 364);
    const up = normalCrossing(mean, w.below, 'up', 1, 180);
    if (down == null || up == null) return null;
    const start = down + (w.lead || 0) - 365;
    const end = up - (w.lead || 0);
    if (end - start < (w.minDays || 0)) return null;
    return { start, end, basis: 'typical' };
  }
  if (w.type === 'fixed') return { start: doy(w.from), end: doy(w.to), basis: 'typical' };
  throw new Error(`unknown rule type ${w.type}`);
}

const clampDay = (d) => Math.max(0, Math.min(364, Math.round(d)));

/** Status of a window relative to today's day of year. */
export function statusOf(win, today, naText = 'Not usually needed here') {
  if (!win) return { key: 'na', text: naText };
  if (today < win.start) {
    const days = win.start - today;
    return { key: 'upcoming', days, text: days <= 14 ? `Opens in ${days} day${days === 1 ? '' : 's'}` : `Opens around ${label(win.start)}` };
  }
  if (today <= win.end) {
    const left = win.end - today;
    return { key: 'open', days: left, text: left <= 7 ? `Open now, closes in ${left} day${left === 1 ? '' : 's'}` : 'Open now' };
  }
  return { key: 'passed', text: 'Done for this year' };
}

/**
 * The lawn season a date belongs to. Every window has closed by December, so from December 1 the
 * pages show next year's season: `today` is then negative (days before Jan 1 of that year).
 */
export function seasonOf(now) {
  const y = now.getUTCFullYear();
  if (now.getUTCMonth() === 11) return { year: y + 1, today: doy(now) - 365 };
  return { year: y, today: doy(now) };
}

/** All rules for one area and grass type, for the season containing `now`. */
export function schedule(rules, climate, season, now, grass) {
  const { year, today } = seasonOf(now);
  const live = !!season && season.year === year;
  return rules
    .filter((r) => r.grass === 'all' || r.grass === grass)
    .map((r) => {
      const found = windowFor(r, climate, live ? season : null, { live, today });
      // A winter window opens before January 1 (start < 0). Once it has closed, show the coming winter's.
      const win = found && found.start < 0 && today > found.end ? { ...found, start: found.start + 365, end: found.end + 365 } : found;
      return { rule: r, win, status: statusOf(win, today, r.naText), year };
    })
    .sort((a, b) => (a.win?.start ?? 999) - (b.win?.start ?? 999));
}

/** Days between two dates (b - a), whole days. */
export const daysBetween = (a, b) => Math.round((b - a) / DAY);

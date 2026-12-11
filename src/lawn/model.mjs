// Pure lawn-timing math, shared by the data scripts, the build and the tests.
// Dates are handled as day-of-year (0-364) in a 365-day year; February 29 is dropped.

const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const MONTH_START = MONTH_DAYS.reduce((acc, d, i) => (acc.push(i ? acc[i - 1] + MONTH_DAYS[i - 1] : 0), acc), []);
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "MM-DD" or Date -> day of year (0-364). Feb 29 counts as Feb 28. */
export function doy(d) {
  let m, day;
  if (d instanceof Date) { m = d.getUTCMonth(); day = d.getUTCDate(); }
  else { const [mm, dd] = String(d).slice(-5).split('-').map(Number); m = mm - 1; day = dd; }
  return MONTH_START[m] + Math.min(day, MONTH_DAYS[m]) - 1;
}

/** Day of year -> "MM-DD". */
export function mmdd(n) {
  const i = Math.max(0, Math.min(364, Math.round(n)));
  let m = 11;
  while (MONTH_START[m] > i) m--;
  return `${String(m + 1).padStart(2, '0')}-${String(i - MONTH_START[m] + 1).padStart(2, '0')}`;
}

/** Day of year -> "Apr 12". Days outside 0-364 wrap into the neighbouring year (-1 is Dec 31). */
export function label(n) {
  const [m, d] = mmdd(((Math.round(n) % 365) + 365) % 365).split('-').map(Number);
  return `${MONTHS[m - 1]} ${d}`;
}

/** Parse an ACIS value ("54", "M", "T", "54A") to a number or null. */
export function num(v) {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : null;
}

/**
 * Growing degree days for one day, in °F.
 * clampMin: raise a minimum below the base to the base before averaging (some models do this).
 */
export function gdd(maxF, minF, base, { clampMin = false } = {}) {
  if (maxF == null || minF == null) return null;
  const lo = clampMin ? Math.max(minF, base) : minF;
  const hi = Math.max(maxF, lo);
  return Math.max(0, (hi + lo) / 2 - base);
}

/** Running total from index `start` (inclusive). Missing days (null) add `fill(i)` or 0. */
export function cumulative(values, start, fill = () => 0) {
  const out = new Array(values.length).fill(0);
  let total = 0;
  for (let i = start; i < values.length; i++) {
    total += values[i] ?? fill(i);
    out[i] = total;
  }
  return out;
}

/** First index at which a non-decreasing series reaches `threshold`, or null. */
export function crossing(series, threshold, from = 0) {
  for (let i = from; i < series.length; i++) if (series[i] >= threshold) return i;
  return null;
}

/** Percentile (0-100) of numbers, linear interpolation; nulls ignored. */
export function percentile(values, p) {
  const v = values.filter((x) => x != null && Number.isFinite(x)).sort((a, b) => a - b);
  if (!v.length) return null;
  const pos = (v.length - 1) * (p / 100);
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return v[lo] + (v[hi] - v[lo]) * (pos - lo);
}

/** Pointwise percentile of several equal-length series. */
export function percentileCurve(series, p) {
  const n = series[0]?.length || 0;
  return Array.from({ length: n }, (_, i) => percentile(series.map((s) => s[i]), p));
}

/** Last day in [from, to] with min <= 32°F, or null. */
export function lastFrost(mins, from, to) {
  for (let i = to; i >= from; i--) if (mins[i] != null && mins[i] <= 32) return i;
  return null;
}

/** First day in [from, to] with min <= 32°F, or null. */
export function firstFrost(mins, from, to) {
  for (let i = from; i <= to; i++) if (mins[i] != null && mins[i] <= 32) return i;
  return null;
}

/** Centered moving average over a circular year (for smoothing daily normals). */
export function smoothYear(values, window = 15) {
  const n = values.length;
  const half = Math.floor(window / 2);
  return values.map((_, i) => {
    let sum = 0;
    let count = 0;
    for (let k = -half; k <= half; k++) {
      const v = values[(i + k + n) % n];
      if (v != null) { sum += v; count++; }
    }
    return count ? sum / count : null;
  });
}

/**
 * Turn daily rows [["YYYY-MM-DD", max, min], ...] into { [year]: { max: [365], min: [365] } }.
 * Feb 29 is dropped.
 */
export function byYear(rows) {
  const years = {};
  for (const [date, max, min] of rows) {
    if (date.endsWith('-02-29')) continue;
    const y = date.slice(0, 4);
    if (!years[y]) years[y] = { max: new Array(365).fill(null), min: new Array(365).fill(null) };
    const i = doy(date);
    years[y].max[i] = num(max);
    years[y].min[i] = num(min);
  }
  return years;
}

/** Share of days in [from, to] with both values present. */
export function completeness(year, from = 0, to = 364) {
  let ok = 0;
  for (let i = from; i <= to; i++) if (year.max[i] != null && year.min[i] != null) ok++;
  return ok / (to - from + 1);
}

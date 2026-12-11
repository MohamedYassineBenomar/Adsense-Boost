// Small render helpers for the lawn pages: calendar feed and the GDD chart.
import { esc } from '../lib/util.mjs';
import { doy, label } from './model.mjs';
import { dateOf } from './schedule.mjs';

const icsDate = (d) => d.toISOString().slice(0, 10).replace(/-/g, '');
const icsText = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

/** Fold long iCalendar lines at 75 octets, as RFC 5545 requires. */
function fold(line) {
  const out = [];
  let rest = line;
  while (Buffer.byteLength(rest) > 75) {
    let cut = 75;
    while (Buffer.byteLength(rest.slice(0, cut)) > 75) cut--;
    out.push(rest.slice(0, cut));
    rest = ' ' + rest.slice(cut);
  }
  out.push(rest);
  return out.join('\r\n');
}

/**
 * iCalendar feed of all-day events.
 * events: [{ uid, title, start: Date, end: Date (inclusive), description, url, alarms?: [{ trigger, text }] }]
 * An alarm trigger is an RFC 5545 duration from the start of the first day, e.g. '-P2DT15H' is 9 a.m. three days before.
 */
export function ics({ name, events, now = new Date() }) {
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//lawn-timing//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${icsText(name)}`,
    'REFRESH-INTERVAL;VALUE=DURATION:P1D',
    'X-PUBLISHED-TTL:P1D',
  ];
  for (const e of events) {
    const endExclusive = new Date(e.end.getTime() + 86400000);
    lines.push(
      'BEGIN:VEVENT',
      `UID:${e.uid}`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${icsDate(e.start)}`,
      `DTEND;VALUE=DATE:${icsDate(endExclusive)}`,
      `SUMMARY:${icsText(e.title)}`,
      `DESCRIPTION:${icsText(e.description + (e.url ? `\n\nLatest dates: ${e.url}` : ''))}`,
      ...(e.url ? [`URL:${e.url}`] : []),
      'TRANSP:TRANSPARENT',
      ...(e.alarms || []).flatMap((a) => ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsText(a.text)}`, `TRIGGER:${a.trigger}`, 'END:VALARM']),
      'END:VEVENT'
    );
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}

/**
 * SVG chart: this season's GDD accumulation against the typical range, with the target window shaded.
 * climate.gdd32 has p10/p50/p90 curves; `current` is { series, observedTo, forecastTo } from seasonGdd.
 */
export function gddChart({ climate, current, from, to, start, year, today, width = 640, height = 260 }) {
  const first = doy(start);
  const p10 = climate.gdd32.p10;
  const p90 = climate.gdd32.p90;
  const yMax = to * 2;
  // Show from the start until even a late (10th percentile) year is well past the window.
  let last = first + 30;
  while (last < Math.min(364, first + 120) && (p10[last] ?? 0) < yMax) last++;
  const padL = 44, padR = 12, padT = 12, padB = 28;
  const x = (d) => padL + ((d - first) / (last - first)) * (width - padL - padR);
  const y = (v) => padT + (1 - Math.min(v, yMax) / yMax) * (height - padT - padB);
  const path = (fn, a, b) => {
    const pts = [];
    for (let d = a; d <= b; d++) {
      const v = fn(d);
      pts.push(`${x(d).toFixed(1)},${y(v).toFixed(1)}`);
      if (v >= yMax) break; // stop at the top edge instead of drawing a flat line
    }
    return pts.join(' ');
  };
  // Typical range: the p90 curve left to right, then the p10 curve back, closing the polygon.
  const upper = [];
  for (let d = first; d <= last; d++) upper.push(`${x(d).toFixed(1)},${y(p90[d] ?? 0).toFixed(1)}`);
  const lower = [];
  for (let d = last; d >= first; d--) lower.push(`${x(d).toFixed(1)},${y(p10[d] ?? 0).toFixed(1)}`);

  const ticks = [];
  for (let d = first; d <= last; d++) if (label(d).endsWith(' 1')) ticks.push(d);
  const yTicks = [0, to / 2, to, to * 1.5, to * 2];

  let line = '';
  let projected = '';
  if (current && current.observedTo >= first) {
    const obsEnd = Math.min(current.observedTo, last);
    line = `<polyline class="gdd__now" points="${path((d) => current.series[d], first, obsEnd)}"/>`;
    const projEnd = Math.min(current.forecastTo, last);
    if (projEnd > obsEnd) projected = `<polyline class="gdd__fc" points="${path((d) => current.series[d], obsEnd, projEnd)}"/>`;
  }
  const todayLine = today >= first && today <= last ? `<line class="gdd__today" x1="${x(today)}" x2="${x(today)}" y1="${padT}" y2="${height - padB}"/><text x="${x(today) + 4}" y="${padT + 10}">today</text>` : '';

  return `<figure class="gdd">
<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Growing degree days since ${esc(label(first))}: this year against the typical range">
<rect class="gdd__window" x="${padL}" width="${width - padL - padR}" y="${y(to)}" height="${y(from) - y(to)}"/>
<polygon class="gdd__band" points="${upper.join(' ')} ${lower.join(' ')}"/>
<polyline class="gdd__typ" points="${path((d) => climate.gdd32.p50[d] ?? 0, first, last)}"/>
${line}${projected}${todayLine}
${yTicks.map((v) => `<text class="gdd__y" x="${padL - 6}" y="${y(v) + 4}">${v}</text><line class="gdd__grid" x1="${padL}" x2="${width - padR}" y1="${y(v)}" y2="${y(v)}"/>`).join('')}
${ticks.map((d) => `<text class="gdd__x" x="${x(d)}" y="${height - 8}">${esc(label(d).slice(0, 3))}</text>`).join('')}
</svg>
<figcaption>Growing degree days (base 32°F) since ${esc(label(first))}. Shaded band: the target window (${from}–${to}). Grey area: 8 seasons in 10 between ${climate.period.replace('–', ' and ')}. ${current && current.observedTo >= first ? `Solid line: ${year} so far; dashed: the 7-day forecast.` : `The ${year} line starts on ${esc(label(first))}.`}</figcaption>
</figure>`;
}

/** "Apr 2 – Apr 20" */
export function rangeLabel(win) {
  return `${label(win.start)} – ${label(win.end)}`;
}

export { dateOf };

import test from 'node:test';
import assert from 'node:assert/strict';
import { doy, mmdd, label, gdd, cumulative, crossing, percentile, lastFrost, firstFrost, byYear } from '../src/lawn/model.mjs';
import { summarize } from '../src/lawn/climate.mjs';
import { windowFor, statusOf, seasonGdd, schedule, seasonOf, dateOf, gddSpread } from '../src/lawn/schedule.mjs';
import { forecastDays } from '../src/lawn/season.mjs';
import { ics } from '../src/lawn/render-parts.mjs';
import { seasonShift } from '../src/lawn/pages.mjs';
import { cleanPlaceName, haversineKm, unzipFirst } from '../src/lawn/lib.mjs';
import { RULES, defaultGrass } from '../src/lawn/rules.mjs';
import zlib from 'node:zlib';

test('day-of-year conversions round-trip and skip Feb 29', () => {
  assert.equal(doy('01-01'), 0);
  assert.equal(doy('02-15'), 45);
  assert.equal(doy('12-31'), 364);
  assert.equal(doy('2024-02-29'), doy('02-28'));
  for (const d of [0, 45, 100, 200, 364]) assert.equal(doy(mmdd(d)), d);
  assert.equal(label(doy('04-16')), 'Apr 16');
  assert.equal(doy(new Date(Date.UTC(2027, 2, 1))), doy('03-01'));
});

test('growing degree days follow the simple average method', () => {
  assert.equal(gdd(60, 40, 32), 18);
  assert.equal(gdd(40, 20, 32), 0, 'a cold day adds nothing, never a negative');
  assert.equal(gdd(40, 20, 32, { clampMin: true }), 4, 'with the minimum raised to the base');
  assert.equal(gdd(null, 40, 32), null);
});

test('cumulative totals, crossings and percentiles', () => {
  const s = cumulative([5, 5, null, 5, 5], 1, () => 1);
  assert.deepEqual(s, [0, 5, 6, 11, 16]);
  assert.equal(crossing(s, 11), 3);
  assert.equal(crossing(s, 100), null);
  assert.equal(percentile([1, 2, 3, 4, null], 50), 2.5);
  assert.equal(percentile([], 50), null);
});

test('frost days are found from the right end of each season', () => {
  const mins = new Array(365).fill(50);
  mins[doy('03-01')] = 30;
  mins[doy('04-10')] = 31;
  mins[doy('10-20')] = 32;
  mins[doy('11-05')] = 20;
  assert.equal(lastFrost(mins, 0, doy('07-31')), doy('04-10'));
  assert.equal(firstFrost(mins, doy('08-01'), 364), doy('10-20'));
});

/** Daily rows for a station whose temperature follows a smooth yearly curve. */
function syntheticRows({ years = 12, meanJan = 30, meanJul = 76, swing = 20 } = {}) {
  const rows = [];
  for (let y = 2010; y < 2010 + years; y++) {
    for (let i = 0; i < 365; i++) {
      const date = new Date(Date.UTC(y, 0, 1 + i)).toISOString().slice(0, 10);
      const season = (1 - Math.cos(((i - 15) / 365) * 2 * Math.PI)) / 2; // 0 mid-Jan, 1 mid-Jul
      const mean = meanJan + (meanJul - meanJan) * season + ((y % 3) - 1); // small year-to-year shift
      rows.push([date, String(Math.round(mean + swing / 2)), String(Math.round(mean - swing / 2))]);
    }
  }
  return rows;
}

test('climate summary gives frost dates and GDD curves from daily records', () => {
  const c = summarize(syntheticRows());
  assert.equal(c.years, 12);
  assert.equal(c.frost.yearsWithFrost, 12);
  const last = doy(c.frost.lastSpring.median);
  const first = doy(c.frost.firstFall.median);
  assert.ok(last > doy('03-15') && last < doy('05-31'), `last frost ${c.frost.lastSpring.median}`);
  assert.ok(first > doy('09-15') && first < doy('11-30'), `first frost ${c.frost.firstFall.median}`);
  assert.ok(doy(c.frost.lastSpring.late) >= last);
  assert.equal(c.gdd32.p50[doy('02-14')], 0, 'nothing accumulates before Feb 15');
  assert.ok(c.gdd32.p10[200] <= c.gdd32.p50[200] && c.gdd32.p50[200] <= c.gdd32.p90[200]);
  assert.equal(c.normals.tmax.length, 365);
  assert.equal(summarize(syntheticRows({ years: 5 })), null, 'fewer than 10 complete years is not enough');
});

test('frost-free climates are reported as such', () => {
  const c = summarize(syntheticRows({ meanJan: 68, meanJul: 84, swing: 14 }));
  assert.equal(c.frost.yearsWithFrost, 0);
  assert.equal(c.frost.lastSpring.median, null);
  const frostRule = { when: { type: 'frost', anchor: 'firstFall', fromDays: -56, toDays: -42 } };
  assert.equal(windowFor(frostRule, c, null), null);
  assert.equal(defaultGrass(c), 'warm');
});

test('GDD windows use observed days, then the forecast, then typical days', () => {
  const c = summarize(syntheticRows());
  const rule = RULES.find((r) => r.id === 'crabgrass-preventer');
  const typical = windowFor(rule, c, null);
  assert.equal(typical.basis, 'typical');
  assert.ok(typical.start < typical.end);

  // A very warm season: 40 GDD a day from Feb 15, observed up to Mar 5, forecast to Mar 12.
  const observed = [];
  for (let i = doy('02-15'); i < doy('03-06'); i++) observed.push([`2027-${mmdd(i)}`, 82, 62]);
  const forecast = [];
  for (let i = doy('03-06'); i <= doy('03-12'); i++) forecast.push({ date: `2027-${mmdd(i)}`, max: 82, min: 62 });
  const season = { year: 2027, observed, forecast };
  const today = doy('03-06');
  const live = windowFor(rule, c, season, { today });
  assert.equal(live.basis, 'observed');
  assert.ok(live.start < typical.start, 'a warm season opens the window earlier');
  assert.equal(live.start, doy('02-15') + Math.ceil(250 / 40) - 1);

  // Observed days on or after "today" are ignored (data can arrive early in a simulation).
  const g = seasonGdd(c, season, 32, doy('02-15'), doy('02-20'));
  assert.equal(g.observedTo, doy('02-19'));
});

test('warm winters move the crabgrass window ahead of the Michigan count', () => {
  const rule = RULES.find((r) => r.id === 'crabgrass-preventer');
  const typicalAt = (c) => crossing(c.gdd32.p50, rule.when.from, doy(rule.when.start));

  const north = summarize(syntheticRows());
  assert.equal(windowFor(rule, north, null).early, undefined, 'a cold winter keeps the 250–500 window');

  const south = summarize(syntheticRows({ meanJan: 50, meanJul: 82 }));
  const s = windowFor(rule, south, null);
  assert.equal(s.early, true);
  assert.deepEqual([s.start, s.end], [typicalAt(south) - 14, typicalAt(south) + 7]);

  const tropical = summarize(syntheticRows({ meanJan: 68, meanJul: 84, swing: 14 }));
  const t = windowFor(rule, tropical, null);
  assert.deepEqual([t.start, t.end], [typicalAt(tropical) - 35, typicalAt(tropical) - 14]);
});

test('fallbacks, limits and no-window text where a rule does not fit the climate', () => {
  const tropical = summarize(syntheticRows({ meanJan: 68, meanJul: 84, swing: 14 }));
  const byId = (id) => RULES.find((r) => r.id === id);
  // No frost: the cool-season seeding rule falls back to fixed fall dates.
  assert.deepEqual(windowFor(byId('seed-cool'), tropical, null), { start: doy('09-15'), end: doy('10-31'), basis: 'typical' });
  // No winter: the beetle model does not apply, and the plan says why.
  assert.equal(windowFor(byId('grub-preventive'), tropical, null), null);
  const plan = schedule(RULES, tropical, null, new Date(Date.UTC(2027, 5, 1)), 'warm');
  const grub = plan.find((p) => p.rule.id === 'grub-preventive');
  assert.equal(grub.status.key, 'na');
  assert.equal(grub.status.text, byId('grub-preventive').naText);
  // Base-50 degree days count from Jan 1, so a warm January already has some.
  assert.ok(tropical.gdd50.p50[doy('01-31')] > 0);
});

test('from December the schedule shows next year', () => {
  assert.deepEqual(seasonOf(new Date(Date.UTC(2026, 10, 30))), { year: 2026, today: doy('11-30') });
  assert.deepEqual(seasonOf(new Date(Date.UTC(2026, 11, 11))), { year: 2027, today: doy('12-11') - 365 });
  const c = summarize(syntheticRows());
  const plan = schedule(RULES, c, null, new Date(Date.UTC(2026, 11, 11)), 'cool');
  assert.ok(plan.every((p) => p.year === 2027));
  // Only the winter job is open in December; everything else is still to come.
  assert.deepEqual(plan.filter((p) => p.status.key === 'open').map((p) => p.rule.id), ['dormant-seed-cool']);
  assert.ok(plan.every((p) => ['upcoming', 'na', 'open'].includes(p.status.key)));
});

test('a winter window opens before January 1 and rolls on to the next winter', () => {
  assert.equal(label(-1), 'Dec 31');
  assert.equal(label(365), 'Jan 1');
  assert.equal(dateOf(2027, -1).toISOString().slice(0, 10), '2026-12-31');
  assert.equal(dateOf(2027, 365).toISOString().slice(0, 10), '2028-01-01');

  const rule = RULES.find((r) => r.id === 'dormant-seed-cool');
  const c = summarize(syntheticRows({ meanJan: 18 }));
  const w = windowFor(rule, c, null);
  assert.ok(w.start < 0 && w.start >= -61, `opens in November or December: ${label(w.start)}`);
  assert.ok(w.end > doy('02-01') && w.end < doy('04-15'), `closes in late winter: ${label(w.end)}`);
  const mean = c.normals.tmax.map((mx, i) => (mx + c.normals.tmin[i]) / 2);
  assert.ok(mean[w.start + 365] < 40 && mean[w.end] < 40, 'the whole window is colder than 40°F');

  const row = (date) => schedule(RULES, c, null, date, 'cool').find((p) => p.rule.id === rule.id);
  assert.equal(row(new Date(Date.UTC(2026, 11, 20))).status.key, 'open', 'open in December, in the 2027 season');
  assert.equal(row(new Date(Date.UTC(2027, 0, 20))).status.key, 'open');
  const summer = row(new Date(Date.UTC(2027, 5, 1)));
  assert.equal(summer.status.key, 'upcoming', 'after it closes, the coming winter is shown');
  assert.equal(summer.win.start, w.start + 365);
  assert.equal(summer.status.text, `Opens around ${label(w.start)}`);
  assert.equal(dateOf(summer.year, summer.win.end).getUTCFullYear(), 2028, 'and it ends in the following year');
  const plan = schedule(RULES, c, null, new Date(Date.UTC(2027, 5, 1)), 'cool');
  assert.equal(plan.filter((p) => p.win).at(-1).rule.id, rule.id, 'listed last once it is the next winter');
  assert.equal(row(new Date(Date.UTC(2027, 10, 30))).status.key, 'open', 'open again in late November');

  // Mild winters: the seed would sprout, so there is no window, only advice.
  const mild = summarize(syntheticRows({ meanJan: 45 }));
  assert.equal(windowFor(rule, mild, null), null);
  assert.match(statusOf(null, 10, rule.naText).text, /too mild/);
});

test('model limits: the weed killer timer needs a continental climate, summer jobs need a winter', () => {
  const spring = RULES.find((r) => r.id === 'broadleaf-spring-cool');
  const w = windowFor(spring, summarize(syntheticRows()), null);
  assert.ok(w.start > doy('03-15') && w.start < doy('06-15') && w.end > w.start + 20, `${label(w.start)} – ${label(w.end)}`);
  const maritime = summarize(syntheticRows({ meanJan: 42, meanJul: 66 }));
  assert.equal(windowFor(spring, maritime, null), null, 'a 24°F swing is not the climate the timer was built for');

  const tropical = summarize(syntheticRows({ meanJan: 66, meanJul: 84 }));
  for (const id of ['seed-warm', 'aerate-warm', 'dethatch-warm']) {
    const rule = RULES.find((r) => r.id === id);
    assert.equal(windowFor(rule, tropical, null), null, `${id}: no January date where it never cools off`);
    assert.ok(windowFor(rule, summarize(syntheticRows({ meanJan: 50, meanJul: 84 })), null), `${id}: dated where there is a winter`);
  }
});

test('temperature rules: windows before a fall crossing, and none where the grass never stops', () => {
  const south = summarize(syntheticRows({ meanJan: 44, meanJul: 82 }));
  const pre = RULES.find((r) => r.id === 'preemergent-fall-warm');
  const w = windowFor(pre, south, null);
  assert.equal(w.end - w.start, 28, 'the four weeks before the crossing');
  assert.ok(w.start > doy('08-01') && w.end < doy('10-31'), `${label(w.start)} – ${label(w.end)}`);
  assert.equal(windowFor(pre, summarize(syntheticRows()), null), null, 'cold winters: not the climate the rule was built for');
  assert.equal(windowFor(pre, summarize(syntheticRows({ meanJan: 40, meanJul: 75 })), null), null, 'cool summers: the crossing comes too early');

  const last = RULES.find((r) => r.id === 'mow-last-cool');
  const first = RULES.find((r) => r.id === 'mow-first-cool');
  const north = summarize(syntheticRows());
  const stop = windowFor(last, north, null);
  const start = windowFor(first, north, null);
  assert.ok(start.start > doy('03-01') && start.end < doy('05-31'), `first mowing ${label(start.start)} – ${label(start.end)}`);
  assert.ok(stop.start > doy('09-15') && stop.end <= doy('12-15') && stop.end > stop.start, `last mowing ${label(stop.start)} – ${label(stop.end)}`);
  const mild = summarize(syntheticRows({ meanJan: 52, meanJul: 80 }));
  assert.equal(windowFor(last, mild, null), null, 'highs never stay below 50°F: no last mowing');
  assert.equal(windowFor(first, mild, null), null, 'the mean never drops below 48°F: no first mowing');
});

test('year-to-year spread: early, typical and late opening days of the crabgrass window', () => {
  const crab = RULES.find((r) => r.id === 'crabgrass-preventer');
  const c = summarize(syntheticRows());
  const s = gddSpread(crab, c);
  assert.ok(s.early <= s.typical && s.typical <= s.late, JSON.stringify(s));
  assert.equal(s.typical, windowFor(crab, c, null).start, 'the typical day is the window start');
  assert.equal(gddSpread(crab, summarize(syntheticRows({ meanJan: 66, meanJul: 84 }))), null, 'no spread where the count is cut short');
  assert.equal(gddSpread(RULES.find((r) => r.id === 'seed-cool'), c), null, 'degree-day rules only');
});

test('status text counts down to the window and closes it', () => {
  const win = { start: 100, end: 120 };
  assert.deepEqual(statusOf(win, 90), { key: 'upcoming', days: 10, text: 'Opens in 10 days' });
  assert.equal(statusOf(win, 50).text, `Opens around ${label(100)}`);
  assert.equal(statusOf(win, 100).key, 'open');
  assert.equal(statusOf(win, 115).text, 'Open now, closes in 5 days');
  assert.equal(statusOf(win, 121).key, 'passed');
  assert.equal(statusOf(null, 10).key, 'na');
});

test('schedule lists the rules for one grass type in date order', () => {
  const c = summarize(syntheticRows());
  const plan = schedule(RULES, c, null, new Date(Date.UTC(2027, 0, 10)), 'cool');
  assert.ok(plan.length >= 4);
  assert.ok(plan.every((p) => p.rule.grass === 'all' || p.rule.grass === 'cool'));
  const starts = plan.filter((p) => p.win).map((p) => p.win.start);
  assert.deepEqual(starts, [...starts].sort((a, b) => a - b));
});

test('forecast periods become whole days with a high and a low', () => {
  const days = forecastDays([
    { startTime: '2027-03-01T06:00:00-05:00', isDaytime: true, temperature: 55, temperatureUnit: 'F' },
    { startTime: '2027-03-01T18:00:00-05:00', isDaytime: false, temperature: 35, temperatureUnit: 'F' },
    { startTime: '2027-03-02T06:00:00-05:00', isDaytime: true, temperature: 60, temperatureUnit: 'F' },
  ]);
  assert.deepEqual(days, [{ date: '2027-03-01', max: 55, min: 35 }]);
});

test('calendar feed is valid iCalendar with all-day events', () => {
  const text = ics({
    name: 'Lawn care: Columbus, OH',
    now: new Date(Date.UTC(2027, 0, 1)),
    events: [{ uid: 'a@x', title: 'Lawn: Crabgrass preventer', start: new Date(Date.UTC(2027, 2, 18)), end: new Date(Date.UTC(2027, 3, 4)), description: 'Apply before germination, then water in; long text '.repeat(3), url: 'https://example.com/columbus-oh/' }],
  });
  assert.ok(text.startsWith('BEGIN:VCALENDAR\r\n'));
  assert.ok(text.includes('DTSTART;VALUE=DATE:20270318'));
  assert.ok(text.includes('DTEND;VALUE=DATE:20270405'), 'DTEND is the day after the last day');
  assert.ok(text.split('\r\n').every((l) => Buffer.byteLength(l) <= 75), 'lines are folded');
  assert.ok(text.includes('\\,'), 'commas are escaped');
});

test('place names and distances', () => {
  assert.equal(cleanPlaceName('Columbus city'), 'Columbus');
  assert.equal(cleanPlaceName('Louisville/Jefferson County metro government (balance)'), 'Louisville');
  assert.equal(cleanPlaceName('Nashville-Davidson metropolitan government (balance)'), 'Nashville');
  assert.equal(cleanPlaceName('San Buenaventura (Ventura) city'), 'Ventura');
  assert.equal(cleanPlaceName('Urban Honolulu CDP'), 'Honolulu');
  assert.equal(cleanPlaceName('Boise City city'), 'Boise');
  assert.equal(cleanPlaceName('Winston-Salem city'), 'Winston-Salem');
  assert.ok(Math.abs(haversineKm([39.96, -83.0], [41.88, -87.63]) - 444) < 10, 'Columbus to Chicago is about 444 km');
});

test('unzipFirst reads a deflated single-file zip', () => {
  const data = Buffer.from('GEOID\tINTPTLAT\n43215\t39.96\n');
  const comp = zlib.deflateRawSync(data);
  const name = Buffer.from('a.txt');
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(8, 8); local.writeUInt32LE(comp.length, 18); local.writeUInt32LE(data.length, 22); local.writeUInt16LE(name.length, 26);
  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(8, 10); central.writeUInt32LE(comp.length, 20); central.writeUInt32LE(data.length, 24); central.writeUInt16LE(name.length, 28);
  const cdOffset = local.length + name.length + comp.length;
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0); eocd.writeUInt16LE(1, 8); eocd.writeUInt16LE(1, 10); eocd.writeUInt32LE(central.length + name.length, 12); eocd.writeUInt32LE(cdOffset, 16);
  const zip = Buffer.concat([local, name, comp, central, name, eocd]);
  assert.equal(unzipFirst(zip).toString(), data.toString());
});

test('calendar events carry two reminders inside the event', () => {
  const text = ics({
    name: 'Lawn care: Columbus, OH',
    now: new Date(Date.UTC(2027, 0, 1)),
    events: [{ uid: 'a@x', title: 'Crabgrass preventer window · Columbus', start: new Date(Date.UTC(2027, 2, 18)), end: new Date(Date.UTC(2027, 3, 4)), description: 'Set for you.', url: 'https://example.com/columbus-oh/', alarms: [{ trigger: '-P2DT15H', text: 'Opens in 3 days' }, { trigger: 'PT9H', text: 'Open now' }] }],
  });
  assert.equal((text.match(/BEGIN:VALARM/g) || []).length, 2);
  assert.ok(text.includes('TRIGGER:-P2DT15H') && text.includes('TRIGGER:PT9H'));
  assert.ok(text.lastIndexOf('END:VALARM') < text.indexOf('END:VEVENT'), 'alarms sit inside the event');
});

test('season shift: days early once a week of this season counts, nothing before', () => {
  const c = summarize(syntheticRows());
  const observed = [];
  for (let i = doy('02-15'); i < doy('03-06'); i++) observed.push([`2027-${mmdd(i)}`, 82, 62]);
  const m = { name: 'Testville', climate: c, season: { year: 2027, observed, forecast: [] } };
  const shift = seasonShift(m, new Date(Date.UTC(2027, 2, 6)));
  assert.ok(shift && shift.days > 0, 'a warm season runs early');
  assert.equal(shift.typical.start - shift.live.start, shift.days);
  assert.equal(seasonShift(m, new Date(Date.UTC(2027, 1, 20))), null, 'under a week of counting: no claim');
  assert.equal(seasonShift({ ...m, season: null }, new Date(Date.UTC(2027, 2, 6))), null, 'no season data: no claim');
});

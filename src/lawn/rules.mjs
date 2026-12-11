// Lawn task timing rules. Each rule names its source; the guide pages explain them in full.
// Rule types (see schedule.mjs):
//   gdd     growing degree days (°F) accumulated from `start`, window between `from` and `to`
//   frost   days before/after the typical (median) first fall or last spring frost
//   normal  when the smoothed daily normal temperature (max, min or mean) crosses `from` (and `to`)
//   fixed   calendar dates

export const GRASS = {
  cool: {
    name: 'Cool-season grass',
    examples: 'Kentucky bluegrass, tall fescue, perennial ryegrass and fine fescues: green through spring and fall, slow in summer heat',
  },
  warm: {
    name: 'Warm-season grass',
    examples: 'Bermudagrass, zoysiagrass, St. Augustinegrass, centipedegrass and bahiagrass: brown in winter, growing hardest in summer',
  },
};

/**
 * Which grass most lawns in an area have, from its climate: warm-season where the mid-January normal
 * daily mean is 44°F or more (roughly the Gulf and southern Atlantic states, the low desert and Hawaii),
 * cool-season elsewhere. The transition zone grows both; the page lets people switch.
 */
export function defaultGrass(climate) {
  const i = 14; // Jan 15
  const mean = (climate.normals.tmax[i] + climate.normals.tmin[i]) / 2;
  return mean >= 44 ? 'warm' : 'cool';
}

export const RULES = [
  {
    id: 'crabgrass-preventer',
    title: 'Crabgrass preventer (pre-emergent)',
    short: 'Crabgrass preventer',
    grass: 'all',
    when: { type: 'gdd', base: 32, start: '02-15', from: 250, to: 500 },
    guide: '/when-to-apply-crabgrass-preventer/',
    chartNote: 'Michigan State University times crabgrass preventer by growing degree days: apply between 250 and 500, counted from February 15 with a 32°F base. The chart tracks this season against the typical range.',
    warmNote: 'Here the count passes 250 within days of February 15: apply in early February, before soil warms.',
    calendarNote: 'Apply before crabgrass germinates; water it in if the label says so.',
    source: { name: 'Michigan State University, GDD Tracker', url: 'https://gddtracker.msu.edu/about' },
  },
  {
    id: 'spring-fertilizer-cool',
    title: 'Spring fertilizer (light feeding)',
    short: 'Spring fertilizer',
    grass: 'cool',
    when: { type: 'normal', measure: 'mean', from: 60, to: 66 },
    guide: '/when-to-fertilize-your-lawn/',
    calendarNote: 'A light feeding once the grass is growing actively; the main feedings for cool-season grass are in fall.',
    source: { name: 'Purdue University Turfgrass Science', url: 'https://turf.purdue.edu/' },
  },
  {
    id: 'fall-fertilizer-cool',
    title: 'Fall fertilizer (main feeding)',
    short: 'Fall fertilizer',
    grass: 'cool',
    when: { type: 'frost', anchor: 'firstFall', fromDays: -55, toDays: -35 },
    guide: '/when-to-fertilize-your-lawn/',
    calendarNote: 'The most important feeding of the year for cool-season grass.',
    source: { name: 'Purdue University Turfgrass Science', url: 'https://turf.purdue.edu/' },
  },
  {
    id: 'first-fertilizer-warm',
    title: 'First fertilizer after green-up',
    short: 'First fertilizer',
    grass: 'warm',
    when: { type: 'normal', measure: 'mean', from: 65, to: 72 },
    guide: '/when-to-fertilize-your-lawn/',
    calendarNote: 'Feed once the lawn has fully greened up and is growing; earlier feeding mostly feeds weeds.',
    source: { name: 'University of Georgia Extension', url: 'https://extension.uga.edu/' },
  },
  {
    id: 'last-fertilizer-warm',
    title: 'Last fertilizer of the year',
    short: 'Last fertilizer',
    grass: 'warm',
    when: { type: 'frost', anchor: 'firstFall', fromDays: -56, toDays: -42 },
    guide: '/when-to-fertilize-your-lawn/',
    calendarNote: 'Stop feeding 6–8 weeks before the first frost so the grass can harden off for winter.',
    source: { name: 'University of California IPM', url: 'https://ipm.ucanr.edu/TOOLS/TURF/MAINTAIN/fertwhen.html' },
  },
  {
    id: 'seed-cool',
    title: 'Seeding and overseeding',
    short: 'Grass seed',
    grass: 'cool',
    when: { type: 'frost', anchor: 'firstFall', fromDays: -75, toDays: -45 },
    guide: '/when-to-plant-grass-seed/',
    calendarNote: 'Late summer to early fall: warm soil for germination, cooling air for growth, and weeks of growth before frost.',
    source: { name: 'Penn State Extension', url: 'https://extension.psu.edu/' },
  },
  {
    id: 'seed-warm',
    title: 'Seeding or sodding',
    short: 'Grass seed or sod',
    grass: 'warm',
    when: { type: 'normal', measure: 'mean', from: 70, to: 78 },
    guide: '/when-to-plant-grass-seed/',
    calendarNote: 'Warm-season grass seed needs warm soil; plant in late spring and early summer.',
    source: { name: 'Texas A&M AgriLife Extension', url: 'https://aggieturf.tamu.edu/' },
  },
  {
    id: 'grub-preventive',
    title: 'Preventive grub control',
    short: 'Grub control',
    grass: 'all',
    when: { type: 'normal', measure: 'mean', from: 66, to: 74 },
    guide: '/when-to-apply-grub-control/',
    calendarNote: 'Preventive products must be down before the eggs hatch in early summer.',
    source: { name: 'Purdue University Entomology', url: 'https://extension.entm.purdue.edu/' },
  },
  {
    id: 'aerate-cool',
    title: 'Core aeration',
    short: 'Aeration',
    grass: 'cool',
    when: { type: 'frost', anchor: 'firstFall', fromDays: -75, toDays: -40 },
    guide: '/when-to-aerate-your-lawn/',
    calendarNote: 'Aerate while the grass is growing strongly; pair it with overseeding.',
    source: { name: 'Penn State Extension', url: 'https://extension.psu.edu/' },
  },
  {
    id: 'aerate-warm',
    title: 'Core aeration',
    short: 'Aeration',
    grass: 'warm',
    when: { type: 'normal', measure: 'mean', from: 72, to: 80 },
    guide: '/when-to-aerate-your-lawn/',
    calendarNote: 'Aerate in late spring and early summer, when warm-season grass is growing fastest.',
    source: { name: 'NC State TurfFiles', url: 'https://www.turffiles.ncsu.edu/' },
  },
];

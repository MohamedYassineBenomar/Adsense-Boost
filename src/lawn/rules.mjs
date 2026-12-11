// Lawn task timing rules. Each rule names its source; the guide pages explain them in full.
// Rule types (see schedule.mjs):
//   gdd     growing degree days (°F) accumulated from `start`, window between `from` and `to`
//   frost   days before/after the typical (median) first fall or last spring frost
//   normal  when the smoothed daily normal temperature (max, min or mean) crosses `from` (and `to`)
//   fixed   calendar dates
// Optional fields:
//   fallback  a second `when`, used where the first does not apply (e.g. frost rules where frost is rare)
//   early     gdd only: earlier windows for warm-winter climates, where extension calendars apply sooner
//   applies   (climate) => boolean: where the rule's model is valid
//   naText    what to show where the rule gives no window
// Calibration against published extension calendars: see STRATEGY.md and the guide pages.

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

const meanAt = (climate, i) => (climate.normals.tmax[i] + climate.normals.tmin[i]) / 2;
const JAN15 = 14;
const JUL15 = 195;

/**
 * Which grass most lawns in an area have, from its climate. There is no national line: the transition
 * zone (Virginia to Kansas) grows both, and the page lets people switch. Warm-season where winters are
 * mild and summers hot (Jan mean ≥ 44°F and Jul mean ≥ 75°F), where summers are very hot and winters
 * not severe (Jul ≥ 81.5°F and Jan ≥ 36°F, e.g. Oklahoma City, Little Rock), or where winter barely
 * exists (Jan ≥ 55°F); cool-season elsewhere.
 */
export function defaultGrass(climate) {
  const jan = meanAt(climate, JAN15);
  const jul = meanAt(climate, JUL15);
  if (jan >= 55) return 'warm';
  if (jan >= 44 && jul >= 75) return 'warm';
  if (jul >= 81.5 && jan >= 36) return 'warm';
  return 'cool';
}

const SRC = {
  msu: { name: 'Michigan State University, GDD Tracker', url: 'https://gddtracker.msu.edu/about' },
  ncsuPre: { name: 'NC State TurfFiles, when to apply preemergents', url: 'https://www.turffiles.ncsu.edu/news/when-to-apply-preemergent-herbicides-for-turfgrasses/' },
  ufCrab: { name: 'University of Florida IFAS, crabgrass', url: 'https://gardeningsolutions.ifas.ufl.edu/care/weeds-and-invasive-plants/crabgrass' },
  tamuFert: { name: 'Texas A&M AgriLife Extension, Fertilizing Texas Lawns', url: 'https://agrilifeextension.tamu.edu/wp-content/uploads/2025/06/Fertilizing-Texas-Lawns.pdf' },
  umnFert: { name: 'University of Minnesota Extension, fertilizing lawns', url: 'https://extension.umn.edu/garden-and-home/yard-and-garden/lawns-and-landscapes-in-minnesota/fertilizing-lawns' },
  umdCal: { name: 'University of Maryland Extension, lawn maintenance calendar', url: 'https://extension.umd.edu/resource/lawn-maintenance-calendar' },
  illSeed: { name: 'University of Illinois Extension, choosing grass seed', url: 'https://extension.illinois.edu/news-releases/choose-right-grass-seed-thriving-lawn' },
  ugaEst: { name: 'University of Georgia Extension, lawn establishment', url: 'https://fieldreport.caes.uga.edu/wp-content/uploads/2025/08/B-1533-2_2.pdf' },
  purdueGrub: { name: 'Purdue University Entomology, grub control (E-271)', url: 'https://extension.entm.purdue.edu/publications/E-271.pdf' },
  isuBeetle: { name: 'Iowa State University, Japanese beetle emergence', url: 'https://crops.extension.iastate.edu/cropnews/2024/06/japanese-beetle-adults-emerging-now-0' },
  umassGrub: { name: 'UMass Amherst, white grub control', url: 'https://www.umass.edu/agriculture-food-environment/turf/fact-sheets/current-insecticide-approaches-for-white-grub-control' },
  clemsonAer: { name: 'Clemson HGIC, aerating lawns', url: 'https://hgic.clemson.edu/factsheet/aerating-lawns/' },
  isuAer: { name: 'Iowa State University, when to aerate', url: 'https://yardandgarden.extension.iastate.edu/faq/when-best-time-aerate-lawn' },
};
export const SOURCES = SRC;

export const RULES = [
  {
    id: 'crabgrass-preventer',
    title: 'Crabgrass preventer (pre-emergent)',
    short: 'Crabgrass preventer',
    grass: 'all',
    when: {
      type: 'gdd', base: 32, start: '02-15', from: 250, to: 500,
      // Warm-winter climates: the count passes 250 within days of Feb 15, and extension calendars there
      // (NC State, Clemson, UF) put the application in February: apply in the weeks before 250.
      early: [
        { minMean: 60, fromLead: 35, toLead: 14 }, // no real winter (south and central Florida, Rio Grande valley)
        { typicalBy: '03-07', fromLead: 14, toLead: -7 },
      ],
    },
    guide: '/when-to-apply-crabgrass-preventer/',
    question: 'When should I put down crabgrass preventer in {city}?',
    chartNote: 'Michigan State University times crabgrass preventer by growing degree days: apply between 250 and 500, counted from February 15 with a 32°F base. The chart tracks this season against the typical range.',
    earlyNote: 'Winters here are mild, so extension calendars for warm-winter states put crabgrass preventer down earlier than the Michigan model: the dates above start before the count reaches 250.',
    calendarNote: 'Apply before crabgrass germinates; water it in if the label says so.',
    source: SRC.msu,
    also: [SRC.ncsuPre, SRC.ufCrab],
  },
  {
    id: 'spring-fertilizer-cool',
    question: 'When should I fertilize my lawn in spring in {city}?',
    title: 'Spring fertilizer (light feeding)',
    short: 'Spring fertilizer',
    grass: 'cool',
    when: { type: 'frost', anchor: 'lastSpring', fromDays: 14, toDays: 45 },
    fallback: { type: 'normal', measure: 'mean', from: 55, days: 45 },
    guide: '/when-to-fertilize-your-lawn/',
    calendarNote: 'An optional light feeding once the grass is growing; the main feedings for cool-season grass are in late summer and fall.',
    source: SRC.umnFert,
    also: [SRC.umdCal],
  },
  {
    id: 'fall-fertilizer-cool',
    question: 'When should I fertilize my lawn in fall in {city}?',
    title: 'Fall fertilizer (main feeding)',
    short: 'Fall fertilizer',
    grass: 'cool',
    when: { type: 'frost', anchor: 'firstFall', fromDays: -60, toDays: -30 },
    fallback: { type: 'fixed', from: '09-15', to: '11-15' },
    guide: '/when-to-fertilize-your-lawn/',
    calendarNote: 'The most important feeding of the year for cool-season grass; a second, late feeding can follow.',
    source: SRC.umnFert,
    also: [SRC.umdCal],
  },
  {
    id: 'first-fertilizer-warm',
    question: 'When should I fertilize my lawn in spring in {city}?',
    title: 'First fertilizer after green-up',
    short: 'First fertilizer',
    grass: 'warm',
    when: { type: 'frost', anchor: 'lastSpring', fromDays: 42, toDays: 63 },
    fallback: { type: 'normal', measure: 'mean', from: 65, days: 30 },
    naText: 'Grass grows all year here: feed lightly through the growing season',
    guide: '/when-to-fertilize-your-lawn/',
    calendarNote: 'About six weeks after the average last spring frost, once the lawn has fully greened up; earlier feeding mostly feeds weeds.',
    source: SRC.tamuFert,
  },
  {
    id: 'last-fertilizer-warm',
    question: 'When should I stop fertilizing my lawn in {city}?',
    title: 'Last fertilizer of the year',
    short: 'Last fertilizer',
    grass: 'warm',
    when: { type: 'frost', anchor: 'firstFall', fromDays: -63, toDays: -42 },
    naText: 'Frost is rare here, so there is no winter cut-off',
    guide: '/when-to-fertilize-your-lawn/',
    calendarNote: 'The last feeding goes down no later than six weeks before the expected first fall frost.',
    source: SRC.tamuFert,
  },
  {
    id: 'seed-cool',
    question: 'When should I plant grass seed in {city}?',
    title: 'Seeding and overseeding',
    short: 'Grass seed',
    grass: 'cool',
    when: { type: 'frost', anchor: 'firstFall', fromDays: -75, toDays: -45 },
    fallback: { type: 'fixed', from: '09-15', to: '10-31' },
    guide: '/when-to-plant-grass-seed/',
    calendarNote: 'Late summer to early fall, at least 45 days before the first fall frost: warm soil for germination, cooling air for growth.',
    source: SRC.illSeed,
  },
  {
    id: 'seed-warm',
    question: 'When should I plant grass seed in {city}?',
    title: 'Seeding or sodding',
    short: 'Grass seed or sod',
    grass: 'warm',
    when: { type: 'normal', measure: 'mean', from: 68, days: 60 },
    naText: 'Warm all year: plant in late spring or early summer for the strongest growth',
    guide: '/when-to-plant-grass-seed/',
    calendarNote: 'Warm-season grass seed needs soil at 65°F or more; plant in late spring and early summer so it establishes before fall.',
    source: SRC.ugaEst,
  },
  {
    id: 'grub-preventive',
    question: 'When should I apply grub control in {city}?',
    title: 'Preventive grub control',
    short: 'Grub control',
    grass: 'all',
    when: { type: 'gdd', base: 50, start: '01-01', from: 1030, to: 2150 },
    // Japanese beetle and the other annual white grubs it stands for: areas with real winters and warm summers.
    applies: (climate) => meanAt(climate, JAN15) < 55 && meanAt(climate, JUL15) >= 68,
    naText: 'Not timed here: the beetle model is built for areas with cold winters',
    guide: '/when-to-apply-grub-control/',
    calendarNote: 'Preventive products go down while the adult beetles fly and lay eggs, before the grubs hatch. Chlorantraniliprole products can go down earlier, from mid-spring.',
    source: SRC.isuBeetle,
    also: [SRC.purdueGrub, SRC.umassGrub],
  },
  {
    id: 'aerate-cool',
    question: 'When should I aerate my lawn in {city}?',
    title: 'Core aeration',
    short: 'Aeration',
    grass: 'cool',
    when: { type: 'frost', anchor: 'firstFall', fromDays: -75, toDays: -30 },
    fallback: { type: 'fixed', from: '09-15', to: '10-31' },
    guide: '/when-to-aerate-your-lawn/',
    calendarNote: 'Aerate while the grass grows strongly, with at least four weeks of growth left; pair it with overseeding.',
    source: SRC.clemsonAer,
    also: [SRC.isuAer],
  },
  {
    id: 'aerate-warm',
    question: 'When should I aerate my lawn in {city}?',
    title: 'Core aeration',
    short: 'Aeration',
    grass: 'warm',
    when: { type: 'normal', measure: 'mean', from: 68, days: 75 },
    naText: 'Warm all year: aerate in late spring or summer while the grass grows fast',
    guide: '/when-to-aerate-your-lawn/',
    calendarNote: 'Aerate in late spring and summer, when warm-season grass is growing fastest and frost risk is over.',
    source: SRC.clemsonAer,
  },
];

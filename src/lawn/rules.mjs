// Lawn task timing rules. Each rule names its source; the guide pages explain them in full.
// Rule types (see schedule.mjs):
//   gdd     growing degree days (°F) accumulated from `start`, window between `from` and `to`
//   frost   days before/after the typical (median) first fall or last spring frost
//   normal  when the smoothed daily normal temperature (max, min or mean) crosses `from` (and `to`);
//           with `before`, the window is the `before` days leading up to the crossing;
//           with `requireTo`, there is no window unless the `to` crossing also happens
//   fixed   calendar dates
//   cold    the cold season: after the normal daily mean falls to `below` in fall, until it rises back
// Optional fields:
//   fallback  a second `when`, used where the first does not apply (e.g. frost rules where frost is rare)
//   early     gdd only: earlier windows for warm-winter climates, where extension calendars apply sooner
//   applies   (climate) => boolean: where the rule's model is valid
//   naText    what to show where the rule gives no window
//   icon      the task's icon (src/lib/art.mjs)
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
/** The coldest smoothed daily mean of the year. At 60°F or more there is no real winter and grass never fully stops. */
const coldestMean = (climate) => Math.min(...climate.normals.tmax.map((mx, i) => (mx + climate.normals.tmin[i]) / 2));
const hasWinter = (climate) => coldestMean(climate) < 60;
/** Cold winters and hot summers (a 35°F swing between the January and July means): the Midwest, Northeast, Plains, interior West. */
/** Mild winters with a real cool season: the South and the transition zone, where warm-season lawns go dormant. */
const southern = (climate) => hasWinter(climate) && meanAt(climate, JAN15) >= 36;
/** Summer nights of 69°F or more without a desert-size day-night swing: the Southeast, the southern Plains and the low desert. */
const warmNights = (climate) => Math.max(...climate.normals.tmin) >= 69 && climate.normals.tmax[JUL15] - climate.normals.tmin[JUL15] < 26;
const continental = (climate) => meanAt(climate, JAN15) < 50 && meanAt(climate, JUL15) - meanAt(climate, JAN15) >= 35;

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
  ugaWeeds: { name: 'University of Georgia Extension, Weed Control in Home Lawns (B 978)', url: 'https://fieldreport.caes.uga.edu/wp-content/uploads/2025/08/B-978_3.pdf' },
  ugaPoa: { name: 'University of Georgia Extension, annual bluegrass control in residential turfgrass', url: 'https://fieldreport.caes.uga.edu/publications/B1394/annual-bluegrass-control-in-residential-turfgrass/' },
  tamuPre: { name: 'Texas A&M AgriLife Extension, preemergence herbicides for warm-season lawns', url: 'https://extension.scsc.tamu.edu/weeds/wp-content/uploads/sites/31/2025/02/Preemergence-Herbicides-for-Warm-Season-Turfgrass-Lawns.pdf' },
  isuMow: { name: 'Iowa State University Extension, when to stop mowing in fall', url: 'https://yardandgarden.extension.iastate.edu/faq/when-can-i-stop-mowing-lawn-fall' },
  umnMow: { name: 'University of Minnesota Extension, mowing practices for healthy lawns', url: 'https://extension.umn.edu/lawn-care/mowing-practices-healthy-lawns' },
  purdueCal: { name: 'Purdue Extension, Maintenance Calendar for Indiana Lawns (AY-27)', url: 'https://www.extension.purdue.edu/extmedia/AY/AY-27-W.pdf' },
  unlCal: { name: 'University of Nebraska-Lincoln Extension, cool-season lawn calendar (G2356)', url: 'https://extensionpubs.unl.edu/publication/g2356/2023/html/view' },
  ncsuBermuda: { name: 'NC State Extension, bermudagrass lawn maintenance calendar', url: 'https://content.ces.ncsu.edu/bermudagrass-lawn-maintenance-calendar' },
  uarkBermuda: { name: 'University of Arkansas Extension, lawn care calendar for bermudagrass (FSA6121)', url: 'https://uaex.uada.edu/publications/PDF/FSA-6121.pdf' },
  msu: { name: 'Michigan State University, GDD Tracker', url: 'https://gddtracker.msu.edu/about' },
  ncsuPre: { name: 'NC State TurfFiles, when to apply preemergents', url: 'https://www.turffiles.ncsu.edu/news/when-to-apply-preemergent-herbicides-for-turfgrasses/' },
  ufCrab: { name: 'University of Florida IFAS, crabgrass', url: 'https://gardeningsolutions.ifas.ufl.edu/care/weeds-and-invasive-plants/crabgrass' },
  illCrab: { name: 'University of Illinois Extension, spring lawn care (March 2026)', url: 'https://extension.illinois.edu/blogs/good-growing/2026-03-05-spring-lawn-care-what-should-you-really-be-doing' },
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
  purdueBroadleaf: { name: 'Purdue Extension, Control of Broadleaf Weeds in Home Lawns (AY-9)', url: 'https://www.extension.purdue.edu/extmedia/AY/AY-9-W.pdf' },
  isuBroadleaf: { name: 'Iowa State University, when to apply a broadleaf herbicide', url: 'https://yardandgarden.extension.iastate.edu/faq/when-best-time-apply-broadleaf-herbicide-lawn' },
  umnWeeds: { name: 'University of Minnesota Extension, managing weeds in lawns', url: 'https://extension.umn.edu/garden-and-home/yard-and-garden/lawns-and-landscapes-in-minnesota/lawn-weeds' },
  clemsonThatch: { name: 'Clemson HGIC, controlling thatch in lawns', url: 'https://hgic.clemson.edu/factsheet/controlling-thatch-in-lawns/' },
  psuThatch: { name: 'Penn State Extension, managing thatch in lawns', url: 'https://extension.psu.edu/managing-thatch-in-lawns' },
  umnCal: { name: 'University of Minnesota Extension, lawn care calendar', url: 'https://extension.umn.edu/planting-and-growing-guides/lawn-care-calendar' },
  umnDormant: { name: 'University of Minnesota Extension, dormant seeding', url: 'https://extension.umn.edu/lawn-care/dormant-seeding' },
  ksuDormant: { name: 'Kansas State University, dormant seeding', url: 'https://www.k-state.edu/news/turf/articles/2026/10/missed-the-fall-seeding-window-dormant-seeding-may-be-an-option.html' },
  isuSeed: { name: 'Iowa State University, seeding a new lawn', url: 'https://yardandgarden.extension.iastate.edu/how-to/seeding-new-lawn' },
  unlDormant: { name: 'Nebraska Extension, dormant lawn seeding', url: 'https://lancaster.unl.edu/dormant-lawn-seeding/' },
};
export const SOURCES = SRC;

export const RULES = [
  {
    id: 'crabgrass-preventer',
    icon: 'shield',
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
    // Where a state's own extension service times the job differently, say so next to the model's dates.
    stateNotes: {
      IL: {
        text: "Illinois Extension times crabgrass preventer by soil temperature instead: about April 1 in central Illinois, a week or two earlier in the south and a week or two later in the north, with a second application around Mother's Day because most products last 4 to 6 weeks. The Michigan State model aims for the days when the top 2 inches of soil reach 50 to 55°F, so its window opens one to three weeks sooner in Illinois: to follow the Illinois advice, apply near the end of the window.",
        short: "Illinois Extension's own advice lands near the end of that window.",
        source: SRC.illCrab,
      },
    },
  },
  {
    id: 'spring-fertilizer-cool',
    icon: 'bag',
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
    icon: 'bag',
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
    icon: 'bag',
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
    icon: 'bag',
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
    icon: 'sprout',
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
    icon: 'sprout',
    question: 'When should I plant grass seed in {city}?',
    title: 'Seeding or sodding',
    short: 'Grass seed or sod',
    grass: 'warm',
    when: { type: 'normal', measure: 'mean', from: 68, days: 60 },
    applies: hasWinter, // where it never cools off, the 68°F crossing is only a January dip
    naText: 'Warm all year: plant in late spring or early summer for the strongest growth',
    guide: '/when-to-plant-grass-seed/',
    calendarNote: 'Warm-season grass seed needs soil at 65°F or more; plant in late spring and early summer so it establishes before fall.',
    source: SRC.ugaEst,
  },
  {
    id: 'grub-preventive',
    icon: 'bug',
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
    icon: 'aerate',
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
    icon: 'aerate',
    question: 'When should I aerate my lawn in {city}?',
    title: 'Core aeration',
    short: 'Aeration',
    grass: 'warm',
    when: { type: 'normal', measure: 'mean', from: 68, days: 75 },
    applies: hasWinter, // where it never cools off, the 68°F crossing is only a January dip
    naText: 'Warm all year: aerate in late spring or summer while the grass grows fast',
    guide: '/when-to-aerate-your-lawn/',
    calendarNote: 'Aerate in late spring and summer, when warm-season grass is growing fastest and frost risk is over.',
    source: SRC.clemsonAer,
  },
  {
    id: 'dormant-seed-cool',
    icon: 'snow',
    question: 'When can I dormant seed my lawn in {city}?',
    title: 'Dormant seeding (for thin or bare lawns)',
    short: 'Dormant seeding',
    grass: 'cool',
    // Extension programs put dormant seeding where soil is at 40°F or colder. Soil lags the air in fall, and
    // Kansas State found mid-November seedings sprouted too early, so the window starts two weeks after the
    // normal daily mean falls to 40°F and ends two weeks before it rises back.
    when: { type: 'cold', below: 40, lead: 14, minDays: 35 },
    naText: 'Winters here are too mild: the soil does not stay cold enough to keep seed dormant. Seed in early fall instead',
    guide: '/dormant-seeding/',
    calendarNote: 'Seed onto cold soil (40°F or below) so it waits for spring. Skip crabgrass preventer on the seeded area: most kinds stop grass seed too.',
    source: SRC.umnDormant,
    also: [SRC.ksuDormant, SRC.isuSeed, SRC.unlDormant],
  },
  {
    id: 'broadleaf-spring-cool',
    icon: 'spray',
    question: 'When should I spray dandelions in spring in {city}?',
    title: 'Spring weed killer (dandelions, clover)',
    short: 'Spring weed killer',
    grass: 'cool',
    // Purdue Broadleaf Timer, as run by Michigan State's GDD Tracker: base 50°F from February 15. Ester
    // products 110-150, either kind 150-200, amine products 200-600. The window here is the amine-capable
    // range, since esters are for the cool start of the season only.
    when: { type: 'gdd', base: 50, start: '02-15', from: 150, to: 600 },
    // Built and run for the Midwest and Northeast. In mild maritime climates (Pacific coast) dandelions
    // flower weeks before the count gets there, so the model is not used.
    applies: continental,
    naText: 'Not timed here: the model was built for the Midwest and Northeast. Spray when dandelions are in flower',
    guide: '/when-to-apply-weed-killer/',
    calendarNote: 'The second-best time of year, once dandelions are flowering. Fall treatment works better and is safer for nearby plants.',
    source: SRC.msu,
    also: [SRC.purdueBroadleaf, SRC.umnWeeds],
  },
  {
    id: 'broadleaf-fall-cool',
    icon: 'spray',
    question: 'When is the best time to kill dandelions and clover in {city}?',
    title: 'Fall weed killer (best time of year)',
    short: 'Fall weed killer',
    grass: 'cool',
    when: { type: 'frost', anchor: 'firstFall', fromDays: -38, toDays: 7 },
    naText: 'Frost is rare here: treat broadleaf weeds in fall while they are still growing',
    guide: '/when-to-apply-weed-killer/',
    calendarNote: 'The best time of year for dandelions, clover and plantain: in fall they move food down to their roots and carry the weed killer with it.',
    source: SRC.purdueBroadleaf,
    also: [SRC.isuBroadleaf, SRC.umnWeeds],
  },
  {
    id: 'dethatch-cool',
    icon: 'rake',
    question: 'When should I dethatch my lawn in {city}?',
    title: 'Dethatching (power raking)',
    short: 'Dethatching',
    grass: 'cool',
    when: { type: 'frost', anchor: 'firstFall', fromDays: -65, toDays: -25 },
    fallback: { type: 'fixed', from: '09-15', to: '10-31' },
    guide: '/when-to-dethatch-your-lawn/',
    calendarNote: 'Only needed when the thatch layer is more than half an inch thick. Late summer to early fall gives the grass cool weather to recover.',
    source: SRC.clemsonThatch,
    also: [SRC.psuThatch, SRC.umnCal],
  },
  {
    id: 'dethatch-warm',
    icon: 'rake',
    question: 'When should I dethatch my lawn in {city}?',
    title: 'Dethatching (vertical mowing)',
    short: 'Dethatching',
    grass: 'warm',
    when: { type: 'normal', measure: 'mean', from: 68, days: 60 },
    applies: hasWinter, // where it never cools off, the 68°F crossing is only a January dip
    naText: 'Warm all year: dethatch in late spring or early summer while the grass grows fast',
    guide: '/when-to-dethatch-your-lawn/',
    calendarNote: 'Only needed when the thatch layer is more than half an inch thick. Wait until the lawn has fully greened up and is growing fast; avoid hot, dry spells.',
    source: SRC.clemsonThatch,
  },
  {
    // Georgia: apply "when temperatures drop to 65-70°F at night", Aug 15 - Sep 15 in north Georgia and
    // from Sep 1 in south Georgia. In the Southeast the normal low reaches 65°F as the normal daily mean
    // falls to 75°F; the mean is used because it also holds in dry climates with cool nights.
    // The four weeks before that crossing: Atlanta Aug 13 - Sep 10, Albany (GA) Sep 1 - Sep 29.
    id: 'preemergent-fall-warm',
    icon: 'shield',
    question: 'When should I apply fall pre-emergent in {city}?',
    title: 'Fall weed preventer (annual bluegrass)',
    short: 'Fall weed preventer',
    grass: 'warm',
    when: { type: 'normal', measure: 'mean', from: 75, direction: 'down', before: 28 },
    // Checked against Georgia and Texas dates. Where summer nights are cool (the mountains, California's
    // valleys, the high desert) the mean falls to 75°F weeks before the soil cools, so no date is given.
    applies: (climate) => southern(climate) && warmNights(climate),
    naText: 'Not timed here: the rule was checked in the Southeast and Texas. Apply in early fall, before winter weeds sprout',
    guide: '/fall-pre-emergent/',
    calendarNote: 'Stops annual bluegrass and other winter weeds before they sprout. Water it in after spreading. Skip it where you plan to seed or sod this fall.',
    source: SRC.ugaWeeds,
    also: [SRC.ugaPoa, SRC.tamuPre],
  },
  {
    // Purdue and Nebraska: begin mowing in April, as soon as the lawn greens up and grows.
    id: 'mow-first-cool',
    icon: 'mower',
    question: 'When should I start mowing my lawn in {city}?',
    title: 'First mowing of spring',
    short: 'First mowing',
    grass: 'cool',
    when: { type: 'normal', measure: 'mean', from: 48, days: 28 },
    naText: 'Grass grows through winter here: mow whenever it is a third taller than your mowing height',
    guide: '/when-to-start-mowing/',
    calendarNote: 'Start as soon as the lawn greens up and is growing. Never cut more than a third of the blade at once.',
    source: SRC.purdueCal,
    also: [SRC.unlCal],
  },
  {
    // Iowa State: cool-season grass stops growing when daytime highs stay below 50°F.
    id: 'mow-last-cool',
    icon: 'mower',
    question: 'When should I stop mowing my lawn in {city}?',
    title: 'Last mowing of the year',
    short: 'Last mowing',
    grass: 'cool',
    when: { type: 'normal', measure: 'max', from: 60, to: 50, direction: 'down', requireTo: true },
    naText: 'Grass keeps growing through winter here: mow as needed',
    guide: '/when-to-start-mowing/',
    calendarNote: 'Keep mowing at your normal height until the grass stops growing. Do not cut it short for winter.',
    source: SRC.isuMow,
    also: [SRC.umnMow, SRC.purdueCal],
  },
  {
    id: 'mow-first-warm',
    icon: 'mower',
    question: 'When should I start mowing my lawn in {city}?',
    title: 'First mowing (at green-up)',
    short: 'First mowing',
    grass: 'warm',
    when: { type: 'normal', measure: 'mean', from: 60, days: 28 },
    applies: hasWinter,
    naText: 'Warm all year: the grass never fully stops, so mow as needed',
    guide: '/when-to-start-mowing/',
    calendarNote: 'Mow when the lawn first turns green, a little lower than normal but without scalping, to clear the dead winter growth.',
    source: SRC.ncsuBermuda,
    also: [SRC.uarkBermuda],
  },
  {
    // NC State: raise the height several weeks before the first expected frost
    // (mid to late September in the piedmont, late September to mid-October on the coastal plain).
    id: 'mow-raise-warm',
    icon: 'mower',
    question: 'When should I raise my mowing height for winter in {city}?',
    title: 'Raise the mowing height for winter',
    short: 'Raise mowing height',
    grass: 'warm',
    when: { type: 'frost', anchor: 'firstFall', fromDays: -57, toDays: -37 },
    naText: 'Frost is rare here: keep your normal mowing height',
    guide: '/when-to-start-mowing/',
    calendarNote: 'Raise the mower by half an inch several weeks before the first frost, to protect the lawn from winter injury.',
    source: SRC.ncsuBermuda,
  },
];

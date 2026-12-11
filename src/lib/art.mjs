// Original artwork for the site, drawn as SVG at build time: the logo mark, task icons and the
// illustration at the top of each guide. No stock or downloaded images are used.

export const BRAND = { green: '#0b6e4f', leaf: '#2f9e6b', sun: '#f6c453', ink: '#1b2230' };

/** The logo mark: a window onto a lawn (sun, hill, three blades of grass). Also the favicon. */
export function logoMark({ size = 28, title = '', radius = 7 } = {}) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="${size}" height="${size}"${title ? ` role="img" aria-label="${title}"` : ' aria-hidden="true"'}><defs><clipPath id="lw-clip"><rect width="32" height="32" rx="${radius}"/></clipPath></defs><g clip-path="url(#lw-clip)"><rect width="32" height="32" fill="${BRAND.green}"/><circle cx="23" cy="9.500" r="4.200" fill="${BRAND.sun}"/><path d="M-1 24.500c6-4.500 12-4.500 17-2s11 2.500 17-1.500V33H-1z" fill="${BRAND.leaf}"/><path d="M14.200 28c-.9-7 .2-13 2.600-18.500 1.900 6 1.500 12.500-.2 18.500zM11.800 28c-.7-4.800-2.600-8-6.300-10.800 4.400.6 7.600 4.300 8.500 10.800zM18.600 28c.4-3.900 2-6.700 5.400-9-.5 3.900-1.800 6.700-3.300 9z" fill="#fff"/></g></svg>`;
}

// Task icons on a 24 × 24 grid, drawn with strokes in the current text color.
const ICONS = {
  // Preventers (crabgrass, winter weeds): a shield around a seedling.
  shield: '<path d="M12 3l7 2.800v5.400c0 4.500-2.900 7.900-7 9.800-4.100-1.900-7-5.300-7-9.800V5.800z"/><path d="M12 16.500v-5"/><path d="M12 11.800c0-2 1.200-3.100 3.200-3.100 0 2-1.200 3.100-3.200 3.100z"/><path d="M12 13.300c0-1.600-1-2.500-2.700-2.500 0 1.600 1 2.500 2.700 2.500z"/>',
  // Fertilizer: a bag with a leaf.
  bag: '<path d="M7.200 7.500h9.600l1.400 11.300a1.600 1.600 0 0 1-1.600 1.700H7.400a1.600 1.600 0 0 1-1.600-1.700z"/><path d="M8.200 7.500L9.400 4h5.200l1.200 3.500"/><path d="M12 17.200v-4.200"/><path d="M12 13.200c0-1.900 1.200-3 3.100-3 0 1.900-1.200 3-3.100 3z"/><path d="M12 14.800c0-1.500-.9-2.300-2.500-2.300 0 1.500.9 2.300 2.500 2.300z"/>',
  // Seeding: a sprout in the soil.
  sprout: '<path d="M12 20v-8.500"/><path d="M12 11.800c0-3.500 2.200-5.300 5.800-5.300 0 3.500-2.200 5.300-5.800 5.300z"/><path d="M12 14.500c0-2.800-1.700-4.300-4.700-4.300 0 2.800 1.700 4.300 4.700 4.300z"/><path d="M5 20h14"/>',
  // Dormant seeding: a snowflake.
  snow: '<path d="M12 2.800v18.400M4 7.400l16 9.200M20 7.400L4 16.600"/><path d="M9.600 4.600L12 7l2.400-2.400M9.600 19.400L12 17l2.400 2.400M4.300 10.700l3.300-.9-.9-3.300M19.700 13.300l-3.300.9.900 3.300M19.700 10.700l-3.300-.9.900-3.300M4.300 13.300l3.300.9-.9 3.300"/>',
  // Grub control: a beetle.
  bug: '<ellipse cx="12" cy="13.800" rx="4.600" ry="5.700"/><path d="M12 8.100v11.400"/><path d="M9.300 8.600a2.700 2.700 0 0 1 5.400 0"/><path d="M10 5.200L8.700 3.500M14 5.200l1.300-1.700"/><path d="M7.600 11.500L4.500 10M7.400 14.300H4M7.900 17.200l-2.700 2M16.400 11.500l3.100-1.500M16.600 14.300H20M16.100 17.200l2.700 2"/>',
  // Core aeration: plugs pulled out of the soil.
  aerate: '<path d="M3 11h18"/><rect x="5.300" y="13.500" width="3" height="6.500" rx="1.500"/><rect x="10.500" y="13.500" width="3" height="6.500" rx="1.500"/><rect x="15.700" y="13.500" width="3" height="6.500" rx="1.500"/><path d="M6.800 8.300V3.500M5 5.300l1.800-1.800 1.800 1.800M12 8.300V3.500M10.200 5.300L12 3.500l1.800 1.800M17.200 8.300V3.500M15.400 5.300l1.800-1.800L19 5.300"/>',
  // Weed killer: a spray bottle.
  spray: '<path d="M6.500 12h7v7.400a1.600 1.600 0 0 1-1.600 1.600H8.100a1.600 1.600 0 0 1-1.600-1.600z"/><path d="M8.200 12V9h3.600v3"/><path d="M7 9V5.500h6.500L12.300 9z"/><path d="M13.500 6.800h1.800"/><path d="M11.800 9.200c1.300.6 2 1.500 2.200 2.800"/><path d="M18.200 4h.01M18.200 6.800h.01M18.200 9.600h.01M20.800 2.600h.01M20.800 6.800h.01M20.800 11h.01"/>',
  // Dethatching: a rake.
  rake: '<path d="M20 3.500L10.200 13.300"/><path d="M6.200 11.200l6.600 6.600"/><path d="M6.200 11.200L3.900 13.500M8.400 13.400l-2.300 2.300M10.600 15.600l-2.300 2.300M12.800 17.800l-2.300 2.300"/>',
  // Mowing: a push mower.
  mower: '<path d="M3.500 13.500h11.300a2.200 2.200 0 0 1 2.200 2.200v1.600H3.500z"/><path d="M6.500 13.500v-2.700h5.200v2.700"/><circle cx="6.800" cy="18.600" r="1.900"/><circle cx="14.600" cy="18.600" r="1.900"/><path d="M15.600 13.800L20 4.500h1.800"/>',
  // Grass types: three blades.
  grass: '<path d="M12 20.500c.6-5.500.4-10.500-.8-16"/><path d="M8 20.500c-.2-4.200-1.500-7.300-4.200-9.800"/><path d="M16 20.500c.2-4.200 1.500-7.300 4.200-9.800"/><path d="M4 20.500h16"/>',
  // Data: a chart line.
  chart: '<path d="M4 4v16h16"/><path d="M7.500 15.500l3.800-4.200 3 2.700 4.700-6"/><path d="M15.800 8h3.200v3.200"/>',
  // Dates: a calendar.
  calendar: '<rect x="4" y="5.500" width="16" height="14.500" rx="2"/><path d="M4 10h16M8.200 3.500v4M15.800 3.500v4"/><path d="M8.700 15l2.200 2.200 4.400-4.400"/>',
};

export const ICON_NAMES = Object.keys(ICONS);
const STROKE = 'fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round"';

/** A reference to an icon in the page's sprite: tiny, so a table can use one in every row. */
export function useIcon(name, cls = 'ic') {
  return ICONS[name] ? `<svg class="${cls}" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><use href="#i-${name}"/></svg>` : '';
}

/** The hidden sprite for the icons a page uses (found by their `#i-name` references). */
export function iconSprite(html) {
  const used = [...new Set([...html.matchAll(/href="#i-([a-z]+)"/g)].map((m) => m[1]))].filter((n) => ICONS[n]);
  if (!used.length) return '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute" aria-hidden="true">${used.map((n) => `<symbol id="i-${n}" viewBox="0 0 24 24" ${STROKE}>${ICONS[n]}</symbol>`).join('')}</svg>`;
}

const SEASONS = {
  spring: { sky: ['#d6efff', '#f3fbf4'], back: '#a9dfb4', front: '#35a56f', stripe: '#2c9764', sun: '#f6c453', tree: ['#3fae78', '#62c492'], roof: '#c9573f', bits: 'flowers' },
  summer: { sky: ['#c6e6ff', '#eef9ff'], back: '#8fd3a0', front: '#2b9a66', stripe: '#238b5a', sun: '#f9b93a', tree: ['#1f8a5b', '#3fae78'], roof: '#c9573f', bits: 'none' },
  fall: { sky: ['#ffe3bf', '#fff7ea'], back: '#dcc681', front: '#4ba36b', stripe: '#3f955f', sun: '#f4a340', tree: ['#e2852a', '#d5602c'], roof: '#a8483a', bits: 'leaves' },
  winter: { sky: ['#c9dcf0', '#eaf2fa'], back: '#dbe7f3', front: '#fbfdff', stripe: '#fbfdff', sun: '#fbe3a0', tree: ['#2c7a5a', '#3b8f6b'], roof: '#8d4a40', bits: 'snow' },
};

export const SEASON_NAMES = Object.keys(SEASONS);

/** The sky color at the top of a season's illustration, for a background that continues it. */
export const skyTop = (season) => (SEASONS[season] || SEASONS.spring).sky[0];

/** The season a date falls in (northern hemisphere, by calendar month). */
export function seasonName(date) {
  return ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'fall', 'fall', 'fall', 'winter'][date.getUTCMonth()];
}

// Fixed positions, so the same guide always gets the same picture.
const SPOTS = [[430, 70], [520, 150], [610, 60], [700, 130], [1010, 210], [1090, 150], [1150, 60], [470, 230], [820, 60], [930, 40], [1120, 260], [560, 280]];

function bits(kind) {
  if (kind === 'leaves') {
    const colors = ['#e2852a', '#d5602c', '#c94c35', '#f0b04a'];
    return SPOTS.map(([x, y], i) => `<path d="M0-9C6-6 6 6 0 9-6 6-6-6 0-9z" transform="translate(${x} ${y}) rotate(${(i * 47) % 360})" fill="${colors[i % colors.length]}" opacity=".9"/>`).join('');
  }
  if (kind === 'snow') return SPOTS.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${4 + (i % 3) * 1.500}" fill="#fff" stroke="#c9d8e8" stroke-width="1.500"/>`).join('');
  if (kind === 'flowers') {
    return [[470, 352], [560, 372], [660, 356], [1000, 366], [1090, 350], [1150, 376], [760, 382], [880, 372]]
      .map(([x, y], i) => `<g transform="translate(${x} ${y})"><circle r="6.500" fill="${i % 2 ? '#fff' : '#f6c453'}"/><circle r="2.400" fill="${i % 2 ? '#f6c453' : '#e2852a'}"/></g>`)
      .join('');
  }
  return '';
}

function tree(x, y, s, colors, season) {
  if (season === 'winter') {
    // An evergreen with snow on its branches.
    return `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-5" y="-20" width="10" height="34" rx="2" fill="#7a5a44"/><path d="M0-96l34 44H18l28 36H-46l28-36h-16z" fill="${colors[0]}"/><path d="M0-96l15 20c-9 5-21 5-30 0zM-18-52h36l10 13c-17 7-39 7-56 0z" fill="#fff"/></g>`;
  }
  return `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-6" y="-30" width="12" height="44" rx="3" fill="#7a5a44"/><circle cx="0" cy="-62" r="40" fill="${colors[0]}"/><circle cx="-20" cy="-44" r="24" fill="${colors[1]}"/><circle cx="22" cy="-48" r="22" fill="${colors[1]}"/></g>`;
}

function house(x, y, p, season) {
  const snow = season === 'winter' ? '<path d="M-78-70L0-128l78 58-10 2L0-112l-68 44z" fill="#fff"/>' : '';
  return `<g transform="translate(${x} ${y})"><rect x="-62" y="-70" width="124" height="74" fill="#fffaf1"/><path d="M-78-66L0-124l78 58z" fill="${p.roof}"/>${snow}<rect x="-46" y="-52" width="40" height="36" rx="3" fill="#fff"/><rect x="-42" y="-48" width="32" height="28" fill="#ffe7a3"/><path d="M-26-48v28M-42-34h32" stroke="#fff" stroke-width="4"/><rect x="18" y="-46" width="26" height="50" rx="3" fill="#8a5a3c"/><circle cx="38" cy="-20" r="2.500" fill="#f6c453"/></g>`;
}

/**
 * The illustration for a guide: a lawn in one season, with the guide's task icon in a badge.
 * 1200 × 420, no text. `radius` rounds the corners (0 for a share image that fills its frame).
 */
export function scene({ season = 'spring', icon = 'calendar', radius = 18 } = {}) {
  const p = SEASONS[season] || SEASONS.spring;
  const mark = ICONS[icon] || ICONS.calendar;
  const stripes = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<path d="M${-80 + i * 190} 440L${60 + i * 190} 250h95L${15 + i * 190} 440z" fill="${p.stripe}"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 420" width="1200" height="420">
<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.sky[0]}"/><stop offset="1" stop-color="${p.sky[1]}"/></linearGradient><clipPath id="frame"><rect width="1200" height="420" rx="${radius}"/></clipPath><clipPath id="lawn"><path d="M0 330c180-44 380-52 600-28s420 22 600-18v136H0z"/></clipPath></defs>
<g clip-path="url(#frame)">
<rect width="1200" height="420" fill="url(#sky)"/>
<circle cx="1040" cy="96" r="92" fill="${p.sun}" opacity=".22"/><circle cx="1040" cy="96" r="56" fill="${p.sun}"/>
<g fill="#fff" opacity=".92"><path d="M560 112a26 26 0 0 1 50-9 20 20 0 0 1 37 9 17 17 0 0 1-3 34h-80a18 18 0 0 1-4-34z"/><path d="M820 172a20 20 0 0 1 38-7 15 15 0 0 1 28 7 13 13 0 0 1-2 26h-61a14 14 0 0 1-3-26z"/></g>
<path d="M0 300c150-58 330-70 520-40s400 28 680-30v190H0z" fill="${p.back}"/>
${tree(1010, 268, 1.050, p.tree, season)}${tree(1110, 262, .78, [p.tree[1], p.tree[0]], season)}
${house(790, 270, p, season)}
<path d="M0 330c180-44 380-52 600-28s420 22 600-18v136H0z" fill="${p.front}"/>
<g clip-path="url(#lawn)">${stripes}</g>
${bits(p.bits)}
<circle cx="238" cy="216" r="128" fill="${BRAND.ink}" opacity=".08"/><circle cx="232" cy="208" r="126" fill="#fff"/><circle cx="232" cy="208" r="126" fill="none" stroke="${BRAND.green}" stroke-opacity=".18" stroke-width="10"/>
<g transform="translate(142 118) scale(7.500)" fill="none" stroke="${BRAND.green}" stroke-width="1.650" stroke-linecap="round" stroke-linejoin="round">${mark}</g>
</g>
</svg>`;
}

const ICON_WORDS = { shield: 'a shield around a seedling', bag: 'a bag of fertilizer', sprout: 'a grass seedling', snow: 'a snowflake', bug: 'a beetle', aerate: 'soil plugs from aeration', spray: 'a spray bottle', rake: 'a rake', mower: 'a lawn mower', grass: 'blades of grass', chart: 'a chart', calendar: 'a calendar' };

/** Alt text for a guide's illustration. */
export function sceneAlt({ season = 'spring', icon = 'calendar' } = {}) {
  return `Illustration: a house and lawn in ${season}, with ${ICON_WORDS[icon] || ICON_WORDS.calendar}`;
}

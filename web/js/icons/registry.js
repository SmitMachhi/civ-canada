// The icon table: every glyph by id in its group's order, the aliases, the lookup and the
// paint order of an icon's paths.
import { YIELD_ICONS } from './yields.js';
import { UI_ICONS } from './ui.js';
import { LENS_GROUP_ICONS } from './lensGroups.js';
import { LENS_ICONS } from './lenses.js';
import { POWER_ICONS } from './power.js';
import { EXTRACTION_ICONS } from './extraction.js';
import { INDUSTRY_ICONS } from './industries.js';
import { DISTRICT_ICONS } from './districts.js';
import { MILITARY_ICONS } from './military.js';
import { WONDER_ICONS } from './wonders.js';
import { IMPROVEMENT_ICONS } from './improvements.js';
import { DIVISION_LENS_ICONS } from './divisionLenses.js';
import { PROFILE_ICONS } from './profiles.js';

export const RAW = {
  ...YIELD_ICONS,
  ...UI_ICONS,
  ...LENS_GROUP_ICONS,
  ...LENS_ICONS,
  ...POWER_ICONS,
  ...EXTRACTION_ICONS,
  ...INDUSTRY_ICONS,
  ...DISTRICT_ICONS,
  ...MILITARY_ICONS,
  ...WONDER_ICONS,
  ...IMPROVEMENT_ICONS,
  ...DIVISION_LENS_ICONS,
  ...PROFILE_ICONS,
};

// Aliases: id variants used by data files or other modules.
export const ALIASES = {
  'l-people': 'pop',
  'l-density': 'pop',
  'l-degree': 'l-degrees',
  'l-bachelors': 'l-degrees',
  'l-homeowner': 'l-homeownership',
  'r-coal': 'r-coal_mine',
  'r-coal-mine': 'r-coal_mine',
  'r-coal-plant': 'r-coal_plant',
  'r-gas-plant': 'r-gas_plant',
  'r-pumped-storage': 'r-pumped_storage',
  'r-lead-zinc': 'r-lead_zinc',
  'r-rare-earths': 'r-rare_earths',
  'y-gdp': 'y-gold',
  people: 'pop',
  book: 'pedia',
  map: 'terrain',
  // industries reusing an existing glyph (same choices as banners.js INDUSTRY_ICON)
  'i-agriculture': 'y-food',
  'i-mining': 'r-coal_mine',
  'i-real_estate': 'l-home',
  'i-education': 'l-degrees',
  'i-arts': 'y-culture',
  'i-real-estate': 'l-home',
  'i-public-admin': 'i-public_admin',
  // map-art ids that reuse a glyph
  't-port': 'd-harbor',
  't-airport': 'd-aerodrome',
  'w-natural': 'w-park',
  'l-faith_tradition': 'l-faith-tradition',
  'd-commercial_hub': 'd-commercial-hub',
  'd-industrial_zone': 'd-industrial-zone',
  'd-theater_square': 'd-theater-square',
  'd-entertainment_complex': 'd-entertainment-complex',
  'd-government_plaza': 'd-government-plaza',
};

export const ICONS = { ...RAW };
for (const [a, t] of Object.entries(ALIASES)) {
  ICONS[a] = RAW[t];
}

export function resolve(id) {
  if (RAW[id]) {
    return id;
  }
  if (ALIASES[id] && RAW[ALIASES[id]]) {
    return ALIASES[id];
  }
  return null;
}

/** Paths of an icon in paint order: tone, main, detail (each group keeps its authored order). */
function layer(p) {
  if (p.tone) {
    return 0;
  }
  if (p.detail) {
    return 2;
  }
  return 1;
}

export const ordered = (paths) => [...paths].sort((a, b) => layer(a) - layer(b));

export const TONE_ALPHA = 0.55;

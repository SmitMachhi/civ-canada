// Icons for the census division lenses, then the lens groups they belong to (ui/lens/picker.js and
// ui/pedia/lists.js look up `g-<group id>`).
import { circle, poly, rrect, S, F, T, D } from './shapes.js';

export const DIVISION_LENS_ICONS = {
  'l-faith': {
    bg: '#5a3a7a',
    paths: [
      T(circle(12, 7.2, 5.4)),
      F('M12 1.6c.4 2 3 3.4 3 6.2a3 3 0 0 1-6 0c0-1.8 1-3 1.8-3.8 0 1.2.4 2 1 2.2-.3-1.8.1-3.4.2-' +
          '4.6Z'),
      F(rrect(8.4, 11.6, 7.2, 10.8, 1.2)),
      D('M10.4 12.6v3.4', 1.1),
    ],
  },
  'l-faith-tradition': {
    bg: '#5a3a7a',
    paths: [
      F('M12 12V1.8a10.2 10.2 0 0 1 8.83 15.3Z'),
      T('M12 12l8.83 5.1A10.2 10.2 0 0 1 3.17 17.1Z'),
      F('M12 12L3.17 17.1A10.2 10.2 0 0 1 12 1.8Z'),
      D('M12 12V1.8M12 12l8.83 5.1M12 12L3.17 17.1', 1.4),
    ],
  },
  'l-wellbeing': {
    bg: '#8a3a4a',
    paths: [
      F('M12 21.4C5 16.6 1.6 12.6 1.6 8.4a5.3 5.3 0 0 1 10.4-1.6 5.3 5.3 0 0 1 10.4 1.6' +
          'c0 4.2-3.4 8.2-10.4 13Z'),
      D('M8 11.4q4 3.6 8 0', 1.4), D(circle(8.6, 8, 0.4) + circle(15.4, 8, 0.4), 1.2),
    ],
  },
  // shield and cross, ported from upstream's l-uninsured art
  'l-provider': {
    bg: '#2f6a7a',
    paths: [
      F('M12 1.6L20.4 4.8v6.4c0 5.2-3.6 9.2-8.4 11.2-4.8-2-8.4-6-8.4-11.2V4.8Z' +
        'M10.6 6.6h2.8v3.8h3.8v2.8h-3.8V17h-2.8v-3.8H6.8v-2.8h3.8Z'),
      T('M10.6 6.6h2.8v3.8h3.8v2.8h-3.8V17h-2.8v-3.8H6.8v-2.8h3.8Z'),
    ],
  },
  'l-disasters': {
    bg: '#5a4a6a',
    paths: [
      T(poly([[12.8, 12.6], [8.4, 18.2], [11.2, 18.2], [10, 22.8], [15.8, 16], [12.8, 16],
          [14.2, 12.6]])),
      F('M6.4 14.4a4.4 4.4 0 0 1-.6-8.8A6 6 0 0 1 17.2 4.6a4.7 4.7 0 0 1 .8 9.8Z'),
      D('M6.2 11.2h11', 1),
    ],
  },
  // lens groups (ui/lens/picker.js and ui/pedia/lists.js look up `g-<group id>`)
  'g-faith': {
    bg: '#5a3a7a',
    paths: [
      // a generic meeting house: steps, a peaked roof, a round window; no single tradition's symbol
      T(rrect(2.4, 19.6, 19.2, 2.6, 0.6)),
      F('M3.6 19.6V10.4L12 3l8.4 7.4v9.2h-5.6v-4.8a2.8 2.8 0 0 0-5.6 0v4.8Z' +
          '' + circle(12, 9.6, 1.7)),
      D('M12 3V1.2', 1.4),
    ],
  },
  'g-hazards': {
    bg: '#5a4a6a',
    paths: [
      // a storm swirl
      T(circle(12, 12, 9.6)),
      F(circle(12, 12, 3.6) + circle(12, 12, 1.6)),
      S('M12 8.4C12.4 4.4 15.6 2 20.4 2.6', 2.4),
      S('M12 15.6C11.6 19.6 8.4 22 3.6 21.4', 2.4),
      S('M15.6 12C19.6 12.4 22 15.6 21.4 20.4', 1.6),
      S('M8.4 12C4.4 11.6 2 8.4 2.6 3.6', 1.6),
    ],
  },
};

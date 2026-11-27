// Icons for wonders.
import { circle, rrect, F, T, D } from './shapes.js';

export const WONDER_ICONS = {
  'w-park': {
    bg: '#2f5a2a',
    paths: [
      T('M1.2 21L9 6.4l3.8 6.2 2.6-3.4L22.8 21Z'),
      D('M7.2 10l1.8 1.2 1.8-1.4', 1.1),
      F('M17.6 8.6l3.6 5.4h-1.8l3 4.6h-3.6V22h-2.4v-3.4h-3.6l3-4.6H14Z'),
    ],
  },
  'w-university': {
    bg: '#2c4a78',
    paths: [
      T('M1.6 22v-8.4l7.4-2.8V22Z' + 'M22.4 22v-8.4L15 10.8V22Z'),
      F('M9.4 22V7.2L12 2.2l2.6 5V22Z' + circle(12, 9.6, 1.4) + 'M11 17.4h2V22h-2Z'),
      D('M3.6 15.6h3M3.6 18.4h3M17.4 15.6h3M17.4 18.4h3', 1.1),
    ],
  },
  'w-landmark': {
    bg: '#6a4a1c',
    paths: [
      T(rrect(3.4, 20.4, 17.2, 2.2, 0.5)),
      F('M10.2 18.8L11 4.2 12 2.2l1 2 .8 14.6Z'),
      F(rrect(6.6, 18.4, 10.8, 2.6, 0.5)),
      D('M12.4 5.2l.5 12.4', 0.9),
    ],
  },
};

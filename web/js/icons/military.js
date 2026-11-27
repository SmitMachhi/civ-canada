// The fort icon (National Defence properties; the Military map switch).
import { circle, star, F, T } from './shapes.js';

export const MILITARY_ICONS = {
  'm-fort': {
    bg: '#4e5a2e',
    paths: [F(star(12, 12.6, 10.6, 0.62) + circle(12, 12.6, 3.4)), T(circle(12, 12.6, 2.2))],
  },
};

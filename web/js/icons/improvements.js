// Icons for tile improvements and trade.
import { circle, S, F, T, D } from './shapes.js';

export const IMPROVEMENT_ICONS = {
  't-road': {
    bg: '#6a5434',
    paths: [F('M9.2 2.4h5.6l6.6 19.4H2.6Z'), D('M12 4.2v2.4M12 8.8v3.2M12 14.6v5', 1.5)],
  },
  't-rail': {
    bg: '#4a4a52',
    paths: [
      T('M8.4 4.4h7.2v1.6H8.4Z' + 'M7.4 9h9.2v1.8H7.4Z' + 'M6.2 13.8h11.6v2H6.2Z'
          + 'M4.8 19h14.4v2.2H4.8Z'),
      S('M9.6 2.4L5 21.8M14.4 2.4L19 21.8', 1.8),
    ],
  },
  't-trade': {
    bg: '#7a5a24',
    paths: [
      T('M2 13.2h18.4v3H2Z'),
      F('M3.4 13.2V9.8c0-4.2 3-6.4 7.8-6.4s7.6 2.2 7.6 6.4v3.4Z'),
      D('M8.2 4.8v8.2M14 4.4v8.6', 1.1),
      S('M20.4 14.6l2.6-1.6', 1.6),
      F(circle(6.4, 18.8, 2.8) + circle(6.4, 18.8, 1)),
      F(circle(16.2, 18.8, 2.8) + circle(16.2, 18.8, 1)),
    ],
  },
};

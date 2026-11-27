// Interface icons: people, panels, menus and map controls.
import { circle, poly, rrect, star, S, F, T, TS, D, PERSON_A, PERSON_B } from './shapes.js';

export const UI_ICONS = {
  // the national capital's star (city panels, the City View)
  capital: { bg: '#7a5a14', paths: [F(star(12, 12.6, 10.6, 0.44))] },
  // the estimate mark: a value allocated or modelled, not published for its unit (ui/estimate.js)
  estimate: {
    bg: '#5d4a7a',
    paths: [
      TS(circle(12, 12, 9.4), 1.6),
      S('M6.4 10c1.9-1.8 3.7-1.8 5.6 0s3.7 1.8 5.6 0M6.4 15c1.9-1.8 3.7-1.8 5.6 0s3.7 1.8 5.6 0',
          2.2),
    ],
  },
  pop: { bg: '#2f4a6b', paths: [...PERSON_B.map((p) => T(p.d)), ...PERSON_A] },
  unemployment: {
    bg: '#6b3a2f',
    paths: [
      TS('M8.8 7.4V5.6a1.4 1.4 0 0 1 1.4-1.4h3.6a1.4 1.4 0 0 1 1.4 1.4v1.8', 2.2),
      D('M3.4 11.8h6M14.6 11.8h6', 1),
      F(rrect(2.4, 7.4, 19.2, 13.6, 2) + poly([[10.8, 9.6], [13.2, 9.6], [13.2, 13.6], [16, 13.6],
          [12, 18.6], [8, 13.6], [10.8, 13.6]])),
    ],
  },
  pedia: {
    bg: '#5a3d22',
    paths: [
      F('M1.8 5.2c3.2-1.6 6.6-1.6 9.4.6V21c-2.8-1.8-6.2-1.9-9.4-.6Z'),
      F('M22.2 5.2c-3.2-1.6-6.6-1.6-9.4.6V21c2.8-1.8 6.2-1.9 9.4-.6Z'),
      D('M3.8 8.4c1.8-.6 3.6-.5 5.4.4M3.8 11.6c1.8-.6 3.6-.5 5.4.4M3.8 14.8c1.8-.6 3.6-.5 5.4.4' +
        'M20.2 8.4c-1.8-.6-3.6-.5-5.4.4M20.2 11.6c-1.8-.6-3.6-.5-5.4.4M20.2 14.8' +
            'c-1.8-.6-3.6-.5-5.4.4', 1),
    ],
  },
  search: { paths: [T(circle(10, 10, 5)), S(circle(10, 10, 6.2), 2.6),
      S('M14.8 14.8L20.8 20.8', 3.4)] },
  share: {
    paths: [
      TS('M17.6 5.4L6.4 12L17.6 18.6', 2.2),
      F(circle(18, 5, 3)), F(circle(6, 12, 3)), F(circle(18, 19, 3)),
    ],
  },
  help: {
    paths: [
      S('M8.4 8.6a3.7 3.7 0 1 1 5.4 3.3c-1.1.6-1.8 1.4-1.8 2.6v1', 2.8),
      F(circle(12, 19.6, 1.8)),
    ],
  },
  close: { paths: [S('M5.5 5.5L18.5 18.5M18.5 5.5L5.5 18.5', 3.2)] },
  resources: {
    bg: '#2c5f6b',
    paths: [
      T('M8.2 10.6h7.6L12 17.2Z'),
      F('M7 3h10l5 6-10 12.4L2 9Z' + 'M3.7 8.3h16.6v1.2H3.7Z' + 'M8.2 10.6h7.6L12 17.2Z'),
      D('M9.4 3.4L8 8.2M14.6 3.4L16 8.2M12 3.4V8.2', 0.9),
    ],
  },
  terrain: {
    bg: '#4e6a2e',
    paths: [
      F('M2 6l6-2.2 8 2.2 6-2.2v14.4l-6 2.2-8-2.2-6 2.2Z' +
        'M7.4 4.2h1.2V18h-1.2Z' + 'M15.4 6.2h1.2V20h-1.2Z'),
      D('M3.6 15.4l2.6-2.4 2.6 1.6 3.4-4.2 2.6 1.4 3.6-3.6', 1.1),
    ],
  },
  layers: {
    paths: [
      F('M12 2.6L22 7.8 12 13 2 7.8Z'),
      S('M2.6 12.2L12 17.1L21.4 12.2', 2.2),
      TS('M2.6 16.4L12 21.3L21.4 16.4', 2.2),
    ],
  },
};

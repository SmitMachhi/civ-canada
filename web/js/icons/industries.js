// Icons for industries (nation.industries keys; agriculture, mining, real_estate, education
// and arts are aliases in registry.js).
import { f, circle, poly, rot, rrect, S, F, T, TS, D, BOLT } from './shapes.js';

export const INDUSTRY_ICONS = {
  'i-construction': {
    bg: '#8a5426',
    paths: [
      F('M3.6 15.6a8.4 8.4 0 0 1 16.8 0Z' + 'M10.9 8.4h2.2v5.6h-2.2Z'),
      T(rrect(1.4, 16.6, 21.2, 3.4, 1.2)),
      D('M6.6 12.4a6 6 0 0 1 2.2-3', 1),
    ],
  },
  'i-manufacturing': {
    bg: '#7a4a24',
    paths: [
      F('M1.8 21.8V10.2L7.2 13.4V10.2L12.6 13.4V10.2L16.6 12.8V2.6H21.6V21.8Z' +
        'M4.2 15.8h2.6v2.6H4.2Z' + 'M9.2 15.8h2.6v2.6H9.2Z' + 'M14.2 15.8h2.6v2.6h-2.6Z'),
      T('M4.2 15.8h2.6v2.6H4.2Z' + 'M9.2 15.8h2.6v2.6H9.2Z' + 'M14.2 15.8h2.6v2.6h-2.6Z'),
      D('M17.2 5h3.8', 1),
    ],
  },
  'i-wholesale': {
    bg: '#6b5428',
    paths: [
      F(poly([[12, 1.8], [21.4, 6.4], [12, 11], [2.6, 6.4]])
          + poly([[8.4, 3.6], [10.2, 2.7], [19.4, 7.3], [17.6, 8.2]])),
      T(poly([[2, 8], [11.1, 12.5], [11.1, 22.4], [2, 17.9]])),
      F(poly([[12.9, 12.5], [22, 8], [22, 17.9], [12.9, 22.4]])),
    ],
  },
  'i-retail': {
    bg: '#7a3a5a',
    paths: [
      TS('M8.2 8.6V6.6a3.8 3.8 0 0 1 7.6 0v2', 2.2),
      F(poly([[4, 8], [20, 8], [21.4, 22], [2.6, 22]]) + circle(8.2, 11, 1.1) + circle(15.8, 11,
          1.1)),
    ],
  },
  'i-transportation': {
    bg: '#3a5a6b',
    paths: [
      F(rrect(1.2, 4.4, 13.6, 11.2, 1)),
      T('M15.8 7.8h4l2.8 4.2v3.6h-6.8Z' + 'M17.1 9.1h2.1l1.8 2.7h-3.9Z'),
      D('M3.4 7.4h9.2M3.4 10h9.2M3.4 12.6h9.2', 0.9),
      F(circle(6, 18.6, 2.7) + circle(6, 18.6, 1)),
      F(circle(18.2, 18.6, 2.7) + circle(18.2, 18.6, 1)),
    ],
  },
  'i-utilities': { bg: '#2a5f86', paths: [F(BOLT(0, -1, 1.75))] },
  'i-information': {
    bg: '#25557e',
    paths: [
      F(circle(12, 6, 2.1)),
      F(poly([[11, 8.4], [13, 8.4], [17.8, 22.2], [15.2, 22.2], [12, 12.6], [8.8, 22.2],
          [6.2, 22.2]])),
      F('M8.8 16.4h6.4v1.9H8.8Z'),
      S('M8.6 3.4a4 4 0 0 0 0 5.2M15.4 3.4a4 4 0 0 1 0 5.2', 1.6),
      TS('M5.4 1.4a7 7 0 0 0 0 9.2M18.6 1.4a7 7 0 0 1 0 9.2', 1.6),
    ],
  },
  'i-finance': {
    bg: '#7a6420',
    paths: [
      F(poly([[12, 1.6], [22.6, 7], [22.6, 9.2], [1.4, 9.2], [1.4, 7]]) + circle(12, 6.4, 1.3)),
      T('M3.2 10.4h3v7.8h-3Z' + 'M8.2 10.4h3v7.8h-3Z' + 'M12.8 10.4h3v7.8h-3Z'
          + 'M17.8 10.4h3v7.8h-3Z'),
      F(rrect(1.4, 19.4, 21.2, 3, 0.6)),
    ],
  },
  'i-professional': {
    bg: '#25557e',
    paths: [
      F(poly(rot([[-1.9, -6.2], [1.9, -6.2], [1.9, 5.6], [-1.9, 5.6]], 10.2, 8.4, -32))),
      F(poly(rot([[-2.8, -8.2], [2.8, -8.2], [2.8, -6.8], [-2.8, -6.8]], 10.2, 8.4, -32))),
      TS('M16.4 8.8c3.4 2.4 3.6 6.8 1.4 10.2', 2.2),
      F('M8 15.4h8.6v1.9H8Z'),
      F(rrect(3.6, 19.6, 16.8, 2.8, 1)),
    ],
  },
  'i-management': {
    bg: '#3a4a6e',
    paths: [
      F('M7 22.4V3.8L17 1.6V22.4Z' +
        'M9 6.4h2.2v2H9Z' + 'M12.8 5.6h2.2v2.4h-2.2Z' +
        'M9 10.2h2.2v2H9Z' + 'M12.8 10.2h2.2v2h-2.2Z' +
        'M9 14h2.2v2H9Z' + 'M12.8 14h2.2v2h-2.2Z' + 'M10.9 18.4h2.2v4h-2.2Z'),
      T('M1.6 22.4V11.4H5.8V22.4Z'),
      T('M18.2 22.4V8.4H22.4V22.4Z'),
    ],
  },
  'i-admin': {
    bg: '#4a5a6a',
    paths: [
      F(rrect(3.8, 4.2, 16.4, 18.4, 2) + 'M7.4 9.6h9.2v1.9H7.4Z' + 'M7.4 13.6h9.2v1.9H7.4Z'
          + 'M7.4 17.6h6v1.9h-6Z'),
      T(rrect(8.2, 1.4, 7.6, 4.6, 1.2) + circle(12, 3.4, 0.9)),
    ],
  },
  'i-health': {
    bg: '#8a2f34',
    paths: [F('M9 2.2h6v6.8h6.8v6H15v6.8H9V15H2.2V9H9Z'), D('M10.6 3.8h2.8v6.8h6.8v2.8h-6.8v6.8' +
        'h-2.8v-6.8H3.8v-2.8h6.8Z', 1)],
  },
  'i-accommodation': {
    bg: '#7a4a2a',
    paths: [
      F('M3.6 2h1.6v5.6h1.3V2h1.6v5.6h1.3V2H11v6.6a3.2 3.2 0 0 1-2.5 3.1v9.3a1.3 1.3 0 0 1-2.6 0' +
          'v-9.3A3.2 3.2 0 0 1 3.4 8.6V2Z'),
      T('M17.6 2c2.8 1.4 3.6 5.4 3.6 10h-2.1v9a1.3 1.3 0 0 1-2.6 0V3.2A1.2 1.2 0 0 1 17.6 2Z'),
    ],
  },
  'i-other': {
    bg: '#4a4a52',
    paths: [
      F((() => {
        // open-ended wrench head: a ring with a jaw cut toward the upper left
        const cx = 7.6, cy = 7.6, r = 5.6, a0 = (225 * Math.PI) / 180, d = (27 * Math.PI) / 180;
        const at = (a, rr) => [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr];
        const [x1, y1] = at(a0 + d, r), [x2, y2] = at(a0 - d, r);
        const jw = 1.75, depth = 0.6; // half jaw width, how far past centre the jaw goes
        const ux = Math.cos(a0), uy = Math.sin(a0), px = -uy, py = ux;
        const j1 = [cx - ux * depth + px * jw, cy - uy * depth + py * jw];
        const j2 = [cx - ux * depth - px * jw, cy - uy * depth - py * jw];
        const e1 = [cx + ux * r + px * jw, cy + uy * r + py * jw];
        const e2 = [cx + ux * r - px * jw, cy + uy * r - py * jw];
        // choose the jaw edge nearest each arc end
        const near = (p, a, b) => (Math.hypot(p[0] - a[0], p[1] - a[1]) < Math.hypot(p[0] - b[0],
            p[1] - b[1]) ? a : b);
        const s1 = near([x1, y1], e1, e2), s2 = s1 === e1 ? e2 : e1;
        const k1 = s1 === e1 ? j1 : j2, k2 = s1 === e1 ? j2 : j1;
        return `M${f(x1)} ${f(y1)}A${r} ${r} 0 1 1 ${f(x2)} ${f(y2)}L${f(s2[0])} ${f(s2[1])}`
          + `L${f(k2[0])} ${f(k2[1])}L${f(k1[0])} ${f(k1[1])}L${f(s1[0])} ${f(s1[1])}Z`;
      })()),
      S('M10.8 10.8L19.8 19.8', 4),
    ],
  },
  'i-public_admin': {
    bg: '#3a4a6e',
    paths: [
      F('M5.4 12.2a6.6 6.6 0 0 1 13.2 0Z'),
      F('M11.3 6.2V2.8h1.4v3.4Z'), F(circle(12, 2.2, 1.1)),
      F('M3 12.9h18v1.6H3Z'),
      T('M5 15.4h2v4H5Z' + 'M9 15.4h2v4H9Z' + 'M13 15.4h2v4h-2Z' + 'M17 15.4h2v4h-2Z'),
      D('M7.6 10.4a4.6 4.6 0 0 1 3-3', 1),
      F('M2 20.2h20v2.4H2Z'),
    ],
  },
};

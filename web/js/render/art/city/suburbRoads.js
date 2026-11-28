// The road network of a suburban fringe cell: a winding collector with cul-de-sacs and loops.

/**
 * A gently winding collector road across the cell, then cul-de-sacs and loops branching off it,
 * alternating sides. Returns along(t) → [x, y] on the collector (with .ca, .sa: its direction).
 */
export function planRoads({ r, inHex, small, roads, bulbs }) {
  const ang = (r() - 0.5) * 1.0;
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const off = (r() - 0.5) * 0.24, wa = 0.04 + r() * 0.05, wp = r() * 6.28;
  const span = small ? 0.62 : 1.15;
  const along = (t) => {
    const nrm = off + wa * Math.sin(t * 2.4 + wp);
    return [t * ca - nrm * sa, t * sa + nrm * ca];
  };
  along.ca = ca;
  along.sa = sa;
  const collector = [];
  for (let k = 0; k <= 24; k++) {
    collector.push(along(-span + (2 * span * k) / 24));
  }
  roads.push(collector);
  let nb = 1;
  if (!small) {
    nb = 2 + (r() < 0.55 ? 1 : 0);
  }
  let sideSign = r() < 0.5 ? -1 : 1;
  for (let b = 0; b < nb; b++) {
    const t = small ? (r() - 0.5) * 0.3 : -0.5 + (1.0 * (b + 0.5)) / nb + (r() - 0.5) * 0.12;
    const base = along(t);
    sideSign = -sideSign;
    const dir = ang + sideSign * (Math.PI / 2) + (r() - 0.5) * 0.5;
    const dx = Math.cos(dir), dy = Math.sin(dir);
    const len = small ? 0.16 : 0.2 + r() * 0.12;
    const loopC = [base[0] + dx * (len + 0.13), base[1] + dy * (len + 0.13)];
    if (!small && r() < 0.45 && inHex(loopC[0], loopC[1], 0.14)) {
      const loop = [];
      const lx = 0.16, ly = 0.1;
      for (let k = 0; k <= 20; k++) {
        const a = (k / 20) * Math.PI * 2;
        const ex = Math.cos(a) * lx, ey = Math.sin(a) * ly;
        loop.push([loopC[0] + ex * dx - ey * dy, loopC[1] + ex * dy + ey * dx]);
      }
      roads.push(loop);
      roads.push([base, [base[0] + dx * (len + 0.13 - lx), base[1] + dy * (len + 0.13 - lx)]]);
    } else {
      const bend = (r() - 0.5) * 0.08;
      const mid = [base[0] + dx * len * 0.5 - dy * bend, base[1] + dy * len * 0.5 + dx * bend];
      const end = [base[0] + dx * len, base[1] + dy * len];
      roads.push([base, mid, end]);
      bulbs.push([end[0], end[1], 0.05]);
    }
  }
  return along;
}

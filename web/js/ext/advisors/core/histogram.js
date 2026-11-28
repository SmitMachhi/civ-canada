// SVG histogram (linear or log bins) with hoverable bins.
//
// histogram(host, opts) → {el, bins, binOf(v), setHot(i)}
// opts: {values: [{key, v, w?}], log, bins = 28, domain, weighted, fmt(v), color, colorOf(v, t),
//        height = 120, width, label, unitLabel, weightFmt, markers: [{v, label}],
//        onHover(bin | null), onClick(bin)}   bin = {i, x0, x1, keys: [key], count, weight}
import { clamp, esc, fin, logTicks, scale, ticks } from "./util.js";
import { markHot, wire } from "./bars.js";

const M = { l: 8, r: 8, t: 8, b: 24 };

function makeBins(vals, opts, t, ti, a, b) {
  const nb = opts.bins || 28;
  const bins = Array.from({ length: nb }, (_, i) => ({
    i, x0: ti(a + ((b - a) * i) / nb), x1: ti(a + ((b - a) * (i + 1)) / nb), keys: [], count: 0,
    weight: 0,
  }));
  for (const d of vals) {
    const k = clamp(Math.floor(((t(d.v) - a) / (b - a)) * nb), 0, nb - 1);
    bins[k].keys.push(d.key);
    bins[k].count++;
    bins[k].weight += fin(d.w) ? d.w : 1;
  }
  return bins;
}

function binSvg(bn, o) {
  const v = o.opts.weighted ? bn.weight : bn.count;
  const h = (v / o.ymax) * (o.H - M.t - M.b);
  const nb = o.bins.length;
  const fill = o.opts.colorOf ? o.opts.colorOf((bn.x0 + bn.x1) / 2, bn.i / (nb - 1))
    : o.opts.color || "#c9a45c";
  const x = M.l + bn.i * o.bw;
  const wt = o.opts.weighted && o.opts.weightFmt ? ` (${o.opts.weightFmt(bn.weight)})` : "";
  const title = `${o.fmt(bn.x0)} – ${o.fmt(bn.x1)}: ${bn.count} ${o.opts.unitLabel || ""}${wt}`;
  return `<g data-key="${bn.i}" class="bin"><rect class="hit" x="${x.toFixed(2)}" y="${M.t}"
    width="${o.bw.toFixed(2)}" height="${o.H - M.t - M.b}"/><rect class="bar"
    x="${(x + 0.5).toFixed(2)}" y="${(o.H - M.b - h).toFixed(2)}"
    width="${Math.max(0.5, o.bw - 1).toFixed(2)}" height="${h.toFixed(2)}"
    fill="${esc(fill)}"/><title>${esc(title)}</title></g>`;
}

function axisSvg(o, tk, x, t) {
  const tick = (v) => {
    const px = x(t(v));
    return px == null ? "" : `<line x1="${px}" x2="${px}" y1="${o.H - M.b}" y2="${o.H - M.b + 4}"
      class="axis"/><text x="${px}" y="${o.H - 6}" text-anchor="middle"
      class="tick">${esc(o.fmt(v))}</text>`;
  };
  const marker = (mk) => {
    const px = x(t(mk.v));
    return px == null ? "" : `<line x1="${px}" x2="${px}" y1="${M.t}" y2="${o.H - M.b}"
      class="marker"/><text x="${clamp(px + 3, M.l, o.W - 60)}" y="${M.t + 9}"
      class="mk">${esc(mk.label)}</text>`;
  };
  return `<line x1="${M.l}" x2="${o.W - M.r}" y1="${o.H - M.b + 0.5}" y2="${o.H - M.b + 0.5}"
    class="axis"/>${tk.map(tick).join("")}${(o.opts.markers || []).map(marker).join("")}`;
}

export function histogram(host, opts) {
  const W = opts.width || Math.max(240, host.clientWidth || 400), H = opts.height || 120;
  const vals = (opts.values || []).filter((d) => fin(d.v) && (!opts.log || d.v > 0));
  const root = document.createElement("div");
  root.className = "csl-hist";
  host.appendChild(root);
  if (!vals.length) {
    root.innerHTML = `<p class="csl-empty">No data.</p>`;
    return { el: root, bins: [], binOf: () => null, setHot() {} };
  }
  const vs = vals.map((d) => d.v);
  let [d0, d1] = opts.domain || [Math.min(...vs), Math.max(...vs)];
  if (!(d1 > d0)) {
    d1 = d0 + 1;
  }
  const t = opts.log ? (v) => Math.log10(v) : (v) => v;
  const ti = opts.log ? (v) => 10 ** v : (v) => v;
  const a = t(d0), b = t(d1);
  const bins = makeBins(vals, opts, t, ti, a, b);
  const ymax = Math.max(1, ...bins.map((x) => (opts.weighted ? x.weight : x.count)));
  const o = { opts, bins, ymax, W, H, bw: (W - M.l - M.r) / bins.length, fmt: opts.fmt || String };
  const x = scale([a, b], [M.l, W - M.r]);
  const tk = opts.log ? logTicks(d0, d1) : ticks(d0, d1, 5);
  root.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img"
    aria-label="${esc(opts.label || "Histogram")}">${bins.map((bn) => binSvg(bn, o)).join("")}
    ${axisSvg(o, tk, x, t)}</svg>`;
  wire(root, (g) => bins[+g.dataset.key], opts);
  const nb = bins.length;
  return {
    el: root,
    bins,
    binOf: (v) => (fin(v) && (!opts.log || v > 0)
      ? bins[clamp(Math.floor(((t(v) - a) / (b - a)) * nb), 0, nb - 1)] : null),
    setHot: (i) => markHot(root, i),
  };
}

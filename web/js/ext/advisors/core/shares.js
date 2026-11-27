// Part-of-a-whole charts (HTML and SVG): a share bar, a donut and a grid of small multiples.
// Each calls opts.onHover(item | null) and opts.onClick(item) and returns {el, setHot, ...}.
import { esc, fin } from "./util.js";
import { markHot, wire } from "./bars.js";

const share = (v, tot, d = 0) => `${((v / tot) * 100).toFixed(d)}%`;

function swatch(p, tot, selected) {
  return `<button type="button" role="listitem" class="csl-sw${p.key === selected ? " sel" : ""}"
    data-key="${esc(p.key)}"><i style="background:${esc(p.color)}"></i>
    ${p.icon ? `<span class="ic" aria-hidden="true">${p.icon}</span>` : ""}
    <span class="lb">${esc(p.label)}</span>
    <span class="vl">${share(p.value, tot, p.value / tot < 0.01 ? 1 : 0)}</span></button>`;
}

/** parts: [{key, label, value, color, text, icon}] → one bar plus a legend. */
export function shareBar(host, opts) {
  const parts = (opts.parts || []).filter((p) => fin(p.value) && p.value > 0);
  const tot = parts.reduce((a, p) => a + p.value, 0) || 1;
  const aria = parts.map((p) => `${p.label} ${share(p.value, tot)}`).join(", ");
  const seg = (p) => `<i data-key="${esc(p.key)}" style="width:${share(p.value, tot, 3)};
    background:${esc(p.color)}" title="${esc(`${p.label}: ${p.text ?? ""}
    (${share(p.value, tot, 1)})`)}"></i>`;
  const root = document.createElement("div");
  root.className = "csl-share";
  root.innerHTML = `<div class="csl-share-bar" role="img" aria-label="${esc(aria)}">
    ${parts.map(seg).join("")}</div>${opts.legend === false ? ""
    : `<div class="csl-swatches" role="list">${parts.map((p) => swatch(p, tot, opts.selected))
      .join("")}</div>`}`;
  host.appendChild(root);
  const byKey = new Map(parts.map((p) => [String(p.key), p]));
  wire(root, (t) => byKey.get(t.dataset.key), opts);
  return {
    el: root,
    setHot: (key) => markHot(root, key),
    setSelected: (key) => markHot(root, key, "sel"),
  };
}

function arcPath(R, r0, a0, a1) {
  const large = a1 - a0 > Math.PI ? 1 : 0;
  const p = (rr, t) => `${(R + rr * Math.cos(t)).toFixed(2)},${(R + rr * Math.sin(t)).toFixed(2)}`;
  return `M${p(R - 1, a0)}A${R - 1},${R - 1} 0 ${large} 1 ${p(R - 1, a1)}L${p(r0, a1)}
    A${r0},${r0} 0 ${large} 0 ${p(r0, a0)}Z`;
}

/** parts: [{key, label, value, color}]; opts: {size, thickness, center: {big, small}, ...} */
export function donut(host, opts) {
  const parts = (opts.parts || []).filter((p) => fin(p.value) && p.value > 0);
  const size = opts.size || 132, th = opts.thickness || 22;
  const R = size / 2, r0 = R - th;
  const tot = parts.reduce((a, p) => a + p.value, 0) || 1;
  const attr = opts.interactive === false ? "data-part" : "data-key";
  let a = -Math.PI / 2;
  const segs = parts.map((p) => {
    const a0 = a, a1 = a + (p.value / tot) * Math.PI * 2 - (parts.length > 1 ? 0.012 : 0);
    a += (p.value / tot) * Math.PI * 2;
    const d = parts.length === 1 ? `M${R},1A${R - 1},${R - 1} 0 1 1 ${R - 0.01},1Z
      M${R},${th + 1}A${r0},${r0} 0 1 0 ${R + 0.01},${th + 1}Z` : arcPath(R, r0, a0, a1);
    return `<path ${attr}="${esc(p.key)}" d="${d}" fill="${esc(p.color)}" fill-rule="evenodd"
      ><title>${esc(`${p.label}: ${share(p.value, tot, 1)}`)}</title></path>`;
  }).join("");
  const c = opts.center;
  const centre = c ? `<text x="${R}" y="${R - 2}" text-anchor="middle" class="big">
    ${esc(c.big || "")}</text><text x="${R}" y="${R + 14}" text-anchor="middle" class="small">
    ${esc(c.small || "")}</text>` : "";
  const root = document.createElement("div");
  root.className = "csl-donut";
  root.innerHTML = `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"
    role="img" aria-label="${esc(opts.ariaLabel || "")}">${segs}${centre}</svg>`;
  host.appendChild(root);
  if (opts.interactive === false) {
    root.classList.add("passive");
    return { el: root, setHot() {} };
  }
  const byKey = new Map(parts.map((p) => [String(p.key), p]));
  wire(root, (t) => byKey.get(t.dataset.key), opts);
  return { el: root, setHot: (key) => markHot(root, key) };
}

/** items: [{key, label, sub}]; opts: {render(cellEl, item), onHover, onClick, min (px)} */
export function smallMultiples(host, opts) {
  const root = document.createElement("div");
  root.className = "csl-multiples";
  root.style.setProperty("--min", `${opts.min || 120}px`);
  root.setAttribute("role", "list");
  for (const it of opts.items || []) {
    const c = document.createElement("button");
    c.type = "button";
    c.className = "csl-mult";
    c.dataset.key = it.key;
    c.setAttribute("role", "listitem");
    c.innerHTML = `<span class="lb">${esc(it.label)}${it.sub
      ? ` <span class="sub">${esc(it.sub)}</span>` : ""}</span><span class="body"></span>`;
    opts.render?.(c.querySelector(".body"), it);
    root.appendChild(c);
  }
  host.appendChild(root);
  const byKey = new Map((opts.items || []).map((x) => [String(x.key), x]));
  wire(root, (t) => byKey.get(t.dataset.key), opts);
  return {
    el: root,
    setHot: (key) => markHot(root, key)?.scrollIntoView?.({ block: "nearest" }),
  };
}

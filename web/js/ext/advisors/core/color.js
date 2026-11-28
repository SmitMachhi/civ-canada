// Colour ramps and scales for the advisor charts.
import { clamp, fin, scale } from "./util.js";

export const RAMPS = {
  // dark blue → teal → yellow (perceptually ordered; reads on the dark panels)
  seq: ["#2c3e78", "#3d6aa0", "#3e98a8", "#5fbf8e", "#b5d65c", "#f6e05a"],
  gold: ["#4a3416", "#7a5a22", "#b4872f", "#e0b54c", "#f6dc8a", "#fff6d6"],
  // red ← grey → teal, for signed values (growth)
  div: ["#c2463d", "#e08a6a", "#cfc4ae", "#7dc2b0", "#2e9c8a"],
  heat: ["#3b1f4a", "#7a2c62", "#bb3f5a", "#e8774a", "#f6b94a", "#fbe8a6"],
};

const hex2rgb = (h) => {
  const n = parseInt(h.replace("#", "").replace(/^(.)(.)(.)$/, "$1$1$2$2$3$3"), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
};

export function rampColor(ramp, t) {
  if (!fin(t)) {
    return "#7d7466";
  }
  t = clamp(t, 0, 1) * (ramp.length - 1);
  const i = Math.min(ramp.length - 2, Math.floor(t)), f = t - i;
  const a = hex2rgb(ramp[i]), b = hex2rgb(ramp[i + 1]);
  return `rgb(${a.map((v, k) => Math.round(v + (b[k] - v) * f)).join(",")})`;
}

export function withAlpha(color, a) {
  if (color.startsWith("#")) {
    return `rgba(${hex2rgb(color).join(",")},${a})`;
  }
  const m = /rgba?\(([^)]+)\)/.exec(color);
  if (!m) {
    return color;
  }
  return `rgba(${m[1].split(",").slice(0, 3).join(",")},${a})`;
}

/** {type: "seq"|"div"|"cat", domain, ramp, log, mid, categories: Map} → fn(v) → css colour. */
export function colorScale(spec) {
  if (!spec) {
    return () => "#d9c79a";
  }
  if (spec.type === "cat") {
    const m = spec.categories instanceof Map ? spec.categories
      : new Map(Object.entries(spec.categories || {}));
    return (v) => m.get(v) || spec.other || "#8b8070";
  }
  const ramp = spec.ramp || (spec.type === "div" ? RAMPS.div : RAMPS.seq);
  if (spec.type === "div") {
    const m = Math.max(Math.abs(spec.domain[0]), Math.abs(spec.domain[1])) || 1;
    const mid = spec.mid ?? 0;
    return (v) => (fin(v) ? rampColor(ramp, 0.5 + (v - mid) / (2 * m)) : "#6d665a");
  }
  const s = scale(spec.domain, [0, 1], { log: !!spec.log, clampOut: true });
  return (v) => {
    const t = s(v);
    return t == null ? "#6d665a" : rampColor(ramp, t);
  };
}

/** A ramp position t (0..1) → css colour, for histogram bins. */
export const rampAt = (ramp) => (_, t) => rampColor(ramp, t);

// Shapes the citizen figures are made of (24x24 box, SVG path syntax): head, body, hair, a
// person, a badge, a mortarboard and a car.

export const f = (n) => +n.toFixed(2);

export const circle = (cx, cy, r) => `M${f(cx - r)} ${f(cy)}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0`
  + `a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0Z`;

export const rrect = (x, y, w, h, r) =>
  `M${f(x + r)} ${f(y)}H${f(x + w - r)}a${r} ${r} 0 0 1 ${r} ${r}V${f(y + h - r)}`
  + `a${r} ${r} 0 0 1 ${-r} ${r}H${f(x + r)}a${r} ${r} 0 0 1 ${-r} ${-r}V${f(y + r)}`
  + `a${r} ${r} 0 0 1 ${r} ${-r}Z`;

export const ellipse = (cx, cy, rx, ry) =>
  `M${f(cx - rx)} ${f(cy)}a${f(rx)} ${f(ry)} 0 1 0 ${f(2 * rx)} 0`
  + `a${f(rx)} ${f(ry)} 0 1 0 ${f(-2 * rx)} 0Z`;

export const HEAD = (cx = 12, cy = 6.9, r = 3.5) => ({
  d: circle(cx, cy, r), fill: "skin", ink: true,
});

export const BODY = "M4.8 23V18.4C4.8 14.1 7.9 11.4 12 11.4S19.2 14.1 19.2 18.4V23Z";

export const body = (fill = "cloth") => ({ d: BODY, fill, ink: true });

export const HAIR_SHORT = {
  d: "M8.5 6.6c0-2.6 1.6-4 3.5-4s3.5 1.4 3.5 4c-.8-1-2-1.6-3.5-1.6S9.3 5.6 8.5 6.6Z",
  fill: "hair",
};

export const HAIR_LONG = {
  d: "M8.3 7.2c-.2-3 1.4-4.7 3.7-4.7s3.9 1.7 3.7 4.7l.4 3.8-1.6-.4-.2-3.6c-.8-.9-2-1.4-2.3-1.6"
    + "-.6.8-2.1 1.4-3.3 1.6l-.2 3.6-1.6.4Z",
  fill: "hair",
};

export const HAIR_GREY = {
  d: "M8.4 7.4c-.3-3 1.6-4.8 3.6-4.8s3.9 1.8 3.6 4.8c-.5-.6-.8-1.6-1-2.2-1.4.6-3.8.6-5.2 0"
    + "-.2.6-.5 1.6-1 2.2Z",
  fill: "#e6e2da",
};

function hairOf(kind) {
  if (kind === "long") {
    return HAIR_LONG;
  }
  if (kind === "grey") {
    return HAIR_GREY;
  }
  return kind === "none" ? null : HAIR_SHORT;
}

export const person = (extra = {}) => {
  const hair = hairOf(extra.hair);
  return [...(extra.back || []), body(extra.cloth || "cloth"), ...(extra.torso || []), HEAD(),
      ...(hair ? [hair] : []), ...(extra.head || []), ...(extra.front || [])];
};

// Small round badge at the lower right with a symbol, for the nativity and education rows.
export const badge = (symbol, fill = "gold") => [
  { d: circle(18.6, 18.6, 4.1), fill, ink: true },
  ...symbol,
];

export function mortar(tassel, col = "#24365e") {
  // a flat board and a shallow band above the brow: the head (top at y 3.4) shows its face below y
  // ≈ 5
  return [
    { d: "M8.4 4.6v-1.2h7.2v1.2c-1 .6-2.2.9-3.6.9s-2.6-.3-3.6-.9Z", fill: col, ink: true },
    { d: "M12 0.6l6.6 1.9-6.6 1.9-6.6-1.9Z", fill: col, ink: true },
    { d: tassel ? "M12 2.5l5.4.9v3.6" : "M12 2.5l4.8.8v3", fill: "none", stroke: "accent", w: 0.9 },
    { d: circle(tassel ? 17.4 : 16.8, tassel ? 7.4 : 6.6, 0.7), fill: "accent" },
  ];
}

export function car(n) {
  const heads = n === 1 ? [circle(13.2, 9.8, 1.7)]
    : [circle(9.4, 9.8, 1.7), circle(14.4, 9.8, 1.7)];
  return [
    { d: "M1.6 19.2v-3.4c0-1.2.8-2 2-2.2l2.6-.4 2.4-4.4c.4-.8 1.2-1.2 2-1.2h5.2" +
        "c.8 0 1.6.4 2.1 1.1l3 4.4 1.5.4c.9.3 1.5 1.1 1.5 2v3.7Z", fill: "cloth", ink: true },
    { d: "M7.6 13.2l1.8-3.4c.2-.4.6-.6 1-.6h5.4c.4 0 .8.2 1 .5l2.2 3.5Z", fill: "accent" },
    { d: heads.join(""), fill: "skin" },
    { d: "M12.8 9.2v4", fill: "none", stroke: "cloth", w: 0.9 },
    { d: `${circle(6.4, 19.4, 2.4)}${circle(17.6, 19.4, 2.4)}`, fill: "#2a2a2e", ink: true },
    { d: `${circle(6.4, 19.4, 0.9)}${circle(17.6, 19.4, 0.9)}`, fill: "#b9bec6" },
  ];
}

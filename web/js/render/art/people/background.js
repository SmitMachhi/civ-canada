// Citizen figures of the education, origin and birthplace rows (a badge at the lower right).
import { circle, rrect, person, badge, mortar } from "./shapes.js";

const GLOBE = {
  d: "M14.5 18.6h8.2M18.6 14.5c-2.4 2.4-2.4 5.8 0 8.2M18.6 14.5c2.4 2.4 2.4 5.8 0 8.2",
  fill: "none", stroke: "#e8f2f6", w: 0.7,
};
const HOUSE = { d: "M18.6 15.8l2.6 2.4h-.8v2.8h-3.6v-2.8h-.8Z", fill: "#3a2a14" };
const SUITCASE = [
  { d: rrect(14.4, 16.4, 6.8, 5.6, 0.8), fill: "accent", ink: true },
  { d: "M16.6 16.4v-1a.8.8 0 0 1 .8-.8h.8a.8.8 0 0 1 .8.8v1M14.4 19h6.8", fill: "none",
    stroke: "#4a2c10", w: 0.8 },
];
const CARD = [
  { d: rrect(15.6, 16.9, 6, 3.6, 0.5), fill: "#f4efe2" },
  { d: "M16.6 18h2M16.6 19.4h4", fill: "none", stroke: "#3a2a14", w: 0.6 },
];
const CLOCK = [
  { d: circle(18.6, 18.6, 2.6), fill: "#f4efe2" },
  { d: "M18.6 17v1.6l1.2.8", fill: "none", stroke: "#3a2a14", w: 0.7 },
];
const WRENCH = [
  { d: "M14.6 21.6l4.4-4.4", fill: "none", stroke: "#5a5f66", w: 1.4 },
  { d: circle(19.6, 16.6, 1.5), fill: "none", stroke: "#5a5f66", w: 1 },
];

export const BACKGROUND_KINDS = {
  // education (98-10-0384), adults 25+
  less_than_hs: {
    label: "No certificate, diploma or degree", row: "education", cloth: "#8a7a64",
    accent: "#c9b99a", shapes: () => person(),
  },
  high_school: {
    label: "High school", row: "education", cloth: "#4a7a9a", accent: "#f4efe2",
    shapes: () => person({
      front: [
        { d: "M14.2 19.8l5.6-3.2 1 1.6-5.6 3.2Z", fill: "accent", ink: true },
        { d: "M16.6 19.4l.6 1", fill: "none", stroke: "#c0392b", w: 1.2 },
      ],
    }),
  },
  trades: {
    label: "Apprenticeship or trades", row: "education", cloth: "#9a6a2a", accent: "#e0b020",
    shapes: () => person({ head: [{ d: "M8.2 5.6c.4-2.6 1.8-3.8 3.8-3.8s3.4 1.2 3.8 3.8Z",
      fill: "accent", ink: true }], front: WRENCH }),
  },
  college: {
    label: "College, CEGEP or university below bachelor", row: "education", cloth: "#5a6a9a",
    accent: "#c0392b",
    shapes: () => person({
      front: [
        { d: rrect(13.8, 18.4, 6.6, 1.8, 0.3), fill: "accent", ink: true },
        { d: rrect(14.2, 16.6, 6, 1.8, 0.3), fill: "#3a78a8", ink: true },
        { d: rrect(13.6, 20.2, 7, 1.8, 0.3), fill: "#e0a33a", ink: true },
      ],
    }),
  },
  bachelors: {
    // a coloured gown (not black) with a light collar, and a small cap set high, so the face stays
    // clear at 20 px
    label: "Bachelor's degree", row: "education", cloth: "#2f4f8f", accent: "#f2d27a",
    shapes: () => person({
      torso: [{ d: "M10.2 10.9l1.8 2.3 1.8-2.3-.6-.3-1.2 1.4-1.2-1.4Z", fill: "#f2ead6",
          ink: true }],
      head: mortar(false, "#24365e"),
    }),
  },
  graduate: {
    label: "Above bachelor", row: "education", cloth: "#7a2a3a", accent: "#f2d27a",
    shapes: () => person({
      torso: [
        { d: "M8.2 12.6c1 3 2.2 4.6 3.8 4.6s2.8-1.6 3.8-4.6l1.4 1.2c-1 4.2-2.8 6.2-5.2 6.2" +
            "s-4.2-2-5.2-6.2Z", fill: "#e0b04a", ink: true },
        { d: "M10.2 10.9l1.8 2.3 1.8-2.3-.6-.3-1.2 1.4-1.2-1.4Z", fill: "#f2ead6", ink: true },
      ],
      head: mortar(true, "#3a1a26"),
    }),
  },

  // origin (Census Profile immigrant status)
  non_immigrant: {
    label: "Non-immigrant", row: "origin", cloth: "#5a7a3a", accent: "#f2d27a",
    shapes: () => [...person(), ...badge(CARD, "#3a6a8a")],
  },
  immigrant: {
    label: "Immigrant", row: "origin", cloth: "#8a4a6a", accent: "#4f8fcf",
    shapes: () => [...person(), ...badge([GLOBE], "accent")],
  },
  non_permanent: {
    label: "Non-permanent resident", row: "origin", cloth: "#6a5a8a", accent: "#c9a45c",
    shapes: () => [...person(), ...badge(CLOCK, "accent")],
  },

  // birthplace (98-10-0302, the 41 CMAs)
  born_in_province: {
    label: "Born in this province or territory", row: "birthplace", cloth: "#5a7a3a",
    accent: "#f2d27a", shapes: () => [...person(), ...badge([HOUSE])],
  },
  other_province: {
    label: "Born in another province or territory", row: "birthplace", cloth: "#3a6a8a",
    accent: "#a8743a", shapes: () => person({ front: SUITCASE }),
  },
  outside_canada: {
    label: "Born outside Canada", row: "birthplace", cloth: "#8a4a6a", accent: "#4f8fcf",
    shapes: () => [...person(), ...badge([GLOBE], "accent")],
  },
};

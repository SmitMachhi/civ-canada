// Citizen figures of the education and nativity rows (a badge at the lower right).
import { rrect, person, badge, mortar } from "./shapes.js";

export const BACKGROUND_KINDS = {
  // education (C15003), adults 25+
  less_than_hs: {
    label: "No high-school diploma", row: "education", cloth: "#8a7a64", accent: "#c9b99a",
    shapes: () => person(),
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
  some_college: {
    label: "Some college", row: "education", cloth: "#5a6a9a", accent: "#c0392b",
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
    label: "Graduate degree", row: "education", cloth: "#7a2a3a", accent: "#f2d27a",
    shapes: () => person({
      torso: [
        { d: "M8.2 12.6c1 3 2.2 4.6 3.8 4.6s2.8-1.6 3.8-4.6l1.4 1.2c-1 4.2-2.8 6.2-5.2 6.2" +
            "s-4.2-2-5.2-6.2Z", fill: "#e0b04a", ink: true },
        { d: "M10.2 10.9l1.8 2.3 1.8-2.3-.6-.3-1.2 1.4-1.2-1.4Z", fill: "#f2ead6", ink: true },
      ],
      head: mortar(true, "#3a1a26"),
    }),
  },

  // nativity (B05002)
  born_in_state: {
    label: "Born in this state", row: "nativity", cloth: "#5a7a3a", accent: "#f2d27a",
    shapes: () => [...person(), ...badge([{ d: "M18.6 15.8l2.6 2.4h-.8v2.8h-3.6v-2.8h-.8Z",
        fill: "#3a2a14" }])],
  },
  other_state: {
    label: "Born in another state", row: "nativity", cloth: "#3a6a8a", accent: "#a8743a",
    shapes: () => person({
      front: [
        { d: rrect(14.4, 16.4, 6.8, 5.6, 0.8), fill: "accent", ink: true },
        { d: "M16.6 16.4v-1a.8.8 0 0 1 .8-.8h.8a.8.8 0 0 1 .8.8v1M14.4 19h6.8", fill: "none",
            stroke: "#4a2c10", w: 0.8 },
      ],
    }),
  },
  native_abroad: {
    label: "US citizen born abroad", row: "nativity", cloth: "#6a5a8a", accent: "#e8eef6",
    shapes: () => [...person(), ...badge([{ d: "M15.6 18.8l6-1.6-.2.8-2.6 1 .2 2-.8.2-.6-1.8-2 .4Z",
        fill: "#2a4a6a" }], "accent")],
  },
  foreign_born: {
    label: "Born in another country", row: "nativity", cloth: "#8a4a6a", accent: "#4f8fcf",
    shapes: () => [...person(), ...badge([
      { d: "M14.5 18.6h8.2M18.6 14.5c-2.4 2.4-2.4 5.8 0 8.2M18.6 14.5c2.4 2.4 2.4 5.8 0 8.2",
          fill: "none", stroke: "#e8f2f6", w: 0.7 },
    ], "accent")],
  },
};

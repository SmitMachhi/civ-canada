// Citizen figures of the age and commute rows.
import { circle, rrect, HEAD, HAIR_SHORT, person, car } from "./shapes.js";

export const LIFE_KINDS = {
  // age (B01001)
  child: {
    label: "Child (under 18)", row: "age", cloth: "#e0a33a", accent: "#f4efe2",
    shapes: () => [
      { d: "M7.4 23v-3.6c0-2.8 2-4.8 4.6-4.8s4.6 2 4.6 4.8V23Z", fill: "cloth", ink: true },
      HEAD(12, 11, 3.4),
      { d: "M8.8 10.4c0-2.4 1.4-3.4 3.2-3.4s3.2 1 3.2 3.4c-.8-.8-1.8-1.2-3.2-1.2s-2.4.4-3.2 1.2Z",
          fill: "hair" },
    ],
  },
  young: {
    label: "Young adult (18–34)", row: "age", cloth: "#4f8fcf", accent: "#2a4a6a",
    shapes: () => person({
      hair: "long",
      back: [{ d: rrect(14.4, 13.2, 5.6, 7.4, 1.4), fill: "accent", ink: true }],
      torso: [{ d: "M9.6 12.2c.6 2.4 1.4 3.4 2.4 3.4s1.8-1 2.4-3.4", fill: "none",
          stroke: "#2a4a6a", w: 0.9 }],
    }),
  },
  midlife: {
    label: "Midlife (35–64)", row: "age", cloth: "#7a6a52", accent: "#f4f1ea",
    shapes: () => person({ torso: [{ d: "M10 11.8L12 15.4l2-3.6Z", fill: "accent" },
        { d: "M12 15.4V23", fill: "none", stroke: "#5a4c3a", w: 0.8 }] }),
  },
  elder: {
    label: "Elder (65+)", row: "age", cloth: "#8a8f9a", accent: "#7a4a24",
    shapes: () => person({
      hair: "grey",
      front: [{ d: "M18.4 23v-8.2c0-1.2 1.6-1.2 1.6 0", fill: "none", stroke: "accent", w: 1.4 }],
    }),
  },

  // commute (C08301)
  drove_alone: {
    label: "Drove alone", row: "commute", cloth: "#c8483a", accent: "#bfe0f2",
    shapes: () => car(1),
  },
  carpool: {
    label: "Carpooled", row: "commute", cloth: "#3a78a8", accent: "#bfe0f2",
    shapes: () => car(2),
  },
  transit: {
    label: "Public transit", row: "commute", cloth: "#2f8f6a", accent: "#bfe0f2",
    shapes: () => [
      { d: rrect(1.6, 6.4, 20.8, 13.4, 2.2), fill: "cloth", ink: true },
      {
        d: `${rrect(3.2, 8.4, 4.2, 4.4, 0.6)}${rrect(8.4, 8.4, 4.2, 4.4, 0.6)}`
          + `${rrect(13.6, 8.4, 4.2, 4.4, 0.6)}`,
        fill: "accent",
      },
      { d: rrect(18.8, 8.4, 2.4, 9.6, 0.4), fill: "#e8f2f6", ink: true },
      { d: `${circle(5.3, 11.6, 1.2)}${circle(10.5, 11.2, 1.2)}${circle(15.7, 11.6, 1.2)}`,
          fill: "skin" },
      { d: "M1.6 15.2h17.2", fill: "none", stroke: "#f2d27a", w: 1 },
      { d: `${circle(6.2, 20.2, 2.2)}${circle(17.2, 20.2, 2.2)}`, fill: "#2a2a2e", ink: true },
    ],
  },
  walk: {
    label: "Walked", row: "commute", cloth: "#7a8a3a", accent: "#4a3a2a",
    shapes: () => [
      { d: "M10.6 17.6l-3.4 5.2M13.2 17.6l3.6 5", fill: "none", stroke: "accent", w: 2.2 },
      { d: "M8.4 18.4c-.2-4.6 1.2-7.4 3.8-7.4s4 2.8 3.6 7.4Z", fill: "cloth", ink: true },
      { d: "M9.2 13.4l-3 3.6M15 13.4l2.8 3.2", fill: "none", stroke: "cloth", w: 1.8 },
      HEAD(12.2, 6.9, 3.4),
      { ...HAIR_SHORT },
    ],
  },
  other: {
    label: "Bike, motorcycle, taxi or other", row: "commute", cloth: "#d0703a", accent: "#2a2a2e",
    shapes: () => [
      { d: `${circle(5.6, 18.4, 3.6)}${circle(18.4, 18.4, 3.6)}`, fill: "none", stroke: "accent",
          w: 1.4 },
      { d: "M5.6 18.4l4.4-6.2h6l2.4 6.2M10 12.2l3.4 6.2 2.6-6.2M9 10.8h2.6M16 12.2l-.8-2",
          fill: "none", stroke: "#6a6a72", w: 1.1 },
      { d: "M10.2 10.6c.4-3 1.6-4.2 3.2-4.2l1.6.4.6 5.4Z", fill: "cloth", ink: true },
      { d: "M13 11.4l1.6 4", fill: "none", stroke: "#3a3a42", w: 1.4 },
      HEAD(14.2, 3.9, 2.6),
    ],
  },
  home: {
    label: "Worked from home", row: "commute", cloth: "#8a5a3a", accent: "#bfe0f2",
    shapes: () => [
      { d: "M2 12.4L12 3.4l10 9V23H2Z", fill: "#e8dcc4", ink: true },
      { d: "M1.2 12.8L12 3l10.8 9.8-1.2 1.2L12 5.4 2.4 14Z", fill: "cloth", ink: true },
      { d: rrect(6, 13, 12, 8.4, 0.6), fill: "accent", ink: true },
      { d: circle(12, 15.8, 1.7), fill: "skin" },
      { d: "M9.2 21.4c.2-2 1.2-3.2 2.8-3.2s2.6 1.2 2.8 3.2Z", fill: "#3a78a8" },
      { d: rrect(10, 19.6, 4, 1.8, 0.3), fill: "#5a5a62" },
    ],
  },
};

// Citizen figures of the workforce row: the occupation groups.
import { circle, rrect, ellipse, person } from "./shapes.js";

export const WORK_KINDS = {
  // workforce (C24010)
  executive: {
    label: "Executive", row: "workforce", cloth: "#2c3e66", accent: "#c0392b",
    shapes: () => person({
      torso: [
        { d: "M9.7 11.8L12 16.4l2.3-4.6Z", fill: "#f4f1ea" },
        { d: "M11.4 12.6h1.2l.6 3.6-1.2 1.6-1.2-1.6Z", fill: "accent" },
      ],
      front: [
        { d: rrect(14.6, 17.6, 6.4, 4.6, 0.7), fill: "#7a4a24", ink: true },
        { d: "M16.4 17.6v-1a1 1 0 0 1 1-1h1.2a1 1 0 0 1 1 1v1", fill: "none", stroke: "#3a2412",
            w: 0.9 },
      ],
    }),
  },
  engineer: {
    label: "Engineer & scientist", row: "workforce", cloth: "#2f7f86", accent: "#f2d27a",
    shapes: () => person({
      torso: [{ d: "M12 14.2l.9 1.1 1.4-.2-.4 1.4 1 1-1.4.4-.2 1.4-1.3-.7-1.3.7-.2-1.4-1.4-.4 1-1" +
          "-.4-1.4 1.4.2Z", fill: "accent" }],
      head: [{ d: `${circle(10.3, 7.2, 1.25)}${circle(13.7, 7.2, 1.25)}M11.55 7.2h.9`, fill: "none",
          stroke: "#1c1a18", w: 0.8 }],
    }),
  },
  scholar: {
    label: "Teacher, lawyer & artist", row: "workforce", cloth: "#6a4c9c", accent: "#f4efe2",
    shapes: () => person({
      hair: "long",
      front: [
        { d: "M6.6 16.6l5.4 1.2 5.4-1.2v5.4l-5.4 1.2-5.4-1.2Z", fill: "accent", ink: true },
        { d: "M12 17.8v5.2", fill: "none", stroke: "#8a7a5a", w: 0.8 },
      ],
    }),
  },
  healer: {
    label: "Health worker", row: "workforce", cloth: "#eef0f2", accent: "#c8323a",
    shapes: () => person({
      torso: [
        { d: "M12 11.6l-2.4 5.8M12 11.6l2.4 5.8", fill: "none", stroke: "#b9bec6", w: 0.9 },
        { d: "M8.8 12.6c0 3.4 1.2 5 3.2 5s3.2-1.6 3.2-5", fill: "none", stroke: "#5a6270", w: 0.8 },
        { d: "M15.6 16h1.2v1.2H18v1.2h-1.2v1.2h-1.2v-1.2h-1.2V17.2h1.2Z", fill: "accent" },
      ],
    }),
  },
  service: {
    label: "Service & protective", row: "workforce", cloth: "#9a3a3a", accent: "#f6f4ee",
    shapes: () => person({
      torso: [
        { d: "M9.4 15.2h5.2l.8 7.8H8.6Z", fill: "accent", ink: true },
        { d: "M9.4 15.4l-2.4-1.6M14.6 15.4l2.4-1.6", fill: "none", stroke: "accent", w: 0.8 },
      ],
      head: [{ d: "M8.4 5.6a2.1 2.1 0 0 1 1.4-3.6 2.4 2.4 0 0 1 4.4 0 2.1 2.1 0 0 1 1.4 3.6v1.2" +
          "H8.4Z", fill: "accent", ink: true }],
    }),
  },
  clerk: {
    label: "Sales & office", row: "workforce", cloth: "#3f7a4a", accent: "#7ec85a",
    shapes: () => person({
      torso: [{ d: "M10.2 11.8L12 15l1.8-3.2Z", fill: "#f4f1ea" }],
      head: [{ d: "M7.6 5.6h8.8l1.4 1.6H6.2Z", fill: "accent", ink: true }],
      front: [
        { d: rrect(13.6, 15.2, 5.2, 6.8, 0.6), fill: "#d8c08a", ink: true },
        { d: "M15 17.4h2.4M15 18.8h2.4M15 20.2h1.6", fill: "none", stroke: "#6a5a3a", w: 0.7 },
        { d: rrect(15.2, 14.6, 2, 1.2, 0.3), fill: "#8a8f96" },
      ],
    }),
  },
  farmer: {
    label: "Farmer", row: "workforce", cloth: "#b5483a", accent: "#e0c36a",
    shapes: () => person({
      torso: [{ d: "M8.4 15.6h7.2V23H8.4Z M9.4 12.4v3.2M14.6 12.4v3.2", fill: "#3d6aa8",
          stroke: "#3d6aa8", w: 1.2 }],
      head: [
        { d: "M3.8 6.4q8.2-2.6 16.4 0l-.2 1.1H4Z", fill: "accent", ink: true },
        { d: "M8.6 6c.4-3.2 1.6-4 3.4-4s3 .8 3.4 4Z", fill: "accent", ink: true },
      ],
      front: [
        { d: "M18.8 23V12.6", fill: "none", stroke: "#b8902e", w: 0.9 },
        {
          d: `${ellipse(18.8, 12.2, 0.7, 1.4)}${ellipse(18.1, 14, 0.6, 1.1)}`
            + `${ellipse(19.5, 14, 0.6, 1.1)}`,
          fill: "accent", ink: true,
        },
      ],
    }),
  },
  builder: {
    label: "Construction", row: "workforce", cloth: "#e8792b", accent: "#f2c230",
    shapes: () => person({
      torso: [
        { d: "M5.6 18.6h12.8", fill: "none", stroke: "#f6f0d0", w: 1.1 },
        { d: "M9.4 12v11M14.6 12v11", fill: "none", stroke: "#f6f0d0", w: 1.1 },
      ],
      head: [
        { d: "M8 6.2a4 4 0 0 1 8 0Z", fill: "accent", ink: true },
        { d: "M6.8 6.2h10.4v1.2H6.8Z", fill: "accent", ink: true },
      ],
    }),
  },
  maker: {
    label: "Production & transport", row: "workforce", cloth: "#44658f", accent: "#9aa3ad",
    shapes: () => person({
      head: [{ d: "M8.2 5.8c.4-2.4 2-3.4 3.8-3.4s3.4 1 3.8 3.4l1.8.6v.8H8.2Z", fill: "#5a5a5e",
          ink: true }],
      front: [
        { d: "M16.2 21.6l3.2-6.2", fill: "none", stroke: "accent", w: 1.6 },
        { d: "M18.6 13.4a2 2 0 1 0 2.4 3l-1-.2-.4-1.2.8-.8Z", fill: "accent", ink: true },
      ],
    }),
  },
};

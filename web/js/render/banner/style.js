// Banner look: the two plate layouts, sizes, growth thresholds and frame metals.
export const SERIF = '"Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif';
export const SANS = "-apple-system, system-ui, sans-serif";

// Two layouts: the full plate, and a compact one for the national view where plates crowd each
// other.
export const LAYOUTS = {
  full: {
    name: "full", h: 22, bigPx: 12.5, big: `600 12.5px ${SERIF}`, small: `600 9.6px ${SERIF}`,
    pop: `700 10.5px ${SANS}`, capMin: 32, spec: 18, star: 10, chev: 7, yieldH: 17, yieldIcon: 12,
    yieldFont: `600 10px ${SANS}`, yieldGap: 13,
  },
  compact: {
    name: "compact", h: 18, bigPx: 11, big: `600 11px ${SERIF}`, small: `600 8.4px ${SERIF}`,
    pop: `700 9.5px ${SANS}`, capMin: 27, spec: 14, star: 8.5, chev: 6, yieldH: 15, yieldIcon: 11,
    yieldFont: `600 9px ${SANS}`, yieldGap: 11,
  },
};
export const POINTER = 4; // height of the little pointer under the banner
// the city-type tab above the plate (its foot tucks under the plate's top rim)
export const TAB_H = 11;
export const TAB_FONT = `700 7.6px ${SANS}`;
export const PAD = 6; // sprite margin for the shadow and the selection glow
export const GROWTH_FLAT = 0.005; // |growth| (fraction) under this reads as flat
export const GROWTH_FAST = 0.05; // ...and at or over this as fast (a double chevron)

// Frame metals: [top, middle, bottom]
export const BRONZE = ["#ecd08a", "#a8833f", "#4f3a1b"];
export const GOLD = ["#fff4c4", "#e6bd55", "#8d6418"];
export const INK = "rgba(6,8,12,0.75)";

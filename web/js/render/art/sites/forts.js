// Military installations as forts: component kinds and palettes, and the fort stamp.
import { paintAirBase, paintNavalFort } from "./bases.js";
import { TAU, groundShadow, ink, stamp } from "./paint.js";
import { paintPalisade, paintStarFort } from "./starFort.js";

/** Component palettes: walls, roof / accent, flag. */
export const FORT_KINDS = {
  army: { name: "Army", wall: "#a8966a", accent: "#5f6b3a", flag: "#e0b44a",
      pad: "rgba(96,108,58,.72)" },
  navy: { name: "Navy", wall: "#98a4b2", accent: "#22406a", flag: "#e8e2d0",
      pad: "rgba(34,64,106,.62)" },
  air: { name: "Air Force & Space Force", wall: "#b2bac4", accent: "#3a6aa8", flag: "#9cc4ec",
      pad: "rgba(58,106,168,.55)" },
  marines: { name: "Marine Corps", wall: "#b0946e", accent: "#8a2a2a", flag: "#e2b84a",
      pad: "rgba(138,42,42,.6)" },
  guard: { name: "Army National Guard", wall: "#a8a28c", accent: "#6a6a52", flag: "#cfc3a0",
      pad: "rgba(110,110,84,.55)" },
  air_guard: { name: "Air National Guard", wall: "#aeb0b2", accent: "#5a6a7a", flag: "#b9c8d8",
      pad: "rgba(90,106,122,.55)" },
  reserve: { name: "Reserve", wall: "#a49e92", accent: "#6a6258", flag: "#d8cfba",
      pad: "rgba(106,98,88,.5)" },
  defence: { name: "National Defence", wall: "#a8966a", accent: "#7a2a2a", flag: "#e8e2d0",
      pad: "rgba(122,42,42,.55)" },
  other: { name: "Defense agency", wall: "#a2a2a2", accent: "#4a4a5a", flag: "#d0d0d0",
      pad: "rgba(74,74,90,.5)" },
};

/** military.json component id → a fort kind above. */
export function fortKind(component) {
  switch (component) {
    case "army": return "army";
    case "navy": return "navy";
    case "air_force": return "air";
    case "marines": return "marines";
    case "army_guard": return "guard";
    case "air_guard": return "air_guard";
    case "army_reserve":
    case "navy_reserve":
    case "air_force_reserve":
    case "marine_reserve":
      return "reserve";
    default: return "other";
  }
}

/**
 * A fort glyph by component: Army = a star fort with bastions; Navy = a sea wall and quay with an
 * anchor; Air = a hangar and airstrip with a winged roundel; Marines = a palisade with a chevron
 * banner; Guard / Reserve = a smaller muted blockhouse. tier "major" adds a keep and a flag, "site"
 * is a small outpost. joint = a gold ring at the base.
 */
export function drawFort(ctx, kind, x, y, size, { tier = "base", joint = false, muted = false,
    coastal = true, airfield = false } = {}) {
  // a Navy or Marine Corps air station is an airfield with the service's roundel, not a quay or a
  // palisade
  const air = airfield && (kind === "navy" || kind === "marines") ? 1 : 0;
  const sea = kind === "navy" && coastal && !air ? 1 : 0;
  const key = `site:fort:${kind}:${tier}:${joint ? 1 : 0}:${muted ? 1 : 0}:${sea}:${air}`;
  stamp(ctx, key, x, y, size, { x0: -1.25, y0: -1.35, x1: 1.25, y1: 1.15 },
      (g, upx) => paintFort(g, upx, kind, tier, joint, muted, !!sea, !!air));
}

/**
 * True when a military.json installation name is an air station or airfield (NAS, MCAS, outlying
 * field …).
 */
export function isAirfieldName(name) {
  // e.g. Oceana's Dam Neck Annex is a training site, not a field
  if (/\bAnnex\b/i.test(name || "")) return false;
  const s = name || "";
  return /\bAir Station\b|\bNAS\b|\bMCAS\b|\bAir Facility\b|\bALF\b|\bN?OLF\b/i.test(s)
    || /Outlying (Landing )?Field|Air Field\b|Airfield\b/i.test(s);
}

function paintFort(g, upx, kind, tier, joint, muted, sea, air = false) {
  const pal = FORT_KINDS[kind] || FORT_KINDS.other;
  const small = tier === "site";
  const k = small ? 0.72 : 1;
  if (muted) g.globalAlpha = 0.85;
  groundShadow(g, 0.62, 1.0 * k, 0.26 * k);
  // a component-tinted ground pad, so the fort reads on any terrain (like a district plate)
  g.beginPath();
  g.ellipse(0, 0.42, 1.04 * k, 0.4 * k, 0, 0, TAU);
  g.fillStyle = pal.pad;
  g.fill();
  ink(g, upx, 0.9, "rgba(30,20,10,.55)");
  if (joint) {
    g.beginPath();
    g.ellipse(0, 0.45, 1.08 * k, 0.42 * k, 0, 0, TAU);
    g.lineWidth = Math.max(1.6 / upx, 0.1);
    g.strokeStyle = "#e6c46a";
    g.stroke();
    ink(g, upx, 0.7, "rgba(80,56,10,.8)");
  }
  g.save();
  g.scale(k, k);
  if (air) paintAirBase(g, upx / k, pal, tier, "anchor");
  else if (kind === "army" || kind === "defence" || kind === "other") {
    paintStarFort(g, upx / k, pal, tier);
  }
  else if (kind === "navy") paintNavalFort(g, upx / k, pal, tier, sea);
  else if (kind === "air" || kind === "air_guard") paintAirBase(g, upx / k, pal, tier);
  else if (kind === "marines") paintPalisade(g, upx / k, pal, tier, true);
  else paintPalisade(g, upx / k, pal, tier, false);
  g.restore();
  g.globalAlpha = 1;
}

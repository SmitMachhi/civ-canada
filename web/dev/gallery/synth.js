// Synthetic worlds shaped like world.json, for prepareWorld().
import { resolveTables } from "../../js/terrain.js";
import { R } from "./ui.js";

// The world.json `pct` groups (docs/DATA_CONTRACTS.md, Canadian world model, 8. Land cover).
const PCT_KEYS = ["forest", "crop", "tundra", "grass", "shrub", "wetland", "developed"];

/** The `pct` key of each cover id. */
export const PCT_KEY = {
  1: "forest", 2: "forest", 3: "forest", 4: "shrub", 5: "grass", 7: "crop", 8: "wetland",
  9: "developed", 12: "tundra",
};

const PROVINCES = [
  { pruid: "90", abbr: "Alp.", name: "Alpha" }, { pruid: "91", abbr: "Bet.", name: "Beta" },
];

/** A world.json-shaped object. cell(c, r) → {owner, water, relief, cover, elev, pct: {..}}. */
export function synthWorld(cols, rows, cell, { rivers = [], provinces = 2 } = {}) {
  const n = cols * rows;
  const W = Math.sqrt(3) * R, H = 1.5 * R;
  const world = {
    version: 2, grid: { radius: R, cols, rows }, width: cols * W + W / 2,
    height: (rows - 1) * H + 2 * R, margin: 0,
    owner: new Array(n), division: new Array(n).fill(-1), elev: new Array(n),
    water: new Array(n), relief: new Array(n), cover: new Array(n),
    pct: Object.fromEntries(PCT_KEYS.map((k) => [k, new Array(n).fill(0)])),
    tables: resolveTables(null), provinces: PROVINCES.slice(0, provinces), divisions: [], rivers,
  };
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      const d = cell(c, r);
      world.owner[i] = d.owner ?? 0;
      world.water[i] = d.water ?? 0;
      world.relief[i] = d.water ? 0 : d.relief ?? 0;
      world.cover[i] = d.water ? 0 : d.cover ?? 0;
      world.elev[i] = d.elev ?? 200;
      for (const [k, v] of Object.entries(d.pct || {})) {
        world.pct[k][i] = v;
      }
    }
  }
  return world;
}

// Commerce: how freight figures read. A figure that includes a suppressed cell is null in
// trade.json: it says "withheld" (or "$X + withheld", X the published part), never $0.
import { fin } from "../core/util.js";
import { money } from "../core/fmt.js";

const MCAD = 1e6;
export const MODE_COLOR = { truck: "#ee8a1e", rail: "#d2402f", air: "#18a99a" };
// trade.json rounds to $0.1M, so a 0.0 is anything under $50K (never shown as a flat $0)
export function cad(mcad) {
  if (!fin(mcad)) {
    return "withheld";
  }
  if (mcad === 0) {
    return "under $50K";
  }
  return money(mcad * MCAD);
}
/** A flow's (or total's) value: whole, or its published part plus "withheld". */
export const value = (r) => (fin(r.value_mcad) ? cad(r.value_mcad)
  : `${cad(r.published_mcad)} + withheld`);
export const routeKey = (r) => `${r.a}-${r.b}`;

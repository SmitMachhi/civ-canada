// A city's most specialised industry: the badge medallion at the right end of its banner.
import { hasIcon } from "../../icons.js";

// Industry → icon (+ medallion colour) for the "most specialised industry" badge. An
// `i-<industry>` icon from icons.js wins when one exists; industries without a fitting glyph are
// skipped.
const INDUSTRY_ICON = {
  agriculture: ["y-food", "#4f7a2a"], mining: ["r-coal_mine", "#6a5038"],
  construction: ["y-production", "#8a5426"], manufacturing: ["y-production", "#8a5426"],
  wholesale: ["y-gold", "#7a6420"], retail: ["y-gold", "#7a6420"],
  utilities: ["r-hydro", "#2a5f86"], information: ["y-science", "#25557e"],
  finance: ["y-gold", "#7a6420"], real_estate: ["l-home", "#6b4a2f"],
  professional: ["y-science", "#25557e"], education: ["l-degrees", "#2a3f7a"],
  health: ["l-uninsured", "#7a2f2f"], arts: ["y-culture", "#5b3a7e"],
  accommodation: ["y-culture", "#5b3a7e"],
};
const nationShares = new WeakMap(); // nation object -> {industry: share}
function sharesOf(jobs) {
  if (!jobs) return null;
  let tot = 0;
  for (const v of Object.values(jobs)) if (Number.isFinite(v)) tot += v;
  if (!(tot > 0)) return null;
  const out = {};
  for (const [k, v] of Object.entries(jobs)) if (Number.isFinite(v)) out[k] = v / tot;
  return out;
}

/**
 * The city's most over-represented industry by location quotient vs the nation, by the rule in
 * nation.json `specialty` (min_share, min_lq): {key, lq, icon, bg} or null.
 */
export function specialty(city, nation) {
  const nj = nation?.nation?.jobs ?? nation?.jobs;
  const rule = nation?.specialty;
  if (!nj || !rule || !city.jobs) return null;
  let ns = nationShares.get(nj);
  if (ns === undefined) {
    ns = sharesOf(nj);
    nationShares.set(nj, ns);
  }
  const cs = sharesOf(city.jobs);
  if (!ns || !cs) return null;
  let best = null;
  for (const [k, share] of Object.entries(cs)) {
    if (share < rule.min_share || !(ns[k] > 0)) continue;
    const icon = hasIcon(`i-${k}`)
      ? [`i-${k}`, INDUSTRY_ICON[k]?.[1] || "#3a4a5e"] : INDUSTRY_ICON[k];
    if (!icon || !hasIcon(icon[0])) continue;
    const lq = share / ns[k];
    if (!best || lq > best.lq) best = { key: k, lq, icon: icon[0], bg: icon[1] };
  }
  return best && best.lq >= rule.min_lq ? best : null;
}

// A city's most specialised industry: the badge medallion at the right end of its banner.
import { hasIcon } from "../../icons.js";

// Medallion colour of the "most specialised industry" badge; its icon is the industry's
// `i-<industry>` icon (icons.js); an industry without one is skipped.
const INDUSTRY_BG = {
  agriculture: "#4f7a2a", mining: "#6a5038", construction: "#8a5426", manufacturing: "#8a5426",
  wholesale: "#7a6420", retail: "#7a6420", utilities: "#2a5f86", information: "#25557e",
  finance: "#7a6420", real_estate: "#6b4a2f", professional: "#25557e", education: "#2a3f7a",
  health: "#7a2f2f", arts: "#5b3a7e", accommodation: "#5b3a7e",
};
const nationShares = new WeakMap(); // nation object -> {industry: share}
function sharesOf(jobs) {
  if (!jobs) {
    return null;
  }
  let tot = 0;
  for (const v of Object.values(jobs)) {
    if (Number.isFinite(v)) {
      tot += v;
    }
  }
  if (!(tot > 0)) {
    return null;
  }
  const out = {};
  for (const [k, v] of Object.entries(jobs)) {
    if (Number.isFinite(v)) {
      out[k] = v / tot;
    }
  }
  return out;
}

/**
 * The city's most over-represented industry by location quotient vs the nation, by the rule in
 * nation.json `specialty` (min_share, min_lq): {key, lq, icon, bg} or null.
 */
export function specialty(city, nation) {
  const nj = nation?.nation?.jobs ?? nation?.jobs;
  const rule = nation?.specialty;
  if (!nj || !rule || !city.jobs) {
    return null;
  }
  let ns = nationShares.get(nj);
  if (ns === undefined) {
    ns = sharesOf(nj);
    nationShares.set(nj, ns);
  }
  const cs = sharesOf(city.jobs);
  if (!ns || !cs) {
    return null;
  }
  let best = null;
  for (const [k, share] of Object.entries(cs)) {
    if (share < rule.min_share || !(ns[k] > 0)) {
      continue;
    }
    if (!hasIcon(`i-${k}`)) {
      continue;
    }
    const icon = [`i-${k}`, INDUSTRY_BG[k] || "#3a4a5e"];
    const lq = share / ns[k];
    if (!best || lq > best.lq) {
      best = { key: k, lq, icon: icon[0], bg: icon[1] };
    }
  }
  return best && best.lq >= rule.min_lq ? best : null;
}

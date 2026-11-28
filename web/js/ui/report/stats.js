// The top-bar stats (population, the yields of nation.json, unemployment) and how their values
// read: counts to three figures, money, rates, signed growth.
import { compact, int, money, pct } from "../../format.js";
import { hasIcon } from "../../icons.js";

export const METRO_MIN = 250000; // metros in growth / specialisation / per-person rankings
export const BIG_METRO_MIN = 500000; // metros in the unemployment rankings

export const fin = Number.isFinite;
export const ratio = (a, b) => (fin(a) && fin(b) && b > 0 ? a / b : null);
export const signedPct = (g, d = 1) => (fin(g)
  ? `${g >= 0 ? "+" : "−"}${Math.abs(g * 100).toFixed(d)}%` : "–");

// Counts to three significant figures (leaderboards: 1.12M vs 1.11M rather than 1.1M twice).
export function count3(n) {
  if (!fin(n)) {
    return "–";
  }
  const a = Math.abs(n);
  const sig = (d, unit) => (n / d).toFixed(a / d >= 100 ? 0 : a / d >= 10 ? 1 : 2) + unit;
  if (a >= 1e12) {
    return sig(1e12, "T");
  }
  if (a >= 1e9) {
    return sig(1e9, "B");
  }
  if (a >= 1e6) {
    return sig(1e6, "M");
  }
  if (a >= 1e4) {
    return sig(1e3, "K");
  }
  return int(n);
}

// Formats a value of a stat ("cad" → $, "rate" → %, anything else → compact count).
export function fmtStat(def, v) {
  if (!fin(v)) {
    return "–";
  }
  if (def.unit === "cad") {
    return money(v);
  }
  if (def.unit === "rate") {
    return pct(v);
  }
  return compact(v);
}

// Every top-bar stat in display order: population, the yields from nation.json, unemployment.
export function statDefs(nation) {
  const n = nation?.nation || {};
  const yields = (nation?.yields || []).map((y) => ({
    key: y.key,
    label: y.label,
    name: y.key === "gold" ? `${y.label} (GDP)` : y.label,
    color: y.color,
    yield: y,
    unit: y.unit,
    description: y.description || "",
    source: y.key === "gold" ? nation.gdp_vintage || nation.vintage || "" : nation.vintage || "",
    value: y.key === "gold" ? n.gdp ?? n.yields?.gold ?? null : n.yields?.[y.key] ?? null,
  }));
  return [
    {
      key: "population", label: "Population", name: "Population", color: "#e8dcc0", iconId: "pop",
      emoji: "👥", unit: "people", description: "Residents, 2021 Census.",
      source: nation?.vintage || "", value: n.population ?? null,
    },
    ...yields,
    {
      key: "unemployment", label: "Unemployment", name: "Unemployment rate", color: "#e8dcc0",
      iconId: "unemployment", emoji: "😐", unit: "rate",
      description: "Unemployed ÷ labour force aged 15+, 2021 Census.",
      source: nation?.vintage || "", value: n.unemployment ?? null,
    },
  ];
}

export const industryLabel = (nation, k, gdp = false) => {
  const full = (gdp ? nation.gdp_industries?.[k] : null) || nation.industries?.[k]
    || (k === "government" ? "Government" : k);
  return { label: full.replace(/\s*\(.*\)\s*$/, ""), full };
};

export const industryIcon = (k) => (hasIcon(`i-${k}`) ? `i-${k}`
  : k === "government" && hasIcon("i-public_admin") ? "i-public_admin" : null);

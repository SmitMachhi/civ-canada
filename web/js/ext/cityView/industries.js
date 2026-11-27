// Industries of the labour force (2021 Census, by residence): labels, district colours and icons,
// and the city's shares against Canada's. Industry → short label, district colour (the medallion
// behind its icon) and icon id (icons.js i-<key>).
export const INDUSTRY = {
  agriculture: { short: "Agriculture", color: "#4f7a2a" },
  mining: { short: "Mining", color: "#6a5038" },
  construction: { short: "Construction", color: "#8a5426" },
  manufacturing: { short: "Manufacturing", color: "#9a5a22" },
  wholesale: { short: "Wholesale", color: "#7a6420" },
  retail: { short: "Retail", color: "#8a6a1e" },
  transportation: { short: "Logistics", color: "#3d5f73" },
  utilities: { short: "Utilities", color: "#2a5f86" },
  information: { short: "Information", color: "#25557e" },
  finance: { short: "Finance", color: "#7a6420" },
  real_estate: { short: "Real estate", color: "#6b4a2f" },
  professional: { short: "Professional", color: "#2b4f8a" },
  management: { short: "Management", color: "#4a4a7a" },
  admin: { short: "Admin services", color: "#4b5a68" },
  education: { short: "Education", color: "#2a3f7a" },
  health: { short: "Health care", color: "#7a2f2f" },
  arts: { short: "Arts", color: "#5b3a7e" },
  accommodation: { short: "Hospitality", color: "#6e3a5e" },
  other: { short: "Other services", color: "#4b4b4b" },
  public_admin: { short: "Government", color: "#3a5a4a" },
  government: { short: "Government", color: "#3a5a4a" },
};
export const industryIcon = (k) => `i-${k === "government" ? "public_admin" : k}`;

const sum = (o) => Object.values(o || {}).reduce((a, v) => a + (Number.isFinite(v) ? v : 0), 0);

/**
 * Industries of the labour force (2021 Census, by residence) with location quotients vs Canada.
 * `jobs` counts the labour force by industry sector (unemployed people by their last job), so a
 * share is of the labour force with an industry (the sum of `jobs`), not of employed residents.
 */
export function jobIndustries(city, nation) {
  const n = nation.nation;
  const total = sum(city.jobs) || 1;
  const nTotal = sum(n.jobs) || 1;
  return Object.entries(city.jobs || {})
    .filter(([, v]) => Number.isFinite(v) && v > 0)
    .map(([key, jobs]) => {
      const share = jobs / total;
      const natShare = (n.jobs?.[key] || 0) / nTotal;
      return {
        key, jobs, share, natShare, lq: natShare > 0 ? share / natShare : null,
        label: nation.industries?.[key] || key, short: INDUSTRY[key]?.short || key,
        color: INDUSTRY[key]?.color || "#3a4a5e", icon: industryIcon(key),
      };
    })
    .sort((a, b) => b.jobs - a.jobs);
}

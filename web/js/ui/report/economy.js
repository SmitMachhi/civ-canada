// Reports on money and jobs: GDP by industry with per-person rankings, and the labour force
// behind a yield with specialisation rankings (location quotients).
import { compact, dollars, money, pct } from "../../format.js";
import { DISTRICT_ICON, labourForce } from "../infoPanel.js";
import { rank } from "./rank.js";
import { METRO_MIN, fin, gdpIcon, industryIcon, industryLabel, ratio } from "./stats.js";

const GDP_ROWS = 8; // industries shown before "Show all"

/** The GDP-by-industry rows of the Gold report, largest first, shares from the same table. */
function goldRows(nation, n) {
  return Object.entries(n.gdp_by_industry || {})
    .filter(([, v]) => fin(v))
    .sort((a, b) => b[1] - a[1])
    .map(([k, v]) => {
      const { label, full } = industryLabel(nation, k, true);
      const s = n.gdp_industry_share?.[k];
      const sector = (nation.gdp_industries || []).find((i) => i.code === k)?.sector;
      return {
        label, full, iconId: gdpIcon(k), emoji: DISTRICT_ICON[sector] || "•", value: v,
        text: money(v), sub: s != null ? pct(s) : "",
      };
    });
}

export function reportGold(rep, nation, n, st, metros) {
  const gdp = (o) => o.gdp ?? o.yields?.gold ?? null;
  // GDP (2022, Table 36-10-0468) and population (2021 Census) come from different years: say which.
  // Canada and the cities carry GDP ÷ the same year's population estimate instead.
  const popYear = fin(nation.year) ? nation.year : null;
  const years = n.gdp_year && popYear && n.gdp_year !== popYear
    ? `${n.gdp_year} GDP ÷ ${popYear} residents` : "GDP ÷ residents";
  const same = "gdp_per_capita" in n;
  const pp = same ? n.gdp_per_capita : ratio(rep.total, n.population);
  const ppYears = same ? `${n.gdp_year} GDP ÷ July 1, ${n.gdp_year} population estimate` : years;
  if (pp != null) {
    rep.context.push(`${money(pp)} per person (${ppYears})`);
  }
  if (n.gdp_year) {
    rep.context.push(`Year ${n.gdp_year}, current Canadian dollars`);
  }

  const rows = goldRows(nation, n);
  const industryTitle = n.gdp_industry_year ? `GDP by industry, ${n.gdp_industry_year}`
    : "GDP by industry";
  if (rows.length) {
    rep.breakdown = { title: industryTitle, groups: [{ rows }], collapseAfter: GDP_ROWS };
  }
  const totalVintage = nation.gdp_vintage;
  const industryVintage = nation.gdp_industry_vintage;
  if (totalVintage && industryVintage && totalVintage !== industryVintage) {
    rep.source = `${totalVintage} (total); ${industryVintage} (by industry)`;
  } else {
    rep.source = totalVintage || industryVintage || rep.source;
  }
  const perPerson = (o) => ("gdp_per_capita" in o ? o.gdp_per_capita
    : ratio(gdp(o), o.population)); // a CMA: GDP ÷ the same year's population estimate
  const o = { fmt: money, exact: dollars };
  // Cities only where cities.json ranks them: an estimated GDP is never ranked
  // (nation.json rules.gdp_ranks), so it can top no leaderboard.
  const ranked = (key) => metros.filter((r) => r.o.ranks?.[key] != null);
  rep.boards.modes = [
    { id: "abs", label: "Largest GDP", provinces: rank(st, gdp, o),
      metros: rank(ranked("gdp"), gdp, o) },
    {
      id: "rel", label: "Per person", hint: `Provinces and territories: ${years}; CMAs of `
        + `${compact(METRO_MIN)}+ people: ${nation.descriptions?.gdp_per_capita || ""}`,
      provinces: rank(st, perPerson, o),
      metros: rank(ranked("gdp_per_capita"), perPerson, { ...o, min: METRO_MIN }),
    },
  ];
}

/** The Table 36-10-0487 row codes that are exactly one whole census industry sector. */
function sectorCodes(nation, k) {
  return (nation.gdp_industries || []).filter((i) => i.sector === k).map((i) => i.code);
}

/** The GDP a sector makes, or null when it has no codes or a code is not published. */
function sectorValue(nation, n, k) {
  const values = sectorCodes(nation, k).map((c) => n.gdp_by_industry?.[c]);
  return values.length && values.every(fin) ? values.reduce((a, b) => a + b, 0) : null;
}

/** The context lines of a jobs report: share of the labour force, per 1,000, the GDP it makes. */
function jobsContext(rep, inds, nation, n) {
  const lf = labourForce(n);
  const nShare = ratio(rep.total, lf);
  if (nShare != null) {
    rep.context.push(`${pct(nShare)} of the ${compact(lf)} in the labour force with an industry`);
  }
  const per1k = ratio(rep.total, n.population);
  if (per1k != null) {
    rep.context.push(`${Math.round(per1k * 1000)} per 1,000 residents`);
  }
  const sums = inds.map((k) => sectorValue(nation, n, k));
  const codes = inds.flatMap((k) => sectorCodes(nation, k));
  const values = codes.map((c) => n.gdp_by_industry?.[c]);
  const shares = codes.map((c) => n.gdp_industry_share?.[c]);
  const showGdp = inds.length && sums.every(fin) && values.every(fin) && shares.every(fin);
  if (showGdp) {
    const sum = values.reduce((a, b) => a + b, 0);
    const shareSum = shares.reduce((a, b) => a + b, 0);
    const who = inds.length > 1 ? "These industries produce" : "The industry produces";
    rep.context.push(`${who} ${money(sum)} of GDP (${pct(shareSum)}, ${n.gdp_industry_year})`);
  }
  // Labour-force counts are the census labour force (where people live); GDP is counted where
  // the work is done: credit both.
  const rowNote = inds.some((k, i) => fin(sums[i]) && fin(n.jobs?.[k]));
  if ((showGdp || rowNote) && nation.gdp_industry_vintage
      && nation.gdp_industry_vintage !== rep.source) {
    rep.source = `${rep.source ? `${rep.source} (labour force); ` : ""}`
      + `${nation.gdp_industry_vintage} (GDP)`;
  }
  return nShare;
}

function jobRows(inds, nation, n) {
  return inds
    .map((k) => {
      const v = n.jobs?.[k];
      if (!fin(v)) {
        return null;
      }
      const { label, full } = industryLabel(nation, k);
      const s = ratio(v, labourForce(n));
      const g = sectorValue(nation, n, k);
      const share = s != null ? `${pct(s)} of the labour force` : "";
      const sub = [share, fin(g) ? `GDP ${money(g)}` : ""]
        .filter(Boolean).join(" · ");
      return {
        label, full, iconId: industryIcon(k), emoji: DISTRICT_ICON[k] || "•", value: v,
        text: compact(v), sub,
      };
    })
    .filter(Boolean)
    .sort((a, b) => b.value - a.value);
}

export function reportJobs(rep, def, nation, n, st, metros) {
  const key = def.key;
  const inds = Array.isArray(def.yield?.industries) ? def.yield.industries : [];
  const nShare = jobsContext(rep, inds, nation, n);
  const rows = jobRows(inds, nation, n);
  if (rows.length) {
    const note = "Labour force aged 15+, where people live.";
    rep.breakdown = { title: "Labour force by industry", note, groups: [{ rows }] };
  }
  const y = (o) => o.yields?.[key];
  const lq = (o) => (nShare ? ratio(ratio(y(o), labourForce(o)), nShare) : null);
  const shareSub = (o) => {
    const s = ratio(y(o), labourForce(o));
    return s != null ? `${pct(s)} of labour force` : "";
  };
  const o = { fmt: (v) => `×${v.toFixed(2)}`, exact: (v) => `×${v.toFixed(3)}`, subOf: shareSub };
  const what = def.label.toLowerCase();
  rep.boards.modes = [
    { id: "abs", label: "Largest labour force", provinces: rank(st, y), metros: rank(metros, y) },
    {
      id: "rel", label: "Specialisation",
      hint: `Share of the area's labour force in ${what} ÷ Canada's share (${pct(nShare)}); `
        + `CMAs of ${compact(METRO_MIN)}+ people.`,
      provinces: rank(st, lq, o), metros: rank(metros, lq, { ...o, min: METRO_MIN }),
    },
  ];
}

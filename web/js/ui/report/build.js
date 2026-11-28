// The report for one top-bar stat, as plain data (no DOM): its total and context, definition,
// breakdown and leaderboards. Population and unemployment here; money and jobs in economy.js.
import { compact, pct } from "../../format.js";
import { reportGold, reportJobs } from "./economy.js";
import { areas, rank, sorted, provinceScope } from "./rank.js";
import { BIG_METRO_MIN, METRO_MIN, fin, fmtStat, ratio, signedPct, statDefs } from "./stats.js";

// A related map lens for some reports (shown only when lenses.json has it). These are related
// measures, not the report's own total, and the button says so.
const LENS_FOR = {
  population: "density", gold: "income", food: "farmland", unemployment: "low_income",
};

/**
 * The report for one stat, as plain data:
 * {key, def, total, totalText, context: [str], definition, source,
 *  breakdown: {title, note, groups: [{title, rows: [{label, full, iconId, emoji, value, text, sub,
 *              tone, strong}]}], collapseAfter} | null,
 *  boards: {note, modes: [{id, label, hint, provinces: [row], metros: [row]}]},
 *    row: {rank, kind, ref, name, sub, value, text}
 *  lens: {id, name} | null}
 */
export function buildReport(key, { nation, provinces, cities, lenses, lensVintage } = {}) {
  const def = statDefs(nation).find((d) => d.key === key);
  if (!def) {
    return null;
  }
  const n = nation.nation || {};
  const { st, metros } = areas(provinces, cities);
  const scope = provinceScope(n, st);
  const fmt = (v) => fmtStat(def, v);
  const rep = {
    key, def, total: def.value, totalText: fmt(def.value), context: [],
    definition: def.description, source: def.source,
    breakdown: null, boards: { note: "", provincesNote: scope.note, modes: [] }, lens: null, scope,
  };
  const lensId = LENS_FOR[key];
  const lens = lensId && Array.isArray(lenses) ? lenses.find((l) => l.id === lensId) : null;
  if (lens) {
    // lenses.json `vintage` ("2021 Census") dates only the census-based lenses
    const census = lens.source && /^(census|profile|commute|education)_/.test(lens.source);
    const vintage = census && typeof lensVintage === "string" ? lensVintage : "";
    rep.lens = { id: lens.id, name: lens.name || lens.id, unit: lens.unit || "", vintage };
  }

  if (key === "population") {
    reportPopulation(rep, n, st, metros);
  } else if (key === "unemployment") {
    reportUnemployment(rep, n, st, metros);
  } else if (def.unit === "cad") {
    reportGold(rep, nation, n, st, metros);
  } else {
    reportJobs(rep, def, nation, n, st, metros);
  }
  return rep;
}

/** The population-change breakdown: the nation, then the fastest and slowest areas. */
function growthGroups(n, st, metros) {
  const g = (o) => o.growth;
  const row = (x, prefix = "") => ({
    label: `${prefix}${x.r.name}`, sub: x.r.kind === "city" ? x.r.sub : "", value: x.v,
    text: signedPct(x.v), tone: x.v >= 0 ? "good" : "bad",
  });
  const groups = [];
  if (fin(n.growth)) {
    const tone = n.growth >= 0 ? "good" : "bad";
    const text = signedPct(n.growth);
    const ca = { label: "Canada", value: n.growth, text, tone, strong: true };
    groups.push({ rows: [ca] });
  }
  const extremes = (list, what) => {
    if (list.length < 2) {
      return;
    }
    const k = Math.min(3, Math.floor(list.length / 2));
    const top = list.slice(0, k), bottom = list.slice(-k).reverse();
    groups.push({ title: `Fastest-growing ${what}`, rows: top.map((x) => row(x)) });
    const shrink = bottom.every((x) => x.v < 0);
    groups.push({
      title: shrink ? `Shrinking ${what}` : `Slowest-growing ${what}`,
      rows: bottom.map((x) => row(x)),
    });
  };
  extremes(sorted(st, g), "provinces and territories");
  extremes(sorted(metros, g, METRO_MIN), `CMAs (${compact(METRO_MIN)}+)`);
  return groups;
}

function reportPopulation(rep, n, st, metros) {
  const yrs = Array.isArray(n.growth_years) && n.growth_years.length === 2 ? n.growth_years : null;
  const since = yrs ? ` since ${yrs[0]}` : "";
  if (fin(n.growth)) {
    rep.context.push(`${signedPct(n.growth)}${since} (census counts)`);
  }
  const emp = ratio(n.employed, n.population);
  if (emp != null) {
    rep.context.push(`${compact(n.employed)} employed, ${pct(emp)} of residents`);
  }

  const g = (o) => o.growth;
  const groups = growthGroups(n, st, metros);
  if (groups.length) {
    const title = yrs ? `Population change ${yrs[0]}–${yrs[1]}` : "Population change";
    rep.breakdown = { title, note: rep.scope.note, groups };
  }
  const o = { fmt: signedPct, exact: (v) => signedPct(v, 2) };
  rep.boards.modes = [
    {
      id: "abs", label: "Largest", provinces: rank(st, (p) => p.population),
      metros: rank(metros, (p) => p.population),
    },
    {
      id: "rel", label: "Fastest growing",
      hint: `Population change${since}; CMAs of ${compact(METRO_MIN)}+ people.`,
      provinces: rank(st, g, o), metros: rank(metros, g, { ...o, min: METRO_MIN }),
    },
  ];
}

function reportUnemployment(rep, n, st, metros) {
  const u = (o) => o.unemployment;
  if (fin(n.unemployment) && n.unemployment > 0) {
    const k = Math.round(1 / n.unemployment);
    rep.context.push(`About 1 in ${k} people in the labour force is out of work`);
  }
  const ss = sorted(st, u);
  if (ss.length >= 2) {
    const what = rep.scope.note ? rep.scope.inMap : rep.scope.label;
    rep.context.push(`${what} range from ${pct(ss.at(-1).v)} to ${pct(ss[0].v)}`);
  }
  const tone = (v) => (!fin(n.unemployment) || Math.abs(v / n.unemployment - 1) < 0.03 ? null
    : v > n.unemployment ? "bad" : "good");
  const row = (label, x) => ({
    label: `${label}: ${x.r.name}`, sub: x.r.kind === "city" ? x.r.sub : "", value: x.v,
    text: pct(x.v), tone: tone(x.v),
  });
  const spread = (list) => (list.length >= 3 ? [
    row("Highest", list[0]), row("Median", list[Math.floor(list.length / 2)]),
    row("Lowest", list.at(-1)),
  ] : []);
  const groups = [];
  if (fin(n.unemployment)) {
    const text = pct(n.unemployment);
    const ca = { label: "Canada", value: n.unemployment, text, strong: true };
    groups.push({ rows: [ca] });
  }
  const sRows = spread(ss), mRows = spread(sorted(metros, u, BIG_METRO_MIN));
  if (sRows.length) {
    groups.push({ title: rep.scope.label, rows: sRows });
  }
  if (mRows.length) {
    groups.push({ title: `Large CMAs (${compact(BIG_METRO_MIN)}+)`, rows: mRows });
  }
  if (groups.length) {
    rep.breakdown = { title: "Spread", note: rep.scope.note, groups };
  }

  const hint = `CMAs of ${compact(BIG_METRO_MIN)}+ people.`;
  const o = { fmt: pct, exact: (v) => pct(v, 2) };
  const big = { ...o, min: BIG_METRO_MIN };
  rep.boards.modes = [
    { id: "abs", label: "Highest", hint, provinces: rank(st, u, o), metros: rank(metros, u, big) },
    {
      id: "rel", label: "Lowest", hint, provinces: rank(st, u, { ...o, asc: true }),
      metros: rank(metros, u, { ...big, asc: true }),
    },
  ];
}

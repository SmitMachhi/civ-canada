// citizens.json columns for the cities level: every published share of its six rows (2021
// Census), the median age and the most over-represented category.
import { F } from "./fields.js";

const ROW_GROUP = {
  workforce: "Citizens: work", age: "Citizens: age", commute: "Citizens: commute",
  education: "Citizens: education", origin: "Citizens: origin",
  birthplace: "Citizens: birthplace",
};

export function extendCitizens(data, cz) {
  const { cities } = data.levels;
  const vint = cz.vintage || "2021 Census";
  const rows = Object.entries(cz.groups || {});
  const label = new Map(rows.flatMap(([row, list]) => list.map((g) => [`${row}.${g.key}`,
    g.label])));
  const fields = rows.flatMap(([row, list]) => list.map((g) => F(`cz_${row}_${g.key}`, g.label,
    "pct", { unit: `share of ${(cz.rows?.[row] || row).toLowerCase()}`, group: ROW_GROUP[row],
      source: (cz.sources || [])[0] || "", description: `${g.label}: share of `
        + `${(cz.rows?.[row] || row).toLowerCase()} (${vint}). ${cz.notes?.[row] || ""}` })));
  cities.addFields([...fields,
    F("cz_median_age", "Median age", "years", { unit: "years", group: ROW_GROUP.age,
      source: "age_metros", description: `Median age of residents (${vint}).` }),
    F("cz_degree", "Bachelor's or higher", "pct", { unit: "of adults 25+",
      group: ROW_GROUP.education, source: "education_metros",
      description: `Adults 25+ with a bachelor's degree or higher (${vint}).` }),
    F("cz_specialist", "Most over-represented", "text", { group: "Citizens",
      description: `The category most over-represented against Canada's share. ${cz.rule?.text
        || ""}` }),
  ]);
  for (const r of cities.rows) {
    const c = cz.cities?.[r.key];
    for (const [row, list] of rows) {
      for (const g of list) {
        r.v[`cz_${row}_${g.key}`] = c?.[row]?.shares?.[g.key] ?? null;
      }
    }
    r.v.cz_median_age = c?.age?.median ?? null;
    r.v.cz_degree = c?.education?.bachelors_plus ?? null;
    const sp = (c?.specialists || []).find((s) => s.ratio >= 1);
    r.v.cz_specialist = sp ? `${label.get(`${sp.row}.${sp.key}`) || sp.key} ×`
      + sp.ratio.toFixed(1) : null;
  }
}

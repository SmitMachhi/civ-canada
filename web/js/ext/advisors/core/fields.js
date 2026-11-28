// The typed columns of the advisors' three levels (provinces and territories, cities, census
// divisions). A field is {key, label, format, unit, higher_is, source, description, lens, group,
// estimate} (estimate: the data's estimates.json method ids, or null).
// Descriptions name the real table and vintage; values come only from web/data.
import { RENT_BURDEN } from "../../../ui/infoPanel.js";

export const F = (key, label, format, o = {}) => ({
  key, label, format, unit: o.unit || null, higher_is: o.higher_is || "neutral",
  source: o.source || "", description: o.description || "", lens: o.lens || null,
  group: o.group || "Other", estimate: o.estimate || null,
});

export const LAND_KEYS = ["forest", "crop", "grass", "shrub", "wetland", "tundra", "developed"];
export const LAND_LABEL = {
  forest: "Forest", crop: "Cropland", grass: "Grassland", shrub: "Shrubland",
  wetland: "Wetland", tundra: "Tundra", developed: "Built-up",
};
export const LAND_COLOR = {
  forest: "#3f7a3a", crop: "#d2c457", grass: "#b9b06a", shrub: "#c9a874", wetland: "#4f9a86",
  tundra: "#a3a58c", developed: "#9a8f9e",
};
export const LAND_LENS = { forest: "forest", crop: "farmland", developed: "developed" };

const CP = "census_profile";

/** The economic profile of a province or a city (2021 Census Profile, GDP of 36-10-0468).
 * perCapita: the GDP per person text of a level whose rows carry `gdp_per_capita` (cities). */
export function econFields(nation, perCapita = "") {
  const v = nation.vintage || "2021 Census";
  const g = nation.nation?.growth_years || [];
  const yields = (nation.yields || []).filter((y) => y.unit === "labour_force").map((y) =>
    F(`y_${y.key}`, `${y.label}: labour force`, "int", { unit: "people", source: CP,
      group: "Yields", description: y.description }));
  return [
    F("population", "Population", "int", { unit: "people", source: CP, group: "People",
      description: `Residents (${v}).`, lens: "density" }),
    F("growth", "Growth", "signed", { unit: "population change", source: CP, group: "People",
      description: `Population change ${g.join("–")} (census counts, 2021 boundaries).` }),
    F("gdp", "GDP", "money", { unit: "$ per year", source: "metro_gdp", group: "Economy",
      description: `${nation.gdp_vintage}: GDP at basic prices in current dollars, counted where `
        + "the work is done. Published for Canada, the provinces and territories and the 41 "
        + "CMAs; every other city's GDP is an estimate (marked in each row)." }),
    F("gdp_pc", "GDP per person", "cad", { unit: "$ per resident", higher_is: "good",
      source: "metro_gdp", group: "Economy",
      description: perCapita || "GDP (2022) ÷ residents (2021 Census): numbers a year apart." }),
    F("median_income", "Income", "cad", { unit: "median household income", higher_is: "good",
      source: CP, group: "Prosperity", lens: "income",
      description: `Median total household income, income year 2020 (${v}).` }),
    F("median_rent", "Rent", "cad", { unit: "median renter shelter cost / month", source: CP,
      group: "Prosperity",
      description: `Median monthly shelter cost of renter households (${v}).` }),
    F("home_value", "Home value", "cad", { unit: "median dwelling value", source: CP,
      group: "Prosperity", lens: "home",
      description: `Median value of owned dwellings, as owners estimate it (${v}).` }),
    F("affordability", "Home value ÷ income", "ratio", { unit: "years of income",
      higher_is: "bad", group: "Prosperity",
      description: "Median dwelling value ÷ median household income." }),
    F("rent_burden", RENT_BURDEN.label, "pct", {
      unit: "12 × renters' shelter cost ÷ all households' income", higher_is: "bad",
      source: CP, group: "Prosperity",
      description: nation.descriptions?.rent_burden || "" }),
    F("unemployment", "Unemployment", "pct", { unit: "unemployed ÷ labour force",
      higher_is: "bad", source: CP, group: "Prosperity",
      description: `Unemployed ÷ labour force aged 15+, May 2021, during COVID-19 (${v}).` }),
    F("employed", "Employed", "int", { unit: "employed residents", source: CP, group: "Economy",
      description: `Employed residents aged 15+, where they live (${v}).` }),
    ...yields,
  ];
}

export const landFields = () => LAND_KEYS.map((k) => F(`land_${k}`, LAND_LABEL[k], "pct", {
  unit: "share of land", source: "landcover_2020", group: "Land", lens: LAND_LENS[k],
  description: `Share of the land in ${LAND_LABEL[k].toLowerCase()} (2020 Land Cover of `
    + "Canada, mean over the area's hexes).",
}));

/** Province-only columns: exact sums of divisions, GDP by industry total, power capacity. */
export function provinceFields(nation) {
  return [
    F("land_km2", "Land area", "km2", { unit: "km²", source: "census_population", group: "Land",
      description: "Land area of the province or territory: the sum of its census divisions." }),
    F("density", "Density", "float", { unit: "people / km²", source: "census_population",
      group: "People", description: "Residents ÷ land area." }),
    F("gdp_industry_total", "GDP (industry table)", "money", { unit: "$ per year",
      source: "gdp_industry", group: "Economy",
      description: `${nation.gdp_industry_vintage}: "Total industries" of Table 36-10-0487.` }),
    ...landFields(),
    F("faith", "Reports a religion", "pct", { source: "census_religion", group: "People",
      description: "Residents of private households who report a religion, 2021 Census, as "
        + "published for the province or territory." }),
    F("energy_mw", "Power capacity", "mw", { unit: "MW", source: "nacei_plants",
      group: "Energy", description: "MW of every plant in the two NACEI files (plants of 100 MW "
        + "or more; renewable plants of 1 MW or more, 2017) plus every wind project to 2025. "
        + "Small fossil plants (most northern diesel) are in neither file." }),
  ];
}

/** City-only columns. */
export const cityFields = () => [
  F("provinces", "Province", "text", { group: "Name" }),
  F("kind", "Type", "text", { group: "Name", description: "Census metropolitan area (CMA), "
    + "census agglomeration (CA), or a province's or territory's largest census subdivision "
    + "where it has neither." }),
  F("total_income", "Total income", "money", { unit: "$ per year", source: "income_metros",
    group: "Economy", description: "Total income in 2020 of people aged 15+ in private "
      + "households: income recipients × their average total income (2021 Census Profile, 25% "
      + "sample)." }),
  F("power_mw", "Mapped power", "mw", { unit: "MW of mapped sites", source: "nacei_plants",
    group: "Energy", description: "MW of the power sites on the map (resources.json) whose hex "
      + "lies in the city: plants of 100 MW or more, wind and solar of 100 MW or more per hex." }),
];

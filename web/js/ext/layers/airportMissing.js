// Why an airport count is null, as infrastructure.json `missing` says (pipeline/sources/
// airport_cells.py): only a suppressed cell (x) is "withheld"; a cell Statistics Canada marks
// otherwise says that, and an airport with no row in that year's table says so, with the last
// year it had a published figure.
const TABLE = { enplaned: "passenger", enplaned_prev: "passenger", passengers: "passenger",
  cargo_t: "cargo" };

/** The year an airport count is for. */
export function countYear(a, key) {
  if (key === "cargo_t") {
    return a.cargo_year;
  }
  return key === "enplaned_prev" ? a.year - 1 : a.year;
}

/**
 * Text for a null count of airport `a`: long (tooltip sentence) or short (table cell).
 * Plain text; the caller escapes it.
 */
export function missingText(a, key, long = true) {
  const m = a.missing?.[key];
  const year = countYear(a, key), table = TABLE[key] || "air traffic";
  const said = {
    x: ["withheld (suppressed by Statistics Canada)", "withheld"],
    "..": [`not available for ${year} (Statistics Canada)`, "n/a"],
    "...": ["not applicable (Statistics Canada)", "n/a"],
    F: ["too unreliable to be published (Statistics Canada)", "unreliable"],
    "no value": [`no value in Statistics Canada's ${year} ${table} table`, "no value"],
  }[m?.status];
  if (said) {
    return said[long ? 0 : 1];
  }
  if (m?.status === "no row" && m.last_year != null) {
    return long ? `not in Statistics Canada's ${year} ${table} table (last published for `
      + `${m.last_year})` : `no ${year} figure`;
  }
  if (m?.status === "no row") {
    return long ? `never published in Statistics Canada's ${table} table` : "not in table";
  }
  return "no figure";
}

"""Canada Energy Regulator: estimated production of Canadian crude oil and equivalent, monthly,
by province and product type. Kept: the latest full calendar year (the latest year with all
12 months in the file), in barrels per day (the cubic-metre rows are dropped).

The year figure of a province and type is the plain mean of its 12 published monthly
barrels-per-day values, rounded to 0.1 barrel per day (not weighted by days in the month);
`months` records how many monthly rows went in and is always 12. Type labels are the
published ones with spaces stripped and the first letter capitalised (the file spells
Saskatchewan heavy oil "heavy" in barrels and "Heavy" in cubic metres). Published zeros stay 0.
Provinces and territories with no rows (PE, QC, YT, NU) are absent, not 0.

The types overlap and must not be summed blindly: Alberta "Mined bitumen" and "In situ
bitumen" are raw bitumen as produced (CER's workbook calls them "Raw Mined Bitumen" and
"Raw In Situ Bitumen"). "Upgraded" includes in situ bitumen upgraded to synthetic crude (SCO)
and "Non-upgraded" excludes it (the workbook's footnotes, after AER ST3). The raw series
counts the same oil again, so the Canada "Total" leaves it out (checked on the 2024 file to
within 1 b/d). Workbook URL: https://www.cer-rec.gc.ca/en/data-analysis/energy-commodities/\
crude-oil-petroleum-products/statistics/\
estimated-production-canadian-crude-oil-equivalent.html

Interim:
    {"year": 2024, "unit": "Barrels per day", "rule": str,
     "nation": {"Total": cell}, "provinces": {pruid: {type: cell}}}
where cell = {"bpd": float, "months": 12}.
"""

import csv
import io

from ..core.source import Source, SourceInfo

URL = ("https://www.cer-rec.gc.ca/open/energy/"
       "estimated-monthly-production-of-crude-oil-by-province.csv")
FILE = "estimated-monthly-production-of-crude-oil-by-province.csv"
UNIT = "Barrels per day"
PRUID = {"NL": "10", "PE": "11", "NS": "12", "NB": "13", "QC": "24", "ON": "35", "MB": "46",
         "SK": "47", "AB": "48", "BC": "59", "YT": "60", "NWT": "61", "NU": "62"}
RULE = ("Mean of the 12 monthly estimates rounded to 0.1 b/d; Alberta mined and in situ "
        "bitumen are raw bitumen before upgrading, counted again in upgraded and non-upgraded "
        "bitumen, and left out of CER's Canada total.")


def label(kind: str) -> str:
    kind = kind.strip()
    return kind[:1].upper() + kind[1:]


def monthly(text: str) -> dict:
    """{(year, region, type): [monthly b/d]} of the barrels-per-day rows."""
    out: dict = {}
    for r in csv.DictReader(io.StringIO(text)):
        if r["Unit"] != UNIT:
            continue
        month, _, year = r["Date"].split("/")
        key = (int(year), r["Region"], label(r["Type"]))
        out.setdefault(key, []).append((int(month), float(r["Value"])))
    return out


def production(text: str) -> dict:
    """{year, unit, rule, nation, provinces} for the latest year with all 12 months."""
    rows = monthly(text)
    months: dict = {}
    for (year, _, _), values in rows.items():
        months.setdefault(year, set()).update(m for m, _ in values)
    year = max(y for y, m in months.items() if m == set(range(1, 13)))
    out: dict = {"year": year, "unit": UNIT, "rule": RULE, "nation": {}, "provinces": {}}
    for (y, region, kind), values in sorted(rows.items()):
        if y != year:
            continue
        assert sorted(m for m, _ in values) == list(range(1, 13)), (region, kind, values)
        cell = {"bpd": round(sum(v for _, v in values) / 12, 1), "months": len(values)}
        if region == "Canada":
            out["nation"][kind] = cell
        else:
            out["provinces"].setdefault(PRUID[region], {})[kind] = cell
    out["provinces"] = dict(sorted(out["provinces"].items()))
    return out


class CrudeOilProduction(Source):
    info = SourceInfo(
        id="crude_oil_production",
        title="Estimated Production of Canadian Crude Oil and Equivalent",
        publisher="Canada Energy Regulator",
        homepage="https://www.cer-rec.gc.ca/en/data-analysis/energy-commodities/crude-oil-"
        "petroleum-products/statistics/estimated-production-canadian-crude-oil-equivalent.html",
        license="Open Government Licence – Canada",
        license_url="https://open.canada.ca/en/open-government-licence-canada",
        attribution="Contains information licensed under the Open Government Licence – Canada. "
        "Estimated Production of Canadian Crude Oil and Equivalent, Canada Energy Regulator.",
        description="Crude oil and equivalent produced in each producing province and "
        "territory, by product type (light, heavy, condensate, bitumen), as the average "
        "barrels per day of the latest full calendar year (mean of the 12 monthly estimates).",
        used_for=["Crude oil production by province"],
    )

    def fetch(self, force=False):
        self.download(URL, FILE, force=force)

    def process(self):
        out = production((self.raw_dir / FILE).read_text(encoding="utf-8-sig"))
        assert out["nation"] and out["provinces"], "no rows in the latest full year"
        return {"vintage": f"CER crude oil production {out['year']}", "_files": [FILE], **out}

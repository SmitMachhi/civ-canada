"""Table 36-10-0711-01: GDP at basic prices by industry, provinces and territories. Kept: NAICS
"Defence services [9111]" and "All industries [T001]", current dollars (published in millions).

This is the value added of the Department of National Defence and the Canadian Armed Forces in
each province (mostly their pay), not defence spending: no purchases, contracts or grants.
The latest years are published as ".." in current dollars, so the year kept is the latest one in
which Defence services has a current-dollar value. The table has no Canada row.

Interim:
    {"year": 2023, "defence_value_added_cad": {pruid: float|null},
     "all_industries_cad": {pruid: float|null}}
"""

import csv
import io
import zipfile

from ..core.source import Source, SourceInfo

URL = "https://www150.statcan.gc.ca/n1/tbl/csv/36100711-eng.zip"
FILE = "36100711-eng.zip"
MEMBER = "36100711.csv"
NAICS = "North American Industry Classification System (NAICS)"
KEEP = {"Defence services [9111]": "defence_value_added_cad",
        "All industries [T001]": "all_industries_cad"}
NULL = {"x", "..", "...", "F"}


def value_added(rows) -> dict:
    """{year, defence_value_added_cad, all_industries_cad} from 36-10-0711 rows (dicts)."""
    by_year: dict = {}
    for r in rows:
        key = KEEP.get(r[NAICS])
        if key is None or r["Prices"] != "Current dollars":
            continue
        assert r["SCALAR_FACTOR"] == "millions" and r["UOM"] == "Dollars", r["SCALAR_FACTOR"]
        assert r["DGUID"][4:9] == "A0002", r["DGUID"]
        v = None if r["VALUE"] == "" or r["STATUS"] in NULL else float(r["VALUE"]) * 1e6
        year = by_year.setdefault(int(r["REF_DATE"]), {k: {} for k in KEEP.values()})
        year[key][r["DGUID"][9:]] = v
    done = [y for y, d in by_year.items()
            if any(v is not None for v in d["defence_value_added_cad"].values())]
    if not done:
        raise ValueError("no year with a current-dollar value for Defence services")
    year = max(done)
    out = by_year[year]
    if len(out["defence_value_added_cad"]) != 13:
        raise ValueError(f"{year}: {len(out['defence_value_added_cad'])} provinces, expected 13")
    return {"year": year, **out}


class DefenceGdp(Source):
    info = SourceInfo(
        id="defence_gdp",
        title="Gross domestic product (GDP) at basic prices, by industry, provinces and "
        "territories (Table 36-10-0711-01): Defence services",
        publisher="Statistics Canada",
        homepage="https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=3610071101",
        license="Statistics Canada Open Licence",
        license_url="https://www.statcan.gc.ca/en/terms-conditions/open-licence",
        attribution="Adapted from Statistics Canada, Table 36-10-0711-01 Gross domestic product "
        "(GDP) at basic prices, by industry, provinces and territories, 2023. This does not "
        "constitute an endorsement by Statistics Canada of this product.",
        description="Value added (GDP at basic prices, current dollars) of the industry "
        "Defence services (NAICS 9111) and of all industries, by province or territory, for "
        "the latest year published in current dollars. Value added is mostly the pay of "
        "Defence staff; it is not defence spending.",
        used_for=["Defence value added by province"],
    )

    def fetch(self, force=False):
        self.download(URL, FILE, force=force, expect_binary=True)

    def process(self):
        with zipfile.ZipFile(self.raw_dir / FILE) as z, z.open(MEMBER) as f:
            out = value_added(csv.DictReader(io.TextIOWrapper(f, encoding="utf-8-sig")))
        vintage = f"GDP at basic prices by industry, {out['year']}"
        return {"vintage": vintage, "_files": [FILE], **out}

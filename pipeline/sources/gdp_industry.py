"""Table 36-10-0487-01: GDP at basic prices, by sector and industry, provincial and territorial,
current dollars (published in millions), latest year.

Kept: the publisher's own first level under "Total industries": every member of the table's
metadata whose parent member is "Total industries" and that is not terminated (32 rows in
2023: business-sector industries, owner-occupied dwellings, non-profit institutions and five
government services). They are kept as published, codes and names, never regrouped; process()
fails unless they add up to "Total industries" for every geography (within rounding).

Interim:
    {"year": 2023, "industries": [{"code": "BS210", "name": "Mining, ..."}],
     "nation": {"total": cad, "by_code": {code: cad|null}},
     "provinces": {pruid: {"total": cad, "by_code": {...}}}}
"""

import csv
import io
import re
import zipfile

from ..core.source import Source, SourceInfo

URL = "https://www150.statcan.gc.ca/n1/tbl/csv/36100487-eng.zip"
FILE = "36100487-eng.zip"
DATA, META = "36100487.csv", "36100487_MetaData.csv"
TOTAL = "Total industries"
NULL = {"x", "..", "...", "F"}
TOLERANCE = 1.0  # millions: the published rows are rounded to 0.1 each


def first_level(meta_rows: list[list[str]]) -> list[dict]:
    """[{code, name}] of the Industry members whose parent is Total industries."""
    members = [r for r in meta_rows if len(r) >= 6 and r[0] == "2" and r[3].isdigit()]
    total = [r[3] for r in members if r[1] == TOTAL]
    assert len(total) == 1, "no Total industries member"
    return [{"code": r[2].strip("[]"), "name": r[1]} for r in members
            if r[4] == total[0] and r[5] != "t"]


def geo_key(dguid: str) -> str | None:
    """'nation', a pruid, or None (the enclaves abroad)."""
    if dguid.endswith("A000011124"):
        return "nation"
    return dguid[-2:] if dguid[4:9] == "A0002" else None


def code_of(industry: str) -> str | None:
    m = re.search(r"\[([^\]]+)\]$", industry)
    return m.group(1) if m else None


def latest(rows: list[dict]) -> str:
    return max(r["REF_DATE"] for r in rows)


def by_geography(rows: list[dict], codes: set[str]) -> dict:
    """{geo: {"total": cad|None, "by_code": {code: cad|None}}} for the latest year."""
    year = latest(rows)
    out: dict = {}
    for r in rows:
        geo = geo_key(r["DGUID"])
        if r["REF_DATE"] != year or geo is None:
            continue
        assert r["SCALAR_FACTOR"] == "millions" and r["UOM"] == "Dollars", r["SCALAR_FACTOR"]
        v = None if r["VALUE"] == "" or r["STATUS"] in NULL else float(r["VALUE"])
        g = out.setdefault(geo, {"total": None, "by_code": {}})
        code = code_of(r["Industry"])
        if r["Industry"] == TOTAL:
            g["total"] = v
        elif code in codes:
            g["by_code"][code] = v
    return out


def checked(geos: dict, codes: list[str]) -> dict:
    """Millions to dollars, after checking that the first level adds up to the total.

    A geography may have no row for an industry (Nunavut has no crop and animal production):
    that industry is null for it and counts as nothing in the sum. A suppressed row is null and
    skips the check."""
    assert "nation" in geos and len(geos) == 14, sorted(geos)
    for geo, g in geos.items():
        assert set(g["by_code"]) <= set(codes), (geo, set(g["by_code"]) - set(codes))
        parts = list(g["by_code"].values())
        if g["total"] is not None and None not in parts:
            assert abs(sum(parts) - g["total"]) <= TOLERANCE, (geo, sum(parts), g["total"])
    cad = (lambda v: None if v is None else round(v * 1e6))
    return {geo: {"total": cad(g["total"]),
                  "by_code": {c: cad(g["by_code"].get(c)) for c in codes}}
            for geo, g in geos.items()}


def gdp_by_industry(text: str, meta_text: str) -> dict:
    industries = first_level(list(csv.reader(io.StringIO(meta_text))))
    rows = [r for r in csv.DictReader(io.StringIO(text)) if r.get("REF_DATE")]
    codes = [i["code"] for i in industries]
    geos = checked(by_geography(rows, set(codes)), codes)
    nation = geos.pop("nation")
    return {"year": int(latest(rows)), "industries": industries, "nation": nation,
            "provinces": geos}


class GdpIndustry(Source):
    info = SourceInfo(
        id="gdp_industry",
        title="Gross domestic product (GDP) at basic prices, by sector and industry, "
        "provincial and territorial (Table 36-10-0487-01)",
        publisher="Statistics Canada",
        homepage="https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=3610048701",
        license="Statistics Canada Open Licence",
        license_url="https://www.statcan.gc.ca/en/terms-conditions/open-licence",
        attribution="Adapted from Statistics Canada, Table 36-10-0487-01 Gross domestic product "
        "(GDP) at basic prices, by sector and industry, provincial and territorial, 2023. This "
        "does not constitute an endorsement by Statistics Canada of this product.",
        description="GDP at basic prices in current dollars for Canada and each province and "
        "territory, latest year, split into the table's own first level of industries "
        "(business-sector industries, owner-occupied dwellings, non-profit institutions "
        "serving households and government services), as published.",
        used_for=["GDP by industry (Economy advisor)"],
    )

    def fetch(self, force=False):
        self.download(URL, FILE, force=force, expect_binary=True)

    def process(self):
        with zipfile.ZipFile(self.raw_dir / FILE) as z:
            text = z.read(DATA).decode("utf-8-sig")
            meta = z.read(META).decode("utf-8-sig")
        out = gdp_by_industry(text, meta)
        print(f"    {len(out['industries'])} industries, {out['year']}, Canada "
              f"{out['nation']['total'] / 1e9:,.1f} B$")
        return {"vintage": f"GDP at basic prices by industry, {out['year']}", "_files": [FILE],
                **out}

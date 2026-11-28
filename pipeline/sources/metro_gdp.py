"""Table 36-10-0468-01: GDP at basic prices by census metropolitan area, with Canada and the
provinces and territories, current dollars (published in millions).

Only the latest year is kept. CMAs carry 2011-vintage DGUIDs whose last three digits are the CMA
code; Ottawa - Gatineau comes as an Ontario part and a Quebec part, which are added up. Each
province with a CMA also has a row "Non-census metropolitan areas, <province>" with a blank DGUID:
it is matched to the province by the province rows' own names in the same file. The row for
"Canadian territorial enclaves abroad" is not kept.
"""

import csv
import io
import zipfile

from ..core.source import Source, SourceInfo

URL = "https://www150.statcan.gc.ca/n1/tbl/csv/36100468-eng.zip"
FILE = "36100468-eng.zip"
NULL = {"..", "...", "x", "F"}
NON_CMA = "Non-census metropolitan areas, "


def gdp(text: str) -> dict:
    """{year, nation, provinces: {pruid: cad}, cmas: {cmauid: cad}, non_cma: {pruid: cad}} for
    the latest year."""
    rows = [r for r in csv.DictReader(io.StringIO(text)) if r.get("REF_DATE")]
    year = max(r["REF_DATE"] for r in rows)
    out: dict = {"year": int(year), "nation": None, "provinces": {}, "cmas": {}, "non_cma": {}}
    pruid = {r["GEO"]: r["DGUID"][9:] for r in rows if r["DGUID"][4:9] == "A0002"}
    for r in rows:
        assert r["SCALAR_FACTOR"] == "millions" and r["UOM"] == "Dollars", r["SCALAR_FACTOR"]
        if r["REF_DATE"] != year:
            continue
        v = None if r["VALUE"] == "" or r["STATUS"] in NULL else float(r["VALUE"]) * 1e6
        d = r["DGUID"]
        if r["GEO"].startswith(NON_CMA):
            out["non_cma"][pruid[r["GEO"][len(NON_CMA):]]] = v
        elif d.endswith("A000011124"):
            out["nation"] = v
        elif d[4:9] == "A0002":
            out["provinces"][d[9:]] = v
        elif d[4:9] in ("S0503", "S0505"):  # a CMA, or one provincial part of one
            had = out["cmas"].get(d[-3:], 0)
            out["cmas"][d[-3:]] = None if v is None or had is None else had + v
    return out


class MetroGdp(Source):
    info = SourceInfo(
        id="metro_gdp",
        title="Gross domestic product (GDP) at basic prices, by census metropolitan area "
        "(Table 36-10-0468-01)",
        publisher="Statistics Canada",
        homepage="https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=3610046801",
        license="Statistics Canada Open Licence",
        license_url="https://www.statcan.gc.ca/en/terms-conditions/open-licence",
        attribution="Adapted from Statistics Canada, Table 36-10-0468-01 Gross domestic product "
        "(GDP) at basic prices, by census metropolitan area (CMA), 2022. This does not constitute "
        "an endorsement by Statistics Canada of this product.",
        description="GDP at basic prices in current dollars for Canada, the provinces and "
        "territories and the 41 CMAs, latest year. None is published for census "
        "agglomerations: the map shows an estimate for them (method gdp_share, shared out from "
        "the province's GDP outside its CMAs), marked as one.",
        used_for=["Gold (GDP)"],
    )

    def fetch(self, force=False):
        self.download(URL, FILE, force=force)

    def process(self):
        with zipfile.ZipFile(self.raw_dir / FILE) as z:
            text = z.read("36100468.csv").decode("utf-8-sig")
        out = gdp(text)
        return {"vintage": f"GDP at basic prices, {out['year']}", "_files": [FILE], **out}

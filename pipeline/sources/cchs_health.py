"""Table 13-10-0972-01: health characteristics, two-year period estimates, by health region
(Canadian Community Health Survey, CCHS). Kept: the latest period, all ages 18 and over, both
sexes, the percent with its 95% confidence interval, for every indicator.

The unit is the health region (HRUID, 2023 boundaries), not the census division: the published
correspondence file is the separate source `health_regions_2023`. Nothing is converted here.
Percents are crude (not age-standardised). Who the survey leaves out is the table's own coverage
note, read from the zip's metadata file (`coverage`, the cube note naming the exclusions; process
fails without it). STATUS: "E" use with caution
(value kept), "F" too unreliable, "x" suppressed, ".." not available (value null); the status
is kept beside the value. Health region DGUIDs come as 2023A0007<hruid> or A0007<hruid>.

Interim:
    {"period": "2023/2024", "indicators": [{"id": slug, "name": str}],
     "coverage": {"table": "13-10-0972-01", "note": "4", "text": str},
     "nation": {id: cell}, "provinces": {pruid: {id: cell}},
     "regions": {hruid: {"name": str, "pruid": str, "values": {id: cell}}}}
where cell = {"pct": float|null, "low": float|null, "high": float|null, "status": str}.
"""

import csv
import io
import re
import zipfile

from ..core.source import Source, SourceInfo

URL = "https://www150.statcan.gc.ca/n1/tbl/csv/13100972-eng.zip"
FILE = "13100972-eng.zip"
MEMBER = "13100972.csv"
META = "13100972_MetaData.csv"
COVERAGE = "Excluded from the survey's coverage"  # how StatCan's coverage note names exclusions
NULL = {"x", "..", "...", "F"}
ADULTS = "Total, 18 years and over"
PARTS = {"Percent": "pct", "Low 95% confidence interval, percent": "low",
         "High 95% confidence interval, percent": "high"}


def slug(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "_", name.lower()).strip("_")


def place(out: dict, r: dict) -> dict:
    """The {indicator id: cell} dict of the row's geography, created on first use."""
    dguid = r["DGUID"]
    if dguid.endswith("A000011124"):
        return out["nation"]
    if len(dguid) == 11:  # 2021A0002<pruid>
        return out["provinces"].setdefault(dguid[-2:], {})
    assert "A0007" in dguid, dguid
    hruid = dguid[-4:]
    region = {"name": r["GEO"].rsplit(", ", 1)[0], "pruid": hruid[:2], "values": {}}
    return out["regions"].setdefault(hruid, region)["values"]


def coverage(meta: str) -> dict | None:
    """{"note": id, "text": note} of the table's own coverage note: the cube note (a note listed
    under "Cube Notes") that says who is excluded from the survey's coverage; None if none is."""
    rows = list(csv.reader(io.StringIO(meta)))
    cube = rows[1][rows[0].index("Cube Notes")].split(";")
    start = rows.index(["Note ID", "Note"])
    found = [{"note": r[0], "text": " ".join(r[1].split())} for r in rows[start + 1:]
             if len(r) > 1 and r[0] in cube and COVERAGE in r[1]]
    assert len(found) <= 1, found
    return found[0] if found else None


def health(rows) -> dict:
    """{period, indicators, nation, provinces, regions} from 13-10-0972 rows (dicts)."""
    by_period: dict = {}
    for r in rows:
        part = PARTS.get(r["Characteristics"])
        if part is None or r["Sex"] != "Both sexes" or r["Age group"] != ADULTS:
            continue
        out = by_period.setdefault(r["REF_DATE"], {"nation": {}, "provinces": {}, "regions": {},
                                                    "names": {}})
        ind = slug(r["Indicators"])
        out["names"][ind] = r["Indicators"]
        cell = place(out, r).setdefault(ind, {"pct": None, "low": None, "high": None,
                                             "status": ""})
        cell[part] = None if r["VALUE"] == "" or r["STATUS"] in NULL else float(r["VALUE"])
        if part == "pct":
            cell["status"] = r["STATUS"]
    period = max(by_period)
    out = by_period[period]
    names = out.pop("names")
    if len(out["provinces"]) != 13 or not out["regions"]:
        raise ValueError(f"{period}: {len(out['provinces'])} provinces, {len(out['regions'])} HRs")
    return {"period": period, "indicators": [{"id": k, "name": v} for k, v in names.items()],
            **out}


class CchsHealth(Source):
    info = SourceInfo(
        id="cchs_health",
        title="Health characteristics, two-year period estimates, by health region "
        "(Table 13-10-0972-01)",
        publisher="Statistics Canada",
        homepage="https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=1310097201",
        license="Statistics Canada Open Licence",
        license_url="https://www.statcan.gc.ca/en/terms-conditions/open-licence",
        attribution="Adapted from Statistics Canada, Table 13-10-0972-01 Health characteristics, "
        "two-year period estimates, by health region (2023 boundaries), 2023/2024. This does "
        "not constitute an endorsement by Statistics Canada of this product.",
        description="Share of adults reporting each health characteristic (perceived health "
        "and mental health, chronic conditions, smoking, drinking, life satisfaction ...) in "
        "each health region, from the Canadian Community Health Survey, latest two-year "
        "period, with 95% confidence intervals and quality flags.",
        used_for=["Health lenses by census division (through the health region file)"],
    )

    def fetch(self, force=False):
        self.download(URL, FILE, force=force)

    def process(self):
        with zipfile.ZipFile(self.raw_dir / FILE) as z:
            with z.open(MEMBER) as f:
                out = health(csv.DictReader(io.TextIOWrapper(f, encoding="utf-8-sig",
                                                             newline="")))
            note = coverage(z.read(META).decode("utf-8-sig"))
        if note is None:
            raise ValueError(f"{META}: no cube note on the survey's coverage")
        return {"vintage": f"CCHS {out['period']}", "_files": [FILE],
                "coverage": {"table": "13-10-0972-01", **note}, **out}

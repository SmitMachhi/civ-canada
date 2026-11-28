"""Table 13-10-0113-01 (inactive): health characteristics, two-year period estimates (Canadian
Community Health Survey, CCHS). Kept: "Has a regular healthcare provider", both sexes, total
12 years and over, the percent with its 95% confidence interval and the published number of
persons, for the latest period, for Canada, each province and territory and each health region.
The number ÷ the percent is the survey's population aged 12+ in the area; the builder compares it
with census populations to check that a region code still denotes the same area.

Health regions are on the boundaries the table publishes: the DGUID is 2015A0007<hruid>, or
2018A0007<hruid> for one Ontario unit (3575, Oxford Elgin St. Thomas, which replaced 3531
and 3552). Nothing is mapped to 2023 regions here. Rows marked TERMINATED "t" (3531, 3552)
are kept with `terminated: true`; in 2021/2022 they have no value. Prince Edward Island and
the three territories appear both as a province (2016A0002<pruid>) and as a one-region
health region (2015A0007<hruid>).

STATUS: "E" use with caution (value kept); "F" too unreliable, "x" suppressed, ".." not
available (value null). The status of the percent is kept. Percents are crude.

`coverage` is the table's own cube note on who the survey excludes, read from the metadata file
as for cchs_health; this table has none (its notes do not state the survey's coverage), so it is
null and the builder says so.

Interim:
    {"period": "2021/2022", "indicator": str, "coverage": {"table", "note", "text"} | null,
     "nation": cell, "provinces": {pruid: cell},
     "regions": {dguid: {"hruid", "name", "pruid", "terminated": bool, **cell}}}
where cell = {"pct": float|null, "low": float|null, "high": float|null, "status": str,
                 "persons": float|null}.
"""

import csv
import io
import zipfile

from ..core.source import Source, SourceInfo
from .cchs_health import coverage

URL = "https://www150.statcan.gc.ca/n1/tbl/csv/13100113-eng.zip"
FILE = "13100113-eng.zip"
MEMBER = "13100113.csv"
META = "13100113_MetaData.csv"
INDICATOR = "Has a regular healthcare provider"
NULL = {"x", "..", "...", "F"}
PARTS = {"Percent": "pct", "Low 95% confidence interval, percent": "low",
         "High 95% confidence interval, percent": "high", "Number of persons": "persons"}
KEEP = {"Indicators": INDICATOR, "Sex": "Both sexes", "Age group": "Total, 12 years and over"}


def place(out: dict, r: dict) -> dict:
    """The cell of the row's geography, created on first use."""
    dguid = r["DGUID"]
    if dguid.endswith("A000011124"):
        return out["nation"]
    if len(dguid) == 11:  # 2016A0002<pruid>
        return out["provinces"].setdefault(dguid[-2:], {})
    assert dguid[4:9] == "A0007" and len(dguid) == 13, dguid
    hruid = dguid[-4:]
    region = {"hruid": hruid, "name": r["GEO"].rsplit(", ", 1)[0].strip(),
              "pruid": hruid[:2], "terminated": r["TERMINATED"] == "t"}
    return out["regions"].setdefault(dguid, region)


def provider(rows) -> dict:
    """{period, indicator, nation, provinces, regions} from 13-10-0113 rows, latest period."""
    by_period: dict = {}
    for r in rows:
        part = PARTS.get(r["Characteristics"])
        if part is None or any(r[k] != v for k, v in KEEP.items()):
            continue
        out = by_period.setdefault(r["REF_DATE"], {"nation": {}, "provinces": {},
                                                    "regions": {}})
        cell = place(out, r)
        cell[part] = None if r["VALUE"] == "" or r["STATUS"] in NULL else float(r["VALUE"])
        if part == "pct":
            cell["status"] = r["STATUS"]
    period = max(by_period)
    return {"period": period, "indicator": INDICATOR, **by_period[period]}


class HealthProvider(Source):
    info = SourceInfo(
        id="health_provider",
        title="Health characteristics, two-year period estimates, inactive "
        "(Table 13-10-0113-01)",
        publisher="Statistics Canada",
        homepage="https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=1310011301",
        license="Statistics Canada Open Licence",
        license_url="https://www.statcan.gc.ca/en/terms-conditions/open-licence",
        attribution="Adapted from Statistics Canada, Table 13-10-0113-01 Health "
        "characteristics, two-year period estimates, 2021/2022. This does not constitute an "
        "endorsement by Statistics Canada of this product.",
        description="Share of people aged 12 and over who have a regular healthcare provider, "
        "in each province, territory and health region (2015 and 2018 boundaries), from the "
        "Canadian Community Health Survey 2021/2022, with 95% confidence intervals and quality "
        "flags. The table is no longer updated.",
        used_for=["Regular healthcare provider by health region"],
    )

    def fetch(self, force=False):
        self.download(URL, FILE, force=force)

    def process(self):
        with zipfile.ZipFile(self.raw_dir / FILE) as z:
            with z.open(MEMBER) as f:
                out = provider(csv.DictReader(io.TextIOWrapper(f, encoding="utf-8-sig",
                                                               newline="")))
            note = coverage(z.read(META).decode("utf-8-sig"))
        assert out["nation"] and len(out["provinces"]) == 13, sorted(out["provinces"])
        return {"vintage": f"CCHS {out['period']}", "_files": [FILE],
                "coverage": note and {"table": "13-10-0113-01", **note}, **out}

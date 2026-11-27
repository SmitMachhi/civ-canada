"""Table 37-10-0232-01: postsecondary enrolments by institution (PSIS), latest academic year.

The full table is 104 MB, so two filtered downloads are used. First the SDMX data of every
member of "Geography and institutions" (geography left open, so new institutions are never
missed); then StatCan's "download selected data" CSV for exactly those members, which carries
the names (the table viewer's public download link, not the documented WDS API; the SDMX code
list lacks two current institutions, so it cannot name them). Members whose last value is in an
earlier year (closed institutions) are not asked for. A combination with no row (University of
Toronto's `college`) is null, not 0. Kept: all students (every program, registration status,
student status, gender), total and "Doctoral or equivalent", by institution type (total,
university, college).

PSIS counts headcount on a snapshot date, not a 12-month unduplicated count. Each institution
is filed under a province: its name ends in ", <province>", which is matched to the province
rows of the same file to get the `pruid` (the last two digits of their DGUID; the territories
come as 2021A0001<pruid>, the provinces as 2021A0002<pruid>). "E" (use with caution) keeps the
value and lists the field under `caution`; a suppressed or missing value is null.

Interim:
    {"year": "2024/2025", "nation": {...}, "provinces": {pruid: {...}},
     "institutions": [{"id": member id, "name": str, "pruid": str, ...}]}
where {...} = {"total", "doctoral", "university", "college": int|null, "caution": [field]}.
"""

import csv
import io
import xml.etree.ElementTree as ET

from ..core.source import Source, SourceInfo

SDMX = ("https://www150.statcan.gc.ca/t1/wds/sdmx/statcan/rest/data/DF_37100232/"
        ".1.1.1.1.1.1?lastNObservations=1")
CSV = ("https://www150.statcan.gc.ca/t1/tbl1/en/dtl!downloadDbLoadingData-nonTraduit.action?"
       "pid=3710023201&latestN=1&startDate=&endDate=&csvLocale=en&selectedMembers="
       "%5B%5B{geos}%5D%2C%5B1%2C7%5D%2C%5B1%2C2%2C3%5D%2C%5B1%5D%2C%5B1%5D%2C%5B1%5D%2C%5B1%5D"
       "%5D&checkedLevels=")
MEMBERS, FILE = "members.xml", "37100232-selected.csv"
GENERIC = "{http://www.sdmx.org/resources/sdmxml/schemas/v2_1/data/generic}"
FIELDS = {("1", "1"): "total", ("7", "1"): "doctoral", ("1", "2"): "university",
          ("1", "3"): "college"}  # (ISCED member, institution type member) -> field
NULL = {"x", "..", "...", "F"}


def member_ids(xml: bytes) -> list[int]:
    """Geography member ids with a value in the latest year of the SDMX data (closed
    institutions have a last value in an earlier year and are left out)."""
    last = {}
    for s in ET.fromstring(xml).iter(GENERIC + "Series"):
        member = int(s.find(GENERIC + "SeriesKey")[0].get("value"))
        last[member] = max(o.get("value") for o in s.iter(GENERIC + "ObsDimension"))
    assert last, "no series in the SDMX data"
    year = max(last.values())
    return sorted(m for m, y in last.items() if y == year)


def enrolments(text: str) -> dict:
    """{year, nation, provinces, institutions} from the selected-data CSV."""
    geos: dict = {}
    year = None
    for r in csv.DictReader(io.StringIO(text)):
        member, isced, kind = r["COORDINATE"].split(".")[:3]
        field = FIELDS.get((isced, kind))
        if field is None:
            continue
        year = r["REF_DATE"]
        g = geos.setdefault(member, {"name": r["GEO"], "dguid": r["DGUID"], **dict.fromkeys(
            FIELDS.values()), "caution": []})
        suppressed = r["VALUE"] == "" or r["STATUS"] in NULL
        g[field] = None if suppressed else int(float(r["VALUE"]))
        if r["STATUS"] == "E":
            g["caution"].append(field)
    pruid = {g["name"]: g["dguid"][-2:] for g in geos.values() if len(g["dguid"]) == 11}
    out: dict = {"year": year, "nation": None, "provinces": {}, "institutions": []}
    for member, g in geos.items():
        dguid, name = g.pop("dguid"), g.pop("name")
        if dguid.endswith("11124"):
            out["nation"] = g
        elif dguid:  # 2021A0002<pruid>; the territories come as 2021A0001<pruid>
            out["provinces"][dguid[-2:]] = g
        else:
            short, province = name.rsplit(", ", 1)
            out["institutions"].append({"id": int(member), "name": short,
                                        "pruid": pruid[province], **g})
    out["institutions"].sort(key=lambda i: i["id"])
    return out


class PsisEnrolment(Source):
    info = SourceInfo(
        id="psis_enrolment",
        title="Postsecondary enrolments, by institution (Table 37-10-0232-01)",
        publisher="Statistics Canada",
        homepage="https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=3710023201",
        license="Statistics Canada Open Licence",
        license_url="https://www.statcan.gc.ca/en/terms-conditions/open-licence",
        attribution="Adapted from Statistics Canada, Table 37-10-0232-01 Postsecondary "
        "enrolments, by institution, 2024/2025. This does not constitute an "
        "endorsement by Statistics Canada of this product.",
        description="Students enrolled at each public college and university (Postsecondary "
        "Student Information System), all students and doctoral students, latest academic "
        "year. A headcount on a snapshot date.",
        used_for=["Wonders: research universities' names and enrolment (the ranking is by "
                  "research council awards)"],
    )

    def fetch(self, force=False):
        ids = member_ids(self.download(SDMX, MEMBERS, force=force).read_bytes())
        self.download(CSV.format(geos="%2C".join(map(str, ids))), FILE, force=force)

    def process(self):
        ids = member_ids((self.raw_dir / MEMBERS).read_bytes())
        text = (self.raw_dir / FILE).read_text(encoding="utf-8-sig")
        got = {int(r["COORDINATE"].split(".")[0]) for r in csv.DictReader(io.StringIO(text))}
        assert set(ids) <= got, f"members missing from the CSV: {sorted(set(ids) - got)}"
        out = enrolments(text)
        assert len(out["provinces"]) == 13, sorted(out["provinces"])
        return {"vintage": f"PSIS {out['year']}", "_files": [MEMBERS, FILE], **out}

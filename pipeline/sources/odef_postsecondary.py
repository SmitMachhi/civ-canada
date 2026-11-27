"""Open Database of Educational Facilities (ODEF) v2.1, Statistics Canada: the rows that offer
postsecondary education (ISCED level 4 or higher, column ISCED4Plus = 1).

The only open file with points for colleges and universities. Its postsecondary rows come from
Employment and Social Development Canada (a list of designated institutions, where an address
can be an admissions office) and from Quebec (school boards' adult and vocational centres,
CEGEPs, universities); some large universities are missing (the University of British Columbia
has no row) and about one in twenty has no point. There is no key shared with PSIS enrolments:
any join is by name. ".." and "..." (not available, not applicable) become null.

Interim:
    {"facilities": [{"id", "name", "type", "city", "pruid", "csduid", "cma": str|null,
                     "lat": float|null, "lon": float|null, "geo_source", "provider"}]}
"""

import csv
import io
import zipfile

from ..core.source import Source, SourceInfo

URL = "https://www150.statcan.gc.ca/n1/pub/37-26-0001/2022001/ODEF_v2.1.zip"
FILE = "ODEF_v2.1.zip"
MEMBER = "ODEF_v2.1_EN/ODEF_v2_1.csv"
NULL = {"", "..", "..."}


def text(value: str) -> str | None:
    return None if value in NULL else value


def coord(value: str) -> float | None:
    return None if value in NULL else float(value)


def facilities(rows) -> list[dict]:
    """Postsecondary rows of the ODEF CSV (dicts) as interim rows."""
    out = []
    for r in rows:
        if r["ISCED4Plus"] != "1":
            continue
        out.append({"id": r["Index"], "name": r["Facility_Name"], "type": text(r["Facility_Type"]),
                    "city": text(r["City"]), "pruid": text(r["PRUID"]),
                    "csduid": text(r["CSDUID"]), "cma": text(r["CMAUID"]),
                    "lat": coord(r["Latitude"]), "lon": coord(r["Longitude"]),
                    "geo_source": text(r["Geo_Source"]), "provider": text(r["Provider"])})
    if not out:
        raise ValueError("no postsecondary rows in ODEF")
    return out


class OdefPostsecondary(Source):
    info = SourceInfo(
        id="odef_postsecondary",
        title="The Open Database of Educational Facilities (ODEF), version 2.1: postsecondary",
        publisher="Statistics Canada",
        homepage="https://open.canada.ca/data/dataset/4dd64c98-b12a-49c7-be29-21c77d22b675",
        license="Open Government Licence – Canada",
        license_url="https://open.canada.ca/en/open-government-licence-canada",
        attribution="Contains information licensed under the Open Government Licence – Canada. "
        "The Open Database of Educational Facilities (ODEF), version 2.1, Statistics Canada.",
        description="Points of the facilities that offer postsecondary education (colleges, "
        "universities, CEGEPs, vocational centres), with their census subdivision. Some "
        "points are admissions offices and some universities are missing.",
        used_for=["Wonders: points of universities"],
    )

    def fetch(self, force=False):
        self.download(URL, FILE, force=force, expect_binary=True)

    def process(self):
        with zipfile.ZipFile(self.raw_dir / FILE) as z, z.open(MEMBER) as f:
            rows = csv.DictReader(io.TextIOWrapper(f, encoding="cp1252", newline=""))
            out = facilities(rows)
        return {"vintage": "ODEF v2.1 (2022)", "_files": [FILE], "facilities": out}

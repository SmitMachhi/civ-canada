"""Table 98-10-0002-01: population and dwelling counts, 2021 Census, for Canada, the provinces and
territories, census divisions and census subdivisions. A suppressed count (symbol "..") is null.
"""

import csv
import io
import zipfile

from ..core.source import Source, SourceInfo

URL = "https://www150.statcan.gc.ca/n1/tbl/csv/98100002-eng.zip"
FILE = "98100002-eng.zip"
MEMBER = "98100002.csv"
POP = "Population and dwelling counts (13): Population, 2021 [1]"
LEVELS = {"2021A0000": "nation", "2021A0002": "provinces", "2021A0003": "divisions",
          "2021A0005": "csds"}  # DGUID prefix -> key; the code follows the prefix


def counts(text: str) -> dict:
    """{nation: int|None, provinces|divisions|csds: {code: int|None}, names: {csduid: name}}."""
    out: dict = {"nation": None, "provinces": {}, "divisions": {}, "csds": {}, "names": {}}
    rows = csv.reader(io.StringIO(text))
    header = next(rows)
    at = header.index(POP)
    for row in rows:
        if not row:  # the file ends with blank lines
            continue
        dguid = row[2]
        level = LEVELS.get(dguid[:9])
        if level is None:
            continue
        pop = int(row[at]) if row[at] else None  # empty value with the ".." symbol: suppressed
        if level == "nation":
            out["nation"] = pop
            continue
        code = dguid[9:]
        out[level][code] = pop
        if level == "csds":
            out["names"][code] = row[1]
    return out


class CensusPopulation(Source):
    info = SourceInfo(
        id="census_population",
        title="Population and dwelling counts, 2021 Census (Table 98-10-0002-01)",
        publisher="Statistics Canada",
        homepage="https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=9810000201",
        license="Statistics Canada Open Licence",
        license_url="https://www.statcan.gc.ca/en/terms-conditions/open-licence",
        attribution="Adapted from Statistics Canada, Table 98-10-0002-01 Population and dwelling "
        "counts: Canada and census subdivisions (municipalities), 2021 Census. This does not "
        "constitute an endorsement by Statistics Canada of this product.",
        description="2021 Census population of Canada, each province and territory, census "
        "division and census subdivision. Suppressed counts are left out (null), never 0.",
        used_for=["Population density lens", "Principal census subdivision of each city"],
    )

    def fetch(self, force=False):
        self.download(URL, FILE, force=force, expect_binary=True)

    def process(self):
        with zipfile.ZipFile(self.raw_dir / FILE) as z:
            text = z.read(MEMBER).decode("utf-8-sig")
        return {"vintage": "2021 Census", "_files": [FILE], **counts(text)}

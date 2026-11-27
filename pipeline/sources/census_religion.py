"""Table 98-10-0354-01: religion by gender and age, census divisions, 2021 Census (25% sample
data), for Canada, the provinces and territories and the census divisions (the census
subdivision rows are left out). Kept: all ages, all genders, counts (not the percentage rows).

Religion here is what residents of private households report, randomly rounded to multiples of
5, so parts may not add to totals exactly. It is not membership of a congregation. The groups
nest: "christian" is the sum of the 15 groups that follow it (christian_n_o_s to
other_christian_and_christian_related_traditions); the other 8 sit beside it. A suppressed
value is null.

Interim:
    {"groups": [{"id": slug, "name": str}],          # the 25 columns in the file's order
     "nation": {slug: int|null}, "provinces": {pruid: {...}}, "divisions": {cduid: {...}}}
"""

import csv
import io
import re
import zipfile

from ..core.source import Source, SourceInfo

URL = "https://www150.statcan.gc.ca/n1/tbl/csv/98100354-eng.zip"
FILE = "98100354-eng.zip"
MEMBER = "98100354.csv"
PREFIX = "Religion (25):"
NULL = {"x", "..", "...", "F"}
LEVELS = {"A0000": "nation", "A0002": "provinces", "A0003": "divisions"}


def slug(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "_", name.lower()).strip("_")


def religion(rows) -> dict:
    """{groups, nation, provinces, divisions} from 98-10-0354 csv rows (lists, header first)."""
    header = next(rows)
    cols = [(i, re.sub(r"\[\d+\]$", "", h[len(PREFIX):])) for i, h in enumerate(header)
            if h.startswith(PREFIX)]
    groups = [{"id": "total" if n.startswith("Total") else slug(n), "name": n} for _, n in cols]
    out: dict = {"groups": groups, "nation": None, "provinces": {}, "divisions": {}}
    for row in rows:
        if not row or row[3] != "Total - Age" or row[4] != "Total - Gender":
            continue
        level = LEVELS.get(row[2][4:9])
        if level is None or row[5] != "2021 Counts":
            continue
        cell = {g["id"]: None if row[i] == "" or row[i + 1] in NULL else int(row[i])
                for g, (i, _) in zip(groups, cols)}
        if level == "nation":
            out["nation"] = cell
        else:
            out[level][row[2][9:]] = cell
    if len(out["provinces"]) != 13 or not out["divisions"]:
        raise ValueError(f"{len(out['provinces'])} provinces, {len(out['divisions'])} divisions")
    return out


class CensusReligion(Source):
    info = SourceInfo(
        id="census_religion",
        title="Religion by gender and age: Census divisions, 2021 Census (Table 98-10-0354-01)",
        publisher="Statistics Canada",
        homepage="https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=9810035401",
        license="Statistics Canada Open Licence",
        license_url="https://www.statcan.gc.ca/en/terms-conditions/open-licence",
        attribution="Adapted from Statistics Canada, Table 98-10-0354-01 Religion by gender and "
        "age: Census divisions, 2021 Census. This does not constitute an endorsement by "
        "Statistics Canada of this product.",
        description="Residents by religion they report (9 groups, Christian split in 15, and "
        "no religion), 2021 Census, for Canada, each province and territory and each census "
        "division. "
        "Counts are randomly rounded to multiples of 5.",
        used_for=["Faith lens by census division"],
    )

    def fetch(self, force=False):
        self.download(URL, FILE, force=force, expect_binary=True)

    def process(self):
        with zipfile.ZipFile(self.raw_dir / FILE) as z, z.open(MEMBER) as f:
            out = religion(csv.reader(io.TextIOWrapper(f, encoding="utf-8-sig", newline="")))
        return {"vintage": "2021 Census", "_files": [FILE], **out}

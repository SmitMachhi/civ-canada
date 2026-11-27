"""Table 98-10-0141-01: currently serving military service status, 2021 Census, for Canada, the
provinces and territories and every CMA and CA (whole areas; the table has no provincial parts).

"Currently serving" is the Regular Force or the Primary Reserve Force, by place of residence, of
persons aged 17 and over in private households (100% data). Cadets, COATS and the Canadian Rangers
are not counted. There is no split by Regular and Reserve, by service or by base.

Interim (all genders, all ages):
    {"nation": {"serving": int|null, "persons_17plus": int|null},
     "provinces": {pruid: {...same...}}, "cmas": {cmauid: {...same...}}}
A suppressed or unavailable value (an empty cell, or a symbol such as "x" or "..") is null.
"""

import csv
import io
import zipfile

from ..core.source import Source, SourceInfo

URL = "https://www150.statcan.gc.ca/n1/tbl/csv/98100141-eng.zip"
FILE = "98100141-eng.zip"
MEMBER = "98100141.csv"
STATUS = "Currently serving military service status (3):"
TOTAL = STATUS + "Total - Currently serving military service status[1]"
SERVING = STATUS + "Currently serving member[2]"
NULL = {"x", "..", "...", "F"}


def number(value: str, symbol: str) -> int | None:
    """A count, or None when the cell is empty or carries a suppression symbol."""
    return None if value == "" or symbol in NULL else int(value)


def serving(text: str) -> dict:
    """{nation, provinces: {pruid: ...}, cmas: {cmauid: ...}} for all genders and all ages."""
    rows = csv.reader(io.StringIO(text))
    header = next(rows)
    total_at, serving_at = header.index(TOTAL), header.index(SERVING)
    out: dict = {"nation": None, "provinces": {}, "cmas": {}}
    for row in rows:
        if not row or row[3] != "Total - Gender" or row[4] != "Total - Age":
            continue
        cell = {"serving": number(row[serving_at], row[serving_at + 1]),
                "persons_17plus": number(row[total_at], row[total_at + 1])}
        level, code = row[2][4:9], row[2][9:]
        if level == "A0000":
            out["nation"] = cell
        elif level == "A0002":
            out["provinces"][code] = cell
        elif level in ("S0503", "S0504"):
            out["cmas"][code] = cell
        else:
            raise ValueError(f"unexpected geography {row[2]} {row[1]}")
    if out["nation"] is None or len(out["provinces"]) != 13:
        raise ValueError(f"expected Canada and 13 provinces, got {len(out['provinces'])}")
    return out


class CensusMilitary(Source):
    info = SourceInfo(
        id="census_military",
        title="Currently serving military service status, age and gender, 2021 Census "
        "(Table 98-10-0141-01)",
        publisher="Statistics Canada",
        homepage="https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=9810014101",
        license="Statistics Canada Open Licence",
        license_url="https://www.statcan.gc.ca/en/terms-conditions/open-licence",
        attribution="Adapted from Statistics Canada, Table 98-10-0141-01 Currently serving "
        "military service status, age and gender: Canada, provinces and territories, census "
        "metropolitan areas and census agglomerations, 2021 Census. This does not constitute "
        "an endorsement by Statistics Canada of this product.",
        description="Residents aged 17 and over in private households who were serving in the "
        "Regular Force or the Primary Reserve Force on Census day 2021, by province or "
        "territory and by CMA or CA of residence. Not by base, not by service.",
        used_for=["Military personnel by province", "Encampment rule for cities"],
    )

    def fetch(self, force=False):
        self.download(URL, FILE, force=force, expect_binary=True)

    def process(self):
        with zipfile.ZipFile(self.raw_dir / FILE) as z:
            text = z.read(MEMBER).decode("utf-8-sig")
        return {"vintage": "2021 Census", "_files": [FILE], **serving(text)}

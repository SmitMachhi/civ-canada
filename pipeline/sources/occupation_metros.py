"""Table 98-10-0449-01, 2021 Census: employed people by occupation (NOC 2021) for Canada, the
provinces and territories and the 152 CMAs and CAs.

One filtered download: all levels of education, all ages, total gender, Employed, and the NOC
members in MEMBERS: the 10 broad categories (1-digit) and their 45 major groups (2-digit). A
major group's second digit is its TEER, so TEER 0 (the 2-digit groups ending in 0, plus "00") are
the management occupations.

Interim shape:
    {"year": 2021, "universe": str, "occupations": {code: title},  # "all", "0", "00", "21", ...
     "nation": {code: int | null}, "provinces": {pruid: {...}},
     "cities": {cmauid: {...}}, "parts": {code: {...}}}
Absent counts are 0 (an area must have its all-occupations row); suppressed values are null.
"""

import re

from ..core.source import Source, SourceInfo
from .census_sums import check_sums, code_groups
from .industry_divisions import count_areas, cube_rows, cube_url
from .industry_metros import LEVELS

FILE = "98100449.csv"
OCCUPATION = "Occupation - Unit group"
MEMBERS = [3, 4, 5, 10, 11, 25, 38, 63, 77, 105, 106, 112, 164, 202, 203, 207, 235, 260, 268,
           269, 285, 321, 334, 346, 354, 358, 359, 365, 381, 395, 414, 418, 422, 423, 434, 454,
           471, 501, 527, 528, 537, 612, 641, 655, 671, 672, 680, 690, 700, 711, 725, 726, 731,
           750, 759, 810]  # "All occupations" + the 1- and 2-digit NOC members (table metadata)


def occupation_key(row: dict) -> tuple[str, str]:
    name = next(v for k, v in row.items() if k.startswith(OCCUPATION))
    if name == "All occupations":
        return "all", name
    m = re.match(r"(\d{1,2}) (.+)", name)
    assert m, f"unexpected occupation member {name!r}"
    return m.group(1), m.group(2)


class OccupationMetros(Source):
    info = SourceInfo(
        id="occupation_metros",
        title="Occupation unit group by labour force status, highest level of education, age "
        "and gender: CMAs and CAs, 2021 Census (Table 98-10-0449-01)",
        publisher="Statistics Canada",
        homepage="https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=9810044901",
        license="Statistics Canada Open Licence",
        license_url="https://www.statcan.gc.ca/en/terms-conditions/open-licence",
        attribution="Adapted from Statistics Canada, Table 98-10-0449-01 Occupation unit group "
        "by labour force status, highest level of education, age and gender: Canada, "
        "provinces and territories, census metropolitan areas and census agglomerations with "
        "parts, 2021 Census. This does not constitute an endorsement by Statistics Canada of "
        "this product.",
        description="Employed people aged 15 and over by occupation (NOC 2021: 10 broad "
        "categories and 45 major groups, whose second digit is the TEER level; TEER 0 is "
        "management) for Canada, each province and territory and each CMA and CA, May 2021, "
        "by place of residence. 25% sample, rounded to 5.",
        used_for=["City View citizens (workforce)"],
    )

    def fetch(self, force=False):
        members = [range(1, 175), [1], [1], [1], MEMBERS, [2]]
        self.download(cube_url("98100449", members), FILE, force=force)
        try:
            self.areas()
        except (ValueError, KeyError, AssertionError):
            self.discard(FILE)
            raise

    def areas(self) -> tuple[dict, dict]:
        rows = cube_rows((self.raw_dir / FILE).read_text(encoding="utf-8"))
        titles, out = count_areas(rows, LEVELS, occupation_key, "all")
        if len(out["cities"]) != 152 or len(titles) != len(MEMBERS):
            raise ValueError(f"98-10-0449: {len(out['cities'])} CMAs and CAs (expected 152), "
                             f"{len(titles)} occupations (expected {len(MEMBERS)})")
        check_sums("98-10-0449", out, code_groups(titles))
        return titles, out

    def process(self):
        titles, out = self.areas()
        return {"vintage": "2021 Census", "year": 2021, "_files": [FILE],
                "universe": "Employed, aged 15+, by place of residence", "occupations": titles,
                "nation": out["nation"]["11124"], "provinces": out["provinces"],
                "cities": out["cities"], "parts": out["parts"]}

"""Table 98-10-0020-01, 2021 Census: population by age in single years, with average and median
age, for Canada, the provinces and territories and the 152 CMAs and CAs.

One filtered download: census year 2021, the 128 age members (total, 5-year groups, single years
0 to 99, 100 and over, average age, median age), total gender.

Interim shape:
    {"year": 2021, "ages": [label],                   # count members in table order
     "nation": area, "provinces": {pruid: area}, "cities": {cmauid: area}, "parts": {...}}
    area = {"counts": {label: int | null}, "average_age": float | null, "median_age": float | null}
Absent counts are 0 (an area must have its total row); an absent average or median is null.
"""

from ..core.source import Source, SourceInfo
from .industry_divisions import count_areas, cube_rows, cube_url
from .industry_metros import LEVELS

FILE = "98100020.csv"
AGE = "Age (in single years)"
STATS = {"Average age": "average_age", "Median age": "median_age"}


def age_label(row: dict) -> str:
    return next(v for k, v in row.items() if k.startswith(AGE))


def by_area(rows: list[dict]) -> tuple[list, dict]:
    def count_key(row):
        label = age_label(row)
        return None if label in STATS else (label, label)

    titles, counts = count_areas(rows, LEVELS, count_key, "Total - Age")
    out = {lv: {c: {"counts": v, **{s: None for s in STATS.values()}} for c, v in areas.items()}
           for lv, areas in counts.items()}
    for row in rows:
        stat, level = STATS.get(age_label(row)), LEVELS.get(row["DGUID"][:9])
        if stat and level and row["DGUID"][9:] in out[level]:
            out[level][row["DGUID"][9:]][stat] = row["value"]
    return list(titles), out


class AgeMetros(Source):
    info = SourceInfo(
        id="age_metros",
        title="Age (in single years), average age and median age and gender: CMAs and CAs, "
        "2021 Census (Table 98-10-0020-01)",
        publisher="Statistics Canada",
        homepage="https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=9810002001",
        license="Statistics Canada Open Licence",
        license_url="https://www.statcan.gc.ca/en/terms-conditions/open-licence",
        attribution="Adapted from Statistics Canada, Table 98-10-0020-01 Age (in single years), "
        "average age and median age and gender: Canada, provinces and territories, census "
        "metropolitan areas and census agglomerations with parts, 2021 Census. This does not "
        "constitute an endorsement by Statistics Canada of this product.",
        description="Population by single year of age (so children under 18 can be counted "
        "exactly), with average and median age, for Canada, each province and territory and "
        "each CMA and CA, May 2021. 100% data, rounded to 5.",
        used_for=["City View citizens (age)"],
    )

    def fetch(self, force=False):
        members = [range(1, 175), [1], range(1, 129), [1]]
        self.download(cube_url("98100020", members), FILE, force=force, expect_binary=True)
        try:
            self.areas()
        except (ValueError, KeyError, AssertionError):
            self.discard(FILE)
            raise

    def areas(self) -> tuple[list, dict]:
        ages, out = by_area(cube_rows((self.raw_dir / FILE).read_text(encoding="utf-8")))
        if len(out["cities"]) != 152 or len(ages) != 126:
            raise ValueError(f"98-10-0020: {len(out['cities'])} CMAs and CAs (expected 152), "
                             f"{len(ages)} age members (expected 126)")
        return ages, out

    def process(self):
        ages, out = self.areas()
        return {"vintage": "2021 Census", "year": 2021, "_files": [FILE], "ages": ages,
                "nation": out["nation"]["11124"], "provinces": out["provinces"],
                "cities": out["cities"], "parts": out["parts"]}

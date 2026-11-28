"""Table 98-10-0387-01, 2021 Census: highest certificate, diploma or degree for Canada, the
provinces and territories and the 293 census divisions.

One filtered download: Count, ages 25 to 64 and 65 and over (together: adults 25 and over, the
upstream universe), total gender, the 16 certificate members. The geography is picked by
hierarchy level (no subdivisions).

Interim shape:
    {"year": 2021, "ages": [label], "levels": [label],     # certificate members in table order
     "nation": area, "provinces": {pruid: area}, "divisions": {cduid: area}}
    area = {age: {level: int | null}}
Absent counts are 0 (each age needs its total row); suppressed values are null.
"""

from ..core.source import Source, SourceInfo
from .census_sums import check_sums
from .industry_divisions import LEVELS, count_areas, cube_rows, cube_url

FILE = "98100387.csv"
AGES = ["25 to 64 years", "65 years and over"]
TOTAL = "Total - Highest certificate, diploma or degree"
POST, BELOW = "Postsecondary certificate, diploma or degree", \
    "Postsecondary certificate or diploma below bachelor level"
TRADES, DEGREE = "Apprenticeship or trades certificate or diploma", "Bachelor's degree or higher"
BELOW_PARTS = [TRADES, "College, CEGEP or other non-university certificate or diploma",
               "University certificate or diploma below bachelor level"]
GROUPS = {  # the table's hierarchy, parent -> direct children (98-10-0384 has no BELOW row)
    TOTAL: ["No certificate, diploma or degree",
            "High (secondary) school diploma or equivalency certificate", POST],
    TRADES: ["Non-apprenticeship trades certificate or diploma", "Apprenticeship certificate"],
    DEGREE: ["Bachelor's degree", "University certificate or diploma above bachelor level",
             "Degree in medicine, dentistry, veterinary medicine or optometry",
             "Master's degree", "Earned doctorate"],
}


def check_levels(table: str, labels: list, out: dict) -> None:
    """Every certificate parent against its children, per area and age (census_sums)."""
    post = [BELOW, DEGREE] if BELOW in labels else [*BELOW_PARTS, DEGREE]
    groups = {**GROUPS, POST: post, **({BELOW: BELOW_PARTS} if BELOW in labels else {})}
    flat = {lv: {f"{code} {age}": counts for code, area in areas.items()
                 for age, counts in area.items()} for lv, areas in out.items()}
    check_sums(table, flat, groups)


def by_area(rows: list[dict], levels: dict) -> tuple[list, dict]:
    """(certificate labels, {level: {code: {age: {certificate: count}}}})."""
    age = next(k for k in rows[0] if k.startswith("Age"))
    cert = next(k for k in rows[0] if k.startswith("Highest certificate"))
    labels = list(dict.fromkeys(r[cert].replace("’", "'") for r in rows))

    def key(row):
        k = row[age] + "|" + row[cert].replace("’", "'")
        return k, k

    out = {}
    for a in AGES:
        _, flat = count_areas([r for r in rows if r[age] == a], levels, key, a + "|" + TOTAL)
        for level, areas in flat.items():
            for code, vals in areas.items():
                area = out.setdefault(level, {}).setdefault(code, {})
                area[a] = {lb: vals.get(a + "|" + lb, 0) for lb in labels}
    for areas in out.values():
        for code, area in areas.items():
            assert list(area) == AGES, f"area {code} lacks an age group"
    return labels, out


class EducationDivisions(Source):
    info = SourceInfo(
        id="education_divisions",
        title="Highest level of education by geography: census divisions, 2021 Census (Table "
        "98-10-0387-01)",
        publisher="Statistics Canada",
        homepage="https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=9810038701",
        license="Statistics Canada Open Licence",
        license_url="https://www.statcan.gc.ca/en/terms-conditions/open-licence",
        attribution="Adapted from Statistics Canada, Table 98-10-0387-01 Highest level of "
        "education by geography: Census divisions, 2021 Census. This does not constitute an "
        "endorsement by Statistics Canada of this product.",
        description="People aged 25 to 64 and 65 and over in private households by highest "
        "certificate, diploma or degree (none, high school, apprenticeship or trades, "
        "college, university below bachelor, bachelor's, above bachelor, medicine, master's, "
        "doctorate) for Canada, each province and territory and each census division, 2021. "
        "25% sample, rounded to 5.",
        used_for=["Degrees lens", "Divisions table"],
    )

    def fetch(self, force=False):
        members = [[1], [4], [5, 13], [1], range(1, 17)]
        self.download(cube_url("98100387", members, "0D1,0D2,0D3"), FILE, force=force)
        try:
            self.areas()
        except (ValueError, KeyError, AssertionError):
            self.discard(FILE)
            raise

    def areas(self) -> tuple[list, dict]:
        labels, out = by_area(cube_rows((self.raw_dir / FILE).read_text(encoding="utf-8")),
                              LEVELS)
        if len(out["divisions"]) != 293 or len(labels) != 16:
            raise ValueError(f"98-10-0387: {len(out['divisions'])} divisions (expected 293), "
                             f"{len(labels)} certificate levels (expected 16)")
        check_levels("98-10-0387", labels, out)
        return labels, out

    def process(self):
        labels, out = self.areas()
        return {"vintage": "2021 Census", "year": 2021, "_files": [FILE], "ages": AGES,
                "levels": labels, "nation": out["nation"]["11124"],
                "provinces": out["provinces"], "divisions": out["divisions"]}

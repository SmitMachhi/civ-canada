"""Table 98-10-0302-01, 2021 Census: population by place of birth (each province and territory,
or outside Canada) for Canada, the provinces and territories and the 41 CMAs. The table has no
CAs: for them only immigrant status is published (see profile_citizens).

One filtered download: all citizenships, all ages, total gender, Count, all immigrant statuses,
and the place-of-birth members Total, Inside Canada, the 13 provinces and territories, Outside
Canada. "Outside Canada" includes Canadian citizens by birth born abroad (there is no separate
"native born abroad" group, unlike the ACS).

Interim shape:
    {"year": 2021, "places": [label],
     "nation": area, "provinces": {pruid: area}, "cities": {cmauid: area}, "parts": {...}}
    area = {place: int | null}
Absent counts are 0 (an area must have its total row); suppressed values are null.
"""

from ..core.source import Source, SourceInfo
from .industry_divisions import count_areas, cube_rows, cube_url
from .industry_metros import LEVELS

FILE = "98100302.csv"
PLACE = "Place of birth"


def place_key(row: dict) -> tuple[str, str]:
    name = next(v for k, v in row.items() if k.startswith(PLACE))
    name = "Total - Place of birth" if name.startswith("Total") else name  # the dash varies
    return name, name


class BirthplaceMetros(Source):
    info = SourceInfo(
        id="birthplace_metros",
        title="Immigrant status and period of immigration by place of birth and citizenship: "
        "CMAs, 2021 Census (Table 98-10-0302-01)",
        publisher="Statistics Canada",
        homepage="https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=9810030201",
        license="Statistics Canada Open Licence",
        license_url="https://www.statcan.gc.ca/en/terms-conditions/open-licence",
        attribution="Adapted from Statistics Canada, Table 98-10-0302-01 Immigrant status and "
        "period of immigration by place of birth and citizenship: Canada, provinces and "
        "territories and census metropolitan areas with parts, 2021 Census. This does not "
        "constitute an endorsement by Statistics Canada of this product.",
        description="People in private households by place of birth: each province and "
        "territory of Canada, or outside Canada, for Canada, each province and territory and "
        "each of the 41 CMAs (no CAs), 2021. 25% sample, rounded to 5.",
        used_for=["City View citizens (place of birth)"],
    )

    def fetch(self, force=False):
        members = [range(1, 58), [1], [1], [1], [1], range(1, 17), [1]]
        self.download(cube_url("98100302", members), FILE, force=force, expect_binary=True)
        try:
            self.areas()
        except (ValueError, KeyError, AssertionError):
            self.discard(FILE)
            raise

    def areas(self) -> tuple[dict, dict]:
        rows = cube_rows((self.raw_dir / FILE).read_text(encoding="utf-8"))
        places, out = count_areas(rows, LEVELS, place_key, "Total - Place of birth")
        if len(out["cities"]) != 41 or len(places) != 16:
            raise ValueError(f"98-10-0302: {len(out['cities'])} CMAs (expected 41), "
                             f"{len(places)} places of birth (expected 16)")
        return places, out

    def process(self):
        places, out = self.areas()
        return {"vintage": "2021 Census", "year": 2021, "_files": [FILE],
                "places": list(places), "nation": out["nation"]["11124"],
                "provinces": out["provinces"], "cities": out["cities"], "parts": out["parts"]}

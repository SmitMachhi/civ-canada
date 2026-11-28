"""Table 98-10-0384-01, 2021 Census: highest certificate, diploma or degree for Canada, the
provinces and territories and the 152 CMAs and CAs (no provincial parts in this table).

One filtered download: Count, ages 25 to 64 and 65 and over (together: adults 25 and over),
total gender, the 15 certificate members, census year 2021.

Interim shape (rules as education_divisions):
    {"year": 2021, "ages": [label], "levels": [label],
     "nation": area, "provinces": {pruid: area}, "cities": {cmauid: area}}
    area = {age: {level: int | null}}
"""

from ..core.source import Source, SourceInfo
from .education_divisions import AGES, by_area, check_levels
from .industry_divisions import cube_rows, cube_url
from .industry_metros import LEVELS

FILE = "98100384.csv"


class EducationMetros(Source):
    info = SourceInfo(
        id="education_metros",
        title="Highest level of education by census year: CMAs and CAs, 2021 Census (Table "
        "98-10-0384-01)",
        publisher="Statistics Canada",
        homepage="https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=9810038401",
        license="Statistics Canada Open Licence",
        license_url="https://www.statcan.gc.ca/en/terms-conditions/open-licence",
        attribution="Adapted from Statistics Canada, Table 98-10-0384-01 Highest level of "
        "education by census year: Canada, provinces and territories, census metropolitan "
        "areas and census agglomerations, 2021 Census. This does not constitute an "
        "endorsement by Statistics Canada of this product.",
        description="People aged 25 to 64 and 65 and over in private households by highest "
        "certificate, diploma or degree for Canada, each province and territory and each CMA "
        "and CA, 2021. 25% sample, rounded to 5.",
        used_for=["City View citizens (education)"],
    )

    def fetch(self, force=False):
        members = [range(1, 167), [2], [5, 13], [1], range(1, 16), [1]]
        self.download(cube_url("98100384", members), FILE, force=force)
        try:
            self.areas()
        except (ValueError, KeyError, AssertionError):
            self.discard(FILE)
            raise

    def areas(self) -> tuple[list, dict]:
        labels, out = by_area(cube_rows((self.raw_dir / FILE).read_text(encoding="utf-8")),
                              LEVELS)
        if len(out["cities"]) != 152 or len(labels) != 15:
            raise ValueError(f"98-10-0384: {len(out['cities'])} CMAs and CAs (expected 152), "
                             f"{len(labels)} certificate levels (expected 15)")
        check_levels("98-10-0384", labels, out)
        return labels, out

    def process(self):
        labels, out = self.areas()
        return {"vintage": "2021 Census", "year": 2021, "_files": [FILE], "ages": AGES,
                "levels": labels, "nation": out["nation"]["11124"],
                "provinces": out["provinces"], "cities": out["cities"]}

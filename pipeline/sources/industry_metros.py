"""Table 98-10-0448-01, 2021 Census: employed people by industry (NAICS 2017, 428 members down to
4-digit groups) for Canada, the provinces and territories and the 152 CMAs and CAs.

People are counted where they live, not where they work. One filtered download: Employed, all
ages, total gender, Count, all 428 industries, all classes of worker, all 174 geographies.

Interim shape (parsing rules as industry_divisions):
    {"year": 2021, "universe": str, "industries": {code: title},
     "nation": {code: int | null}, "provinces": {pruid: {...}},
     "cities": {cmauid: {...}},    # 41 CMAs + 111 CAs, keyed like cities.json `id`
     "parts": {code: {...}}}       # provincial parts of Ottawa - Gatineau, Campbellton,
                                   # Hawkesbury, Lloydminster (DGUID S0505/S0506 + code)
"""

from ..core.source import Source, SourceInfo
from .census_sums import check_sums, code_groups
from .industry_divisions import by_area, cube_rows, cube_url

FILE = "98100448.csv"
LEVELS = {"2021A0000": "nation", "2021A0002": "provinces", "2021S0503": "cities",
          "2021S0504": "cities", "2021S0505": "parts", "2021S0506": "parts"}


class IndustryMetros(Source):
    info = SourceInfo(
        id="industry_metros",
        title="Industry groups by class of worker including job permanency, labour force "
        "status, age and gender: CMAs and CAs, 2021 Census (Table 98-10-0448-01)",
        publisher="Statistics Canada",
        homepage="https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=9810044801",
        license="Statistics Canada Open Licence",
        license_url="https://www.statcan.gc.ca/en/terms-conditions/open-licence",
        attribution="Adapted from Statistics Canada, Table 98-10-0448-01 Industry groups by "
        "class of worker including job permanency, labour force status, age and gender: "
        "Canada, provinces and territories, census metropolitan areas and census "
        "agglomerations with parts, 2021 Census. This does not constitute an endorsement by "
        "Statistics Canada of this product.",
        description="Employed people aged 15 and over by industry (NAICS 2017 sectors, "
        "subsectors and 4-digit groups) for Canada, each province and territory and each "
        "CMA and CA, May 2021. People are counted where they live, not where they work; "
        "self-employed and armed forces included; 25% sample, rounded to 5.",
        used_for=["Districts and city types (location quotients)"],
    )

    def fetch(self, force=False):
        members = [range(1, 175), [2], [1], [1], [1], range(1, 429), [1]]
        self.download(cube_url("98100448", members), FILE, force=force)
        try:
            self.areas()
        except (ValueError, KeyError, AssertionError):
            self.discard(FILE)
            raise

    def areas(self) -> tuple[dict, dict]:
        titles, out = by_area(cube_rows((self.raw_dir / FILE).read_text(encoding="utf-8")),
                              LEVELS)
        if len(out["cities"]) != 152 or len(out["provinces"]) != 13 or len(titles) < 400:
            raise ValueError("98-10-0448: expected 152 CMAs and CAs, 13 provinces, 400+ "
                             "industries")
        check_sums("98-10-0448", out, code_groups(titles))
        return titles, out

    def process(self):
        titles, out = self.areas()
        return {"vintage": "2021 Census", "year": 2021, "_files": [FILE],
                "universe": "Employed, aged 15+, by place of residence", "industries": titles,
                "nation": out["nation"]["11124"], "provinces": out["provinces"],
                "cities": dict(sorted(out["cities"].items())),
                "parts": dict(sorted(out["parts"].items()))}

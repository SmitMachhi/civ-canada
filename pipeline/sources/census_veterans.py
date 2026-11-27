"""Table 98-10-0142-01: military service status of persons aged 17 and over in private households,
2021 Census (25% sample), for Canada, the provinces and territories and every CMA and CA (whole
areas; the provincial parts of the four CMAs and CAs that cross a border are skipped). The table
has no census division or subdivision level.

A veteran is a person who has served in the Canadian Armed Forces (Regular Force or Primary
Reserve) and is no longer serving, counted where they live. One filtered download: every
geography, the totals of religion, generation status, age, gender and visible minority, Count,
and the four military service statuses.

Interim:
    {"nation": {"veterans": int|null, "persons_17plus": int|null},
     "provinces": {pruid: {...same...}}, "cmas": {cmauid: {...same...}}}
A suppressed or unavailable value (an empty cell, or a symbol such as "x" or "..") is null.
"""

from ..core.source import Source, SourceInfo
from .industry_divisions import cube_rows, cube_url

FILE = "98100142.csv"
STATUS = "Military service status (4A)"
KEYS = {"Total - Military service status": "persons_17plus", "Veteran": "veterans"}
LEVELS = {"2021A0000": "nation", "2021A0002": "provinces", "2021S0503": "cmas",
          "2021S0504": "cmas", "2021S0505": None, "2021S0506": None}


def veterans(rows: list[dict]) -> dict:
    """{nation, provinces: {pruid: ...}, cmas: {cmauid: ...}} from the table's long rows."""
    out: dict = {"nation": {}, "provinces": {}, "cmas": {}}
    col = next(k for k in rows[0] if k.startswith(STATUS))
    for row in rows:
        key = KEYS.get(row[col])
        level = LEVELS[row["DGUID"][:9]]
        if key is None or level is None:
            continue
        cell = out["nation"] if level == "nation" else out[level].setdefault(row["DGUID"][9:], {})
        cell[key] = row["value"]
    for cell in [out["nation"], *out["provinces"].values(), *out["cmas"].values()]:
        if set(cell) != set(KEYS.values()):
            raise ValueError(f"98-10-0142: an area lacks a status row: {cell}")
    if len(out["provinces"]) != 13 or len(out["cmas"]) != 152:
        raise ValueError(f"98-10-0142: expected 13 provinces and 152 CMAs and CAs, got "
                         f"{len(out['provinces'])} and {len(out['cmas'])}")
    return out


class CensusVeterans(Source):
    info = SourceInfo(
        id="census_veterans",
        title="Demographic characteristics of Canada's military and veteran population, "
        "2021 Census (Table 98-10-0142-01)",
        publisher="Statistics Canada",
        homepage="https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=9810014201",
        license="Statistics Canada Open Licence",
        license_url="https://www.statcan.gc.ca/en/terms-conditions/open-licence",
        attribution="Adapted from Statistics Canada, Table 98-10-0142-01 Demographic "
        "characteristics of Canada's military and veteran population: Canada, provinces and "
        "territories, census metropolitan areas and census agglomerations with parts, 2021 "
        "Census. This does not constitute an endorsement by Statistics Canada of this product.",
        description="Veterans (persons who served in the Regular Force or the Primary Reserve "
        "and no longer serve) among persons aged 17 and over in private households, by "
        "province or territory and by CMA or CA of residence, 2021 Census, 25% sample. No "
        "census division level. The Daily of 2022-07-13 reports 461,240 veterans, "
        "institutional residents included; this table counts private households only.",
        used_for=["Veterans by province and city (Military advisor, Explorer)"],
    )

    def fetch(self, force=False):
        members = [range(1, 175), [1], [1], [1], [1], [1], [1], [1, 2, 3, 4]]
        self.download(cube_url("98100142", members), FILE, force=force)
        try:
            self.areas()
        except (ValueError, KeyError, AssertionError, StopIteration):
            self.discard(FILE)
            raise

    def areas(self) -> dict:
        return veterans(cube_rows((self.raw_dir / FILE).read_text(encoding="utf-8")))

    def process(self):
        return {"vintage": "2021 Census", "_files": [FILE], **self.areas()}

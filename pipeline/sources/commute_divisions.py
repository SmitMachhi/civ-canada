"""Table 98-10-0458-01, 2021 Census: main mode of commuting and commuting duration for Canada,
the provinces and territories and the 293 census divisions.

One filtered download: all times leaving, all ages, total gender, Count, the 11 modes of
commuting, and the duration members "Total" and "Average commuting duration (in minutes)". The
geography is picked by hierarchy level (Canada, provinces, divisions; no subdivisions).

Interim shape:
    {"year": 2021, "universe": str, "modes": [label],        # in table order, first = total
     "nation": area, "provinces": {pruid: area}, "divisions": {cduid: area}}
    area = {"commuters": {mode: int}, "average_minutes": {mode: float | null}}
A commuter count the table leaves out is 0 (zero counts are not stored); an absent average is
null; a suppressed value ("x", "..", "...", "F") is null.
"""

from ..core.source import Source, SourceInfo
from .census_sums import check_sums
from .industry_divisions import LEVELS, cube_rows, cube_url

FILE = "98100458.csv"
MODE = "Main mode of commuting"
DURATION = "Commuting duration"
AVERAGE = "Average commuting duration (in minutes)"
CAR, GREEN, SHARED = "Car, truck or van", "Sustainable transportation", \
    "2 or more persons shared the ride to work"
GROUPS = {  # the table's hierarchy, parent -> direct children
    "Total - Main mode of commuting": [CAR, GREEN, "Other method"],
    CAR: ["Driver (only worker in vehicle)", "Passenger (only worker in vehicle)", SHARED],
    SHARED: ["Driver with 1 or more workers", "Passenger with 2 or more workers"],
    GREEN: ["Public transit", "Active transportation"],
}


def check_modes(table: str, out: dict, groups: dict) -> None:
    """Every mode parent against its children, per area (census_sums)."""
    flat = {lv: {code: a["commuters"] for code, a in areas.items()} for lv, areas in out.items()}
    check_sums(table, flat, groups)


def by_area(rows: list[dict], levels: dict = LEVELS) -> tuple[list, dict]:
    """(mode labels, {level: {code: area}}) from the table rows; `levels` maps DGUID prefixes."""
    mode = next(k for k in rows[0] if k.startswith(MODE))
    dur = next(k for k in rows[0] if k.startswith(DURATION))
    modes, raw = [], {lv: {} for lv in set(levels.values())}
    for row in rows:
        if row[mode] not in modes:
            modes.append(row[mode])
        level = levels.get(row["DGUID"][:9])
        if level is not None:
            key = "average_minutes" if row[dur] == AVERAGE else "commuters"
            area = raw[level].setdefault(row["DGUID"][9:], {})
            area.setdefault(key, {})[row[mode]] = row["value"]
    out = {}
    for level, areas in raw.items():
        out[level] = {}
        for code, a in sorted(areas.items()):
            assert modes[0] in a.get("commuters", {}), f"area {code} has no total commuters"
            out[level][code] = {
                "commuters": {m: a["commuters"].get(m, 0) for m in modes},
                "average_minutes": {m: a.get("average_minutes", {}).get(m) for m in modes}}
    return modes, out


class CommuteDivisions(Source):
    info = SourceInfo(
        id="commute_divisions",
        title="Main mode of commuting by commuting duration, time leaving for work, age and "
        "gender: census divisions, 2021 Census (Table 98-10-0458-01)",
        publisher="Statistics Canada",
        homepage="https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=9810045801",
        license="Statistics Canada Open Licence",
        license_url="https://www.statcan.gc.ca/en/terms-conditions/open-licence",
        attribution="Adapted from Statistics Canada, Table 98-10-0458-01 Main mode of "
        "commuting by commuting duration, time leaving for work, age and gender: Canada, "
        "provinces and territories, census divisions and census subdivisions, 2021 Census. "
        "This does not constitute an endorsement by Statistics Canada of this product.",
        description="Commuters (employed people aged 15 and over with a usual place of work "
        "or no fixed workplace address; people working at home are not commuters) by main "
        "mode, and their average one-way commuting time in minutes, for Canada, each "
        "province and territory and each census division, May 2021 (during COVID-19).",
        used_for=["Commute lens", "Divisions table"],
    )

    def fetch(self, force=False):
        members = [[1], [1], [1], [1], [1], range(1, 12), [1, 7]]
        self.download(cube_url("98100458", members, "0D1,0D2,0D3"), FILE, force=force)
        try:
            self.areas()
        except (ValueError, KeyError, AssertionError):
            self.discard(FILE)
            raise

    def areas(self) -> tuple[list, dict]:
        modes, out = by_area(cube_rows((self.raw_dir / FILE).read_text(encoding="utf-8")))
        if len(out["divisions"]) != 293 or len(out["provinces"]) != 13 or len(modes) != 11:
            raise ValueError("98-10-0458: expected 293 divisions, 13 provinces, 11 modes")
        check_modes("98-10-0458", out, GROUPS)
        return modes, out

    def process(self):
        modes, out = self.areas()
        return {"vintage": "2021 Census", "year": 2021, "_files": [FILE],
                "universe": "Employed, aged 15+, with a usual place of work or no fixed "
                "workplace address, by place of residence", "modes": modes,
                "nation": out["nation"]["11124"], "provinces": out["provinces"],
                "divisions": out["divisions"]}

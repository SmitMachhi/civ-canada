"""Table 98-10-0457-01, 2021 Census: main mode of commuting (21 modes) and commuting duration for
Canada, the provinces and territories and the 152 CMAs and CAs.

One filtered download: all times leaving, all ages, total gender, Count, the 21 modes (driver
alone, carpool drivers and passengers, bus, subway, rail, ferry, walked, bicycle, motorcycle,
other), and the duration members "Total" and "Average commuting duration (in minutes)".
People who work at home are not commuters and are not in this table.

Interim shape (rules as commute_divisions):
    {"year": 2021, "universe": str, "modes": [label],
     "nation": area, "provinces": {pruid: area}, "cities": {cmauid: area}, "parts": {...}}
    area = {"commuters": {mode: int}, "average_minutes": {mode: float | null}}
"""

from ..core.source import Source, SourceInfo
from .commute_divisions import CAR, GREEN, by_area, check_modes
from .industry_divisions import cube_rows, cube_url
from .industry_metros import LEVELS

FILE = "98100457.csv"
DRIVER = "Car, truck or van - as a driver"
GROUPS = {  # the table's hierarchy, parent -> direct children. Not public transit: in one city
    # (566) its four listed kinds sum to 90 of its 135 riders, past any rounding
    "Total - Main mode of commuting": [CAR, GREEN, "Motorcycle, scooter or moped",
                                       "Other method"],
    CAR: [DRIVER, "Car, truck or van - as a passenger"],
    DRIVER: ["Driver (only worker in vehicle)", "Driver with 1 passenger",
             "Driver with 2 or more passengers"],
    GREEN: ["Public transit", "Active transportation"],
    "Active transportation": ["Walked", "Bicycle"],
}


class CommuteMetros(Source):
    info = SourceInfo(
        id="commute_metros",
        title="Main mode of commuting by commuting duration, time leaving for work, age and "
        "gender: CMAs and CAs, 2021 Census (Table 98-10-0457-01)",
        publisher="Statistics Canada",
        homepage="https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=9810045701",
        license="Statistics Canada Open Licence",
        license_url="https://www.statcan.gc.ca/en/terms-conditions/open-licence",
        attribution="Adapted from Statistics Canada, Table 98-10-0457-01 Main mode of "
        "commuting by commuting duration, time leaving for work, age and gender: Canada, "
        "provinces and territories, census metropolitan areas and census agglomerations with "
        "parts, 2021 Census. This does not constitute an endorsement by Statistics Canada of "
        "this product.",
        description="Commuters (employed people aged 15 and over with a usual place of work "
        "or no fixed workplace address) by main mode, and their average one-way commuting "
        "time in minutes, for Canada, each province and territory and each CMA and CA, May "
        "2021 (during COVID-19). 25% sample, rounded to 5.",
        used_for=["City View citizens (commute)"],
    )

    def fetch(self, force=False):
        members = [range(1, 175), [1], [1], [1], [1], range(1, 22), [1, 7]]
        self.download(cube_url("98100457", members), FILE, force=force)
        try:
            self.areas()
        except (ValueError, KeyError, AssertionError):
            self.discard(FILE)
            raise

    def areas(self) -> tuple[list, dict]:
        rows = cube_rows((self.raw_dir / FILE).read_text(encoding="utf-8"))
        modes, out = by_area(rows, LEVELS)
        if len(out["cities"]) != 152 or len(modes) != 21:
            raise ValueError(f"98-10-0457: {len(out['cities'])} CMAs and CAs (expected 152), "
                             f"{len(modes)} modes (expected 21)")
        check_modes("98-10-0457", out, GROUPS)
        return modes, out

    def process(self):
        modes, out = self.areas()
        return {"vintage": "2021 Census", "year": 2021, "_files": [FILE],
                "universe": "Employed, aged 15+, with a usual place of work or no fixed "
                "workplace address, by place of residence", "modes": modes,
                "nation": out["nation"]["11124"], "provinces": out["provinces"],
                "cities": out["cities"], "parts": out["parts"]}

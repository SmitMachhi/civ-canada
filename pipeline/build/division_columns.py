"""The columns of divisions.json: their field descriptions, and the geography columns (land shares,
city, representative cell).

Helper module (no build()): used by divisions.py and division_check.py.
"""

from __future__ import annotations

from collections import defaultdict

from ..core.geo import MapProjection
from ..core.hexgrid import HexGrid
from .lenses import division_point
from .placement import nearest_land


def field(key, label, fmt, unit, higher, source, desc) -> dict:
    return {"key": key, "label": label, "format": fmt, "unit": unit, "higher_is": higher,
            "source": source, "description": desc}


P, N = "profile_divisions", "neutral"
LENS = "Same value as the lens of that name."
FIELDS = [
    field("cduid", "Census division", "text", None, N, "statcan_boundaries", "CDUID."),
    field("name", "Name", "text", None, N, "statcan_boundaries", "As published."),
    field("province", "Province or territory", "text", None, N, "statcan_boundaries", "PRUID."),
    field("population", "Population", "int", "people", N, "census_population", "2021 Census."),
    field("land_km2", "Land area", "km2", "km²", N, P, "Census Profile land area."),
    field("density", "Density", "float", "people / km²", N, P, "Population ÷ land area."),
    field("income", "Median household income", "cad", "$", "good", P, LENS),
    field("home_value", "Median dwelling value", "cad", "$", N, P, LENS),
    field("low_income", "Low income (LIM-AT)", "pct", None, "bad", P, LENS),
    field("median_age", "Median age", "years", "years", N, P, LENS),
    field("immigrants", "Immigrants", "pct", None, N, P, LENS),
    field("french", "French mother tongue", "pct", None, N, P, LENS),
    field("indigenous", "Indigenous identity", "pct", None, N, P, LENS),
    field("bachelors", "Bachelor's degree or higher, 25+", "pct", None, "good",
          "education_divisions", LENS),
    field("commute", "Average commute", "minutes", "minutes", "bad", "commute_divisions", LENS),
    field("homeownership", "Homeowners", "pct", None, N, P, LENS),
    field("wellbeing", "Wellbeing", "float", "index", "good", "cchs_health", LENS),
    field("health_fair_poor", "Health fair or poor", "pct", None, "bad", "cchs_health",
          "CCHS share of adults 18+, converted from health regions."),
    field("mental_fair_poor", "Mental health fair or poor", "pct", None, "bad", "cchs_health",
          "CCHS share of adults 18+, converted from health regions."),
    field("mood_disorder", "Mood disorder", "pct", None, "bad", "cchs_health",
          "CCHS share of adults 18+, converted from health regions."),
    field("faith", "Reports a religion", "pct", None, N, "census_religion", LENS),
    field("faith_tradition", "Largest religion", "text", None, N, "census_religion",
          "A category id of the Largest religion lens."),
    field("forest", "Forest", "pct", None, N, "landcover_2020", "Mean share over its samples."),
    field("crop", "Cropland", "pct", None, N, "landcover_2020", "Mean share over its samples."),
    field("developed", "Built-up", "pct", None, N, "landcover_2020",
          "Mean share over its samples."),
    field("cma", "City", "text", None, N, "sac_2021",
          "The city whose member CSDs hold more than half of the division's people."),
    field("cell", "Hex", "int", None, N, "statcan_boundaries",
          "A Canadian land cell at the centroid of its largest ring, or the nearest one."),
]
COLUMNS = [f["key"] for f in FIELDS]


def land_shares(world: dict) -> list[dict]:
    """Per division: {forest, crop, developed} as the mean share over its sample points."""
    acc = defaultdict(lambda: [0, 0, 0, 0])
    for i, s in enumerate(world["division_samples"]):
        for k in s:
            if k >= 0:
                a = acc[k]
                for j, key in enumerate(("forest", "crop", "developed")):
                    a[j] += world["pct"][key][i]
                a[3] += 1
    return [{key: round(acc[k][j] / acc[k][3] / 100, 3) if acc[k][3] else None
             for j, key in enumerate(("forest", "crop", "developed"))}
            for k in range(len(world["divisions"]))]


def city_of(cduid: str, pop: int | None, csd_pop: dict, csd_city: dict) -> str | None:
    """The city whose member CSDs hold more than half of the division's people."""
    people = defaultdict(int)
    for csd, city in csd_city.items():
        if csd[:4] == cduid and csd_pop.get(csd):
            people[city] += csd_pop[csd]
    best = max(people, key=people.get, default=None)
    return best if best and pop and people[best] > pop / 2 else None


def cells(world: dict, rings_of: dict) -> list[int]:
    proj, grid = MapProjection(**world["projection"]), HexGrid(**world["grid"])
    index = {p: i for i, p in enumerate(world["provinces"])}
    out = []
    for cduid in world["divisions"]:
        x, y = division_point(proj, rings_of[cduid])
        cell = nearest_land(grid, world["owner"], max(grid.cell_at(x, y), 0), x, y,
                            index[cduid[:2]])
        assert cell >= 0, cduid
        out.append(cell)
    return out

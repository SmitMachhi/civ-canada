"""Provinces and territories: the same economic profile as a city (2021 Census Profile + GDP),
growth, ranks, land-cover shares and a label anchor (see labels.py).

Ranks are among the 13 (1 = largest; equal values share a rank, nation.json rules.ranks).
`energy` sums the MW of every plant of the downloaded NACEI files and every wind project
(energy.energy_by_province); null where no file lists one.
`faith` is the published share of residents reporting a religion (2021 Census, by province).
"""

from __future__ import annotations

from ..core.hexgrid import HexGrid
from ..core.store import load_interim, write_web
from .growth import growth
from .labels import label_anchor
from .landcover import PCT
from .energy import SOURCES as ENERGY_SOURCES, energy_by_province
from . import province_output
from .gdp_industries import fields as industry_fields
from .division_faith import faith_share
from .ranking import competition
from .yields import YIELDS, economy

REQUIRES = ["_world", "statcan_boundaries", "sgc_2021", "census_profile", "metro_gdp",
            "gdp_industry", "census_religion", *ENERGY_SOURCES, *province_output.SOURCES]
PRODUCES = ["provinces.json"]


def land_shares(world: dict, s: int) -> dict:
    """Mean world `pct` (0..100) over the province's cells with a cover, as 0..1 fractions."""
    pct, cover, owner = world["pct"], world["cover"], world["owner"]
    cells = [i for i, o in enumerate(owner) if o == s and cover[i]]
    assert cells, f"province {s} has no cell with a land cover"
    return {k: round(sum(pct[k][i] for i in cells) / len(cells) / 100, 3) for k in PCT}


def add_ranks(rows: list[dict]) -> None:
    """Competition ranks per yield (ranking.py: ties share a rank), null where it is null."""
    for r in rows:
        r["ranks"] = {}
    for y in YIELDS:
        got = competition({i: r["yields"][y["key"]] for i, r in enumerate(rows)})
        for i, r in enumerate(rows):
            r["ranks"][y["key"]] = got.get(i)


def build() -> None:
    world = load_interim("_world")
    profile = load_interim("census_profile")["geos"]
    gdp = load_interim("metro_gdp")
    by_industry = load_interim("gdp_industry")
    religion = load_interim("census_religion")["provinces"]
    grid = HexGrid(**world["grid"])
    meta = {p["pruid"]: p for p in load_interim("statcan_boundaries")["provinces"]}
    territory = {p["pruid"]: p["territory"] for p in load_interim("sgc_2021")["provinces"]}
    energy = energy_by_province(*(load_interim(s) for s in ENERGY_SOURCES),
                                {p: m["name"] for p, m in meta.items()}, world["provinces"])
    output = {s: load_interim(s) for s in province_output.SOURCES}
    assert province_output.national_oil_ok(output), "provinces' crude oil != CER Canada total"
    rows = []
    for i, pruid in enumerate(world["provinces"]):
        rec = profile["2021A0002" + pruid]
        m = meta[pruid]
        rows.append({
            "pruid": pruid, "abbr": m["abbr"], "name": m["name"], "territory": territory[pruid],
            **economy(rec, gdp["provinces"].get(pruid), gdp["year"]),
            **industry_fields(by_industry, by_industry["provinces"][pruid]), **growth(rec),
            "label": label_anchor(grid, world["owner"], i, m["name"]),
            "land": land_shares(world, i), "energy": energy[pruid],
            "faith": faith_share(religion[pruid]),
            **province_output.fields(output, pruid),
        })
    add_ranks(rows)
    write_web("provinces.json", rows)
    print(f"    {len(rows)} provinces and territories")

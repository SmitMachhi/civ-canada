"""Where a resource site goes on the hex map, which province and city it belongs to, and the
per-type totals of resources.json.

Helper module (no build()): used by resources.py.
"""

from __future__ import annotations

import math
import unicodedata

from ..core.geo import MapProjection
from ..core.hexgrid import HexGrid
from .placement import nearest_land


SNAP_RINGS = 3


def fold(name: str) -> str:
    """Lower-case ASCII form of a place name ("Québec" and "Quebec" meet)."""
    return unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode().lower()


class Placer:
    """lon/lat -> (x, y, cell). The cell is the Canadian land cell at the point, else the nearest
    within SNAP_RINGS (preferring the site's province); `offshore` sites farther out keep the
    cell at their point (water), and one beyond the map frame goes to its province's land cell
    nearest the point."""

    def __init__(self, world: dict, names: dict[str, str]):
        self.proj = MapProjection(**world["projection"])
        self.grid = HexGrid(**world["grid"])
        self.owner = world["owner"]
        self.pruids = world["provinces"]
        self.pruid_of = {fold(name): pruid for pruid, name in names.items()}

    def pruid(self, province: str) -> str:
        return self.pruid_of[fold(province)]

    def coast(self, x: float, y: float, province: str) -> int:
        """The province's land cell nearest (x, y): for an offshore site beyond the map frame."""
        prov = self.pruids.index(self.pruid(province))
        cells = [c for c, o in enumerate(self.owner) if o == prov]
        return min(cells, key=lambda c: math.dist(self.grid.center(*self.grid.col_row(c)), (x, y)))

    def __call__(self, lon: float, lat: float, province: str, offshore: bool = False):
        x, y = self.proj(lon, lat)
        cell = self.grid.cell_at(x, y)
        if cell < 0:
            assert offshore, (lon, lat)
            return x, y, self.coast(x, y, province)
        if self.owner[cell] < 0:
            prov = self.pruids.index(self.pruid(province))
            land = nearest_land(self.grid, self.owner, cell, x, y, prov, max_rings=SNAP_RINGS)
            cell = land if land >= 0 or not offshore else cell
        return x, y, cell


def settle(items: list[dict], grid: HexGrid) -> int:
    """Round x/y, and move a point whose rounded position is not in its cell (a snapped site, a
    cluster's mean point) to that cell's centre. Returns how many moved."""
    moved = 0
    for it in items:
        x, y = round(it["x"], 1), round(it["y"], 1)
        if grid.cell_at(x, y) != it["cell"]:
            x, y = (round(v, 1) for v in grid.center(*grid.col_row(it["cell"])))
            moved += 1
        it["x"], it["y"] = x, y
    return moved


def cma_of(cities: list[dict]) -> dict[int, str]:
    """cell -> id of the most populous city whose footprint holds it."""
    out: dict[int, str] = {}
    for c in sorted(cities, key=lambda c: -c["population"]):
        for cell in c["footprint"]:
            out.setdefault(cell, c["id"])
    return out


def summarize(items: list[dict], types: list[dict]) -> dict:
    """National and per-province {type: {count, value, unit}} over the mapped items; value is the
    MW sum for a type with a unit, null for an unranked type."""
    def blank(t):
        return {"count": 0, "value": 0 if t["unit"] else None, "unit": t["unit"]}

    by_id = {t["id"]: t for t in types}
    national = {t["id"]: blank(t) for t in types}
    provinces: dict[str, dict] = {}
    for it in items:
        t = by_id[it["type"]]
        prov = provinces.setdefault(it["province"], {})
        for row in (national[t["id"]], prov.setdefault(t["id"], blank(t))):
            row["count"] += 1
            if row["value"] is not None:
                row["value"] += it["value"]
    for rows in [national, *provinces.values()]:
        for row in rows.values():
            if row["value"] is not None:
                row["value"] = round(row["value"])
    return {"note": SUMMARY_NOTE, "national": national,
            "provinces": dict(sorted(provinces.items()))}


SUMMARY_NOTE = ("Totals of the mapped sites only: plants of 100 MW or more and hexes with at least "
                "100 MW of wind or solar, so these are not a province's or the country's full "
                "capacity. Wind is current to 2025; the other plants are NACEI's 2017 snapshot. "
                "Mines and fields are counted, never sized.")


def energy_by_province(resources: dict, pruids: list[str]) -> dict[str, dict]:
    """pruid -> {unit, total, by_type, sites, note} from the items of every MW type; a province
    without a mapped site gets zeros (none mapped, not none built)."""
    mw_types = [t["id"] for t in resources["types"] if t["unit"] == "MW"]
    out = {p: {"unit": "MW", "total": 0, "by_type": dict.fromkeys(mw_types, 0),
               "sites": dict.fromkeys(mw_types, 0), "note": SUMMARY_NOTE} for p in pruids}
    for it in resources["items"]:
        if it["type"] in mw_types:
            row = out[it["province"]]
            row["by_type"][it["type"]] += it["value"]
            row["sites"][it["type"]] += 1
    for row in out.values():
        row["by_type"] = {k: round(v) for k, v in row["by_type"].items()}
        row["total"] = sum(row["by_type"].values())
    return out

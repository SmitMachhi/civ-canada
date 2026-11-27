"""Power capacity of each province and territory for provinces.json `energy`: every plant of the
two downloaded NACEI files and every project of the Canadian Wind Turbine Database.

Helper module (no build()): used by provinces.py. The map's power sites (resources.json) are the
subset of 100 MW or more of the same files; these totals are not limited to them.
"""

from __future__ import annotations

from .resource_place import fold
from .resource_types import PLANTS_SRC, WIND_SRC

SOURCES = [PLANTS_SRC, WIND_SRC]

# NACEI fuel column -> energy type id (the resources.json ids where one exists)
FUEL_TYPE = {"nuclear": "nuclear", "hydroelectric": "hydro",
             "pumped_storage_hydroelectric": "pumped_storage", "coal": "coal_plant",
             "natural_gas": "gas_plant", "petroleum": "oil_plant", "biomass": "biomass_plant",
             "solar": "solar", "tidal": "tidal", "other_energy_source": "other_source"}
TYPE_IDS = [*FUEL_TYPE.values(), "wind"]

NOTE = ("Every plant of the two NACEI files (a 2017 snapshot: plants of 100 MW or more of any "
        "fuel, and renewable plants of 1 MW or more), split by fuel, plus every project of the "
        "Canadian Wind Turbine Database (current to 2025); NACEI's wind MW is left out so no "
        "wind farm counts twice. Fossil plants under 100 MW (most northern diesel plants) are "
        "in neither file and are not counted, so this is not the full capacity. The map's power "
        "sites are the subset of 100 MW or more. A province or territory with no plant in "
        "either file has no figure (null).")


def energy_by_province(nacei: dict, turbines: dict, names: dict[str, str],
                       pruids: list[str]) -> dict[str, dict | None]:
    """pruid -> {unit, total, by_type, plants, note}, or None when no file lists a plant there.
    `names` is pruid -> province name; the files name provinces with or without accents."""
    pruid_of = {fold(name): pruid for pruid, name in names.items()}
    rows: dict[str, dict] = {}

    def add(province: str, type_id: str, mw: float) -> None:
        row = rows.setdefault(pruid_of[fold(province)], {
            "by_type": dict.fromkeys(TYPE_IDS, 0.0), "plants": dict.fromkeys(TYPE_IDS, 0)})
        row["by_type"][type_id] += mw
        row["plants"][type_id] += 1

    for p in nacei["plants"]:
        for fuel, mw in p["fuels"].items():
            if fuel != "wind" and mw:
                add(p["province"], FUEL_TYPE[fuel], mw)
    for p in turbines["projects"]:
        assert p["mw"] is not None, p["name"]
        add(p["province"], "wind", p["mw"])
    out: dict[str, dict | None] = dict.fromkeys(pruids)
    for pruid, row in rows.items():
        by_type = {k: round(v, 1) for k, v in row["by_type"].items()}
        out[pruid] = {"unit": "MW", "total": round(sum(by_type.values()), 1), "by_type": by_type,
                      "plants": row["plants"], "note": NOTE}
    return out

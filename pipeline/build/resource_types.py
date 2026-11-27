"""Resource types of resources.json and the selection rules quoted in the file and the app.

Helper module (no build()). Types are listed in rank order (the frontend uses that order when
only one icon fits a cell). Mines and oil and gas fields carry no size in any public Canadian
file, so their `unit` is null and their `value` is always null.
"""

from __future__ import annotations

PLANT_MIN_MW = 100  # NACEI's own cut: file A holds every plant of at least this size
CLUSTER_MIN_MW = 100  # wind and solar, summed per hex
PLANTS_SRC, WIND_SRC, MAP_SRC = "nacei_plants", "wind_turbines", "nrcan_900a"

FROZEN = ("From NACEI's 2017 file (reference periods 2000 to 2017-08): nothing built, closed or "
          "converted since is reflected; each site shows its own reference period.")
UNRANKED = ("Map 900A has no size, output or employee figure, so these sites are unranked and "
            "carry no value.")

RULES = {
    "plants": f"Every NACEI power plant of {PLANT_MIN_MW} MW or more (the publisher's own file "
              "A cut), one icon per plant, typed by its primary energy source; value is the "
              "plant's total capacity. Wind and solar are summed per hex instead (below).",
    "wind": "Wind comes only from the Canadian Wind Turbine Database (current to 2025). NACEI's "
            "wind plants and the wind MW of any NACEI plant are left out, so no wind farm is "
            f"counted twice. Projects are summed per hex and shown where a hex totals at least "
            f"{CLUSTER_MIN_MW} MW of project capacity.",
    "solar": f"NACEI solar capacity (2017) of every plant, summed per hex and shown where a hex "
             f"totals at least {CLUSTER_MIN_MW} MW.",
    "capacity": "A power site's MW is the capacity its source files (NACEI's plant capacity; "
                "the Canadian Wind Turbine Database's project capacity, a nameplate figure): "
                "the most it can produce at once, not the electricity it generates in a year. "
                "Wind, solar and hydro run below their capacity much of the time, so a MW of "
                "wind or solar yields far less electricity in a year than a MW of nuclear.",
    "mines": "All producing mines of NRCan Map 900A (2025), typed by the map's own product "
             "class (a mixed class goes to the group named first). " + UNRANKED,
    "fields": "All oil and gas field points of NRCan Map 900A (2025), typed by its product type "
              "(oil, gas, oil and gas, bitumen). Points, not play outlines. " + UNRANKED,
    "placement": "A site's cell is the Canadian land cell at its point, else the nearest one "
                 "within 3 rings, preferring its province (island mines, coastal plants); an "
                 "offshore oil or gas field farther out keeps the water cell at its point, and one "
                 "beyond the map's edge goes to its province's land cell nearest the point. "
                 "A site's province or territory is the one its source files it under; its "
                 "city is the one whose map footprint holds the cell (the most populous if "
                 "several).",
}


EMOJI = {"nuclear": "☢️", "hydro": "💧", "pumped_storage": "🔄", "coal_plant": "🏭",
         "gas_plant": "⚡", "oil_plant": "🛢️", "biomass_plant": "🌿", "wind": "🌬️", "solar": "☀️",
         "uranium": "⚛️", "diamonds": "💎", "precious_metals": "🥇", "base_metals": "🥉",
         "iron": "⛓️", "other_metals": "🔩", "coal_mine": "⛏️", "industrial_minerals": "🧂",
         "oil_sands_mine": "🚜", "bitumen_field": "🛢️", "oil_field": "🛢️", "oil_gas_field": "🛢️",
         "gas_field": "🔥"}


def _t(id, name, category, icon, color, unit, description, source):
    return {"id": id, "name": name, "category": category, "emoji": EMOJI[id], "icon": f"r-{icon}",
            "color": color, "unit": unit, "description": description, "source": source}


def _plant(id, name, icon, color, what):
    return _t(id, name, "energy", icon, color, "MW", f"{what} {RULES['plants']} {FROZEN}",
              PLANTS_SRC)


def _mine(id, name, icon, color, classes):
    return _t(id, name, "mineral", icon, color, None,
              f"Producing mines of Map 900A class {classes}. {UNRANKED}", MAP_SRC)


def _field(id, name, icon, color, kind):
    return _t(id, name, "energy", icon, color, None,
              f"Map 900A fields of product type {kind}. Points, not play outlines. {UNRANKED}",
              MAP_SRC)


TYPES = [
    _plant("nuclear", "Nuclear plant", "nuclear", "#e8d44d", "Nuclear generating stations."),
    _plant("hydro", "Hydroelectric dam", "hydro", "#3fa7d6", "Conventional hydro stations."),
    _plant("pumped_storage", "Pumped-storage hydro", "pumped_storage", "#2f7fb8",
           "Pumped-storage stations."),
    _plant("coal_plant", "Coal power plant", "coal_plant", "#5a5a5a",
           "Plants whose primary source is coal; several have closed or moved to gas since."),
    _plant("gas_plant", "Gas power plant", "gas_plant", "#f08a24",
           "Plants whose primary source is natural gas."),
    _plant("oil_plant", "Oil power plant", "oil_plant", "#7a5a3a",
           "Plants whose primary source is petroleum."),
    _plant("biomass_plant", "Biomass power plant", "biomass_plant", "#8aa43a",
           "Plants whose primary source is biomass."),
    _t("wind", "Wind farms", "energy", "wind", "#9fd8cb", "MW", RULES["wind"], WIND_SRC),
    _t("solar", "Solar farms", "energy", "solar", "#ffc93c", "MW", f"{RULES['solar']} {FROZEN}",
       PLANTS_SRC),
    _mine("uranium", "Uranium mine", "uranium", "#6fcf3f", "Uranium"),
    _mine("diamonds", "Diamond mine", "diamonds", "#bfe6f2", "Diamonds"),
    _mine("precious_metals", "Precious-metal mine", "gold", "#d4af37",
          "Precious metals (gold, silver, platinum group)"),
    _mine("base_metals", "Base-metal mine", "copper", "#b87333",
          "Base metals (nickel, copper, zinc)"),
    _mine("iron", "Iron mine", "iron", "#8a4b2a", "Iron ore"),
    _mine("other_metals", "Other-metal mine", "molybdenum", "#6f7f8f",
          "Other metals (titanium, niobium, lithium)"),
    _mine("coal_mine", "Coal mine", "coal_mine", "#4a4038", "Coal; no public source gives "
          "Canadian coal tonnes per mine"),
    _mine("industrial_minerals", "Industrial-mineral mine", "industrial", "#c9b48a",
          "Industrial minerals (potash, salt, limestone, gypsum and others)"),
    _t("oil_sands_mine", "Oil sands mine", "energy", "bitumen", "#2e2620", None,
       f"Producing mines of Map 900A class Oil sands mine. {UNRANKED}", MAP_SRC),
    _field("bitumen_field", "Bitumen field", "bitumen", "#4a3a2a", "bitumen (in-situ oil sands)"),
    _field("oil_field", "Oil field", "oil", "#3a2f2a", "oil"),
    _field("oil_gas_field", "Oil and gas field", "oil_gas", "#5a6a6a", "oil and gas"),
    _field("gas_field", "Gas field", "gas", "#8fb3c9", "gas"),
]
RANK = {t["id"]: i for i, t in enumerate(TYPES)}

PLANT_TYPE = {"Nuclear": "nuclear", "Hydroelectric": "hydro", "Pumped Storage": "pumped_storage",
              "Coal": "coal_plant", "Natural Gas": "gas_plant", "Petroleum": "oil_plant",
              "Biomass": "biomass_plant", "Solar": "solar", "Wind": "wind"}
MINE_TYPE = {"Uranium": "uranium", "Diamonds": "diamonds", "Precious metals": "precious_metals",
             "Base metals": "base_metals", "Iron ore": "iron", "Other metals": "other_metals",
             "Coal": "coal_mine", "Industrial minerals": "industrial_minerals",
             "Oil": "oil_sands_mine"}
FIELD_TYPE = {"BITUMEN": "bitumen_field", "OIL": "oil_field", "OILGAS": "oil_gas_field",
              "GAS": "gas_field"}


def mine_type(product: str) -> str:
    """Type of a Map 900A product class; a mixed class ("Base metals and precious metals") goes
    to the group named first."""
    return MINE_TYPE[product.split(" and ")[0]]

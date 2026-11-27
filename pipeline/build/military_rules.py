"""Selection rules and constants of military.json, quoted in the file and the app.

Helper module (no build()).
"""

from __future__ import annotations

from .resource_place import SNAP_RINGS

SOURCES = ["dfrp", "census_military", "census_veterans", "defence_civilians", "defence_gdp",
           "industry_divisions"]
DEFENCE_CODE = "9111"  # NAICS 2017 Defence services
MAJOR_KM2, BASE_KM2 = 10.0, 1.0  # tier cuts on the directory's land area
LARGE_KM2 = 200.0  # large-ground marker
ZOOM = {"major": 8, "base": 22, "site": 40}  # drawn from this hex radius (css px) in
TIERS = list(ZOOM)

RULES = {
    "properties": "Every National Defence property of primary use 'Military' in the Directory of "
                  "Federal Real Property, one per property (its parcels summed). The directory "
                  "gives no service branch, outline, status or headcount, so every property is "
                  "drawn with the same fort and nothing is said about which service uses it.",
    "tier": f"Sized by the directory's land area, the only size field: major from {MAJOR_KM2:g} "
            f"km², base from {BASE_KM2:g} km², else site. No hand-made list: a big base on "
            "little land is a site.",
    "zoom": f"Major properties are drawn from a hex radius of {ZOOM['major']} px, bases from "
            f"{ZOOM['base']} px and sites from {ZOOM['site']} px, so small lots and armouries "
            "appear only close in.",
    "large_ground": f"A property of at least {LARGE_KM2:g} km² gets a hatched marker on its own "
                    "hex. No outline is published, so the marker shows where the property's point "
                    "is, not its extent; the directory states no use beyond 'Military'.",
    "placement": f"A property stands on the Canadian land hex at its point, else the nearest one "
                 f"within {SNAP_RINGS} rings in its province or territory, which is that of the "
                 "census subdivision the directory files it in. Its city is the most populous "
                 "one whose census subdivisions include that one. A property with no point, or "
                 "no land hex in reach, is listed as unplaced and not drawn.",
    "serving": "Currently serving members of the Regular Force or the Primary Reserve, aged 17 "
               "and over in private households, counted where they live (2021 Census). No split "
               "by service, by Regular and Reserve, or by base is published.",
    "veterans": "Veterans: people who served in the Regular Force or the Primary Reserve and no "
                "longer serve, aged 17 and over in private households, counted where they live "
                "(2021 Census, 25% sample). The share is of the same table's persons 17+. "
                "Published for provinces, territories, CMAs and CAs only, not census divisions. "
                "The table's universe is 'persons aged 17 years and over in private "
                "households'; Statistics Canada's The Daily of 2022-07-13 reports 461,240 "
                "veterans counting those living in institutions too.",
    "civilians": "Civilian employees of National Defence by province or territory of work, "
                 "March. Ontario and Quebec exclude the National Capital Region, which is "
                 "counted on its own; a province or territory with no row in the file has no "
                 "figure.",
    "defence_employed": "People employed in defence services (Canadian Armed Forces and "
                        "National Defence civilians) living in this census division, 2021 "
                        "Census (NAICS 9111, employed, by place of residence, 25% sample, "
                        "rounded to 5). It is a figure for the census division, not for the "
                        "property: properties in the same division show the same, shared "
                        "figure. A division with no row in the table counts 0; a suppressed "
                        "count has no figure.",
    "value_added": "Value added (GDP at basic prices, current dollars) of the industry Defence "
                   "services: mostly the pay of the Forces and the department. It is not "
                   "defence spending: purchases, contracts and grants are not in it.",
}

CAVEATS = ("Properties: the Directory of Federal Real Property lists land, not activity; names are "
           "often generic and one training area may be several properties. Serving members are "
           "counted where they live, not where they work.")

"""The ten districts, their NAICS 2017 codes and the thresholds of the district rule, with the rule
as quotable text.

Helper module (no build()): used by districts.py and district_rule.py.
"""

from __future__ import annotations

MIN_LQ, MIN_JOBS, MIN_SHARE = 1.25, 1000, 0.01
SPECIALTY_LQ, SPECIALTY_JOBS, SPECIALTY_SHARE = 3.0, 5000, 0.005
MAX_PER_CITY, TOP_INDUSTRIES = 5, 8
BADGE_LQ, BADGE_SHARE = 6.0, 0.03
SERVING_SHARE, SERVING_COUNT, SERVING_COUNT_SHARE, FORTRESS_SHARE = 0.01, 2000, 0.003, 0.03
CAMP_TIERS = ("major", "base")

RULE_TEXT = (
    "A district appears when the employed residents in its industries have a location quotient "
    "(the city's share of employed residents in them divided by Canada's share) of at least "
    f"{MIN_LQ:g} and number at least {MIN_JOBS:,} or {MIN_SHARE:.0%} of the city's employed "
    "residents, or when one of its listed specialities has a location quotient of at least "
    f"{SPECIALTY_LQ:g} with at least {SPECIALTY_JOBS:,} employed residents or "
    f"{SPECIALTY_SHARE:.1%} of the city's (and never fewer than {MIN_JOBS:,}). Districts are "
    "ranked by how many employed residents they have above the national norm (the count "
    f"minus the count divided by the quotient); up to {MAX_PER_CITY} per city. A Harbour also "
    "needs a city hex on or next to water or a mapped river. The city type is named after the "
    "strongest district, or after a listed district with a quotient of at least "
    f"{BADGE_LQ:g} and at least {BADGE_SHARE:.0%} of the city's employed residents when there "
    "is one, and labelled by its speciality when that passes; 'Capital city' goes only to the "
    "national capital's Government plaza, and 'Seat of government' only to a provincial or "
    "territorial seat of government whose Government plaza is led by provincial and "
    "territorial government.")
RESIDENCE = (
    "Employed residents are employed people aged 15 and over in May 2021, counted where they "
    "live, not where they work (2021 Census, 25% sample, rounded to 5). Self-employed people "
    "and the armed forces are included. There is no wage, change over time or ownership "
    "figure.")
DIVISION_NOTE = "Census division districts use the same rule without the Harbour water test."
ENCAMPMENT = (
    "A city gets an Encampment when a Defence property of at least 1 km² (tier 'major' or "
    "'base') is filed in it and its residents currently serving in the Canadian Armed "
    "Forces (Regular Force or Primary Reserve, 2021 Census) are at least "
    f"{SERVING_SHARE:.0%} of persons aged 17 and over, or at least {SERVING_COUNT:,} and at "
    f"least {SERVING_COUNT_SHARE:.1%}. Tier: 'fortress' at {FORTRESS_SHARE:.0%} or more, "
    "otherwise 'garrison'.")


def district(did, name, color, naics, sub, badge, labels, description, caveat=None) -> dict:
    return {"id": did, "name": name, "icon": "d-" + did.replace("_", "-"), "color": color,
            "naics": naics, "sub": sub,
            "badge": {"id": badge[0], "label": badge[1], "labels": labels},
            "description": description, "caveat": caveat}


TECH = "Tech city"
GOV = "Government town"
CATALOG = [
    district("campus", "Campus", "#4a7bd0", ["5417", "6113", "5415", "5112", "5182"],
             {"5417": "Research labs", "6113": "Universities", "5112": "Software",
              "5415": "Computer services", "5182": "Data processing & hosting"},
             ("scientific", "Knowledge city"),
             {"5417": "Research city", "6113": "College town", "5112": TECH, "5415": TECH,
              "5182": TECH},
             "Science and technology: research labs, universities and colleges, software "
             "publishers, computer services and data hosting."),
    district("commercial_hub", "Commercial hub", "#d0a23a", ["52"],
             {"5231": "Securities & brokerage", "524": "Insurance"},
             ("commercial", "Finance city"), {"5231": "Finance capital", "524": "Insurance city"},
             "Finance and insurance: banks, securities and commodity trading, insurers."),
    district("industrial_zone", "Industrial zone", "#c2643a", ["31-33", "211", "2121"],
             {"3361": "Motor vehicles", "3344": "Semiconductors", "3254": "Pharmaceuticals",
              "3241": "Oil refining", "331": "Primary metals", "211": "Oil & gas",
              "2121": "Coal mining"},
             ("industrial", "Factory town"),
             {"3361": "Motor city", "3344": "Silicon city", "3254": "Pharma city",
              "3241": "Refinery town", "331": "Steel town", "211": "Oil town", "2121": "Coal town"},
             "Manufacturing plus oil and gas extraction and coal mining."),
    district("harbor", "Harbour", "#2f8fb0", ["483", "4883"],
             {"483": "Shipping lines", "4883": "Port services"},
             ("maritime", "Port city"), {"483": "Port city", "4883": "Port city"},
             "Water transport: shipping lines, and port and harbour services (cargo handling, "
             "pilots, marinas).",
             "Only for cities with a hex on or next to water or a mapped river."),
    district("theater_square", "Theatre square", "#a15bc4", ["711", "512", "515"],
             {"711": "Performing arts & sports", "512": "Film & recording", "515": "Broadcasting"},
             ("cultural", "Arts city"),
             {"711": "Arts city", "512": "Film capital", "515": "Media city"},
             "Culture and media: theatres, orchestras, spectator sports, film and music studios, "
             "broadcasters."),
    district("entertainment_complex", "Entertainment complex", "#d0508a", ["713", "721"],
             {"7132": "Casinos", "713": "Amusement & recreation", "721": "Hotels & resorts"},
             ("entertainment", "Resort city"),
             {"7132": "Casino city", "713": "Resort city", "721": "Resort city"},
             "Leisure: amusement parks, casinos, golf, ski and fitness, plus hotels and resorts. "
             "Casino hotels count as hotels (NAICS 721120)."),
    district("aerodrome", "Aerodrome", "#6a8fb8", ["481", "4881", "3364"],
             {"481": "Airlines", "4881": "Airport services", "3364": "Aerospace"},
             ("aviation", "Air hub"),
             {"481": "Air hub", "4881": "Air hub", "3364": "Aerospace city"},
             "Aviation: airlines, airport services and aerospace manufacturing."),
    district("government_plaza", "Government plaza", "#8a9a5b", ["9112-9119", "912", "914"],
             {"9112-9119": "Federal government", "912": "Provincial and territorial government",
              "914": "Indigenous governments"},
             ("governmental", GOV), {"9112-9119": GOV, "912": GOV, "914": GOV},
             "Federal public administration without Defence, provincial and territorial, and "
             "Indigenous public administration (NAICS 9112-9119, 912, 914). Local government is in "
             "every place and is left out.",
             "Public universities, schools and hospitals are not public administration."),
    district("encampment", "Encampment", "#8a4a3a", ["9111"], {"9111": "Defence services"},
             ("militaristic", "Military town"), {"9111": "Military town"},
             "National defence: people whose work is in NAICS 9111 Defence services.",
             "Counted where they live. The census count of serving members (the Encampment tier) "
             "overlaps it and is never added to it."),
    district("aqueduct", "Aqueduct & dam", "#3aa0a0", ["22"],
             {"2211": "Power utilities", "2213": "Water & sewer"},
             ("utility", "Utility town"), {"2211": "Power town", "2213": "Waterworks town"},
             "Utilities: electric power generation and distribution, water, sewage and gas."),
]
BY_ID = {d["id"]: d for d in CATALOG}
IDS = [d["id"] for d in CATALOG]


def rule() -> dict:
    return {"min_lq": MIN_LQ, "min_jobs": MIN_JOBS, "min_share": MIN_SHARE,
            "specialty_lq": SPECIALTY_LQ, "specialty_jobs": SPECIALTY_JOBS,
            "specialty_share": SPECIALTY_SHARE, "max_per_city": MAX_PER_CITY,
            "harbor_needs_water": True, "badge_lq": BADGE_LQ, "badge_share": BADGE_SHARE,
            "text": RULE_TEXT, "residence": RESIDENCE, "division_note": DIVISION_NOTE,
            "encampment": ENCAMPMENT}

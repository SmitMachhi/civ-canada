"""The citizen rows and their categories: which published members each category adds (and
subtracts), with labels, icons and the caveats the City View shows.

Helper module (no build()): used by citizen_rows.py and citizens.py. A category's `plus` and
`minus` are keys of the flat record citizen_rows.flat() makes for its row.
"""

from __future__ import annotations

FIGURES = {"workforce": 20, "age": 10, "commute": 10}
ROWS = {
    "workforce": "Employed residents 15+ by occupation (NOC 2021)",
    "age": "Residents by age",
    "commute": "Employed residents 15+ by how they got to work",
    "education": "Adults 25+ by highest certificate, diploma or degree",
    "origin": "Residents by immigrant status",
    "birthplace": "Residents by place of birth",
}
NOTES = {
    "commute": "May 2021, during COVID-19: many people worked at home. Worked at home comes "
               "from the Census Profile; the modes are commuters with a usual place of work or "
               "none fixed.",
    "origin": "Population in private households.",
    "birthplace": "Published for the 41 census metropolitan areas only; for a census "
                  "agglomeration only immigrant status is published.",
}
TOTALS = {"workforce": "all", "age": "Total - Age", "commute": "total",
          "education": "Total - Highest certificate, diploma or degree", "origin": "1513",
          "birthplace": "Total - Place of birth"}
TABLES = {"workforce": "98-10-0449 NOC", "age": "98-10-0020", "commute": "98-10-0457",
          "education": "98-10-0384", "origin": "Census Profile", "birthplace": "98-10-0302"}
# Why a row is empty for a place: the City View shows this in place of the row.
MISSING = {row: NOTES["birthplace"] if row == "birthplace"
           else "No figure for this place in the Census Profile." if row == "origin"
           else f"No figure for this place in Statistics Canada table {TABLES[row]}."
           for row in ROWS}
# A fill city (a census subdivision) is in none of the CMA and CA tables; its own Census Profile
# matches these rows only, so its other rows are empty for this reason (place of birth keeps its
# own reason: published for the 41 CMAs only).
CSD_ROWS = {"origin"}
MISSING_CSD = {row: "This place is a census subdivision, in none of the metropolitan-area "
                    "tables, and its Census Profile categories do not match this row's."
               for row in ROWS if row not in CSD_ROWS | {"birthplace"}}


def ages(lo: int, hi: int) -> list[str]:
    names = {0: "Under 1 year", 100: "100 years and over"}
    return [names.get(a, str(a)) for a in range(lo, hi + 1)]


def cat(row, key, label, icon, plus, minus=(), text=None) -> dict:
    lines = text or " + ".join(plus) + "".join(f" − {m}" for m in minus)
    return {"key": key, "label": label, "icon": icon, "lines": f"{TABLES[row]}: {lines}",
            "_plus": list(plus), "_minus": list(minus)}


def broad(row, key, label, icon, *digits) -> dict:
    """NOC broad categories without their management (TEER 0) major groups."""
    return cat(row, key, label, icon, list(digits), [d + "0" for d in digits])


W, E = "workforce", "education"
GROUPS = {
    "workforce": [
        cat(W, "executive", "Managers", "c-executive", ["00"] + [f"{d}0" for d in range(1, 10)]),
        broad(W, "engineer", "Scientists, engineers & coders", "c-engineer", "2"),
        broad(W, "scholar", "Teachers, lawyers, social workers & artists", "c-scholar",
              "4", "5"),
        broad(W, "healer", "Health workers", "c-healer", "3"),
        broad(W, "service", "Sales & service workers", "c-service", "6"),
        broad(W, "clerk", "Business, finance & office workers", "c-clerk", "1"),
        broad(W, "farmer", "Farm, forest, fishing & mine workers", "c-farmer", "8"),
        broad(W, "builder", "Trades, transport & equipment operators", "c-builder", "7"),
        broad(W, "maker", "Manufacturing & utilities workers", "c-maker", "9"),
    ],
    "age": [
        cat("age", "child", "Children (under 18)", "c-child", ages(0, 17),
            text="ages 0 to 17"),
        cat("age", "young", "Young adults (18-34)", "c-young", ages(18, 34),
            text="ages 18 to 34"),
        cat("age", "midlife", "Middle-aged (35-64)", "c-midlife", ages(35, 64),
            text="ages 35 to 64"),
        cat("age", "elder", "Elders (65+)", "c-elder", ages(65, 100),
            text="ages 65 and over"),
    ],
    "commute": [
        cat("commute", "drove_alone", "Drive alone", "c-car", ["Driver (only worker in vehicle)"]),
        cat("commute", "carpool", "Carpool", "c-carpool",
            ["Driver with 1 passenger", "Driver with 2 or more passengers",
             "Car, truck or van - as a passenger"]),
        cat("commute", "transit", "Public transit", "c-transit", ["Public transit"]),
        cat("commute", "walk", "Walk", "c-walk", ["Walked"]),
        cat("commute", "other", "Bike, motorcycle & other", "c-bike",
            ["Bicycle", "Motorcycle, scooter or moped", "Other method"]),
        cat("commute", "home", "Work at home", "c-home", ["Worked at home"]),
    ],
    "education": [
        cat(E, "less_than_hs", "No certificate, diploma or degree", "c-edu0",
            ["No certificate, diploma or degree"]),
        cat(E, "high_school", "High school or equivalent", "c-edu1",
            ["High (secondary) school diploma or equivalency certificate"]),
        cat(E, "trades", "Apprenticeship or trades", "c-trades",
            ["Apprenticeship or trades certificate or diploma"]),
        cat(E, "college", "College, CEGEP or university below bachelor", "c-college",
            ["College, CEGEP or other non-university certificate or diploma",
             "University certificate or diploma below bachelor level"]),
        cat(E, "bachelors", "Bachelor's degree", "c-edu3", ["Bachelor's degree"]),
        cat(E, "graduate", "Above bachelor: master's, doctorate, medicine", "c-edu4",
            ["University certificate or diploma above bachelor level",
             "Degree in medicine, dentistry, veterinary medicine or optometry",
             "Master's degree", "Earned doctorate"]),
    ],
    "origin": [
        cat("origin", "non_immigrant", "Non-immigrants", "c-non-immigrant", ["1514"]),
        cat("origin", "immigrant", "Immigrants", "c-immigrant", ["1515"]),
        cat("origin", "non_permanent", "Non-permanent residents", "c-non-permanent", ["1523"]),
    ],
    "birthplace": [
        cat("birthplace", "born_in_province", "Born in this province or territory", "c-local",
            ["In this province"]),
        cat("birthplace", "other_province", "Born in another province or territory",
            "c-newcomer", ["Inside Canada"], ["In this province"]),
        cat("birthplace", "outside_canada", "Born outside Canada", "c-abroad",
            ["Outside Canada"]),
    ],
}


def public_groups() -> dict:
    return {row: [{k: v for k, v in g.items() if not k.startswith("_")} for g in gs]
            for row, gs in GROUPS.items()}

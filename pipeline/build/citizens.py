"""Citizens: each city's mix of residents for the City View's person icons, from the 2021 Census:
occupation, age, commute, education, immigrant status and (for the 41 CMAs) place of birth.

Icon counts are computed here with largest-remainder rounding, so each row's figures add up to
its icon count and the browser only draws them. A row with a null member is null, never zeros.
A fill city (a census subdivision, Iqaluit) is in none of the CMA and CA tables: it gets only
the rows whose categories its own Census Profile publishes one to one (immigrant status); its
other rows are null (the Profile's age groups, occupation, commute and education categories do
not match the tables' categories).
"""

from __future__ import annotations

import json

from ..core.paths import WEB_DATA
from ..core.store import load_interim, write_web
from .citizen_check import check_citizens
from .citizen_groups import FIGURES, MISSING, MISSING_CSD, NOTES, ROWS, public_groups
from .citizen_rows import RULE, area_rows, commute, education, specialists

SOURCES = ["occupation_metros", "age_metros", "commute_metros", "education_metros",
           "birthplace_metros", "profile_citizens"]
REQUIRES = [*SOURCES, "cities.json", "world.json"]
PRODUCES = ["citizens.json"]


def born_here(src: dict, pruids: list[str], names: dict, part_ids: list[str] = ()):
    """People born in the province or territory where they live: per provincial part when the
    area has parts (Ottawa - Gatineau), else in its one province."""
    if part_ids:
        vals = [src["parts"][k][names[k[:2]]] for k in part_ids]
    else:
        vals = [src["provinces"][p][names[p]] for p in pruids]
    return None if None in vals else sum(vals)


def records(src: dict, key: str, cid: str | None) -> tuple[dict, float | None]:
    """The flat record of every row for one area: key "nation" or "cities" (with cid)."""
    def pick(name):
        block = src[name][key]
        return block if cid is None else block.get(cid)
    occ, age, com, edu = (pick(n) for n in SOURCES[:4])
    birth, prof = pick("birthplace_metros"), pick("profile_citizens")
    return {"workforce": occ, "age": age and age["counts"],
            "commute": com and prof and commute(com, prof),
            "education": edu and education(edu), "origin": prof,
            "birthplace": birth and {**birth, "In this province": None}}, age and age["median_age"]


def city_row(src, city, names, nat) -> dict | None:
    recs, median = records(src, "cities", city["id"])
    if len(city["id"]) == 7:  # a fill city: a census subdivision
        recs["origin"] = src["profile_citizens"]["csds"].get(city["id"])
    if all(r is None for r in recs.values()):
        return None
    if recs["birthplace"]:
        b = src["birthplace_metros"]
        parts = [k for k in b["parts"] if k[2:] == city["id"]]
        assert parts or len(city["provinces"]) == 1, city["id"]
        recs["birthplace"]["In this province"] = born_here(
            {"provinces": {city["provinces"][0]: recs["birthplace"]}, "parts": b["parts"]},
            city["provinces"][:1], names, parts)
    rows = area_rows(recs, median)
    return {**rows, "specialists": specialists(rows, nat)}


def build() -> None:
    src = {name: load_interim(name) for name in SOURCES}
    world = json.loads((WEB_DATA / "world.json").read_text(encoding="utf-8"))
    cities = json.loads((WEB_DATA / "cities.json").read_text(encoding="utf-8"))
    names = {p["pruid"]: p["name"] for p in world["provinces"]}
    recs, median = records(src, "nation", None)
    recs["birthplace"]["In this province"] = born_here(src["birthplace_metros"], list(names),
                                                       names)
    nat = area_rows(recs, median)
    rows = {c["id"]: city_row(src, c, names, nat) for c in cities}
    write_web("citizens.json", {
        "version": 1, "vintage": "2021 Census", "year": 2021, "sources": SOURCES,
        "figures": FIGURES, "rows": ROWS, "notes": NOTES, "missing": MISSING,
        "missing_csd": MISSING_CSD, "groups": public_groups(),
        "rule": RULE, "national": {**nat, "specialists": []}, "cities": rows})
    print(f"    {sum(1 for r in rows.values() if r)} of {len(rows)} cities, "
          f"{sum(1 for r in rows.values() if r and r['birthplace'])} with place of birth")


def check(web_dir) -> list[tuple[str, str]]:
    return check_citizens(web_dir)

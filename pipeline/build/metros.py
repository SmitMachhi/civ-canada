"""Which CSD names a city and where its point is: the rules of docs/DATA_CONTRACTS.md, "Metro
equivalent". The same rules are written to nation.json `rules` as text.

Helper module (no build()): used by cities.py.
"""

from __future__ import annotations

import re

CAPITAL_CMA = "505"  # Ottawa - Gatineau: the one hard-coded id
POINT_CODES = ("CITY", "TOWN", "VILG", "MUN1", "MUN2", "HAM", "UNP")
RULES = {
    "cities": "Every census metropolitan area (CMA) and census agglomeration (CA) of Statistics "
    "Canada's 2021 Statistical Area Classification is a city: 41 CMAs (metro) and 111 CAs.",
    "principal": "A city's principal census subdivision (CSD) is, among its member CSDs whose name "
    "(without \" (Part)\" and cut at \" / \") equals the first name in the city's title (cut at "
    "\" - \" or \" / \"), the one with the largest 2021 Census population; if none matches, the "
    "most populous member.",
    "point": "A city sits at the Canadian Geographical Names Database point named like its "
    "principal CSD, in the same province or territory, of the first kind present among city, "
    "town, village, municipality (MUN1, MUN2), hamlet and unincorporated area.",
    "centre": "If that point lies in no 2021 population centre, the city sits instead at the "
    "centroid of the most populous population centre (2021 Census) whose centroid lies inside its "
    "CMA or CA boundary; if there is none, the point stays.",
    "footprint": "A city covers the Canadian land hexes where at least 4 of 7 sample points fall "
    "inside its CMA or CA boundary, plus the hex of its banner.",
    "cell": "A city stands on a land hex of its principal census subdivision's province, within "
    "2 rings of the hex under its point (8 if none of those is in that province). If a hex of "
    "that province touching its CMA or CA boundary, or under its point, shows the principal "
    "subdivision's census division, it takes the nearest hex showing that division; otherwise "
    "the hex nearest its point. Bigger cities choose first. A city whose hex is taken goes to "
    "its best free hex, and trades with the bigger city holding its first choice when neither "
    "then loses its province or its own division, the bigger city's new hex centre is within "
    "one hex radius of its point, and their summed distance to their points falls.",
    "capital": "Ottawa - Gatineau is the capital region.",
    "fill": "A province or territory with no CMA or CA gets one city: its most populous census "
    "subdivision in the 2021 Census. That city's figures are the census subdivision's own Census "
    "Profile; its GDP is an estimate like every non-CMA city's, it has no yearly population "
    "estimate (null), and it covers only its banner's hex.",
}


def normal(name: str) -> str:
    """A member CSD name without " (Part)" and cut at the first " / "."""
    return re.sub(r" \(Part\)$", "", name).split(" / ")[0]


def first_name(title: str) -> str:
    """The first name in an area title: cut at the first " - " or " / "."""
    return re.split(r" - | / ", title)[0]


def fill_areas(pruids: list[str], areas: list[dict], population: dict, names: dict) -> list[dict]:
    """The "fill" rule: one single-CSD area for each province with no CMA or CA member CSD.
    Its id is the CSDUID, and `dguid` keys its Census Profile record."""
    covered = {c["csduid"][:2] for a in areas for c in a["csds"]}
    out = []
    for pr in pruids:
        if pr in covered:
            continue
        pool = [k for k, v in population.items() if k[:2] == pr and v is not None]
        assert pool, f"{pr}: no census subdivision with a population"
        top = max(pool, key=lambda k: population[k])
        out.append({"cmauid": top, "title": names[top], "metro": False, "dguid": "2021A0005" + top,
                    "csds": [{"csduid": top, "name": names[top]}]})
    return out


def principal_csd(area: dict, population: dict) -> dict:
    """The member CSD {csduid, name} that names the area, by the "principal" rule."""
    first = first_name(area["title"])
    named = [c for c in area["csds"] if normal(c["name"]) == first]
    pool = [c for c in named or area["csds"] if population.get(c["csduid"]) is not None]
    assert pool, f"{area['cmauid']}: no candidate CSD with a population"
    best = max(pool, key=lambda c: population[c["csduid"]])  # first of equals: page order
    return {"csduid": best["csduid"], "name": normal(best["name"])}


def point_index(places: list[dict]) -> dict:
    """(name, province name) -> CGNDB rows of the kinds a city point may be."""
    out: dict = {}
    for p in places:
        if p["code"] in POINT_CODES:
            out.setdefault((p["name"], p["province"]), []).append(p)
    return out


def city_point(index: dict, name: str, province: str) -> dict:
    """The one CGNDB row of the first kind present; a miss or a tie is an error."""
    rows = index.get((name, province), [])
    assert rows, f"no CGNDB point named {name!r} in {province}"
    rank = min(POINT_CODES.index(r["code"]) for r in rows)
    top = [r for r in rows if POINT_CODES.index(r["code"]) == rank]
    assert len(top) == 1, f"{len(top)} {POINT_CODES[rank]} points named {name!r} in {province}"
    return top[0]


def display_names(title: str) -> tuple[str, str]:
    """(name, full): full is the SAC title; name its first part, before " - " and " / "."""
    return first_name(title), title

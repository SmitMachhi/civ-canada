"""Landmarks: the one hand-made list in the project, each row an editorial pick joined to its
Wikidata item, position and kind, drawn by hand-written art.

Signatures stand on their city's own tile; sites stand on their own shore hex like a port. A site
whose row names the same place as a wonder merges into it: the wonder keeps its data and takes the
site's art. Everything except the pick itself comes from Wikidata (sources/wikidata_landmarks).
"""

from __future__ import annotations

import json

from ..core.paths import WEB_DATA
from ..core.store import load_interim, load_interim_payload, write_web
from ..landmark_list import EDITORIAL, SITES, SIGNATURES
from .landmark_check import check_landmarks
from .landmark_place import assemble
from .landmark_rank import TOP, choose, ranked

REQUIRES = ["_world", "statcan_boundaries", "wikidata_landmarks", "cities.json",
            "wonders.json", "infrastructure.json"]
PRODUCES = ["landmarks.json"]

RULE_PLACEMENT = (
    "A landmark stands on the hex holding its Wikidata coordinate, unless that hex holds a "
    "city, the banner of a big city, a wonder, a port or an earlier landmark of the list, or "
    "is open water: then it stands on the nearest free hex of its province or territory, at "
    "most 75 km away, and its tooltip says how far it moved. One landmark per hex; the higher "
    "ranked keeps a hex. A landmark whose Wikidata point lies in another province "
    "or territory than the list gives is left out, as is one with no free hex in reach.")
RULE_MERGE = (
    "A landmark that is the same place as a wonder chosen by data (named so in the list, or "
    "with the wonder's own name on Wikidata) is not drawn twice: the wonder keeps its figures "
    "and is drawn with the landmark's art.")
def rule_choice(pool: int, retrieved: str) -> str:
    return (f"An editorial pool of {pool} candidates, made by hand; the map draws the {TOP} "
            "with the most Wikipedia language editions (articles in the most languages, "
            f"from Wikidata, retrieved {retrieved}), ties broken by the pool's order. A "
            "candidate that cannot be drawn is passed over and the next one is drawn.")


RULE_SIGNATURE = (
    "A city's signature landmark is drawn on the city's own tile when its Wikidata point lies "
    "in the city's area or within two hexes of it.")


def build() -> None:
    world = load_interim("_world")
    data = load_interim("wikidata_landmarks")
    payload = load_interim_payload("wikidata_landmarks")
    names = {p["pruid"]: p["name"]
             for p in load_interim("statcan_boundaries")["provinces"]}
    cities = json.loads((WEB_DATA / "cities.json").read_text(encoding="utf-8"))
    wonders = json.loads((WEB_DATA / "wonders.json").read_text(encoding="utf-8"))["wonders"]
    ports = json.loads((WEB_DATA / "infrastructure.json")
                       .read_text(encoding="utf-8"))["ports"]
    order = ranked(SIGNATURES, SITES, data["items"])
    rows = lambda kind: [r for k, r, _, _ in order if k == kind]
    placed = assemble(rows("signature"), rows("site"), data["items"], world, names, cities,
                      wonders, ports)
    signatures, sites, wonder_art, left_out = choose(order, *placed)
    pool = len(order)
    write_web("landmarks.json", {
        "version": 1, "editorial": EDITORIAL, "source": "wikidata_landmarks",
        "retrieved": data["retrieved"], "vintage": payload["vintage"], "pool": pool,
        "top": TOP,
        "rules": {"choice": rule_choice(pool, data["retrieved"]),
                  "placement": RULE_PLACEMENT, "merge": RULE_MERGE,
                  "signature": RULE_SIGNATURE},
        "signatures": signatures, "sites": sites, "wonder_art": wonder_art,
        "left_out": left_out})
    print(f"    {len(signatures)} signatures, {len(sites)} sites, "
          f"{len(wonder_art)} wonder art, {len(left_out)} left out")


def check(web_dir) -> list[tuple[str, str]]:
    return check_landmarks(web_dir)

"""Disasters: every event of the Canadian Disaster Database (Public Safety Canada), with its
published type, dates, place, counts and costs, on the map at its published point, and counted
by province or territory. The database ends in December 2022.

Costs are dollars as published: the file does not say they are inflation-adjusted, so they are
not comparable across years. TOTAL_COST is the sum of the payment columns wherever it is above 0;
it is 0 only where no payment column is above 0, including events whose comment describes damage,
so a total of 0 means not reported and is left out (null). No event is placed by guess. The count
per census division (the Disasters lens and divisions.json `disasters`) is division_disasters.py's,
not this file's.
"""

from __future__ import annotations

from collections import Counter

from ..core.geo import MapProjection, Shape, ShapeIndex
from ..core.hexgrid import HexGrid
from ..core.store import load_interim, load_interim_payload, write_web
from .disaster_check import check_disasters

REQUIRES = ["_world", "cdd", "statcan_boundaries"]
PRODUCES = ["disasters.json"]
GROUPS = ["Natural", "Technology", "Conflict"]

NOTES = {
    "end": "The Canadian Disaster Database ends in December 2022 (last event {last}): nothing "
           "later is in it.",
    "costs": "Costs are in dollars as published. The file does not say they are adjusted for "
             "inflation, so costs of different years are not comparable. A total cost the file "
             "gives as 0 reads not reported: it is 0 only where no payment is recorded.",
    "map": "Events are drawn at the point the database publishes; events published as an area "
           "or with no location are counted but not drawn.",
    "provinces": "A province or territory counts every event whose province list names it, so "
                 "an event in several is counted in each. Deaths are summed only over events "
                 "that name that province alone, as published (a lower bound). {unknown} "
                 "events that name one province publish no death count.",
    "abroad": "The database also lists {abroad} events outside Canada that affected Canadians, "
              "labelled outside Canada and kept out of province counts: an event is outside "
              "Canada when its published point lies in no province or territory and its "
              "province list is empty.",
}

LABELS = {"dead": "dead in events naming it alone, a lower bound",
          # an event whose published end date is before its start date (shown, never corrected)
          "end_before_start": "dates as published: the end is before the start",
          "abroad": "outside Canada"}


def published_costs(costs: dict) -> dict:
    """The cost columns the file fills; a total of 0 is not reported (see the module doc)."""
    return {k: v for k, v in costs.items()
            if v is not None and not (k == "total_cost" and v == 0)}


def event_row(e: dict, proj, grid, index) -> dict:
    x = y = cell = None
    point = e["point"]
    abroad = bool(point) and not e["provinces"] and index.locate(*proj(*point)) < 0
    if point:
        px, py = proj(*point)
        if grid.cell_at(px, py) >= 0:
            x, y, cell = round(px, 1), round(py, 1), grid.cell_at(px, py)
    return {"id": e["id"], "category": e["category"], "group": e["group"],
            "subgroup": e["subgroup"], "type": e["type"], "type_name": e["type_name"],
            "start": e["start"], "end": e["end"], "place": e["place"], "dead": e["dead"],
            "injured": e["injured"], "evacuated": e["evacuated"],
            "costs": published_costs(e["costs"]),
            "provinces": e["provinces"], "international": e["international"],
            "abroad": abroad, "x": x, "y": y, "cell": cell}


def by_province(events: list[dict], pruids: list[str]) -> dict:
    out = {p: {"events": 0, "disasters": 0, "by_group": dict.fromkeys(GROUPS, 0), "dead": 0,
               "since_2000": 0, "dead_unknown": 0} for p in pruids}
    for e in events:
        for p in e["provinces"]:
            row = out[p]
            row["events"] += 1
            row["disasters"] += e["category"] == "Disaster"
            row["by_group"][e["group"]] += 1
            # an event naming several provinces (an epidemic) publishes one national toll
            if len(e["provinces"]) == 1:
                row["dead"] += e["dead"] or 0
                row["dead_unknown"] += e["dead"] is None
            row["since_2000"] += e["start"] >= "2000"
    return out


def build() -> None:
    world = load_interim("_world")
    proj, grid = MapProjection(**world["projection"]), HexGrid(**world["grid"])
    raw = load_interim("cdd")["events"]
    assert {e["group"] for e in raw} <= set(GROUPS)
    bounds = load_interim("statcan_boundaries")
    index = ShapeIndex([Shape([[proj(lon, lat) for lon, lat in r] for r in p["rings"]])
                        for p in bounds["provinces"]], cell_km=100)
    events = [event_row(e, proj, grid, index) for e in raw]
    last = max(e["start"] for e in events)
    groups = [{"id": g, "subgroups": sorted({e["subgroup"] for e in events if e["group"] == g})}
              for g in GROUPS]
    provinces = by_province(events, world["provinces"])
    unknown = sum(row["dead_unknown"] for row in provinces.values())
    abroad = sum(e["abroad"] for e in events)
    national = {"events": len(events), "mapped": sum(e["cell"] is not None for e in events),
                "by_group": dict(Counter(e["group"] for e in events)),
                "international": sum(e["international"] for e in events),
                "no_province": sum(not e["provinces"] for e in events), "dead_unknown": unknown,
                "abroad": abroad}
    write_web("disasters.json", {
        "version": 1, "vintage": load_interim_payload("cdd")["vintage"], "sources": ["cdd"],
        "last_event": last, "labels": LABELS,
        "notes": {**NOTES, "end": NOTES["end"].format(last=last),
                  "provinces": NOTES["provinces"].format(unknown=unknown),
                  "abroad": NOTES["abroad"].format(abroad=abroad)},
        "groups": groups, "events": events,
        "provinces": provinces, "national": national})
    print(f"    {len(events)} events, {national['mapped']} drawn at their point; "
          f"last {last}; {national['by_group']}; {abroad} abroad")
    for e in sorted((e for e in events if e["abroad"]), key=lambda e: e["id"]):
        cost = e["costs"].get("total_cost")
        print(f"    abroad: {e['id']} {e['place']} "
              f"{f'${cost:,.0f}' if cost is not None else 'cost not reported'}")


def check(web_dir) -> list[tuple[str, str]]:
    return check_disasters(web_dir)

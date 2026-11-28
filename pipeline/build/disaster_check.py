"""disasters.json against docs/DATA_CONTRACTS.md, with counts by group and by province.

Helper module (no build()): disasters.py exposes check_disasters as its check(web_dir).
"""

from __future__ import annotations

from collections import Counter

from ..checks.report import is_int, is_num
from .resource_check import load

KEYS = {"version", "vintage", "sources", "last_event", "notes", "groups", "events", "provinces",
        "national", "labels"}
EVENT_KEYS = {"id", "category", "group", "subgroup", "type", "type_name", "start", "end",
              "place", "dead", "injured", "evacuated", "costs", "provinces", "international",
              "abroad", "x", "y", "cell"}
NOTE_KEYS = {"end", "costs", "map", "provinces", "abroad"}


def event_error(e, groups: set, pruids: set, n_cells: int) -> str | None:
    if not isinstance(e, dict) or set(e) != EVENT_KEYS:
        return "keys"
    if e["group"] not in groups or not set(e["provinces"]) <= pruids:
        return "group or province"
    if not isinstance(e["abroad"], bool):
        return "abroad must be a bool"
    if e["abroad"] and e["provinces"]:
        return "abroad event names a province"
    if not all(v is None or (is_int(v) and v >= 0) for v in (e["dead"], e["injured"],
                                                            e["evacuated"])):
        return "counts must be whole numbers or null"
    if not all(is_num(v) for v in e["costs"].values()):
        return "costs must be numbers (absent when not published)"
    if e["costs"].get("total_cost", 1) <= 0:
        return "a total cost of 0 or less is not reported: leave it out"
    point = (e["x"], e["y"], e["cell"])
    if any(v is None for v in point) != all(v is None for v in point):
        return "x, y and cell are all set or all null"
    if e["cell"] is not None and not (is_int(e["cell"]) and 0 <= e["cell"] < n_cells):
        return "cell"
    return None


def early_ends(events: list[dict]) -> list[str]:
    rows = sorted((e for e in events if e["end"] is not None and e["end"] < e["start"]),
                  key=lambda e: e["id"])
    return [f"{e['id']} ({e['start']} to {e['end']})" for e in rows]


def province_errors(doc: dict, pruids: list) -> list[str]:
    if list(doc["provinces"]) != pruids:
        return ["provinces must hold all 13 pruids in world order"]
    count = Counter(p for e in doc["events"] for p in e["provinces"])
    unknown = Counter(e["provinces"][0] for e in doc["events"]
                      if len(e["provinces"]) == 1 and e["dead"] is None)
    out = [f"province {p}: {row['events']} events, the events list {count[p]}"
           for p, row in doc["provinces"].items() if row["events"] != count[p]]
    for p, row in doc["provinces"].items():
        du = row.get("dead_unknown")
        if not (is_int(du) and du >= 0):
            out.append(f"province {p}: dead_unknown must be a non-negative whole number")
        elif du != unknown[p]:
            out.append(f"province {p}: dead_unknown {du}, the events list {unknown[p]}")
    return out


def check_disasters(web_dir) -> list[tuple[str, str]]:
    doc = load(web_dir, "disasters.json")
    if doc is None:
        return [("NOTE", "disasters.json not built")]
    if not isinstance(doc, dict) or set(doc) != KEYS or set(doc["notes"]) != NOTE_KEYS:
        return [("FAIL", f"disasters.json: keys must be {sorted(KEYS)}, notes "
                         f"{sorted(NOTE_KEYS)}")]
    world = load(web_dir, "world.json") or {"owner": [], "provinces": []}
    pruids = [p["pruid"] for p in world["provinces"]]
    groups = {g["id"] for g in doc["groups"]}
    events = doc["events"]
    bad = Counter(e for e in (event_error(ev, groups, set(pruids), len(world["owner"]))
                              for ev in events) if e)
    out = [("FAIL", f"disasters.json: {n} events: {e}") for e, n in bad.items()]
    labels = doc["labels"]
    if not isinstance(labels, dict) or not isinstance(labels.get("dead"), str) \
            or not labels["dead"].strip():
        out.append(("FAIL", "disasters.json: labels.dead must be a non-empty string"))
    if not isinstance(labels.get("abroad"), str) or not labels["abroad"].strip():
        out.append(("FAIL", "disasters.json: labels.abroad must be a non-empty string"))
    abroad = sum(e["abroad"] for e in events)
    if doc["national"].get("abroad") != abroad:
        out.append(("FAIL", f"disasters.json: national.abroad "
                            f"{doc['national'].get('abroad')} but {abroad} abroad events"))
    if str(abroad) not in doc["notes"]["abroad"]:
        out.append(("FAIL", "disasters.json: abroad note must state the abroad count"))
    out += [("FAIL", f"disasters.json: {e}") for e in province_errors(doc, pruids)]
    if not all(doc["notes"].values()) or doc["last_event"] not in doc["notes"]["end"]:
        out.append(("FAIL", "disasters.json: notes must state the end date and the cost caveat"))
    if str(doc["national"].get("dead_unknown")) not in doc["notes"]["provinces"]:
        out.append(("FAIL", "disasters.json: provinces note must state the national dead_unknown"))
    if out:
        return out
    mapped = sum(e["cell"] is not None for e in events)
    per = {p: r["events"] for p, r in doc["provinces"].items()}
    out = [("PASS", f"disasters.json: {len(events)} events to {doc['last_event']}, {mapped} "
                    f"drawn at their point; {dict(Counter(e['group'] for e in events))}"),
           ("NOTE", f"disasters.json: events naming each province {per}")]
    early = early_ends(events)
    if early:
        out.append(("NOTE", f"disasters.json: {len(early)} events end before they start, "
                            "dates kept as published: " + ", ".join(early)))
    return out

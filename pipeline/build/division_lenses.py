"""Division lenses: each hex shows the published figure of the one census division it is assigned
to (world.json `division`, the division its tooltip names), with the lenses' metadata.

Helper module (no build()): lenses.py appends division_lenses() after its own lenses; divisions.py
reads division_metrics() so a lens and its divisions.json column agree. check() verifies that every
division lens value equals its hex's division's divisions.json value.
"""

from __future__ import annotations

from pathlib import Path

from ..core import lensfiles
from ..core.store import load_interim
from .division_disasters import counts as disaster_counts, describe as describe_disasters
from .division_faith import categories, faith_figures
from .division_fields import division_figures
from .division_health import INDICATORS, convert, coverage, provider_coverage, wellbeing
from .division_meta import FAITH_TRADITION, LENSES, OMITTED, wellbeing_description
from .division_provider import figures as provider_figures
from .resource_check import load

SOURCES = ["profile_divisions", "education_divisions", "commute_divisions", "census_religion",
           "cchs_health", "health_regions_2023", "broadband", "health_provider", "cdd", "cgndb",
           "sgc_2021", "health_regions_2015"]


def division_metrics(cduids: list[str], rings_of: dict) -> tuple[dict, dict, list]:
    """cduid -> every L6 figure; what the lens texts state (wellbeing stats, disasters
    summary); the faith categories. rings_of = cduid -> the division's 2021 rings."""
    src = {s: load_interim(s) for s in SOURCES}
    figs = division_figures(cduids, src["profile_divisions"], src["education_divisions"],
                            src["commute_divisions"], src["broadband"])
    health = convert(src["cchs_health"], src["health_regions_2023"], cduids)
    index, stats = wellbeing(health)
    faith = faith_figures(src["census_religion"], cduids)
    provider = provider_figures(src["health_provider"], src["health_regions_2023"],
                                src["health_regions_2015"], cduids)
    hazards, summary = disaster_counts(src["cdd"]["events"], src["cgndb"]["places"], rings_of,
                                       cduids, [p["name"] for p in src["sgc_2021"]["provinces"]])
    for c in cduids:
        figs[c].update({**health[c], **faith[c], "wellbeing": index[c], "provider": provider[c],
                        "disasters": hazards[c]})
    return figs, {"wellbeing": stats, "disasters": summary}, categories(src["census_religion"],
                                                                       cduids)


def by_hex(division: list[int], vals: list) -> list:
    """Per cell: the value of the cell's assigned division (null off Canadian land)."""
    return [vals[k] if k >= 0 else None for k in division]


def division_lenses(world: dict, rings_of: dict) -> tuple[list, list]:
    """The L6 lenses in LENSES order, and the omitted upstream lenses."""
    cduids = world["divisions"]
    figs, stats, cats = division_metrics(cduids, rings_of)
    out = []
    for meta in LENSES:
        lens = {**meta}
        key = lens.pop("column")
        vals = [figs[c][key] for c in cduids]
        if lens["format"] == "category":
            ids = [c["id"] for c in cats]
            vals = [None if v is None else ids.index(v) for v in vals]
            lens.update(FAITH_TRADITION(cats))
        lens["values"] = by_hex(world["division"], vals)
        out.append(annotate(lens, stats))
    assert set(INDICATORS) <= set(figs[cduids[0]])
    return out, OMITTED


def annotate(lens: dict, stats: dict) -> dict:
    """The lens with the text that comes from its sources' files (period, coverage, reference,
    the disasters counted and left out)."""
    cchs = load_interim("cchs_health")
    if lens["id"] == "wellbeing":
        lens["description"] = wellbeing_description(stats["wellbeing"], cchs["period"])
        lens["note"] += " " + coverage(cchs)
    if lens["id"] == "provider":
        lens["note"] += " " + provider_coverage(load_interim("health_provider"), cchs)
    if lens["id"] == "broadband":
        lens["note"] += f" Reference date: {load_interim('broadband')['reference']}."
    if lens["id"] == "disasters":
        desc, lens["note"] = describe_disasters(stats["disasters"])
        lens["description"] = desc + lens["description"]  # + the meta's hex rule
    return lens


def mismatches(world: dict, divisions: dict, lens: dict, column: str) -> list[int]:
    """Cells where the lens value is not the assigned division's divisions.json value."""
    j = divisions["columns"].index(column)
    vals = [r[j] for r in divisions["rows"]]
    if lens["format"] == "category":
        ids = [c["id"] for c in lens["categories"]]
        vals = [None if v is None else ids.index(v) for v in vals]
    want = by_hex(world["division"], vals)
    return [i for i, (a, b) in enumerate(zip(lens["values"], want)) if a != b]


def unshown(world: dict, divisions: dict) -> tuple[list[str], int]:
    """(['cduid name (people)'] of the divisions no hex is assigned to, their combined people)."""
    col = {c: j for j, c in enumerate(divisions["columns"])}
    shown = set(world["division"])
    rows = [r for k, r in enumerate(divisions["rows"]) if k not in shown]
    rows.sort(key=lambda r: -(r[col["population"]] or 0))
    return ([f"{r[0]} {r[col['name']]} ({r[col['population']] or 0:,})" for r in rows],
            sum(r[col["population"]] or 0 for r in rows))


def check(web_dir) -> list[tuple[str, str]]:
    world, index = load(web_dir, "world.json"), load(web_dir, "lenses.json")
    divisions = load(web_dir, "divisions.json")
    if world is None or index is None or divisions is None:
        return [("NOTE", "division lenses: world, lenses or divisions.json not built")]
    doc, _ = lensfiles.join(Path(web_dir), index)
    lenses = {lens["id"]: lens for lens in doc["lenses"] if "values" in lens}
    out, n = [], 0
    for meta in LENSES:
        lens = lenses.get(meta["id"])
        if lens is None or meta["column"] not in divisions["columns"]:
            out.append(("FAIL", f"division lens {meta['id']}: lens or column missing"))
            continue
        bad = mismatches(world, divisions, lens, meta["column"])
        n += 1
        if bad:
            out.append(("FAIL", f"division lens {meta['id']}: {len(bad)} hexes differ from "
                                f"their division's {meta['column']}, e.g. cells {bad[:3]}"))
    names, people = unshown(world, divisions)
    note = ("NOTE", f"division lenses: {len(names)} divisions are on no hex ({people:,} people): "
                    f"{'; '.join(names) or 'none'}")
    return (out or [("PASS", f"division lenses: all {n} show each hex's assigned division's "
                             "divisions.json value")]) + [note]

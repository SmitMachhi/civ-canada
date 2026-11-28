"""The data-quality report: population conservation of the density lens, divisions no hex
sample hits, cities on water or sharing a cell, null and zero yields, growth coverage, rivers and
lens nulls."""

from __future__ import annotations

import math
from collections import Counter, defaultdict

from .report import Report, is_int, is_num, sample

# Density lens total vs the census division total. Tight because lenses.py uses the same land-share
# formula, so this mainly catches dropped or double-counted people.
CONSERVATION_TOLERANCE = 0.005
LENS_NULL_WARN = 0.05  # share of Canadian land cells with a null lens value


def quality_density(r: Report, ctx: dict, lenses: dict, samples, div_pop: dict) -> float | None:
    """Σ density × land area over Canadian cells vs the census total of the map's divisions."""
    dens = next((lens for lens in lenses.get("lenses", []) if isinstance(lens, dict)
                 and lens.get("id") == "density"), None)
    vals = dens.get("values") if dens else None
    if not isinstance(vals, list) or len(vals) != ctx["n"] or not ctx["owner"]:
        r.note("density conservation: no usable density lens")
        return None
    if not div_pop:
        r.note("density conservation: no census division populations (no census_population "
               "interim)")
        return None
    hex_area = 1.5 * math.sqrt(3) * ctx["grid"]["radius"] ** 2
    total = 0.0
    for i, v in enumerate(vals):
        if v is None or ctx["owner"][i] < 0:
            continue
        s = samples[i] if samples and i < len(samples) else None
        land = sum(1 for k in s if k >= 0) / len(s) if s else 1.0
        total += v * hex_area * land
    census = sum(div_pop.values())
    ratio = total / census
    msg = (f"density conservation: Σ density × land area = {total / 1e6:.2f}M vs census "
           f"division total {census / 1e6:.2f}M ({ratio:.2%}; tolerance "
           f"±{CONSERVATION_TOLERANCE:.1%}; land share "
           f"{'from _world samples' if samples else 'assumed 1'})")
    (r.ok if abs(ratio - 1) <= CONSERVATION_TOLERANCE else r.warn)(msg)
    return ratio


def consistent(ratio: float | None, pop: float, total: float) -> bool:
    """True if the density ratio vouches for `pop` people being on the map: dropping them would
    move it by their whole share, so it must be within half of that (and the tolerance)."""
    return ratio is not None and abs(ratio - 1) < min(CONSERVATION_TOLERANCE, pop / total / 2)


def quality_divisions(r: Report, world_interim: dict | None, div_pop: dict, ratio) -> list:
    """Divisions with people that no hex sample hits. A group of them is a WARN unless the density
    lens conserves population to within the smaller of the tolerance and half that group's share:
    dropping the group would move the ratio by its whole share, so only then is the ratio evidence
    that they are placed (residents.py puts each in the hex nearest its centroid)."""
    if not world_interim or "division_samples" not in world_interim:
        r.note("division coverage: _world interim missing")
        return []
    cduids = world_interim["divisions"]
    hit = {k for s in world_interim["division_samples"] for k in s if k >= 0}
    hit |= {k for k in world_interim.get("division") or [] if is_int(k) and k >= 0}
    unsampled = [(cduids[k], div_pop[cduids[k]]) for k in range(len(cduids))
                 if k not in hit and cduids[k] in div_pop]
    if not unsampled:
        r.ok("division coverage: every division with people is hit by a hex sample")
        return []
    total, un_pop = sum(div_pop.values()), sum(p for _, p in unsampled)
    placed = consistent(ratio, un_pop, total)
    (r.note if placed else r.warn)(
        f"division coverage: {len(unsampled)} divisions ({sample(c for c, _ in unsampled)}; "
        f"{un_pop:,.0f} people, {un_pop / total:.2%}) are hit by no sample; "
        + ("the density ratio is consistent with them being placed by their centroid" if placed
           else "the density ratio cannot confirm they are placed (residents.py must place them)"))
    return unsampled


def quality_centroids(r: Report, ctx: dict, world_interim: dict, unsampled: list, rings: dict,
                      ratio, total: float) -> None:
    """Whether each unsampled division's centroid (of its largest ring) is on a Canadian land
    cell; residents.py snaps it to the nearest one otherwise, which the density ratio must
    confirm."""
    from ..build.residents import division_point
    from ..core.geo import MapProjection
    from ..core.hexgrid import HexGrid

    proj, grid = MapProjection(**world_interim["projection"]), HexGrid(**ctx["grid"])
    off = []
    for cduid, pop in unsampled:
        cell = grid.cell_at(*division_point(proj, rings[cduid])) if cduid in rings else -1
        if cell < 0 or ctx["owner"][cell] < 0:
            off.append((cduid, pop))
    if not off:
        r.ok("division coverage: every unsampled division's centroid is on a Canadian land cell")
        return
    placed = consistent(ratio, sum(p for _, p in off), total)
    (r.note if placed else r.warn)(
        f"division coverage: {len(off)} unsampled divisions have their centroid off Canadian land "
        f"({sample(c for c, _ in off)}); " + ("the density ratio is consistent with them being "
        "snapped onto land" if placed else "unless residents.py snaps them they are dropped"))


def quality_cities(r: Report, ctx: dict, cities: list) -> None:
    owner = ctx["owner"]
    if owner:
        wet = [c["name"] for c in cities if is_int(c.get("cell")) and 0 <= c["cell"] < ctx["n"]
               and owner[c["cell"]] < 0]
        names = f" ({sample(wet, 8)})" if wet else ""
        (r.warn if wet else r.ok)(f"cities on non-land cells: {len(wet)}{names}")
    by_cell = defaultdict(list)
    for c in cities:
        by_cell[c.get("cell")].append(c.get("name"))
    shared = {cell: names for cell, names in by_cell.items() if len(names) > 1}
    names = f" ({sample(['+'.join(v) for v in shared.values()], 6)})" if shared else ""
    (r.warn if shared else r.ok)(f"cells holding more than one city: {len(shared)}{names}")


def quality_null_yields(r: Report, name: str, rows: list, published: dict | None = None) -> None:
    """Null and zero yields. A zero is a WARN (a stand-in for unknown?) unless `published`
    ({row id: {yield key: value}}, recomputed from the census_profile interim) says 0 too."""
    nulls, zeros, confirmed = Counter(), Counter(), Counter()
    for row in rows:
        src = (published or {}).get(row.get("id")) or {}
        for k, v in (row.get("yields") or {}).items():
            if v is None:
                nulls[k] += 1
            elif v == 0:
                (confirmed if src.get(k) == 0 else zeros)[k] += 1
    r.note(f"{name} null yields: {dict(nulls) or 'none'}")
    if confirmed:
        r.note(f"{name} yields of 0 published as 0 by the census (small areas): {dict(confirmed)}")
    if zeros:
        r.warn(f"{name} yields exactly 0 (a stand-in for unknown?): {dict(zeros)}")


def published_city_yields(profile: dict | None) -> dict:
    """{city id: worker yields} recomputed from the census_profile interim: real zeros vs bugs."""
    if not profile:
        return {}
    from ..build.yields import economy

    geos = profile.get("data", {}).get("geos") or {}
    return {d[9:]: economy(rec, None, 0)["yields"] for d, rec in geos.items()
            if d[4:9] in ("S0503", "S0504", "A0005")}


def quality_growth(r: Report, name: str, rows: list) -> None:
    """How many rows have a growth rate (see pipeline/build/growth.py for when a row has none)."""
    if not rows:
        return
    have = [row["growth"] for row in rows if is_num(row.get("growth"))]
    years = next((row.get("growth_years") for row in rows if row.get("growth_years")), None)
    span = f" {years[0]}→{years[1]}" if isinstance(years, list) and len(years) == 2 else ""
    rng = f", range {min(have):+.1%} … {max(have):+.1%}" if have else ""
    r.note(f"{name} growth{span}: {len(have)} of {len(rows)} have a rate{rng}")


def quality_rivers(r: Report, ctx: dict) -> None:
    w, h = ctx["width"], ctx["height"]
    if not (is_num(w) and is_num(h)):
        return
    outside_all, stray = [], 0
    for rv in ctx["rivers"]:
        pts = rv.get("pts") if isinstance(rv, dict) else None
        if not isinstance(pts, list):
            continue
        inside = [0 <= pts[j] <= w and 0 <= pts[j + 1] <= h for j in range(0, len(pts) - 1, 2)]
        if not any(inside):
            outside_all.append(rv.get("name"))
        stray += inside.count(False)
    if outside_all:
        r.warn(f"rivers entirely outside the map: {len(outside_all)} ({sample(outside_all)})")
    elif stray:
        r.warn(f"rivers: {stray} vertices outside the map (contract says clipped)")
    else:
        r.ok(f"rivers: all {len(ctx['rivers'])} inside the map")


def quality_lens_nulls(r: Report, ctx: dict, lenses: dict) -> None:
    if not ctx["owner"]:
        return
    land = [i for i, o in enumerate(ctx["owner"]) if o >= 0]
    for lens in lenses.get("lenses", []):
        vals = lens.get("values") if isinstance(lens, dict) else None
        if not isinstance(vals, list) or len(vals) != ctx["n"] or not land:
            continue
        share = sum(1 for i in land if vals[i] is None) / len(land)
        (r.warn if share > LENS_NULL_WARN else r.ok)(
            f"lens {lens.get('id')}: {share:.1%} of {len(land)} Canadian land cells are null "
            f"(warn above {LENS_NULL_WARN:.0%})")

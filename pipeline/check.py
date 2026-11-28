"""Validate web/data/*.json against docs/DATA_CONTRACTS.md (v3, Canada) and report data quality.

    uv run python -m pipeline check

Part 1 checks each file's shape (pipeline/checks/<file>.py): required keys, types, per-cell array
lengths and value ranges, cross references (the 13 provinces and territories in order, lens
sources, city provinces). Part 2 is a data-quality report (pipeline/checks/quality.py).

Every line is PASS, WARN or FAIL (NOTE for information). The exit code is 1 if anything FAILed.

Part 3 runs builder-level checks: any module in pipeline/build/ may define

    def check(web_dir: Path) -> list[tuple[str, str]]   # [(level, message)]: PASS/NOTE/WARN/FAIL

to validate the files it PRODUCES, so a new builder never has to edit this file. A missing output
should be reported as a NOTE (or WARN), not a FAIL. A check that raises is reported as a FAIL.
"""

from __future__ import annotations

import json
from pathlib import Path

from .checks import quality
from .checks.cities import check_cities
from .checks.city_hex import check_city_hexes
from .checks.econ import YIELD_KEYS, check_growth, check_nation
from .checks.gdp_industry import check_gdp_industry
from .checks.lenses import check_division_rule, check_lenses
from .checks.provinces import check_provinces
from .checks.report import Report
from .checks.sources import check_file_sources, check_sources
from .checks.world import check_world
from .core import lensfiles
from .core.paths import INTERIM, WEB_DATA

REQUIRED = ["world.json", "cities.json", "provinces.json", "nation.json", "lenses.json",
            "sources.json"]
LEVELS = ("PASS", "NOTE", "WARN", "FAIL")


def _interim(interim_dir: Path, name: str):
    p = interim_dir / f"{name}.json"
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else None


def _load(r: Report, web_dir: Path, name: str):
    p = web_dir / name
    if not p.exists():
        r.fail(f"{name}: missing")
        return None
    try:
        return json.loads(p.read_text(encoding="utf-8"))
    except ValueError as exc:
        r.fail(f"{name}: invalid JSON ({exc})")
        return None


def builder_checks() -> list[tuple[str, object]]:
    """(module name, check function) for every pipeline/build module defining check(web_dir).
    Helpers without build() count too, so a module can check a file another builder writes."""
    import importlib
    import pkgutil

    from . import build as build_pkg

    out = []
    for m in sorted(pkgutil.iter_modules(build_pkg.__path__), key=lambda m: m.name):
        fn = getattr(importlib.import_module(f"{build_pkg.__name__}.{m.name}"), "check", None)
        if callable(fn):
            out.append((m.name, fn))
    return out


def run_builder_checks(r: Report, web_dir: Path, checks=None) -> None:
    """Run each builder's check(web_dir); add its lines to the report, prefixed with its name."""
    checks = builder_checks() if checks is None else checks
    if not checks:
        return
    r.section("builder checks")
    for name, fn in checks:
        try:
            lines = fn(web_dir) or []
        except Exception as exc:  # a broken check must not hide the rest of the report
            r.fail(f"{name}: check() raised {type(exc).__name__}: {exc}")
            continue
        for item in lines:
            try:
                level, msg = item
            except (TypeError, ValueError):
                r.fail(f"{name}: check() returned {item!r}, expected (level, message)")
                continue
            level = str(level).upper()
            if level not in LEVELS:
                r.fail(f"{name}: unknown level {level!r} for: {msg}")
                continue
            r._add(level, f"{name}: {msg}")


def contracts(r: Report, docs: dict):
    """Part 1. Returns the world context (or None)."""
    ctx = check_world(r, docs["world.json"]) if docs["world.json"] is not None else None
    source_ids, yield_keys = None, YIELD_KEYS
    if docs["sources.json"] is not None:
        source_ids = check_sources(r, docs["sources.json"])
    check_file_sources(r, docs, source_ids)
    if docs["nation.json"] is not None:
        yield_keys = check_nation(r, docs["nation.json"])
    if docs["cities.json"] is not None:
        check_cities(r, docs["cities.json"], ctx, yield_keys)
    if docs["cities.json"] is not None and ctx is not None:
        check_city_hexes(r, docs["cities.json"], ctx)
    if docs["provinces.json"] is not None:
        check_provinces(r, docs["provinces.json"], ctx, yield_keys)
    if docs["lenses.json"] is not None:
        check_lenses(r, docs["lenses.json"], ctx, source_ids)
        if docs["world.json"] is not None:
            check_division_rule(r, docs["lenses.json"], docs["world.json"])
    check_growth(r, docs)
    check_gdp_industry(r, docs)
    return ctx


def data_quality(r: Report, docs: dict, ctx: dict, interim_dir: Path) -> None:
    """Part 2."""
    wi = _interim(interim_dir, "_world")
    world_interim = wi.get("data") if wi else None
    pops = _interim(interim_dir, "census_population")
    cduids = [d.get("cduid") for d in ctx["divisions"] if isinstance(d, dict)]
    known = pops["data"]["divisions"] if pops else {}
    div_pop = {c: known[c] for c in cduids if isinstance(known.get(c), (int, float))}
    samples = world_interim.get("division_samples") if world_interim else None
    ratio = None
    if isinstance(docs["lenses.json"], dict):
        ratio = quality.quality_density(r, ctx, docs["lenses.json"], samples, div_pop)
        quality.quality_lens_nulls(r, ctx, docs["lenses.json"])
    unsampled = quality.quality_divisions(r, world_interim, div_pop, ratio)
    bounds = _interim(interim_dir, "statcan_boundaries") if unsampled and ctx["owner"] else None
    if bounds and "projection" in world_interim:
        rings = {d["cduid"]: d["rings"] for d in bounds["data"]["divisions"]}
        total = sum(div_pop.values())
        quality.quality_centroids(r, ctx, world_interim, unsampled, rings, ratio, total)
    if isinstance(docs["cities.json"], list):
        cities = [c for c in docs["cities.json"] if isinstance(c, dict)]
        quality.quality_cities(r, ctx, cities)
        published = quality.published_city_yields(_interim(interim_dir, "census_profile"))
        quality.quality_null_yields(r, "cities", cities, published)
        quality.quality_growth(r, "cities", cities)
    if isinstance(docs["provinces.json"], list):
        rows = [p for p in docs["provinces.json"] if isinstance(p, dict)]
        quality.quality_null_yields(r, "provinces", rows)
        quality.quality_growth(r, "provinces", rows)
    quality.quality_rivers(r, ctx)


def run(web_dir: Path = WEB_DATA, interim_dir: Path = INTERIM, quiet: bool = False,
        builder_checks_=None) -> Report:
    """Run every check and return the report. builder_checks_: None = discover the builder check()
    functions (part 3); a list of (name, fn) to run those instead; [] to skip part 3."""
    r = Report(quiet)
    r.section("contracts (docs/DATA_CONTRACTS.md v3)")
    docs = {name: _load(r, web_dir, name) for name in REQUIRED}
    if isinstance(docs["lenses.json"], dict):
        docs["lenses.json"], errors = lensfiles.join(web_dir, docs["lenses.json"])
        for e in errors:
            r.fail(f"lenses.json: {e}")
    ctx = contracts(r, docs)
    r.section("data quality")
    if ctx is None:
        r.note("world.json unusable; skipping the data-quality report")
    else:
        data_quality(r, docs, ctx, interim_dir)
    run_builder_checks(r, web_dir, builder_checks_)
    return r


def main(web_dir: Path = WEB_DATA, interim_dir: Path = INTERIM) -> int:
    r = run(web_dir, interim_dir)
    print(f"\ncheck: {r.count('PASS')} pass, {r.count('WARN')} warn, {r.count('FAIL')} fail")
    return 1 if r.failed else 0


if __name__ == "__main__":
    raise SystemExit(main())

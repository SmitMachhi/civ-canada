"""citizens.json against docs/DATA_CONTRACTS.md, with coverage per row.

Helper module (no build()): citizens.py exposes check_citizens as its check(web_dir).
"""

from __future__ import annotations

from collections import Counter

from ..checks.report import is_int
from .citizen_groups import CSD_ROWS, FIGURES, GROUPS
from .resource_check import load

KEYS = {"version", "vintage", "year", "sources", "figures", "rows", "notes", "missing",
        "missing_csd", "groups", "rule", "national", "cities"}
EXTRA = {"age": {"median"}, "education": {"bachelors_plus"}, "origin": {"immigrant"},
         "birthplace": {"born_in_province"}}


def part_error(name: str, part) -> str | None:
    keys = [g["key"] for g in GROUPS[name]]
    want = {"total", "counts", "shares"} | EXTRA.get(name, set())
    if name in FIGURES:
        want.add("figures")
    if not isinstance(part, dict) or set(part) != want:
        return f"{name}: keys"
    if list(part["counts"]) != keys or list(part["shares"]) != keys:
        return f"{name}: categories out of the groups' order"
    if not (is_int(part["total"]) and part["total"] > 0) \
            or not all(is_int(v) for v in part["counts"].values()) \
            or not all(-1 <= v <= 1 for v in part["shares"].values()):
        return f"{name}: counts or shares"
    if name in FIGURES and sum(part["figures"].values()) != FIGURES[name]:
        return f"{name}: figures must sum to {FIGURES[name]}"
    return None


def row_errors(row, metro: bool) -> list[str]:
    if not isinstance(row, dict) or set(row) != {*GROUPS, "specialists"}:
        return ["row keys"]
    out = [e for name in GROUPS if row[name] is not None
           for e in [part_error(name, row[name])] if e]
    if row["birthplace"] is not None and not metro:
        out.append("birthplace for a census agglomeration")
    return out


def check_citizens(web_dir) -> list[tuple[str, str]]:
    doc = load(web_dir, "citizens.json")
    if doc is None:
        return [("NOTE", "citizens.json not built")]
    if not isinstance(doc, dict) or set(doc) != KEYS:
        return [("FAIL", f"citizens.json: keys must be {sorted(KEYS)}")]
    cities = {c["id"]: c for c in load(web_dir, "cities.json") or []}
    out = []
    reasons = [doc["missing"].get(name) for name in GROUPS]
    reasons += [doc["missing_csd"].get(name) for name in set(GROUPS) - CSD_ROWS - {"birthplace"}]
    if not all(isinstance(t, str) and t.strip() for t in reasons):
        out.append("missing (and missing_csd, for a fill city's rows) needs a reason per row")
    if set(doc["cities"]) != set(cities):
        out.append("cities must have a row (or null) for every cities.json id")
    nulls = [cid for cid, r in doc["cities"].items() if r is None and len(cid) != 7]
    if nulls:
        out.append(f"only a fill city may be null: {nulls}")
    fill = [cid for cid, r in doc["cities"].items() if r and len(cid) == 7
            and any(r[name] is not None for name in set(GROUPS) - CSD_ROWS)]
    if fill:
        out.append(f"a fill city may only have the rows {sorted(CSD_ROWS)}: {fill}")
    bad = Counter(e for cid, r in doc["cities"].items() if r
                  for e in row_errors(r, cities.get(cid, {}).get("metro", False)))
    bad.update(row_errors(doc["national"], True))
    out += [f"{n} rows: {e}" for e, n in bad.items()]
    if out:
        return [("FAIL", f"citizens.json: {e}") for e in out]
    rows = [r for r in doc["cities"].values() if r]
    cover = {name: sum(1 for r in rows if r[name]) for name in GROUPS}
    return [("PASS", f"citizens.json: {len(rows)} of {len(doc['cities'])} cities with rows"),
            ("NOTE", f"citizens.json: cities per row {cover}"), negative_note(doc)]


def negative_note(doc: dict) -> tuple[str, str]:
    """Every count below 0 (a difference of two randomly rounded cells, kept as computed), by
    area, row and category; the icon figures count it as 0."""
    areas = {"Canada": doc["national"], **doc["cities"]}
    neg = [f"{a} {name}.{k} = {v}" for a, r in areas.items() if r for name in GROUPS
           if r[name] for k, v in r[name]["counts"].items() if v < 0]
    return ("NOTE", f"citizens.json: {len(neg)} negative differences"
            + (f" ({'; '.join(neg)})" if neg else " (none: no category is a difference below 0)"))

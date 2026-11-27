"""provinces.json against docs/DATA_CONTRACTS.md: one row per world.json province, ranks, label."""

from __future__ import annotations

from .econ import ECON_KEYS, YIELD_KEYS, check_econ
from .report import Report, is_int, is_num, need_keys, sample
from .world import PCT_KEYS

KEYS = ["pruid", "abbr", "name", "territory", "ranks", "label", "land", "energy",
        "faith"] + ECON_KEYS


def energy_ok(e) -> bool:
    """null, or MW per energy type with matching plant counts (see provinces.json energy)."""
    if e is None:
        return True
    if not (isinstance(e, dict) and set(e) == {"unit", "total", "by_type", "plants", "note"}):
        return False
    by_type, plants = e["by_type"], e["plants"]
    return (e["unit"] == "MW" and isinstance(e["note"], str) and e["note"]
            and isinstance(by_type, dict) and isinstance(plants, dict)
            and set(by_type) == set(plants)
            and all(is_num(v) and v >= 0 for v in by_type.values())
            and all(is_int(v) and v >= 0 for v in plants.values())
            and all((by_type[k] > 0) == (plants[k] > 0) for k in by_type)
            and sum(plants.values()) > 0 and is_num(e["total"])
            and abs(e["total"] - sum(by_type.values())) < 0.05)


def check_row(r: Report, what: str, p: dict, n: int, yield_keys) -> None:
    check_econ(r, what, p, yield_keys)
    ranks = p["ranks"]
    if not isinstance(ranks, dict) or set(ranks) != set(yield_keys) or not all(
            v is None or (is_int(v) and 1 <= v <= n) for v in ranks.values()):
        r.fail(f"{what}: ranks must be {{yieldKey: 1..{n}}} for exactly {list(yield_keys)}, "
               f"got {ranks!r}"[:240])
    lab = p["label"]
    if not (isinstance(lab, dict) and all(is_num(lab.get(k)) for k in ("x", "y", "angle", "size"))):
        r.fail(f"{what}: label must be {{x, y, angle, size}} numbers (never null)")
    land = p["land"]
    if land is not None and not (isinstance(land, dict) and set(land) == set(PCT_KEYS)
                                 and all(is_num(v) and 0 <= v <= 1 for v in land.values())
                                 and sum(land.values()) <= 1 + 0.01 * len(PCT_KEYS)):
        keys = ", ".join(PCT_KEYS)
        r.fail(f"{what}: land must be null or {{{keys}}} 0..1 fractions, got {land!r}"[:240])
    if not energy_ok(p["energy"]):
        r.fail(f"{what}: energy must be null or {{unit: MW, total, by_type, plants, note}} "
               f"with total = the sum of by_type and at least one plant, got {p['energy']!r}"[:240])
    if not (p["faith"] is None or (is_num(p["faith"]) and 0 <= p["faith"] <= 1)):
        r.fail(f"{what}: faith must be null or a 0..1 share, got {p['faith']!r}")
    if not isinstance(p["territory"], bool):
        r.fail(f"{what}: territory must be true/false")


def check_ranks(r: Report, rows: list, yield_keys) -> None:
    """Per yield key: ranks of rows with a yield are a permutation of 1..N, null where the yield is
    null, 1 = largest."""
    rows = [p for p in rows if isinstance(p, dict) and isinstance(p.get("ranks"), dict)
            and isinstance(p.get("yields"), dict)]
    for k in yield_keys:
        ranked = [(p["ranks"].get(k), p["yields"].get(k), p.get("pruid")) for p in rows]
        mismatch = [a for rk, y, a in ranked if (rk is None) != (y is None)]
        have = sorted((rk, y, a) for rk, y, a in ranked if is_int(rk) and is_num(y))
        if mismatch:
            r.fail(f"provinces.json ranks.{k}: rank and yield disagree on null for "
                   f"{sample(mismatch)}")
        if [rk for rk, _, _ in have] != list(range(1, len(have) + 1)):
            r.fail(f"provinces.json ranks.{k}: not a permutation of 1..{len(have)}")
        elif any(have[i][1] < have[i + 1][1] for i in range(len(have) - 1)):
            r.fail(f"provinces.json ranks.{k}: rank order does not follow the yield (1 = largest)")


def check_provinces(r: Report, rows, ctx: dict | None, yield_keys=YIELD_KEYS) -> None:
    if not isinstance(rows, list) or not rows:
        r.fail("provinces.json: expected a non-empty list")
        return
    fails_before = r.count("FAIL")
    world = [p.get("pruid") for p in ctx["provinces"] if isinstance(p, dict)] if ctx else None
    if world is not None and [p.get("pruid") if isinstance(p, dict) else p for p in rows] != world:
        r.fail("provinces.json: rows must match world.json provinces one to one, in the same "
               "order (pruid)")
    for p in rows:
        what = f"provinces.json {p.get('pruid') if isinstance(p, dict) else p!r}"
        if need_keys(r, what, p, KEYS):
            check_row(r, what, p, len(rows), yield_keys)
        if r.count("FAIL") - fails_before > 20:
            r.fail("provinces.json: too many errors, stopping")
            return
    check_ranks(r, rows, yield_keys)
    if r.count("FAIL") == fails_before:
        r.ok(f"provinces.json: {len(rows)} provinces and territories, ranks are 1..N permutations "
             f"ordered by yield")

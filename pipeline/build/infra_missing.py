"""infrastructure.json airport counts against the publisher's status: a null count must say why
(suppressed `x`, another StatCan symbol, or no row that year) and say it as the source does.

Helper module (no build()): infra_check.py runs these. interim_errors() re-reads the
airport_traffic interim, as trade_withheld.py re-reads cfaf, so "no row" can never again be
shown as "withheld" (or the reverse) without a FAIL.
"""

from __future__ import annotations

from collections import Counter

from ..checks.report import is_int
from ..core.store import load_interim_payload
from ..sources.airport_cells import STATUSES
from .infra_airports import COUNTS
from .resource_place import fold


def ref_years(a: dict) -> dict:
    """The year each shipped count of a placed airport is for."""
    return {"enplaned": a["year"], "enplaned_prev": a["year"] - 1, "passengers": a["year"],
            "cargo_t": a["cargo_year"]}


def missing_error(a: dict, keys: tuple, refs: dict) -> str | None:
    """`missing` names exactly the null counts of `keys`, each with a known status and a
    last_year only for "no row" (earlier than the count's year)."""
    m = a.get("missing")
    if not isinstance(m, dict) or set(m) != {k for k in keys if a.get(k) is None}:
        return "missing must name exactly the null counts"
    for k, e in m.items():
        if not isinstance(e, dict) or set(e) != {"status", "last_year"} \
                or e["status"] not in STATUSES:
            return "missing entries must be {status, last_year} with a known status"
        y = e["last_year"]
        if y is not None and (e["status"] != "no row" or not is_int(y) or y >= refs[k]):
            return "last_year only for 'no row', and before the count's year"
    return None


def interim_errors(doc: dict, provinces: list[dict], interim: dict | None = None) -> list:
    """FAIL for every airport whose `missing` differs from the airport_traffic interim's."""
    interim = interim or load_interim_payload("airport_traffic")["data"]
    pruid = {fold(p["name"]): p["pruid"] for p in provinces}
    src = {(a["name"], pruid.get(fold(a["province"]))): a["missing"]
           for a in interim["airports"]}
    out = []
    for key, keys in (("airports", COUNTS), ("unplaced", ("enplaned",))):
        for a in doc[key]:
            have = src.get((a["name"], a["province"]))
            want = None if have is None else {k: v for k, v in have.items() if k in keys}
            if a.get("missing") != want:
                out.append(("FAIL", f"infrastructure.json {key} {a['name']}: missing "
                                    f"{a.get('missing')} but the source says {want}"))
    return out


def tally(rows: list[dict], key: str, year) -> str:
    """'300 suppressed (x), 29 no 2025 row (last published {2024: 29}), 3 never published'."""
    ms = [a["missing"][key] for a in rows if key in a.get("missing", {})]
    by = Counter(e["status"] for e in ms if e["status"] != "no row")
    last = Counter(e["last_year"] for e in ms if e["status"] == "no row" and e["last_year"])
    never = sum(1 for e in ms if e["status"] == "no row" and not e["last_year"])
    parts = [f"{by.pop('x', 0)} suppressed (x)",
             f"{sum(last.values())} no {year} row (last published {dict(sorted(last.items()))})",
             f"{never} never published"] + [f"{n} '{s}'" for s, n in sorted(by.items())]
    return ", ".join(parts)


def missing_notes(doc: dict) -> list[tuple[str, str]]:
    a = doc["airports"]
    if not a:
        return []
    year, cyear = a[0]["year"], a[0]["cargo_year"]
    return [("NOTE", f"infrastructure.json: {year} enplaned with no published figure, placed: "
                     f"{tally(a, 'enplaned', year)}; unplaced: "
                     f"{tally(doc['unplaced'], 'enplaned', year)}"),
            ("NOTE", f"infrastructure.json: {cyear} cargo with no published figure, placed: "
                     f"{tally(a, 'cargo_t', cyear)}")]


def unplaced_errors(doc: dict) -> list[tuple[str, str]]:
    """Each unplaced airport: a name, a reason, a whole or null enplaned count and why null."""
    year = doc["airports"][0]["year"] if doc["airports"] else 10 ** 4
    bad = [u for u in doc["unplaced"] if not (
        isinstance(u, dict) and u.get("name") and u.get("reason")
        and (u.get("enplaned") is None or (is_int(u["enplaned"]) and u["enplaned"] >= 0))
        and missing_error(u, ("enplaned",), {"enplaned": year}) is None)]
    return [("FAIL", "infrastructure.json unplaced: each needs a name, a reason, an enplaned "
                     "count that is null or a whole number, and `missing` saying why it is null "
                     f"({len(bad)} do not)")] if bad else []

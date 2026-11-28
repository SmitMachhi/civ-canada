"""Which landmarks of the editorial pool reach the map: the TOP with the most Wikipedia language
editions (Wikidata sitelinks), ties broken by the pool's order.

Helper module (no build()): used by landmarks.py. Candidates are placed in rank order, so a
higher-ranked one keeps the hex it wants; one that cannot be drawn (no coordinate, wrong
province, no free hex) is passed over and the next one takes its place.
"""

from __future__ import annotations

TOP = 10


def ranked(sig_rows, site_rows, items) -> list[tuple[str, tuple, int, int]]:
    """[(list name, row, wikis, pool index)] of the whole pool, most Wikipedia editions first."""
    pool = [("signature", r) for r in sig_rows] + [("site", r) for r in site_rows]
    rows = [(kind, row, (items.get(row[1]) or {}).get("wikis", 0), k)
            for k, (kind, row) in enumerate(pool)]
    return sorted(rows, key=lambda r: (-r[2], r[3]))


def choose(order, signatures, sites, wonder_art, left_out):
    """The first TOP drawn candidates in rank order, each given `wikis` and `rank`; the
    candidates passed over above the last one chosen stay in `left_out`. Returns the four
    lists cut to those."""
    drawn = {(k, r["qid"]): r for k, rows in (("signature", signatures), ("site", sites),
                                               ("site", wonder_art)) for r in rows}
    failed = {(r["list"], r["qid"]): r for r in left_out}
    chosen, passed = set(), []
    for kind, row, wikis, pool in order:
        if len(chosen) == TOP:
            break
        key = (kind, row[1])
        if key in drawn:
            drawn[key].update({"wikis": wikis, "rank": len(chosen) + 1, "pool": pool})
            chosen.add(key)
        elif key in failed:
            passed.append({**failed[key], "wikis": wikis, "pool": pool})
    keep = lambda kind, rows: [r for r in rows if (kind, r["qid"]) in chosen]
    return (keep("signature", signatures), keep("site", sites), keep("site", wonder_art),
            passed)

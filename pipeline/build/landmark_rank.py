"""Which landmarks of the editorial pool reach the map: the TOP whose English Wikipedia articles
had the most page views in the source's year, ties broken by the pool's order.

Helper module (no build()): used by landmarks.py. A candidate whose Wikidata item is a human
settlement (one of SETTLEMENT_KINDS among its `instance of` labels), or that has no English
article or no page-view count, is not ranked. Candidates are placed in rank order, so a
higher-ranked one keeps the hex it wants; one that cannot be drawn (no coordinate, wrong
province, no free hex) is passed over and the next one takes its place.
"""

from __future__ import annotations

TOP = 10

# `instance of` labels that make an item a place people live, not a landmark of its own.
SETTLEMENT_KINDS = {
    "human settlement", "city", "big city", "town", "village", "hamlet", "municipality",
    "single-tier municipality", "local government district", "municipal government in Canada",
    "town of Newfoundland and Labrador", "territorial hamlet of Canada", "city of Canada",
    "town of Canada", "village of Canada",
}


def unranked_reason(item: dict | None) -> str | None:
    if not item:
        return "not in the fetched Wikidata file"
    hit = [k for k in item.get("kinds", []) if k in SETTLEMENT_KINDS]
    if hit:
        return f"its Wikidata item is a human settlement ({hit[0]}), not the landmark itself"
    if not item.get("article"):
        return "no English Wikipedia article"
    if item.get("views") is None:
        return "no page-view count"
    return None


def ranked(sig_rows, site_rows, items):
    """([(list name, row, views, pool index)] most viewed first, [unranked rows])."""
    pool = [("signature", r) for r in sig_rows] + [("site", r) for r in site_rows]
    rows, unranked = [], []
    for k, (kind, row) in enumerate(pool):
        item = items.get(row[1])
        why = unranked_reason(item)
        if why:
            unranked.append({"qid": row[1], "name": row[2], "art": row[3], "list": kind,
                             "pool": k, "reason": why})
        else:
            rows.append((kind, row, item["views"], k))
    return sorted(rows, key=lambda r: (-r[2], r[3])), unranked


def choose(order, items, signatures, sites, wonder_art, left_out):
    """The first TOP drawn candidates in rank order, each given `views`, `wikis`, `article`,
    `rank` and `pool`; the candidates passed over above the last one chosen stay in `left_out`.
    Returns the four lists cut to those."""
    drawn = {(k, r["qid"]): r for k, rows in (("signature", signatures), ("site", sites),
                                               ("site", wonder_art)) for r in rows}
    failed = {(r["list"], r["qid"]): r for r in left_out}
    chosen, passed = set(), []
    for kind, row, views, pool in order:
        if len(chosen) == TOP:
            break
        key, item = (kind, row[1]), items[row[1]]
        extra = {"views": views, "wikis": item.get("wikis", 0), "article": item["article"],
                 "pool": pool}
        if key in drawn:
            drawn[key].update({**extra, "rank": len(chosen) + 1})
            chosen.add(key)
        elif key in failed:
            passed.append({**failed[key], **extra})
    keep = lambda kind, rows: [r for r in rows if (kind, r["qid"]) in chosen]
    return (keep("signature", signatures), keep("site", sites), keep("site", wonder_art),
            passed)

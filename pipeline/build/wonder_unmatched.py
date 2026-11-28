"""Research council recipients that join no postsecondary institution: what the wonders file
says about each, and how the check groups them.

Helper module (no build()): wonder_univ.py writes the rows, wonder_check.py reads them.

A recipient no name rule joins could still be a university filed under another name, and then
the top 20 would be wrong. CIHR's institution file types every recipient it pays; a type counts
as postsecondary when most of the recipients of that type join a postsecondary file (today
University and College, not Research Institution, of which one joins), read from the data,
never typed. A recipient of another CIHR type (a hospital, a research institute) is set aside;
one CIHR does not pay has no type and stays in.

Recipients that may be one institution under several names are grouped: same council-published
city when both have one (only CIHR publishes cities), else same province or territory, and a
shared distinctive word. A word is distinctive when fewer than 1% of all recipient names carry
it, it is not a word of any council-published city, and it has three letters or more.
"""

from __future__ import annotations

from collections import Counter

from .wonder_rules import norm

RARE_SHARE = 0.01  # a word in fewer than 1% of recipient names is distinctive


def distinctive_words(names: list[str], cities: list[str]) -> set[str]:
    """Words in fewer than RARE_SHARE of the (normalised) names, less city words and short ones."""
    keys = {norm(n) for n in names}
    df = Counter(w for k in keys for w in set(k.split()))
    city_words = {w for c in cities for w in norm(c).split()}
    return {w for w, n in df.items()
            if n < RARE_SHARE * len(keys) and len(w) >= 3 and w not in city_words}


def unmatched_row(group: dict, councils, postsecondary: set, rare: set) -> dict:
    """The wonders.json `unmatched` row of one merged recipient group."""
    kind = group["types"][0] if group["types"] else None
    words = {w for k in group["keys"] for w in k.split()} & rare
    return {"name": group["name"], **{f"{c}_cad": round(group[c]) for c in councils},
            "type": kind, "postsecondary": None if kind is None else kind in postsecondary,
            "city": group["cities"][0] if group["cities"] else None,
            "province": group["pruids"][0] if group["pruids"] else None,
            "words": sorted(words)}


def linked(a: dict, b: dict) -> bool:
    both = a["city"] and b["city"]  # CIHR spells a city both ways: Montreal, Montréal
    place = norm(a["city"]) == norm(b["city"]) if both else a["province"] == b["province"]
    return place and bool(set(a["words"]) & set(b["words"]))


def clusters(rows: list[dict]) -> list[list[dict]]:
    """Rows joined into groups that may be one institution (linked() taken transitively)."""
    out: list[list[dict]] = []
    for r in rows:
        hits = [g for g in out if any(linked(r, x) for x in g)]
        merged = [r] + [x for g in hits for x in g]
        out = [g for g in out if all(g is not h for h in hits)] + [merged]
    return out


def total(row: dict) -> int:
    return row["nserc_cad"] + row["sshrc_cad"] + row["cihr_cad"]

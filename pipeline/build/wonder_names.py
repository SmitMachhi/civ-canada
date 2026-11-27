"""Bracket joins of wonders.json: a council's own name that carries a second name in brackets
names the same institution as a recipient of that second name in another council's file.

Helper module (no build()): used by wonder_univ.py. Rules: wonder_rules.rules().
"""

from __future__ import annotations

import re
from collections import defaultdict

from .wonder_rules import norm

COUNCILS = ("nserc", "sshrc", "cihr")


def bracket_key(name: str) -> str | None:
    """norm(inner text) when the part before ' / ' ends in '( ... )', else None."""
    s = name.split(" / ")[0]
    m = re.search(r"\(([^)]*)\)\s*$", s)
    return norm(m.group(1)) if m else None


def name_joins(recipients):
    """(groups, joins) from [(council, name, pruid)] of Canadian recipients.

    groups maps every name key to its group's sorted tuple of keys. joins lists every
    bracket edge, sorted by council order then name.
    """
    keys = {norm(name): name for _, name, _ in recipients}
    parent = {k: k for k in keys}

    def find(k):
        while parent[k] != k:
            parent[k] = parent[parent[k]]
            k = parent[k]
        return k

    def union(a, b):
        ra, rb = find(a), find(b)
        if ra != rb:
            parent[ra] = rb

    by_key = defaultdict(list)
    for r in recipients:
        by_key[norm(r[1])].append(r)
    edges: dict = {}
    for council, name, pruid in recipients:
        key = norm(name)
        bk = bracket_key(name)
        if bk is None or bk == key:
            continue
        matches = []
        for b_council, b_name, b_pruid in by_key.get(bk, []):
            if b_council == council or b_pruid != pruid:
                continue
            matches.append((b_council, b_name))
            union(key, bk)
        if matches:
            edges[(council, name)] = [{"council": c, "name": n} for c, n in sorted(
                set(matches), key=lambda t: (COUNCILS.index(t[0]), t[1]))]
    by_root = defaultdict(list)
    for k in keys:
        by_root[find(k)].append(k)
    groups = {k: tuple(sorted(by_root[find(k)])) for k in keys}
    joins = [{"council": c, "name": n, "joins": js}
             for (c, n), js in sorted(edges.items(),
                                      key=lambda t: (COUNCILS.index(t[0][0]), t[0][1]))]
    return groups, joins

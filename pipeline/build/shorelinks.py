"""Keep road and rail links on Canadian land: the network-wide rule after rasterisation.

Helper module (no build()): used by infra_network.py. A road along a shore steps into hexes the
map counts as water. Each group of water hexes the network passes through is replaced by the
shortest chain over Canadian land between every two land hexes it joins, when one exists with
at most one more step than the group has hexes; then links with no Canadian land end are dropped,
and a link that dead-ends on water is dropped, repeatedly, unless a source line really ends in
that hex (a line end no other line of the network shares, not a junction between segments).
"""

from __future__ import annotations

from collections import Counter, defaultdict
from itertools import combinations


def land_detour(grid, owner: list, a: int, b: int, steps: int) -> list[int] | None:
    """The shortest chain from a to b over Canadian land of at most `steps` steps, else None."""
    prev, frontier = {a: None}, [a]
    for _ in range(steps):
        nxt = []
        for c in frontier:
            for n in grid.neighbours(c):
                if n not in prev and owner[n] >= 0:
                    prev[n] = c
                    nxt.append(n)
        if b in prev:
            out = [b]
            while prev[out[-1]] is not None:
                out.append(prev[out[-1]])
            return out[::-1]
        frontier = nxt
    return None


def water_groups(links, owner: list) -> list[tuple[set, set]]:
    """(water hexes, land hexes they link to) for each group of linked water hexes."""
    adj = defaultdict(set)
    for a, b in links:
        adj[a].add(b)
        adj[b].add(a)
    seen, out = set(), []
    for start in adj:
        if owner[start] >= 0 or start in seen:
            continue
        group, stack = set(), [start]
        while stack:
            c = stack.pop()
            if c in group:
                continue
            group.add(c)
            stack += [n for n in adj[c] if owner[n] < 0]
        seen |= group
        out.append((group, {n for c in group for n in adj[c] if owner[n] >= 0}))
    return out


def reroute(grid, owner: list, best: dict, names: dict | None) -> None:
    """Replace each water group by land chains between the land hexes it joins, if all exist."""
    for water, land in water_groups(list(best), owner):
        chains = [land_detour(grid, owner, a, b, len(water) + 2)
                  for a, b in combinations(sorted(land), 2)]
        if len(land) < 2 or None in chains:
            continue
        old = [link for link in best if water & set(link)]
        cls = min(best[link] for link in old)
        merged = Counter()
        for link in old:
            if names is not None and best[link] == cls:
                merged.update(names.pop(link, Counter()))
            del best[link]
        for chain in chains:
            for u, v in zip(chain, chain[1:]):
                link = (min(u, v), max(u, v))
                if cls < best.get(link, 9) and names is not None:
                    names[link] = Counter(merged)
                elif names is not None and cls == best.get(link):
                    names[link].update(merged)
                best[link] = min(cls, best.get(link, 9))


def true_ends(grid, proj, items: list[dict]) -> set[int]:
    """Cells holding a line end that no other segment of the file shares, whatever its class (a
    highway that only changes class at a point is not a terminus)."""
    seen = Counter((round(p[0], 6), round(p[1], 6)) for it in items for line in it["lines"]
                   for p in (line[0], line[-1]))
    return {grid.cell_at(*proj(*p)) for p, n in seen.items() if n == 1}


def onshore(grid, owner: list, best: dict, names: dict | None, ends: set[int]) -> list[int]:
    """Apply the module rule to `best` ({link: class}) in place; returns the water hexes still
    ending a link (each a real terminus)."""
    reroute(grid, owner, best, names)
    for link in [k for k in best if owner[k[0]] < 0 and owner[k[1]] < 0]:
        del best[link]
    deg = Counter(c for link in best for c in link)
    while True:
        dead = [k for k in best if any(deg[c] == 1 and owner[c] < 0 and c not in ends
                                       for c in k)]
        if not dead:
            return sorted(c for c, d in deg.items() if d == 1 and owner[c] < 0)
        for link in dead:
            del best[link]
            for c in link:
                deg[c] -= 1

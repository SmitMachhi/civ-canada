"""cities.json banner cells: each city stands in its principal municipality's province, and the
capital on a hex showing its own census division."""

from __future__ import annotations

import re

from .report import Report, is_int


def check_city_hexes(r: Report, cities, ctx: dict | None) -> None:
    """Check the "cell" rule after check_cities; malformed rows are left to that check."""
    if not ctx or not isinstance(cities, list):
        return
    owner = ctx.get("owner")
    division = ctx.get("division") or []
    provinces = [p.get("pruid") for p in ctx.get("provinces") or [] if isinstance(p, dict)]
    divisions = [d.get("cduid") for d in ctx.get("divisions") or [] if isinstance(d, dict)]
    if not (isinstance(owner, list) and owner) or not provinces or not divisions:
        return
    fails = 0
    for c in cities:
        if not isinstance(c, dict):
            continue
        principal, cell = c.get("principal"), c.get("cell")
        if not (isinstance(principal, dict) and isinstance(principal.get("csduid"), str)
                and re.fullmatch(r"\d{7}", principal["csduid"]) and is_int(cell)
                and 0 <= cell < len(owner)):
            continue
        prov = principal["csduid"][:2]
        what = f"cities.json {c.get('id')} {c.get('name')}"
        if not (0 <= owner[cell] < len(provinces)) or provinces[owner[cell]] != prov:
            r.fail(f"{what}: stands on a hex of another province than its principal "
                   f"municipality's")
            fails += 1
            continue
        if c.get("capital") is True:
            d = division[cell] if cell < len(division) else -1
            if not (0 <= d < len(divisions)) or divisions[d] != principal["csduid"][:4]:
                r.fail(f"{what}: the capital stands on a hex whose census division is not its "
                       f"principal municipality's")
                fails += 1
    if not fails:
        r.ok("city hexes: every city stands on its principal CSD's province, the capital on its "
             "own division")

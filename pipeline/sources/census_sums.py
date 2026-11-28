"""Parts against their published total, for the 2021 Census tables that store no zero rows.

The 98-10 tables leave out a count of zero, so their sources read an absent row as 0; a download
cut short would read as zeros too, and would ship (a division with no Defence workers, say). So
each such source checks, in every area, that a parent category and its direct children agree.
Every count is randomly rounded to a multiple of 5, which moves it by at most 4, so a parent and
its n children should differ by at most 4 × (n + 1). The published industry tables go past that
in 27 of some 60,000 groups (for example a parent of 15 to 30 whose children are all absent, or
285 against parts summing to 265); why is not stated by the publisher. The largest of those gaps
is one rounding step per count, or 20 for a parent of 20 with two absent children, so the
allowed gap is 5 per count and never under 20 (fitted to the published tables, wider than the
rounding bound). Anything more stops the build.

One level at a time (a parent against its direct children only): summing deeper would let the
tolerance swallow a missing row. Groups come from the table's own codes (code_groups) or, for
tables whose members are labels, from the source's listed hierarchy.
"""

from __future__ import annotations

import re

STEP, FLOOR = 5, 20  # allowed gap: one rounding step per count, at least FLOOR (see above)
CODE = re.compile(r"^(\d+)(?:-(\d+))?$")  # "11", "31-33", "9112-9119", "0", "00"


def code_groups(codes, top: str = "all") -> dict[str, list[str]]:
    """{parent: [direct children]} of classification codes such as NAICS ("31-33", "311",
    "3111") and NOC ("1", "11"): a code's parent is the code of the next shorter length whose
    range holds its leading digits; a code of the shortest length belongs to `top`."""
    parsed = {}
    for c in codes:
        m = CODE.match(c)
        if m:
            parsed[c] = (len(m.group(1)), int(m.group(1)), int(m.group(2) or m.group(1)))
    groups: dict[str, list[str]] = {}
    for c, (n, lo, _) in parsed.items():
        shorter = [(pn, p) for p, (pn, plo, phi) in parsed.items()
                   if pn < n and plo <= int(str(lo).zfill(n)[:pn]) <= phi]
        parent = max(shorter)[1] if shorter else top
        groups.setdefault(parent, []).append(c)
    return groups


def sum_errors(areas: dict[str, dict], groups: dict[str, list[str]]) -> list[str]:
    """One line per (area, parent) whose children's sum is farther from the parent than the
    rounding allowance. A suppressed (null) count leaves its group unchecked in that area."""
    out = []
    for code, counts in areas.items():
        for parent, kids in groups.items():
            parts = [counts.get(k, 0) for k in kids]
            total = counts.get(parent)
            if total is None or None in parts:
                continue
            if abs(sum(parts) - total) > max(STEP * (len(kids) + 1), FLOOR):
                out.append(f"area {code}: {parent!r} is {total:,} but its {len(kids)} parts sum "
                           f"to {sum(parts):,}")
    return out


def check_sums(table: str, levels: dict[str, dict], groups: dict[str, list[str]]) -> None:
    """Raise ValueError when any area of any level fails sum_errors."""
    errors = [e for areas in levels.values() for e in sum_errors(areas, groups)]
    if errors:
        more = f"\n  … and {len(errors) - 5} more" if len(errors) > 5 else ""
        raise ValueError(f"{table}: parts do not add up to their total (a download cut "
                         "short?):\n  " + "\n  ".join(errors[:5]) + more)

"""Streaming join of ISED's pseudo-household (PHH) speeds flags with the 2021 PHH points.

`flags()` reads the speeds CSV into a bytearray indexed by PHH_ID (16.6 million ids fit in
about 17 MB): ABSENT, NO (Combined_50_10_Combine = 0) or YES (= 1). `tally()` then streams the
PHH points and adds each point's dwelling counts (fractional: ISED spreads each block's census
counts over its points) to its census division (the first 4 digits of its 2021 dissemination
block), its province and Canada. Every PHH point must have a speeds row.
"""

import csv
from typing import Iterable

ABSENT, NO, YES = 0, 1, 2
FLAG = "Combined_50_10_Combine"
DWELL = "TDwell2021_TLog2021"
HOMES = "URDwell2021_RH2021"
COUNTS = ("points", "dwellings", "with_50_10", "households", "households_with_50_10")


def flags(lines: Iterable[str]) -> bytearray:
    """PHH_ID -> ABSENT / NO / YES from the lines of a PHH speeds CSV."""
    rows = csv.reader(lines)
    header = next(rows)
    at = header.index(FLAG)
    assert header[0] == "PHH_ID", header
    out = bytearray()
    for row in rows:
        i = int(row[0])
        if i >= len(out):
            out.extend(bytes(i + 1 - len(out) + (1 << 20)))
        assert out[i] == ABSENT, f"PHH_ID {i} listed twice"
        assert row[at] in ("0", "1"), row
        out[i] = YES if row[at] == "1" else NO
    return out


def empty() -> dict:
    return dict.fromkeys(COUNTS, 0)


def rounded(area: dict) -> dict:
    """The area with its counts rounded to 2 decimals (PHH points carry fractional shares)."""
    return {k: v if k == "points" else round(v, 2) for k, v in area.items()}


def add(area: dict, dwellings: float, households: float, yes: bool) -> None:
    area["points"] += 1
    area["dwellings"] += dwellings
    area["households"] += households
    if yes:
        area["with_50_10"] += dwellings
        area["households_with_50_10"] += households


def tally(lines: Iterable[str], flag: bytearray, out: dict) -> None:
    """Add the PHH points in `lines` (one PHH CSV) to out["nation" | "provinces" |
    "divisions"]."""
    for r in csv.DictReader(lines):
        i, block, pr = int(r["PHH_ID"]), r["DBUID_Ididu"], r["Pruid_Pridu"]
        assert len(block) == 11 and block[:2] == pr, r
        state = flag[i] if i < len(flag) else ABSENT
        assert state != ABSENT, f"PHH point {i} has no row in the speeds file"
        dwell, homes = float(r[DWELL]), float(r[HOMES])
        for area in (out["nation"], out["provinces"].setdefault(pr, empty()),
                     out["divisions"].setdefault(block[:4], empty())):
            add(area, dwell, homes, state == YES)

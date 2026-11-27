"""The cells of one StatCan air traffic table (23-10-0253-01 or 23-10-0254-01), with the
publisher's status kept as data.

Helper module (no Source): used by airport_traffic.py. A count with no published figure is
null and gets a `missing` entry {status, last_year} saying why:
  status "x", "..", "..." or "F": the publisher's symbol on the reference year's row
         (x suppressed, .. not available, ... not applicable, F too unreliable);
  status "no value": the row exists with an empty value and no symbol;
  status "no row": the table has no row for that measure and airport in the reference year;
         last_year = the newest earlier year with a published value, else null.
last_year is null for every status but "no row". A published 0 is a value, never missing.
"""

from __future__ import annotations

import csv
import io

SYMBOLS = {"x", "..", "...", "F"}
STATUSES = sorted(SYMBOLS) + ["no row", "no value"]


def series(text: str, dim: str, measures: dict) -> tuple[int, dict]:
    """(newest year, {GEO: {key: {year: (value | None, status)}}}) over every year."""
    rows = [r for r in csv.DictReader(io.StringIO(text)) if r.get("REF_DATE")]
    year = max(int(r["REF_DATE"]) for r in rows)
    out: dict = {}
    for r in rows:
        key = measures.get(r[dim])
        if key is None:
            continue
        status = r["STATUS"].strip()
        v = None if status in SYMBOLS or r["VALUE"] == "" else float(r["VALUE"])
        out.setdefault(r["GEO"], {}).setdefault(key, {})[int(r["REF_DATE"])] = (v, status)
    return year, out


def cell(by_year: dict, ref: int) -> tuple[float | None, dict | None]:
    """(value, None) when published in `ref`, else (None, its missing entry)."""
    if ref in by_year:
        v, status = by_year[ref]
        if v is not None:
            return v, None
        return None, {"status": status if status in SYMBOLS else "no value", "last_year": None}
    older = [y for y, (v, _) in by_year.items() if y < ref and v is not None]
    return None, {"status": "no row", "last_year": max(older, default=None)}


def current(geo_series: dict, year: int) -> bool:
    """True when the GEO has a row of any measure in `year` or `year - 1`."""
    return any(y >= year - 1 for by_year in geo_series.values() for y in by_year)


def values(geo_series: dict, keys: list[str], year: int) -> dict:
    """{key: value | None, key + '_prev': ..., 'missing': {key: entry}} for one GEO."""
    out: dict = {"missing": {}}
    for key in keys:
        for name, ref in ((key, year), (key + "_prev", year - 1)):
            v, why = cell(geo_series.get(key, {}), ref)
            out[name] = v
            if why:
                out["missing"][name] = why
    return out

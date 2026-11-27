"""Table 98-10-0592-01, 2021 Census: employed people by industry (NAICS 2017, 428 members down to
4-digit groups) for Canada, the provinces and territories and the 293 census divisions.

People are counted where they live, not where they work (unlike QCEW jobs). One filtered download
(the table's "download selected data" endpoint): Count, Employed, all ages, total gender, all
classes of worker, all 428 industries, all 307 geographies.

Also home of the helpers the other census-table sources share: `cube_url` and `cube_rows`.

Interim shape:
    {"year": 2021, "universe": str, "industries": {code: title},   # code "5417", "31-33", "all"
     "nation": {code: int | null}, "provinces": {pruid: {...}}, "divisions": {cduid: {...}}}
Every area has every code. A count the table leaves out is 0 (StatCan stores no zero-count rows;
sectors add up to the total within rounding); a suppressed one ("x", "..", "...", "F") is null.
Counts are randomly rounded to multiples of 5.
"""

import csv
import io
import re
import urllib.parse

from ..core.source import Source, SourceInfo

CUBE = "https://www150.statcan.gc.ca/t1/tbl1/en/dtl!downloadDbLoadingData-nonTraduit.action?"
NULL_STATUS = {"..", "...", "x", "F"}
LEVELS = {"2021A0000": "nation", "2021A0002": "provinces", "2021A0003": "divisions"}
FILE = "98100592.csv"
INDUSTRY = "Industry - Groups"
SPECIAL = {"Total - Industry": "total", "Industry - not applicable": "not_applicable",
           "All industries": "all"}


def cube_url(pid: str, members: list, levels: str = "") -> str:
    """Filtered 2021 download of table `pid` (8 digits); `members` = one id list per dimension."""
    sel = "[" + ",".join("[" + ",".join(map(str, m)) + "]" for m in members) + "]"
    q = {"pid": pid + "01", "latestN": "0", "startDate": "20210101", "endDate": "20210101",
         "csvLocale": "en", "selectedMembers": sel, "checkedLevels": levels}
    return CUBE + urllib.parse.urlencode(q)


def cube_rows(text: str) -> list[dict]:
    """Rows of a long-format StatCan CSV, fields stripped, "value" = number or None."""
    rows = []
    for row in csv.DictReader(io.StringIO(text.lstrip("﻿"))):
        row = {k.strip(): (v or "").strip() for k, v in row.items() if k}
        if not row.get("DGUID"):
            continue
        v = row["VALUE"]
        num = None if v == "" or row["STATUS"] in NULL_STATUS else float(v)
        row["value"] = int(num) if num is not None and num.is_integer() else num
        rows.append(row)
    if not rows:
        raise ValueError("StatCan table answer without rows")
    return rows


def industry_code(name: str) -> tuple[str, str]:
    """("5417", "Scientific research ...") from a NAICS member name; totals get a word key."""
    for prefix, key in SPECIAL.items():
        if name.startswith(prefix):
            return key, name
    m = re.match(r"([\d-]+) (.+)", name)
    assert m, name
    return m.group(1), m.group(2)


def count_areas(rows: list[dict], levels: dict, key, total: str) -> tuple[dict, dict]:
    """({key: title}, {level: {code: {key: count}}}) for counts by one category.

    `key(row)` gives (key, title) or None to skip the row. Every area has every key; a count the
    table leaves out is 0, so an area must have its `total` row or the call fails.
    """
    titles, out = {}, {lv: {} for lv in set(levels.values())}
    for row in rows:
        kt = key(row)
        if kt is None:
            continue
        assert titles.get(kt[0], kt[1]) == kt[1], f"two categories with key {kt[0]}"
        titles[kt[0]] = kt[1]
        level = levels.get(row["DGUID"][:9])
        if level is not None:
            out[level].setdefault(row["DGUID"][9:], {})[kt[0]] = row["value"]
    for areas in out.values():
        for code, vals in sorted(areas.items()):
            assert total in vals, f"area {code} has no {total!r} row"
            areas[code] = {c: vals.get(c, 0) for c in titles}
    return titles, out


def by_area(rows: list[dict], levels: dict) -> tuple[dict, dict]:
    """({code: title}, {level: {code: {industry: count}}}) with absent counts read as 0."""
    col = next(k for k in rows[0] if k.startswith(INDUSTRY))
    return count_areas(rows, levels, lambda r: industry_code(r[col]), "all")


class IndustryDivisions(Source):
    info = SourceInfo(
        id="industry_divisions",
        title="Class of worker by industry groups, labour force status, age and gender: census "
        "divisions, 2021 Census (Table 98-10-0592-01)",
        publisher="Statistics Canada",
        homepage="https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=9810059201",
        license="Statistics Canada Open Licence",
        license_url="https://www.statcan.gc.ca/en/terms-conditions/open-licence",
        attribution="Adapted from Statistics Canada, Table 98-10-0592-01 Class of worker by "
        "industry groups, labour force status, age and gender: Canada, provinces and "
        "territories and census divisions, 2021 Census. This does not constitute an "
        "endorsement by Statistics Canada of this product.",
        description="Employed people aged 15 and over by industry (NAICS 2017 sectors, "
        "subsectors and 4-digit groups) for Canada, each province and territory and each "
        "census division, May 2021. People are counted where they live, not where they "
        "work; self-employed and armed forces included; 25% sample, rounded to 5.",
        used_for=["Districts and city types (location quotients) by census division"],
    )

    def fetch(self, force=False):
        members = [range(1, 308), [1], [2], [1], [1], range(1, 429), [1]]
        path = self.download(cube_url("98100592", members), FILE, force=force,
                             expect_binary=True)
        try:
            self.areas()
        except (ValueError, KeyError, AssertionError):
            self.discard(FILE)
            raise

    def areas(self) -> tuple[dict, dict]:
        titles, out = by_area(cube_rows((self.raw_dir / FILE).read_text(encoding="utf-8")),
                              LEVELS)
        if len(out["divisions"]) != 293 or len(out["provinces"]) != 13 or len(titles) < 400:
            raise ValueError("98-10-0592: expected 293 divisions, 13 provinces, 400+ industries")
        return titles, out

    def process(self):
        titles, out = self.areas()
        return {"vintage": "2021 Census", "year": 2021, "_files": [FILE],
                "universe": "Employed, aged 15+, by place of residence", "industries": titles,
                "nation": out["nation"]["11124"], "provinces": out["provinces"],
                "divisions": out["divisions"]}

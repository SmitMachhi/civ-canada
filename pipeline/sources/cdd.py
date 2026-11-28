"""Canadian Disaster Database (CDD) extract, Public Safety Canada: one row per event since 1900.

The file is an .xlsx (one sheet, "CDD EXTRACT"); `sheet_rows` reads it with the standard
library and is shared with other .xlsx sources. Missing values are the string "NULL" (null
here). The file also writes 0 in count and cost columns, and does not say whether 0 means none
or not recorded; 0 is kept as published. Dates are Excel serial days (1900 system), converted to
ISO dates. Costs are dollars as published: the file has no price-year column and no note on
inflation adjustment (one comment quotes "1920 dollars"), so costs of different years are not
comparable. Provinces are the file's two-letter codes as `pruid`; "IN" (international) is
`international`. `point` is the event's WKT POINT, `rings` its WKT POLYGON (147 events).

Interim:
    {"events": [{"id", "category", "group", "subgroup", "type", "type_name",
                 "start", "end": "YYYY-MM-DD", "injured", "dead", "evacuated": int|null,
                 "place": str, "costs": {column: float|null}, "provinces": [pruid],
                 "international": bool, "point": [lon, lat]|null, "rings": [[[lon, lat]]]|null}]}
"""

import re
import xml.etree.ElementTree as ET
import zipfile
from datetime import date, timedelta

from ..core.source import Source, SourceInfo

URL = ("https://open.canada.ca/data/dataset/1c3d15f9-9cfa-4010-8462-0d67e493d9b9/resource/"
       "c701e05e-4554-4c96-b7c9-0ec4a845fe91/download/cdd-extract-1.xlsx")
FILE, SHEET = "cdd-extract-1.xlsx", "CDD EXTRACT"
MAIN = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
REL = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"
PKG = "{http://schemas.openxmlformats.org/package/2006/relationships}"
PRUID = {"NL": "10", "PE": "11", "NS": "12", "NB": "13", "QC": "24", "ON": "35", "MB": "46",
         "SK": "47", "AB": "48", "BC": "59", "YT": "60", "NT": "61", "NU": "62"}
COSTS = ("TOTAL_COST", "OGD_COSTS", "MUNICIPAL_COSTS", "FED_DFAA_PAYMENTS", "PROV_DFAA_PAYMENTS",
         "PROV_DEPT_PAYMENTS", "INSURANCE_PAYMENTS", "NGO_PAYMENTS")


def shared_strings(z: zipfile.ZipFile) -> list[str]:
    if "xl/sharedStrings.xml" not in z.namelist():
        return []
    out = []
    for _, el in ET.iterparse(z.open("xl/sharedStrings.xml")):
        if el.tag == MAIN + "si":
            out.append("".join(t.text or "" for t in el.iter(MAIN + "t")))
            el.clear()
    return out


def sheet_path(z: zipfile.ZipFile, name: str) -> str:
    book = ET.fromstring(z.read("xl/workbook.xml"))
    (rid,) = [s.get(REL + "id") for s in book.iter(MAIN + "sheet") if s.get("name") == name]
    rels = ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))
    (target,) = [r.get("Target") for r in rels.iter(PKG + "Relationship") if r.get("Id") == rid]
    return target.lstrip("/") if target.startswith("/xl/") else "xl/" + target


def column(ref: str) -> int:
    n = 0
    for ch in re.match(r"[A-Z]+", ref).group():
        n = n * 26 + ord(ch) - 64
    return n - 1


def sheet_rows(z: zipfile.ZipFile, name: str):
    """Yield each row of sheet `name` of an .xlsx as a list of strings ("" for an empty cell)."""
    strings = shared_strings(z)
    for _, el in ET.iterparse(z.open(sheet_path(z, name))):
        if el.tag != MAIN + "row":
            continue
        row: list[str] = []
        for c in el.iter(MAIN + "c"):
            t, v = c.get("t"), c.find(MAIN + "v")
            if t == "inlineStr":
                value = "".join(x.text or "" for x in c.iter(MAIN + "t"))
            else:
                value = "" if v is None else strings[int(v.text)] if t == "s" else v.text or ""
            row += [""] * (column(c.get("r")) - len(row))
            row.append(value)
        yield row
        el.clear()


def excel_date(serial: str) -> str:
    days = int(float(serial))
    base = date(1899, 12, 30) if days > 60 else date(1899, 12, 31)  # Excel's 1900 leap bug
    return (base + timedelta(days=days)).isoformat()


def num(value: str, kind=float):
    return None if value in ("NULL", "") else kind(float(value))


def geometry(wkt: str) -> tuple[list | None, list | None]:
    """(point, rings) from a WKT POINT or POLYGON."""
    pairs = [[float(a), float(b)] for a, b in re.findall(r"(-?[\d.]+) (-?[\d.]+)", wkt)]
    if wkt.startswith("POINT"):
        return pairs[0], None
    rings = re.findall(r"\(([^()]+)\)", wkt)
    return None, [[[float(v) for v in p.split()] for p in r.split(",")] for r in rings]


def event(r: dict) -> dict:
    codes = r["PROVINCES_AFFECTED / PROVINCES AFFECTÉES"].split()
    point, rings = geometry(r["GEOG_OBJ"]) if r["GEOG_OBJ"] else (None, None)
    return {"id": int(r["EVENT_ID"]), "category": r["EVENT_CATEGORY_NAME"],
            "group": r["EVENT_GROUP_NAME"], "subgroup": r["EVENT_SUBGROUP_NAME"],
            "type": r["EVENT_TYPE"], "type_name": r["EVENT_TYPE_DESCRIPTION"],
            "start": excel_date(r["EVENT_START_DATE"]), "end": excel_date(r["EVENT_END_DATE"]),
            "injured": num(r["INJURED"], int), "dead": num(r["DEAD"], int),
            "evacuated": num(r["EVACUATED"], int), "place": r["PLACE"],
            "costs": {k.lower(): num(r[k]) for k in COSTS},
            "provinces": [PRUID[c] for c in codes if c != "IN"],
            "international": "IN" in codes, "point": point, "rings": rings}


def events(rows) -> list[dict]:
    """Interim events from the sheet rows (header first); blank rows are skipped."""
    header = next(rows)
    out = [event(dict(zip(header, r + [""] * (len(header) - len(r))))) for r in rows if any(r)]
    if not out:
        raise ValueError("no events in the CDD extract")
    return out


class Cdd(Source):
    info = SourceInfo(
        id="cdd",
        title="Canadian Disaster Database",
        publisher="Public Safety Canada",
        homepage="https://open.canada.ca/data/dataset/1c3d15f9-9cfa-4010-8462-0d67e493d9b9",
        license="Open Government Licence – Canada",
        license_url="https://open.canada.ca/en/open-government-licence-canada",
        attribution="Contains information licensed under the Open Government Licence – Canada. "
        "Canadian Disaster Database, Public Safety Canada.",
        description="Natural and technological disasters and incidents in or affecting Canada "
        "since 1900: type, dates, place, people killed, injured and evacuated, costs and "
        "payments as published (the file does not say whether they are adjusted for "
        "inflation), and the provinces affected.",
        used_for=["Disasters map layer",
                  "Disasters lens and divisions table (located events by census division)",
                  "Culture advisor (events, deaths and costs by province and territory)"],
    )

    def fetch(self, force=False):
        self.download(URL, FILE, force=force)

    def process(self):
        with zipfile.ZipFile(self.raw_dir / FILE) as z:
            out = events(sheet_rows(z, SHEET))
        last = max(e["start"] for e in out)
        return {"vintage": f"Canadian Disaster Database extract, events to {last}",
                "_files": [FILE], "events": out}

"""Canadian Freight Analysis Framework: origin and destination of transported commodities
(Statistics Canada table 23-10-0142-01), 2011 to 2017.

Zones are the table's own geography members, read from its _MetaData.csv: 12 CMAs, 7 "Rest of"
provinces, NL, PE, NB and the three territories as whole zones, and two foreign zones. Origin and
destination share one list. Modes are air, rail and for-hire truck only (no marine, pipeline or
own-account trucking). There is no all-modes or all-commodities row: sum the cells. The 89 MB CSV
is streamed from the zip, never extracted. A suppressed cell (x, .., ..., F, blank) is null, never
0; StatCan suppresses most air cells and warns that air totals are underestimated.

Interim: {years, zones: [{id, name, kind, province, code}], modes: [...], commodities: [{name,
groups}], characteristics: [...], units: {characteristic: unit}, flows: [[year, origin id,
destination id, mode index, commodity index, value per characteristic in `characteristics`
order]]}. Zone kind is "cma", "province", "rest_of_province" or "foreign"; code is the member's
classification code (CMA code or province code), null for the others.

Known gaps: no freight origin-destination flows after 2017, none by marine or pipeline or for
own-account trucking, and none finer than CMA and rest-of-province zones. Port tonnage: the
Transport Canada table of Canada Port Authority tonnage states no licence, has no coordinates
and covers only the port authorities, so the map has no ports.
"""

import csv
import io
import re
import zipfile

from ..core.source import Source, SourceInfo

PID = "23100142"
URL = f"https://www150.statcan.gc.ca/n1/tbl/csv/{PID}-eng.zip"
FILE = f"{PID}-eng.zip"
NULL = {"x", "..", "...", "F"}
ORIGIN = ", origin of shipments"
DEST = ", destination of shipments"


def zones(meta: str) -> list[dict]:
    """The origin geography members of the metadata file."""
    out = []
    for row in csv.reader(io.StringIO(meta)):
        if len(row) < 4 or row[0] != "1" or not row[3].isdigit():
            continue
        name = row[1].removesuffix(ORIGIN)
        code = row[2].strip("[]") or None
        if name.startswith("Rest of "):
            kind, province = "rest_of_province", name.removeprefix("Rest of ")
        elif code is None:
            kind, province = "foreign", None
        elif ", " in name:
            kind, province = "cma", name.rsplit(", ", 1)[1]
        else:
            kind, province = "province", name
        out.append({"id": int(row[3]), "name": name, "kind": kind, "province": province,
                    "code": code})
    assert out, "no origin members in the metadata"
    return out


def flows(rows, zone_ids: dict) -> dict:
    """Cells of the data CSV (csv rows, header first) grouped per year, zone pair, mode, group."""
    header = next(rows)
    col = {h: i for i, h in enumerate(header)}
    dims = [col["Mode of transportation"], col["Commodity group"]]
    lists: list[list] = [[], []]
    chars, units, cells = [], {}, {}
    for r in rows:
        if len(r) < len(header):
            continue  # blank lines at the end of the file
        c = r[col["Characteristics"]]
        if c not in units:
            chars.append(c)
            units[c] = r[col["UOM"]]
        idx = []
        for k, at in enumerate(dims):
            if r[at] not in lists[k]:
                lists[k].append(r[at])
            idx.append(lists[k].index(r[at]))
        key = (int(r[col["REF_DATE"]]), zone_ids[r[col["GEO"]].removesuffix(ORIGIN)],
               zone_ids[r[col["Geography, destination of shipments"]].removesuffix(DEST)], *idx)
        bad = r[col["STATUS"]] in NULL or r[col["VALUE"]] == ""
        cells.setdefault(key, {})[c] = None if bad else float(r[col["VALUE"]])
    out = [[*k, *(v.get(c) for c in chars)] for k, v in sorted(cells.items())]
    commodities = [{"name": re.sub(r"\s*\[.*\]$", "", n), "groups": re.findall(r"\d+", n)}
                   for n in lists[1]]
    return {"modes": lists[0], "commodities": commodities, "characteristics": chars,
            "units": units, "flows": out}


class Cfaf(Source):
    info = SourceInfo(
        id="cfaf",
        title="Origin and destination of transported commodities, Canadian Freight Analysis "
        "Framework (Table 23-10-0142-01)",
        publisher="Statistics Canada",
        homepage="https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=2310014201",
        license="Statistics Canada Open Licence",
        license_url="https://www.statcan.gc.ca/en/terms-conditions/open-licence",
        attribution="Adapted from Statistics Canada, Table 23-10-0142-01 Origin and destination "
        "of transported commodities, Canadian Freight Analysis Framework, 2011 to 2017. This "
        "does not constitute an endorsement by Statistics Canada of this product.",
        description="Freight shipped between 25 Canadian zones (12 CMAs, the rest of seven "
        "provinces, NL, PE, NB and the territories) and two foreign zones, by air, rail and "
        "for-hire truck and 12 commodity groups: shipments, weight, revenue, distance, "
        "tonne-kilometres and value, 2011 to 2017. The program is archived; 2017 is the latest "
        "year. Marine, pipeline and own-account trucking are not covered.",
        used_for=["Trade routes (largest freight flows between zones)"],
    )

    def fetch(self, force=False):
        self.download(URL, FILE, force=force, expect_binary=True)

    def process(self):
        with zipfile.ZipFile(self.raw_dir / FILE) as z:
            zs = zones(z.read(f"{PID}_MetaData.csv").decode("utf-8-sig"))
            ids = {zone["name"]: zone["id"] for zone in zs}
            with z.open(f"{PID}.csv") as f:
                text = io.TextIOWrapper(f, encoding="utf-8-sig", newline="")
                out = flows(csv.reader(text), ids)
        years = sorted({row[0] for row in out["flows"]})
        print(f"    {len(zs)} zones, {len(out['flows'])} cells, years {years[0]}-{years[-1]}")
        return {"vintage": f"Canadian Freight Analysis Framework, {years[0]} to {years[-1]}",
                "_files": [FILE], "years": years, "zones": zs, **out}

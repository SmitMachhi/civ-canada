"""Map 900A, "Principal Mineral Areas, Producing Mines, and Oil and Gas Fields" (Natural Resources
Canada), 75th edition (2025): the producing-mine and oil-and-gas-field points.

The map is already NRCan's selection of significant sites. It has no size field (no tonnage,
employees or capacity) and no status, so nothing here can rank one mine above another. Coal mines
are sites only: no public source gives Canadian coal tonnes per mine. Oil and gas fields are
points, not play areas. Positions are the dbf's LATITUDE/LONGITUDE in decimal degrees.

Interim: {edition, mines: [{name, operation, owner, facility, product, commodities, city,
province, lat, lon}], fields: [{name, product, kind, province, lat, lon}]}. `operation` is the
map's class ("Metal mines", "Nonmetal mines", "Coal mines", "Oil sands mine"); `commodities` is
the free-text list split on commas and "and" ("Nickel, copper, cobalt" -> 3 items); `kind` is
Product_Ty (OIL, GAS, OILGAS, BITUMEN). Empty text is null.

Also holds the dbf reader the other NRCan shapefile sources import.

Known gaps (no open national source found): mine size (employees, tonnes or capacity) for any
mine or field, and mine-level coal production (Alberta publishes it only as a PDF, AER ST26, with
no stated licence). Shale and tight-oil play outlines outside Alberta are not under an open
licence (B.C. layers are access-only; Alberta's oil sands areas forbid redistribution).
"""

import re
import struct
import zipfile

from ..core.source import Source, SourceInfo

URL = ("https://ftp.maps.canada.ca/pub/nrcan_rncan/Mining-industry_Industrie-miniere/"
       "900A_and_top_100/SHP/900A_75th_2025_shape.zip")
FILE = "900A_75th_2025_shape.zip"
EDITION = "75th edition, 2025"


def dbf_records(data: bytes, encoding: str = "utf-8") -> list[dict]:
    """Every live record of a dBASE III table as {field: stripped text}."""
    count, header_len, record_len = struct.unpack("<4xIHH", data[:12])
    fields, pos = [], 32
    while data[pos] != 0x0D:
        name = data[pos:pos + 11].split(b"\0")[0].decode("ascii")
        fields.append((name, data[pos + 16]))
        pos += 32
    out = []
    for i in range(count):
        rec = data[header_len + i * record_len:header_len + (i + 1) * record_len]
        if rec[:1] == b"*":  # deleted record
            continue
        row, at = {}, 1
        for name, size in fields:
            row[name] = rec[at:at + size].decode(encoding).strip()
            at += size
        out.append(row)
    return out


def text(value: str) -> str | None:
    return value or None


def mine(r: dict) -> dict:
    # split on commas and "and" outside parentheses: "Coal (metallurgical, thermal)" is one item
    parts = re.split(r"(?:,\s*|\s+and\s+)(?![^()]*\))", r["PRD_DESC_E"])
    return {"name": r["NAME_E"], "operation": r["OPERATIO_E"], "owner": text(r["OWNER_E"]),
            "facility": text(r["FACILITY_E"]), "product": text(r["PRODUCT_E"]),
            "commodities": [p.strip() for p in parts if p.strip()], "city": text(r["CITY_E"]),
            "province": r["PROVINCE_E"], "lat": round(float(r["LATITUDE"]), 5),
            "lon": round(float(r["LONGITUDE"]), 5)}


def field(r: dict) -> dict:
    return {"name": r["NAME_E"], "product": text(r["PRODUCT_E"]), "kind": text(r["Product_Ty"]),
            "province": r["PROVINCE_E"], "lat": round(float(r["LATITUDE"]), 5),
            "lon": round(float(r["LONGITUDE"]), 5)}


def layer(z: zipfile.ZipFile, suffix: str) -> list[dict]:
    (member,) = [n for n in z.namelist() if n.endswith(suffix + ".dbf")]
    cpg = member[:-4] + ".cpg"
    encoding = z.read(cpg).decode("ascii").strip() if cpg in z.namelist() else "utf-8"
    return dbf_records(z.read(member), encoding)


class Nrcan900a(Source):
    info = SourceInfo(
        id="nrcan_900a",
        title="Principal Mineral Areas, Producing Mines, and Oil and Gas Fields (Map 900A), "
        + EDITION,
        publisher="Natural Resources Canada",
        homepage="https://open.canada.ca/data/en/dataset/000183ed-8864-42f0-ae43-c4313a860720",
        license="Open Government Licence – Canada",
        license_url="https://open.canada.ca/en/open-government-licence-canada",
        attribution="Contains information licensed under the Open Government Licence – Canada. "
        f"Principal Mineral Areas, Producing Mines, and Oil and Gas Fields (900A), {EDITION}, "
        "Natural Resources Canada.",
        description="NRCan's map of Canada's producing mines (metal, nonmetal, coal, oil sands) "
        "and oil and gas fields, as points with owner and commodities. It carries no size, "
        "output or employee figure, so the sites are unranked.",
        used_for=["Mine and oil and gas field resources"],
    )

    def fetch(self, force=False):
        self.download(URL, FILE, force=force, expect_binary=True)

    def process(self):
        with zipfile.ZipFile(self.raw_dir / FILE) as z:
            mines = [mine(r) for r in layer(z, "_ProducingMines")]
            fields = [field(r) for r in layer(z, "_OilAndGas")]
        assert mines and fields
        print(f"    {len(mines)} producing mines, {len(fields)} oil and gas fields")
        return {"vintage": f"Map 900A, {EDITION}", "_files": [FILE], "edition": EDITION,
                "mines": mines, "fields": fields}

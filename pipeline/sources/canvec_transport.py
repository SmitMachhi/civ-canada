"""CanVec 1:1M Transport (Natural Resources Canada): roads, railways and aerodromes of Canada at
the Atlas of Canada 1:1,000,000 scale, as shapefiles in NAD83(CSRS) geographic degrees.

Kept: road segments and track segments on the Canadian side (`ctry_en` == "Canada"), and every
aerodrome point. Ferry layers are left out. The publisher's "Not Identified" becomes null.

Interim: {as_of, roads: [{cls, rank, nhs, routes, name, province, lines}], rail: [{cls, owner_cls,
owner, operator, province, lines}], aerodromes: [{icao, name, community, cls, status, lat, lon}]}.
Road `cls` is rdcls_en (Freeway, Expressway-Highway, Winter, or null); `rank` is rdsc_en (Multi
Lane Highway, Principal Highway, Secondary Highway, Major Road, Local Road, Winter Road); `nhs`
is the National Highway System flag; `routes` are the route numbers. Rail `cls` is classif_en
(Main, Connecting or null); `owner_cls` is owncls_en (Class 1 Carrier, Short Line-Regional
Carrier, ...). Aerodrome `cls` is airpoltyen (National Airports System, Regional-Local, Arctic
Airport, Other Airport, Small Airport, Heliport, Hospital Heliport, Seaplane Base). Lines are
[[lon, lat], ...] rounded to 4 decimals (about 10 m).
"""

import struct
import zipfile

from ..core.source import Source, SourceInfo
from .nrcan_900a import dbf_records

URL = ("https://ftp.maps.canada.ca/pub/nrcan_rncan/vector/canvec/shp/Transport/"
       "canvec_1M_CA_Transport_shp.zip")
FILE = "canvec_1M_CA_Transport_shp.zip"
DIR = "canvec_1M_CA_Transport/"
UNKNOWN = {"", "Not Identified"}


def shapes(data: bytes) -> list[list[list[tuple]]]:
    """Each record of a .shp as a list of parts, each a list of (x, y); null shapes are []."""
    out, pos = [], 100
    while pos < len(data):
        (length,) = struct.unpack(">i", data[pos + 4:pos + 8])
        body = data[pos + 8:pos + 8 + 2 * length]
        pos += 8 + 2 * length
        (kind,) = struct.unpack("<i", body[:4])
        if kind == 0:
            out.append([])
        elif kind == 8:  # multipoint: one part per point
            (n,) = struct.unpack("<i", body[36:40])
            xy = struct.unpack(f"<{2 * n}d", body[40:40 + 16 * n])
            out.append([[(xy[2 * i], xy[2 * i + 1])] for i in range(n)])
        else:
            assert kind == 3, f"shape type {kind}"  # polyline
            nparts, n = struct.unpack("<ii", body[36:44])
            starts = list(struct.unpack(f"<{nparts}i", body[44:44 + 4 * nparts])) + [n]
            at = 44 + 4 * nparts
            xy = struct.unpack(f"<{2 * n}d", body[at:at + 16 * n])
            pts = [(xy[2 * i], xy[2 * i + 1]) for i in range(n)]
            out.append([pts[a:b] for a, b in zip(starts, starts[1:])])
    return out


def known(value: str) -> str | None:
    return None if value in UNKNOWN else value


def layer(z: zipfile.ZipFile, name: str) -> list[tuple[dict, list]]:
    """(attributes, parts) per record of one layer; dbf and shp must agree on the count."""
    rows = dbf_records(z.read(DIR + name + ".dbf"))
    geoms = shapes(z.read(DIR + name + ".shp"))
    assert len(rows) == len(geoms), (name, len(rows), len(geoms))
    return list(zip(rows, geoms))


def lines(parts: list) -> list:
    return [[[round(x, 4), round(y, 4)] for x, y in part] for part in parts if len(part) > 1]


def road(r: dict, parts: list) -> dict:
    routes = [r[k] for k in ("rtenum1", "rtenum2", "rtenum3") if known(r[k])]
    return {"cls": known(r["rdcls_en"]), "rank": known(r["rdsc_en"]),
            "nhs": r["isnathi_en"] == "True", "routes": routes, "name": known(r["rtenam1_en"]),
            "province": known(r["pd_en"]), "lines": lines(parts)}


def track(r: dict, parts: list) -> dict:
    return {"cls": known(r["classif_en"]), "owner_cls": known(r["owncls_en"]),
            "owner": known(r["ownnam_en"]), "operator": known(r["opnam_en"]),
            "province": known(r["pd_en"]), "lines": lines(parts)}


def aerodrome(r: dict, parts: list) -> dict:
    (x, y), = parts[0]
    return {"icao": known(r["intercivid"]), "name": r["featnam_en"],
            "community": known(r["comm_locat"]), "cls": r["airpoltyen"],
            "status": known(r["status_en"]), "lat": round(y, 5), "lon": round(x, 5)}


def transport(z: zipfile.ZipFile) -> dict:
    roads = layer(z, "road_segment_1")
    rail = layer(z, "track_segment_1")
    return {"roads": [road(r, g) for r, g in roads if r["ctry_en"] == "Canada"],
            "rail": [track(r, g) for r, g in rail if r["ctry_en"] == "Canada"],
            "aerodromes": [aerodrome(r, g) for r, g in layer(z, "aerodrome_0") if g]}


class CanvecTransport(Source):
    info = SourceInfo(
        id="canvec_transport",
        title="CanVec Series, Transport Features, 1:1,000,000 (Canada)",
        publisher="Natural Resources Canada",
        homepage="https://open.canada.ca/data/en/dataset/2dac78ba-8543-48a6-8f07-faeef56f9895",
        license="Open Government Licence – Canada",
        license_url="https://open.canada.ca/en/open-government-licence-canada",
        attribution="Contains information licensed under the Open Government Licence – Canada. "
        "CanVec Series, Transport Features, 1:1,000,000, Natural Resources Canada.",
        description="Canada's roads (with the National Highway System flag and route numbers), "
        "railways (main and connecting lines, carrier class) and aerodromes (ICAO code, "
        "National Airports System class) at 1:1M scale, from the Atlas of Canada. The road "
        "and rail lines are as of the date the downloaded files carry (the vintage); newer "
        "routes are missing.",
        used_for=["Roads and railways on the map", "Airport positions"],
    )

    def fetch(self, force=False):
        self.download(URL, FILE, force=force, expect_binary=True)

    def process(self):
        with zipfile.ZipFile(self.raw_dir / FILE) as z:
            y, m, d = z.getinfo(DIR + "road_segment_1.shp").date_time[:3]
            out = transport(z)
        as_of = f"{y}-{m:02d}-{d:02d}"
        print(f"    {len(out['roads'])} road segments, {len(out['rail'])} track segments, "
              f"{len(out['aerodromes'])} aerodromes (files of {as_of})")
        return {"vintage": f"CanVec 1:1M Transport, files of {as_of}", "_files": [FILE],
                "as_of": as_of, **out}

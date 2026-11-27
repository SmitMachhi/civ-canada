"""Places administered by Parks Canada (public view): outlines of national parks, park reserves,
national marine conservation areas and a few national historic sites. Not legal boundaries.

The server ignores maxAllowableOffset, so the outlines come at 0.001 degree (about 35 MB) and are
simplified here (Douglas-Peucker, TOLERANCE degrees, about 1 km; a map hex is 25 km). Area is
computed from the full outline on the Canada Albers sphere (core.geo), not the service's Web
Mercator Shape__Area. The layer has no province field. `key` is parks_attendance.name_key.

Interim:
    {"edited": "YYYY-MM-DD", "places": [{"baid": int, "name": str, "type": str, "key": str,
      "area_km2": float, "rings": [[[lon, lat], ...], ...]}]}   # rings even-odd, like core.geo
"""

import json
import math
from datetime import datetime, timezone

from ..core.geo import CANADA_ALBERS, Albers
from ..core.source import Source, SourceInfo
from .parks_attendance import name_key

LAYER = ("https://services2.arcgis.com/wCOMu5IS7YdSyPNx/arcgis/rest/services/"
         "vw_Places_Public_lieux_public_APCA/FeatureServer/0")
QUERY = (LAYER + "/query?where=1%3D1&outFields=BAID,PLACE_TYPE_E,DESC_EN&outSR=4326"
         "&geometryPrecision=3&f=geojson")
FILE, META = "places.geojson", "layer.json"
TOLERANCE = 0.01
ALBERS = Albers(**CANADA_ALBERS)


def ring_area(ring) -> float:
    pts = [ALBERS(lon, lat) for lon, lat, *_ in ring]
    s = sum(x0 * y1 - x1 * y0 for (x0, y0), (x1, y1) in zip(pts, pts[1:] + pts[:1]))
    return abs(s) / 2


def polygons(geom: dict) -> list:
    return [geom["coordinates"]] if geom["type"] == "Polygon" else geom["coordinates"]


def area_km2(geom: dict) -> float:
    """Outer rings minus holes, km² on the equal-area sphere."""
    return sum(ring_area(p[0]) - sum(ring_area(h) for h in p[1:]) for p in polygons(geom))


def simplify(pts: list, tol: float) -> list:
    """Douglas-Peucker (iterative) on [(x, y)]."""
    keep = [False] * len(pts)
    keep[0] = keep[-1] = True
    stack = [(0, len(pts) - 1)]
    while stack:
        a, b = stack.pop()
        (x0, y0), (x1, y1) = pts[a], pts[b]
        dx, dy = x1 - x0, y1 - y0
        norm = math.hypot(dx, dy)
        best, at = -1.0, -1
        for i in range(a + 1, b):
            px, py = pts[i]
            d = (abs(dy * (px - x0) - dx * (py - y0)) / norm if norm
                 else math.hypot(px - x0, py - y0))
            if d > best:
                best, at = d, i
        if at > 0 and best > tol:
            keep[at] = True
            stack += [(a, at), (at, b)]
    return [p for p, k in zip(pts, keep) if k]


def rings(geom: dict, tol: float = TOLERANCE) -> list:
    """Every ring simplified and rounded to 4 decimals; rings under 4 points are dropped."""
    out = []
    for poly in polygons(geom):
        for ring in poly:
            s = simplify([(p[0], p[1]) for p in ring], tol)
            if len(s) >= 4:
                out.append([[round(x, 4), round(y, 4)] for x, y in s])
    return out


def places(features: list[dict]) -> list[dict]:
    out = []
    for f in features:
        p, g = f["properties"], f["geometry"]
        name = " ".join(p["DESC_EN"].split())
        out.append({"baid": p["BAID"], "name": name, "type": p["PLACE_TYPE_E"],
                    "key": name_key(name), "area_km2": round(area_km2(g), 1),
                    "rings": rings(g)})
    return sorted(out, key=lambda r: r["baid"])


class ParksPlaces(Source):
    info = SourceInfo(
        id="parks_places",
        title="Places administered by Parks Canada",
        publisher="Parks Canada",
        homepage="https://open.canada.ca/data/dataset/e1f0c975-f40c-4313-9be2-beb951e35f4e",
        license="Open Government Licence – Canada",
        license_url="https://open.canada.ca/en/open-government-licence-canada",
        attribution="Contains information licensed under the Open Government Licence – Canada. "
        "Places administered by Parks Canada, Parks Canada.",
        description="Outlines of the national parks, park reserves, national marine "
        "conservation areas and some national historic sites run by Parks Canada, simplified "
        "to about 1 km. They show where a place is, not its legal boundary.",
        used_for=["Wonders: park outlines and protected land"],
    )

    def fetch(self, force=False):
        self.download(QUERY, FILE, force=force)
        self.download(LAYER + "?f=json", META, force=force)

    def process(self):
        doc = json.loads((self.raw_dir / FILE).read_text(encoding="utf-8"))
        assert not doc.get("exceededTransferLimit") and not doc.get("properties", {}).get(
            "exceededTransferLimit"), "places layer truncated"
        meta = json.loads((self.raw_dir / META).read_text(encoding="utf-8"))
        ms = meta["editingInfo"]["dataLastEditDate"]
        edited = datetime.fromtimestamp(ms / 1000, timezone.utc).date().isoformat()
        return {"vintage": f"Places administered by Parks Canada, edited {edited}",
                "_files": [FILE, META], "edited": edited, "places": places(doc["features"])}

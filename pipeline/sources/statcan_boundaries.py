"""2021 Census Cartographic Boundary Files: provinces and territories, census divisions, CMAs/CAs
and population centres.

StatCan's www12 boundary zips sit behind a bot check, so the polygons come from the ArcGIS REST
service on geo.statcan.gc.ca as GeoJSON in lon/lat, generalised by the server to 0.01 degree.
"""

import json

from ..core.geo import geojson_rings
from ..core.source import Source, SourceInfo

BASE = "https://geo.statcan.gc.ca/geo_wa/rest/services/2021/Cartographic_boundary_files/MapServer"
QUERY = ("query?where=1%3D1&outFields={}&outSR=4326&maxAllowableOffset=0.01&geometryPrecision=5"
         "&f=geojson")
LAYERS = {  # name -> (layer id, fields)
    "provinces": (0, "PRUID,PRENAME,PREABBR,LANDAREA"),
    "divisions": (4, "CDUID,CDNAME,CDTYPE,LANDAREA,PRUID"),
    "cmas": (6, "CMAUID,CMAPUID,CMANAME,PRUID"),
    "centres": (7, "PCUID,PCNAME,PCCLASS,LANDAREA,PRUID"),
}


def features(text: str, name: str) -> list[dict]:
    """The features of one REST answer; an error, a truncated answer or none is a failure."""
    doc = json.loads(text)
    if "error" in doc or "features" not in doc:
        raise ValueError(f"{name}: ArcGIS answered without features: {str(doc)[:200]}")
    if doc.get("exceededTransferLimit") or doc.get("properties", {}).get("exceededTransferLimit"):
        raise ValueError(f"{name}: exceededTransferLimit (the answer is truncated)")
    if not doc["features"]:
        raise ValueError(f"{name}: no features")
    return doc["features"]


def rows(feats: list[dict], keys: dict[str, str]) -> list[dict]:
    """{our key: properties[REST field]} plus the rings of every feature."""
    return [{**{k: f["properties"][v] for k, v in keys.items()},
             "rings": geojson_rings(f["geometry"])} for f in feats]


class StatcanBoundaries(Source):
    info = SourceInfo(
        id="statcan_boundaries",
        title="2021 Census Cartographic Boundary Files",
        publisher="Statistics Canada",
        homepage=BASE,
        license="Statistics Canada Open Licence",
        license_url="https://www.statcan.gc.ca/en/terms-conditions/open-licence",
        attribution="Adapted from Statistics Canada, 2021 Census Cartographic Boundary Files, "
        "2022-09-21. This does not constitute an endorsement by Statistics Canada of this "
        "product.",
        description="Outlines of the 13 provinces and territories, the 293 census divisions, "
        "the 152 census metropolitan areas and census agglomerations and the population centres, "
        "clipped to the shoreline and generalised to about 1 km by StatCan's map service. They "
        "decide which province and division each hex belongs to, which hexes a city covers, "
        "and where a city sits when its named point lies in no population centre.",
        used_for=["Map: land vs. water", "Province borders", "Census division lookup",
                  "City footprints", "City points"],
    )

    def fetch(self, force=False):
        for name, (layer, fields) in LAYERS.items():
            rel = f"{name}.geojson"
            path = self.download(f"{BASE}/{layer}/{QUERY.format(fields)}", rel, force=force)
            try:
                features(path.read_text(encoding="utf-8"), name)
            except ValueError:
                self.discard(rel)
                raise

    def _read(self, name: str) -> list[dict]:
        return features((self.raw_dir / f"{name}.geojson").read_text(encoding="utf-8"), name)

    def process(self):
        provinces = rows(self._read("provinces"), {"pruid": "PRUID", "name": "PRENAME",
                                                    "abbr": "PREABBR", "landarea": "LANDAREA"})
        divisions = rows(self._read("divisions"), {"cduid": "CDUID", "name": "CDNAME",
                                                    "type": "CDTYPE", "landarea": "LANDAREA",
                                                    "pruid": "PRUID"})
        cmas = rows(self._read("cmas"), {"cmauid": "CMAUID", "part": "CMAPUID", "pruid": "PRUID"})
        centres = rows(self._read("centres"), {"pcuid": "PCUID", "name": "PCNAME"})
        return {
            "vintage": "2021 Census boundaries",
            "_files": [f"{name}.geojson" for name in LAYERS],
            "provinces": sorted(provinces, key=lambda p: p["pruid"]),
            "divisions": sorted(divisions, key=lambda d: d["cduid"]),
            "cmas": sorted(cmas, key=lambda c: c["part"]),
            "centres": sorted(centres, key=lambda c: c["pcuid"]),
        }

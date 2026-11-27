"""Natural Earth 1:10m ports, at the release pinned by the `natural_earth` source.

Kept: every port whose point falls in BOX, a generous lon/lat box around Canada, with its
name, point, `scalerank`, `natlscale` and `website` as published (no website is null). This
source does not decide which ports are Canadian: the box also holds ports in the United
States (Alaska, the Great Lakes, New England, the Pacific Northwest), Greenland and Saint
Pierre and Miquelon, among them a second "Vancouver" (Vancouver, Washington, on the Columbia
River at 45.63 N) beside Vancouver, British Columbia, and two "Sault Ste Marie". Names repeat,
so each port keeps its Natural Earth `ne_id`. The integrator applies the land rule.

Interim:
    {"box": [west, south, east, north],
     "ports": [{"ne_id", "name", "lon", "lat", "scalerank", "natlscale", "website"}]}
"""

from ..core.geo import load_geojson
from ..core.source import Source, SourceInfo
from .natural_earth import BASE, TAG

NAME = "ne_10m_ports"
BOX = (-145.0, 40.0, -50.0, 85.0)  # west, south, east, north


def in_box(lon: float, lat: float, box=BOX) -> bool:
    return box[0] <= lon <= box[2] and box[1] <= lat <= box[3]


def ports(features: list[dict]) -> list[dict]:
    """The ports of the GeoJSON features whose point is in BOX, in file order."""
    out = []
    for f in features:
        lon, lat = f["geometry"]["coordinates"]
        if not in_box(lon, lat):
            continue
        p = f["properties"]
        out.append({"ne_id": p["ne_id"], "name": p["name"], "lon": lon, "lat": lat,
                    "scalerank": p["scalerank"], "natlscale": p["natlscale"],
                    "website": p["website"]})
    return out


class NaturalEarthPorts(Source):
    info = SourceInfo(
        id="natural_earth_ports",
        title="Natural Earth 1:10m ports",
        publisher="Natural Earth",
        homepage="https://www.naturalearthdata.com/downloads/10m-cultural-vectors/ports/",
        license="Public domain",
        license_url="https://www.naturalearthdata.com/about/terms-of-use/",
        attribution="Made with Natural Earth. Free vector and raster map data @ "
        "naturalearthdata.com.",
        description="Seaports and lake ports with their Natural Earth rank, in a box around "
        f"Canada (which also holds ports of neighbouring countries). Pinned to the "
        f"natural-earth-vector release {TAG}.",
        used_for=["Ports"],
    )

    def path(self) -> str:
        return f"{TAG}/{NAME}.geojson"

    def fetch(self, force=False):
        self.download(f"{BASE}/{NAME}.geojson", self.path(), force=force)

    def process(self):
        out = ports(load_geojson(self.raw_dir / self.path()))
        assert out, "no ports in the box"
        return {"vintage": f"Natural Earth {TAG} (1:10m)", "_files": [self.path()],
                "box": list(BOX), "ports": out}

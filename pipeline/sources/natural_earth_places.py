"""Natural Earth 1:10m populated places (simple), at the release pinned by the `natural_earth`
source. Kept: the places in Canada (`adm0_a3` "CAN") whose `featurecla` is exactly
"Admin-1 capital" or "Admin-0 capital": the 13 provincial and territorial capitals and
Ottawa. Classes such as "Admin-1 region capital" are not capitals of a province.

The point is the feature geometry, not the `latitude`/`longitude` properties (they differ
for Toronto). `adm1name` is Natural Earth's spelling ("Québec", not "Quebec"), so it is not
a key: join provinces by point or by an explicit name table.

Interim:
    {"places": [{"ne_id", "name", "lon", "lat", "featurecla", "adm1name"}]}
"""

from ..core.geo import load_geojson
from ..core.source import Source, SourceInfo
from .natural_earth import BASE, TAG

NAME = "ne_10m_populated_places_simple"
CLASSES = {"Admin-1 capital", "Admin-0 capital"}


def capitals(features: list[dict]) -> list[dict]:
    """The capitals in Canada among the GeoJSON features, in file order."""
    out = []
    for f in features:
        p = f["properties"]
        if p["adm0_a3"] != "CAN" or p["featurecla"] not in CLASSES:
            continue
        lon, lat = f["geometry"]["coordinates"]
        out.append({"ne_id": p["ne_id"], "name": p["name"], "lon": lon, "lat": lat,
                    "featurecla": p["featurecla"], "adm1name": p["adm1name"]})
    return out


class NaturalEarthPlaces(Source):
    info = SourceInfo(
        id="natural_earth_places",
        title="Natural Earth 1:10m populated places",
        publisher="Natural Earth",
        homepage="https://www.naturalearthdata.com/downloads/10m-cultural-vectors/"
        "10m-populated-places/",
        license="Public domain",
        license_url="https://www.naturalearthdata.com/about/terms-of-use/",
        attribution="Made with Natural Earth. Free vector and raster map data @ "
        "naturalearthdata.com.",
        description="The national capital and the 13 provincial and territorial capitals as "
        f"points. Pinned to the natural-earth-vector release {TAG}.",
        used_for=["Capitals"],
    )

    def path(self) -> str:
        return f"{TAG}/{NAME}.geojson"

    def fetch(self, force=False):
        self.download(f"{BASE}/{NAME}.geojson", self.path(), force=force)

    def process(self):
        out = capitals(load_geojson(self.raw_dir / self.path()))
        kinds = sorted(p["featurecla"] for p in out)
        assert kinds == ["Admin-0 capital"] + ["Admin-1 capital"] * 13, kinds
        return {"vintage": f"Natural Earth {TAG} (1:10m)", "_files": [self.path()],
                "places": out}

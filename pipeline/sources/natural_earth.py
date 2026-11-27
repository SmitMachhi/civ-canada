from ..core.geo import bbox_intersects, geojson_lines, geojson_rings, load_geojson
from ..core.source import Source, SourceInfo

# Pinned to a release tag so the content (and sha256) cannot change under the same URL.
TAG = "v5.1.2"
BASE = f"https://raw.githubusercontent.com/nvkelso/natural-earth-vector/{TAG}/geojson"
# lon/lat window around the Canadian map frame; world.py keeps what reaches the projected frame
WINDOW = (-180.0, 25.0, 0.0, 90.0)


class NaturalEarth(Source):
    info = SourceInfo(
        id="natural_earth",
        title="Natural Earth 1:50m (countries, lakes, rivers)",
        publisher="Natural Earth",
        homepage="https://www.naturalearthdata.com/",
        license="Public domain",
        license_url="https://www.naturalearthdata.com/about/terms-of-use/",
        attribution="Made with Natural Earth. Free vector and raster map data @ "
        "naturalearthdata.com.",
        description="Neighbouring countries (the United States with Alaska, Greenland, Saint "
        "Pierre and Miquelon, Iceland; shown fogged), large lakes and major rivers. "
        f"Files are pinned to the natural-earth-vector release {TAG}.",
        used_for=["Foreign land (United States, Greenland, Saint Pierre and Miquelon, Iceland)",
                  "Lakes", "Rivers"],
    )

    FILES = ["ne_50m_admin_0_countries", "ne_50m_lakes", "ne_50m_rivers_lake_centerlines"]

    def _path(self, name):
        return f"{TAG}/{name}.geojson"

    def fetch(self, force=False):
        for name in self.FILES:
            self.download(f"{BASE}/{name}.geojson", self._path(name), force=force)

    def _features(self, name):
        return load_geojson(self.raw_dir / self._path(name))

    def process(self):
        # Every other country with land in the window, keeping only its rings there, so foreign
        # coasts inside the map are land rather than sea.
        countries = []
        for f in self._features("ne_50m_admin_0_countries"):
            if f["properties"].get("ADM0_A3") == "CAN":
                continue
            rings = [r for r in geojson_rings(f["geometry"]) if bbox_intersects(r, WINDOW)]
            if rings:
                countries.append({"name": f["properties"]["ADMIN"], "rings": rings})
        lakes = []
        for f in self._features("ne_50m_lakes"):
            rings = geojson_rings(f["geometry"])
            if rings and bbox_intersects(rings[0], WINDOW):
                lakes.append({"name": f["properties"].get("name"), "rings": rings})
        rivers = []
        for f in self._features("ne_50m_rivers_lake_centerlines"):
            p = f["properties"]
            for line in geojson_lines(f["geometry"]):
                if bbox_intersects(line, WINDOW):
                    rivers.append(
                        {"name": p.get("name"), "rank": p.get("scalerank", 10),
                         "featurecla": p.get("featurecla"), "line": line}
                    )
        return {
            "vintage": f"Natural Earth {TAG} (1:50m)",
            "_files": [self._path(n) for n in self.FILES],
            "countries": countries,
            "lakes": lakes,
            "rivers": rivers,
        }


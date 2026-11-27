"""2020 Land Cover of Canada (NRCan / CCRS), read from the file's 1,920 m overview.

The 2.1 GB GeoTIFF keeps every IFD header and its 960 m and coarser overviews in its first 4.8 MB,
so one HTTP Range request fetches them. process() decodes overview IFD6 (2,968 x 2,500 px).

Known gaps of the legend against upstream's NLCD: no pasture or hay class (AAFC's Annual Crop
Inventory has one for the provinces and Yukon only), one developed class with no intensity
levels, and one wetland class with no woody and emergent split.
"""

from ..core import tiff
from ..core.source import Source, SourceInfo

URL = ("https://datacube-prod-data-public.s3.ca-central-1.amazonaws.com/store/land/landcover/"
       "landcover-2020-classification.tif")
RANGE = "bytes=0-4787668"
FILE = "landcover-2020-classification-head.tif"
IFD = 6  # the 1,920 m overview
CLASSES = {
    1: "Temperate or sub-polar needleleaf forest", 2: "Sub-polar taiga needleleaf forest",
    5: "Temperate or sub-polar broadleaf deciduous forest", 6: "Mixed forest",
    8: "Temperate or sub-polar shrubland", 10: "Temperate or sub-polar grassland",
    11: "Sub-polar or polar shrubland-lichen-moss", 12: "Sub-polar or polar grassland-lichen-moss",
    13: "Sub-polar or polar barren-lichen-moss", 14: "Wetland", 15: "Cropland", 16: "Barren land",
    17: "Urban and built-up", 18: "Water", 19: "Snow and ice",
}


def raster(b: bytes, level: int) -> dict:
    """Overview `level` of the class raster in `b`: grid, geotransform and rows of characters."""
    ifds = tiff.read_ifds(b)
    full, ov = ifds[0], ifds[level]
    sx, sy = full[tiff.PIXEL_SCALE][:2]
    x0, y0 = full[tiff.TIEPOINT][3:5]
    w, h = ov[tiff.WIDTH][0], ov[tiff.HEIGHT][0]
    tw, th = ov[tiff.TILE_W][0], ov[tiff.TILE_H][0]
    across = -(-w // tw)
    tiles = [tiff.tile(b, ov, k) for k in range(len(ov[tiff.TILE_OFFSETS]))]
    rows = []
    for r in range(h):
        line = bytearray()
        for tc in range(across):
            px = tiles[(r // th) * across + tc]
            line += px[(r % th) * tw : (r % th) * tw + tw]
        rows.append("".join(chr(65 + v) for v in line[:w]))
    dx, dy = full[tiff.WIDTH][0] * sx / w, full[tiff.HEIGHT][0] * sy / h
    return {
        "crs": "EPSG:3979", "cols": w, "rows_n": h,
        # Pixel CENTRE of column 0 / row 0 and pixel size, in metres (rows go south).
        "x0": x0 + dx / 2, "dx": dx, "y0": y0 - dy / 2, "dy": -dy,
        "legend": {ch: ord(ch) - 65 for ch in sorted({ch for row in rows for ch in set(row)})},
        "rows": rows,
    }


class Landcover2020(Source):
    info = SourceInfo(
        id="landcover_2020",
        title="2020 Land Cover of Canada",
        publisher="Natural Resources Canada, Canada Centre for Remote Sensing",
        homepage="https://open.canada.ca/data/en/dataset/ee1580ab-a23d-4f86-a09b-79763677eb47",
        license="Open Government Licence – Canada",
        license_url="https://open.canada.ca/en/open-government-licence-canada",
        attribution="Contains information licensed under the Open Government Licence – Canada. "
        "2020 Land Cover of Canada, Canada Centre for Remote Sensing, Natural Resources Canada.",
        description="30 m land cover classes (NALCMS legend) for all of Canada, read from the "
        "file's 1,920 m overview (EPSG:3979, Canada Atlas Lambert). The file does not record how "
        "the overview was resampled. Each hex's land cover and its land-cover shares come from "
        "about 400 points sampled inside it.",
        used_for=["Hex land cover", "Forest / cropland / built-up / tundra shares"],
    )

    def fetch(self, force=False):
        self.download(URL, FILE, force=force, headers={"Range": RANGE}, expect_binary=True)

    def process(self):
        out = raster((self.raw_dir / FILE).read_bytes(), IFD)
        return {"vintage": "2020 Land Cover of Canada (1,920 m overview)", "_files": [FILE],
                "classes": CLASSES, **out}

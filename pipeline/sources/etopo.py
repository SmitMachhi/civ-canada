import csv
import io

from ..core.source import Source, SourceInfo

# ETOPO1 (1 arc-minute) via NOAA ERDDAP, every 5th row (~9 km). Three latitude bands cover the map
# frame (Canada plus its margin); the longitude stride widens with latitude so samples stay ~9 km
# apart. Each band but the last stops below the next band's first row, so no row is read twice.
LON = (-179, -8)
# (lat from, lat to, lat stride, lon stride)
BANDS = [(32.5, 60, 5, 5), (60, 75, 5, 10), (75, 89, 5, 20)]
ERDDAP = "https://coastwatch.pfeg.noaa.gov/erddap/griddap/etopo180.csv"


def url(lat0, lat1, slat, slon) -> str:
    return f"{ERDDAP}?altitude%5B({lat0}):{slat}:({lat1})%5D%5B({LON[0]}):{slon}:({LON[1]})%5D"


def filename(lat0, lat1, slat, slon) -> str:
    return f"etopo_lat{lat0}_{lat1}_lon{LON[0]}_{LON[1]}_stride{slat}x{slon}.csv"


def read_band(text: str, below: float | None, out: dict) -> None:
    """Append the (lat, lon, alt) rows of one ERDDAP CSV to `out`, except those at `below`+."""
    rows = csv.reader(io.StringIO(text))
    next(rows), next(rows)  # header + units
    for la, lo, al in rows:
        lat = round(float(la), 4)
        if al == "NaN" or (below is not None and lat >= below):
            continue
        out["lat"].append(lat)
        out["lon"].append(round(float(lo), 4))
        out["alt"].append(int(float(al)))


class Etopo(Source):
    info = SourceInfo(
        id="etopo",
        title="ETOPO1 global relief model (Ice Surface)",
        publisher="NOAA National Centers for Environmental Information (via ERDDAP)",
        homepage="https://www.ncei.noaa.gov/products/etopo-global-relief-model",
        license="Public domain (U.S. Government work)",
        # NCEI's record of ETOPO1; its constraints read "Not subject to copyright protection
        # within the United States" (the ERDDAP page the file comes from is a dataset page).
        license_url="https://www.ncei.noaa.gov/metadata/geoportal/rest/metadata/item/"
        "gov.noaa.ngdc.mgg.dem:316/html",
        attribution="Amante, C. and B. W. Eakins, ETOPO1 1 Arc-Minute Global Relief Model: "
        "Procedures, Data Sources and Analysis. NOAA Technical Memorandum NESDIS NGDC-24, 19 pp, "
        "March 2009.",
        description="Land elevation (the top of ice caps included) and ocean depth, sampled every "
        "~9 km. Each hex's relief (flat, hills, mountains, peaks) comes from the mean and "
        "roughness (standard deviation) of the land samples inside it.",
        used_for=["Relief (hills, mountains)", "Hill-shading", "Ocean depth"],
    )

    def fetch(self, force=False):
        for band in BANDS:
            self.download(url(*band), filename(*band), force=force)

    def process(self):
        out: dict = {"lat": [], "lon": [], "alt": []}
        for k, band in enumerate(BANDS):
            below = BANDS[k + 1][0] if k + 1 < len(BANDS) else None
            read_band((self.raw_dir / filename(*band)).read_text(encoding="utf-8"), below, out)
        return {
            "vintage": "ETOPO1 Ice Surface, 1 arc-minute, sampled every ~9 km",
            "_files": [filename(*band) for band in BANDS],
            **out,
        }

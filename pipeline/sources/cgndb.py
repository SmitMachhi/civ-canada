"""Canadian Geographical Names Database: the official points of populated places.

Only the concise codes a city point can come from are kept (see docs/DATA_CONTRACTS.md, "Metro
equivalent"): city, town, village, municipality (1 and 2), hamlet and unincorporated area.
"""

import csv
import io
import zipfile

from ..core.source import Source, SourceInfo

URL = ("https://ftp.maps.canada.ca/pub/nrcan_rncan/vector/geobase_cgn_toponyme/prov_csv_eng/"
       "cgn_canada_csv_eng.zip")
FILE = "cgn_canada_csv_eng.zip"
CODES = ("CITY", "TOWN", "VILG", "MUN1", "MUN2", "HAM", "UNP")


def places(text: str) -> list[dict]:
    """[{id, name, code, province, lat, lon}] of the rows whose concise code is in CODES."""
    out = []
    for row in csv.DictReader(io.StringIO(text)):
        if row["Concise Code"] in CODES:
            out.append({"id": row["CGNDB ID"], "name": row["Geographical Name"],
                        "code": row["Concise Code"], "province": row["Province - Territory"],
                        "lat": float(row["Latitude"]), "lon": float(row["Longitude"])})
    if not out:
        raise ValueError("no populated places in the CGNDB file")
    return out


class Cgndb(Source):
    info = SourceInfo(
        id="cgndb",
        title="Canadian Geographical Names Database (CGNDB)",
        publisher="Natural Resources Canada",
        homepage="https://open.canada.ca/data/en/dataset/e27c6eba-3c5d-4051-9db2-082dc6411c2c",
        license="Open Government Licence – Canada",
        license_url="https://open.canada.ca/en/open-government-licence-canada",
        attribution="Contains information licensed under the Open Government Licence – Canada. "
        "Canadian Geographical Names Database, Natural Resources Canada.",
        description="Official names and points of Canada's populated places. A city sits at the "
        "point of its principal census subdivision, matched by name and province.",
        used_for=["City points"],
    )

    def fetch(self, force=False):
        self.download(URL, FILE, force=force, expect_binary=True)

    def process(self):
        with zipfile.ZipFile(self.raw_dir / FILE) as z:
            (member,) = [n for n in z.namelist() if n.endswith(".csv")]
            text = z.read(member).decode("utf-8-sig")
            y, m, d = z.getinfo(member).date_time[:3]
        vintage = f"CGNDB, file of {y}-{m:02d}-{d:02d}"
        return {"vintage": vintage, "_files": [FILE], "places": places(text)}

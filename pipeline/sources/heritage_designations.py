"""Directory of Federal Heritage Designations (Parks Canada), as of March 31 of the latest year:
the National Historic Sites of Canada only (other designation types are left out).

The file has no coordinates, and only one site carries a DFRP property number. A site can be
placed only by name: `key` is parks_attendance.name_key of "<name> National Historic Site", the
form Parks Canada uses for the sites it runs, so it can be compared with the `key` of the
`dfrp` Parks Canada properties, `parks_places` and `parks_attendance`. Sites in France
("Hauts-de-France") have a null `pruid`. The file is cp1252 with line breaks inside quoted
fields.

Interim:
    {"as_of": "2026-03-31", "sites": [{"id", "name", "other_names": str|null,
      "designated": "YYYY-MM-DD", "local_area": str, "province": str, "pruid": str|null,
      "dfrp_property": str|null, "key": str}]}
"""

import csv
import io

from ..core.source import Source, SourceInfo
from .parks_attendance import name_key

URL = ("https://open.canada.ca/data/dataset/49d5ba7d-d860-40d9-9183-892979e4acbe/resource/"
       "682d1e12-26dd-4d30-bb40-f04658502bcd/download/"
       "dataset-of-federal-heritage-designations-as-of-march-31-2026.csv")
FILE = "dataset-of-federal-heritage-designations-as-of-march-31-2026.csv"
AS_OF = "2026-03-31"
NHS = "National Historic Site of Canada"
PRUID = {"Newfoundland and Labrador": "10", "Prince Edward Island": "11", "Nova Scotia": "12",
         "New Brunswick": "13", "Quebec": "24", "Ontario": "35", "Manitoba": "46",
         "Saskatchewan": "47", "Alberta": "48", "British Columbia": "59", "Yukon": "60",
         "Northwest Territories": "61", "Nunavut": "62"}


def sites(rows) -> list[dict]:
    """National Historic Sites from the designations CSV rows (dicts)."""
    out = []
    for r in rows:
        if r["Designation type"] != NHS:
            continue
        name = " ".join(r["Designation name"].split())
        canada = r["Country"] == "Canada"
        out.append({"id": int(r["Directory of Federal Heritage Designations Identifier"]),
                    "name": name, "other_names": r["Other names"].strip() or None,
                    "designated": r["Designation date"], "local_area": r["Local area"],
                    "province": r["Province or territory"],
                    "pruid": PRUID[r["Province or territory"]] if canada else None,
                    "dfrp_property": r["DFRP Property Number"].strip() or None,
                    "key": name_key(f"{name} National Historic Site")})
    if not out:
        raise ValueError("no National Historic Sites in the designations file")
    return out


class HeritageDesignations(Source):
    info = SourceInfo(
        id="heritage_designations",
        title="Directory of Federal Heritage Designations: National Historic Sites",
        publisher="Parks Canada",
        homepage="https://open.canada.ca/data/dataset/49d5ba7d-d860-40d9-9183-892979e4acbe",
        license="Open Government Licence – Canada",
        license_url="https://open.canada.ca/en/open-government-licence-canada",
        attribution="Contains information licensed under the Open Government Licence – Canada. "
        "Directory of Federal Heritage Designations, Parks Canada.",
        description="Every National Historic Site of Canada with its designation date, place "
        "name and province. The directory gives no coordinates: sites are placed only where "
        "their name matches a Parks Canada property or place.",
        used_for=["Wonders: national historic sites"],
    )

    def fetch(self, force=False):
        self.download(URL, FILE, force=force)

    def process(self):
        text = (self.raw_dir / FILE).read_text(encoding="cp1252")
        out = sites(csv.DictReader(io.StringIO(text, newline="")))
        return {"vintage": f"Federal heritage designations as of {AS_OF}", "_files": [FILE],
                "as_of": AS_OF, "sites": out}

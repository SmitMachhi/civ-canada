"""Locations of B.C. Post-Secondary Institutions (Government of British Columbia, Ministry of
Post-Secondary Education and Future Skills): every campus of the public, private and
theological institutions of British Columbia, one row per location, with a point.

Used where the national ODEF file has no point for an institution (it lacks the University of
British Columbia). `description` is the file's own "Location Description" ("Main Campus",
"Campus", "Shared Campus", "Centre"); a builder picks a main campus by it, never by guess.

The file is cp1252, not UTF-8 (byte 0xA0 is a no-break space).

Interim:
    {"locations": [{"name", "acronym", "location", "type", "city", "description",
                    "lat": float|null, "lon": float|null}]}
"""

import csv
import io

from ..core.source import Source, SourceInfo

URL = ("https://catalogue.data.gov.bc.ca/dataset/81558d54-1f96-46c2-94fe-56d26f69c4f5/resource/"
       "8e4e2a87-2d1d-4931-828e-6327b49f310e/download/"
       "loc1-locations-of-bc-public-private-and-theological-post-secondary-institutions.csv")
FILE = "bc-post-secondary-locations.csv"


def coord(text: str) -> float | None:
    try:
        return float(text)
    except (TypeError, ValueError):
        return None


def locations(text: str) -> list[dict]:
    out = []
    for r in csv.DictReader(io.StringIO(text)):
        name = " ".join((r.get("Institution") or "").split())
        if not name:
            continue
        out.append({"name": name, "acronym": (r["Acronym"] or "").strip() or None,
                    "location": " ".join(r["Location"].split()),
                    "type": r["Institution Type"].strip(), "city": r["City"].strip(),
                    "description": r["Location Description"].strip(),
                    "lat": coord(r["Latitude"]), "lon": coord(r["Longitude"])})
    if not out:
        raise ValueError("no locations in the B.C. post-secondary file")
    return out


class BcPostsecondary(Source):
    info = SourceInfo(
        id="bc_postsecondary",
        title="Locations of B.C. Post-Secondary Institutions",
        publisher="Government of British Columbia",
        homepage="https://catalogue.data.gov.bc.ca/dataset/"
        "locations-of-b-c-post-secondary-institutions",
        license="Open Government Licence – British Columbia",
        license_url="https://www2.gov.bc.ca/gov/content/data/policy-standards/open-data/"
        "open-government-licence-bc",
        attribution="Contains information licensed under the Open Government Licence – British "
        "Columbia. Locations of B.C. Post-Secondary Institutions.",
        description="Every campus of British Columbia's public, private and theological "
        "post-secondary institutions with its address, type of location and point.",
        used_for=["Wonders: points of British Columbia's universities"],
    )

    def fetch(self, force=False):
        self.download(URL, FILE, force=force)

    def process(self):
        text = (self.raw_dir / FILE).read_text(encoding="cp1252")
        return {"vintage": "B.C. post-secondary locations", "_files": [FILE],
                "locations": locations(text)}

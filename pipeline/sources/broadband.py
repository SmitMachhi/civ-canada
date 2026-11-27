"""ISED National Broadband Data: where 50/10 Mbps internet service is AVAILABLE, by census
division. This is service availability reported by providers, not subscriptions or use.

Two files from ISED's open-data API (Open Government Licence – Canada):
- NBD_PHH_Speeds.zip, member PHH_Speeds_Current-PHH_Vitesses_Actuelles.csv: one row per
  pseudo-household (PHH) point with availability flags for current service. The other members
  are subsets (funding programs, per-province copies) and are not read.
  Combined_50_10_Combine: "Boolean value indicating if 50/10 Mbps DL/UL speeds are available
  considering all wired and wireless technologies" (ISED data dictionary). Satellite is not
  in it: it has its own column, and 3.46 million points with satellite 25/5 have
  Combined_25_5_Combine = 0 (May 2026 file).
- PHH_2021_CSV.zip, one CSV per province or territory: each PHH point's 2021 dissemination
  block (DBUID_Ididu, 11 digits; the first 4 are the census division), province, and
  TDwell2021_TLog2021 "PHH representative total private dwellings" and URDwell2021_RH2021
  "PHH representative private dwellings occupied by usual residents" (households).

The publisher states no reference date for the speeds data (open.canada.ca gives only "date
modified"); the vintage is the timestamp of the speeds member inside the zip.

Interim:
    {"reference": str, "flag": str, "measure": str,
     "nation": area, "provinces": {pruid: area}, "divisions": {cduid: area}}
    area = {"points": int, "dwellings", "with_50_10", "households", "households_with_50_10":
            float rounded to 2 decimals (ISED spreads each block's census counts over its
            points, so a point carries a fraction; area totals of all dwellings come back to
            the census integers)}
Share = with_50_10 / dwellings (or the households pair), left to the builder. A division with
no PHH points would be null, not 0; process() asserts all 293 2021 divisions have points.
A share of 0 is a published 0 (every Nunavut point has a speeds row with the flag at 0).
"""

import io
import zipfile

from ..core.source import Source, SourceInfo
from .broadband_tally import FLAG, empty, flags, rounded, tally

API = "https://ised-isde.canada.ca/app/scr/sittibc/web/api/openData/"
SPEEDS = "NBD_PHH_Speeds.zip"
CURRENT = "PHH_Speeds_Current-PHH_Vitesses_Actuelles.csv"
PHH = "PHH_2021_CSV.zip"
DICTS = ["NBD-PHH-Speeds-Data_dictionary_e.txt", "PHH_data_dictionary_e.txt"]
ZIP_MAGIC = b"PK\x03\x04"
MEASURE = ("Private dwellings (and households) at pseudo-household points where 50/10 Mbps "
           "service is available from any wired or wireless technology, over all private "
           "dwellings (households) in the area. Availability, not subscriptions.")


def member_lines(z: zipfile.ZipFile, name: str, encoding: str):
    """Stream one zip member as text lines (never whole in memory)."""
    return io.TextIOWrapper(z.open(name), encoding=encoding, newline="")


class Broadband(Source):
    info = SourceInfo(
        id="broadband",
        title="National Broadband Data: 50/10 Mbps service availability",
        publisher="Innovation, Science and Economic Development Canada",
        homepage="https://open.canada.ca/data/en/dataset/00a331db-121b-445d-b119-35dbbe3eedd9",
        license="Open Government Licence – Canada",
        license_url="https://open.canada.ca/en/open-government-licence-canada",
        attribution="Contains information licensed under the Open Government Licence – Canada. "
        "National Broadband Data and Pseudo-Household Demographic Distribution (2021), "
        "Innovation, Science and Economic Development Canada.",
        description="Share of private dwellings where internet service of at least 50 Mbps "
        "download and 10 Mbps upload is available from any wired or wireless provider "
        "(satellite not counted). This is where the service can be bought, not who "
        "subscribes. Built from ISED's pseudo-household points, each carrying its 2021 Census "
        "dwelling counts, summed by census division.",
        used_for=["Divisions: 50/10 Mbps internet availability"],
    )

    def fetch(self, force=False):
        for name in DICTS:
            # ISED serves every file as text/html; the zips are checked by magic below
            self.download(API + name, name, force=force, allow_html=True)
        for name in (SPEEDS, PHH):
            path = self.download(API + name, name, force=force, allow_html=True)
            with open(path, "rb") as f:
                head = f.read(4)
            if head != ZIP_MAGIC:
                self.discard(name)
                raise ValueError(f"{name}: not a zip (starts {head!r}), likely an HTML page")

    def process(self):
        with zipfile.ZipFile(self.raw_dir / SPEEDS) as z:
            stamp = "{:04d}-{:02d}-{:02d}".format(*z.getinfo(CURRENT).date_time[:3])
            with member_lines(z, CURRENT, "utf-8-sig") as lines:
                flag = flags(lines)
        out = {"nation": empty(), "provinces": {}, "divisions": {}}
        with zipfile.ZipFile(self.raw_dir / PHH) as z:
            names = [n for n in z.namelist() if n.lower().endswith(".csv")]
            assert len(names) == 13, names
            for name in names:
                with member_lines(z, name, "utf-8-sig") as lines:
                    tally(lines, flag, out)
        assert len(out["provinces"]) == 13, sorted(out["provinces"])
        assert len(out["divisions"]) == 293, len(out["divisions"])
        return {"vintage": f"National Broadband Data, speeds exported {stamp}; 2021 PHH points",
                "_files": [SPEEDS, PHH, *DICTS],
                "reference": f"not stated by ISED; speeds file exported {stamp}",
                "flag": FLAG, "measure": MEASURE,
                "nation": rounded(out["nation"]),
                **{k: {c: rounded(a) for c, a in sorted(out[k].items())}
                   for k in ("provinces", "divisions")}}

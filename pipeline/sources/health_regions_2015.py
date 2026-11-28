"""Health Region 2015 correspondence files (Statistics Canada, Health Regions: Boundaries and
Correspondence with Census Geography, 82-402-X, December 2015 issue) for Newfoundland and Labrador
and Saskatchewan: every 2011 dissemination block with its 2011 census subdivision, its 2015
health region and its 2011 Census population.

Only these two provinces are fetched: Table 13-10-0113 publishes their health regions on 2015
boundaries (DGUID 2015A0007<hruid>) and none of those codes is a 2023 region, so the 2023
correspondence cannot place them. The interim is summed like `health_regions_2023` (same
`correspondence`), at 2011 census geography: the CD is the first four digits of the 2011
CSDUID. Nothing is converted here.

Interim: {"regions": {hruid: {"name", "pruid"}}, "csds": [[hruid, csduid2011, population|null]],
          "divisions": [[hruid, cduid, population|null]]}
"""

import csv
import io

from ..core.source import Source, SourceInfo
from .health_regions_2023 import correspondence

BASE = "https://www150.statcan.gc.ca/n1/pub/82-402-x/2015002/corr/"
FILES = ["NL_HR2015_11.csv", "SK_HR2015_11.csv"]
COLUMNS = {"hr": "HRUID2015", "csd": "CSDUID2011", "name": "HRNAME_ENGLISH", "pop": "DBPOP2011"}


class HealthRegions2015(Source):
    info = SourceInfo(
        id="health_regions_2015",
        title="Health Regions: Boundaries and Correspondence with Census Geography, 2015 "
        "(82-402-X): correspondence files",
        publisher="Statistics Canada",
        homepage="https://www150.statcan.gc.ca/n1/en/catalogue/82-402-X2015002",
        license="Statistics Canada Open Licence",
        license_url="https://www.statcan.gc.ca/en/terms-conditions/open-licence",
        attribution="Adapted from Statistics Canada, Health Regions: Boundaries and "
        "Correspondence with Census Geography, 82-402-X, 2015. This does not constitute an "
        "endorsement by Statistics Canada of this product.",
        description="Which 2011 census divisions make up each 2015 health region of "
        "Newfoundland and Labrador and Saskatchewan, with the 2011 Census population they "
        "share, summed from the dissemination block files.",
        used_for=["Health care provider lens by census division"],
    )

    def fetch(self, force=False):
        for f in FILES:
            self.download(BASE + f, f, force=force)

    def process(self):
        rows = []
        for f in FILES:
            text = (self.raw_dir / f).read_text(encoding="cp1252")
            rows += list(csv.DictReader(io.StringIO(text)))
        out = correspondence(rows, COLUMNS)
        return {"vintage": "Health regions 2015, 2011 Census blocks", "_files": FILES, **out}

"""Health Region 2023 correspondence file (Statistics Canada, Health Regions: Boundaries and
Correspondence with Census Geography, 82-402-X): every 2021 dissemination block with its census
subdivision, its 2023 health region and its 2021 Census population.

The file has one row per dissemination block (about 500,000). The interim sums the block
populations for each pair (health region, census subdivision) and each pair (health region,
census division; the CD is the first four digits of the CSDUID). That carries the published
correspondence at the census geography the map uses; no health figure is converted here (see
`cchs_health`). A blank block population is counted as unknown, not as 0: a pair whose blocks
are all blank has a null population.

Interim:
    {"regions": {hruid: {"name": str, "pruid": str}},
     "csds": [[hruid, csduid, population|null]], "divisions": [[hruid, cduid, population|null]]}
"""

import csv
import io

from ..core.source import Source, SourceInfo

URL = ("https://www150.statcan.gc.ca/n1/pub/82-402-x/2024001/corr/"
       "COMPREHENSIVE_HR2023_21.csv")
FILE = "COMPREHENSIVE_HR2023_21.csv"


def add(pairs: dict, key: tuple, pop: int | None) -> None:
    had = pairs.get(key, None)
    pairs[key] = pop if had is None else had if pop is None else had + pop


COLUMNS = {"hr": "HRUID2023", "csd": "CSDUID2021", "name": "ENGNAME", "pop": "DBPOP2021"}


def correspondence(rows, cols: dict = COLUMNS) -> dict:
    """{regions, csds, divisions} from the correspondence CSV rows (dicts); `cols` names the
    region code, census subdivision, English name and block population columns of the edition."""
    regions: dict = {}
    csds: dict = {}
    divisions: dict = {}
    for r in rows:
        hr, csd = r[cols["hr"]], r[cols["csd"]]
        assert len(hr) == 4 and len(csd) == 7, (hr, csd)
        regions.setdefault(hr, {"name": r[cols["name"]], "pruid": hr[:2]})
        pop = int(r[cols["pop"]]) if r[cols["pop"]].strip() else None
        add(csds, (hr, csd), pop)
        add(divisions, (hr, csd[:4]), pop)
    if not regions:
        raise ValueError("no rows in the health region correspondence file")
    return {"regions": dict(sorted(regions.items())),
            "csds": [[h, c, p] for (h, c), p in sorted(csds.items())],
            "divisions": [[h, d, p] for (h, d), p in sorted(divisions.items())]}


class HealthRegions2023(Source):
    info = SourceInfo(
        id="health_regions_2023",
        title="Health Regions: Boundaries and Correspondence with Census Geography, 2023 "
        "(82-402-X): correspondence file",
        publisher="Statistics Canada",
        homepage="https://www150.statcan.gc.ca/n1/en/catalogue/82-402-X",
        license="Statistics Canada Open Licence",
        license_url="https://www.statcan.gc.ca/en/terms-conditions/open-licence",
        attribution="Adapted from Statistics Canada, Health Regions: Boundaries and "
        "Correspondence with Census Geography, 82-402-X, 2023. This does not constitute an "
        "endorsement by Statistics Canada of this product.",
        description="Which 2021 census subdivisions and census divisions make up each 2023 "
        "health region, with the 2021 Census population they share, summed from the "
        "dissemination block file.",
        used_for=["Health lenses by census division"],
    )

    def fetch(self, force=False):
        self.download(URL, FILE, force=force)

    def process(self):
        text = (self.raw_dir / FILE).read_text(encoding="cp1252")
        out = correspondence(csv.DictReader(io.StringIO(text)))
        return {"vintage": "Health regions 2023, 2021 Census blocks", "_files": [FILE], **out}

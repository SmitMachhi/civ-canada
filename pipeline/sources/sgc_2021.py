"""SGC 2021 structure (region > province or territory > CD > CSD), for the territory flag.

The CSV has no parent column: rows are in hierarchy order, so a province or territory (level 2)
belongs to the last geographical region (level 1) above it. Region 6 is "Territories".
"""

import csv
import io

from ..core.source import Source, SourceInfo

URL = "https://www.statcan.gc.ca/en/statistical-programs/document/sgc-cgt-2021-structure-eng.csv"
FILE = "sgc-cgt-2021-structure-eng.csv"
TERRITORIES = "6"
HEADER = ["Level", "Hierarchical structure", "Code", "Class title"]


def provinces(text: str) -> list[dict]:
    """[{pruid, name, territory}] of the level-2 rows, in file order."""
    rows = csv.reader(io.StringIO(text))
    if next(rows) != HEADER:
        raise ValueError("unexpected SGC structure header")
    out, region = [], None
    for level, _, code, title in rows:
        if level == "1":
            region = code
        elif level == "2":
            out.append({"pruid": code, "name": title, "territory": region == TERRITORIES})
    return out


class Sgc2021(Source):
    info = SourceInfo(
        id="sgc_2021",
        title="Standard Geographical Classification (SGC) 2021, structure file",
        publisher="Statistics Canada",
        homepage="https://www.statcan.gc.ca/en/subjects/standard/sgc/2021/index",
        license="Statistics Canada Open Licence",
        license_url="https://www.statcan.gc.ca/en/terms-conditions/open-licence",
        attribution="Adapted from Statistics Canada, Standard Geographical Classification (SGC) "
        "2021, 2021. This does not constitute an endorsement by Statistics Canada of this product.",
        description="The hierarchy of the 2021 standard geography. A province or territory "
        "listed under the region \"Territories\" is a territory.",
        used_for=["Province or territory"],
    )

    def fetch(self, force=False):
        self.download(URL, FILE, force=force, expect_binary=True)

    def process(self):
        text = (self.raw_dir / FILE).read_bytes().decode("cp1252")  # not UTF-8: 0xE9 is é
        return {"vintage": "SGC 2021", "_files": [FILE], "provinces": provinces(text)}

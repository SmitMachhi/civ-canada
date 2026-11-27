"""SGC 2021, Statistical Area Classification variant: the CMAs and CAs and their member CSDs.

Two IMDB structure pages (HTML), one for the census metropolitan areas (CPV=A) and one for the
census agglomerations (CPV=B). Areas are `indent-2` list items, member CSDs `indent-3`.
"""

import html
import re

from ..core.source import Source, SourceInfo

PAGE = ("https://www23.statcan.gc.ca/imdb/p3VD.pl?Function=getVDStruct&TVD=1348193&CVD=1348194"
        "&CPV={}&CST=01012021&CLV=1&MLV=3")
KINDS = {"A": True, "B": False}  # page -> metro (CMA) or not (CA)
ITEM = re.compile(r'list-group-item indent-(2|3)">(?:<a[^>]*>)?([^<]*)')


def parse(page: str, metro: bool) -> list[dict]:
    """[{cmauid, title, metro, csds: [{csduid, name}]}] in page order."""
    areas = []
    for m in ITEM.finditer(page):
        code, sep, name = html.unescape(m.group(2)).strip().partition(" - ")
        assert sep and code.isdigit(), f"unexpected SAC item {m.group(2)!r}"
        if m.group(1) == "2":
            assert len(code) == 3, f"CMA/CA code {code!r}"
            areas.append({"cmauid": code, "title": name, "metro": metro, "csds": []})
        else:
            assert len(code) == 7 and areas, f"CSD code {code!r}"
            areas[-1]["csds"].append({"csduid": code, "name": name})
    if not areas or any(not a["csds"] for a in areas):
        raise ValueError("SAC page without areas, or an area without member CSDs")
    return areas


class Sac2021(Source):
    info = SourceInfo(
        id="sac_2021",
        title="Standard Geographical Classification 2021, Statistical Area Classification variant",
        publisher="Statistics Canada",
        homepage="https://www23.statcan.gc.ca/imdb/p3VD.pl?Function=getVD&TVD=1348193",
        license="Statistics Canada Open Licence",
        license_url="https://www.statcan.gc.ca/en/terms-conditions/open-licence",
        attribution="Adapted from Statistics Canada, Standard Geographical Classification (SGC) "
        "2021, Statistical Area Classification variant, 2021. This does not constitute an "
        "endorsement by Statistics Canada of this product.",
        description="The 41 census metropolitan areas (CMAs) and 111 census agglomerations (CAs) "
        "and the census subdivisions each is made of. Every CMA and CA is a city on the map.",
        used_for=["Which areas are cities", "CMA vs CA", "City names", "Member CSDs"],
    )

    def fetch(self, force=False):
        for kind in KINDS:
            # the data is an HTML page; parse() fails on anything else
            path = self.download(PAGE.format(kind), f"sac_{kind}.html", force=force,
                                 allow_html=True)
            try:
                parse(path.read_text(encoding="utf-8"), KINDS[kind])
            except (ValueError, AssertionError):
                self.discard(f"sac_{kind}.html")
                raise

    def process(self):
        areas = []
        for kind, metro in KINDS.items():
            areas += parse((self.raw_dir / f"sac_{kind}.html").read_text(encoding="utf-8"), metro)
        return {"vintage": "SGC 2021 (SAC variant)", "_files": [f"sac_{k}.html" for k in KINDS],
                "areas": sorted(areas, key=lambda a: a["cmauid"])}

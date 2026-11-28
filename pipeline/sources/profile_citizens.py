"""Census Profile, 2021 Census, through StatCan's keyless SDMX API: the City View figures the
98-10 tables do not carry, for Canada, the provinces and territories, the 152 CMAs and CAs and
every census subdivision (a fill city is one: Iqaluit).

Three requests (DF_PR, DF_CMACA, DF_CSD) for CHARACTERISTICS: place of work status (worked at
home is not a commuting mode in the commute tables), immigrant status (the only place-of-birth
figure published for CAs and census subdivisions) and generation status.

Interim shape:
    {"year": 2021, "characteristics": {code: label},
     "nation": {code: number | null}, "provinces": {pruid: {...}},
     "cities": {cmauid: {...}}, "parts": {code: {...}},   # parts: DGUID S0505/S0506 + code
     "csds": {csduid: {...}}}
Null rules as profile_divisions (empty, "..", "...", "F" or absent: null).
"""

from ..core.source import Source, SourceInfo
from .profile_divisions import url, values
from .profile_names import fetch_codelist, verify

FLOWS = ("DF_PR", "DF_CMACA", "DF_CSD")
LEVELS = {"2021A0000": "nation", "2021A0002": "provinces", "2021S0503": "cities",
          "2021S0504": "cities", "2021S0505": "parts", "2021S0506": "parts",
          "2021A0005": "csds"}
CHARACTERISTICS = {  # Census Profile characteristic code -> label (CL_CHARACTERISTIC)
    "1513": "Total - Immigrant status and period of immigration for the population in private "
            "households - 25% sample data",
    "1514": "Non-immigrants", "1515": "Immigrants", "1523": "Non-permanent residents",
    "1651": "Total - Generation status for the population in private households - 25% "
            "sample data",
    "1652": "First generation", "1653": "Second generation",
    "1654": "Third generation or more",
    "2593": "Total - Place of work status for the employed labour force aged 15 years and over"
            " - 25% sample data",
    "2594": "Worked at home", "2595": "Worked outside Canada",
    "2596": "No fixed workplace address", "2597": "Usual place of work",
}


def by_level(geos: dict) -> dict:
    """{level: {code: {characteristic: value or None}}}, every code present."""
    out = {lv: {} for lv in set(LEVELS.values())}
    for g, v in sorted(geos.items()):
        level = LEVELS.get(g[:9])
        if level is not None:
            out[level][g[9:]] = {c: v.get(c) for c in CHARACTERISTICS}
    if len(out["cities"]) != 152 or len(out["provinces"]) != 13 or not out["nation"] \
            or not out["csds"]:
        raise ValueError(f"Census Profile: {len(out['cities'])} CMAs and CAs (expected 152), "
                         f"{len(out['provinces'])} provinces (expected 13), "
                         f"{len(out['csds'])} census subdivisions")
    return out


class ProfileCitizens(Source):
    info = SourceInfo(
        id="profile_citizens",
        title="Census Profile, 2021 Census of Population: CMAs and CAs (work at home, "
        "immigrant and generation status)",
        publisher="Statistics Canada",
        homepage="https://www12.statcan.gc.ca/census-recensement/2021/dp-pd/prof/index.cfm",
        license="Statistics Canada Open Licence",
        license_url="https://www.statcan.gc.ca/en/terms-conditions/open-licence",
        attribution="Adapted from Statistics Canada, Census Profile, 2021 Census of Population, "
        "2021. This does not constitute an endorsement by Statistics Canada of this product.",
        description="Employed people by place of work status (worked at home, outside Canada, "
        "no fixed workplace, usual place of work), people by immigrant status (non-immigrants, "
        "immigrants, non-permanent residents) and by generation status, for Canada, each "
        "province and territory, each CMA and CA and each census subdivision, May 2021. 25% "
        "sample.",
        used_for=["City View citizens (work from home, nativity)"],
    )

    def fetch(self, force=False):
        geos = {}
        for flow in FLOWS:
            path = self.download(url(flow, CHARACTERISTICS), f"{flow}.csv", force=force)
            try:
                geos.update(values(path.read_text(encoding="utf-8")))
            except (ValueError, KeyError):
                self.discard(f"{flow}.csv")
                raise
        by_level(geos)
        fetch_codelist(self, force)

    def process(self):
        geos = {}
        for flow in FLOWS:
            geos.update(values((self.raw_dir / f"{flow}.csv").read_text(encoding="utf-8")))
        out = by_level(geos)
        files = [f"{f}.csv" for f in FLOWS] + verify(self, CHARACTERISTICS)
        return {"vintage": "2021 Census", "year": 2021, "_files": files,
                "characteristics": CHARACTERISTICS, "nation": out["nation"]["11124"],
                "provinces": out["provinces"], "cities": out["cities"], "parts": out["parts"],
                "csds": out["csds"]}

"""Census Profile, 2021 Census of Population, through StatCan's keyless SDMX API.

One request per geography level: DF_PR (Canada, the provinces and territories), DF_CMACA (the
CMAs and CAs and their provincial parts), DF_CSD (every census subdivision) and DF_POPCNTR (every
population centre), each for the characteristics in CHARACTERISTICS. Values are kept per DGUID
and characteristic; an empty value or a "not available", "not applicable" or "too unreliable" flag
is null.

The comprehensive Census Profile download on www12.statcan.gc.ca (GetFile.cfm, every GEONO) answers
403 behind a Cloudflare JavaScript challenge, for any User-Agent: it is bot detection and is not
bypassed. The keyless SDMX API above replaces it; 98-10 tables remain the source for 4-digit
NAICS and cross-tabulations.
"""

import csv
import io

from ..core.source import Source, SourceInfo
from .profile_names import fetch_codelist, verify

API = "https://api.statcan.gc.ca/census-recensement/profile/sdmx/rest/data/STC_CP,{}/A5..1.{}.1"
FLOWS = ("DF_PR", "DF_CMACA", "DF_CSD", "DF_POPCNTR")
INDUSTRY_NAMES = {  # labour force by industry, NAICS 2017 sectors (children of 2261)
    "2262": "11 Agriculture, forestry, fishing and hunting",
    "2263": "21 Mining, quarrying, and oil and gas extraction", "2264": "22 Utilities",
    "2265": "23 Construction", "2266": "31-33 Manufacturing", "2267": "41 Wholesale trade",
    "2268": "44-45 Retail trade", "2269": "48-49 Transportation and warehousing",
    "2270": "51 Information and cultural industries", "2271": "52 Finance and insurance",
    "2272": "53 Real estate and rental and leasing",
    "2273": "54 Professional, scientific and technical services",
    "2274": "55 Management of companies and enterprises",
    "2275": "56 Administrative and support, waste management and remediation services",
    "2276": "61 Educational services", "2277": "62 Health care and social assistance",
    "2278": "71 Arts, entertainment and recreation",
    "2279": "72 Accommodation and food services",
    "2280": "81 Other services (except public administration)",
    "2281": "91 Public administration",
}
CHARACTERISTICS = {  # code -> its published name (CL_CHARACTERISTIC, checked: profile_names)
    "1": "Population, 2021", "2": "Population, 2016",
    "229": "Median total income of household in 2020 ($)",
    "1474": "Median value of dwellings ($)",
    "1480": "Median monthly shelter costs for rented dwellings ($)",
    "2224": "In the labour force", "2225": "Employed", "2226": "Unemployed",
    "2261": "All industries", **INDUSTRY_NAMES,
}
# Asked of DF_PR only (Canada, the provinces and territories), in a file of its own so the
# cached answers above stay as fetched.
PR_EXTRA = {"331": "Prevalence of low income based on the Low-income measure, after tax "
            "(LIM-AT) (%)"}
PR_EXTRA_FILE = "DF_PR_low_income.csv"
NULL_FLAGS = {"1", "2", "4"}  # .. not available, ... not applicable, F too unreliable


def url(flow: str, codes=CHARACTERISTICS) -> str:
    return API.format(flow, "+".join(codes)) + "?format=csvfile"


def values(text: str) -> dict[str, dict[str, float | None]]:
    """{DGUID: {characteristic: value or None}} from one SDMX CSV answer."""
    out: dict[str, dict] = {}
    for row in csv.DictReader(io.StringIO(text)):
        v = row["OBS_VALUE"]
        num = None if v == "" or row["FLAG"] in NULL_FLAGS else float(v)
        if num is not None and num.is_integer():
            num = int(num)
        out.setdefault(row["REF_AREA"], {})[row["CHARACTERISTIC"]] = num
    if not out:
        raise ValueError("Census Profile answer without rows")
    return out


class CensusProfile(Source):
    info = SourceInfo(
        id="census_profile",
        title="Census Profile, 2021 Census of Population",
        publisher="Statistics Canada",
        homepage="https://www12.statcan.gc.ca/census-recensement/2021/dp-pd/prof/index.cfm",
        license="Statistics Canada Open Licence",
        license_url="https://www.statcan.gc.ca/en/terms-conditions/open-licence",
        attribution="Adapted from Statistics Canada, Census Profile, 2021 Census of Population, "
        "2021. This does not constitute an endorsement by Statistics Canada of this product.",
        description="Population (2021 and 2016, on 2021 boundaries), median household income "
        "(income year 2020), median dwelling value, median monthly shelter cost of renters, "
        "labour force status and the labour force by industry (NAICS 2017 sectors, by place of "
        "residence) for Canada, each province and territory, CMA, CA, census subdivision and "
        "population centre. Population and median household income are 100% data (the "
        "profile files household income under 'Income statistics for private households - "
        "100% data'); labour and housing come from the 25% long-form sample.",
        used_for=["City, province and nation figures", "Yields (labour force by industry)",
                  "Growth"],
    )

    def fetch(self, force=False):
        files = [(url(flow), f"{flow}.csv") for flow in FLOWS]
        for link, name in files + [(url("DF_PR", PR_EXTRA), PR_EXTRA_FILE)]:
            path = self.download(link, name, force=force)
            try:
                values(path.read_text(encoding="utf-8"))
            except (ValueError, KeyError):
                self.discard(name)
                raise
        fetch_codelist(self, force)

    def process(self):
        geos = {}
        files = [f"{f}.csv" for f in FLOWS] + [PR_EXTRA_FILE]
        checked = verify(self, {**CHARACTERISTICS, **PR_EXTRA})
        for name in files:
            for geo, row in values((self.raw_dir / name).read_text(encoding="utf-8")).items():
                geos.setdefault(geo, {}).update(row)
        return {"vintage": "2021 Census", "year": 2021, "_files": files + checked,
                "characteristics": {**CHARACTERISTICS, **PR_EXTRA}, "geos": geos}

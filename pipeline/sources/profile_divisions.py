"""Census Profile, 2021 Census, for the 293 census divisions, through StatCan's keyless SDMX API.

One request (dataflow DF_CD) for the characteristics in CHARACTERISTICS: the figures behind the
division lenses. Rates, medians and averages come as published (STATISTIC 1 holds them too).

Interim shape:
    {"year": 2021, "characteristics": {code: label},
     "divisions": {cduid: {code: number | null}}}   # all 293 cduids, every code
A value is null when it is empty, flagged "..", "..." or "F", or absent from the answer: the
Profile API leaves no row out for a zero count, so an absent row is never read as 0.
"""

import csv
import io

from ..core.source import Source, SourceInfo
from .profile_names import fetch_codelist, verify

API = "https://api.statcan.gc.ca/census-recensement/profile/sdmx/rest/data/STC_CP,{}/A5..1.{}.1"
NULL_FLAGS = {"1", "2", "4"}  # .. not available, ... not applicable, F too unreliable
DIVISIONS = 293
DGUID_CD = "2021A0003"


CHARACTERISTICS = {  # Census Profile characteristic code -> label (CL_CHARACTERISTIC)
    "1": "Population, 2021", "2": "Population, 2016",
    "3": "Population percentage change, 2016 to 2021",
    "6": "Population density per square kilometre", "7": "Land area in square kilometres",
    "39": "Average age of the population", "40": "Median age of the population",
    "229": "Median total income of household in 2020 ($)",
    "238": "Average total income of household in 2020 ($)",
    "321": "Total - LIM low-income status in 2020 for the population in private households - "
        "100% data",
    "326": "In low income based on the Low-income measure, after tax (LIM-AT)",
    "331": "Prevalence of low income based on the Low-income measure, after tax (LIM-AT) (%)",
    "379": "Total - Mother tongue for the total population excluding institutional residents "
        "- 100% data",
    "383": "French", "705": "English and French", "707": "French and non-official language(s)",
    "708": "English, French and non-official language(s)",
    "1388": "Total - Indigenous identity for the population in private households - 25% sample "
        "data",
    "1389": "Indigenous identity",
    "1400": "Total - Private households by tenure - 25% sample data",
    "1401": "Owner", "1402": "Renter",
    "1403": "Dwelling provided by the local government, First Nation or Indian band",
    "1474": "Median value of dwellings ($)",
    "1480": "Median monthly shelter costs for rented dwellings ($)",
    "1513": "Total - Immigrant status and period of immigration for the population in private"
        " households - 25% sample data",
    "1514": "Non-immigrants", "1515": "Immigrants", "1523": "Non-permanent residents",
    "1935": "Total - Religion for the population in private households - 25% sample data",
    "1936": "Buddhist",
    "1937": "Christian", "1938": "Christian, n.o.s.", "1939": "Anabaptist", "1940": "Anglican",
    "1941": "Baptist", "1942": "Catholic", "1943": "Christian Orthodox",
    "1944": "Jehovah's Witness", "1945": "Latter Day Saints", "1946": "Lutheran",
    "1947": "Methodist and Wesleyan (Holiness)", "1948": "Pentecostal and other Charismatic",
    "1949": "Presbyterian", "1950": "Reformed", "1951": "United Church",
    "1952": "Other Christian and Christian-related traditions", "1953": "Hindu", "1954": "Jewish",
    "1955": "Muslim", "1956": "Sikh",
    "1957": "Traditional (North American Indigenous) spirituality",
    "1958": "Other religions and spiritual traditions",
    "1959": "No religion and secular perspectives",
    "2014": "Total - Highest certificate, diploma or degree for the population aged 25 to 64 "
        "years in private households - 25% sample data",
    "2015": "No certificate, diploma or degree",
    "2016": "High (secondary) school diploma or equivalency certificate",
    "2017": "Postsecondary certificate, diploma or degree",
    "2018": "Postsecondary certificate or diploma below bachelor level",
    "2019": "Apprenticeship or trades certificate or diploma",
    "2020": "Non-apprenticeship trades certificate or diploma",
    "2021": "Apprenticeship certificate",
    "2022": "College, CEGEP or other non-university certificate or diploma",
    "2023": "University certificate or diploma below bachelor level",
    "2024": "Bachelor’s degree or higher", "2025": "Bachelor's degree",
    "2026": "University certificate or diploma above bachelor level",
    "2027": "Degree in medicine, dentistry, veterinary medicine or optometry",
    "2028": "Master's degree", "2029": "Earned doctorate",
    "2223": "Total - Population aged 15 years and over by labour force status - 25% sample data",
    "2224": "In the labour force", "2225": "Employed", "2226": "Unemployed",
    "2230": "Unemployment rate",
    "2593": "Total - Place of work status for the employed labour force aged 15 years and over"
        " - 25% sample data",
    "2594": "Worked at home",
    "2603": "Total - Main mode of commuting for the employed labour force aged 15 years and "
        "over with a usual place of work or no fixed workplace address - 25% sample data",
    "2604": "Car, truck or van", "2605": "Car, truck or van - as a driver",
    "2606": "Car, truck or van - as a passenger", "2607": "Public transit", "2608": "Walked",
    "2609": "Bicycle", "2610": "Other method",
    "2611": "Total - Commuting duration for the employed labour force aged 15 years and over "
        "with a usual place of work or no fixed workplace address - 25% sample data",
    "2612": "Less than 15 minutes", "2613": "15 to 29 minutes", "2614": "30 to 44 minutes",
    "2615": "45 to 59 minutes", "2616": "60 minutes and over",
}


def url(flow: str, codes) -> str:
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


def divisions(geos: dict, codes) -> dict[str, dict]:
    """{cduid: {code: value or None}} for the census divisions, every code present."""
    out = {g[len(DGUID_CD):]: {c: v.get(c) for c in codes}
           for g, v in geos.items() if g.startswith(DGUID_CD)}
    if len(out) != DIVISIONS:
        raise ValueError(f"Census Profile: {len(out)} census divisions, expected {DIVISIONS}")
    return dict(sorted(out.items()))


class ProfileDivisions(Source):
    info = SourceInfo(
        id="profile_divisions",
        title="Census Profile, 2021 Census of Population: census divisions",
        publisher="Statistics Canada",
        homepage="https://www12.statcan.gc.ca/census-recensement/2021/dp-pd/prof/index.cfm",
        license="Statistics Canada Open Licence",
        license_url="https://www.statcan.gc.ca/en/terms-conditions/open-licence",
        attribution="Adapted from Statistics Canada, Census Profile, 2021 Census of Population, "
        "2021. This does not constitute an endorsement by Statistics Canada of this product.",
        description="For each of the 293 census divisions: population 2021 and 2016 (2021 "
        "boundaries) and its change, land area, median and average age, median household "
        "income (income year 2020), low income (LIM-AT, a relative measure, not a poverty "
        "line), tenure, median dwelling value, median renter shelter cost, immigrant status, "
        "religion (self-reported affiliation), mother tongue (French alone or with other "
        "languages), Indigenous identity, highest certificate of people aged 25 to 64, "
        "labour force status, work at home, main commuting mode and commuting duration bins. "
        "All but the 100% counts (population, age, mother tongue, income, low income) come "
        "from the 25% "
        "long-form sample.",
        used_for=["Division lenses", "Divisions table"],
    )

    def fetch(self, force=False):
        path = self.download(url("DF_CD", CHARACTERISTICS), "DF_CD.csv", force=force)
        try:
            divisions(values(path.read_text(encoding="utf-8")), CHARACTERISTICS)
        except (ValueError, KeyError):
            self.discard("DF_CD.csv")
            raise
        fetch_codelist(self, force)

    def process(self):
        geos = values((self.raw_dir / "DF_CD.csv").read_text(encoding="utf-8"))
        checked = verify(self, CHARACTERISTICS)
        return {"vintage": "2021 Census", "year": 2021, "_files": ["DF_CD.csv", *checked],
                "characteristics": CHARACTERISTICS,
                "divisions": divisions(geos, CHARACTERISTICS)}

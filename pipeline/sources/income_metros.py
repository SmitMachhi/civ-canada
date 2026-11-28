"""Census Profile 2021 through StatCan's keyless SDMX API (as `census_profile`): total income
of people aged 15 and over in private households in 2020, 25% sample data, for every CMA and
CA on 2021 boundaries, their provincial parts, and the census subdivision of Iqaluit
(6204003), which the map treats as a city although it is not a CA.

Characteristics, checked against the API's CL_CHARACTERISTIC codelist:
    127  Number of total income recipients aged 15 years and over in private households in
         2020 - 25% sample data
    128  Average total income in 2020 among recipients ($)          (child of 127)
Both are stored as published, unmultiplied, with the published 95% confidence bounds.
Flags (CL_FLAG): "3" (E, use with caution), "5" (r, revised) and "7" (rE) keep the value;
"1" (..), "2" (...), "4" (F), "6" (x, suppressed) and "O" (missing) are null. The flag is kept.

Interim:
    {"year": 2020, "characteristics": {code: name},
     "cities": {cmauid: area}, "parts": {pruid + cmauid: area}, "csds": {"6204003": area}}
where area = {"recipients": figure, "average_income": figure}
and figure = {"value": int|null, "flag": str, "ci_low": int|null, "ci_high": int|null}.
"""

import csv
import io

from ..core.source import Source, SourceInfo
from .profile_names import fetch_codelist, verify

API = "https://api.statcan.gc.ca/census-recensement/profile/sdmx/rest/data/STC_CP,{}/A5.{}.1.{}.1"
CHARACTERISTICS = {
    "127": "Number of total income recipients aged 15 years and over in private households "
    "in 2020 - 25% sample data",
    "128": "Average total income in 2020 among recipients ($)",
}
FIELDS = {"127": "recipients", "128": "average_income"}
IQALUIT = "2021A00056204003"
FILES = {"DF_CMACA": ("", "DF_CMACA.csv"), "DF_CSD": (IQALUIT, "DF_CSD_iqaluit.csv")}
NULL_FLAGS = {"1", "2", "4", "6", "O"}
LEVELS = {"6": "cities", "7": "cities", "8": "parts", "9": "parts", "4": "csds"}


def url(flow: str, area: str) -> str:
    return API.format(flow, area, "+".join(CHARACTERISTICS)) + "?format=csvfile"


def number(text: str) -> int | None:
    return None if text == "" else int(float(text))


def areas(text: str) -> dict:
    """{level: {code: area}} from one SDMX CSV answer (code = ALT_GEO_CODE)."""
    out: dict = {}
    for r in csv.DictReader(io.StringIO(text)):
        level = LEVELS[r["GEO_LEVEL"]]
        area = out.setdefault(level, {}).setdefault(r["ALT_GEO_CODE"], {})
        null = r["OBS_VALUE"] == "" or r["FLAG"] in NULL_FLAGS
        area[FIELDS[r["CHARACTERISTIC"]]] = {
            "value": None if null else number(r["OBS_VALUE"]), "flag": r["FLAG"],
            "ci_low": number(r["CI_LOW"]), "ci_high": number(r["CI_HIGH"])}
    if not out:
        raise ValueError("Census Profile answer without rows")
    return out


def income(cmaca: str, csd: str) -> dict:
    """The interim dict from the DF_CMACA and Iqaluit DF_CSD answers; checks completeness."""
    out = {"year": 2020, "characteristics": CHARACTERISTICS, "cities": {}, "parts": {},
           "csds": {}}
    for text in (cmaca, csd):
        for level, found in areas(text).items():
            out[level].update(found)
    complete = [a for a in out["cities"].values() if set(a) == set(FIELDS.values())]
    if len(complete) != 152 or set(out["csds"].get("6204003", {})) != set(FIELDS.values()):
        raise ValueError(f"{len(complete)} CMAs and CAs with both figures (expected 152), "
                         f"Iqaluit: {sorted(out['csds'].get('6204003', {}))}")
    return out


class IncomeMetros(Source):
    info = SourceInfo(
        id="income_metros",
        title="Census Profile, 2021 Census of Population: total income of recipients",
        publisher="Statistics Canada",
        homepage="https://www12.statcan.gc.ca/census-recensement/2021/dp-pd/prof/index.cfm",
        license="Statistics Canada Open Licence",
        license_url="https://www.statcan.gc.ca/en/terms-conditions/open-licence",
        attribution="Adapted from Statistics Canada, Census Profile, 2021 Census of Population, "
        "2021. This does not constitute an endorsement by Statistics Canada of this product.",
        description="Number of people aged 15 and over with total income in 2020 and their "
        "average total income, for each CMA and CA (and Iqaluit), from the 25% long-form "
        "sample, with 95% confidence bounds.",
        used_for=["City average income"],
    )

    def fetch(self, force=False):
        for flow, (area, name) in FILES.items():
            path = self.download(url(flow, area), name, force=force)
            try:
                areas(path.read_text(encoding="utf-8"))
            except (ValueError, KeyError):
                self.discard(name)
                raise
        fetch_codelist(self, force)

    def process(self):
        texts = [(self.raw_dir / name).read_text(encoding="utf-8") for _, name in FILES.values()]
        files = [name for _, name in FILES.values()] + verify(self, CHARACTERISTICS)
        return {"vintage": "2021 Census", "_files": files,
                **income(*texts)}

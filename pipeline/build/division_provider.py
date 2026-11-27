"""Share of people aged 12+ with a regular health care provider (CCHS 2021/2022, Table 13-10-0113)
by census division: the table's health regions (2015 and 2018 codes) put on the 2023 health
region correspondence, then converted like the wellbeing shares (division_health.by_division).

Helper module (no build()): division_lenses.py takes figures(); estimates.py takes verify() for the
method text. A table region is used only when its code is a 2023 region, its name agrees with the
2023 name (generic words dropped, one name's words inside the other's), and its survey population
(people with a provider ÷ the share) over the 2023 region's 2021 Census population is within
TOLERANCE of the same ratio for Canada. Limits: the tests cannot see a small transfer of area
between neighbouring regions; a region that fails stays out, so its divisions are null.
"""

from __future__ import annotations

import re
import unicodedata

from .division_health import by_division

TOLERANCE = 0.25
GENERIC = {"the", "health", "regional", "region", "authority", "unit", "service", "delivery",
           "area", "district"}


def words(name: str) -> set[str]:
    spaced = re.sub(r"[^\w]", " ", name)  # dashes of any kind split words
    plain = unicodedata.normalize("NFKD", spaced).encode("ascii", "ignore").decode().lower()
    return set(re.findall(r"[a-z0-9]+", plain)) - GENERIC


def same_name(a: str, b: str) -> bool:
    wa, wb = words(a), words(b)
    return bool(wa and wb) and (wa <= wb or wb <= wa)


def verify(hp: dict, corr: dict) -> tuple[dict, dict]:
    """({2023 hruid: share 0..1}, {"used", "no_code", "no_value", "failed": [table names]})."""
    pop: dict[str, int] = {}
    for hruid, _, p in corr["divisions"]:
        pop[hruid] = pop.get(hruid, 0) + (p or 0)
    nation = hp["nation"]["persons"] / (hp["nation"]["pct"] / 100) / sum(pop.values())
    values, report = {}, {"used": [], "no_code": [], "no_value": [], "failed": []}
    for r in hp["regions"].values():
        h, name = r["hruid"], r["name"]
        if h not in corr["regions"]:
            report["no_code"].append(name)
        elif r["pct"] is None or r.get("persons") is None:
            report["no_value"].append(name)
        elif not same_name(name, corr["regions"][h]["name"]) or abs(
                r["persons"] / (r["pct"] / 100) / pop[h] / nation - 1) > TOLERANCE:
            report["failed"].append(name)
        else:
            values[h] = r["pct"] / 100
            report["used"].append(name)
    return values, report


def figures(hp: dict, corr: dict, cduids: list[str]) -> dict:
    """cduid -> share with a regular provider, or None."""
    return by_division(verify(hp, corr)[0], corr, cduids)


def gaps(hp: dict, names: list[str], abbr: dict) -> str:
    """'all 4 of N.L., all 11 of Sask., Huron County Health Unit (Ont.)' for the named regions."""
    by_pr: dict[str, list] = {}
    for r in hp["regions"].values():
        by_pr.setdefault(r["pruid"], []).append(r["name"])
    out = []
    for pr, all_names in sorted(by_pr.items()):
        mine = [n for n in all_names if n in names]
        if mine and len(mine) == len(all_names):
            out.append(f"all {len(mine)} of {abbr[pr]}")
        else:
            out += [f"{n} ({abbr[pr]})" for n in mine]
    return ", ".join(out)


def method(hp: dict, corr: dict, abbr: dict) -> dict:
    """The provider_regions method record (estimates.json), stating what was verified."""
    _, rep = verify(hp, corr)
    n = len(hp["regions"])
    return {
        "label": "Converted from 2015/2018 health regions",
        "method": f"The Canadian Community Health Survey {hp['period']} publishes this share "
        f"for {n} health regions on 2015 and 2018 boundaries; the map's region outlines are "
        "2023's. A region is used where its code is still a 2023 region, the names agree and "
        "its survey population aged 12+ (people with a provider ÷ the share) against the 2021 "
        f"Census population is within {TOLERANCE:.0%} of Canada's ratio: {len(rep['used'])} "
        f"of {n} pass. Codes not in the 2023 regions ({gaps(hp, rep['no_code'], abbr)}) and "
        f"regions failing a test ({gaps(hp, rep['failed'] + rep['no_value'], abbr) or 'none'}) "
        "are left out, so their divisions have no value. Not "
        "verified: exact outlines (a small transfer between neighbouring regions passes both "
        "tests). A division takes its regions' shares weighted by its 2021 population in "
        "each; with under half its people covered it has none.",
        "inputs": ["health_provider", "health_regions_2023"],
        "vintage": f"Canadian Community Health Survey {hp['period']}; 2023 health regions with "
        "2021 Census populations"}

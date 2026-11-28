"""Share of people aged 12+ with a regular health care provider (CCHS 2021/2022, Table 13-10-0113)
by census division: the table's health regions (2015 and 2018 codes), each placed on the health
region correspondence of its own edition where the 2023 one cannot place it, then converted like
the wellbeing shares (division_health.by_division).

Helper module (no build()): division_lenses.py takes figures(); estimates.py takes method().
Editions, one per province so a division never mixes two: a province the 2015 correspondence
(`health_regions_2015`) covers is placed on it, and every table region there must carry a 2015
code (DGUID 2015A0007); every other province is placed on the 2023 correspondence. A table region
is used only when its code is a region of its province's edition, its name agrees with that
edition's name (generic words dropped, one name's words inside the other's), and its survey
population (people with a provider ÷ the share) over the region's census population is within
TOLERANCE of the same ratio for the reference area: Canada on 2023 regions (2021 Census), its
province on 2015 regions (2011 Census, so a decade's growth cancels out). Limits: the tests
cannot see a small transfer of area between neighbouring regions; a region that fails stays
out, so its divisions are null.
"""

from __future__ import annotations

import re
import unicodedata

from .division_health import by_division

TOLERANCE = 0.25
OLD_DGUID = "2015A0007"
GENERIC = {"the", "health", "regional", "region", "authority", "unit", "service", "delivery",
           "area", "district"}


def words(name: str) -> set[str]:
    spaced = re.sub(r"[^\w]", " ", name)  # dashes of any kind split words
    plain = unicodedata.normalize("NFKD", spaced).encode("ascii", "ignore").decode().lower()
    return set(re.findall(r"[a-z0-9]+", plain)) - GENERIC


def same_name(a: str, b: str) -> bool:
    wa, wb = words(a), words(b)
    return bool(wa and wb) and (wa <= wb or wb <= wa)


def old_provinces(hp: dict, old: dict) -> set[str]:
    """The provinces placed on the 2015 correspondence (all it covers); each must publish only
    2015 region codes, so no division mixes two editions."""
    prs = {r["pruid"] for r in old["regions"].values()}
    for dguid, r in hp["regions"].items():
        assert r["pruid"] not in prs or dguid.startswith(OLD_DGUID), dguid
    return prs


def merged(corr: dict, old: dict) -> dict:
    """The 2023 correspondence with the 2015-edition provinces' regions and pairs swapped in."""
    prs = {r["pruid"] for r in old["regions"].values()}
    return {"regions": {**{h: r for h, r in corr["regions"].items() if h[:2] not in prs},
                        **old["regions"]},
            "divisions": [d for d in corr["divisions"] if d[0][:2] not in prs]
            + old["divisions"]}


def populations(corr: dict) -> dict:
    pop: dict[str, int] = {}
    for hruid, _, p in corr["divisions"]:
        pop[hruid] = pop.get(hruid, 0) + (p or 0)
    return pop


def survey(cell: dict) -> float:
    return cell["persons"] / (cell["pct"] / 100)


def references(hp: dict, corr: dict, old: dict) -> dict:
    """pruid -> (regions, census populations, reference ratio) of the province's edition."""
    pop23, pop15 = populations(corr), populations(old)
    nation = (corr["regions"], pop23, survey(hp["nation"]) / sum(pop23.values()))
    out = {r["pruid"]: nation for r in hp["regions"].values()}
    for pr in old_provinces(hp, old):
        total = sum(p for h, p in pop15.items() if h[:2] == pr)
        out[pr] = (old["regions"], pop15, survey(hp["provinces"][pr]) / total)
    return out


def verify(hp: dict, corr: dict, old: dict) -> tuple[dict, dict]:
    """({hruid: share 0..1}, {"used", "no_code", "no_value", "failed": [table names]})."""
    ref = references(hp, corr, old)
    values, report = {}, {"used": [], "no_code": [], "no_value": [], "failed": []}
    for r in hp["regions"].values():
        h, name = r["hruid"], r["name"]
        regions, pop, ratio = ref[r["pruid"]]
        if h not in regions:
            report["no_code"].append(name)
        elif r["pct"] is None or r.get("persons") is None:
            report["no_value"].append(name)
        elif not same_name(name, regions[h]["name"]) or abs(
                survey(r) / pop[h] / ratio - 1) > TOLERANCE:
            report["failed"].append(name)
        else:
            values[h] = r["pct"] / 100
            report["used"].append(name)
    return values, report


def figures(hp: dict, corr: dict, old: dict, cduids: list[str]) -> dict:
    """cduid -> share with a regular provider, or None."""
    return by_division(verify(hp, corr, old)[0], merged(corr, old), cduids)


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


def method(hp: dict, corr: dict, old: dict, abbr: dict) -> dict:
    """The provider_regions method record (estimates.json), stating what was verified."""
    _, rep = verify(hp, corr, old)
    n = len(hp["regions"])
    olds = " and ".join(abbr[p] for p in sorted(old_provinces(hp, old)))
    return {
        "label": "Converted from 2015/2018 health regions",
        "method": f"The Canadian Community Health Survey {hp['period']} publishes this share "
        f"for {n} health regions on 2015 boundaries (one Ontario unit on 2018's). In {olds}, "
        "none of whose codes is a 2023 region, they are placed on the 2015 health region "
        "boundaries (2011 Census blocks); a region is used where the names agree and its survey "
        "population aged 12+ (people with a provider ÷ the share) against the 2011 Census "
        f"population is within {TOLERANCE:.0%} of its province's ratio. Elsewhere they are "
        "placed on the 2023 regions: a region is used where its code is still a 2023 region, "
        "the names agree and that ratio against the 2021 Census is within "
        f"{TOLERANCE:.0%} of Canada's. {len(rep['used'])} of {n} pass. Codes in neither "
        f"({gaps(hp, rep['no_code'], abbr)}) and regions failing a test "
        f"({gaps(hp, rep['failed'] + rep['no_value'], abbr) or 'none'}) are left out, so "
        "their divisions have no value. Not verified: exact outlines (a small transfer "
        f"between neighbouring regions passes both tests), and that the 2011 census divisions "
        f"of {olds} have their 2021 outlines (their codes match). A division takes its regions' "
        f"shares weighted by its population in each (2011 in {olds}, 2021 elsewhere); with "
        "under half its people covered it has none.",
        "inputs": ["health_provider", "health_regions_2023", "health_regions_2015"],
        "vintage": f"Canadian Community Health Survey {hp['period']}; 2023 health regions with "
        f"2021 Census populations; 2015 health regions of {olds} with 2011 Census populations"}

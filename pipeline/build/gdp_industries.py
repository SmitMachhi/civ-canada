"""GDP by industry for Canada and the provinces and territories (Table 36-10-0487-01), as the
table publishes its first level of industries.

Helper module (no build()): used by cities.py (nation.json) and provinces.py. Each row keeps the
publisher's code and name. `sector` names the 2021 Census industry sector (nation.json
`industries`) whose jobs the row counts exactly: a business-sector row that is one whole NAICS
2017 sector. Rows that split a sector (crop and animal production, the five construction rows),
merge sectors (finance, insurance, real estate and holding companies) or are not an industry of
the census (owner-occupied dwellings, non-profit institutions, government services) have none.
"""

from __future__ import annotations

# 36-10-0487 business-sector codes that are one whole NAICS 2017 sector -> nation.json industry
SECTOR = {
    "BS210": "mining", "BS220": "utilities", "BS3A0": "manufacturing", "BS410": "wholesale",
    "BS4A0": "retail", "BS4B0": "transportation", "BS510": "information",
    "BS540": "professional", "BS560": "admin", "BS710": "arts", "BS720": "accommodation",
    "BS810": "other",
}

# Why a row has no sector (the Economy advisor shows it on the row): -> its codes
NO_SECTOR = {
    "The city ranking uses the 2021 Census Profile's labour force by whole NAICS sector; this "
    "row is only part of one sector, so the ranking cannot follow it.":
        ["BS11A", "BS113", "BS114", "BS115", "BS23A", "BS23B", "BS23C", "BS23D", "BS23E",
         "BS610", "BS620", "GS610", "GS620", "GS911", "GS912", "GS913", "GS914"],
    "This row joins several NAICS sectors (finance and insurance, real estate, holding "
    "companies), which the 2021 Census Profile counts apart, so the city ranking, which takes "
    "one sector, cannot follow it.": ["BS5B0"],
    "Owner-occupied dwellings are the rent homeowners would pay themselves: an output with no "
    "workers, so no labour force figure goes with it.": ["BS53C"],
    "Non-profit institutions work in many NAICS sectors; the 2021 Census Profile counts their "
    "staff in each sector with everyone else, so the city ranking cannot follow them.":
        ["NP000"],
}
NO_SECTOR_BY_CODE = {c: why for why, codes in NO_SECTOR.items() for c in codes}


def industries(payload: dict) -> list[dict]:
    """nation.json `gdp_industries`: [{code, name, sector, no_sector}] in the table's order;
    no_sector is the reason a row has no sector (null when it has one)."""
    return [{**i, "sector": SECTOR.get(i["code"]),
             "no_sector": None if i["code"] in SECTOR else NO_SECTOR_BY_CODE[i["code"]]}
            for i in payload["industries"]]


def fields(payload: dict, geo: dict) -> dict:
    """The GDP-by-industry fields of one geography (payload["nation"] or a province), with
    gdp_industry_share: each code's value as a share of the table's own total (5 decimals)."""
    by, total = geo["by_code"], geo["total"]
    share = {code: (round(value / total, 5) if value is not None else None)
             for code, value in by.items()}
    return {"gdp_by_industry": by, "gdp_industry_total": total,
            "gdp_industry_share": share, "gdp_industry_year": payload["year"]}

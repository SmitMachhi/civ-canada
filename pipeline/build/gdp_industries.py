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


def industries(payload: dict) -> list[dict]:
    """nation.json `gdp_industries`: [{code, name, sector}] in the table's order."""
    return [{**i, "sector": SECTOR.get(i["code"])} for i in payload["industries"]]


def fields(payload: dict, geo: dict) -> dict:
    """The GDP-by-industry fields of one geography (payload["nation"] or a province)."""
    return {"gdp_by_industry": geo["by_code"], "gdp_industry_total": geo["total"],
            "gdp_industry_year": payload["year"]}

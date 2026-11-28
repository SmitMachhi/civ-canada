"""The game-concept → real-data mapping, in one place.

Each yield is defined once here and exported to the browser, so the UI and the Almanac always
describe exactly what was computed. Gold is GDP (StatCan Table 36-10-0468); the other yields count
the labour force by industry where they live (2021 Census Profile, NAICS 2017 sectors).

Helper module (no build()): used by cities.py and provinces.py.
"""

from __future__ import annotations

# key -> (Census Profile characteristic code, NAICS 2017 sector label)
INDUSTRIES = {
    "agriculture": ("2262", "Agriculture, forestry, fishing & hunting"),
    "mining": ("2263", "Mining, quarrying, oil & gas"),
    "utilities": ("2264", "Utilities"),
    "construction": ("2265", "Construction"),
    "manufacturing": ("2266", "Manufacturing"),
    "wholesale": ("2267", "Wholesale trade"),
    "retail": ("2268", "Retail trade"),
    "transportation": ("2269", "Transportation & warehousing"),
    "information": ("2270", "Information & cultural industries"),
    "finance": ("2271", "Finance & insurance"),
    "real_estate": ("2272", "Real estate, rental & leasing"),
    "professional": ("2273", "Professional, scientific & technical"),
    "management": ("2274", "Management of companies"),
    "admin": ("2275", "Administrative & waste services"),
    "education": ("2276", "Educational services"),
    "health": ("2277", "Health care & social assistance"),
    "arts": ("2278", "Arts, entertainment & recreation"),
    "accommodation": ("2279", "Accommodation & food services"),
    "other": ("2280", "Other services"),
    "public_admin": ("2281", "Public administration"),
}
POPULATION, POPULATION_2016 = "1", "2"
INCOME, HOME_VALUE, RENT = "229", "1474", "1480"
LABOUR_FORCE, EMPLOYED, UNEMPLOYED = "2224", "2225", "2226"
WHERE = ("people aged 15+ in the labour force by industry (employed, or unemployed with a "
         "last job in it), counted where they live (2021 Census Profile, NAICS 2017 sectors)")


def _yield(key, icon, emoji, label, color, unit, industries, description):
    return {"key": key, "icon": icon, "emoji": emoji, "label": label, "color": color, "unit": unit,
            "industries": industries, "description": description}


YIELDS = [
    _yield("food", "y-food", "🌾", "Food", "#7fbf3f", "labour_force", ["agriculture"],
           f"Labour force in agriculture, forestry, fishing & hunting: {WHERE}."),
    _yield("production", "y-production", "⚙️", "Production", "#d9823b", "labour_force",
           ["manufacturing", "construction", "mining"],
           f"Labour force in manufacturing, construction and mining (incl. oil & gas): {WHERE}."),
    _yield("gold", "y-gold", "💰", "Gold", "#f2c94c", "cad", [],
           "Gross domestic product at basic prices in current Canadian dollars, counted where the "
           "work is done (Statistics Canada Table 36-10-0468). Published for Canada, the provinces "
           "and territories and the 41 CMAs; every other city's GDP is an estimate (its mark "
           "gives the method)."),
    _yield("science", "y-science", "🔬", "Science", "#4fa3e0", "labour_force",
           ["professional", "information"],
           f"Labour force in professional, scientific & technical services and the information and "
           f"cultural industries: {WHERE}."),
    _yield("culture", "y-culture", "🎭", "Culture", "#b07ce0", "labour_force", ["arts"],
           f"Labour force in arts, entertainment & recreation: {WHERE}."),
]


PER_CAPITA = (
    "GDP per person: GDP ({year}, Table 36-10-0468) ÷ the July 1, {year} population estimate "
    "(Table 17-10-0148, which replaces 17-10-0135), as note 2 of Table 36-10-0468 advises: both "
    "for the same year. Null where Table 17-10-0148 has no {year} estimate for the area, never "
    "a mix of years. A city whose GDP is an estimate carries its mark here too.")


def rent_burden_text(names: dict, year: int) -> str:
    """The rent-burden description, naming the two Census Profile characteristics it divides
    (`names`: census_profile `characteristics`, code -> the publisher's name; `year`: the
    census year, whose income question asks about the year before)."""
    return (f"12 × the median monthly shelter cost of renter households ÷ the median total income "
            f"of all households, owners included: Census Profile {RENT} \"{names[RENT]}\" ÷ "
            f"{INCOME} \"{names[INCOME]}\". The income is for {year - 1} and the shelter costs "
            f"are those reported in the {year} Census, a year apart; and they are medians of "
            "different households, so this is not what renters themselves pay of their own "
            "income.")


def per_capita(gdp: float | None, series: dict | None, year: int) -> int | None:
    """GDP ÷ the population estimate of the GDP's own year (dollars), or None."""
    pop = (series or {}).get(str(year))
    return round(gdp / pop) if gdp is not None and pop else None


def per_capita_reason(name: str, year: int) -> str:
    """Why a city with GDP has no GDP per person: Table 17-10-0148 has no estimate for its
    GDP's own year."""
    return (f"No GDP per person: Table 17-10-0148 has no {year} population estimate "
            f"for {name}.")


def ratio(num, den) -> float | None:
    return round(num / den, 4) if num is not None and den else None


def total_income(income: dict, cid: str) -> dict:
    """Total income of a city's people aged 15+: recipients × their average total income (two
    published Census Profile cells, 127 and 128, of `income_metros`); null when either is null."""
    area = income["cities"].get(cid) or income["csds"][cid]
    n, avg = area["recipients"]["value"], area["average_income"]["value"]
    return {"total_income": None if n is None or avg is None else n * avg,
            "total_income_year": income["year"]}


def economy(rec: dict, gdp: float | None, gdp_year: int) -> dict:
    """Yields + economic profile of one Census Profile geography, plus its GDP (CAD or None)."""
    jobs = {k: rec.get(code) for k, (code, _) in INDUSTRIES.items()}
    yields = {}
    for y in YIELDS:
        vals = [jobs[k] for k in y["industries"]]
        yields[y["key"]] = None if any(v is None for v in vals) else sum(vals)
    yields["gold"] = None if gdp is None else round(gdp)
    income, rent = rec.get(INCOME), rec.get(RENT)
    return {
        "population": rec.get(POPULATION),
        "yields": yields,
        "jobs": jobs,
        "employed": rec.get(EMPLOYED),
        "median_income": income,
        "median_rent": rent,
        "home_value": rec.get(HOME_VALUE),
        "unemployment": ratio(rec.get(UNEMPLOYED), rec.get(LABOUR_FORCE)),
        "rent_burden": ratio(rent * 12, income) if rent is not None else None,
        "gdp": yields["gold"],
        "gdp_year": gdp_year,
        "gdp_by_industry": None,  # no Canadian GDP by industry for CMAs; kept null for one shape
    }

"""Metadata of the division lenses (names, formats, colours, captions) and the upstream lenses that
have no Canadian source.

Helper module (no build()): used by division_lenses.py. `column` names the per-division figure
(division_fields, division_faith, division_health) that the lens shows on its hexes.
"""

from __future__ import annotations


CLOSING = {  # the last sentence of the rule, by what the shown figure is
    "published figure": " Which division a hex shows rests on that estimate, but the figure shown "
    "is published, so it carries no estimate mark.",
    "converted figure": " The figure shown is itself an estimate (survey figures by health region "
    "converted to the division by its population in each), so it carries the estimate mark.",
    "event count": " Which division a hex shows rests on that estimate, but the figure shown is a "
    "count of published events, not an estimate, so it carries no estimate mark.",
}


def hex_rule(what: str) -> str:
    """How a hex reads a division lens (the assignment rule of world.json `division`, see
    ownership.pick_division), closed by what its figure is (a CLOSING key)."""
    return (f" A hex shows the {what} of one census division, the one its tooltip names: of the "
            "divisions in the hex's province, the one where most of the hex's residents live, by "
            "the Population lens's even spread (each division's 2021 Census population spread "
            "evenly over its area); on a tie, or in a hex without residents, the one covering most "
            "of the hex's land (most of its 7 sample points, then the one at its centre). A "
            "division that has most of no hex's residents shows on no hex." + CLOSING[what])


def lens(lid, column, group, name, icon, emoji, unit, fmt, higher, source, ramp, desc, note,
         estimate=None, what=None):
    """A division lens; `estimate` (estimates.json ids) marks a converted, not published, figure;
    `what` (a CLOSING key) names a figure that is neither."""
    what = what or ("converted figure" if estimate else "published figure")
    return {"id": lid, "column": column, "group": group, "name": name, "icon": icon,
            "emoji": emoji, "unit": unit, "format": fmt, "scale": "linear", "higher_is": higher,
            "source": source, "ramp": ramp, "note": note, **({"estimate": estimate} if estimate
                                                             else {}),
            "description": desc + hex_rule(what)}


P = "profile_divisions"
LENSES = [
    lens("income", "income", "prosperity", "Income", "l-income", "💵", "$ per household", "cad",
         "good", P, ["#3a1c0b", "#7a4413", "#b8781f", "#e3b23c", "#f6e27f", "#fffbe0"],
         "Median total income of households in 2020 (Census Profile).", "Income year 2020."),
    lens("home", "home_value", "prosperity", "Home value", "l-home", "🏠", "$", "cad", "neutral",
         P, ["#0b2a2e", "#165a5c", "#2f8f83", "#7cc29a", "#d4ecb0", "#ffffe0"],
         "Median value of dwellings, as estimated by their owners, 2021.",
         "Owner-estimated values."),
    lens("low_income", "low_income", "prosperity", "Low income (LIM-AT)", "l-low-income", "🥣",
         "share of people", "pct", "bad", P,
         ["#03051a", "#4c1d4b", "#a11a5b", "#e83f3f", "#f69c73", "#faebdd"],
         "Share of people in private households below the low-income measure after tax "
         "(LIM-AT), income year 2020.",
         "A relative measure (below half the median adjusted after-tax household income), not a "
         "poverty line."),
    lens("age", "median_age", "people", "Median age", "l-age", "🎂", "years", "years", "neutral",
         P, ["#00224e", "#35456c", "#666970", "#948e77", "#c8b866", "#fee838"],
         "Median age of the population, 2021.", "2021 Census, 100% data."),
    lens("immigrants", "immigrants", "people", "Immigrants", "l-immigrants", "🌍",
         "share of people in private households", "pct", "neutral", P,
         ["#0b0405", "#382a54", "#395d9c", "#3497a9", "#60ceac", "#def5e5"],
         "Immigrants (people who are or have been landed immigrants or permanent residents) "
         "among residents of private households, 2021.",
         "Non-permanent residents are not counted as immigrants."),
    lens("french", "french", "people", "French mother tongue", "l-french", "💬",
         "share of residents", "pct", "neutral", P,
         ["#0b1230", "#1d2f6e", "#2f5fa8", "#5f95d0", "#a8c8ea", "#eef4fb"],
         "People whose mother tongue is French, alone or with English or another language, "
         "2021.", "Mother tongue is the first language learned at home and still understood."),
    lens("indigenous", "indigenous", "people", "Indigenous identity", "l-indigenous", "◆",
         "share of people in private households", "pct", "neutral", P,
         ["#1a0f08", "#4a2a14", "#7f4a22", "#b37a3a", "#dbb072", "#f8ecd2"],
         "People who identify as First Nations, Métis or Inuk (Inuit), private households, "
         "2021.", "Self-identification. Incompletely enumerated reserves are not in the counts."),
    lens("bachelors", "bachelors", "knowledge", "Degrees", "l-degrees", "🎓", "share of adults 25+",
         "pct", "good", "education_divisions",
         ["#08203e", "#0f4c81", "#2a7fc1", "#5fa8e0", "#a6d1f2", "#eaf5ff"],
         "Adults aged 25 and over with a bachelor's degree or higher (Table 98-10-0387).",
         "2021 Census, 25% sample."),
    lens("broadband", "broadband", "knowledge", "Broadband", "l-broadband", "📡",
         "share of households", "pct", "good", "broadband",
         ["#071a2a", "#0d3b5c", "#1f6b8f", "#3fa0b8", "#8fd0d8", "#e6f7f7"],
         "Share of households where internet service of at least 50 Mbps download and 10 Mbps "
         "upload is available from any wired or wireless provider (ISED National Broadband "
         "Data, pseudo-household points carrying 2021 Census household counts). This is where "
         "the service can be bought, not who subscribes. Satellite service is not counted, so "
         "a division served only by satellite shows a published 0%.",
         "Availability, not subscriptions; satellite not counted."),
    lens("commute", "commute", "life", "Commute", "l-commute", "🚗", "minutes one way", "minutes",
         "bad", "commute_divisions",
         ["#2b0b1e", "#5e1742", "#93275f", "#c84f7c", "#ea8fa8", "#fbd9e1"],
         "Average commuting duration, all modes (Table 98-10-0458).",
         "Commuters only, May 2021, during COVID-19 (people working at home are left out)."),
    lens("homeownership", "homeownership", "life", "Homeowners", "l-homeownership", "🔑",
         "share of households", "pct", "neutral", P,
         ["#1c1a05", "#45410f", "#76701d", "#a8a033", "#d4ce62", "#f8f6c4"],
         "Private households that own their dwelling, 2021.",
         "Band housing counts as not owned."),
    lens("wellbeing", "wellbeing", "life", "Wellbeing", "l-wellbeing", "🎭",
         "index (100 = average division)", "float", "good", "cchs_health",
         ["#3b0a1e", "#7a1f3d", "#b9534f", "#e3a35c", "#c9d97a", "#7ecf8e"], "",
         "Canadian Community Health Survey estimates. Not a happiness measure.",
         ["health_regions"]),
    lens("provider", "provider", "life", "Health care provider", "l-provider", "🩺",
         "share of people 12+", "pct", "good", "health_provider",
         ["#2a0d12", "#5c1f2a", "#94404a", "#c97a6c", "#e9b99a", "#f8ecd8"],
         "People aged 12 and over who have a regular health care provider (Canadian Community "
         "Health Survey 2021/2022, Table 13-10-0113), converted from health regions to census "
         "divisions on the health region boundaries of the region's own code (2023, or 2015 "
         "in N.L. and Sask.). Where a region cannot be placed, its divisions have no value.",
         "Survey estimates by health region, 2021/2022; a hole is a region not matched.",
         ["provider_regions"]),
    lens("faith", "faith", "faith", "Religion", "l-faith", "🕍",
         "share of people in private households", "pct",
         "neutral", "census_religion",
         ["#1a1033", "#3d2466", "#6b3d8f", "#a5649c", "#d99a8f", "#f7dca0"],
         "Residents of private households who report a religion (all but 'no religion and "
         "secular perspectives'), 2021 Census.",
         "What residents report, not congregation counts or attendance."),
    lens("faith_tradition", "faith_tradition", "faith", "Largest religion", "l-faith-tradition",
         "⛪", "religion", "category", "neutral", "census_religion", [],
         "The published religion group with the most people (Table 98-10-0354); 'no religion' is "
         "not a group here.", "What residents report, not congregation counts or attendance."),
    # description and note come from the data (division_disasters.describe)
    lens("disasters", "disasters", "hazards", "Disasters", "l-disasters", "🌪️", "events", "int",
         "bad", "cdd", ["#14161f", "#2e2a4a", "#5b3466", "#93405f", "#cf6a4a", "#f4b860"], "", "",
         what="event count"),
]


def FAITH_TRADITION(cats: list[dict]) -> dict:  # noqa: N802 (the categorical lens's extra keys)
    return {"categories": cats, "ramp": [c["color"] for c in cats]}


def wellbeing_description(stats: dict, period: str) -> str:
    parts = ", ".join(f"{col.replace('_', ' ')} {m:.1%} ± {sd:.1%}" for col, (m, sd)
                      in stats.items())
    return ("100 − 10 × the mean z-score of three Canadian Community Health Survey shares of "
            f"adults 18+, {period}: perceived health fair or poor, perceived mental health fair or "
            f"poor, and mood disorder (mean ± SD over divisions: {parts}). The table has no "
            "physical-activity indicator." + hex_rule("converted figure"))


OMITTED = [
    {"id": "uninsured", "name": "Uninsured", "reason": "Public health insurance is universal; no "
     "survey asks it by census division."},
    {"id": "veterans", "name": "Veterans", "reason": "Military service status (Table 98-10-0142) "
     "is published for provinces, CMAs and CAs only, not census divisions: the Military "
     "advisor shows them by province and city."},
]

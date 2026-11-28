"""lenses.json against docs/DATA_CONTRACTS.md: lens shape, values per cell, the required lenses."""

from __future__ import annotations

from collections import Counter

from .report import COLOR, Report, is_int, is_num, need_keys, sample

LENS_FORMATS = {"int", "cad", "pct", "float", "minutes", "years", "category"}
LENS_SCALES = {"log", "linear"}
HIGHER_IS = {"good", "bad", "neutral"}
CORE_LENSES = ["density", "forest", "farmland", "developed",  # required since C2
               "income", "home", "low_income", "age", "immigrants", "french", "indigenous",
               "bachelors", "broadband", "commute", "homeownership", "wellbeing", "provider",
               "faith",
               "faith_tradition"]  # required since L6
KEYS = ["id", "group", "name", "icon", "emoji", "unit", "format", "scale", "domain", "ramp",
        "higher_is", "source", "description", "values"]


def check_categories(r: Report, what: str, lens: dict) -> None:
    """A categorical lens: categories [{id, name, color}], ramp = their colours, domain [0, n-1]."""
    cats = lens.get("categories")
    if not (isinstance(cats, list) and len(cats) >= 2 and all(
            isinstance(c, dict) and {"id", "name", "color"} <= c.keys()
            and COLOR.match(str(c["color"])) for c in cats)):
        r.fail(f"{what}: format category needs categories: [{{id, name, color}}] "
               f"(≥2, #hex colours)")
        return
    n = len(cats)
    if [str(c).lower() for c in lens["ramp"]] != [str(c["color"]).lower() for c in cats]:
        r.fail(f"{what}: ramp must list the categories' colours in order")
    if lens["scale"] != "linear" or lens["domain"] != [0, n - 1]:
        r.fail(f"{what}: a categorical lens needs scale 'linear' and domain [0, {n - 1}]")
    if len({c["id"] for c in cats}) != n:
        r.fail(f"{what}: duplicate category ids")


def check_meta(r: Report, what: str, lens: dict, groups: set, source_ids: set | None) -> None:
    if lens["group"] not in groups:
        r.fail(f"{what}: unknown group {lens['group']!r}")
    if (lens["format"] not in LENS_FORMATS or lens["scale"] not in LENS_SCALES
            or lens["higher_is"] not in HIGHER_IS):
        r.fail(f"{what}: format/scale/higher_is must be one of {sorted(LENS_FORMATS)}/"
               f"{sorted(LENS_SCALES)}/{sorted(HIGHER_IS)}")
    d = lens["domain"]
    if not (isinstance(d, list) and len(d) == 2 and all(is_num(v) for v in d) and d[0] < d[1]) or (
            lens["scale"] == "log" and d[0] <= 0):
        r.fail(f"{what}: domain must be [lo, hi] with lo < hi (lo > 0 for log): {d!r}")
    ramp = lens["ramp"]
    if not (isinstance(ramp, list) and len(ramp) >= 2 and all(COLOR.match(str(c)) for c in ramp)):
        r.fail(f"{what}: ramp must be ≥2 #hex colours")
    if source_ids is not None and lens["source"] not in source_ids:
        r.warn(f"{what}: source {lens['source']!r} is not in sources.json")
    if "note" in lens and not (lens["note"] is None or isinstance(lens["note"], str)):
        r.fail(f"{what}: note must be a string or null")
    if lens["id"] in CORE_LENSES and not lens.get("note"):
        r.fail(f"{what}: a required lens needs a note (its caveat)")
    if lens["format"] == "category":
        check_categories(r, what, lens)
    elif "categories" in lens:
        r.fail(f"{what}: categories is only for format 'category'")


def check_values(r: Report, what: str, lens: dict, ctx: dict) -> None:
    vals = lens["values"]
    if not isinstance(vals, list) or len(vals) != ctx["n"]:
        got = len(vals) if isinstance(vals, list) else type(vals).__name__
        r.fail(f"{what}: values must have {ctx['n']} entries, got {got}")
        return
    bad = [i for i, v in enumerate(vals) if v is not None and not is_num(v)]
    if bad:
        r.fail(f"{what}: {len(bad)} values are neither number nor null (cells {sample(bad)})")
    if ctx["owner"]:
        off = [i for i, v in enumerate(vals) if v is not None and ctx["owner"][i] < 0]
        if off:
            r.fail(f"{what}: {len(off)} values on non-Canadian cells (must be null)")
    if lens["format"] == "pct" and any(is_num(v) and not -1e-9 <= v <= 1 + 1e-9 for v in vals):
        r.fail(f"{what}: format pct but some values are outside 0..1 (pct lenses are fractions)")
    res = lens.get("residents")
    if res is not None and (lens["id"] != "density" or not isinstance(res, list)
                            or len(res) != len(vals)
                            or any((v is None) != (vals[i] is None) or v is not None
                                   and not (is_int(v) and v >= 0) for i, v in enumerate(res))):
        r.fail(f"{what}: residents must be the density lens's people per cell (int where it has "
               "a value, else null)")
    if lens["format"] == "category":
        n = len(lens["categories"]) if isinstance(lens.get("categories"), list) else 0
        if any(is_num(v) and not (is_int(v) and 0 <= v < n) for v in vals):
            r.fail(f"{what}: category values must be integer indices into categories "
                   f"(0..{n - 1}) or null")


def check_lenses(r: Report, doc, ctx: dict | None, source_ids: set | None) -> None:
    if not need_keys(r, "lenses.json", doc, ["vintage", "groups", "lenses"]):
        return
    if not isinstance(doc.get("no_value"), str) or not doc["no_value"]:
        r.fail("lenses.json no_value: the legend's label for a hex with no value must be a "
               "non-empty string")
    fails_before = r.count("FAIL")
    groups = {g.get("id") for g in doc["groups"] if isinstance(g, dict) and "name" in g}
    if len(groups) != len(doc["groups"]):
        r.fail("lenses.json groups: every group needs id and name")
    ids = Counter(lens.get("id") for lens in doc["lenses"] if isinstance(lens, dict))
    if any(k > 1 for k in ids.values()):
        r.fail(f"lenses.json: duplicate lens ids {[i for i, k in ids.items() if k > 1]}")
    missing = [i for i in CORE_LENSES if i not in ids]
    if missing:
        r.fail(f"lenses.json: missing the core lenses {missing}")
    for lens in doc["lenses"]:
        what = f"lenses.json {lens.get('id') if isinstance(lens, dict) else lens!r}"
        if not need_keys(r, what, lens, KEYS):
            continue
        check_meta(r, what, lens, groups, source_ids)
        if ctx is not None:
            check_values(r, what, lens, ctx)
    if r.count("FAIL") == fails_before:
        r.ok(f"lenses.json: {len(doc['lenses'])} lenses in {len(groups)} groups ({doc['vintage']})")


def check_division_rule(r: Report, lenses: dict, world: dict) -> None:
    """world.json rules.division states ownership.DIVISION_PICK, and so does every lens whose
    description says how a hex reads a division (division_meta.hex_rule): one rule, two copies."""
    from ..build.ownership import DIVISION_PICK, DIVISION_RULE

    if (world.get("rules") or {}).get("division") != DIVISION_RULE:
        r.fail("world.json: rules.division must be ownership.DIVISION_RULE")
    told = [x for x in lenses.get("lenses") or [] if "A hex shows the" in x.get("description", "")]
    off = [x.get("id") for x in told if DIVISION_PICK not in x["description"]]
    if off:
        r.fail(f"lenses.json: division lenses whose rule differs from world.json rules.division "
               f"(ownership.DIVISION_PICK): {off}")

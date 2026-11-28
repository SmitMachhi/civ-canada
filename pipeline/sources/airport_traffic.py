"""Air passenger and cargo traffic at Canadian airports, annual (Statistics Canada tables
23-10-0253-01 and 23-10-0254-01), placed on CanVec 1:1M aerodrome points by name.

The tables name airports ("Montréal/Pierre Elliott Trudeau International, Quebec") with no code
and no position; they are placed by RULE below. CanVec carries no province, so the builder must
reject a placement whose cell lies in another province than the airport's.

Values are for the newest year of each table (enplaned_prev: the year before). A count with no
published figure is null, never 0, and `missing` says why (airport_cells.py): the publisher's
symbol (x suppressed, as for Whitehorse and Charlottetown; .. not available; ... not
applicable; F too unreliable), "no value", or "no row" in that year's table with the last
year that had a published value. An airport is listed when either table has a row for it in
its newest year or the one before.

Interim: {year, cargo_year, rule, generic, airports: [{name, names, province, enplaned,
enplaned_prev, deplaned, passengers, cargo_t, missing: {count key: {status, last_year}}, icao,
aerodrome, cls, lat, lon, placed_by}] sorted by enplaned, desc; unplaced: [{name, names,
province, reason}]; provinces: {province: {enplaned, cargo_t}}.

The StatCan tables carry no airport codes: the join to CanVec aerodromes is by name.
"""

import zipfile
from collections import Counter

from ..core.source import Source, SourceInfo
from .airport_cells import current, series, values
from .airport_names import AIRPORT, GENERIC, exactly, words
from .canvec_transport import FILE as CANVEC, URL as CANVEC_URL, layer, aerodrome

TABLES = {"pax": "23100253", "cargo": "23100254"}
STATCAN = "https://www150.statcan.gc.ca/n1/tbl/csv/{}-eng.zip"
PAX_KEYS = ("enplaned", "enplaned_prev", "deplaned", "passengers")
MEASURES = {"Passengers enplaned": "enplaned", "Passengers deplaned": "deplaned",
            "Total, passengers enplaned and deplaned": "passengers",
            "Total, cargo loaded and unloaded": "cargo_t"}
NOT_AIRPORTS = {"Seaplane Base", "Heliport", "Hospital Heliport"}
RULE = ("Names only, compared as lower-case ASCII words after folding accents and apostrophe, "
        "dash and slash variants. A passenger row and a cargo row whose folded names match in "
        "one province are one airport (the two tables sometimes spell it differently). Among "
        "CanVec aerodromes other than heliports and seaplane bases, an airport goes to the one "
        "whose name has the same words once 'airport', 'aéroport', 'regional', 'municipal' and "
        "'aerodrome' are dropped ('exact name'; where that leaves several, the one that still "
        "matches with 'regional', 'municipal' and 'aerodrome' kept); failing that, to the one "
        "whose name and community hold all of its words once the generic words are dropped "
        "('name words'). A placement stands only if no other airport of the tables picks that "
        "aerodrome. Any other airport is listed as unplaced.")

def table(text: str, dim: str) -> tuple[int, dict]:
    """(newest year, {GEO: {key: value|None, key + '_prev': ..., 'missing': {key: entry},
    'current': bool}}) for every GEO of the table, key MEASURES[...]; `current` when it has a
    row of a measure in the newest year or the one before (airport_cells.py)."""
    year, cells = series(text, dim, MEASURES)
    keys = sorted(set(MEASURES.values()))
    return year, {g: {**values(s, keys, year), "current": current(s, year)}
                  for g, s in cells.items()}


def place(geos: list[str], aerodromes: list[dict]) -> dict:
    """{GEO: aerodrome or reason string} by RULE; GEO is "<airport>, <province>"."""
    land = [a for a in aerodromes if a["cls"] not in NOT_AIRPORTS]
    keys = [words(a["name"] + " " + (a["community"] or "")) for a in land]
    hits = {}
    for g in geos:
        name = g.rsplit(", ", 1)[0]
        exact = exactly(list(range(len(land))), lambda i: land[i]["name"], [name], AIRPORT)
        w = words(name)
        loose = [i for i, k in enumerate(keys) if w and w <= k]
        hits[g] = ("exact name", exact) if len(exact) == 1 else ("name words", loose)
    claims = Counter(h[0] for _, h in hits.values() if len(h) == 1)
    out = {}
    for g, (how, h) in hits.items():
        if len(h) != 1:
            out[g] = f"{len(h)} aerodromes match its name"
        elif claims[h[0]] > 1:
            out[g] = f"another airport of the tables also matches {land[h[0]]['name']}"
        else:
            out[g] = {**land[h[0]], "placed_by": how}
    return out


NEVER = {"status": "no row", "last_year": None}  # the GEO is not in that table at all


def counts(p: dict, c: dict) -> dict:
    """The kept counts of one airport and, for each null one, why (airport_cells.py)."""
    out = {k: p.get(k) for k in PAX_KEYS}
    out["cargo_t"] = c.get("cargo_t")
    why = {k: p["missing"][k] if p else NEVER for k in PAX_KEYS if out[k] is None}
    if out["cargo_t"] is None:
        why["cargo_t"] = c["missing"]["cargo_t"] if c else NEVER
    return {**out, "missing": why}


def airports(pax: dict, cargo: dict, aerodromes: list[dict]) -> dict:
    """pax, cargo: table() of each; an airport is listed when either table has it currently."""
    now = {g for t in (pax, cargo) for g, v in t.items() if v["current"]}
    geos = sorted(g for g in now if ", " in g)
    groups = {}  # (province, words(name)) -> [GEO ...], in geos (sorted) order
    for g in geos:
        name, province = g.rsplit(", ", 1)
        groups.setdefault((province, words(name)), []).append(g)
    rows = []  # (names [spellings], province, pax GEO or None, cargo GEO or None)
    for (province, _), members in groups.items():
        gp = gc = None
        if len(members) == 2:
            a, b = members
            if a in pax and b not in pax and a not in cargo and b in cargo:
                gp, gc = a, b
            elif b in pax and a not in pax and b not in cargo and a in cargo:
                gp, gc = b, a
        if gp is not None:
            rows.append(([gp.rsplit(", ", 1)[0], gc.rsplit(", ", 1)[0]], province, gp, gc))
        else:
            for g in members:
                rows.append(([g.rsplit(", ", 1)[0]], province, g, g))
    where = place([r[2] for r in rows], aerodromes)
    placed, unplaced = [], []
    for names, province, gp, gc in rows:
        a = where[gp]
        if isinstance(a, str):
            unplaced.append({"name": names[0], "province": province, "reason": a,
                             "names": names})
            a = {}
        placed.append({"name": names[0], "province": province, "names": names,
                       **counts(pax.get(gp, {}), cargo.get(gc, {})),
                       "icao": a.get("icao"), "aerodrome": a.get("name"), "cls": a.get("cls"),
                       "lat": a.get("lat"), "lon": a.get("lon"),
                       "placed_by": a.get("placed_by")})
    placed.sort(key=lambda r: (r["enplaned"] is None, -(r["enplaned"] or 0), r["name"]))
    unplaced.sort(key=lambda r: (r["name"], r["province"]))
    provinces = {g: {"enplaned": pax.get(g, {}).get("enplaned"),
                     "cargo_t": cargo.get(g, {}).get("cargo_t")}
                 for g in sorted(now) if ", " not in g}
    return {"airports": placed, "unplaced": unplaced, "provinces": provinces}


class AirportTraffic(Source):
    info = SourceInfo(
        id="airport_traffic",
        title="Air passenger traffic (Table 23-10-0253-01) and air cargo traffic (Table "
        "23-10-0254-01) at Canadian airports, annual",
        publisher="Statistics Canada; airport positions from Natural Resources Canada (CanVec)",
        homepage="https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=2310025301",
        license="Statistics Canada Open Licence",
        license_url="https://www.statcan.gc.ca/en/terms-conditions/open-licence",
        more_licenses=[{"license": "Open Government Licence – Canada (CanVec)",
                        "license_url": "https://open.canada.ca/en/open-government-licence-canada"}],
        attribution="Adapted from Statistics Canada, Table 23-10-0253-01 Air passenger traffic "
        "at Canadian airports, annual, 2024 and 2025, and Table 23-10-0254-01 Air cargo "
        "traffic at Canadian airports, annual, 2025. This does not constitute an endorsement "
        "by Statistics Canada of this product. "
        "Contains information licensed under the Open Government Licence – "
        "Canada (CanVec Series, Transport Features, 1:1,000,000, Natural Resources Canada).",
        description="Passengers enplaned and deplaned and cargo tonnes loaded and unloaded at "
        "each Canadian airport, newest year, placed on CanVec aerodrome points by matching "
        "names (StatCan publishes no airport codes). A count with no published figure is null "
        "and says why (suppressed, not available, or no row that year); airports the name rule "
        "cannot place are listed, not guessed.",
        used_for=["Airports on the map"],
    )

    def fetch(self, force=False):
        for pid in TABLES.values():  # one file at a time: StatCan rate-limits
            self.download(STATCAN.format(pid), f"{pid}-eng.zip", force=force)
        self.download(CANVEC_URL, CANVEC, force=force)

    def _table(self, pid: str, dim: str):
        with zipfile.ZipFile(self.raw_dir / f"{pid}-eng.zip") as z:
            return table(z.read(f"{pid}.csv").decode("utf-8-sig"), dim)

    def process(self):
        year, pax = self._table(TABLES["pax"], "Air passenger traffic")
        cargo_year, cargo = self._table(TABLES["cargo"], "Air cargo traffic")
        with zipfile.ZipFile(self.raw_dir / CANVEC) as z:
            aeros = [aerodrome(r, g) for r, g in layer(z, "aerodrome_0") if g]
        out = airports(pax, cargo, aeros)
        print(f"    {len(out['airports'])} airports ({year}), {len(out['unplaced'])} unplaced")
        files = [f"{pid}-eng.zip" for pid in TABLES.values()] + [CANVEC]
        return {"vintage": f"Statistics Canada air traffic {year}, cargo {cargo_year}; "
                "CanVec 1:1M aerodromes", "_files": files, "year": year,
                "cargo_year": cargo_year, "rule": __doc__.split("\n\n")[1].replace("\n", " "),
                "generic": sorted(GENERIC), **out}

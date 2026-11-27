"""Air passenger and cargo traffic at Canadian airports, annual (Statistics Canada tables
23-10-0253-01 and 23-10-0254-01), placed on CanVec 1:1M aerodrome points by name.

The tables name airports ("Montréal/Pierre Elliott Trudeau International, Quebec") with no code
and no position; they are placed by RULE below. CanVec carries no province, so the builder must
reject a placement whose cell lies in another province than the airport's.

Values are for the newest year of each table. Suppressed cells (x, .., ..., F, blank) are null,
never 0; many small airports and some large ones (Whitehorse, Charlottetown) are suppressed.

Interim: {year, cargo_year, rule, generic, airports: [{name, province, enplaned, enplaned_prev,
deplaned, passengers, cargo_t, icao, aerodrome, cls, lat, lon, placed_by}] sorted by enplaned,
desc; unplaced: [{name, province, reason}]; provinces: {province: {enplaned, cargo_t}}}.

The StatCan tables carry no airport codes: the join to CanVec aerodromes is by name.
"""

import csv
import io
import re
import unicodedata
import zipfile
from collections import Counter

from ..core.source import Source, SourceInfo
from .canvec_transport import FILE as CANVEC, URL as CANVEC_URL, layer, aerodrome

TABLES = {"pax": "23100253", "cargo": "23100254"}
STATCAN = "https://www150.statcan.gc.ca/n1/tbl/csv/{}-eng.zip"
NULL = {"x", "..", "...", "F"}
MEASURES = {"Passengers enplaned": "enplaned", "Passengers deplaned": "deplaned",
            "Total, passengers enplaned and deplaned": "passengers",
            "Total, cargo loaded and unloaded": "cargo_t"}
AIRPORT = {"airport", "aeroport"}
GENERIC = AIRPORT | {"international", "de", "du", "des", "d", "l"}
NOT_AIRPORTS = {"Seaplane Base", "Heliport", "Hospital Heliport"}
RULE = ("Names only, folded to lower-case ASCII words. Among CanVec aerodromes other than "
        "heliports and seaplane bases, an airport goes to the one whose name has the same words "
        "once 'airport'/'aéroport' is dropped ('exact name'); failing that, to the one whose name "
        "and community hold all of its words once the generic words are dropped ('name words'). "
        "A placement stands only if no other airport of the tables picks that aerodrome. Any "
        "other airport is listed as unplaced.")


def table(text: str, dim: str) -> tuple[int, dict]:
    """(newest year, {GEO: {key: value|None}}) with key MEASURES[...] and key + '_prev'."""
    rows = [r for r in csv.DictReader(io.StringIO(text)) if r.get("REF_DATE")]
    year = max(int(r["REF_DATE"]) for r in rows)
    out: dict = {}
    for r in rows:
        key = MEASURES.get(r[dim])
        age = year - int(r["REF_DATE"])
        if key is None or age > 1:
            continue
        v = None if r["STATUS"] in NULL or r["VALUE"] == "" else float(r["VALUE"])
        out.setdefault(r["GEO"], {})[key + ("_prev" if age else "")] = v
    return year, out


def words(name: str, drop: set = GENERIC) -> frozenset:
    ascii_ = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode().lower()
    return frozenset(re.sub(r"[^a-z0-9]+", " ", ascii_).split()) - drop


def place(geos: list[str], aerodromes: list[dict]) -> dict:
    """{GEO: aerodrome or reason string} by RULE; GEO is "<airport>, <province>"."""
    land = [a for a in aerodromes if a["cls"] not in NOT_AIRPORTS]
    names = [words(a["name"], AIRPORT) for a in land]
    keys = [words(a["name"] + " " + (a["community"] or "")) for a in land]
    hits = {}
    for g in geos:
        name = g.rsplit(", ", 1)[0]
        exact = [i for i, k in enumerate(names) if k == words(name, AIRPORT)]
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


def airports(pax: dict, cargo: dict, aerodromes: list[dict]) -> dict:
    geos = sorted(g for g in pax.keys() | cargo.keys() if ", " in g)
    where = place(geos, aerodromes)
    placed, unplaced = [], []
    for g in geos:
        name, province = g.rsplit(", ", 1)
        p, c = pax.get(g, {}), cargo.get(g, {})
        a = where[g]
        if isinstance(a, str):
            unplaced.append({"name": name, "province": province, "reason": a})
            a = {}
        placed.append({"name": name, "province": province, "enplaned": p.get("enplaned"),
                       "enplaned_prev": p.get("enplaned_prev"), "deplaned": p.get("deplaned"),
                       "passengers": p.get("passengers"), "cargo_t": c.get("cargo_t"),
                       "icao": a.get("icao"), "aerodrome": a.get("name"), "cls": a.get("cls"),
                       "lat": a.get("lat"), "lon": a.get("lon"),
                       "placed_by": a.get("placed_by")})
    placed.sort(key=lambda r: (r["enplaned"] is None, -(r["enplaned"] or 0), r["name"]))
    provinces = {g: {"enplaned": pax.get(g, {}).get("enplaned"),
                     "cargo_t": cargo.get(g, {}).get("cargo_t")}
                 for g in sorted(pax.keys() | cargo.keys()) if ", " not in g}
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
        "names (StatCan publishes no airport codes). Suppressed counts are null; airports the "
        "name rule cannot place are listed, not guessed.",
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

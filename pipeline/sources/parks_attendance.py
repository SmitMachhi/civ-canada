"""Parks Canada attendance by place, latest fiscal year (April to March), one row per place.

The file has no id, type, province or point, only a name. `name_key` is the matching rule shared
with `parks_places` (outlines) and `dfrp` (Parks Canada property points): accents dropped, lower
case, every run of characters other than letters and digits read as one space, and a trailing
"of Canada" dropped. Two names match when their keys are equal, else when they are equal with
every word "national" left out ("Kejimkujik National Park and Historic Site" is the outline
"... and National Historic Site"), if that loose key names one place only. A row whose name ends
in a plural designation and joins places with "&" or "/" ("Mount Revelstoke & Glacier National
Parks") stands for each part with the singular designation (`parts`). This source fetches the
attribute table of the Parks Canada places layer (no geometry) and stores, per part, the `baid`
of the outline it matches (`baids`); rows with a part no outline matches are in `unmatched`.

"UR" (unable to report) and "TC" (temporarily closed) are null visits with that `status`.

Interim:
    {"fiscal_year": "2025-26", "rule": str,
     "places": [{"name", "key", "visits": int|null, "status": null|"UR"|"TC",
                 "parts": [key, ...], "baids": [int|null per part]}],
     "unmatched": [name, ...]}   # rows with no outline in the places layer
"""

import csv
import io
import json
import re
import unicodedata

from ..core.source import Source, SourceInfo

URL = ("https://open.canada.ca/data/dataset/1e2bd6b2-d6c7-415b-8c95-f5f6b2459759/resource/"
       "73609a87-77f6-4a69-bd96-b8e3f3451aa7/download/parks-canada-attendance-2025_26.csv")
FILE = "parks-canada-attendance-2025_26.csv"
LAYER = ("https://services2.arcgis.com/wCOMu5IS7YdSyPNx/arcgis/rest/services/"
         "vw_Places_Public_lieux_public_APCA/FeatureServer/0/query?where=1%3D1"
         "&outFields=BAID,DESC_EN&returnGeometry=false&f=json")
NAMES = "places_names.json"
STATUS = {"UR": "unable to report", "TC": "temporarily closed"}
PLURAL = {"National Parks": "National Park", "National Historic Sites": "National Historic Site",
          "National Park Reserves": "National Park Reserve"}
RULE = ("A visitor row and a Parks Canada place match when their names are equal after dropping "
        "accents, case, punctuation and a trailing 'of Canada', else when they are also equal "
        "with the word 'National' left out and that names one place only. A row joining places "
        "with '&' or '/' under a plural designation ('Mount Revelstoke & Glacier National "
        "Parks') stands for each of them, and matches only when every part does.")


def name_key(name: str) -> str:
    """The matching key of a place name (see the module docstring)."""
    flat = unicodedata.normalize("NFKD", name)
    flat = "".join(c for c in flat if not unicodedata.combining(c)).lower()
    key = " ".join(re.split(r"[^a-z0-9]+", flat)).strip()
    return key.removesuffix(" of canada")


def visits(text: str) -> tuple[str, list[dict]]:
    """(fiscal year, [{name, key, visits, status}]) from the attendance CSV."""
    rows = csv.reader(io.StringIO(text))
    header = next(rows)
    year = header[1].removesuffix(" FY Attendance")
    assert re.fullmatch(r"\d{4}-\d\d", year), header
    out = []
    for name, value, *_ in rows:
        name = name.strip()
        if not name or "=" in name:  # the blank row and the legend at the end
            continue
        status = value if value in STATUS else None
        n = None if status else int(value.replace(",", ""))
        out.append({"name": name, "key": name_key(name), "visits": n, "status": status})
    return year, out


def loose(key: str) -> str:
    """A key with every word 'national' left out: the second step of the name rule."""
    return " ".join(w for w in key.split() if w != "national")


def part_keys(name: str) -> list[str]:
    """The keys of the places a row stands for: its parts under a plural designation."""
    for plural, one in PLURAL.items():
        if name.endswith(plural):
            parts = [s.strip() for s in re.split(r"[&/]", name[:-len(plural)]) if s.strip()]
            return [name_key(f"{p} {one}") for p in parts]
    return [name_key(name)]


def lookup(keyed: dict, key: str):
    """keyed[key], else the one entry whose loose key equals the key's (None if not one)."""
    if key in keyed:
        return keyed[key]
    hits = [v for k, v in keyed.items() if loose(k) == loose(key)]
    return hits[0] if len(hits) == 1 else None


def match(places: list[dict], outlines: dict[str, int]) -> list[str]:
    """Set each place's `parts` and `baids` from {key: baid}; return the names left unmatched."""
    for p in places:
        p["parts"] = part_keys(p["name"])
        p["baids"] = [lookup(outlines, k) for k in p["parts"]]
    return [p["name"] for p in places if None in p["baids"]]


class ParksAttendance(Source):
    info = SourceInfo(
        id="parks_attendance",
        title="Parks Canada attendance",
        publisher="Parks Canada",
        homepage="https://open.canada.ca/data/dataset/1e2bd6b2-d6c7-415b-8c95-f5f6b2459759",
        license="Open Government Licence – Canada",
        license_url="https://open.canada.ca/en/open-government-licence-canada",
        attribution="Contains information licensed under the Open Government Licence – Canada. "
        "Parks Canada attendance, Parks Canada.",
        description="Visits to each national park, marine conservation area and national "
        "historic site run by Parks Canada in the latest fiscal year (April to March). Places "
        "that could not report or were closed have no figure.",
        used_for=["Wonders: parks and historic sites ranked by visits"],
    )

    def fetch(self, force=False):
        self.download(URL, FILE, force=force)
        self.download(LAYER, NAMES, force=force)

    def process(self):
        year, places = visits((self.raw_dir / FILE).read_text(encoding="cp1252"))
        layer = json.loads((self.raw_dir / NAMES).read_text(encoding="utf-8"))
        assert not layer.get("exceededTransferLimit"), "places layer truncated"
        outlines = {name_key(f["attributes"]["DESC_EN"]): f["attributes"]["BAID"]
                    for f in layer["features"]}
        unmatched = match(places, outlines)
        return {"vintage": f"Parks Canada attendance, fiscal year {year}",
                "_files": [FILE, NAMES], "fiscal_year": year, "rule": RULE,
                "places": places, "unmatched": unmatched}

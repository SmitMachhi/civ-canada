"""Directory of Federal Real Property (Treasury Board of Canada Secretariat), rebuilt daily.

Two subsets, one row per property (its parcels summed):
* `defence`: custodian National Defence (DND) with primary use "Military". DND's other rows are
  mostly navigation aids ("Transportation Marine") and radio sites, and are left out. The
  directory has no service branch, no outline, no status and no headcount, and names are often
  generic ("Training Site"); one range may be filed as several properties.
* `parks_canada`: custodian Parks Canada (CAP), every primary use, as points for naming and
  placing park and historic-site properties (`key` is parks_attendance.name_key).

A property's point is its first parcel with a latitude and longitude (null when none has one);
`csduid` is that parcel's census subdivision (`Location@sgc`) and `pruid` its first two digits.
`land_ha` sums the parcels' land area (null when none has one).

Interim:
    {"defence": [{"id", "name", "use", "land_ha": float|null, "lat": float|null,
                  "lon": float|null, "accuracy_m": float|null, "csduid": str|null,
                  "pruid": str|null, "parcels": int}],
     "parks_canada": [{...same..., "key": str}]}
"""

import xml.etree.ElementTree as ET
import zipfile

from ..core.source import Source, SourceInfo
from .parks_attendance import name_key

URL = "https://map-carte.tbs-sct.gc.ca/dfrp-rbif/oddo/dfrp-rbif.zip"
FILE = "dfrp-rbif.zip"
MEMBER = "dfrp-rbif.xml"


def number(text: str | None) -> float | None:
    return float(text) if text and text.strip() else None


def prop(el: ET.Element) -> dict:
    """One <Property> as a row."""
    parcels = el.findall("Parcels/Parcel")
    areas = [a for a in (number(p.findtext("Land_Area")) for p in parcels) if a is not None]
    placed = [p for p in parcels if number(p.findtext("Location/Latitude")) is not None]
    first = placed[0] if placed else (parcels[0] if parcels else None)
    loc = first.find("Location") if first is not None else None
    sgc = loc.get("sgc") if loc is not None else None
    sgc = sgc if sgc and len(sgc) == 7 and sgc.isdigit() else None
    return {"id": el.findtext("Property_Number"), "name": el.findtext("Property_Name_E"),
            "use": el.findtext("Primary_Use_E"),
            "land_ha": round(sum(areas), 4) if areas else None,
            "lat": number(loc.findtext("Latitude")) if placed else None,
            "lon": number(loc.findtext("Longitude")) if placed else None,
            "accuracy_m": number(loc.findtext("Positional_Accuracy")) if placed else None,
            "csduid": sgc, "pruid": sgc[:2] if sgc else None, "parcels": len(parcels)}


def properties(stream) -> dict:
    """{defence, parks_canada} from the DFRP XML stream (iterparse; elements are cleared)."""
    out: dict = {"defence": [], "parks_canada": []}
    for _, el in ET.iterparse(stream):
        if el.tag != "Property":
            continue
        custodian, use = el.find("Custodian").get("code"), el.findtext("Primary_Use_E")
        if custodian == "DND" and use == "Military":
            out["defence"].append(prop(el))
        elif custodian == "CAP":
            row = prop(el)
            out["parks_canada"].append({**row, "key": name_key(row["name"])})
        el.clear()
    if not out["defence"] or not out["parks_canada"]:
        raise ValueError("no National Defence or Parks Canada properties in the DFRP file")
    return out


class Dfrp(Source):
    info = SourceInfo(
        id="dfrp",
        title="Directory of Federal Real Property",
        publisher="Treasury Board of Canada Secretariat",
        homepage="https://open.canada.ca/data/dataset/08013e71-101a-457c-af76-c7b13a08ff64",
        license="Open Government Licence – Canada",
        license_url="https://open.canada.ca/en/open-government-licence-canada",
        attribution="Contains information licensed under the Open Government Licence – Canada. "
        "Directory of Federal Real Property, Treasury Board of Canada Secretariat.",
        description="Federal properties with their land area, census subdivision and point. "
        "Kept: National Defence properties whose primary use is military, and every Parks "
        "Canada property. No outlines, no service branch and no staff counts are published.",
        used_for=["Military: Defence properties", "Wonders: points of Parks Canada sites"],
    )

    def fetch(self, force=False):
        self.download(URL, FILE, force=force, expect_binary=True)

    def process(self):
        with zipfile.ZipFile(self.raw_dir / FILE) as z, z.open(MEMBER) as f:
            y, m, d = z.getinfo(MEMBER).date_time[:3]
            out = properties(f)
        vintage = f"Directory of Federal Real Property, file of {y}-{m:02d}-{d:02d}"
        return {"vintage": vintage, "_files": [FILE], **out}

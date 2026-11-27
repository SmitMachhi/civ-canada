"""NACEI power plants (Natural Resources Canada): the Canadian rows of two North American files,
"Power Plants, 100 MW or more" (A) and "Renewable Energy Power Plants, 1 MW or more" (B).

The files overlap: every plant of 100 MW or more is in A, and B repeats its renewable ones. Rule:
take every Canada row of A, and a row of B only when its total capacity is under 100 MW. Plants
of the same name in both files with different fuels (Lingan, Point Tupper) are different
facilities and both stay. Wind rows overlap the Canadian Wind Turbine Database (wind_turbines).

The files are a frozen snapshot: each row carries its own reference period (YYYYMM or YYYY), from
2000 to 2017, most 2015-2017. Nothing built or retired since is reflected. No status, operating
year or prime mover is published.

Interim: {as_of: {min, max}, rule, fuels: [fuel keys], plants: [{name, owner, operator, province,
city, lat, lon, mw, renewable_mw, primary, primary_renewable, fuels: {fuel: MW}, agency, period,
file: "A"|"B"}]} sorted by mw, desc; periods are "YYYY-MM" or "YYYY". `fuels` lists only the
non-zero fuel columns (a 0 in the file is a real zero); an empty cell is null.

Also holds the small xlsx reader the other NRCan spreadsheet sources import.

Known gaps: no current (post-2017) national generator inventory with status and capacity for
fuels other than wind (wind_turbines covers wind to 2025), and no battery storage plants with
capacity.
"""

import re
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path
from typing import Iterator

from ..core.source import Source, SourceInfo

BASE = "https://ftp.maps.canada.ca/pub/nacei_cnaie/energy_infrastructure/"
FILES = {"A": "PowerPlantsAllGE100MW_NorthAmerica_201708.xlsx",
         "B": "PowerPlantsRenewGE1MW_NorthAmerica_201708.xlsx"}
SPLIT_MW = 100  # A holds every plant of at least this size
NS = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"


def xlsx_rows(path: Path) -> Iterator[dict]:
    """Each row of the first sheet as {column letter: text}; empty cells are absent."""
    with zipfile.ZipFile(path) as z:
        shared = []
        if "xl/sharedStrings.xml" in z.namelist():
            for si in ET.fromstring(z.read("xl/sharedStrings.xml")).iter(NS + "si"):
                shared.append("".join(t.text or "" for t in si.iter(NS + "t")))
        with z.open("xl/worksheets/sheet1.xml") as f:
            for _, el in ET.iterparse(f):
                if el.tag != NS + "row":
                    continue
                row = {}
                for c in el.iter(NS + "c"):
                    v, t = c.find(NS + "v"), c.get("t")
                    if t == "s" and v is not None:
                        val = shared[int(v.text)]
                    elif t == "inlineStr":
                        val = "".join(x.text or "" for x in c.iter(NS + "t"))
                    else:
                        val = v.text if v is not None else ""
                    row[re.match(r"[A-Z]+", c.get("r")).group()] = (val or "").strip()
                yield row
                el.clear()


def xlsx_records(path: Path, header_cell: str) -> Iterator[dict]:
    """Rows as {header: text}, the header being the first row that holds `header_cell`."""
    header = None
    for row in xlsx_rows(path):
        if header is None and header_cell in row.values():
            header = row
        elif header is not None:
            yield {name: row.get(col, "") for col, name in header.items()}


def num(text: str) -> float | None:
    """A number, or None for an empty or non-numeric cell (never 0)."""
    try:
        return float(text)
    except (TypeError, ValueError):
        return None


def fuel_key(column: str) -> str:
    """'Pumped-Storage Hydroelectric (MW)' -> 'pumped_storage_hydroelectric'."""
    return re.sub(r"[^a-z]+", "_", column.removesuffix(" (MW)").lower()).strip("_")


def period(text: str) -> str:
    """'201708' -> '2017-08'; a bare year stays as it is."""
    assert re.fullmatch(r"\d{4}(\d{2})?", text), text
    return f"{text[:4]}-{text[4:]}" if len(text) == 6 else text


def plant(r: dict, file: str, fuel_cols: list[str]) -> dict:
    fuels = {fuel_key(c): num(r[c]) for c in fuel_cols if num(r[c]) != 0}
    return {"name": r["Facility Name"], "owner": r["Owner Name (Company)"] or None,
            "operator": r["Operator Name"] or None,
            "province": r["State / Province / Territory"], "city": r["City (Site Name)"] or None,
            "lat": round(float(r["Latitude"]), 5), "lon": round(float(r["Longitude"]), 5),
            "mw": num(r["Total Capacity (MW)"]),
            "renewable_mw": num(r["Total Renewable Capacity (MW)"]),
            "primary": r["Primary Energy Source"] or None,
            "primary_renewable": r["Primary Renewable Energy Source"] or None,
            "fuels": fuels, "agency": r["Source Agency"] or None,
            "period": period(r["Reference Period"]), "file": file}


def plants(rows_by_file: dict) -> list[dict]:
    """Canada rows of A, plus those of B under SPLIT_MW, by the overlap rule."""
    out = []
    for file, rows in rows_by_file.items():
        for r in rows:
            if r["Country"] != "Canada":
                continue
            mw = num(r["Total Capacity (MW)"])
            assert mw is not None, r["Facility Name"]
            if file == "B" and mw >= SPLIT_MW:
                continue
            cols = [c for c in r if c.endswith(" (MW)") and not c.startswith("Total")]
            out.append(plant(r, file, cols))
    assert out, "no Canadian plants"
    out.sort(key=lambda p: -p["mw"])
    return out


class NaceiPlants(Source):
    info = SourceInfo(
        id="nacei_plants",
        title="Power Plants, 100 MW or more, and Renewable Energy Power Plants, 1 MW or more "
        "(North American Cooperation on Energy Information)",
        publisher="Natural Resources Canada",
        homepage="https://open.canada.ca/data/en/dataset/40fbe40c-01cd-49d3-8add-0d20ed64c90d",
        license="Open Government Licence – Canada",
        license_url="https://open.canada.ca/en/open-government-licence-canada",
        attribution="Contains information licensed under the Open Government Licence – Canada. "
        "North American Cooperation on Energy Information, Power Plants (100 MW or more) and "
        "Renewable Energy Power Plants (1 MW or more), Natural Resources Canada.",
        description="Canadian power plants with location, owner and capacity per fuel, from "
        "provincial utilities and system operators. A frozen snapshot: each plant carries "
        "its reference period (2000 to 2017, most 2015-2017); plants built or retired since are "
        "missing or still shown. No operating status is published.",
        used_for=["Power-plant resources (hydro, nuclear, coal, gas, solar, biomass)"],
    )

    def fetch(self, force=False):
        for name in FILES.values():
            self.download(BASE + name, name, force=force, expect_binary=True)

    def process(self):
        rows = {f: list(xlsx_records(self.raw_dir / n, "Country")) for f, n in FILES.items()}
        out = plants(rows)
        periods = sorted(p["period"] for p in out)
        print(f"    {len(out)} plants, reference periods {periods[0]}..{periods[-1]}")
        return {"vintage": f"NACEI 2017 release, reference periods {periods[0]} to "
                f"{periods[-1]}", "_files": list(FILES.values()),
                "as_of": {"min": periods[0], "max": periods[-1]},
                "rule": f"Every Canadian plant of file A; a file B plant only when its total "
                f"capacity is under {SPLIT_MW} MW (file A already holds the larger ones).",
                "fuels": sorted({k for p in out for k in p["fuels"]}), "plants": out}

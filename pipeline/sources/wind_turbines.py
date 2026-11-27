"""Canadian Wind Turbine Database (Natural Resources Canada): every utility wind turbine, one row
each, with its project, rated capacity, commissioning date and position.

`Total Project Capacity (MW)` repeats on every turbine row of a project, so it is taken once per
project (a project is a province and project name), never summed over rows. A project sits at the
centroid of its turbines. Turbine identifiers are not unique (CYP1 is in two provinces' projects;
St. Lawrence lists STL9 twice), so every row counts as one turbine. `Number of Turbines in
Project` can differ from the rows listed (a farm filed in phases): both are kept.

Interim: {as_of: {saved, last_commissioned}, projects: [{name, province, mw, turbines,
turbines_stated, rated_kw, years: [first, last] | null, lat, lon, manufacturers}] sorted by mw,
desc; turbines: [[lat, lon, kw, project index]]}. rated_kw is the sum of the rows' rated kW (null
if one is blank); kw null when blank. Years come from `Commissioning` ("2014" or "2014/2015").
"""

import re
import zipfile
from collections import defaultdict

from ..core.source import Source, SourceInfo
from .nacei_plants import num, xlsx_records

URL = ("https://ftp.cartes.canada.ca/pub/nrcan_rncan/Wind-energy_Energie-eolienne/"
       "wind_turbines_database/Wind_Turbine_Database_en.xlsx")
FILE = "Wind_Turbine_Database_en.xlsx"


def project(rows: list[dict]) -> dict:
    """One project from its turbine rows."""
    first = rows[0]
    mw = {num(r["Total Project Capacity (MW)"]) for r in rows}
    assert len(mw) == 1, (first["Project Name"], mw)
    kws = [num(r["Turbine Rated Capacity (kW)"]) for r in rows]
    years = sorted(int(y) for r in rows for y in re.findall(r"\d{4}", r["Commissioning"]))
    stated = num(first["Number of Turbines in Project"])
    return {"name": first["Project Name"], "province": first["Province_Territory"],
            "mw": mw.pop(), "turbines": len(rows),
            "turbines_stated": int(stated) if stated is not None else None,
            "rated_kw": None if None in kws else sum(kws),
            "years": [years[0], years[-1]] if years else None,
            "lat": round(sum(float(r["Latitude"]) for r in rows) / len(rows), 5),
            "lon": round(sum(float(r["Longitude"]) for r in rows) / len(rows), 5),
            "manufacturers": sorted({r["Manufacturer"] for r in rows if r["Manufacturer"]})}


def projects(records) -> dict:
    """{projects, turbines} from the database's rows."""
    groups = defaultdict(list)
    for r in records:
        if r["Project Name"]:
            groups[(r["Province_Territory"], r["Project Name"])].append(r)
    assert groups, "no turbines"
    out = sorted((project(rows) for rows in groups.values()), key=lambda p: -(p["mw"] or 0))
    index = {(p["province"], p["name"]): i for i, p in enumerate(out)}
    turbines = [[round(float(r["Latitude"]), 5), round(float(r["Longitude"]), 5),
                 num(r["Turbine Rated Capacity (kW)"]), i]
                for key, i in index.items() for r in groups[key]]
    return {"projects": out, "turbines": turbines}


class WindTurbines(Source):
    info = SourceInfo(
        id="wind_turbines",
        title="Canadian Wind Turbine Database",
        publisher="Natural Resources Canada",
        homepage="https://open.canada.ca/data/en/dataset/79fdad93-9025-49ad-ba16-c26d718cc070",
        license="Open Government Licence – Canada",
        license_url="https://open.canada.ca/en/open-government-licence-canada",
        attribution="Contains information licensed under the Open Government Licence – Canada. "
        "Canadian Wind Turbine Database, Natural Resources Canada.",
        description="Every utility wind turbine in Canada with its project, rated capacity, "
        "commissioning year and position. Project capacity is the nameplate figure NRCan "
        "gathered from public information; it can differ from the sum of the turbines.",
        used_for=["Wind-farm resources"],
    )

    def fetch(self, force=False):
        self.download(URL, FILE, force=force, expect_binary=True)

    def process(self):
        out = projects(xlsx_records(self.raw_dir / FILE, "Province_Territory"))
        last = max(p["years"][1] for p in out["projects"] if p["years"])
        with zipfile.ZipFile(self.raw_dir / FILE) as z:
            core = z.read("docProps/core.xml").decode("utf-8")
        saved = re.search(r"<dcterms:modified[^>]*>(\d{4}-\d{2}-\d{2})", core).group(1)
        print(f"    {len(out['projects'])} projects, {len(out['turbines'])} turbines, "
              f"commissioned up to {last}")
        return {"vintage": f"Canadian Wind Turbine Database, file saved {saved}, "
                f"commissioning up to {last}", "_files": [FILE],
                "as_of": {"saved": saved, "last_commissioned": last}, **out}

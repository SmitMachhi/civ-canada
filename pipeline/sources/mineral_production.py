"""Table 16-10-0022-01: production of metallic, non-metallic, aggregates, clay and refractory
minerals in quantities, annual. Kept: the latest year, for Canada and each province and
territory (the Atlantic and Prairies region rows are dropped), every commodity.

The table lists each commodity twice, once in its physical unit ("Gold, recoverable
(kilograms)") and once in thousands of dollars ("Gold, recoverable (thousands of dollars)").
The commodity name is the product name without its last bracket, whitespace collapsed; the
two halves are joined on it. Per commodity: `produced` and `shipped` ("Quantity produced",
"Quantity shipped", in `unit`, the table's UOM) and `value` ("Value of shipments", thousands
of dollars, unmultiplied). The value is of shipments, not of production. Some commodities have
only one half (group totals have no quantity; "Potash, potassium oxide (K2O)" has no value):
the missing half is null.

The latest year is preliminary: SYMBOL "p" is kept on each figure. An empty value or a status
"x" (suppressed), ".." (not available), "..." or "F" is null, never 0; the status is kept.

`parent` is the commodity's parent in the table's metadata (Parent Member ID), as a commodity id,
or null for the grand total: groups nest commodities, and some commodities nest parts.

Interim:
    {"year": "2025", "commodities": [{"id": slug, "name": str, "unit": str|null,
                                      "parent": slug|null}],
     "nation": {id: cell}, "provinces": {pruid: {id: cell}}}      # all 13 pruids
where cell = {"produced", "shipped", "value": figure|null}
and figure = {"value": int|null, "status": str, "symbol": str}.
"""

import csv
import io
import re
import zipfile

from ..core.source import Source, SourceInfo

URL = "https://www150.statcan.gc.ca/n1/tbl/csv/16100022-eng.zip"
FILE = "16100022-eng.zip"
MEMBER = "16100022.csv"
META = "16100022_MetaData.csv"
NULL = {"x", "..", "...", "F"}
FIELDS = {"Quantity produced": "produced", "Quantity shipped": "shipped",
          "Value of shipments": "value"}
DOLLARS = "Thousands of dollars"


def commodity(product: str) -> str:
    """'Soapstone, pyrophyllite and talc  (thousands of dollars)' -> its commodity name."""
    return " ".join(re.sub(r"\s*\([^()]*\)\s*$", "", product).split())


def slug(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "_", name.lower()).strip("_")


def geo_key(dguid: str) -> str | None:
    """"nation", a pruid, or None for the Atlantic and Prairies region rows."""
    if dguid == "2021A000011124":
        return "nation"
    if len(dguid) == 11:  # 2021A0002<pruid>
        return dguid[-2:]
    assert len(dguid) == 10, dguid  # 2021A0001<region>
    return None


def parents(meta_rows) -> dict:
    """Commodity name -> its parent commodity's slug (None at the top), from the Products
    dimension (id 2) of the table's metadata: the publisher's own nesting (groups over
    commodities, a commodity over its parts, potash K2O under potash MOP)."""
    rows = [r for r in meta_rows if len(r) > 4 and r[0] == "2" and r[3].isdigit()]
    by_id = {r[3]: commodity(r[1]) for r in rows}
    return {commodity(r[1]): slug(by_id[r[4]]) if r[4] else None for r in rows}


def minerals(rows, parent: dict | None = None) -> dict:
    """{year, commodities, nation, provinces} from 16-10-0022 rows (dicts), latest year;
    `parent` (from parents()) names each commodity's parent."""
    rows = [r for r in rows if r["Variables"] in FIELDS]
    year = max(r["REF_DATE"] for r in rows)
    names, geos = {}, {}
    for r in rows:
        key = geo_key(r["DGUID"])
        if r["REF_DATE"] != year or key is None:
            continue
        name, field = commodity(r["Products"]), FIELDS[r["Variables"]]
        cid = slug(name)
        entry = names.setdefault(cid, {"id": cid, "name": name, "unit": None,
                                       "parent": (parent or {}).get(name)})
        if field == "value":
            assert r["UOM"] == DOLLARS, r
        else:
            assert entry["unit"] in (None, r["UOM"]), (entry, r["UOM"])
            entry["unit"] = r["UOM"]
        cell = geos.setdefault(key, {}).setdefault(cid, dict.fromkeys(FIELDS.values()))
        assert cell[field] is None, (key, name, field)
        null = r["VALUE"] == "" or r["STATUS"] in NULL
        cell[field] = {"value": None if null else int(r["VALUE"]), "status": r["STATUS"],
                       "symbol": r["SYMBOL"]}
    nation = geos.pop("nation")
    return {"year": year, "commodities": list(names.values()), "nation": nation,
            "provinces": dict(sorted(geos.items()))}


class MineralProduction(Source):
    info = SourceInfo(
        id="mineral_production",
        title="Production of metallic, non-metallic, aggregates, clay and refractory minerals "
        "in quantities, annual (Table 16-10-0022-01)",
        publisher="Statistics Canada",
        homepage="https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=1610002201",
        license="Statistics Canada Open Licence",
        license_url="https://www.statcan.gc.ca/en/terms-conditions/open-licence",
        attribution="Adapted from Statistics Canada, Table 16-10-0022-01 Production of "
        "metallic, non-metallic, aggregates, clay and refractory minerals in quantities, "
        "annual. This does not constitute an endorsement by Statistics Canada of this product.",
        description="Quantity produced, quantity shipped and value of shipments of each "
        "mineral commodity in each province and territory, latest year (preliminary). Many "
        "figures are suppressed for confidentiality.",
        used_for=["Mineral production by province"],
    )

    def fetch(self, force=False):
        self.download(URL, FILE, force=force)

    def process(self):
        with zipfile.ZipFile(self.raw_dir / FILE) as z:
            meta = csv.reader(io.StringIO(z.read(META).decode("utf-8-sig")))
            nest = parents(meta)
            with z.open(MEMBER) as f:
                out = minerals(csv.DictReader(io.TextIOWrapper(f, encoding="utf-8-sig",
                                                               newline="")), nest)
        assert len(out["provinces"]) == 13, sorted(out["provinces"])
        return {"vintage": f"Mineral production {out['year']}", "_files": [FILE], **out}

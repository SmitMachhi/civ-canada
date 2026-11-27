"""resources.json builder helpers and its check() on tiny synthetic inputs."""

import json
import tempfile
import unittest
from pathlib import Path

from pipeline.build import energy, resource_check, resource_mines, resource_place, resource_power
from pipeline.build.resource_types import RULES, TYPES, mine_type
from pipeline.core.hexgrid import HexGrid

PROJ = {"min_x": 0, "max_y": 0, "margin": 50, "lat1": 50, "lat2": 70, "lat0": 40, "lon0": -96}
GRID = {"radius": 25, "cols": 6, "rows": 6}


def world(water=()):
    owner = [0 if c % 6 < 3 else 1 for c in range(36)]
    for c in water:
        owner[c] = -1
    return {"projection": PROJ, "grid": GRID, "owner": owner, "provinces": ["24", "35"]}


def placer(water=()):
    return resource_place.Placer(world(water), {"24": "Quebec", "35": "Ontario"})


class StubPlace:
    """Every site lands on cell 7 at (60, 40), province by name."""
    owner = [0] * 36
    grid = HexGrid(**GRID)

    def __call__(self, lon, lat, province, offshore=False):
        return 60.0, 40.0, 7

    def pruid(self, province):
        return {"Québec": "24", "Quebec": "24", "Ontario": "35"}[province]


def plant(name, primary, mw, fuels, province="Québec"):
    return {"name": name, "primary": primary, "mw": mw, "fuels": fuels, "province": province,
            "lat": 40, "lon": -96, "operator": "Op", "owner": None, "city": "Town",
            "period": "2017-08"}


class PlacerTest(unittest.TestCase):
    def test_accents_fold_and_land_cell(self):
        place = placer()
        self.assertEqual(place.pruid("Québec"), "24")
        x, y, cell = place(-96, 40, "Quebec")
        self.assertEqual(HexGrid(**GRID).cell_at(x, y), cell)

    def test_water_point_snaps_to_land_within_three_rings(self):
        x, y = resource_place.MapProjection(**PROJ)(-96, 40)
        cell = HexGrid(**GRID).cell_at(x, y)
        self.assertNotEqual(placer(water=[cell])(-96, 40, "Quebec")[2], cell)

    def test_far_offshore_field_keeps_its_water_cell(self):
        x, y = resource_place.MapProjection(**PROJ)(-96, 40)
        cell = HexGrid(**GRID).cell_at(x, y)
        place = placer(water=range(35))
        self.assertEqual(place(-96, 40, "Quebec", offshore=True)[2], cell)
        self.assertEqual(place(-96, 40, "Quebec")[2], -1)

    def test_beyond_the_frame_only_for_offshore_fields(self):
        place = placer()
        x, y, cell = place(-60, 40, "Quebec", offshore=True)
        self.assertEqual(place.owner[cell], 0)
        with self.assertRaises(AssertionError):
            place(-60, 40, "Quebec")


class PowerTest(unittest.TestCase):
    def test_plants_skip_small_wind_and_solar(self):
        nacei = {"plants": [plant("Big", "Hydroelectric", 300, {"hydroelectric": 300}),
                            plant("Small", "Hydroelectric", 99, {"hydroelectric": 99}),
                            plant("Gust", "Wind", 200, {"wind": 200}),
                            plant("Sun", "Solar", 150, {"solar": 150})]}
        items, dropped = resource_power.plants(nacei, StubPlace())
        self.assertEqual([(i["name"], i["type"], i["value"]) for i in items],
                         [("Big", "hydro", 300)])
        self.assertEqual(items[0]["province"], "24")
        self.assertIn("2017-08", items[0]["vintage"])

    def test_wind_mw_of_a_plant_is_left_out(self):
        nacei = {"plants": [plant("Mix", "Natural Gas", 150, {"natural_gas": 100, "wind": 50})]}
        (item,), _ = resource_power.plants(nacei, StubPlace())
        self.assertEqual(item["value"], 100)

    def test_wind_projects_sum_per_cell_once_each(self):
        proj = {"province": "Ontario", "lat": 40, "lon": -96, "turbines": 10,
                "years": [2014, 2015], "manufacturers": ["Vestas"]}
        turbines = {"as_of": {"saved": "2026-02-05"},
                    "projects": [dict(proj, name="A", mw=60), dict(proj, name="B", mw=50)]}
        (item,), lost = resource_power.wind(turbines, StubPlace())
        self.assertEqual((item["name"], item["value"], lost), ("A (+1)", 110, 0))
        self.assertIn("2014 to 2015", item["vintage"])
        turbines["projects"].pop()
        self.assertEqual(resource_power.wind(turbines, StubPlace())[0], [])

    def test_solar_counts_every_plant_in_the_cell(self):
        nacei = {"plants": [plant("S1", "Solar", 60, {"solar": 60}),
                            plant("S2", "Solar", 50, {"solar": 50})]}
        (item,) = resource_power.solar(nacei, StubPlace())
        self.assertEqual((item["type"], item["value"]), ("solar", 110))


class MapSitesTest(unittest.TestCase):
    def test_mixed_class_goes_to_the_group_named_first(self):
        self.assertEqual(mine_type("Base metals and precious metals"), "base_metals")
        self.assertEqual(mine_type("Precious metals and Base metals"), "precious_metals")

    def test_mines_and_fields_are_unranked(self):
        m900 = {"edition": "75th edition, 2025",
                "mines": [{"name": "Raglan", "product": "Base metals", "commodities": ["Nickel"],
                           "facility": None, "owner": "Glencore", "city": None,
                           "province": "Quebec", "lat": 40, "lon": -96}],
                "fields": [{"name": "Hibernia", "product": "Oil", "kind": "OIL",
                            "province": "Quebec", "lat": 40, "lon": -96}]}
        (mine,), lost = resource_mines.mines(m900, StubPlace())
        (field,), offshore = resource_mines.fields(m900, StubPlace())
        self.assertEqual((mine["type"], mine["value"], lost), ("base_metals", None, []))
        self.assertEqual((field["type"], field["value"], offshore), ("oil_field", None, 0))
        self.assertEqual(mine["vintage"], "Map 900A, 75th edition, 2025")
        self.assertNotIn("_coast", field)


def item(type_, value, province="24", cell=7):
    return {"type": type_, "name": "Site", "x": 60.0, "y": 40.0, "cell": cell, "value": value,
            "detail": "", "province": province, "cma": None, "vintage": "2017"}


class SummaryTest(unittest.TestCase):
    def test_sums_mw_and_counts_unranked(self):
        types = [t for t in TYPES if t["id"] in ("hydro", "iron")]
        s = resource_place.summarize([item("hydro", 300), item("hydro", 200, "35"),
                                      item("iron", None)], types)
        self.assertEqual(s["national"]["hydro"], {"count": 2, "value": 500, "unit": "MW"})
        self.assertEqual(s["national"]["iron"], {"count": 1, "value": None, "unit": None})
        self.assertEqual(set(s["provinces"]), {"24", "35"})

    def test_energy_counts_every_plant_and_null_where_none(self):
        nacei = {"plants": [plant("Big", "Hydroelectric", 300, {"hydroelectric": 300}),
                            plant("Small", "Hydroelectric", 12.5, {"hydroelectric": 12.5}),
                            plant("Mix", "Wind", 9, {"wind": 6, "petroleum": 3})]}
        turbines = {"projects": [{"name": "W", "province": "Quebec", "mw": 50.0}]}
        e = energy.energy_by_province(nacei, turbines, {"24": "Québec", "62": "Nunavut"},
                                      ["24", "62"])
        q = e["24"]
        self.assertEqual((q["total"], q["by_type"]["hydro"], q["plants"]["hydro"]),
                         (365.5, 312.5, 2))
        self.assertEqual((q["by_type"]["wind"], q["plants"]["wind"]), (50.0, 1))
        self.assertEqual((q["by_type"]["oil_plant"], q["by_type"]["nuclear"]), (3, 0))
        self.assertIsNone(e["62"])

def dataset(items):
    types = [t for t in TYPES if t["id"] in {i["type"] for i in items}]
    doc = {"version": 1, "vintage": {}, "sources": [], "rules": RULES,
           "inputs": {"mines": sum(i["type"] == "iron" for i in items),
                      "fields": sum(i["type"] == "oil_field" for i in items)},
           "types": types, "items": items, "summary": None}
    try:
        doc["summary"] = resource_place.summarize(items, types)
    except TypeError:  # a null MW value: the item check fails first
        pass
    w = {"owner": world(water=[8])["owner"], "provinces": [{"pruid": "24"}, {"pruid": "35"}]}
    return {"resources.json": doc, "world.json": w, "cities.json": []}


def run(files):
    with tempfile.TemporaryDirectory() as tmp:
        for name, doc in files.items():
            (Path(tmp) / name).write_text(json.dumps(doc), encoding="utf-8")
        return resource_check.check_resources(tmp)


class CheckTest(unittest.TestCase):
    def levels(self, files):
        return [lv for lv, _ in run(files)]

    def test_good_file_passes_and_missing_file_is_a_note(self):
        self.assertNotIn("FAIL", self.levels(dataset([item("hydro", 300), item("iron", None),
                                                      item("oil_field", None, cell=8)])))
        self.assertEqual(self.levels({}), ["NOTE"])

    def test_bad_files_fail(self):
        cases = {
            "zero for unknown": [item("iron", 0)],
            "unranked MW type": [item("hydro", None)],
            "mine on water": [item("iron", None, cell=8)],
            "unknown province": [item("hydro", 5, province="99")],
        }
        for name, items in cases.items():
            with self.subTest(name):
                self.assertIn("FAIL", self.levels(dataset(items)))
        files = dataset([item("iron", None)])
        files["resources.json"]["inputs"]["mines"] = 2
        self.assertIn("FAIL", self.levels(files))
        files = dataset([item("hydro", 300)])
        files["resources.json"]["summary"]["national"]["hydro"]["value"] = 1
        self.assertIn("FAIL", self.levels(files))


if __name__ == "__main__":
    unittest.main()

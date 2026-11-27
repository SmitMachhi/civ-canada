"""wonders.json builder helpers and its check() on tiny synthetic inputs."""

import json
import tempfile
import unittest
from pathlib import Path

from pipeline.build import wonder_check, wonder_parks, wonder_univ
from pipeline.build.resource_place import Placer
from pipeline.build.wonder_rules import norm, rules

PROJ = {"min_x": 0, "max_y": 0, "margin": 50, "lat1": 50, "lat2": 70, "lat0": 40, "lon0": -96}
GRID = {"radius": 25, "cols": 6, "rows": 6}
NAMES = {"24": "Quebec", "35": "Ontario"}
YEARS = {"parks": "2025-26", "nserc": "FY2025", "sshrc": "FY2024", "cihr": "2025-26"}


def placer():
    owner = [0 if c % 6 < 3 else 1 for c in range(36)]
    return Placer({"projection": PROJ, "grid": GRID, "owner": owner,
                   "provinces": ["24", "35"]}, NAMES)


def lonlat(place, cell):
    """A lon/lat inside `cell` (inverse by search over a small lattice)."""
    for lon in [-96 + k * 0.05 for k in range(-60, 61)]:
        for lat in [40 + k * 0.05 for k in range(-40, 41)]:
            if place.grid.cell_at(*place.proj(lon, lat)) == cell:
                return lon, lat
    raise AssertionError(cell)


class NameTest(unittest.TestCase):
    def test_name_rule(self):
        self.assertEqual(norm("The University of British Columbia"),
                         "university of british columbia")
        self.assertEqual(norm("Université de Montréal / University of Montreal"),
                         "universite de montreal")
        self.assertEqual(norm("Western University (Ontario)"), "western university")
        self.assertEqual(norm("A & B"), "a and b")


class UniversityTest(unittest.TestCase):
    def docs(self, place):
        lon, lat = lonlat(place, 7)
        lon2, lat2 = lonlat(place, 22)
        inst = lambda name, amt, **k: {"name": name, "pruid": "24", "amount_cad": amt, **k}
        return {
            "nserc_awards": {"institutions": [inst("Big U", 100), inst("Two Campus U", 90),
                                              inst("Abroad", 999, pruid=None)]},
            "sshrc_awards": {"institutions": [inst("The Big U", 0, by_program={
                "Insight Grants": 10, "Research Support Fund": 500})]},
            "cihr_awards": {"institutions": [inst("Big Hospital", 80)]},
            "psis_enrolment": {"year": "2024/2025", "institutions": [
                {"name": "Big U", "total": 5000}, {"name": "Two Campus U", "total": None}]},
            "odef_postsecondary": {"facilities": [
                {"name": "Big U (Main)", "lat": lat, "lon": lon, "pruid": "24"},
                {"name": "Two Campus U", "lat": lat, "lon": lon, "pruid": "24"},
                {"name": "Two Campus U", "lat": lat2, "lon": lon2, "pruid": "24"}]},
            "bc_postsecondary": {"locations": []}}

    def test_rank_exclusions_placement_and_unmatched(self):
        place = placer()
        out, unplaced, unmatched, joins = wonder_univ.universities(self.docs(place), place,
                                                                   YEARS)
        self.assertEqual([w["name"] for w in out], ["Big U"])
        big = out[0]["metrics"]
        self.assertEqual((big["awards_cad"], big["sshrc_cad"], big["enrolment"]), (110, 10, 5000))
        self.assertEqual(out[0]["cell"], 7)
        self.assertEqual(unplaced[0]["name"], "Two Campus U")
        self.assertIn("2 hexes", unplaced[0]["reason"])
        self.assertEqual([u["name"] for u in unmatched], ["Big Hospital"])


class ParksTest(unittest.TestCase):
    def test_ranks_skip_unplaced_and_unreported(self):
        place = placer()
        lon, lat = lonlat(place, 8)
        ring = [[lon - 0.4, lat - 0.3], [lon + 0.4, lat - 0.3], [lon + 0.4, lat + 0.3],
                [lon - 0.4, lat + 0.3]]
        outlines = {1: {"baid": 1, "type": "National Park", "area_km2": 50.0, "rings": [ring]}}
        props = {"fort x": {"lat": lat, "lon": lon, "pruid": "24", "land_ha": 1.0}}
        row = lambda name, key, visits, baid=None, status=None: {
            "name": name, "key": key, "visits": visits, "parts": [key], "baids": [baid],
            "status": status}
        att = {"fiscal_year": "2025-26", "places": [
            row("Big National Park", "big", 900, baid=1), row("A & B Parks", "a b", 800),
            row("Fort X National Historic Site", "fort x", 700), row("Closed", "c", None,
                                                                    status="TC")]}
        out, unplaced, not_reported, lost = wonder_parks.parks(att, outlines, props, place,
                                                              NAMES)
        self.assertEqual([(w["rule"], w["rank"], w["short"]) for w in out],
                         [("national_park", 1, "Big"), ("landmark", 1, "Fort X")])
        self.assertEqual(out[0]["cells"] and out[0]["cell"] in out[0]["cells"], True)
        self.assertEqual(unplaced[0]["name"], "A & B Parks")
        self.assertEqual(not_reported, [{"name": "Closed", "status": "TC"}])

    def test_outline_lands_in_the_province_its_property_row_names(self):
        place = placer()
        lon, lat = lonlat(place, 8)  # column 2: Quebec; column 3 is Ontario
        ring = [[lon - 0.1, lat - 0.1], [lon + 0.1, lat - 0.1], [lon + 0.1, lat + 0.1],
                [lon - 0.1, lat + 0.1]]
        outlines = {1: {"baid": 1, "type": "National Park", "area_km2": 5.0, "rings": [ring]}}
        props = {"big": {"lat": lat, "lon": lon, "pruid": "35", "land_ha": 1.0}}
        att = {"fiscal_year": "2025-26", "places": [
            {"name": "Big National Park", "key": "big", "visits": 9, "parts": ["big"],
             "baids": [1], "status": None}]}
        out, _, _, _ = wonder_parks.parks(att, outlines, props, place, NAMES)
        self.assertEqual(out[0]["province"], "35")
        self.assertEqual(place.owner[out[0]["cell"]], 1)

    def test_combined_row_is_one_park_over_all_its_parts(self):
        place = placer()
        square = lambda lon, lat, d: [[lon - d, lat - d], [lon + d, lat - d], [lon + d, lat + d],
                                      [lon - d, lat + d]]
        (a, b), (c, d) = lonlat(place, 8), lonlat(place, 26)
        outlines = {1: {"baid": 1, "type": "National Park", "area_km2": 50.0,
                        "rings": [square(a, b, 0.5)]},
                    2: {"baid": 2, "type": "National Park", "area_km2": 10.0,
                        "rings": [square(c, d, 0.3)]}}
        att = {"fiscal_year": "2025-26", "places": [
            {"name": "A & B National Parks", "key": "a b national parks", "visits": 9,
             "parts": ["a national park", "b national park"], "baids": [1, 2], "status": None}]}
        out, unplaced, _, lost = wonder_parks.parks(att, outlines, {}, place, NAMES)
        self.assertEqual((len(out), unplaced, lost), (1, [], []))
        self.assertEqual((out[0]["rule"], out[0]["metrics"]["area_km2"]), ("national_park", 60.0))
        self.assertEqual(out[0]["cell"], 8)
        one = [wonder_parks.outline_place(o, place.proj, place.grid, place.owner)["cells"] or []
               for o in outlines.values()]
        self.assertEqual(sorted(out[0]["cells"]), sorted(one[0] + one[1]))
        self.assertTrue(one[0] and one[1])


def dataset(**edit):
    item = {"id": "a", "name": "A", "short": "A", "kind": "natural", "rule": "national_park",
            "rank": 1, "metrics": {"visits": 10}, "x": 1.0, "y": 1.0, "cell": 0, "cells": [0],
            "province": "24", "division": "2401", "cma": None, "placed_by": "outline",
            "point_name": "A"}
    item.update(edit)
    doc = {"version": 1, "vintage": {}, "sources": [], "rules": rules(YEARS), "wonders": [item],
           "unplaced": [], "not_reported": [], "unmatched": [], "unmatched_places": [],
           "name_joins": []}
    w = {"owner": [0, -1], "provinces": [{"pruid": "24"}]}
    return {"wonders.json": doc, "world.json": w, "cities.json": []}


def run_check(files):
    with tempfile.TemporaryDirectory() as d:
        for name, doc in files.items():
            Path(d, name).write_text(json.dumps(doc), encoding="utf-8")
        return {lvl for lvl, _ in wonder_check.check_wonders(d)}


class CheckTest(unittest.TestCase):
    def test_valid_passes_and_violations_fail(self):
        self.assertEqual(run_check(dataset()), {"PASS", "NOTE"})
        for edit in ({"kind": "university"}, {"cells": [1]}, {"rule": "landmark",
                     "kind": "monument"}, {"metrics": {"visits": 0}}, {"division": "3501"}):
            self.assertIn("FAIL", run_check(dataset(**edit)), edit)

    def test_cell_outside_its_stated_province_fails(self):
        files = dataset(cell=1, cells=None, rule="landmark", kind="monument")
        files["world.json"] = {"owner": [0, 1], "provinces": [{"pruid": "24"}, {"pruid": "59"}]}
        self.assertIn("FAIL", run_check(files))
        files["wonders.json"]["wonders"][0].update(province="59", division="5939")
        self.assertNotIn("FAIL", run_check(files))

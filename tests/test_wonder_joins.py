"""wonder_names bracket joins and the unmatched-above-the-line check on tiny synthetic inputs."""

import json
import tempfile
import unittest
from pathlib import Path

from pipeline.build import wonder_check, wonder_univ
from pipeline.build.resource_place import Placer
from pipeline.build.wonder_names import bracket_key, name_joins
from pipeline.build.wonder_rules import rules
from pipeline.build.wonder_unmatched import distinctive_words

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


class BracketKeyTest(unittest.TestCase):
    def test_bracket_key(self):
        self.assertEqual(bracket_key("A U (The B U)"), "b u")
        self.assertEqual(bracket_key("A U (Ontario)"), "ontario")
        self.assertIsNone(bracket_key("A U"))


class JoinTest(unittest.TestCase):
    def docs(self, place):
        lon, lat = lonlat(place, 7)
        inst = lambda name, amt, **k: {"name": name, "pruid": "24", "amount_cad": amt, **k}
        return {
            "nserc_awards": {"institutions": [inst("The B U", 100)]},
            "sshrc_awards": {"institutions": [inst("A U (The B U)", 0, by_program={
                "Insight Grants": 20})]},
            "cihr_awards": {"institutions": [inst("A U (Ontario)", 30)]},
            "psis_enrolment": {"year": "2024/2025", "institutions": [
                {"name": "A U", "total": 5000}]},
            "odef_postsecondary": {"facilities": [
                {"name": "A U", "lat": lat, "lon": lon, "pruid": "24"}]},
            "bc_postsecondary": {"locations": []}}

    def test_split_joins_into_one_wonder(self):
        place = placer()
        out, unplaced, unmatched, joins = wonder_univ.universities(self.docs(place), place,
                                                                   YEARS)
        self.assertEqual([w["name"] for w in out], ["A U"])
        self.assertEqual(out[0]["id"], "univ-a-u")
        big = out[0]["metrics"]
        self.assertEqual((big["awards_cad"], big["nserc_cad"], big["sshrc_cad"],
                          big["cihr_cad"], big["enrolment"]), (150, 100, 20, 30, 5000))
        self.assertEqual(unplaced, [])
        self.assertEqual(unmatched, [])
        self.assertEqual(joins, [{"council": "sshrc", "name": "A U (The B U)",
                                  "joins": [{"council": "nserc", "name": "The B U"}]}])

    def test_same_council_bracket_never_joins(self):
        groups, joins = name_joins([("sshrc", "A U (The B U)", "24"),
                                    ("sshrc", "The B U", "24")])
        self.assertEqual(groups["a u"], ("a u",))
        self.assertEqual(groups["b u"], ("b u",))
        self.assertEqual(joins, [])

    def test_different_pruids_never_join(self):
        groups, joins = name_joins([("sshrc", "A U (The B U)", "24"),
                                    ("nserc", "The B U", "35")])
        self.assertEqual(groups["a u"], ("a u",))
        self.assertEqual(groups["b u"], ("b u",))
        self.assertEqual(joins, [])


def urow(name, total, kind=None, city=None, province="24", words=("split",)):
    return {"name": name, "nserc_cad": total, "sshrc_cad": 0, "cihr_cad": 0, "type": kind,
            "postsecondary": None if kind is None else kind == "University", "city": city,
            "province": province, "words": list(words)}


def univ_doc(total, rows=None):
    item = {"id": "univ-a-u", "name": "A U", "short": "A U", "kind": "university",
            "rule": "research_university", "rank": 1,
            "metrics": {"awards_cad": 1000, "nserc_cad": 1000, "sshrc_cad": 0, "cihr_cad": 0},
            "x": 1.0, "y": 1.0, "cell": 0, "cells": None, "province": "24",
            "division": "2401", "cma": None, "placed_by": "ODEF", "point_name": "A U"}
    unplaced = [{"rule": "research_university", "name": f"U {i}", "rank": i + 2,
                 "awards_cad": 900, "reason": "no point"} for i in range(19)]
    return {"version": 1, "vintage": {}, "sources": [], "rules": rules(YEARS),
            "wonders": [item], "unplaced": unplaced, "not_reported": [],
            "unmatched": rows if rows is not None else [urow("Split U", total)],
            "unmatched_places": [], "name_joins": []}


def run_check(doc, world):
    files = {"wonders.json": doc, "world.json": world, "cities.json": []}
    with tempfile.TemporaryDirectory() as d:
        for name, payload in files.items():
            Path(d, name).write_text(json.dumps(payload), encoding="utf-8")
        return wonder_check.check_wonders(d)


class CheckTest(unittest.TestCase):
    def test_unmatched_above_the_line_fails(self):
        world = {"owner": [0, -1], "provinces": [{"pruid": "24"}]}
        fails = [m for lvl, m in run_check(univ_doc(900), world) if lvl == "FAIL"]
        self.assertTrue(any("several names" in m for m in fails))
        low = run_check(univ_doc(899), world)
        self.assertFalse(any("several names" in m for lvl, m in low if lvl == "FAIL"))
        self.assertTrue(any("Split U $899 ($1 short)" in m for lvl, m in low if lvl == "NOTE"))

    def test_unmatched_parts_of_one_institution_fail_together(self):
        world = {"owner": [0, -1], "provinces": [{"pruid": "24"}]}
        both = [urow("Split U North", 500, "University", "Laval"),
                urow("Split U South", 450, "University", "Laval")]
        fails = [m for lvl, m in run_check(univ_doc(0, both), world) if lvl == "FAIL"]
        self.assertTrue(any("Split U South" in m and "North" in m for m in fails), fails)
        accents = [urow("Split U North", 500, "University", "Montreal"),
                   urow("Split U South", 450, "University", "Montréal")]
        self.assertTrue([1 for lvl, _ in run_check(univ_doc(0, accents), world) if lvl == "FAIL"])
        apart = [both[0], urow("Split U South", 450, "University", "Gatineau")]
        self.assertFalse([1 for lvl, _ in run_check(univ_doc(0, apart), world) if lvl == "FAIL"])
        other = [both[0], urow("Split Clinic", 450, words=("clinic",))]
        self.assertFalse([1 for lvl, _ in run_check(univ_doc(0, other), world) if lvl == "FAIL"])

    def test_distinctive_words_are_rare_and_not_cities(self):
        names = [f"university of place {i}" for i in range(200)] + ["triumf", "laval biotech"]
        words = distinctive_words(names, ["Laval"])
        self.assertIn("triumf", words)
        self.assertIn("biotech", words)
        self.assertNotIn("university", words)
        self.assertNotIn("laval", words)
        self.assertNotIn("of", words)

    def test_a_hospital_is_set_aside_by_its_cihr_type(self):
        world = {"owner": [0, -1], "provinces": [{"pruid": "24"}]}
        out = run_check(univ_doc(0, [urow("Big Hospital", 5000, "Hospital")]), world)
        self.assertFalse([m for lvl, m in out if lvl == "FAIL"])
        self.assertTrue(any("{'Hospital': 1}" in m for lvl, m in out if lvl == "NOTE"))

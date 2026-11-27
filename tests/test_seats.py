"""Seats of government: point in province, nearest city of that province, the 13-seat check."""

import json
import tempfile
import unittest
from pathlib import Path

from pipeline.build import district_rule, seats

SQUARE = [[(0, 0), (10, 0), (10, 10), (0, 10)]]
PROVS = [{"pruid": "35", "rings": SQUARE},
         {"pruid": "24", "rings": [[(10, 0), (20, 0), (20, 10), (10, 10)]]}]


def proj(lon, lat):
    return lon, lat


class SeatsTest(unittest.TestCase):
    def test_point_takes_the_province_that_holds_it(self):
        self.assertEqual(seats.province_of(PROVS, 12, 5), "24")
        self.assertFalse(seats.inside(SQUARE, 11, 5))

    def test_nearest_city_of_that_province_not_across_the_border(self):
        cities = [{"id": "a", "name": "A", "x": 10.5, "y": 5, "provinces": ["24"],
                   "capital": False},
                  {"id": "b", "name": "B", "x": 3, "y": 5, "provinces": ["35"], "capital": True}]
        places = [{"name": "P", "lon": 9.9, "lat": 5, "featurecla": "Admin-1 capital"}]
        old = seats.SEAT_KM
        seats.SEAT_KM = 10
        try:
            self.assertEqual(seats.seats(cities, places, PROVS, proj), {"b": "35"})
        finally:
            seats.SEAT_KM = old

    def test_check_wants_one_seat_per_province(self):
        world = {"provinces": [{"pruid": "35"}, {"pruid": "24"}]}
        cities = [{"name": "T", "seat": "35", "provinces": ["35"], "capital": False},
                  {"name": "Q", "seat": "24", "provinces": ["24"], "capital": False},
                  {"name": "O", "seat": None, "provinces": ["35", "24"], "capital": True}]
        with tempfile.TemporaryDirectory() as d:
            Path(d, "world.json").write_text(json.dumps(world), encoding="utf-8")
            Path(d, "cities.json").write_text(json.dumps(cities), encoding="utf-8")
            self.assertEqual({lv for lv, _ in seats.check(d)}, {"PASS"})
            cities[1]["seat"] = "35"
            Path(d, "cities.json").write_text(json.dumps(cities), encoding="utf-8")
            self.assertIn("FAIL", {lv for lv, _ in seats.check(d)})

    def test_seat_of_government_label(self):
        best = {"id": "government_plaza", "sub": "912", "sub_lq": 9.0, "lq": 3.0, "share": 0.1,
                "strength": 10}
        self.assertEqual(district_rule.badge([best], False, True)["label"], "Seat of government")
        self.assertNotEqual(district_rule.badge([best], False, False)["label"],
                            "Seat of government")


if __name__ == "__main__":
    unittest.main()

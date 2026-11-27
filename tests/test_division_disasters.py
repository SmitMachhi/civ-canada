"""Disaster events per census division (division_disasters) on a tiny synthetic map."""

import unittest

from pipeline.build import division_disasters as dd

# Two divisions side by side: 1001 spans lon -80..-79, 1002 spans lon -79..-78 (lat 45..46).
RINGS = {"1001": [[[-80, 45], [-79, 45], [-79, 46], [-80, 46]]],
         "1002": [[[-79, 45], [-78, 45], [-78, 46], [-79, 46]]]}
PLACES = [{"name": "Saint-Élie", "lon": -79.5, "lat": 45.5},
          {"name": "Big Town", "lon": -78.5, "lat": 45.5}]


def event(place, point, start="1990-05-01"):
    return {"place": place, "point": point, "start": start, "group": "Natural",
            "category": "Disaster"}


class CountTest(unittest.TestCase):
    def run_counts(self, events):
        return dd.counts(events, PLACES, RINGS, ["1001", "1002"])

    def test_a_named_place_at_its_point_counts_where_the_point_is(self):
        out, s = self.run_counts([event("St-Elie QC", [-79.5, 45.5]),
                                  event("saint elie and Big Town", [-79.49, 45.51]),
                                  event("Big Town ON", [-78.5, 45.5], "2001-01-01")])
        # "St-Elie" is not the name "Saint-Élie"; the second names two places and counts once
        self.assertEqual(out, {"1001": 1, "1002": 1})
        self.assertEqual((s["counted"], s["left"]), (2, {"unnamed": 1}))
        self.assertEqual((s["first"], s["last"]), ("1990-05-01", "2001-01-01"))

    def test_regional_area_and_offshore_points_are_left_out(self):
        out, s = self.run_counts([event("Southern Ontario", [-79.5, 45.5]),
                                  event("Big Town", [-79.5, 45.5]),  # Big Town is ~78 km away
                                  event("Big Town", None),
                                  event("Big Town", [-60.0, 40.0])])
        self.assertEqual(out, {"1001": 0, "1002": 0})
        self.assertEqual(s["left"], {"unnamed": 2, "area": 1, "outside": 1})

    def test_describe_states_every_reason_and_the_window(self):
        _, s = self.run_counts([event("Big Town", [-78.5, 45.5]), event("x", None)])
        desc, note = dd.describe(s)
        self.assertIn("between 1990 and 1990-05-01", desc)
        self.assertIn("1 published as an area", desc)
        self.assertIn("not an estimate", desc)
        self.assertIn("1 of 2", note)


if __name__ == "__main__":
    unittest.main()

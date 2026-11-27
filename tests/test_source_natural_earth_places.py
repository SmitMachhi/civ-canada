"""natural_earth_places filter on real populated-places rows copied from the file (no network).

Each row is [name, featurecla, adm1name, adm0_a3, ne_id, [lon, lat]] from
ne_10m_populated_places_simple v5.1.2; the test builds GeoJSON features from them.
"""

import unittest

from pipeline.sources import natural_earth_places as nepl

CAPITALS = [
    ["Fredericton", "Admin-1 capital", "New Brunswick", "CAN", 1159148929,
     [-66.633308, 45.949998]],
    ["Iqaluit", "Admin-1 capital", "Nunavut", "CAN", 1159150241, [-68.500192, 63.750459]],
    ["Winnipeg", "Admin-1 capital", "Manitoba", "CAN", 1159151025, [-97.165992, 49.882987]],
    ["Regina", "Admin-1 capital", "Saskatchewan", "CAN", 1159151029, [-104.61701, 50.450033]],
    ["Victoria", "Admin-1 capital", "British Columbia", "CAN", 1159151039,
     [-123.350001, 48.433283]],
    ["Yellowknife", "Admin-1 capital", "Northwest Territories", "CAN", 1159151047,
     [-114.396981, 62.442014]],
    ["Whitehorse", "Admin-1 capital", "Yukon", "CAN", 1159151053, [-135.049984, 60.716719]],
    ["Ottawa", "Admin-0 capital", "Ontario", "CAN", 1159151059, [-75.701961, 45.418643]],
    ["Québec", "Admin-1 capital", "Québec", "CAN", 1159151065,
     [-71.24561, 46.839969]],
    ["Halifax", "Admin-1 capital", "Nova Scotia", "CAN", 1159151069, [-63.600004, 44.650025]],
    ["St. John's", "Admin-1 capital", "Newfoundland and Labrador", "CAN", 1159151071,
     [-52.681007, 47.584988]],
    ["Charlottetown", "Admin-1 capital", "Prince Edward Island", "CAN", 1159151075,
     [-63.131325, 46.249282]],
    ["Edmonton", "Admin-1 capital", "Alberta", "CAN", 1159151455, [-113.501928, 53.551971]],
    ["Toronto", "Admin-1 capital", "Ontario", "CAN", 1159151557, [-79.389459, 43.664645]],
]
OTHERS = [
    ["Albany", "Admin-1 capital", "New York", "USA", 1159147463, [-73.757553, 42.653744]],
    ["Ennadai", "Historic place", "Nunavut", "CAN", 1159148879, [-100.883336, 61.133283]],
    ["Calgary", "Populated place", "Alberta", "CAN", 1159151035, [-114.081944, 51.084938]],
]


def feature(name, cla, adm1, adm0, ne_id, point):
    return {"type": "Feature", "geometry": {"type": "Point", "coordinates": point},
            "properties": {"name": name, "featurecla": cla, "adm1name": adm1,
                           "adm0_a3": adm0, "ne_id": ne_id}}


class NaturalEarthPlacesTest(unittest.TestCase):
    def setUp(self):
        self.out = nepl.capitals([feature(*r) for r in OTHERS + CAPITALS])

    def test_thirteen_capitals_and_ottawa(self):
        self.assertEqual(len(self.out), 14)
        admin1 = [p for p in self.out if p["featurecla"] == "Admin-1 capital"]
        self.assertEqual(len({p["adm1name"] for p in admin1}), 13)
        self.assertEqual([p["name"] for p in self.out if p["featurecla"] == "Admin-0 capital"],
                         ["Ottawa"])

    def test_point_is_the_geometry(self):
        toronto = self.out[-1]
        self.assertEqual((toronto["lon"], toronto["lat"]), (-79.389459, 43.664645))
        self.assertEqual(self.out[8]["adm1name"], "Québec")


if __name__ == "__main__":
    unittest.main()

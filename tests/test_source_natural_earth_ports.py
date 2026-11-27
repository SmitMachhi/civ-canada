"""natural_earth_ports filter on real ne_10m_ports features copied from the file (no network)."""

import json
import unittest

from pipeline.sources import natural_earth_ports as nep

FEATURES = json.loads("""[
{"type": "Feature", "properties": {"scalerank": 8, "featurecla": "Port",
 "name": "Sint Nicolaas", "website": "www.rocargo.com/SanNicolas.html", "natlscale": 5,
 "ne_id": 1730087247}, "geometry": {"type": "Point", "coordinates": [-69.923557, 12.4375]}},
{"type": "Feature", "properties": {"scalerank": 8, "featurecla": "Port", "name": "Vancouver",
 "website": "www.portvanusa.com", "natlscale": 5, "ne_id": 1730087783},
 "geometry": {"type": "Point", "coordinates": [-122.703887, 45.634722]}},
{"type": "Feature", "properties": {"scalerank": 5, "featurecla": "Port", "name": "Halifax",
 "website": "www.portofhalifax.ca", "natlscale": 30, "ne_id": 1730089063},
 "geometry": {"type": "Point", "coordinates": [-63.574441, 44.656944]}},
{"type": "Feature", "properties": {"scalerank": 3, "featurecla": "Port", "name": "Vancouver",
 "website": "www.portmetrovancouver.com", "natlscale": 75, "ne_id": 1730089551},
 "geometry": {"type": "Point", "coordinates": [-123.071437, 49.297778]}},
{"type": "Feature", "properties": {"scalerank": 8, "featurecla": "Port", "name": "Chatham",
 "website": null, "natlscale": 5, "ne_id": 1730087291},
 "geometry": {"type": "Point", "coordinates": [-65.467727, 47.034444]}}
]""")


class NaturalEarthPortsTest(unittest.TestCase):
    def test_box_keeps_both_vancouvers_and_drops_far_ports(self):
        out = nep.ports(FEATURES)
        self.assertEqual([p["name"] for p in out],
                         ["Vancouver", "Halifax", "Vancouver", "Chatham"])
        self.assertEqual({p["ne_id"] for p in out if p["name"] == "Vancouver"},
                         {1730087783, 1730089551})

    def test_fields_as_published(self):
        halifax = nep.ports(FEATURES)[1]
        self.assertEqual(halifax, {"ne_id": 1730089063, "name": "Halifax", "lon": -63.574441,
                                   "lat": 44.656944, "scalerank": 5, "natlscale": 30,
                                   "website": "www.portofhalifax.ca"})
        self.assertIsNone(nep.ports(FEATURES)[3]["website"])


if __name__ == "__main__":
    unittest.main()

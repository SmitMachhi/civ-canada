"""parks_places geometry and parser on a tiny synthetic GeoJSON (no network)."""

import unittest

from pipeline.sources import parks_places as pp

SQUARE = [[-100.0, 50.0], [-99.0, 50.0], [-99.0, 51.0], [-100.0, 51.0], [-100.0, 50.0]]
HOLE = [[-99.8, 50.2], [-99.2, 50.2], [-99.2, 50.8], [-99.8, 50.8], [-99.8, 50.2]]


def feature(baid, name, geom):
    return {"type": "Feature", "geometry": geom,
            "properties": {"BAID": baid, "PLACE_TYPE_E": "National Park", "DESC_EN": name}}


class ParksPlacesTest(unittest.TestCase):
    def test_area_of_one_degree_square(self):
        area = pp.area_km2({"type": "Polygon", "coordinates": [SQUARE]})
        self.assertAlmostEqual(area, 111.2 * 71.5 * 0.995, delta=150)  # about 7,900 km²

    def test_hole_is_subtracted(self):
        full = pp.area_km2({"type": "Polygon", "coordinates": [SQUARE]})
        holed = pp.area_km2({"type": "MultiPolygon", "coordinates": [[SQUARE, HOLE]]})
        self.assertLess(holed, full * 0.7)

    def test_simplify_drops_collinear_points(self):
        line = [(0.0, 0.0), (0.5, 0.001), (1.0, 0.0), (1.0, 1.0)]
        self.assertEqual(pp.simplify(line, 0.01), [(0.0, 0.0), (1.0, 0.0), (1.0, 1.0)])

    def test_places_sorted_with_key(self):
        rows = pp.places([feature(2, "Banff National Park of Canada ",
                                  {"type": "Polygon", "coordinates": [SQUARE]}),
                          feature(1, "Tiny", {"type": "Polygon", "coordinates": [SQUARE[:4]]})])
        self.assertEqual([r["baid"] for r in rows], [1, 2])
        self.assertEqual(rows[1]["key"], "banff national park")
        self.assertEqual(len(rows[1]["rings"]), 1)


if __name__ == "__main__":
    unittest.main()

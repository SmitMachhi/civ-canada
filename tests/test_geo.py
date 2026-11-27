"""Map projection (spherical Albers, Canada parameters) and the EPSG:3979 Lambert conic."""

import math
import unittest

from pipeline.core.geo import CANADA_ALBERS, R_EARTH_KM, Albers, MapProjection, Shape
from pipeline.core.lcc import CANADA_LCC, GRS80, LambertConic


def parallel_scale(proj, lat, radius_at):
    """Projected length / true length of a short arc along the parallel `lat` at lon -96."""
    d = 1e-4
    (x0, y0), (x1, y1) = proj(-96.0, lat), proj(-96.0 + d, lat)
    return math.hypot(x1 - x0, y1 - y0) / (radius_at(lat) * math.radians(d))


class AlbersTest(unittest.TestCase):
    def test_origin_and_standard_parallels(self):
        a = Albers(**CANADA_ALBERS)
        x, y = a(-96, 40)
        self.assertAlmostEqual(x, 0, places=6)
        self.assertAlmostEqual(y, 0, places=6)
        sphere = lambda lat: R_EARTH_KM * math.cos(math.radians(lat))  # noqa: E731
        for lat in (50, 70):
            self.assertAlmostEqual(parallel_scale(a, lat, sphere), 1.0, places=5)
        self.assertAlmostEqual(parallel_scale(a, 83, sphere), 1.344, places=2)

    def test_inverse(self):
        a = Albers(**CANADA_ALBERS)
        for lon, lat in ((-141.0, 69.6), (-52.6, 47.5), (-62.3, 82.5)):
            back = a.inverse(*a(lon, lat))
            self.assertAlmostEqual(back[0], lon, places=6)
            self.assertAlmostEqual(back[1], lat, places=6)

    def test_map_projection_carries_its_parameters(self):
        p = MapProjection(-2309.0, 4802.2, 200.0, **CANADA_ALBERS)
        d = p.to_dict()
        self.assertEqual(sorted(d), sorted(["min_x", "max_y", "margin", *CANADA_ALBERS]))
        q = MapProjection(**d)
        self.assertEqual(q(-79.4, 43.7), p(-79.4, 43.7))
        x, y = p(-96, 40)
        self.assertAlmostEqual(x, 2309.0 + 200.0)
        self.assertAlmostEqual(y, 4802.2 + 200.0)
        lon, lat = p.inverse(*p(-123.1, 49.3))
        self.assertAlmostEqual(lon, -123.1, places=6)
        self.assertAlmostEqual(lat, 49.3, places=6)


class ShapeTest(unittest.TestCase):
    def test_banded_point_test_matches_the_plain_ray_cast(self):
        def star(cx, cy, r, n=40):
            rk = [r * (1 + 0.4 * (k % 2)) for k in range(n)]
            return [(cx + rk[k] * math.cos(2 * math.pi * k / n),
                     cy + rk[k] * math.sin(2 * math.pi * k / n)) for k in range(n)]

        rings = [star(0, 0, 50), star(0, 0, 20), star(200, 30, 15)]  # outer, hole, island

        def plain(x, y):
            inside = False
            for ring in rings:
                for (xj, yj), (xi, yi) in zip(ring[-1:] + ring[:-1], ring):
                    if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
                        inside = not inside
            return inside

        shape = Shape(rings, band=7.0)
        pts = [(x * 3.7 - 80, y * 2.9 - 75) for x in range(90) for y in range(50)]
        self.assertEqual([shape.contains(*p) for p in pts], [plain(*p) for p in pts])
        self.assertTrue(shape.contains(35, 0))
        self.assertFalse(shape.contains(0, 0))  # in the hole
        self.assertTrue(shape.contains(200, 30))


class LambertTest(unittest.TestCase):
    def test_epsg3979(self):
        lcc = LambertConic(**CANADA_LCC)
        x, y = lcc(-95, 49)
        self.assertAlmostEqual(x, 0, places=6)
        self.assertAlmostEqual(y, 0, places=6)
        a, inv_f = GRS80
        e2 = (2 - 1 / inv_f) / inv_f

        def ellipsoid(lat):  # radius of the parallel, metres
            s = math.sin(math.radians(lat))
            return a * math.cos(math.radians(lat)) / math.sqrt(1 - e2 * s * s)

        for lat in (49, 77):  # true scale on both standard parallels
            self.assertAlmostEqual(parallel_scale(lcc, lat, ellipsoid), 1.0, places=6)
        self.assertGreater(parallel_scale(lcc, 60, ellipsoid), 0.97)
        self.assertLess(parallel_scale(lcc, 60, ellipsoid), 1.0)
        east, _ = lcc(-79.4, 43.7)
        self.assertGreater(east, 1e6)  # Toronto is about 1,200 km east of the 95 W meridian


if __name__ == "__main__":
    unittest.main()

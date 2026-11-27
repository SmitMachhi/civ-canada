"""Ellipsoidal Lambert conformal conic (Snyder 1987, eqs. 15-1, 15-7..15-11), output in metres.

CANADA_LCC is EPSG:3979 (NAD83(CSRS) / Canada Atlas Lambert): GRS80, standard parallels 49 and
77, origin 49 N 95 W. Used to look up rasters such as the 2020 Land Cover of Canada.
"""

from __future__ import annotations

import math

CANADA_LCC = {"lat1": 49.0, "lat2": 77.0, "lat0": 49.0, "lon0": -95.0}
GRS80 = (6378137.0, 298.257222101)


class LambertConic:
    def __init__(self, lat1, lat2, lat0, lon0, a=GRS80[0], inv_f=GRS80[1]):
        f = 1 / inv_f
        self.a, self.e = a, math.sqrt(f * (2 - f))
        self.lon0 = math.radians(lon0)
        p1, p2, p0 = map(math.radians, (lat1, lat2, lat0))
        m1, m2 = self._m(p1), self._m(p2)
        t1, t2 = self._t(p1), self._t(p2)
        self.n = (math.log(m1) - math.log(m2)) / (math.log(t1) - math.log(t2))
        self.f = m1 / (self.n * t1**self.n)
        self.rho0 = a * self.f * self._t(p0) ** self.n

    def _m(self, phi: float) -> float:
        s = self.e * math.sin(phi)
        return math.cos(phi) / math.sqrt(1 - s * s)

    def _t(self, phi: float) -> float:
        s = self.e * math.sin(phi)
        return math.tan(math.pi / 4 - phi / 2) / ((1 - s) / (1 + s)) ** (self.e / 2)

    def __call__(self, lon: float, lat: float) -> tuple[float, float]:
        rho = self.a * self.f * self._t(math.radians(lat)) ** self.n
        theta = self.n * (math.radians(lon) - self.lon0)
        return rho * math.sin(theta), self.rho0 - rho * math.cos(theta)

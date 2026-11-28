"""Builder helpers of the core slice on tiny synthetic inputs: ownership, relief, land cover,
city rules, placement, ranks, economy, growth and the density spread."""

import unittest
from collections import Counter

from pipeline.build import centres, cities, city_ranks, growth, landcover, lenses, metros
from pipeline.build import ownership, placement, ranking
from pipeline.build import provinces, relief, residents, yields
from pipeline.core.geo import Shape
from pipeline.core.hexgrid import HexGrid
from pipeline.core.lcc import CANADA_LCC, LambertConic

FOREIGN, WATER = ownership.FOREIGN, ownership.WATER


class OwnershipTest(unittest.TestCase):
    def test_majority_of_seven_samples(self):
        land = ownership.classify([0, 0, 0, 0, "sea", "sea", "sea"], 10.0, 0.0)
        self.assertEqual(land, (0, ownership.LAND))
        foreign = ownership.classify([FOREIGN] * 4 + [0] * 3, 10.0, 0.0)
        self.assertEqual(foreign, (FOREIGN, ownership.LAND))
        # a tie between Canada and foreign land goes to Canada unless the centre is foreign
        tie = ownership.classify([0, 0, FOREIGN, FOREIGN, "sea", 1, FOREIGN], 5.0, 0.0)
        self.assertEqual(tie[0], 0)

    def test_tidal_bay_and_lake(self):
        bay = ownership.classify(["sea", 0, 0, 0, 0, "sea", "sea"], -3.0, 0.6)
        self.assertEqual(bay, (WATER, ownership.OCEAN))
        lake = ownership.classify(["lake", "lake", "sea", "sea", "lake", 0, 0], 300.0, 0.0)
        self.assertEqual(lake, (WATER, ownership.LAKE))

    def test_division_must_lie_in_the_owner_province(self):
        grid = HexGrid(25, 3, 1)
        owner = [0, 0, 1]

        class Idx:  # hex centres are 43.3 km apart: each hex's points fall in division = column
            def locate(self, x, y):
                return 0 if x < 22 else 1 if x < 65 else 2

        samples, _ = ownership.sample_divisions(grid, owner, Idx())
        division, borrowed = ownership.assign_divisions(
            grid, owner, samples, [{}] * 3, ["10", "11", "11"], ["10", "11"])
        self.assertEqual(division[2], 2)
        self.assertEqual(division[1], 0)  # its samples lie in province 11 only: it borrows cell 0's
        self.assertIn(1, borrowed)
        self.assertEqual(len(samples[0]), 7)


class ReliefTest(unittest.TestCase):
    def test_classes(self):
        self.assertEqual(relief.classify_relief(100, 20), relief.FLAT)
        self.assertEqual(relief.classify_relief(500, 100), relief.HILLS)
        self.assertEqual(relief.classify_relief(2400, 50), relief.MOUNTAINS)
        self.assertEqual(relief.classify_relief(2800, 50), relief.PEAKS)

    def test_valley_floor(self):
        self.assertTrue(relief.is_valley_floor([10, 12, 15, 20, 25, 30, 900, 1500, 2000, 2500]))
        self.assertFalse(relief.is_valley_floor([200, 500, 800, 1100, 1400, 1700, 2000, 2300]))
        self.assertFalse(relief.is_valley_floor([10, 20, 30]))


class LandCoverTest(unittest.TestCase):
    def test_dominant_cover(self):
        dom = landcover.dominant_cover
        self.assertEqual(dom(Counter({17: 30, 1: 70}), 100), 9)  # urban threshold first
        self.assertEqual(dom(Counter({1: 20, 2: 20, 5: 30, 11: 25}), 95), 2)  # needleleaf 1+2 wins
        self.assertEqual(dom(Counter({6: 40, 12: 30, 11: 20}), 90), 12)  # tundra 11+12 = 50
        self.assertEqual(dom(Counter({13: 10, 16: 10, 19: 15}), 35), 10)  # barren 13+16
        self.assertEqual(dom(Counter({8: 10, 10: 10}), 20), 4)  # tie: shrubland before grassland
        self.assertEqual(dom(Counter({18: 50}), 0), 0)
        self.assertNotIn(6, [c[0] for c in landcover.COVER])

    def test_cover_pass_reads_the_raster(self):
        grid = HexGrid(25, 1, 1)

        class Proj:
            def inverse(self, x, y):
                return -95.0, 49.0  # every lattice point at the EPSG:3979 origin

        lcc = LambertConic(**CANADA_LCC)
        x, y = lcc(-95.0, 49.0)
        raster = {"rows": ["AQ", "BS"], "legend": {"A": 0, "Q": 16, "B": 1, "S": 18}, "cols": 2,
                  "x0": x - 1000.0, "dx": 1000.0, "y0": y, "dy": -1000.0}
        cover, pct, empty = landcover.cover_pass(grid, Proj(), [0], raster)
        self.assertEqual(cover, [10])  # all samples fall on class 16, barren
        self.assertEqual(pct["forest"], [0])
        self.assertEqual(empty, [])


class MetroRulesTest(unittest.TestCase):
    AREA = {"cmauid": "305", "title": "Moncton", "csds": [
        {"csduid": "1307022", "name": "Moncton"}, {"csduid": "1307045", "name": "Moncton (Part)"},
        {"csduid": "1307052", "name": "Dieppe"}]}

    def test_principal_matches_the_first_name(self):
        pop = {"1307022": 1500, "1307045": 79470, "1307052": 28114}
        want = {"csduid": "1307045", "name": "Moncton"}
        self.assertEqual(metros.principal_csd(self.AREA, pop), want)
        none = {**self.AREA, "title": "Greater Moncton"}  # no name match: the largest member
        self.assertEqual(metros.principal_csd(none, pop)["csduid"], "1307045")
        no_pop = metros.principal_csd(self.AREA, {"1307022": 5, "1307045": None})
        self.assertEqual(no_pop["csduid"], "1307022")  # a null population is never picked

    def test_fill_gives_a_bare_province_its_largest_csd(self):
        pop = {"1307022": 1500, "6204003": 7429, "6205017": 2975, "6205099": None}
        names = {"6204003": "Iqaluit", "6205017": "Rankin Inlet"}
        got = metros.fill_areas(["13", "62"], [self.AREA], pop, names)
        self.assertEqual(got, [{"cmauid": "6204003", "title": "Iqaluit", "metro": False,
                                "dguid": "2021A00056204003",
                                "csds": [{"csduid": "6204003", "name": "Iqaluit"}]}])
        self.assertEqual(metros.fill_areas(["13"], [self.AREA], pop, names), [])

    def test_centre_moves_only_a_point_outside_every_centre(self):
        sq = lambda x, y, r: [(x - r, y - r), (x + r, y - r), (x + r, y + r), (x - r, y + r)]
        ident = lambda lon, lat: (lon, lat)
        rows = [{"pcuid": "0001", "name": "Big", "rings": [sq(50, 50, 2)]},
                {"pcuid": "0002", "name": "Small", "rings": [sq(20, 20, 1)]},
                {"pcuid": "0003", "name": "Outside", "rings": [sq(500, 500, 9)]}]
        prof = {"2021S05100001": {"1": 900}, "2021S05100002": {"1": 50},
                "2021S05100003": {"1": 1e6}}
        pcs = centres.centres(ident, rows, prof)
        shapes = {"001": Shape([sq(50, 50, 45)]), "002": Shape([sq(50, 50, 45)])}
        far, home = {"id": "001", "name": "Far", "x": 90.0, "y": 90.0}, {
            "id": "002", "name": "Home", "x": 20.5, "y": 20.0}
        log = centres.recentre([far, home], pcs, shapes)
        self.assertEqual((far["x"], far["y"]), (50.0, 50.0))  # the most populous centre inside
        self.assertEqual((home["x"], home["y"]), (20.5, 20.0))  # already in a centre: stays
        self.assertEqual(len(log), 1)

    def test_names(self):
        self.assertEqual(metros.display_names("Kitchener - Cambridge - Waterloo"),
                         ("Kitchener", "Kitchener - Cambridge - Waterloo"))
        self.assertEqual(metros.first_name("Ottawa / Gatineau"), "Ottawa")
        self.assertEqual(metros.normal("Lloydminster (Part)"), "Lloydminster")

    def test_point_takes_the_first_kind_and_refuses_ties(self):
        rows = [{"id": "A", "name": "X", "province": "Quebec", "code": "MUN1"},
                {"id": "B", "name": "X", "province": "Quebec", "code": "CITY"},
                {"id": "C", "name": "X", "province": "Ontario", "code": "TOWN"},
                {"id": "D", "name": "Y", "province": "Quebec", "code": "HAM"},
                {"id": "E", "name": "Y", "province": "Quebec", "code": "HAM"}]
        idx = metros.point_index(rows)
        self.assertEqual(metros.city_point(idx, "X", "Quebec")["id"], "B")
        with self.assertRaises(AssertionError):
            metros.city_point(idx, "Y", "Quebec")
        with self.assertRaises(AssertionError):
            metros.city_point(idx, "Z", "Quebec")


class PlacementTest(unittest.TestCase):
    def test_banner_cells_and_footprints(self):
        grid = HexGrid(25, 4, 1)
        owner = [WATER, 0, 0, 1]
        division = [-1, 0, 0, 1]
        big = {"id": "001", "name": "Big", "x": grid.center(0, 0)[0], "y": 0.0,
               "provinces": ["10"]}
        small = {"id": "011", "name": "Small", "x": grid.center(1, 0)[0], "y": 0.0,
                 "provinces": ["10"]}
        log = placement.banner_cells(grid, owner, division, [big, small], lambda c: (0, 0), {})
        self.assertEqual((big["cell"], small["cell"]), (1, 2))  # snapped off water, then moved
        self.assertEqual(log["snapped"], ["Big"])
        self.assertEqual(log["moved"], ["Small"])
        x0, x1 = grid.center(1, 0)[0] - 30, grid.center(1, 0)[0] + 30
        shape = Shape([[(x0, -30), (x1, -30), (x1, 30), (x0, 30)]])
        self.assertEqual(placement.footprints(grid, owner, {"305": shape}), {"305": {1}})


class RanksTest(unittest.TestCase):
    def city(self, id, pop, gdp, growth, food):
        return {"id": id, "population": pop, "gdp": gdp, "growth": growth,
                "gdp_per_capita": None if gdp is None else gdp / pop,
                "yields": {"food": food, "production": 1, "gold": gdp, "science": None,
                           "culture": 1}}

    def test_ranks_and_peers(self):
        cs = [self.city("A", 1000, 100.0, 0.01, 5), self.city("B", 500, 100.0, None, 9),
              self.city("C", 450, None, 0.05, 1), self.city("D", 100, 1.0, 0.02, 1)]
        city_ranks.add_ranks(cs, cities.RANK_KEYS)
        r = {c["id"]: c["ranks"] for c in cs}
        self.assertEqual([r[i]["population"] for i in "ABCD"], [1, 2, 3, 4])
        self.assertEqual([r[i]["gdp_per_capita"] for i in "ABCD"], [2, 1, None, 3])
        self.assertEqual([r[i]["growth"] for i in "ABCD"], [3, None, 1, 2])
        self.assertEqual([r[i]["food"] for i in "ABCD"], [2, 1, 3, 3])  # C/D tie: one rank
        self.assertIsNone(r["A"]["science"])
        self.assertEqual(set(r["A"]), set(cities.RANK_KEYS))
        self.assertEqual(cs[1]["peers"][:2], ["C", "A"])  # by ratio: 450/500 beats 1000/500

    def test_competition_ranking(self):
        got = ranking.competition({"a": 690, "b": 700, "c": 690, "d": None, "e": 690, "f": 5})
        self.assertEqual(got, {"b": 1, "a": 2, "c": 2, "e": 2, "f": 5})

    def test_estimated_gdp_is_never_ranked(self):
        cs = [self.city("A", 1000, 100.0, 0.01, 5), self.city("B", 500, 900.0, 0.02, 9),
              self.city("C", 450, 50.0, 0.05, 1)]
        cs[1]["estimates"] = {"gdp": ["gdp_share"]}
        city_ranks.add_ranks(cs, cities.RANK_KEYS)
        r = {c["id"]: c["ranks"] for c in cs}
        for k in city_ranks.GDP_KEYS:
            self.assertIsNone(r["B"][k], k)
        self.assertEqual([r[i]["gdp"] for i in "ABC"], [1, None, 2])
        self.assertEqual(r["B"]["food"], 1)  # its other ranks stay

    def test_province_land_shares(self):
        keys = landcover.PCT
        world = {"owner": [0, 0, 0, 1], "cover": [1, 7, 0, 1],
                 "pct": {k: [0] * 4 for k in keys}}
        world["pct"]["forest"], world["pct"]["crop"] = [100, 50, 0, 10], [0, 50, 0, 0]
        land = provinces.land_shares(world, 0)  # cell 2 has no land cover: left out
        self.assertEqual((land["forest"], land["crop"], land["tundra"]), (0.75, 0.25, 0.0))


class EconomyTest(unittest.TestCase):
    def test_economy_from_profile(self):
        rec = {"1": 1000, "2": 900, "229": 80000, "1474": 400000, "1480": 1000, "2224": 600,
               "2225": 570, "2226": 30, "2262": 5, "2263": 1, "2265": 10, "2266": 20, "2270": 7,
               "2273": 8, "2278": None}
        e = yields.economy(rec, 2.5e9, 2022)
        want = {"food": 5, "production": 31, "gold": 2500000000, "science": 15, "culture": None}
        self.assertEqual(e["yields"], want)
        self.assertEqual((e["unemployment"], e["rent_burden"]), (0.05, 0.15))
        self.assertEqual((e["employed"], e["gdp_year"]), (570, 2022))
        self.assertIsNone(yields.economy({}, None, 2022)["yields"]["gold"])

    def test_growth(self):
        want = {"growth": 0.1, "growth_years": [2016, 2021]}
        self.assertEqual(growth.growth({"1": 1100, "2": 1000}), want)
        self.assertIsNone(growth.rate(1300, 1000))  # beyond the sanity cap
        self.assertIsNone(growth.rate(None, 1000))


class DensityTest(unittest.TestCase):
    def test_people_spread_by_sample_share(self):
        grid = HexGrid(25, 2, 1)
        world = {"owner": [0, 0], "provinces": ["10"], "divisions": ["1001", "1002"],
                 "division_samples": [[0] * 7, [0, 0, 0, 0, -1, -1, -1]]}
        area = 1.5 * 3**0.5 * 25**2
        spread = residents.spread(world, None, grid, {}, [1100000, None])
        vals, people = lenses.density(world, grid, spread)
        self.assertAlmostEqual(vals[0] * area / 700000, 1, places=4)  # 7 of the 11 samples
        self.assertAlmostEqual(vals[1] * area * 4 / 7 / 400000, 1, places=4)  # on 4/7 of its area
        self.assertEqual(people, [700000, 400000])  # residents: people, not density × hex area


class TotalIncomeTest(unittest.TestCase):
    def test_recipients_times_average_and_null_never_zero(self):
        fig = lambda v: {"value": v, "flag": "", "ci_low": None, "ci_high": None}  # noqa: E731
        income = {"year": 2020, "cities": {"001": {"recipients": fig(10), "average_income": fig(5)},
                                           "002": {"recipients": fig(None),
                                                   "average_income": fig(5)}},
                  "csds": {"6204003": {"recipients": fig(2), "average_income": fig(3)}}}
        self.assertEqual(yields.total_income(income, "001")["total_income"], 50)
        self.assertIsNone(yields.total_income(income, "002")["total_income"])
        self.assertEqual(yields.total_income(income, "6204003"),
                         {"total_income": 6, "total_income_year": 2020})


if __name__ == "__main__":
    unittest.main()

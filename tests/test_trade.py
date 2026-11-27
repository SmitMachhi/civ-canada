"""trade builder: zones and anchors, pair sums with suppression, the route rule and check(), on a
tiny synthetic CFAF table."""

import json
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from pipeline.build import trade, trade_check, trade_flows, trade_withheld, trade_zones

ZONES = [{"id": 1, "name": "Prince Edward Island", "kind": "province",
          "province": "Prince Edward Island", "code": "11"},
         {"id": 2, "name": "Halifax, Nova Scotia", "kind": "cma", "province": "Nova Scotia",
          "code": "205"},
         {"id": 3, "name": "Rest of Nova Scotia", "kind": "rest_of_province",
          "province": "Nova Scotia", "code": None},
         {"id": 4, "name": "Truro, Nova Scotia", "kind": "cma", "province": "Nova Scotia",
          "code": "210"},
         {"id": 26, "name": "United States and Mexico", "kind": "foreign", "province": None,
          "code": None}]
CITIES = [{"id": "205", "provinces": ["12"], "population": 400, "cell": 10, "x": 0.0, "y": 0.0},
          {"id": "210", "provinces": ["12"], "population": 20, "cell": 11, "x": 40.0, "y": 0.0},
          {"id": "105", "provinces": ["11"], "population": 60, "cell": 12, "x": 0.0, "y": 300.0}]
PRUID = {"prince edward island": "11", "nova scotia": "12"}
CHARS = ["Weight", "Tonne-kilometres", "Value"]


def cell(year, o, d, mode, group, value, kg=1e6):
    return [year, o, d, mode, group, kg, 1e6, value]


def cfaf(flows):
    return {"zones": ZONES, "modes": ["Air", "Rail", "Truck (for-hire)"],
            "commodities": [{"name": "Food", "groups": ["1"]}, {"name": "Coal", "groups": ["2"]}],
            "characteristics": CHARS, "years": [2016, 2017], "flows": flows}


FLOWS = [cell(2017, 2, 1, 2, 0, 300e6), cell(2017, 1, 2, 1, 1, 100e6),
         cell(2017, 1, 2, 0, 0, None, None), cell(2016, 1, 2, 2, 0, 999e6),
         cell(2017, 2, 3, 2, 0, 900e6), cell(2017, 2, 4, 2, 0, 800e6),
         cell(2017, 2, 26, 2, 0, 50e6), cell(2017, 2, 2, 2, 0, 70e6)]


class ZonesTest(unittest.TestCase):
    def test_anchors(self):
        zones = trade_zones.build_zones(cfaf([]), CITIES, PRUID)
        self.assertEqual(zones[2]["anchor"]["city"], "205")
        self.assertEqual(zones[1]["anchor"]["city"], "105")  # whole province: its biggest city
        self.assertIsNone(zones[3]["anchor"])
        self.assertNotIn(26, zones)


class FlowsTest(unittest.TestCase):
    def test_both_directions_one_year_and_suppression(self):
        pairs, totals = trade_flows.aggregate(cfaf(FLOWS), 2017)
        f = trade_flows.route_fields(pairs[(1, 2)])
        self.assertEqual((f["value_mcad"], f["published_mcad"], f["tonnes_k"]), (None, 400.0, None))
        self.assertEqual((f["suppressed"], f["lower_bound"]), (1, True))
        self.assertEqual(f["mode_mcad"], {"air": None, "rail": 100.0, "truck": 300.0})
        self.assertEqual(f["modes"], {"air": None, "rail": None, "truck": None})
        self.assertEqual((f["top_mode"], f["top_commodity"]), ("truck", 0))
        self.assertEqual(totals[(2, "within")], 70e6)
        self.assertEqual(totals[(2, 26)], 50e6)
        self.assertIsNone(totals[(1, 2)])

    def test_published_pair_has_shares_and_no_row_is_null(self):
        pairs, _ = trade_flows.aggregate(cfaf(FLOWS), 2017)
        f = trade_flows.route_fields(pairs[(2, 4)])
        self.assertEqual((f["value_mcad"], f["tonnes_k"]), (800.0, 1.0))
        self.assertEqual(f["modes"], {"air": None, "rail": None, "truck": 1.0})

    def test_all_suppressed_is_null_not_zero(self):
        pairs, _ = trade_flows.aggregate(cfaf([cell(2017, 1, 2, 0, 0, None)]), 2017)
        f = trade_flows.route_fields(pairs[(1, 2)])
        self.assertEqual((f["value_mcad"], f["published_mcad"]), (None, None))

    def test_withheld_modes_name_suppressed_not_missing_rows(self):
        pairs, _ = trade_flows.aggregate(cfaf(FLOWS), 2017)
        self.assertEqual(trade_flows.route_fields(pairs[(1, 2)])["withheld_modes"], ["air"])
        f = trade_flows.route_fields(pairs[(2, 4)])  # air and rail have no row: null, not withheld
        self.assertEqual((f["withheld_modes"], f["mode_mcad"]["air"]), ([], None))

    def test_national_domestic_counts_each_cell_once(self):
        zones = trade_zones.build_zones(cfaf([]), CITIES, PRUID)
        dom = trade_flows.national_domestic(cfaf(FLOWS), 2017, zones)
        # 300 + 100 + 900 + 800 + 70 within; the foreign and 2016 cells are left out
        self.assertEqual(dom, {"published_mcad": 2170.0, "suppressed": 1, "value_mcad": None})
        whole = trade_flows.national_domestic(cfaf(FLOWS[:2]), 2017, zones)
        self.assertEqual(whole["value_mcad"], 400.0)


class RuleTest(unittest.TestCase):
    def test_rest_of_province_and_close_pairs_are_listed(self):
        zones = trade_zones.build_zones(cfaf([]), CITIES, PRUID)
        pairs, _ = trade_flows.aggregate(cfaf(FLOWS), 2017)
        drawn, listed = trade.candidates(pairs, zones)
        self.assertEqual([(a, b) for _, _, a, b in drawn], [(1, 2)])
        reasons = {(a, b): why for _, a, b, why in listed}
        self.assertIn("no single point", reasons[(2, 3)])
        self.assertIn("under 150 km", reasons[(2, 4)])


def doc():
    zones = trade_zones.build_zones(cfaf([]), CITIES, PRUID)
    pairs, totals = trade_flows.aggregate(cfaf(FLOWS), 2017)
    trade.add_partners(zones, pairs, totals)
    route = {"a": "1", "b": "2", "rank": 1, **trade_flows.route_fields(pairs[(1, 2)]),
             "dist_km": 300}
    return {"version": 1, "vintage": "v", "year": 2017, "sources": ["cfaf"], "rule": "r",
            "path_note": "p", "scope": "s", "units": {}, "modes": trade_flows.MODES,
            "commodities": {"0": "Food", "1": "Coal"}, "zones": list(zones.values()),
            "routes": [route], "listed": [],
            "national_mcad": {"domestic": trade_flows.national_domestic(cfaf(FLOWS), 2017,
                                                                        zones)}}


def levels(d):
    with tempfile.TemporaryDirectory() as tmp:
        (Path(tmp) / "cities.json").write_text(json.dumps(CITIES), encoding="utf-8")
        if d is not None:
            (Path(tmp) / "trade.json").write_text(json.dumps(d), encoding="utf-8")
        with mock.patch.object(trade_withheld, "load_interim_payload",
                               return_value={"data": cfaf(FLOWS)}):
            return [lv for lv, _ in trade_check.check_trade(tmp)]


class CheckTest(unittest.TestCase):
    def test_good_passes_missing_is_a_note(self):
        self.assertNotIn("FAIL", levels(doc()))
        self.assertEqual(levels(None), ["NOTE"])

    def test_bad_files_fail(self):
        cases = {
            "route to an unanchored zone": lambda d: d["routes"][0].update(b="3"),
            "withheld value as 0": lambda d: d["routes"][0].update(value_mcad=0),
            "withheld tonnes as 0": lambda d: d["routes"][0].update(tonnes_k=0.0),
            "withheld mode as 0": lambda d: d["routes"][0]["mode_mcad"].update(air=0.0),
            "withheld zone total as 0": lambda d: d["zones"][0]["totals_mcad"].update(
                other_zones=0.0),
            "lower bound hidden": lambda d: d["routes"][0].update(lower_bound=False),
            "shares not summing": lambda d: d["routes"][0]["modes"].update(air=0.5),
            "rest-of zone anchored": lambda d: d["zones"][2].update(
                anchor={"cell": 1, "city": None}),
            "foreign partner": lambda d: d["zones"][1]["partners"].append(["26", 5.0, "truck"]),
            "withheld mode not named": lambda d: d["routes"][0].update(withheld_modes=[]),
            "missing row named withheld": lambda d: d["routes"][0].update(
                withheld_modes=["air", "rail"]),
            "national total with a suppressed cell": lambda d: d["national_mcad"]["domestic"]
            .update(value_mcad=2170.0),
            "national suppressed count": lambda d: d["national_mcad"]["domestic"].update(
                suppressed=0, value_mcad=2170.0),
        }
        for name, change in cases.items():
            with self.subTest(name):
                d = doc()
                change(d)
                self.assertIn("FAIL", levels(d))


if __name__ == "__main__":
    unittest.main()

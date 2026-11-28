"""The estimates contract: flags name a full method, modelled fields carry a flag, and every
method id the browser uses exists."""

import json
import re
import tempfile
import unittest
from pathlib import Path

from pipeline.build import estimates

WEB_JS = Path(__file__).resolve().parents[1] / "web" / "js"
METHOD = {"label": "Spread", "method": "Spread evenly.", "inputs": ["census_population"],
          "vintage": "2021 Census"}
RANKS = {"unranked": estimates.UNRANKED, "rule": estimates.ESTIMATE_RULE}


def lay_out(tmp, methods, lens_flag, field_flag, ranks=RANKS, gdp_unranked=None):
    wd = Path(tmp)
    est = {"version": 1, "methods": methods}
    if ranks is not None:
        est["ranks"] = ranks
    docs = {
        "sources.json": [{"id": "census_population"}],
        "estimates.json": est,
        "lenses.json": {"lenses": [{"id": "density", "estimate": lens_flag}, {"id": "forest"}]},
        "divisions.json": {"fields": [{"key": "wellbeing", "estimate": field_flag},
                                      {"key": "population"}]},
    }
    if gdp_unranked is not None:
        docs["nation.json"] = {"gdp_ranks": {"keys": ["gdp", "gdp_per_capita", "gold"],
                                             "unranked": gdp_unranked}}
    for name, doc in docs.items():
        (wd / name).write_text(json.dumps(doc), encoding="utf-8")
    return wd


def fails(methods, lens_flag, field_flag, ranks=RANKS, gdp_unranked=None):
    with tempfile.TemporaryDirectory() as tmp:
        lines = estimates.check(lay_out(tmp, methods, lens_flag, field_flag, ranks, gdp_unranked))
    return [m for level, m in lines if level == "FAIL"]


class EstimatesCheckTest(unittest.TestCase):
    def test_flagged_and_defined_passes(self):
        self.assertEqual(fails({"s": METHOD}, ["s"], ["s"]), [])

    def test_flag_without_a_method_fails(self):
        self.assertTrue(fails({"s": METHOD}, ["missing"], ["s"]))

    def test_method_without_text_fails(self):
        self.assertTrue(fails({"s": {**METHOD, "method": ""}}, ["s"], ["s"]))
        self.assertTrue(fails({"s": {**METHOD, "inputs": ["nowhere"]}}, ["s"], ["s"]))

    def test_modelled_field_without_a_flag_fails(self):
        out = fails({"s": METHOD}, None, ["s"])
        self.assertTrue(any("density" in m for m in out))
        out = fails({"s": METHOD}, ["s"], None)
        self.assertTrue(any("wellbeing" in m for m in out))

    def test_no_file_is_a_note(self):
        with tempfile.TemporaryDirectory() as tmp:
            self.assertEqual(estimates.check(Path(tmp))[0][0], "NOTE")

    def test_ranks_missing_or_empty_fails(self):
        missing = "estimates.json ranks: needs a non-empty unranked label and rule"
        self.assertIn(missing, fails({"s": METHOD}, ["s"], ["s"], ranks=None))
        self.assertIn(missing, fails({"s": METHOD}, ["s"], ["s"],
                                     ranks={"unranked": "", "rule": ""}))

    def test_ranks_unranked_matches_nation_passes(self):
        self.assertEqual(fails({"s": METHOD}, ["s"], ["s"],
                               gdp_unranked=estimates.UNRANKED), [])

    def test_ranks_unranked_differs_from_nation_fails(self):
        msg = ("estimates.json ranks.unranked differs from nation.json gdp_ranks.unranked: "
               "one label")
        self.assertIn(msg, fails({"s": METHOD}, ["s"], ["s"], gdp_unranked="estimate"))

    def test_browser_method_ids_exist(self):
        ids = set(estimates.methods("2023/2024"))
        used = set()
        for p in WEB_JS.rglob("*.js"):
            used |= set(re.findall(r'estMark\(\s*"([a-z_]+)"', p.read_text(encoding="utf-8")))
        self.assertLessEqual(used, ids)


if __name__ == "__main__":
    unittest.main()

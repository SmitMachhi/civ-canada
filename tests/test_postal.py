"""Two-letter province codes: one per PRUID, all distinct, on every world.json province."""

import json
import re
import unittest

from pipeline.build import postal
from pipeline.checks.report import Report
from pipeline.checks.world import PRUIDS, check_postal
from pipeline.core.paths import WEB_DATA


class PostalTest(unittest.TestCase):
    def test_one_code_per_pruid(self):
        self.assertEqual(tuple(postal.POSTAL), PRUIDS)
        codes = list(postal.POSTAL.values())
        self.assertEqual(len(set(codes)), 13)
        self.assertTrue(all(re.fullmatch(r"[A-Z]{2}", c) for c in codes))

    def test_rule_names_the_standard(self):
        self.assertIn("Canada Post", postal.RULE)
        self.assertIn("not measured", postal.RULE)

    def test_check_fails_a_duplicate(self):
        provs = [{"pruid": p, "postal": c} for p, c in postal.POSTAL.items()]
        provs[1]["postal"] = provs[0]["postal"]
        r = Report(quiet=True)
        check_postal(r, {"rules": {"postal": postal.RULE}}, provs)
        self.assertTrue(r.failed)
        ok = Report(quiet=True)
        check_postal(ok, {"rules": {"postal": postal.RULE}},
                     [{"pruid": p, "postal": c} for p, c in postal.POSTAL.items()])
        self.assertFalse(ok.failed)

    def test_world_json_carries_them(self):
        world = json.loads((WEB_DATA / "world.json").read_text(encoding="utf-8"))
        got = {p["pruid"]: p.get("postal") for p in world["provinces"]}
        self.assertEqual(got, postal.POSTAL)
        self.assertEqual(world["rules"]["postal"], postal.RULE)


if __name__ == "__main__":
    unittest.main()

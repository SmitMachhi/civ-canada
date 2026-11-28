"""wikidata_landmarks parsers and helpers on synthetic Wikidata responses (no network)."""

import unittest

from pipeline import landmark_list
from pipeline.sources import wikidata_landmarks as wl
from pipeline.sources.wikidata_claims import GLOBE

OTHER_GLOBE = "http://www.wikidata.org/entity/Q999"


def p625(rank, lat, lon, globe=GLOBE):
    return {"rank": rank,
            "mainsnak": {"datavalue": {"value": {"latitude": lat, "longitude": lon,
                                                 "globe": globe}}}}


def p31(rank, qid):
    return {"rank": rank, "mainsnak": {"datavalue": {"value": {"id": qid}}}}


class CoordinateTest(unittest.TestCase):
    def test_preferred_wins_over_later_normal(self):
        entity = {"claims": {"P625": [p625("normal", 9.0, 9.0),
                                      p625("preferred", 1.23456789, -2.34567891)]}}
        self.assertEqual(wl.coordinate(entity), (1.23457, -2.34568))

    def test_deprecated_ignored(self):
        entity = {"claims": {"P625": [p625("deprecated", 1.0, 2.0)]}}
        self.assertIsNone(wl.coordinate(entity))

    def test_other_globe_ignored(self):
        entity = {"claims": {"P625": [p625("normal", 1.0, 2.0, globe=OTHER_GLOBE)]}}
        self.assertIsNone(wl.coordinate(entity))


class KindsTest(unittest.TestCase):
    def test_skips_deprecated_and_unlabelled(self):
        entity = {"claims": {"P31": [p31("deprecated", "Q100"),
                                     p31("normal", "Q5"),
                                     p31("normal", "Q6"),
                                     p31("normal", "Q999")]}}
        classes = {"Q5": "human", "Q6": ""}
        self.assertEqual(wl.kinds(entity, classes), ["human"])


class ParseEntitiesTest(unittest.TestCase):
    def test_redirect_keyed_by_requested_and_missing_none(self):
        doc = {"entities": {"Q1": {
            "labels": {"en": {"value": "One"}},
            "descriptions": {},
            "claims": {"P625": [p625("normal", 1.0, 2.0)], "P31": []},
            "redirects": {"from": "Q1", "to": "Q2"},
        }}}
        out = wl.parse_entities(doc, ["Q1", "Q9"], {})
        self.assertEqual(list(out.keys()), ["Q1", "Q9"])
        self.assertEqual(out["Q1"]["label"], "One")
        self.assertEqual(out["Q9"], {"label": None, "description": None,
                                     "lat": None, "lon": None, "kinds": [], "wikis": 0,
                                     "article": None})


class NewestDateTest(unittest.TestCase):
    def test_newest_yyyy_mm_dd(self):
        manifest = {
            "a.json": {"retrieved": "2026-11-20T00:00:00Z"},
            "b.json": {"retrieved": "2026-11-28T12:34:56Z"},
            "c.json": {"retrieved": "2026-11-10T00:00:00Z"},
        }
        self.assertEqual(wl.newest_date(manifest, ["a.json", "b.json", "c.json"]),
                         "2026-11-28")

    def test_default_empty(self):
        self.assertEqual(wl.newest_date({}, ["a.json"]), "")


class QidsTest(unittest.TestCase):
    def test_deduplicated_in_list_order(self):
        expected = []
        seen = set()
        for row in landmark_list.SIGNATURES + landmark_list.SITES:
            if row[1] not in seen:
                seen.add(row[1])
                expected.append(row[1])
        self.assertEqual(wl.qids(), expected)
        self.assertEqual(len(wl.qids()), len(set(wl.qids())))


class FileNameTest(unittest.TestCase):
    def test_deterministic_10_hex(self):
        name = wl.file_name("entities", ["Q1", "Q2", "Q3"])
        self.assertTrue(name.startswith("entities-"))
        self.assertTrue(name.endswith(".json"))
        digest = name[len("entities-"):-len(".json")]
        self.assertEqual(len(digest), 10)
        self.assertTrue(all(c in "0123456789abcdef" for c in digest))
        self.assertEqual(name, wl.file_name("entities", ["Q1", "Q2", "Q3"]))


class BatchesTest(unittest.TestCase):
    def test_splits_at_most_40(self):
        groups = wl.batches(list(range(85)))
        self.assertEqual(len(groups), 3)
        self.assertEqual(groups[-1], list(range(80, 85)))
        self.assertTrue(all(len(g) <= 40 for g in groups))

    def test_empty(self):
        self.assertEqual(wl.batches([]), [])


if __name__ == "__main__":
    unittest.main()

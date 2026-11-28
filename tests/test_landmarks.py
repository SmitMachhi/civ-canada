"""landmarks.json builder helpers and its check() on tiny synthetic inputs."""

import json
import tempfile
import unittest
from pathlib import Path

from pipeline.build.landmark_check import check_landmarks
from pipeline.build.landmark_place import (
    SNAP_MAX_KM, assemble, out_row, place_site, wonder_for, wrong_province,
)
from pipeline.build.landmark_rank import TOP, choose, ranked
from pipeline.core.geo import MapProjection
from pipeline.core.hexgrid import HexGrid
from pipeline.landmark_list import EDITORIAL, SITES, SIGNATURES

PROJ = {"min_x": 0, "max_y": 0, "margin": 50, "lat1": 50, "lat2": 70, "lat0": 40, "lon0": -96}
GRID = {"radius": 25, "cols": 6, "rows": 6}
NAMES = {"24": "Quebec", "35": "Ontario"}
OWNER = [0 if c % 6 < 3 else 1 for c in range(36)]
NO_COORD = "Wikidata has no coordinate (P625)"


def world():
    return {"projection": PROJ, "grid": GRID, "owner": OWNER,
            "provinces": ["24", "35"], "divisions": ["2401", "3501"],
            "division": [0 if o == 0 else 1 for o in OWNER]}


def lonlat(cell):
    """A lon/lat inside `cell` (inverse by search over a small lattice)."""
    proj = MapProjection(**PROJ)
    grid = HexGrid(**GRID)
    for lon in [-96 + k * 0.05 for k in range(-60, 61)]:
        for lat in [40 + k * 0.05 for k in range(-40, 41)]:
            if grid.cell_at(*proj(lon, lat)) == cell:
                return lon, lat
    raise AssertionError(cell)


def item(lon, lat, label=None, kinds=None, description=None):
    return {"label": label, "description": description, "lat": lat, "lon": lon,
            "kinds": kinds or []}


def run(site_rows=(), sig_rows=(), items=None, cities=(), wonders=(), ports=()):
    return assemble(list(sig_rows), list(site_rows), items or {}, world(),
                    NAMES, list(cities), list(wonders), list(ports))


def site(qid, name, art, cell=7):
    lon, lat = lonlat(cell)
    return {"id": f"lm-{qid.lower()}", "qid": qid, "name": name, "label": name,
            "description": "", "kinds": [], "art": art, "province": "24",
            "lon": round(lon, 5), "lat": round(lat, 5), "x": 1.0, "y": 1.0,
            "cell": cell, "snap_km": 0.0, "moved_by": None, "division": "2401"}


class PlacementTest(unittest.TestCase):
    def test_site_on_its_point_hex(self):
        cell = 7  # column 1, row 1: a free province-0 land hex
        lon, lat = lonlat(cell)
        items = {"Q1": item(lon, lat, "One")}
        sigs, sites, art_rows, left = run([("24", "Q1", "One", "artone")], items=items)
        self.assertEqual((sigs, art_rows, left), ([], [], []))
        self.assertEqual(len(sites), 1)
        self.assertEqual(sites[0]["cell"], cell)
        self.assertEqual(sites[0]["snap_km"], 0.0)
        self.assertIsNone(sites[0]["moved_by"])

    def test_point_on_city_hex_moved(self):
        cell = 7
        lon, lat = lonlat(cell)
        cities = [{"id": "505", "cell": cell, "population": 1000, "footprint": [cell]}]
        items = {"Q2": item(lon, lat, "Two")}
        _, sites, _, left = run([("24", "Q2", "Two", "arttwo")], items=items,
                                cities=cities)
        self.assertEqual(left, [])
        self.assertEqual(len(sites), 1)
        self.assertNotEqual(sites[0]["cell"], cell)
        self.assertGreater(sites[0]["snap_km"], 0)
        self.assertLessEqual(sites[0]["snap_km"], SNAP_MAX_KM)
        self.assertEqual(sites[0]["moved_by"], "a city")

    def test_wrong_province_left_out(self):
        cell = 10  # column 4, row 1: province-1 land
        lon, lat = lonlat(cell)
        items = {"Q3": item(lon, lat, "Three")}
        _, sites, _, left = run([("24", "Q3", "Three", "artthree")], items=items)
        self.assertEqual(sites, [])
        self.assertEqual(len(left), 1)
        self.assertEqual(left[0]["qid"], "Q3")
        self.assertEqual(left[0]["list"], "site")
        self.assertEqual(left[0]["reason"],
                         wrong_province(10, OWNER, 0, NAMES, ["24", "35"], "24"))
        self.assertIn("Ontario", left[0]["reason"])
        self.assertIn("Quebec", left[0]["reason"])

    def test_two_sites_one_hex_second_moved(self):
        cell = 7
        lon, lat = lonlat(cell)
        items = {"Q4": item(lon, lat, "Four"), "Q5": item(lon, lat, "Five")}
        rows = [("24", "Q4", "Four", "artfour"), ("24", "Q5", "Five", "artfive")]
        _, sites, _, left = run(rows, items=items)
        self.assertEqual(left, [])
        self.assertEqual([s["qid"] for s in sites], ["Q4", "Q5"])
        self.assertEqual(sites[0]["cell"], cell)
        self.assertIsNone(sites[0]["moved_by"])
        self.assertNotEqual(sites[1]["cell"], cell)
        self.assertEqual(sites[1]["moved_by"], "Four")
        self.assertIn("Four", sites[1]["moved_by"])

    def test_site_on_wonder_hex_moved_not_merged(self):
        cell = 7
        lon, lat = lonlat(cell)
        wonders = [{"id": "w1", "cell": cell, "name": "Niagara Falls", "short": "Niagara"}]
        items = {"Q6": item(lon, lat, "Totally Different")}
        _, sites, art_rows, left = run([("24", "Q6", "Six", "artsix")], items=items,
                                       wonders=wonders)
        self.assertEqual((left, art_rows), ([], []))
        self.assertEqual(len(sites), 1)
        self.assertNotEqual(sites[0]["cell"], cell)
        self.assertEqual(sites[0]["moved_by"], "a wonder")

    def test_merge_by_explicit_wonder_id(self):
        cell = 7
        lon, lat = lonlat(cell)
        wonders = [{"id": "w1", "cell": cell, "name": "Niagara Falls", "short": "Niagara"}]
        items = {"Q7": item(lon, lat, "Whatever")}
        _, sites, art_rows, left = run([("24", "Q7", "Seven", "artseven", "w1")],
                                       items=items, wonders=wonders)
        self.assertEqual((sites, left), ([], []))
        self.assertEqual([(a["why"], a["wonder"], a["qid"]) for a in art_rows],
                         [("named in the list", "w1", "Q7")])

    def test_merge_by_same_name(self):
        cell = 7
        lon, lat = lonlat(cell)
        wonders = [{"id": "w1", "cell": cell, "name": "Niagara Falls", "short": "Niagara"}]
        items = {"Q8": item(lon, lat, "niagara falls")}
        _, sites, art_rows, left = run([("24", "Q8", "Eight", "arteight")], items=items,
                                       wonders=wonders)
        self.assertEqual((sites, left), ([], []))
        self.assertEqual([(a["why"], a["wonder"]) for a in art_rows], [("same name", "w1")])

    def test_merge_by_same_short(self):
        cell = 7
        lon, lat = lonlat(cell)
        wonders = [{"id": "w1", "cell": cell, "name": "Niagara Falls", "short": "Niagara"}]
        items = {"Q9": item(lon, lat, "niagara")}
        _, sites, art_rows, left = run([("24", "Q9", "Nine", "artnine")], items=items,
                                       wonders=wonders)
        self.assertEqual((sites, left), ([], []))
        self.assertEqual([(a["why"], a["wonder"]) for a in art_rows], [("same name", "w1")])

    def test_second_site_for_wonder_left_out(self):
        cell = 7
        lon, lat = lonlat(cell)
        wonders = [{"id": "w1", "cell": cell, "name": "Niagara Falls", "short": "Niagara"}]
        items = {"Q10": item(lon, lat, "niagara falls"), "Q11": item(lon, lat, "niagara falls")}
        rows = [("24", "Q10", "Ten", "artten"), ("24", "Q11", "Eleven", "arteleven")]
        _, sites, art_rows, left = run(rows, items=items, wonders=wonders)
        self.assertEqual(sites, [])
        self.assertEqual([(a["qid"], a["why"]) for a in art_rows], [("Q10", "same name")])
        self.assertEqual(len(left), 1)
        self.assertEqual(left[0]["qid"], "Q11")
        self.assertIn(wonders[0]["name"], left[0]["reason"])
        self.assertIn("Q10", left[0]["reason"])
        self.assertIn("Ten", left[0]["reason"])

    def test_signature_kept_and_far_one_left_out(self):
        cell = 7
        near_lon, near_lat = lonlat(cell)
        far_lon, far_lat = lonlat(35)  # several rings away
        cities = [{"id": "505", "cell": cell, "population": 1000, "footprint": [cell]}]
        items = {"Q12": item(near_lon, near_lat, "Twelve"),
                 "Q13": item(far_lon, far_lat, "Thirteen")}
        rows = [("505", "Q12", "Twelve", "arttwelve"), ("505", "Q13", "Thirteen", "artthirteen")]
        sigs, _, _, left = run(sig_rows=rows, items=items, cities=cities)
        self.assertEqual([s["qid"] for s in sigs], ["Q12"])
        self.assertEqual(len(left), 1)
        self.assertEqual(left[0]["qid"], "Q13")
        self.assertEqual(left[0]["list"], "signature")
        self.assertTrue(left[0]["reason"].endswith("km from the city's hex centre"))

    def test_no_coordinate_left_out(self):
        items = {"Q14": item(None, None, "Fourteen")}
        _, sites, _, left = run([("24", "Q14", "Fourteen", "artfourteen")], items=items)
        self.assertEqual(sites, [])
        self.assertEqual(len(left), 1)
        self.assertEqual(left[0]["qid"], "Q14")
        self.assertEqual(left[0]["reason"], NO_COORD)


TEN = [{"wonder": f"w{k}", "qid": f"Q{k + 1}", "name": f"N{k}", "label": f"N{k}",
        "art": f"art{k}", "why": "same name", "views": 5000 - k * 20, "rank": k + 1, "pool": k}
       for k in range(TOP)]


def base_doc():
    return {"version": 1, "editorial": EDITORIAL, "source": "wikidata_landmarks",
            "retrieved": "2026-11-28", "vintage": "Wikidata, retrieved 2026-11-28",
            "pool": len(SIGNATURES) + len(SITES), "top": TOP, "views_year": 2025,
            "views_retrieved": "2026-11-28",
            "rules": {"choice": "the ten", "placement": "placed like ports",
                      "merge": "merged by identity", "signature": "one per city"},
            "signatures": [], "sites": [], "wonder_art": [dict(r) for r in TEN],
            "left_out": [], "unranked": []}


def check_files(doc):
    wonders = [{"id": f"w{k}", "cell": 40 + k} for k in range(TOP)]
    files = {"landmarks.json": doc,
             "world.json": {"grid": GRID, "owner": OWNER,
                            "provinces": [{"pruid": "24"}, {"pruid": "35"}]},
             "cities.json": [], "wonders.json": {"version": 1, "wonders": wonders},
             "infrastructure.json": {"ports": []}}
    with tempfile.TemporaryDirectory() as d:
        for name, content in files.items():
            Path(d, name).write_text(json.dumps(content), encoding="utf-8")
        return {lvl for lvl, _ in check_landmarks(d)}


class CheckTest(unittest.TestCase):
    def test_valid_passes(self):
        self.assertNotIn("FAIL", check_files(base_doc()))

    def test_nine_fails(self):
        doc = base_doc()
        doc["wonder_art"].pop()
        self.assertIn("FAIL", check_files(doc))

    def test_out_of_order_fails(self):
        doc = base_doc()
        doc["wonder_art"][3]["views"] = 99999
        self.assertIn("FAIL", check_files(doc))

    def test_duplicate_site_cells_fail(self):
        doc = base_doc()
        doc["sites"] = [site("Q1", "One", "artone"), site("Q2", "Two", "arttwo")]
        self.assertIn("FAIL", check_files(doc))


def rank_item(views, kinds=("waterfall",), article="A"):
    return {"views": views, "kinds": list(kinds), "article": article, "wikis": 3}


class RankTest(unittest.TestCase):
    def test_most_viewed_first_ties_by_pool(self):
        items = {"Q1": rank_item(5), "Q2": rank_item(9), "Q3": rank_item(5)}
        order, _ = ranked([("c", "Q1", "A", "a")], [("24", "Q2", "B", "b"),
                                                     ("24", "Q3", "C", "c")], items)
        self.assertEqual([r[1][1] for r in order], ["Q2", "Q1", "Q3"])

    def test_settlement_and_no_article_unranked(self):
        items = {"Q1": rank_item(99, kinds=("town",)), "Q2": rank_item(None, article=None),
                 "Q3": rank_item(4)}
        order, unranked = ranked([], [("24", f"Q{k}", "N", "a") for k in (1, 2, 3)], items)
        self.assertEqual([r[1][1] for r in order], ["Q3"])
        self.assertIn("human settlement", unranked[0]["reason"])
        self.assertEqual(unranked[1]["reason"], "no English Wikipedia article")

    def test_choose_passes_over_undrawable(self):
        items = {f"Q{k}": rank_item(100 - k) for k in range(1, 13)}
        rows = [("24", f"Q{k}", f"N{k}", f"a{k}") for k in range(1, 13)]
        order, _ = ranked([], rows, items)
        sites = [{"qid": f"Q{k}"} for k in range(2, 13)]
        left = [{"qid": "Q1", "list": "site", "reason": "x"}]
        _, kept, _, passed = choose(order, items, [], sites, [], left)
        self.assertEqual([s["qid"] for s in kept], [f"Q{k}" for k in range(2, 12)])
        self.assertEqual([s["rank"] for s in kept], list(range(1, 11)))
        self.assertEqual([p["qid"] for p in passed], ["Q1"])


if __name__ == "__main__":
    unittest.main()

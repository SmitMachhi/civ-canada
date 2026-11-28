"""disasters.json builder helpers and its check() on tiny synthetic inputs."""

import json
import tempfile
import unittest
from pathlib import Path

from pipeline.build import disaster_check, disasters
from pipeline.core.geo import MapProjection, ShapeIndex
from pipeline.core.hexgrid import HexGrid

PROJ = MapProjection(min_x=0, max_y=0, margin=50, lat1=50, lat2=70, lat0=40, lon0=-96)
GRID = HexGrid(25, 6, 6)
INDEX = ShapeIndex([], cell_km=100)


def raw(eid, group="Natural", provinces=("24",), point=(-96.0, 40.0), dead=None,
        start="2013-06-19"):
    return {"id": eid, "category": "Disaster", "group": group, "subgroup": "S", "type": "FL",
            "type_name": "Flood", "start": start, "end": None, "injured": None, "dead": dead,
            "evacuated": 0, "place": "P", "costs": {"total_cost": 5.0, "insurance_payments": None},
            "provinces": list(provinces), "international": False, "point": point, "rings": None}


class BuildTest(unittest.TestCase):
    def test_point_in_frame_and_published_costs_only(self):
        e = disasters.event_row(raw(1), PROJ, GRID, INDEX)
        self.assertEqual(e["cell"], GRID.cell_at(*PROJ(-96.0, 40.0)))
        self.assertEqual(e["costs"], {"total_cost": 5.0})
        self.assertEqual(e["evacuated"], 0)

    def test_total_cost_of_zero_is_not_reported(self):
        r = raw(1)
        r["costs"] = {"total_cost": 0.0, "fed_dfaa_payments": 0.0}
        self.assertEqual(disasters.event_row(r, PROJ, GRID, INDEX)["costs"],
                         {"fed_dfaa_payments": 0.0})

    def test_area_or_far_events_are_not_drawn(self):
        for point in (None, (-60.0, 80.0)):
            e = disasters.event_row(raw(2, point=point), PROJ, GRID, INDEX)
            self.assertEqual((e["x"], e["y"], e["cell"]), (None, None, None))

    def test_multi_province_event_counts_in_each(self):
        events = [disasters.event_row(r, PROJ, GRID, INDEX) for r in
                  (raw(1, provinces=("24", "35"), dead=3), raw(2, group="Conflict", dead=0,
                                                             start="1999-01-01"))]
        rows = disasters.by_province(events, ["24", "35"])
        self.assertEqual((rows["24"]["events"], rows["35"]["events"]), (2, 1))
        self.assertEqual((rows["24"]["dead"], rows["24"]["since_2000"]), (0, 1))
        self.assertEqual(rows["24"]["by_group"], {"Natural": 1, "Technology": 0, "Conflict": 1})

    def test_dead_unknown_counts_single_province_null_deaths(self):
        events = [disasters.event_row(r, PROJ, GRID, INDEX) for r in
                  (raw(1, provinces=("24", "35")), raw(2, provinces=("24",)),
                   raw(3, provinces=("24",), dead=2))]
        rows = disasters.by_province(events, ["24", "35"])
        self.assertEqual(rows["24"]["dead_unknown"], 1)
        self.assertEqual(rows["35"]["dead_unknown"], 0)
        self.assertEqual(rows["24"]["dead"], 2)


def dataset(edit=None, rows=None):
    ev = disasters.event_row(raw(1), PROJ, GRID, INDEX)
    provs = rows or disasters.by_province([ev], ["24", "35"])
    ev.update(edit or {})
    unknown = sum(row.get("dead_unknown", 0) for row in provs.values())
    abroad = int(ev["abroad"])
    notes = {**disasters.NOTES, "end": "ends 2013-06-19",
             "provinces": disasters.NOTES["provinces"].format(unknown=unknown),
             "abroad": disasters.NOTES["abroad"].format(abroad=abroad)}
    doc = {"version": 1, "vintage": "v", "sources": ["cdd"], "last_event": "2013-06-19",
           "labels": disasters.LABELS, "notes": notes, "groups": [{"id": "Natural"}],
           "events": [ev], "provinces": provs,
           "national": {"dead_unknown": unknown, "abroad": abroad}}
    w = {"owner": [0] * 36, "provinces": [{"pruid": "24"}, {"pruid": "35"}]}
    return {"disasters.json": doc, "world.json": w}


def run_check(files):
    return {lvl for lvl, _ in run_check_lines(files)}


def run_check_lines(files):
    with tempfile.TemporaryDirectory() as d:
        for name, doc in files.items():
            Path(d, name).write_text(json.dumps(doc), encoding="utf-8")
        return disaster_check.check_disasters(d)


class CheckTest(unittest.TestCase):
    def test_valid_passes_and_violations_fail(self):
        self.assertEqual(run_check(dataset()), {"PASS", "NOTE"})
        for edit in ({"group": "Other"}, {"cell": None}, {"dead": -1}, {"provinces": ["99"]},
                     {"costs": {"total_cost": None}}, {"costs": {"total_cost": 0.0}}):
            self.assertIn("FAIL", run_check(dataset(edit)), edit)
        self.assertIn("FAIL", run_check(dataset(rows={"24": {"events": 0}})))

    def test_end_before_start_is_noted_not_failed(self):
        early = dataset(edit={"start": "1941-06-01", "end": "1914-11-15"})
        lines = run_check_lines(early)
        self.assertNotIn("FAIL", {lvl for lvl, _ in lines})
        self.assertIn(("NOTE", "disasters.json: 1 events end before they start, dates kept as "
                               "published: 1 (1941-06-01 to 1914-11-15)"), lines)
        normal = " ".join(m for _, m in run_check_lines(dataset()))
        self.assertNotIn("end before they start", normal)

    def test_dead_unknown_and_labels_are_checked(self):
        files = dataset()
        self.assertEqual(files["disasters.json"]["provinces"]["24"]["dead_unknown"], 1)
        files["disasters.json"]["provinces"]["24"]["dead_unknown"] = 0
        self.assertIn("FAIL", run_check(files))
        files = dataset()
        files["disasters.json"]["labels"] = {}
        self.assertIn("FAIL", run_check(files))

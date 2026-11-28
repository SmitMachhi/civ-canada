"""infrastructure builder: hex rasterisation of lines, road and rail classes, airport matching per
province and its check(), on tiny synthetic inputs."""

import json
import tempfile
import unittest
from pathlib import Path

from pipeline.build import hexlinks, infra_airports, infra_check, infra_network, infra_ports
from pipeline.build import infra_where
from pipeline.core.hexgrid import HexGrid

GRID = HexGrid(10.0, 12, 10)


def ident(lon, lat):
    """lon/lat are already map km in these tests."""
    return lon, lat


def centre(cell):
    return GRID.center(*GRID.col_row(cell))


def row_y(row):
    return centre(GRID.index(0, row))[1]


class HexLineTest(unittest.TestCase):
    def test_walk_steps_are_neighbours_and_ends_are_kept(self):
        for a, b in [(0, GRID.size - 1), (13, 58), (5, 5), (40, 41)]:
            path = hexlinks.hex_walk(GRID, a, b)
            self.assertEqual((path[0], path[-1]), (a, b))
            self.assertEqual(len(path), hexlinks.hex_distance(GRID, a, b) + 1)
            for u, v in zip(path, path[1:]):
                self.assertIn(v, GRID.neighbours(u))

    def test_straighten_drops_corner_clips(self):
        a, b, c = GRID.index(2, 2), GRID.index(2, 3), GRID.index(3, 2)
        self.assertEqual(hexlinks.straighten(GRID, [a, b, c]), [a, c])

    def test_line_along_a_row_boundary_does_not_zigzag(self):
        y = (row_y(2) + row_y(3)) / 2
        links = set(hexlinks.line_links(GRID, ident, [(1.0, y), (180.0, y)]))
        cells = {c for link in links for c in link}
        self.assertGreater(len(links), 5)
        self.assertLessEqual(len(links), len(cells) - 1)


def road(nhs, cls, routes, name=None, row=5, rank=None):
    return {"nhs": nhs, "cls": cls, "rank": rank, "routes": routes, "name": name,
            "province": "Ontario", "lines": [[(1.0, row_y(row)), (190.0, row_y(row))]]}


class NetworkTest(unittest.TestCase):
    def test_nhs_wins_and_minor_roads_are_left_out(self):
        owner = [0] * GRID.size
        foreign = GRID.index(9, 5)
        owner[foreign] = -2
        segments = [road(True, "Freeway", ["401"]), road(False, "Expressway-Highway", ["2"]),
                    road(False, "Expressway-Highway", ["7"], row=7, rank="Multi Lane Highway"),
                    road(False, "Freeway", ["402"], row=2),
                    road(False, "Expressway-Highway", ["8"], row=8, rank="Principal Highway"),
                    road(False, None, ["9"], row=1), road(False, "Winter", [], row=3)]
        roads, ends = infra_network.build_roads(GRID, ident, owner, segments)
        self.assertEqual(ends, [])
        self.assertEqual(len({(a, b) for a, b, *_ in roads}), len(roads))
        rows = {GRID.col_row(a)[1]: (cls, name) for a, b, cls, name in roads
                if GRID.col_row(a)[1] == GRID.col_row(b)[1]}
        self.assertEqual(rows[5], (0, "Route 401"))
        self.assertEqual(rows[7], (1, "Route 7"))
        self.assertEqual(rows[2], (0, "Route 402"))
        self.assertNotIn(1, rows)
        self.assertNotIn(3, rows)
        self.assertNotIn(8, rows)
        self.assertFalse(any(foreign in (a, b) for a, b, *_ in roads))

    def test_shore_road_stays_on_land_and_water_stubs_go(self):
        owner = [0] * GRID.size
        for col in range(4, 7):
            owner[GRID.index(col, 5)] = -1  # a bay on the road's row; row 4 is land
        roads, ends = infra_network.build_roads(GRID, ident, owner, [road(True, None, ["17"])])
        cells = {c for a, b, *_ in roads for c in (a, b)}
        self.assertFalse(any(owner[c] < 0 for c in cells))
        self.assertIn(GRID.index(3, 5), cells)
        self.assertIn(GRID.index(7, 5), cells)
        self.assertEqual(ends, [])

    def test_a_road_that_really_ends_in_water_keeps_its_end(self):
        owner = [0] * GRID.size
        for col in range(8, 12):
            for row in range(GRID.rows):
                owner[GRID.index(col, row)] = -1  # open water east of column 8
        seg = road(True, None, ["1"])
        seg["lines"] = [[(1.0, row_y(5)), (centre(GRID.index(8, 5))[0], row_y(5))]]
        roads, ends = infra_network.build_roads(GRID, ident, owner, [seg])
        self.assertEqual(ends, [GRID.index(8, 5)])
        junction = road(True, None, ["2"])
        junction["lines"] = [[(centre(GRID.index(8, 5))[0], row_y(5)), (1.0, row_y(5))]]
        roads, ends = infra_network.build_roads(GRID, ident, owner, [seg, junction])
        self.assertEqual(ends, [])
        self.assertFalse(any(owner[c] < 0 for a, b, *_ in roads for c in (a, b)))

    def test_route_names(self):
        self.assertEqual(infra_network.route_name(road(True, None, ["403", "QEW"], "Queen "
                                                       "Elizabeth Way")), "Queen Elizabeth Way")
        self.assertEqual(min(["Route 17", "Route 2", "Trans-Canada"],
                             key=infra_network.route_key), "Route 2")

    def test_rail_tiers(self):
        tracks = [{"cls": "Main", "owner_cls": "Class 1 Carrier",
                   "lines": [[(1.0, row_y(4)), (100.0, row_y(4))]]},
                  {"cls": "Connecting", "owner_cls": "Class 1 Carrier",
                   "lines": [[(1.0, row_y(4)), (180.0, row_y(4))]]},
                  {"cls": "Connecting", "owner_cls": "Short Line-Regional Carrier",
                   "lines": [[(1.0, row_y(6)), (180.0, row_y(6))]]}]
        rail, _ = infra_network.build_rail(GRID, ident, [0] * GRID.size, tracks)
        tiers = {GRID.col_row(b)[0]: t for a, b, t in rail}
        self.assertEqual((tiers[1], tiers[max(tiers)]), (0, 1))
        self.assertFalse(any(GRID.col_row(a)[1] == 6 for a, b, t in rail))


def aero(name, community, cls="Other Airport", icao=None):
    return {"name": name, "community": community, "cls": cls, "icao": icao, "lat": 1, "lon": 1}


def traffic(*rows):
    return {"year": 2025, "cargo_year": 2025, "airports": [
        {"name": n, "names": [n], "province": p, "enplaned": e, "enplaned_prev": None,
         "passengers": None, "cargo_t": None,
         "missing": {k: NO_ROW for k in ("enplaned", "deplaned")
                     if k != "enplaned" or e is None}} for n, p, e in rows]}


NO_ROW = {"status": "no row", "last_year": None}
X = {"status": "x", "last_year": None}


class AirportTest(unittest.TestCase):
    def setUp(self):
        self.pruid = {"Newfoundland and Labrador": "10", "Ontario": "35"}.__getitem__

    def test_same_name_in_two_provinces_stays_apart(self):
        aeros = [aero("Deer Lake Airport", "Deer Lake", icao="CYDF"),
                 aero("Deer Lake Airport", "Deer Lake", icao="CYVZ")]
        hits = infra_airports.match(traffic(("Deer Lake", "Newfoundland and Labrador", 5),
                                            ("Deer Lake", "Ontario", 3)),
                                    aeros, ["10", "35"], self.pruid)
        self.assertEqual(hits[("Deer Lake", "10")]["icao"], "CYDF")
        self.assertEqual(hits[("Deer Lake", "35")]["icao"], "CYVZ")

    def test_name_part_then_class_breaks_a_tie(self):
        aeros = [aero("Halifax International Airport", "Halifax", "National Airports System", "A"),
                 aero("Halifax / Shearwater Airport", "Halifax", icao="B"),
                 aero("Halifax Heliport", "Halifax", "Heliport", "C")]
        hits = infra_airports.match(
            traffic(("Halifax/Robert L Stanfield International", "Ontario", 2)),
            aeros, ["35"] * 3, self.pruid)
        hit = hits[("Halifax/Robert L Stanfield International", "35")]
        self.assertEqual((hit["icao"], hit["placed_by"]), ("A", "name part"))

    def test_lone_small_airport_candidate_is_taken(self):
        aeros = [aero("Aeroport de St-Hubert", "Montreal", "Small Airport", "CYHU"),
                 aero("Heliport de St-Hubert", "Montreal", "Heliport", "CTG2")]
        name = "Montreal (St-Hubert)/Montreal Metropolitan"
        hits = infra_airports.match(traffic((name, "Ontario", 9)), aeros, ["35"] * 2, self.pruid)
        self.assertEqual(hits[(name, "35")]["icao"], "CYHU")

    def test_two_airports_wanting_one_aerodrome_get_neither(self):
        aeros = [aero("Springs International Airport", "Springs", icao="A")]
        hits = infra_airports.match(traffic(("Springs/North", "Ontario", 2),
                                            ("Springs/South", "Ontario", 1)),
                                    aeros, ["35"], self.pruid)
        self.assertIsInstance(hits[("Springs/North", "35")], str)
        self.assertIsInstance(hits[("Springs/South", "35")], str)

    def test_unmatched_airport_is_listed_not_drawn(self):
        placed, unplaced = infra_airports.build_airports(
            traffic(("Nowhere Field", "Ontario", None)), [aero("Elsewhere", "X")], ["35"],
            self.pruid, lambda lon, lat: (1.0, 1.0, 5))
        self.assertEqual(placed, [])
        self.assertEqual((unplaced[0]["name"], unplaced[0]["enplaned"]), ("Nowhere Field", None))

    def test_unplaced_published_zero_is_a_whole_zero(self):
        _, unplaced = infra_airports.build_airports(
            traffic(("Nowhere Field", "Ontario", 0.0)), [aero("Elsewhere", "X")], ["35"],
            self.pruid, lambda lon, lat: (1.0, 1.0, 5))
        self.assertIs(type(unplaced[0]["enplaned"]), int)


def lonlat_square(x0, y0, x1, y1):
    return [[(x0, y0), (x1, y0), (x1, y1), (x0, y1), (x0, y0)]]


class WhereTest(unittest.TestCase):
    """Division and city from the point; the drawn hex only for a boundary-less city."""

    def locate(self, x, y, province="35", cell=0):
        site = {"x": x, "y": y, "province": province, "cell": cell}
        divisions = [{"cduid": "3501", "pruid": "35", "rings": lonlat_square(0, 0, 10, 10)},
                     {"cduid": "3502", "pruid": "35", "rings": lonlat_square(10, 0, 20, 10)},
                     {"cduid": "2401", "pruid": "24", "rings": lonlat_square(0, 11, 20, 20)}]
        cmas = [{"cmauid": "505", "rings": lonlat_square(1, 1, 4, 4)},
                {"cmauid": "999", "rings": lonlat_square(5, 5, 8, 8)}]  # not a city
        cities = [{"id": "505", "population": 9, "footprint": [1]},
                  {"id": "6204003", "population": 5, "footprint": [7]}]
        infra_where.locate_sites([site], divisions, cmas, cities, lambda lon, lat: (lon, lat))
        return site["division"], site["cma"]

    def test_point_inside(self):
        self.assertEqual(self.locate(2, 2, cell=7), ("3501", "505"))
        self.assertEqual(self.locate(15, 5), ("3502", None))

    def test_outside_every_division_takes_the_nearest_of_its_province(self):
        self.assertEqual(self.locate(5, 10.8), ("3501", None))  # 2401 is nearer, wrong province

    def test_city_within_a_kilometre_of_its_boundary(self):
        self.assertEqual(self.locate(4.5, 2)[1], "505")  # generalised boundary, 0.5 km off
        self.assertIsNone(self.locate(5.5, 2)[1])

    def test_city_without_a_boundary_by_its_hex(self):
        self.assertEqual(self.locate(6, 6, cell=7), ("3501", "6204003"))
        self.assertEqual(self.locate(6, 6, cell=1), ("3501", None))  # 505's hex, not its shape


def dataset(doc):
    a = GRID.index(3, 3)
    b = GRID.neighbours(a)[0]
    x, y = centre(a)
    base = {
        "version": 1, "vintage": {}, "sources": [],
        "rules": {"ports": f"Ports from {infra_ports.PORT_ZOOM} px.",
                  "airports": infra_airports.ZOOM_RULE},
        "zoom": infra_airports.ZOOM,
        "road_classes": infra_network.ROAD_CLASSES, "rail_tiers": infra_network.RAIL_TIERS,
        "airport_classes": infra_airports.CLASSES,
        "roads": [[min(a, b), max(a, b), 0, "Route 1"]], "rail": [[min(a, b), max(a, b), 1]],
        "water_ends": {"roads": [], "rail": []},
        "ports": [], "unplaced": [{"name": "Firebag", "names": ["Firebag"], "province": "48",
                                   "reason": "none", "enplaned": None,
                                   "missing": {"enplaned": X}}],
        "port_zoom": infra_ports.PORT_ZOOM, "ports_foreign": [],
        "airports": [{"id": "CYYZ", "name": "P", "names": ["P"], "aerodrome": "P", "city": None,
                      "class": "nas",
                      "enplaned": None, "enplaned_prev": 0, "passengers": None, "cargo_t": None,
                      "year": 2025, "cargo_year": 2025, "x": x, "y": y, "cell": a,
                      "province": "35", "division": "3520", "cma": None,
                      "placed_by": "exact name", "missing": dict(MISSING)}]}
    base.update(doc)
    world = {"grid": GRID.to_dict(), "owner": [0] * GRID.size,
             "provinces": [{"pruid": "35", "name": "Ontario"}, {"pruid": "48", "name": "Alberta"}],
             "divisions": [{"cduid": "3520"}]}
    return {"infrastructure.json": base, "world.json": world, "cities.json": []}


MISSING = {"enplaned": {"status": "no row", "last_year": 2024}, "passengers": X,
           "cargo_t": NO_ROW}
SOURCE = {"airports": [  # the airport_traffic interim the fixture agrees with
    {"name": "P", "province": "Ontario", "missing": {**MISSING, "deplaned": X}},
    {"name": "Firebag", "province": "Alberta", "missing": {"enplaned": X, "cargo_t": X}}]}


def levels(files, source=SOURCE):
    with tempfile.TemporaryDirectory() as tmp:
        for name, doc in files.items():
            (Path(tmp) / name).write_text(json.dumps(doc), encoding="utf-8")
        return [lv for lv, _ in infra_check.check_infrastructure(tmp, source)]


class CheckTest(unittest.TestCase):
    def test_good_file_passes_and_missing_is_a_note(self):
        self.assertNotIn("FAIL", levels(dataset({})))
        self.assertEqual(levels({}), ["NOTE"])

    def test_airport_zoom_rule_must_be_stored(self):
        self.assertIn("FAIL", levels(dataset({"zoom": {**infra_airports.ZOOM, "nas": 1}})))

    def test_bad_files_fail(self):
        good = dataset({})["infrastructure.json"]
        apt = good["airports"][0]
        cases = {
            "port without its keys": {"ports": [{"id": "x"}]},
            "port zoom changed": {"port_zoom": 3},
            "not neighbours": {"roads": [[0, 50, 0, None]]},
            "duplicate": {"rail": good["rail"] * 2},
            "withheld as zero is fine but negative is not": {"airports": [dict(apt, cargo_t=-1)]},
            "unknown province": {"airports": [dict(apt, province="99")]},
            "unplaced without reason": {"unplaced": [{"name": "X"}]},
            "unplaced count as a float": {
                "unplaced": [{"name": "X", "province": "48", "reason": "r", "enplaned": 0.0}]},
            "duplicate ids": {"airports": [apt, apt]},
            "null count without a reason": {"airports": [dict(apt, missing={})]},
            "published count with a reason": {
                "airports": [dict(apt, missing={**MISSING, "enplaned_prev": X})]},
            "unknown status": {
                "airports": [dict(apt, missing={**MISSING, "cargo_t": {"status": "?",
                                                                       "last_year": None}})]},
            "last year on a suppressed count": {
                "airports": [dict(apt, missing={**MISSING, "passengers": {"status": "x",
                                                                          "last_year": 2024}})]},
            "division of another province": {"airports": [dict(apt, division="2481")]},
            "no division": {"airports": [dict(apt, division=None)]},
            "unplaced null without a reason": {
                "unplaced": [{"name": "Firebag", "province": "48", "reason": "r",
                              "enplaned": None, "missing": {}}]},
        }
        for name, change in cases.items():
            with self.subTest(name):
                self.assertIn("FAIL", levels(dataset(change)))

    def test_missing_must_match_the_source(self):
        self.assertNotIn("FAIL", levels(dataset({})))
        told = {"airports": [{"name": "P", "province": "Ontario",
                              "missing": {**MISSING, "enplaned": X}}, SOURCE["airports"][1]]}
        self.assertIn("FAIL", levels(dataset({}), told))  # source: suppressed, file: no row
        gone = {"airports": SOURCE["airports"][1:]}
        self.assertIn("FAIL", levels(dataset({}), gone))  # airport not in the source

    def test_port_division_must_be_of_its_province(self):
        world = {"cduids": {"1215", "2401"}}
        port = {"name": "Cap-aux-Meules", "province": "24", "division": "2401", "cma": None}
        self.assertIsNone(infra_check.place_error(port, world, set()))
        for bad in ("1215", None, "2499"):
            self.assertIsNotNone(infra_check.place_error(dict(port, division=bad), world, set()))

    def test_link_dead_ending_on_water_fails_unless_listed(self):
        files = dataset({})
        b = files["infrastructure.json"]["rail"][0][1]
        files["world.json"]["owner"][b] = -1
        self.assertIn("FAIL", levels(files))
        files["infrastructure.json"]["water_ends"] = {"roads": [b], "rail": [b]}
        self.assertNotIn("FAIL", levels(files))



def square(x0, y0, x1, y1):
    return infra_ports.prep([[(x0, y0), (x1, y0), (x1, y1), (x0, y1)]], lambda a, b: (a, b))


class PortRuleTest(unittest.TestCase):
    """Canada left of x = 10, the other country right of it, a 1 km river between."""
    canada = {"35": square(0, 0, 10, 10)}
    other = {"Elsewhere": square(10.6, 0, 20, 10)}

    def test_nearer_land_and_the_river_clause(self):
        key, km = infra_ports.nearest(self.canada, 10.4, 5)
        self.assertEqual(key, "35")
        self.assertAlmostEqual(km, 0.4)
        self.assertEqual(infra_ports.nearest(self.other, 5, 5)[0], "Elsewhere")
        self.assertEqual(infra_ports.distance(self.canada["35"], 5, 5), 0.0)

    def test_ports_on_foreign_land_stay_out_unless_on_the_canadian_shore(self):
        grid = HexGrid(5, 6, 6)
        world = {"provinces": ["35"], "owner": [0] * grid.size, "proj": lambda a, b: (a, b)}
        ports = [{"ne_id": 1, "name": "Shore", "lon": 10.3, "lat": 5, "scalerank": 7,
                  "website": None},
                 {"ne_id": 2, "name": "Across", "lon": 10.6, "lat": 5, "scalerank": 7,
                  "website": None}]
        out, left = infra_ports.build_ports(ports, self.canada, self.other, grid, world, set())
        self.assertEqual([p["name"] for p in out], ["Shore"])
        self.assertEqual(left[0]["country"], "Elsewhere")

    def test_a_port_never_shares_a_city_wonder_or_port_hex(self):
        grid = HexGrid(5, 6, 6)
        owner = [0] * grid.size
        at = grid.cell_at(12, 12)
        cell, km = infra_ports.place(grid, owner, 0, 12, 12, set())
        self.assertEqual((cell, km), (at, 0.0))
        cell, km = infra_ports.place(grid, owner, 0, 12, 12, {at})
        self.assertIn(cell, grid.neighbours(at))
        self.assertGreater(km, 0)
        owner[at] = -1  # water beside the province's land is a shore hex too
        self.assertTrue(infra_ports.shore(grid, owner, 0, at))


if __name__ == "__main__":
    unittest.main()

"""airport_traffic on tiny synthetic StatCan tables and aerodrome points (no network)."""

import unittest

from pipeline.sources import airport_traffic

HEAD = ("REF_DATE,GEO,DGUID,Air passenger traffic,UOM,UOM_ID,SCALAR_FACTOR,SCALAR_ID,VECTOR,"
        "COORDINATE,VALUE,STATUS,SYMBOL,TERMINATED,DECIMALS\n")


def line(year, geo, measure, value, status=""):
    return f'"{year}","{geo}","","{measure}","Number","223","units","0","v1","1.1",' \
           f'"{value}","{status}","","","0"\n'


PAX = HEAD + "".join([
    line(2024, "Canada", "Passengers enplaned", 70),
    line(2025, "Canada", "Passengers enplaned", 80),
    line(2025, "Yukon", "Passengers enplaned", 9),
    line(2025, "Calgary International, Alberta", "Passengers enplaned", 50),
    line(2024, "Calgary International, Alberta", "Passengers enplaned", 45),
    line(2025, "Calgary International, Alberta", "Passenger flights", 7),
    line(2025, "Montréal/Pierre Elliott Trudeau International, Quebec", "Passengers enplaned",
         30),
    line(2025, "Whitehorse/Erik Nielsen International, Yukon", "Passengers enplaned", "", "x"),
    line(2025, "Deer Lake, Newfoundland and Labrador", "Passengers enplaned", 5),
    line(2025, "Deer Lake, Ontario", "Passengers enplaned", "", ".."),
    line(2023, "Old Field, Alberta", "Passengers enplaned", 1),
    line(2023, "Chatham-Kent, Ontario", "Passengers enplaned", 0),
    line(2024, "Chatham-Kent, Ontario", "Passengers enplaned", 0),
    line(2024, "Hidden Field, Ontario", "Passengers enplaned", "", "x"),
    line(2025, "Zero Strip, Ontario", "Passengers enplaned", 0),
])


def aero(icao, name, community, cls="Other Airport"):
    return {"icao": icao, "name": name, "community": community, "cls": cls, "status": None,
            "lat": 50.0, "lon": -100.0}


AERODROMES = [
    aero("CYYC", "Calgary International Airport", "Calgary", "National Airports System"),
    aero("CYBW", "Springbank Airport", "Calgary", "Small Airport"),
    aero("CYUL", "Aéroport international Pierre Elliott Trudeau de Montréal", "Montréal"),
    aero("CYVZ", "Deer Lake Airport", "Deer Lake"),
    aero("CYXY", "Whitehorse (Erik Nielsen) Heliport", "Whitehorse", "Heliport"),
]


class AirportTrafficTest(unittest.TestCase):
    def setUp(self):
        self.year, pax = airport_traffic.table(PAX, "Air passenger traffic")
        self.out = airport_traffic.airports(pax, {}, AERODROMES)
        self.by = {(a["name"], a["province"]): a for a in self.out["airports"]}

    def test_newest_year_and_previous(self):
        self.assertEqual(self.year, 2025)
        calgary = self.by[("Calgary International", "Alberta")]
        self.assertEqual((calgary["enplaned"], calgary["enplaned_prev"]), (50.0, 45.0))
        self.assertIsNone(calgary["cargo_t"])
        self.assertNotIn(("Old Field", "Alberta"), self.by)

    def test_exact_name_beats_city_words(self):
        calgary = self.by[("Calgary International", "Alberta")]
        self.assertEqual((calgary["icao"], calgary["placed_by"]), ("CYYC", "exact name"))
        montreal = self.by[("Montréal/Pierre Elliott Trudeau International", "Quebec")]
        self.assertEqual((montreal["icao"], montreal["placed_by"]), ("CYUL", "name words"))

    def test_suppressed_is_null_and_unplaced_listed(self):
        whitehorse = self.by[("Whitehorse/Erik Nielsen International", "Yukon")]
        self.assertIsNone(whitehorse["enplaned"])
        self.assertIsNone(whitehorse["icao"])  # only a heliport carries the name
        unplaced = {(u["name"], u["province"]) for u in self.out["unplaced"]}
        self.assertIn(("Whitehorse/Erik Nielsen International", "Yukon"), unplaced)

    def test_same_name_in_two_provinces_is_not_placed(self):
        self.assertIsNone(self.by[("Deer Lake", "Newfoundland and Labrador")]["icao"])
        self.assertIsNone(self.by[("Deer Lake", "Ontario")]["icao"])

    def test_missing_says_why(self):
        def why(name, province, key="enplaned"):
            return self.by[(name, province)]["missing"].get(key)
        self.assertEqual(why("Whitehorse/Erik Nielsen International", "Yukon"),
                         {"status": "x", "last_year": None})
        self.assertEqual(why("Deer Lake", "Ontario"), {"status": "..", "last_year": None})
        self.assertEqual(why("Chatham-Kent", "Ontario"), {"status": "no row", "last_year": 2024})
        self.assertEqual(why("Hidden Field", "Ontario"), {"status": "no row", "last_year": None})
        self.assertEqual(why("Hidden Field", "Ontario", "enplaned_prev"),
                         {"status": "x", "last_year": None})
        self.assertEqual(why("Calgary International", "Alberta", "cargo_t"),
                         {"status": "no row", "last_year": None})  # not in the cargo table

    def test_published_zero_is_not_missing(self):
        zero = self.by[("Zero Strip", "Ontario")]
        self.assertEqual(zero["enplaned"], 0.0)
        self.assertNotIn("enplaned", zero["missing"])
        self.assertEqual(self.by[("Chatham-Kent", "Ontario")]["enplaned_prev"], 0.0)

    def test_province_totals(self):
        self.assertEqual(self.out["provinces"]["Yukon"], {"enplaned": 9.0, "cargo_t": None})
        self.assertEqual(self.out["provinces"]["Canada"]["enplaned"], 80.0)

    def test_curly_and_straight_apostrophes_fold_the_same(self):
        self.assertEqual(airport_traffic.words("d'Anticosti"),
                         airport_traffic.words("d\u2019Anticosti"))

    def test_danticosti_splits_into_d_and_anticosti(self):
        self.assertEqual(airport_traffic.words("d'Anticosti", drop=set()), {"d", "anticosti"})
        self.assertIn("anticosti", airport_traffic.words("d'Anticosti"))

    def test_en_dash_equals_hyphen(self):
        self.assertEqual(airport_traffic.words("Montr\u00e9al\u2013Trudeau"),
                         airport_traffic.words("Montr\u00e9al-Trudeau"))

    def test_pax_only_and_cargo_only_with_equal_folded_names_merge(self):
        pax = HEAD + line(2025, "Foo Airport, Ontario", "Passengers enplaned", 10)
        cargo = HEAD + line(2025, "Foo\u2013Airport, Ontario", "Total, cargo loaded and unloaded",
                            5)
        _, p = airport_traffic.table(pax, "Air passenger traffic")
        _, c = airport_traffic.table(cargo, "Air passenger traffic")
        out = airport_traffic.airports(p, c, AERODROMES)
        rows = out["airports"]
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]["names"], ["Foo Airport", "Foo\u2013Airport"])
        self.assertEqual(rows[0]["name"], "Foo Airport")

    def test_two_geos_in_the_same_table_never_merge(self):
        pax = HEAD + "".join([
            line(2025, "Foo Airport, Ontario", "Passengers enplaned", 10),
            line(2025, "Foo\u2013Airport, Ontario", "Passengers enplaned", 20),
        ])
        _, p = airport_traffic.table(pax, "Air passenger traffic")
        out = airport_traffic.airports(p, {}, AERODROMES)
        names = {r["name"] for r in out["airports"] + out["unplaced"]}
        self.assertEqual(names, {"Foo Airport", "Foo\u2013Airport"})


if __name__ == "__main__":
    unittest.main()

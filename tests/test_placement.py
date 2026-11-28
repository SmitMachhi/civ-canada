"""placement.banner_cells on small synthetic grids: the province/division preference and the
swap between two cities competing for one hex."""

import json
import unittest

from pipeline.build import placement
from pipeline.core.hexgrid import HexGrid
from pipeline.core.paths import WEB_DATA


class BannerCellsTest(unittest.TestCase):
    def test_border_city_lands_on_its_principal_province(self):
        """A city whose point hex is in another province takes the nearest hex of its own
        province that shows its principal CSD's division."""
        grid = HexGrid(25, 3, 1)
        owner = [1, 0, 1]
        division = [1, 0, 1]
        city = {"id": "C", "name": "C", "x": 0.0, "y": 0.0}
        log = placement.banner_cells(grid, owner, division, [city], lambda c: (0, 0),
                                     {"C": {1}})
        self.assertEqual(city["cell"], 1)  # the neighbour in province 0 showing division 0
        self.assertEqual(log["snapped"], [])
        self.assertEqual(log["far"], [])

    def test_two_cities_swap_when_it_shortens_both_stands(self):
        """Big and Small share one hex; Small's best is held, so Small moves west and the two
        swap: Small keeps the shared hex, Big moves to the west neighbour."""
        grid = HexGrid(25, 3, 2)
        owner = [0, 0, 1, 1, 1, 1]
        division = [0, 0, 1, 1, 1, 1]
        big = {"id": "B", "name": "B", "x": 21.7, "y": 0.0}  # nearly equidistant, nearer cell 1
        small = {"id": "S", "name": "S", "x": 43.3, "y": 0.0}  # the centre of the shared hex
        log = placement.banner_cells(grid, owner, division, [big, small], lambda c: (0, 0), {})
        self.assertEqual((big["cell"], small["cell"]), (0, 1))
        self.assertEqual(log["moved"], ["S"])
        self.assertEqual(log["swapped"], ["B <-> S"])

    def test_no_swap_moves_the_bigger_city_past_a_hex_radius(self):
        """The same pair, but Big's point is 30 km from the west hex: Big keeps the shared one."""
        grid = HexGrid(25, 3, 2)
        owner = [0, 0, 1, 1, 1, 1]
        division = [0, 0, 1, 1, 1, 1]
        big = {"id": "B", "name": "B", "x": 30.0, "y": 0.0}
        small = {"id": "S", "name": "S", "x": 43.3, "y": 0.0}
        log = placement.banner_cells(grid, owner, division, [big, small], lambda c: (0, 0), {})
        self.assertEqual((big["cell"], small["cell"]), (1, 0))
        self.assertEqual(log["swapped"], [])


class BuiltPlacementTest(unittest.TestCase):
    """The committed web/data: Ingersoll (east of London) has its banner east of London's."""

    def test_ingersoll_east_of_london(self):
        cities = json.loads((WEB_DATA / "cities.json").read_text(encoding="utf-8"))
        world = json.loads((WEB_DATA / "world.json").read_text(encoding="utf-8"))
        grid = HexGrid(**world["grid"])
        by_name = {c["name"]: c for c in cities}
        london, ingersoll = by_name["London"], by_name["Ingersoll"]
        self.assertGreater(ingersoll["x"], london["x"])
        x_of = lambda c: grid.center(*grid.col_row(c["cell"]))[0]  # noqa: E731
        self.assertGreater(x_of(ingersoll), x_of(london))


if __name__ == "__main__":
    unittest.main()

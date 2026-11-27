"""Which division a hex shows (ownership.pick_division) and the residents spread it reads."""

import unittest

from pipeline.build import ownership, residents
from pipeline.core.hexgrid import HexGrid

ALL = lambda k: True  # noqa: E731


class PickTest(unittest.TestCase):
    def test_most_residents_wins_over_most_land(self):
        smp = [0, 0, 0, 0, 0, 0, 1]  # division 0 covers most of the hex, 1 holds the city
        self.assertEqual(ownership.pick_division(smp, {0: 900.0, 1: 2_000_000.0}, ALL), 1)

    def test_only_the_hex_province_counts(self):
        smp = [1, 1, 1, 0, 0, 0, 0]
        mine = lambda k: k != 1  # noqa: E731 (division 1 lies in another province)
        self.assertEqual(ownership.pick_division(smp, {0: 10.0, 1: 5000.0}, mine), 0)

    def test_tie_and_empty_fall_back_to_land_then_centre(self):
        smp = [2, 1, 1, 1, 2, 2, 0]
        self.assertEqual(ownership.pick_division(smp, {1: 50.0, 2: 50.0}, ALL), 2)  # centre
        self.assertEqual(ownership.pick_division([0, 1, 1, 1, 0, 2, 2], {}, ALL), 1)  # land
        self.assertEqual(ownership.pick_division(smp, {1: 0.0}, ALL), 2)
        self.assertEqual(ownership.pick_division([-1] * 7, {}, ALL), -1)

    def test_a_division_placed_whole_can_win_without_a_sample(self):
        self.assertEqual(ownership.pick_division([0] * 7, {0: 10.0, 3: 99.0}, ALL), 3)


class SpreadTest(unittest.TestCase):
    def test_people_follow_the_sample_share(self):
        world = {"owner": [0, 0], "provinces": ["10"], "divisions": ["1001", "1002"],
                 "division_samples": [[0] * 7, [0, 0, 0, 0, 1, 1, 1]]}
        out = residents.spread(world, None, HexGrid(25, 2, 1), {}, [1100, 30])
        self.assertEqual(out, [{0: 700.0}, {0: 400.0, 1: 30.0}])


if __name__ == "__main__":
    unittest.main()

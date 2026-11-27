"""cchs_health parser on tiny synthetic 13-10-0972 rows (no network)."""

import unittest

from pipeline.sources import cchs_health as ch

PROVINCES = ["10", "11", "12", "13", "24", "35", "46", "47", "48", "59", "60", "61", "62"]


def row(dguid, value, status="", part="Percent", period="2023/2024", geo="g, Province",
        indicator="Perceived health, fair or poor", sex="Both sexes",
        age="Total, 18 years and over"):
    return {"REF_DATE": period, "GEO": geo, "DGUID": dguid, "Age group": age, "Sex": sex,
            "Indicators": indicator, "Characteristics": part, "VALUE": value, "STATUS": status}


def rows():
    out = [row("2021A000011124", "11.5"), row("2021A000011124", "11.0",
                                                part="Low 95% confidence interval, percent")]
    out += [row("2021A0002" + p, "10") for p in PROVINCES]
    out += [row("A00071020", "12.5", "E", geo="Eastern Urban Zone, Newfoundland and Labrador"),
            row("2023A00071021", "", "F", geo="Eastern Rural Zone, Newfoundland and Labrador"),
            row("2023A00071021", "5", part="Number of persons"),
            row("2023A00071021", "7", sex="Males"),
            row("2023A00071021", "7", age="18 to 34 years"),
            row("2023A00071021", "1", period="2021/2022")]
    return out


class CchsHealthTest(unittest.TestCase):
    def setUp(self):
        self.out = ch.health(rows())

    def test_latest_period_levels(self):
        self.assertEqual(self.out["period"], "2023/2024")
        self.assertEqual(self.out["indicators"], [{"id": "perceived_health_fair_or_poor",
                                                   "name": "Perceived health, fair or poor"}])
        self.assertEqual(self.out["nation"]["perceived_health_fair_or_poor"],
                         {"pct": 11.5, "low": 11.0, "high": None, "status": ""})
        self.assertEqual(sorted(self.out["provinces"]), PROVINCES)

    def test_regions_and_statuses(self):
        urban, rural = self.out["regions"]["1020"], self.out["regions"]["1021"]
        self.assertEqual((urban["name"], urban["pruid"]), ("Eastern Urban Zone", "10"))
        self.assertEqual(urban["values"]["perceived_health_fair_or_poor"]["pct"], 12.5)
        self.assertEqual(urban["values"]["perceived_health_fair_or_poor"]["status"], "E")
        cell = rural["values"]["perceived_health_fair_or_poor"]
        self.assertEqual((cell["pct"], cell["status"]), (None, "F"))


if __name__ == "__main__":
    unittest.main()

"""sshrc_awards totals on tiny synthetic SSHRC rows (no network)."""

import unittest

from pipeline.sources import sshrc_awards as ss


def row(name, province, amount, year="2024", role="Applicant", program="Insight Grants"):
    return {"Institution": name, "Province_ID": province, "Amount-Montant": amount,
            "Fiscal_Year-Exercice_financier": year, "Role-Rôle": role, "Program": program}


ROWS = [row("McGill University", "QC", "22500.0"),
        row("McGill University\n", "QC", "100.0", role="Appl. Org.",
            program="Research Support Fund"),
        row("Lakehead University", "ON", "25000.0"),
        row("Oxford", "OC", "10.0"),
        row("Grantee", "OC", "7.0"),
        row("Lakehead University", "ON", "999.0", year="2022")]


class SshrcAwardsTest(unittest.TestCase):
    def test_sums_rows_of_the_file_year(self):
        out = ss.by_institution(ROWS)
        self.assertEqual((out["fiscal_year"], out["awards"], out["left_out"]), (2024, 4, 1))
        self.assertEqual(out["institutions"][0], {
            "name": "Lakehead University", "pruid": "35", "amount_cad": 25000.0, "awards": 1,
            "by_program": {"Insight Grants": 25000.0}})
        mcgill = out["institutions"][1]
        self.assertEqual((mcgill["amount_cad"], mcgill["by_program"]["Research Support Fund"]),
                         (22600.0, 100.0))
        self.assertEqual(out["programs"], {"Insight Grants": 47510.0,
                                           "Research Support Fund": 100.0})
        self.assertEqual((out["total_cad"], out["grantee_cad"]), (47610.0, 7.0))

    def test_outside_canada_has_no_province(self):
        self.assertIsNone(ss.by_institution(ROWS)["institutions"][-1]["pruid"])


if __name__ == "__main__":
    unittest.main()

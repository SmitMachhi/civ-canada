"""bc_postsecondary parser on a tiny synthetic copy of the B.C. file (no network)."""

import unittest

from pipeline.sources import bc_postsecondary

TEXT = (
    "Institution,Acronym,Location,Institution Type,Economic Development Region,City,Address,"
    "Location Description,Latitude,Longitude,\n"
    "University of British Columbia,UBC,Vancouver Campus,Public Post-Secondary,"
    "Mainland/Southwest,Vancouver,2329 West Mall,Main Campus,49.260789,-123.252933,\n"
    "Adler University ,ADLR,Adler  Vancouver Campus,Private,Mainland/Southwest,Vancouver,x,"
    "Campus,,,\n"
    ",,,,,,,,,,\n")


class BcPostsecondaryTest(unittest.TestCase):
    def test_rows_with_points_and_blank_coordinates_null(self):
        rows = bc_postsecondary.locations(TEXT)
        self.assertEqual(len(rows), 2)
        ubc, adler = rows
        self.assertEqual((ubc["name"], ubc["description"], ubc["lat"]),
                         ("University of British Columbia", "Main Campus", 49.260789))
        self.assertEqual((adler["name"], adler["location"], adler["lat"]),
                         ("Adler University", "Adler Vancouver Campus", None))

    def test_empty_file_fails(self):
        with self.assertRaises(ValueError):
            bc_postsecondary.locations("Institution,Acronym\n")

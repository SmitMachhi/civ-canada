"""Census Profile codes against the publisher's codelist (sources/profile_names.py)."""

import tempfile
import unittest
from pathlib import Path

from pipeline.build import yields
from pipeline.checks.sources import profile_names_unchecked
from pipeline.sources import census_profile, income_metros, profile_citizens, profile_divisions
from pipeline.sources.profile_names import (CODELIST_FILE, name_errors, published_names,
                                            verify)

XML = """<?xml version="1.0" encoding="utf-8"?>
<m:Structure xmlns:m="http://www.sdmx.org/resources/sdmxml/schemas/v2_1/message"
 xmlns:s="http://www.sdmx.org/resources/sdmxml/schemas/v2_1/structure"
 xmlns:c="http://www.sdmx.org/resources/sdmxml/schemas/v2_1/common"><m:Structures><s:Codelists>
<s:Codelist id="CL_CHARACTERISTIC"><s:Code id="229"><c:Name xml:lang="en">Median total income
 of household in 2020 ($)</c:Name><c:Name xml:lang="fr">Revenu</c:Name></s:Code>
<s:Code id="230"><c:Name xml:lang="en">Median after-tax income of household in 2020 ($)</c:Name>
</s:Code></s:Codelist></s:Codelists></m:Structures></m:Structure>"""
TABLES = (census_profile.CHARACTERISTICS, census_profile.PR_EXTRA,
          profile_divisions.CHARACTERISTICS, profile_citizens.CHARACTERISTICS,
          income_metros.CHARACTERISTICS)


class FakeSource:
    id = "fake"

    def __init__(self, raw_dir):
        self.raw_dir = Path(raw_dir)


class ProfileNamesTest(unittest.TestCase):
    def test_reads_english_names(self):
        names = published_names(XML)
        self.assertEqual(names["229"], "Median total income\n of household in 2020 ($)")
        self.assertEqual(names["230"], "Median after-tax income of household in 2020 ($)")

    def test_a_renumbered_code_is_an_error(self):
        published = {"229": "Median total income of household in 2020 ($)"}
        self.assertEqual(name_errors({"229": published["229"]}, published), [])
        wrong = name_errors({"230": published["229"]}, published)
        self.assertEqual(len(wrong), 1)
        self.assertIn("characteristic 230", wrong[0])

    def test_verify_raises_skips_or_cites(self):
        with tempfile.TemporaryDirectory() as tmp:
            src = FakeSource(tmp)
            self.assertEqual(verify(src, {"230": "x"}), [])  # no codelist: unchecked
            (src.raw_dir / CODELIST_FILE).write_text(XML, encoding="utf-8")
            typed = {"230": "Median after-tax income of household in 2020 ($)"}
            self.assertEqual(verify(src, typed), [CODELIST_FILE])
            with self.assertRaises(ValueError):
                verify(src, {"230": "Median total income of household in 2020 ($)"})

    def test_a_code_has_one_name_everywhere(self):
        seen = {}
        for table in TABLES:
            for code, name in table.items():
                self.assertEqual(seen.setdefault(code, name), name, code)

    def test_yields_use_the_sector_their_label_names(self):
        for key, (code, label) in yields.INDUSTRIES.items():
            published = census_profile.CHARACTERISTICS[code]
            sector = published.split(" ", 1)[1].lower()
            self.assertEqual(sector.split()[0], label.lower().split()[0], key)

    def test_check_warns_on_profile_source_without_codelist(self):
        data = {"file": "DF_CD.csv", "url": "https://api.statcan.gc.ca/census-recensement/"
                "profile/sdmx/rest/data/STC_CP,DF_CD/A5..1.1.1?format=csvfile"}
        self.assertTrue(profile_names_unchecked({"files": [data]}))
        self.assertFalse(profile_names_unchecked({"files": [data, {"file": CODELIST_FILE}]}))
        self.assertFalse(profile_names_unchecked({"files": [{"file": "x.csv", "url": "u"}]}))


if __name__ == "__main__":
    unittest.main()

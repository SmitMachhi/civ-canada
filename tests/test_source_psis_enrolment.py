"""psis_enrolment parsers on tiny synthetic SDMX and selected-data CSV files (no network)."""

import unittest

from pipeline.sources import psis_enrolment as ps

HEAD = ('"REF_DATE","GEO","DGUID","International Standard Classification of Education (ISCED)",'
        '"Institution type","Registration status","Classification of Instructional Programs, '
        'STEM and BHASE groupings","Status of student in Canada","Gender","UOM","UOM_ID",'
        '"SCALAR_FACTOR","SCALAR_ID","VECTOR","COORDINATE","VALUE","STATUS","SYMBOL",'
        '"TERMINATED","DECIMALS"\n')


def row(geo, dguid, coord, value, status=""):
    return (f'"2024/2025","{geo}","{dguid}","i","t","r","p","s","g","Number","223","units","0",'
            f'"v1","{coord}","{value}","{status}","","",0\n')


def table():
    text = HEAD + row("Canada", "2021A000011124", "1.1.1.1.1.1.1", 2345775)
    for i, p in enumerate(("10", "11", "12", "13", "24", "35", "46", "47", "48", "59", "60",
                           "61", "62")):
        name = "Newfoundland and Labrador" if p == "10" else f"Province {p}"
        prefix = "2021A0001" if p > "59" else "2021A0002"
        text += row(name, prefix + p, f"{i + 2}.1.1.1.1.1.1", 100)
    uni = "Memorial University of Newfoundland, Newfoundland and Labrador"
    text += row(uni, "", "20.1.1.1.1.1.1", 18273)
    text += row(uni, "", "20.1.2.1.1.1.1", 18273)
    text += row(uni, "", "20.7.1.1.1.1.1", 900, "E")
    text += row("College, Inc., Newfoundland and Labrador", "", "21.1.3.1.1.1.1", "", "x")
    text += row(uni, "", "20.6.1.1.1.1.1", 5)          # master's: not kept
    return text


def series(member, year):
    return (f'<g:Series><g:SeriesKey><g:Value id="Geo" value="{member}"/></g:SeriesKey>'
            f'<g:Obs><g:ObsDimension value="{year}"/><g:ObsValue value="5"/></g:Obs></g:Series>')


SDMX = ('<m:GenericData xmlns:m="m" xmlns:g="http://www.sdmx.org/resources/sdmxml/schemas/v2_1/'
        'data/generic"><m:DataSet>' + series(3, 2024) + series(16, 2012) + series(1, 2024)
        + '</m:DataSet></m:GenericData>')


class PsisEnrolmentTest(unittest.TestCase):
    def test_member_ids_of_latest_year(self):
        self.assertEqual(ps.member_ids(SDMX.encode()), [1, 3])

    def test_levels_and_fields(self):
        out = ps.enrolments(table())
        self.assertEqual(out["year"], "2024/2025")
        self.assertEqual(out["nation"]["total"], 2345775)
        self.assertEqual(len(out["provinces"]), 13)
        mun = out["institutions"][0]
        self.assertEqual((mun["id"], mun["name"], mun["pruid"]),
                         (20, "Memorial University of Newfoundland", "10"))
        self.assertEqual((mun["total"], mun["university"], mun["doctoral"], mun["college"]),
                         (18273, 18273, 900, None))
        self.assertEqual(mun["caution"], ["doctoral"])

    def test_suppressed_is_null_and_name_keeps_commas(self):
        college = ps.enrolments(table())["institutions"][1]
        self.assertEqual((college["name"], college["college"]), ("College, Inc.", None))


if __name__ == "__main__":
    unittest.main()

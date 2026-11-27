"""dfrp parser on a tiny synthetic copy of the DFRP XML layout (no network)."""

import io
import unittest

from pipeline.sources import dfrp


def parcel(ha, sgc, lat="", lon=""):
    return (f'<Parcel Number="00"><Land_Area unitofMeasure="ha">{ha}</Land_Area>'
            f'<Location sgc="{sgc}" type="canadian"><Province_E>X</Province_E>'
            f'<Latitude>{lat}</Latitude><Longitude>{lon}</Longitude>'
            '<Positional_Accuracy unitofMeasure="m">10</Positional_Accuracy></Location>'
            '<Structures><Structure><Custodian code="AGR"/></Structure></Structures></Parcel>')


def prop(number, custodian, use, name, *parcels):
    return (f'<Property><Property_Number>{number}</Property_Number>'
            f'<Custodian code="{custodian}"><Name_E>n</Name_E></Custodian>'
            f'<Property_Name_E>{name}</Property_Name_E>'
            f'<Primary_Use_E code="99">{use}</Primary_Use_E>'
            f'<Parcels>{"".join(parcels)}</Parcels></Property>')


XML = ('<?xml version="1.0" encoding="utf-8"?><DirectoryOfFederalRealProperty>'
       + prop("1", "DND", "Military", "CFB Suffield",
              parcel("100.5", "4802001"), parcel("200", "4802002", "50.27", "-111.17"))
       + prop("2", "DND", "Transportation Marine", "Grondines, point of", parcel("1", "2433005"))
       + prop("3", "CAP", "Parks and Recreation", "Halifax Citadel National Historic Site",
              parcel("", "1209034", "44.6475", "-63.58"))
       + prop("4", "AGR", "Military", "Not defence", parcel("1", "1001001"))
       + prop("5", "DND", "Military", "Training Site")
       + "</DirectoryOfFederalRealProperty>")


class DfrpTest(unittest.TestCase):
    def setUp(self):
        self.out = dfrp.properties(io.BytesIO(XML.encode("utf-8")))

    def test_defence_military_only(self):
        self.assertEqual([r["id"] for r in self.out["defence"]], ["1", "5"])

    def test_parcels_summed_and_first_placed_point(self):
        r = self.out["defence"][0]
        self.assertEqual((r["land_ha"], r["parcels"]), (300.5, 2))
        self.assertEqual((r["lat"], r["lon"], r["csduid"], r["pruid"]),
                         (50.27, -111.17, "4802002", "48"))

    def test_missing_values_are_null(self):
        bare = self.out["defence"][1]
        self.assertEqual((bare["land_ha"], bare["lat"], bare["csduid"]), (None, None, None))
        park = self.out["parks_canada"][0]
        self.assertIsNone(park["land_ha"])
        self.assertEqual(park["key"], "halifax citadel national historic site")


if __name__ == "__main__":
    unittest.main()

"""nrcan_900a on a tiny synthetic Map 900A zip (dbf tables only; no network)."""

import struct
import unittest
import zipfile
from io import BytesIO

from pipeline.sources import nrcan_900a

MINE_FIELDS = ["OPERATIO_E", "NAME_E", "OWNER_E", "FACILITY_E", "PRODUCT_E", "PRD_DESC_E",
               "CITY_E", "PROVINCE_E", "LATITUDE", "LONGITUDE"]
FIELD_FIELDS = ["NAME_E", "PRODUCT_E", "PROVINCE_E", "LATITUDE", "LONGITUDE", "Product_Ty"]


def write_dbf(fields, rows, width=40, deleted=()):
    """dBASE III bytes: character fields of `width` bytes, UTF-8 text, one deletion flag each."""
    header_len = 32 + 32 * len(fields) + 1
    out = bytearray(struct.pack("<4sIHH20x", b"\x03\x7e\x01\x01", len(rows), header_len,
                                1 + width * len(fields)))
    for name in fields:
        out += struct.pack("<11sc4xB15x", name.encode("ascii"), b"C", width)
    out += b"\x0d"
    for i, row in enumerate(rows):
        out += b"*" if i in deleted else b" "
        for v in row:
            out += str(v).encode("utf-8").ljust(width, b" ")
    return bytes(out)


def write_zip(mines, fields, deleted=()):
    buf = BytesIO()
    with zipfile.ZipFile(buf, "w") as z:
        z.writestr("900A/900A_75th_ProducingMines.dbf", write_dbf(MINE_FIELDS, mines,
                                                                  deleted=deleted))
        z.writestr("900A/900A_75th_ProducingMines.cpg", "UTF-8")
        z.writestr("900A/900A_75th_OilAndGas.dbf", write_dbf(FIELD_FIELDS, fields))
    return zipfile.ZipFile(BytesIO(buf.getvalue()))


class Nrcan900aTest(unittest.TestCase):
    def setUp(self):
        self.z = write_zip(
            [["Metal mines", "Voisey's Bay", "Vale", "Open-pit", "Base metals",
              "Nickel, copper and cobalt", "", "Newfoundland and Labrador", "56.33", "-62.1"],
             ["Coal mines", "Gone", "X", "", "Coal", "Coal", "", "Alberta", "53", "-117"]],
            [["Hibernia", "Oil", "Newfoundland and Labrador", "46.75", "-48.78", "OIL"]],
            deleted=(1,))

    def test_mines(self):
        (m,) = [nrcan_900a.mine(r) for r in nrcan_900a.layer(self.z, "_ProducingMines")]
        self.assertEqual(m["commodities"], ["Nickel", "copper", "cobalt"])
        self.assertIsNone(m["city"])
        self.assertEqual((m["lat"], m["lon"]), (56.33, -62.1))
        self.assertNotIn("employees", m)

    def test_comma_inside_parentheses_is_one_commodity(self):
        row = {"NAME_E": "Elk", "OPERATIO_E": "Coal mines", "OWNER_E": "", "FACILITY_E": "",
               "PRODUCT_E": "Coal", "PRD_DESC_E": "Coal (metallurgical, thermal) and lime",
               "CITY_E": "", "PROVINCE_E": "British Columbia", "LATITUDE": "50",
               "LONGITUDE": "-115"}
        self.assertEqual(nrcan_900a.mine(row)["commodities"],
                         ["Coal (metallurgical, thermal)", "lime"])

    def test_fields(self):
        (f,) = [nrcan_900a.field(r) for r in nrcan_900a.layer(self.z, "_OilAndGas")]
        self.assertEqual((f["name"], f["kind"], f["province"]),
                         ("Hibernia", "OIL", "Newfoundland and Labrador"))

    def test_accents_survive(self):
        name = "Fonderie Horne, Rouyn-Noranda, Québec"
        data = write_dbf(["NAME_E"], [[name]])
        self.assertEqual(nrcan_900a.dbf_records(data)[0]["NAME_E"], name)


if __name__ == "__main__":
    unittest.main()

"""canvec_transport on a tiny synthetic CanVec zip: dbf + shp per layer (no network)."""

import struct
import unittest
import zipfile
from io import BytesIO

from pipeline.sources import canvec_transport
from test_source_nrcan_900a import write_dbf

ROAD = ["rdcls_en", "rdsc_en", "isnathi_en", "rtenum1", "rtenum2", "rtenum3", "rtenam1_en",
        "pd_en", "ctry_en"]
TRACK = ["classif_en", "owncls_en", "ownnam_en", "opnam_en", "pd_en", "ctry_en"]
AERO = ["intercivid", "featnam_en", "comm_locat", "airpoltyen", "status_en"]


def record(n, kind, parts):
    """One shp record: polyline (3) from parts, multipoint (8) from one part's points."""
    pts = [p for part in parts for p in part]
    xy = struct.pack(f"<{2 * len(pts)}d", *[c for p in pts for c in p])
    if kind == 8:
        body = struct.pack("<i32xi", 8, len(pts)) + xy
    else:
        starts, at = [], 0
        for part in parts:
            starts.append(at)
            at += len(part)
        body = struct.pack(f"<i32xii{len(parts)}i", 3, len(parts), len(pts), *starts) + xy
    return struct.pack(">ii", n, len(body) // 2) + body


def write_shp(kind, geoms):
    recs = b"".join(record(i + 1, kind, g) for i, g in enumerate(geoms))
    return struct.pack(">i20xi", 9994, (100 + len(recs)) // 2) + struct.pack("<ii", 1000, kind) \
        + bytes(64) + recs


def write_zip():
    d = canvec_transport.DIR
    buf = BytesIO()
    with zipfile.ZipFile(buf, "w") as z:
        z.writestr(d + "road_segment_1.dbf", write_dbf(ROAD, [
            ["Freeway", "Multi Lane Highway", "True", "403", "QEW", "", "Queen Elizabeth Way",
             "Ontario", "Canada"],
            ["Not Identified", "Major Road", "False", "", "", "", "", "Maine",
             "United States of America"]]))
        z.writestr(d + "road_segment_1.shp", write_shp(3, [
            [[(-79.12345678, 43.1), (-79.2, 43.2)], [(-79.3, 43.3), (-79.4, 43.4)]],
            [[(-70.0, 45.0), (-70.1, 45.1)]]]))
        z.writestr(d + "track_segment_1.dbf", write_dbf(TRACK, [
            ["Main", "Class 1 Carrier", "CN", "CN", "Saskatchewan", "Canada"]]))
        z.writestr(d + "track_segment_1.shp", write_shp(3, [[[(-106.0, 52.0), (-106.5, 52.1)]]]))
        z.writestr(d + "aerodrome_0.dbf", write_dbf(AERO, [
            ["CYUL", "Aéroport Montréal-Trudeau", "Montréal",
             "National Airports System", "Public Certified"]]))
        z.writestr(d + "aerodrome_0.shp", write_shp(8, [[[(-73.74, 45.47)]]]))
    return zipfile.ZipFile(BytesIO(buf.getvalue()))


class CanvecTransportTest(unittest.TestCase):
    def setUp(self):
        self.out = canvec_transport.transport(write_zip())

    def test_roads_canada_only_with_parts(self):
        (r,) = self.out["roads"]
        self.assertEqual((r["cls"], r["rank"], r["nhs"]), ("Freeway", "Multi Lane Highway", True))
        self.assertEqual(r["routes"], ["403", "QEW"])
        self.assertEqual(r["lines"][0][0], [-79.1235, 43.1])
        self.assertEqual(len(r["lines"]), 2)

    def test_rail(self):
        (t,) = self.out["rail"]
        self.assertEqual((t["cls"], t["owner_cls"], t["province"]),
                         ("Main", "Class 1 Carrier", "Saskatchewan"))

    def test_aerodrome_point_and_accents(self):
        (a,) = self.out["aerodromes"]
        self.assertEqual((a["icao"], a["lat"], a["lon"]), ("CYUL", 45.47, -73.74))
        self.assertEqual(a["community"], "Montréal")

    def test_not_identified_is_null(self):
        self.assertIsNone(canvec_transport.known("Not Identified"))


if __name__ == "__main__":
    unittest.main()

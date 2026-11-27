"""Parsers of the core-slice sources on tiny synthetic inputs (no network)."""

import json
import struct
import unittest

from pipeline.core import tiff
from pipeline.sources import census_population, cgndb, etopo, landcover_2020, sac_2021, sgc_2021
from pipeline.sources import statcan_boundaries


def lzw_encode(data: bytes) -> bytes:
    """TIFF LZW, the inverse of tiff.lzw_decode (tables stay small in these tests)."""
    table = {bytes([i]): i for i in range(256)}
    codes, width, nxt, w = [(256, 9)], 9, 258, b""
    for c in data:
        wc = w + bytes([c])
        if wc in table:
            w = wc
            continue
        codes.append((table[w], width))
        table[wc], nxt, w = nxt, nxt + 1, bytes([c])
        if nxt >= (1 << width) and width < 12:
            width += 1
    codes += [(table[w], width), (257, width)]
    bits = "".join(format(code, f"0{n}b") for code, n in codes)
    bits += "0" * (-len(bits) % 8)
    return int(bits, 2).to_bytes(len(bits) // 8, "big")


def bigtiff(ifds: list[dict]) -> bytes:
    """A little-endian BigTIFF holding `ifds` ({tag: (type, values)}), plus tile data after them.

    A tile is given as tag 324 = (16, [bytes, ...]); its offsets and counts are filled in."""
    blobs = [t for ifd in ifds for t in ifd.get(tiff.TILE_OFFSETS, (0, []))[1]]
    head = 16
    sizes = [8 + 20 * len(ifd) + 8 for ifd in ifds]
    extra_at = head + sum(sizes)
    extra, layout = bytearray(), []
    for ifd in ifds:
        entries = []
        for tag in sorted(ifd):
            typ, vals = ifd[tag]
            if tag == tiff.TILE_OFFSETS:
                vals = [0] * len(vals)
            code, size = tiff.TYPES[typ]
            raw = struct.pack("<" + code * len(vals), *vals)
            if len(raw) > 8:
                at = struct.pack("<Q", extra_at + len(extra))
                entries.append((tag, typ, len(vals), at, raw))
                extra += raw
            else:
                entries.append((tag, typ, len(vals), raw.ljust(8, b"\0"), None))
        layout.append(entries)
    data_at = extra_at + len(extra)
    offsets = []
    for blob in blobs:
        offsets.append(data_at)
        data_at += len(blob)
    out, pos, k = bytearray(b"II" + struct.pack("<HHHQ", 43, 8, 0, head)), head, 0
    for i, entries in enumerate(layout):
        out += struct.pack("<Q", len(entries))
        for tag, typ, n, val, raw in entries:
            if tag == tiff.TILE_OFFSETS:
                at = struct.unpack("<Q", val)[0] if raw else None
                packed = struct.pack("<" + "Q" * n, *offsets[k : k + n])
                k += n
                if at is None:
                    val = packed.ljust(8, b"\0")
                else:
                    extra[at - extra_at : at - extra_at + len(packed)] = packed
            out += struct.pack("<HHQ", tag, typ, n) + val
        pos += sizes[i]
        out += struct.pack("<Q", pos if i + 1 < len(layout) else 0)
    return bytes(out + extra + b"".join(blobs))


class TiffTest(unittest.TestCase):
    def test_lzw_round_trip(self):
        data = bytes([1, 1, 1, 2, 2, 18, 18, 18, 18, 0, 0] * 60 + list(range(256)) * 3)
        self.assertEqual(tiff.lzw_decode(lzw_encode(data)), data)

    def test_overview_raster(self):
        full = {tiff.WIDTH: (3, [40]), tiff.HEIGHT: (3, [20]),
                tiff.PIXEL_SCALE: (12, [30.0, 30.0, 0.0]),
                tiff.TIEPOINT: (12, [0.0, 0.0, 0.0, -1000.0, 500.0, 0.0])}
        tiles = [bytes([k + 1] * 12 + [17] * 4) for k in range(4)]  # 4x4 tiles, one class each
        ov = {tiff.WIDTH: (3, [6]), tiff.HEIGHT: (3, [5]), tiff.COMPRESSION: (3, [5]),
              tiff.TILE_W: (3, [4]), tiff.TILE_H: (3, [4]),
              tiff.TILE_OFFSETS: (16, [lzw_encode(t) for t in tiles]),
              tiff.TILE_COUNTS: (4, [len(lzw_encode(t)) for t in tiles])}
        b = bigtiff([full, ov])
        self.assertEqual(len(tiff.read_ifds(b)), 2)
        r = landcover_2020.raster(b, 1)
        self.assertEqual((r["cols"], r["rows_n"]), (6, 5))
        self.assertEqual(r["dx"], 40 * 30 / 6)
        self.assertEqual(r["dy"], -20 * 30 / 5)
        self.assertEqual(r["x0"], -1000 + 100)
        self.assertEqual(r["y0"], 500 - 60)
        codes = [[r["legend"][ch] for ch in row] for row in r["rows"]]
        self.assertEqual(codes[0], [1, 1, 1, 1, 2, 2])
        self.assertEqual(codes[3], [17, 17, 17, 17, 17, 17])
        self.assertEqual(codes[4], [3, 3, 3, 3, 4, 4])


class StatcanTest(unittest.TestCase):
    def test_features_and_failures(self):
        props = {"PRUID": "62", "PRENAME": "Nunavut", "PREABBR": "Nvt.", "LANDAREA": 1.5}
        ring = [[-80, 60], [-79, 60], [-79, 61], [-80, 60]]
        geom = {"type": "Polygon", "coordinates": [ring]}
        ok = {"type": "FeatureCollection", "features": [{"properties": props, "geometry": geom}]}
        rows = statcan_boundaries.rows(statcan_boundaries.features(json.dumps(ok), "pr"),
                                       {"pruid": "PRUID", "abbr": "PREABBR"})
        self.assertEqual(rows[0]["pruid"], "62")
        self.assertEqual(rows[0]["abbr"], "Nvt.")
        self.assertEqual(len(rows[0]["rings"][0]), 4)
        for bad in ({"error": {"code": 500}}, {**ok, "exceededTransferLimit": True},
                    {**ok, "properties": {"exceededTransferLimit": True}},
                    {**ok, "features": []}, {}):
            with self.assertRaises(ValueError):
                statcan_boundaries.features(json.dumps(bad), "pr")


class TableSourcesTest(unittest.TestCase):
    def test_sac(self):
        page = ('<li class="list-group-item indent-2"><a href="x">505 - Ottawa &#45; Gatineau</a>'
                '<li class="list-group-item indent-3">2481017 - Gatineau'
                '<li class="list-group-item indent-3">3506008 - Ottawa'
                '<li class="list-group-item indent-2"><a href="y">001 - St&#46; John&#39;s</a>'
                '<li class="list-group-item indent-3">1001519 - St&#46; John&#39;s')
        areas = sac_2021.parse(page, True)
        self.assertEqual([a["cmauid"] for a in areas], ["505", "001"])
        self.assertEqual(areas[0]["title"], "Ottawa - Gatineau")
        self.assertEqual(areas[1]["csds"], [{"csduid": "1001519", "name": "St. John's"}])
        self.assertTrue(areas[0]["metro"])
        with self.assertRaises(ValueError):
            sac_2021.parse("<html>busy</html>", False)

    def test_sgc_territory_flag(self):
        text = ("Level,Hierarchical structure,Code,Class title\n"
                "1,Geographical region of Canada,5,British Columbia\n"
                "2,Province and territory,59,British Columbia\n"
                "3,Census division,5901,East Kootenay\n"
                "1,Geographical region of Canada,6,Territories\n"
                "2,Province and territory,60,Yukon\n"
                "2,Province and territory,62,Nunavut\n")
        self.assertEqual(sgc_2021.provinces(text), [
            {"pruid": "59", "name": "British Columbia", "territory": False},
            {"pruid": "60", "name": "Yukon", "territory": True},
            {"pruid": "62", "name": "Nunavut", "territory": True}])

    def test_census_population(self):
        pop = census_population.POP
        text = (f'"REF_DATE","GEO","DGUID","Coordinate","{pop}","Symbols"\n'
                '"2021","Canada","2021A000011124","1","36991981",\n'
                '"2021","Nunavut","2021A000262","2","36858",\n'
                '"2021","Division No.  1","2021A00031001","3","271878",\n'
                '"2021","Kanesatake","2021A00052472802","4",,".."\n'
                '"2021","Iqaluit","2021A00056204003","5","7429",\n\n\n')
        out = census_population.counts(text)
        self.assertEqual(out["nation"], 36991981)
        self.assertEqual(out["provinces"], {"62": 36858})
        self.assertEqual(out["divisions"], {"1001": 271878})
        self.assertEqual(out["csds"], {"2472802": None, "6204003": 7429})
        self.assertEqual(out["names"]["6204003"], "Iqaluit")

    def test_cgndb(self):
        head = ("CGNDB ID,Geographical Name,ISO Language Code,Language,Syllabic Form,"
                "Generic Term,Generic Category,Concise Code,Toponymic Feature ID,Latitude,"
                "Longitude,Location,Province - Territory,Relevance at Scale,Decision Date,Source\n")
        rows = ("ABCDE,Iqaluit,,,,City,Populated Place,CITY,x,63.75,-68.517,,Nunavut,1,d,s\n"
                "FGHIJ,Frobisher Bay,,,,Bay,Water Feature,BAY,x,63.0,-67.0,,Nunavut,1,d,s\n")
        want = {"id": "ABCDE", "name": "Iqaluit", "code": "CITY", "province": "Nunavut",
                "lat": 63.75, "lon": -68.517}
        self.assertEqual(cgndb.places(head + rows), [want])

    def test_etopo_bands_do_not_repeat_rows(self):
        out = {"lat": [], "lon": [], "alt": []}
        etopo.read_band("latitude,longitude,altitude\ndegrees_north,degrees_east,m\n"
                        "59.9167,-100.0,250\n60.0,-100.0,260\n", 60, out)
        etopo.read_band("latitude,longitude,altitude\ndegrees_north,degrees_east,m\n"
                        "60.0,-100.0,260\n60.0833,-100.0,NaN\n", None, out)
        self.assertEqual(out, {"lat": [59.9167, 60.0], "lon": [-100.0, -100.0], "alt": [250, 260]})
        self.assertIn("(32.5):5:(60)", etopo.url(*etopo.BANDS[0]))


if __name__ == "__main__":
    unittest.main()

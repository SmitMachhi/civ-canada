# World (base map) sources: Canadian replacements

Working state for the port. Delete once these sources are ported.
Verified 2026-11-27 (UTC) with Python `urllib`, User-Agent `civ-canada-research/0.1`. Samples in
`%TEMP%\claude\c015471426133669\7160b965-8b7b-4cf7-b610-288898b07f9e\scratchpad\research-world\` (scratch, may vanish).
"bytes" = bytes received. The ArcGIS REST and ERDDAP responses are generated per request, so they send no
Content-Length or Last-Modified.

## Blocker: StatCan www12 / www150 pages are behind a Cloudflare JS challenge

- `https://www12.statcan.gc.ca/census-recensement/2021/geo/sip-pis/boundary-limites/files-fichiers/lpr_000b21a_e.zip`
  and the `lcd_`, `lcsd`, `lcma` files in `a`, `b`, `f` and `g` forms all return **403**, text/html, about 21.8 KB:
  "Security Check", `_cf_chl_opt`, "Enable JavaScript and cookies". The same happens with a browser User-Agent.
  This is bot detection: do not try to get around it.
- Same on `https://www150.statcan.gc.ca/n1/en/catalogue/92-160-X` (403).
- These are NOT blocked: `www150.statcan.gc.ca/n1/tbl/csv/*.zip` (206), `www150.statcan.gc.ca/t1/wds/rest/*` (200),
  `www.statcan.gc.ca` (200), `www23.statcan.gc.ca/imdb` (200, slow), `geo.statcan.gc.ca` (200).
- The open.canada.ca records for StatCan boundary files (CKAN `package_show`) link to www12 only. Two CKAN searches
  ("boundary files 2021 census", "2021 Census boundary file provinces") found no 2021 boundary record; the newest
  were 2016. That rests on those two searches only.
- So every StatCan geography below comes from the **ArcGIS REST service `geo.statcan.gc.ca/geo_wa`**: plain GET URLs
  that return GeoJSON in lon/lat.

---

## census_boundaries -> StatCan 2021 Cartographic Boundary Files (CBF), via ArcGIS REST

- Service: `https://geo.statcan.gc.ca/geo_wa/rest/services/2021/Cartographic_boundary_files/MapServer`
  (ArcGIS 11.5, `maxRecordCount` 6000, query formats JSON, geoJSON, PBF). Layers: 0 PR, 4 CD, 6 CMA, 7 PC, 9 CSD, 13 DB.
- URL pattern (proven):
  `.../MapServer/{layer}/query?where=1%3D1&outFields=<fields>&outSR=4326&maxAllowableOffset=0.01&geometryPrecision=5&f=geojson`
- Verified:
  | layer | fields | features | status / type / bytes |
  |---|---|---|---|
  | 0 PR | PRUID, DGUID, PRNAME, PRENAME, PRFNAME, PREABBR, PRFABBR, LANDAREA | 13 | 200 application/geo+json 16,676,800 |
  | 4 CD | CDUID, DGUID, CDNAME, CDTYPE, LANDAREA, PRUID | 293 | 200 application/geo+json 17,047,196 |
  | 6 CMA | CMAUID, CMAPUID, DGUID, CMANAME, CMATYPE, LANDAREA, PRUID | 156 parts (152 areas) | 200 application/geo+json 680,939 |
  | 9 CSD | CSDUID, DGUID, CSDNAME, CSDTYPE, LANDAREA, PRUID | 5,161 (`returnGeometry=false`) | 200 application/json 609,383 |
  | 9 CSD, `where=PRUID='62'` | with geometry | 31 | 200 application/geo+json 6,115,569 |
  | 7 PC | PCUID, PCNAME, PCTYPE, PCCLASS, LANDAREA, PRUID | 1,030 (count only) | 200 |
- Coverage: all 13 PRUIDs (10,11,12,13,24,35,46,47,48,59,60,61,62). PR bbox lon -141.018..-52.619, lat 41.681..83.137
  (Alert/Ellesmere included). CDs by PR: NL 11, PE 3, NS 18, NB 15, QC 98, ON 49, MB 23, SK 18, AB 19, BC 29, YT 1, NT 6, NU 3.
- Licence: the service metadata says "Open Government Licence - Canada (http://open.canada.ca/en/open-government-licence-canada)".
  StatCan's own terms (`https://www.statcan.gc.ca/en/terms-conditions/open-licence`, fetched, 200) ask for:
  "Source: Statistics Canada, name of product, reference date. Reproduced and distributed on an "as is" basis with the
  permission of Statistics Canada." or, for derived work: "Adapted from Statistics Canada, name of product, reference
  date. This does not constitute an endorsement by Statistics Canada of this product."
  Suggested credit: "Adapted from Statistics Canada, 2021 Census Cartographic Boundary Files, 2022-09-21. This does not
  constitute an endorsement by Statistics Canada of this product."
- Format: GeoJSON FeatureCollection, UTF-8 (accents are correct bytes, e.g. `T\xc3\x89`). Parse with `json`, then
  upstream's `geojson_rings()` and `load_geojson()` unchanged. Upstream reads Census KML via `read_kml_placemarks`;
  that reader is not needed here.
- Geography and vintage: 2021 Census geography. Service publication date 2022-09-21. Native CRS is EPSG:3347
  (Statistics Canada Lambert); `outSR=4326` makes the server reproject to lon/lat.
- Caveats:
  - The www12 zip downloads are **not proven** (403 challenge, see above). REST is the only proven route.
  - CBF is clipped to the shoreline and the **Great Lakes are cut out**. Point tests on the PR 35 polygon: Lake Ontario,
    Huron and Superior are outside, and so is Hudson Bay. **Lake Winnipeg, Great Slave Lake and Lake Nipigon are inside**
    (land). Keep upstream's rule that checks lake first, using Natural Earth lakes.
  - `maxAllowableOffset` (here 0.01 degrees, about 1 km) does work: the PEI polygon has 43,044 vertices without it
    and 809 with it. It simplifies **each feature on its own**, so neighbouring polygons may not meet exactly.
    Upstream already tolerates this with its 7-sample majority and sliver fix.
  - Size: PR at 0.01 degrees is still 760k vertices and 16.7 MB because of the Arctic coastline. The full CSD layer with
    geometry is about 40 MB or more (Nunavut alone is 6.1 MB), so fetch it **paged by `PRUID`**, one request per province.
  - There is no `exceededTransferLimit` on any query above, but keep a check for it: the record cap is 6000.
  - CMA layer: Ottawa-Gatineau (505), Hawkesbury (502), Campbellton (330) and Lloydminster (840) each come as 2 parts
    (`CMAPUID` = PR + CMAUID). Group them by `CMAUID`.
- Vintage option, **2026**: `.../services/2026/Cartographic_boundary_files/MapServer` and
  `.../2026/Generalized_cartographic_boundary_files/MapServer` (published 2026-11-18). The generalized layer counts are
  PR 13, CD 290, CSD 5,046, with **no CMA or PC layer yet**. The 2026 generalized PR layer at full detail was 200,
  39,107,903 bytes, 1.83M vertices (no `maxAllowableOffset`). Recommend **2021**, because every 2021 Census table
  (the ACS equivalent) is on 2021 geography. Whether any 2026 Census counts have been released was not checked here.

## census_gazetteer -> land area: StatCan `LANDAREA`; city points: NRCan CGNDB

### Land area (upstream `ALAND` for counties)
- Use the `LANDAREA` attribute (km²) on the REST layers above (PR, CD, CSD, CMA). Proven in the same responses.
  The sum of the 2021 PR `LANDAREA` is 8,788,703 km².
- There is no separate Gazetteer file to fetch.

### City locations (upstream Gazetteer `INTPTLAT/INTPTLONG` of places)
- Source: Natural Resources Canada, Canadian Geographical Names Database (CGNDB).
- URL: `https://ftp.maps.canada.ca/pub/nrcan_rncan/vector/geobase_cgn_toponyme/prov_csv_eng/cgn_canada_csv_eng.zip`
- Verified: 200, application/zip, 16,268,593 bytes, Last-Modified Wed, 25 Nov 2026 04:53:49 GMT. One member,
  `cgn_canada_csv_eng.csv` (77,005,102 bytes, dated 2026-11-24), 366,243 rows.
- Columns: CGNDB ID, Geographical Name, ISO Language Code, Language, Syllabic Form, Generic Term, Generic Category,
  Concise Code, Toponymic Feature ID, Latitude, Longitude, Location, Province - Territory, Relevance at Scale,
  Decision Date, Source.
- Licence: OGL-Canada. The CKAN record "Canadian Geographical Names - CGN" (`e27c6eba-3c5d-4051-9db2-082dc6411c2c`,
  org nrcan-rncan, `license_id` `ca-ogl-lgo`) links to this `prov_csv_eng/` folder. Attribution (OGL text, fetched):
  "Contains information licensed under the Open Government Licence – Canada." Link: https://open.canada.ca/en/open-government-licence-canada
- Format: zip, then CSV (UTF-8 with BOM). Parse with `zipfile` + `csv.DictReader` after `decode("utf-8-sig")`,
  the same way upstream reads the Gazetteer.
- Coverage: all 13 PR/T. Examples: Iqaluit CITY 63.75,-68.517; Whitehorse CITY 60.724,-135.056; Alert UNP 82.5,-62.367.
- Caveats:
  - **No StatCan code (CSDUID) in it.** You have to join on name + province.
  - Test: for the 152 CMA/CA names (taking the part before " - " or " / ") among Concise Code CITY/TOWN/VILG/MUN1/MUN2/HAM,
    the rule "exactly one hit, else exactly one CITY hit" resolves **149 of 152**. Unresolved:
    - Norfolk (547): no match.
    - Lloydminster (840): two CITY points, one in AB and one in SK.
    - Squamish (934): two hits, neither a CITY.
  - Quebec names often have both a MUN1 and a CITY point.
  - Of the 149 matched points, **145 fall inside their own CMA/CA polygon** (2021 CBF at 0.01 degrees). Four do not:
    Saint John, Bathurst, Ladysmith and Prince Rupert. All are coastal, so the point probably sits just off the
    clipped shoreline; this was not checked. Snap such a point to the CMA's land.
  - Alternative with no join problem: an interior point computed from the CSD polygon (StatCan REST, above). It is
    derived geometry, not a published point.

## cbsa_delineation -> StatCan CMA/CA (Statistical Area Classification, SGC 2021 variant)

- Concept: StatCan builds CMAs and CAs from **CSDs, not CDs**. Upstream's "member counties" logic therefore does not
  carry over at CD level.
- Membership source: StatCan IMDB, "Variant of SGC 2021 for Statistical area classification" (TVD=1348193).
  - CMAs: `https://www23.statcan.gc.ca/imdb/p3VD.pl?Function=getVDStruct&TVD=1348193&CVD=1348194&CPV=A&CST=01012021&CLV=1&MLV=3`
    -> 200, text/html, 96,157 bytes, 2026-11-27 00:32:11 GMT. 41 CMAs, 579 member CSDs.
  - CAs: same URL with `CPV=B` -> 200, text/html, 109,642 bytes, 00:32:31 GMT. 111 CAs, 428 member CSDs.
  - `CPV=C` (CSDs outside any CMA/CA) **timed out** after 120 s and was not needed. The whole-variant struct page
    (`CLV=0`) returned **503**. The A and B pages are enough.
- Format: HTML. Areas are `<li class="list-group-item indent-2"><a ...>535 - Toronto</a>` and member CSDs are
  `<li class="list-group-item indent-3">3520005 - Toronto`. Parse with `html.parser` or a regex (stdlib). Names are
  HTML entities (`&#45;`, `&#233;`), so run `html.unescape`.
- Polygons and type: CMA layer 6 on the REST service (above): 152 areas, `CMATYPE` B 41, D 105 parts, K 9 parts
  (D+K = 111 areas). B = CMA and D/K = CA is **inferred** from the counts matching SAC A (41) and B (111). The meaning
  of D versus K was not fetched.
- Join check: the 152 SAC area codes equal the 152 REST `CMAUID`s, and all 1,007 SAC member CSD codes exist in the REST
  CSD layer's `CSDUID`s.
- Licence: StatCan Open Licence / OGL-Canada, same attribution as the boundaries ("Adapted from Statistics Canada,
  Standard Geographical Classification (SGC) 2021, Statistical Area Classification variant").
- Coverage: every PR/T except **Nunavut (no CMA or CA)**. **PEI has no CMA**, only two type-D areas (Charlottetown,
  Summerside).
  YT has Whitehorse (CA 990) and NT has Yellowknife (CA 995).
- Gaps compared with upstream:
  - **No "principal city" list exists.** The SAC member list is in CSD code order (Toronto's begins with Pickering).
    The implementer needs a published rule. Options: the CSD whose name equals the CMA name (multi-name CMAs such as
    "Kitchener - Cambridge - Waterloo" take the first name); or the largest member CSD by 2021 population (needs the
    population table, another worker's domain).
  - Also fetched, from www.statcan.gc.ca: the SGC 2021 structure CSV (PR > CD > CSD),
    `https://www.statcan.gc.ca/en/statistical-programs/document/sgc-cgt-2021-structure-eng.csv`
    -> 200, text/csv, 239,897 bytes. It has no CMA column.
- Recommendation: build the metro footprint by **sampling hexes against the CMA polygons directly**, rather than via
  member counties. Use the SAC CSD list wherever data must be summed from CSDs (GDP, population).

## etopo -> keep ETOPO1 via NOAA ERDDAP (same dataset, wider window)

- URL (same as upstream): `https://coastwatch.pfeg.noaa.gov/erddap/griddap/etopo180.csv?altitude[(lat0):S:(lat1)][(lon0):S:(lon1)]`
  (brackets percent-encoded as `%5B`/`%5D`).
- Dataset metadata (`/erddap/info/etopo180/index.csv`, 200, 5,273 bytes): lat -90..90, lon -180..180, resolution
  1/60 degree, "Ice Surface" version (it includes the tops of the Greenland ice sheet and Arctic ice caps).
- Verified:
  - lat 40..84, lon -145..-50, stride 5: 200, text/csv, **20,337,638 bytes**, 603,589 rows, 0 NaN, max 5,648 m.
  - Ellesmere, lat 82.5..83.1: real values (e.g. 82.5,-77.5 = 1,245 m).
  - Map-frame corners (see design Q2) are all real values: 69,-178.5 = -36 m; 62.3,-8.5 = -176 m;
    32.7,-61.5 = -4,579 m; 88.7,-70 = -1,805 m.
  - Thinned polar band: lat 75..89 stride 5, lon -178.5..-8 stride 20: 200, 2,975,611 bytes.
- Licence (dataset `license` attribute, fetched): "The data may be used and redistributed for free but is not
  intended for legal use...". US Government work, public domain.
  Citation from the `references` attribute: "Amante, C. and B. W. Eakins, ETOPO1 1 Arc-Minute Global Relief Model:
  Procedures, Data Sources and Analysis. NOAA Technical Memorandum NESDIS NGDC-24, 19 pp, March 2009." Acknowledgement: "NOAA NGDC".
- Format: CSV with a header row and a units row. Upstream's parser works unchanged.
- Caveats:
  - The window must cover the **projected map frame**, not Canada's lon/lat box. For Albers 50/70/40/-96 the frame
    reaches lon -178.4..-8.4 and lat 32.8..about 88.8.
  - One box at stride 5 is about 46 MB. Use **latitude bands with lon stride about 5/cos(lat)** so samples stay about
    9 km apart:
    - 32.5..60 at 5/5: about 678k rows, about 23 MB (33.7 bytes/row, measured)
    - 60..75 at 5/10: about 185k rows, about 6 MB
    - 75..89 at 5/20: measured 3.0 MB
    - Total about 32 MB in 3 files. The `etopo` source then reads three files.
  - ETOPO1 has been superseded by NOAA's ETOPO 2022. Upstream uses ETOPO1, so the same version keeps parity.

## nlcd -> NRCan / CCRS "2020 Land Cover of Canada" (30 m, NALCMS legend)

- open.canada.ca record `ee1580ab-a23d-4f86-a09b-79763677eb47`. Licence `ca-ogl-lgo`, URL https://open.canada.ca/en/open-government-licence-canada.
- URL: `https://datacube-prod-data-public.s3.ca-central-1.amazonaws.com/store/land/landcover/landcover-2020-classification.tif`
- Verified:
  - HEAD: 200, image/tiff, **2,107,707,760 bytes**, Last-Modified Tue, 12 Mar 2024 19:17:54 GMT.
  - Range 0-65535: **206**, Content-Range bytes 0-65535/2107707760.
- File (parsed with `struct`):
  - BigTIFF, little-endian, tiled 512x512, Compression 5 (**LZW**), Predictor 1, 8-bit paletted.
  - GDAL_NODATA 0. ProjectedCSType **3979** ("NAD83(CSRS) / Canada Atlas Lambert", LCC lat1 49, lat2 77, lat0 49,
    lon0 -95, GRS80).
  - Tiepoint (-2600010, 3914940). Pixel 30 m. Full size 190,001 x 160,001.
- Overviews in the same file:
  | IFD | size | pixel | tiles | bytes |
  |---|---|---|---|---|
  | 5 | 5,937x5,000 | 960 m | 120 | 2,106,590 (offsets 2,680,127..4,786,793) |
  | 6 | 2,968x2,500 | 1,920 m | 30 | **559,145** (offsets 2,120,742..2,678,944) |
  | 9 | 371x312 | | 1 | |
  - The 960 m and coarser overviews (IFD5 to IFD9) and all IFD headers and tile indexes sit in bytes
    **0..4,787,668** (the last IFD5 tile ends there; IFD6 tiles end at 2,680,118). The finer IFD0 to IFD4 levels are
    elsewhere in the file.
  - How to fetch: upstream's `core.fetch.download()` takes `headers=`, and `_fetch_to` accepts any 2xx, so
    `download(..., headers={"Range": "bytes=0-4787668"}, expect_binary=True)` saves that block. The manifest
    sha256/bytes then describe the block, not the 2.1 GB file. `download_prefix()` does not fit: it filters text rows
    by a line prefix, it does not count bytes.
  - IFD6 is about 2 km, the same as upstream's 2 km NLCD grid.
- Decode proof (stdlib only, a 40-line pure-Python TIFF-LZW decoder):
  - The IFD9 tile and IFD6 tiles 2, 3, 15, 19, 22 and 27 were fetched by Range (5,037 to 42,361 bytes each) and each
    decodes to exactly 262,144 px.
  - Pixel lookups through an ellipsoidal LCC (EPSG:3979) forward:
    - Toronto, Regina and Iqaluit -> 17 (urban)
    - Boreal Quebec 50N 74W -> 1 (needleleaf)
    - Ellesmere 81N 77W and Alert -> 16 (barren)
    - Lake Superior, US side -> 0 (nodata)
  - The Ellesmere tile holds classes 12, 13, 16, 18 and **19 (snow/ice, 15,668 px)**.
- Legend (from `.../landcover/ClassIndex_v2.pdf`, 200, application/pdf, 132,292 bytes):
  1 temperate/sub-polar needleleaf forest · 2 sub-polar taiga needleleaf forest · 5 temperate/sub-polar broadleaf
  deciduous forest · 6 mixed forest · 8 temperate/sub-polar shrubland · 10 temperate/sub-polar grassland ·
  11 sub-polar/polar shrubland-lichen-moss · 12 sub-polar/polar grassland-lichen-moss · 13 sub-polar/polar
  barren-lichen-moss · 14 wetland · 15 cropland · 16 barren land · 17 urban and built-up · 18 water · 19 snow and ice.
- Attribution (OGL-Canada): "Contains information licensed under the Open Government Licence – Canada." Name the
  product: "2020 Land Cover of Canada, Canada Centre for Remote Sensing, Natural Resources Canada".
- Coverage: Canada only, all provinces and territories including the Arctic Archipelago. Foreign land is 0, as
  upstream's NLCD is outside CONUS.
- Parse note: stdlib can read it, but needs new code, not upstream's `nlcd.py`:
  - BigTIFF IFD reader (`struct`)
  - TIFF-LZW decoder (no stdlib codec; `zlib` does not apply): MSB-first codes of 9 to 12 bits, clear code 256,
    end code 257, "early change" (widen one code before the table fills)
  - **Ellipsoidal LCC forward for EPSG:3979.** Upstream only has `AlbersEllipsoid` for EPSG:5070.
  - Prototype scripts (scratch): `scratchpad\world-tools\tiffhdr.py`, `lzwtile.py`, `lzwtile_lib.py`, `lc_ifd6.py`.
- Gaps against NLCD classes:
  - **No pasture/hay** (NLCD 81). Class 15 cropland is the only agricultural class. Partial source: AAFC Annual Crop
    Inventory (below).
  - **No developed intensity levels** (21/22/23/24). There is one urban class (17), so upstream's "22+23+24 >= 30%"
    rule must become a class-17 share. NLCD 21 (developed open space) has no equivalent.
  - **No woody vs emergent wetland split** (90/95): one class, 14.
  - Polar classes 11/12/13 have no NLCD equivalent. The cover table needs new mapping rules.
- Other caveats:
  - The **overview resampling method is not recorded** in the file (producer "PCI Geomatica"). Nearest versus mode
    is unknown; verify against full-resolution tiles or document it.
  - Vintage 2020.
- Partial source for pasture: AAFC Annual Crop Inventory 2024. CKAN "Annual Crop Inventory", OGL-Canada,
  copyright "Agriculture and Agri-Food Canada".
  - Service: `https://agriculture.canada.ca/imagery-images/rest/services/annual_crop_inventory/2024/ImageServer`
    (30 m, U8; Web Mercator 3857 extent).
  - Proof: `exportImage?bbox=-11700000,6400000,-11600000,6500000&bboxSR=3857&size=100,100&format=tiff&compression=None&interpolation=RSP_NearestNeighbor&f=image`
    returned 200, image/tiff, 17,554 bytes, uncompressed tiled TIFF (readable with `struct`).
  - `/legend?f=json`: 200, 25,852 bytes, 75 classes, including **"Pasture/forages"**, "Grassland" and "Urban/developed".
    The legend gives labels only, not pixel values; `rasterAttributeTable` came back empty. The pasture pixel code is
    **unverified**.
  - Coverage per the service description: "all Canadian provinces and the Yukon Territory". NT and NU are not
    covered, so pasture there must be null, not 0.

## natural_earth / natural_earth_roads -> keep Natural Earth v5.1.2 (same pinned URLs)

- Base: `https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/<name>.geojson`
- Verified (all 200, `text/plain; charset=utf-8`, full download, Content-Length equals bytes):
  | file | bytes |
  |---|---|
  | ne_50m_admin_0_countries | 3,083,490 |
  | ne_50m_lakes | 876,018 |
  | ne_50m_rivers_lake_centerlines | 827,318 |
  | ne_10m_lakes | 5,043,554 |
  | ne_10m_rivers_lake_centerlines | 7,307,743 |
  | ne_10m_railroads | 39,598,080 |
  | ne_10m_roads | 50,474,096 |
  | ne_50m_admin_1_states_provinces (HEAD) | 2,325,694 |
  | ne_10m_admin_0_countries (HEAD) | 13,287,234 |
- Licence (terms page `https://www.naturalearthdata.com/about/terms-of-use/`, fetched 200): "All versions of Natural
  Earth raster + vector map data found on this website are in the public domain." "No permission is needed to use
  Natural Earth. Crediting the authors is unnecessary." Optional credit: "Made with Natural Earth. Free vector and
  raster map data @ naturalearthdata.com."
- Format: GeoJSON. Upstream `load_geojson` and `geojson_rings`/`geojson_lines` work unchanged. The `BBOX` constant
  must become the projected frame.
- Coverage, as **box counts**: features with a vertex in lon -141.1..-52.5, lat 41.6..83.2. The box includes the
  northern US. Per-territory road and rail coverage was not tested.
  - 50m lakes: 146 (39 north of 60N). Includes Great Bear, Great Slave, Winnipeg, Superior, Nettilling.
  - 10m lakes: 439 (165 north of 60N).
  - 50m rivers: 75 (19 north of 60N). Includes Mackenzie, Yukon, Back, Thelon, Nelson, Churchill, Fraser, St. Lawrence.
  - 10m rivers: 195.
  - 10m railroads: 514 in the bbox (no country field; `continent` = North America); only 4 reach north of 60N.
  - 10m roads: 900 features with `sov_a3 == "CAN"`, northernmost lat 69.45.
    - type: 679 Secondary Highway, 149 Major Highway, 67 Ferry Route, 5 Beltway
    - level: 503 State, 153 Federal, 73 Interstate, 67 Ferry, 33 Other, 71 none
- Caveats:
  - NE's `level` values are US words. On Canadian roads, "Interstate" features carry route names 1, 20, 55, 40, 440
    and 10, so they are NE's tiers, not Canadian designations. The port must relabel them.
  - Railroads have no country field: clip them to Canadian land, as upstream clips to US land.
  - Generalised line work; NE says the road alignment dates from v1.5/v2.0.

---

## Design answers

### Q1. Equivalents and unit counts (2021 geography, counts proven above)
- **state -> province/territory (PR): 13** (10 provinces + 3 territories). Key `PRUID` (2 digits). Abbreviation:
  StatCan `PREABBR` is "N.L.", "P.E.I.", ... There is no 2-letter code in the file; the Canada Post 2-letter codes
  would be a hand-typed table.
- **county**, options:
  - (a) **Census division (CD): 293**. Nearest administrative analogue (counties, MRCs, regional districts,
    "Division No."). Covers everything; NU 3, NT 6, YT 1. Coarse: about 30,000 km² average, so the territories become
    a few huge units.
  - (b) **Census subdivision (CSD): 5,161**. Municipal level. CMAs/CAs are made of whole CSDs, so metro sums are exact.
    Small populations are more often suppressed in tables.
  - Recommend **CD** for the "county" lenses and lookup (closer to a US county in role, fewer suppressed cells), and
    **CSD** only where metro membership must be summed.
- **metro (CBSA) -> CMA + CA: 152** (41 CMAs + 111 CAs), 156 polygon parts. CMATYPE B = CMA (like a metro), D/K = CA
  (like a micro). Nunavut has none, PEI has no CMA.
  - Gaps: there are no principal cities (see cbsa_delineation), and membership is by CSD, not county.

### Q2. Projection and hex count
Upstream: spherical `Albers(29.5, 45.5, 37.5, -96)`, hard-coded in `MapProjection.__post_init__` (the port must pass
parameters). 25 km hexes, 200 km margin. Hex area = 3√3/2 · 25² = 1,623.8 km².
All numbers below are from the Natural Earth 50m Canada outline, using upstream's own formulas.

| option | parameters (lat1, lat2, lat0, lon0) | frame km (incl. margin) | grid | land-centre hexes | scale along parallels at 50/60/70/83N |
|---|---|---|---|---|---|
| A (recommended) | 50, 70, 40, -96 (ESRI:102001 "Canada Albers Equal Area Conic") | 5,788 x 4,907 | 135 x 132 = 17,820 | 6,079 | 1.000 / 0.985 / 1.000 / 1.344 |
| B | 49, 77, 49, -95 (parallels of EPSG:3979) | 5,758 x 5,018 | 134 x 135 = 18,090 | 6,093 | 0.997 / 0.976 / 0.972 / 1.136 |
| upstream check | 29.5, 45.5, 37.5, -96, lower 48 | 4,596 x 2,893 (no margin) | 117 x 89 (upstream ships 117 x 90) | 4,881 | |

- Land hexes: 6,079 counts NE's outline, which includes inland lakes. From StatCan `LANDAREA` (8,788,703 km²):
  8,788,703 / 1,623.8 ≈ **5,410**. Expect about 5,400 to 6,100 land hexes, depending on how lakes are classed.
  That is about 1.1 to 1.25x the lower 48, on a grid with 1.7x as many cells.
- Recommend **A**. It is a named standard, has no distortion at 50 and 70N, and its frame stays east of the
  antimeridian (-178.4).
  - B halves the High Arctic distortion (1.14 against 1.34 at 83N; Albers is equal-area, so this is shape only), but
    its frame crosses the antimeridian (top-left at -180.7), which upstream code does not handle.
- Frame in lon/lat for A: corners (-178.4, 69.0), (-8.4, 62.4), (-123.4, 36.0), (-61.4, 32.8); top-middle (-68.6, 86.6).
  Sampling the frame edges gives a latitude range of 32.8 to 88.8N and a longitude range of -178.4 to -8.4. The ETOPO,
  Natural Earth and other windows must use this frame.

### Q3. Neighbours (NE 50m countries with a vertex inside frame A)
| neighbour | NE ADMIN (ADM0_A3) | vertices in frame | lat / lon range | in NE? |
|---|---|---|---|---|
| USA incl. Alaska | United States of America (USA) | 2,546 | 36.6..71.4 / -166.8..-67.0 | yes (one MultiPolygon with Alaska) |
| Greenland | Greenland (GRL, SOV DN1) | 1,775 | 59.8..83.1 / -72.8..-20.3 | yes |
| Saint-Pierre-et-Miquelon | Saint Pierre and Miquelon (SPM, SOV FR1) | 24 | 46.8..47.1 / -56.4..-56.1 | yes |
| Iceland | Iceland (ISL) | 453 | 63.4..66.5 / -24.5..-13.6 | yes (east edge of frame) |

- Not in frame A: Russia/Chukotka (it is in frame B), Bermuda (32.3N, just south of the frame's 32.8N corner),
  Mexico, Cuba.
- Upstream's `natural_earth.process` keeps every non-USA country in `BBOX`. For Canada:
  - Exclude `ADM0_A3 == "CAN"` instead.
  - Replace `BBOX` with the frame.
  - Draw these four (USA, Greenland, SPM, Iceland) as fogged foreign land.

## Gaps (no real Canadian public source found)
1. **Principal cities**: StatCan publishes no principal-city list for CMAs/CAs. A rule must be chosen; see cbsa_delineation.
2. **City point keyed to StatCan codes**: no Gazetteer-style internal point per CSD/CMA. CGNDB points need a name join
   (149/152 resolved by name; 145 of those land inside their own CMA polygon), or compute interior points from polygons.
3. **Pasture/hay share, partial**:
   - Not in 2020 Land Cover of Canada.
   - AAFC ACI has a "Pasture/forages" class, but only for the provinces and Yukon, and its pixel code is unverified.
   - NT and NU have no source, so their value must be null.
4. **Developed intensity levels** (NLCD 21-24) and **developed open space**: one urban class only.
5. **Woody vs emergent wetland split**: one wetland class only.
6. **Scripted download of StatCan www12 static files** (boundary zips, Geographic Attribute File, relationship
   files): blocked by a Cloudflare challenge. Use `geo.statcan.gc.ca` REST and the `www23`/`www` pages above.
7. **2026 CMA/CA boundaries**: not published yet (2026 services have no CMA layer).

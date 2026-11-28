# Data contracts (v3, Canada)

The pipeline (Python) and the browser (web/js) agree on these files in `web/data/`. Change a contract here first, then on
both sides. All coordinates are **map km** (see "Canadian world model"), origin top-left, x east, y **down**. Per-cell
arrays have length `grid.cols * grid.rows` (17,820), with index `row * cols + col` (pointy-top, odd-r layout,
`pipeline/core/hexgrid.py` ⇄ `web/js/hex.js`; the port does not change the grid math). `null` always means "no data".
Never write `0` as a stand-in for "unknown".

A section headed **"US contract, pending <backlog id>"** is upstream's and is not decided for Canada. Do not build on
it; the named item rewrites it in the vocabulary below.

## Canadian world model (C1)

Every choice below names its public source. Source ids are the `sources.json` ids C2 creates.

### Sources of the core slice

| id | product (publisher) | fetch | used for |
|---|---|---|---|
| `statcan_boundaries` | 2021 Census Cartographic Boundary Files (Statistics Canada) | ArcGIS REST `https://geo.statcan.gc.ca/geo_wa/rest/services/2021/Cartographic_boundary_files/MapServer/{layer}/query?where=1%3D1&outFields=<fields>&outSR=4326&maxAllowableOffset=0.01&geometryPrecision=5&f=geojson`; layer 0 PR (`PRUID, PRENAME, PREABBR, LANDAREA`), 4 CD (`CDUID, CDNAME, CDTYPE, LANDAREA, PRUID`), 6 CMA/CA (`CMAUID, CMAPUID, CMANAME, PRUID`), 7 population centre (`PCUID, PCNAME, PCCLASS, LANDAREA, PRUID`; 1,030 parts of 1,026 centres). FAIL on `exceededTransferLimit` | provinces, divisions, CMA/CA and population-centre polygons, map frame |
| `sac_2021` | SGC 2021, Statistical Area Classification variant (Statistics Canada) | the two IMDB structure pages in `pipeline/sources/sac_2021.py` (`CPV=A` CMAs, `CPV=B` CAs), HTML, `html.unescape` | which areas are cities, CMA vs CA, titles, member CSDs |
| `sgc_2021` | SGC 2021 structure CSV (Statistics Canada) | `https://www.statcan.gc.ca/en/statistical-programs/document/sgc-cgt-2021-structure-eng.csv`; cp1252, not UTF-8 (byte 0xE9 = é); columns `Level, Hierarchical structure, Code, Class title`, no parent column | `territory` flag |
| `census_population` | Table 98-10-0002-01, Population and dwelling counts, 2021 Census (Statistics Canada) | `https://www150.statcan.gc.ca/n1/tbl/csv/98100002-eng.zip`; C1 fetch: 200, application/zip, 551,875 B, Last-Modified 2022-02-09. Wide CSV, 5,470 rows: Canada, PR (`2021A0002`), CD (`2021A0003`), CSD (`2021A0005`); column "Population, 2021"; 63 CSDs are `..` (null) | principal CSD, density lens |
| `cgndb` | Canadian Geographical Names Database (Natural Resources Canada) | `cgn_canada_csv_eng.zip` (URL in `world.md`) | city points |
| `etopo` | ETOPO1 Ice Surface (NOAA NGDC), ERDDAP `etopo180` | three latitude bands covering the frame, lon -179..-8: 32.5..60 at stride 5/5, 60..75 at 5/10, 75..89 at 5/20 | elevation, relief, sea depth |
| `natural_earth` | Natural Earth v5.1.2 (pinned URLs as upstream) | 50m admin-0 countries, 50m lakes, 50m rivers; the source keeps features with a vertex in lon -180..0, lat 25..90; `world.py` keeps those that reach the projected frame | foreign land, lakes, rivers |
| `landcover_2020` | 2020 Land Cover of Canada (NRCan, Canada Centre for Remote Sensing) | `landcover-2020-classification.tif` bytes 0-4787668 through `core.fetch.download(headers={"Range": ...})` (holds the IFD headers and the 960 m and coarser overviews); read IFD6 (1,920 m) | cover, pct |

City economic fields come from three sources (C2):

| id | product (publisher) | fetch | used for |
|---|---|---|---|
| `census_profile` | Census Profile, 2021 Census of Population (Statistics Canada) | keyless SDMX API `https://api.statcan.gc.ca/census-recensement/profile/sdmx/rest/data/STC_CP,{DF_PR, DF_CMACA, DF_CSD or DF_POPCNTR}/A5..1.{characteristics}.1?format=csvfile`; one request per dataflow (DF_CSD: 18.6 MB) | population 2021 and 2016, income, rent, dwelling value, labour force, labour force by industry, growth |
| `metro_gdp` | Table 36-10-0468-01, GDP at basic prices by CMA (Statistics Canada) | `https://www150.statcan.gc.ca/n1/tbl/csv/36100468-eng.zip`; latest year (2022) | Gold: Canada, provinces, the 41 CMAs; CAs have none (null) |
| `cma_estimates` | Table 17-10-0148-01, Population estimates, July 1, by CMA and CA, 2021 boundaries (Statistics Canada) | `https://www150.statcan.gc.ca/n1/tbl/csv/17100148-eng.zip` (22.7 MB, CSV about 280 MB, streamed); 2001 to latest | city `pop_series` |

### 1. Projection
- **Spherical Albers equal-area conic, R = 6371.0088 km (upstream's sphere), lat1 50, lat2 70, lat0 40, lon0 -96**: the
  parameters of ESRI:102001 "Canada Albers Equal Area Conic", kept on the sphere like upstream. Reason: equal area like
  upstream, true scale along 50°N and 70°N, and the frame stays east of the antimeridian.
- Rejected: lat1 49, lat2 77, lat0 49, lon0 -95 (EPSG:3979 parallels). Less Arctic distortion (1.14 vs 1.34 along 83°N),
  but its frame's top-left corner is at lon -180.8: lon/lat windows (ETOPO, Natural Earth) would wrap.
- **Frame**: the bounding box of every vertex of the 13 PR polygons (`statcan_boundaries` layer 0) in Albers km, plus
  `MARGIN_KM = 200` on each side. `MapProjection`: `x = X - min_x + margin`, `y = max_y - Y + margin`. C1 measured on the
  2021 layer at 0.01°: `min_x` -2309.0, `max_y` 4802.2, width 5793.3 km, height 4908.3 km. Corners (lon, lat): top-left
  (-178.5, 69.0), top-right (-8.4, 62.4), bottom-left (-123.4, 36.0), bottom-right (-61.4, 32.8); top-middle reaches
  86.6°N; the North Pole is outside the frame.
- Scale along parallels: 1.023 at 42°N, 1.000 at 50°N, 0.985 at 60°N, 1.000 at 70°N, 1.344 at 83°N (shape only).
- Code C2 changes:
  - `core/geo.py`: `Albers(lat1, lat2, lat0, lon0)` has no defaults; one constant `CANADA_ALBERS = {"lat1": 50,
    "lat2": 70, "lat0": 40, "lon0": -96}`. `MapProjection` gains those four fields and `to_dict()` returns all seven, so
    `_world.projection` carries them to every `MapProjection(**world["projection"])`.
  - `AlbersEllipsoid` (EPSG:5070, for NLCD) is replaced by an ellipsoidal Lambert conformal conic (`core/lcc.py`,
    one idea per file) for EPSG:3979 (GRS80,
    lat1 49, lat2 77, lat0 49, lon0 -95, metres) to look up `landcover_2020`. `read_kml_placemarks` goes with the US
    census source.
  - Deleted: `CONUS_EXCLUDE` (`world.py`, `check.py`), `NON_CONUS`, `CAPITAL_CBSA`, `DISPLAY_NAME`, `HYPHENATED`,
    `PLACE_SUFFIX` (`cities.py`), `natural_earth.BBOX`.
  - Unchanged: `hexgrid.py`, `hex.js`. The browser never projects lon/lat.

### 2. Cell size and grid
- **25 km hex radius** (1,623.8 km² per hex), parity with upstream. `HexGrid.covering(5793.3, 4908.3, 25)` =
  **135 cols × 132 rows = 17,820 cells** (upstream 117 × 90 = 10,530). `check` FAILs on any other grid.
- Expected Canadian land hexes 5,400..6,100: 8,788,703 km² of PR `LANDAREA` ÷ 1,623.8 = 5,412; the Natural Earth
  outline with inland lakes gives 6,079 (`world.md`). Upstream has 4,807.
- Payload, estimated from upstream's bytes per cell by class (land, foreign, water): `world.json` ≈ 0.7 MB (upstream
  0.56 MB); each lens ≈ 90 kB (upstream 51-55 kB), so C2's four lenses ≈ 0.36 MB and upstream's full 19-lens set would
  be ≈ 1.7 MB (L6 decides). The cached static map draws 1.7× the cells (1.25× the land); per-frame work is unchanged.

### 3. Province or territory
- Unit: StatCan PR, 13. Key **`pruid`** (2-digit string, SGC 2021). `name` = `PRENAME`. `abbr` = `PREABBR` as
  published (N.L., P.E.I., N.S., N.B., Que., Ont., Man., Sask., Alta., B.C., Y.T., N.W.T., Nvt.): no fetched file
  carries a two-letter code, so none is used. `territory` = in `sgc_2021`, the level-2 row of the PR comes after the
  level-1 row with code 6 ("Territories") and before any later level-1 row (row order; the file has no parent column).
- **Every cross-file reference to a province is `pruid`** (city `provinces`, later layers, URL, panel filters). `abbr`
  is display only. Order everywhere: ascending `pruid` (SGC order, east to west, territories last).
- `check.py` holds `PRUIDS = ("10", "11", "12", "13", "24", "35", "46", "47", "48", "59", "60", "61", "62")`, a
  validation constant never written to `web/data`. It **FAILs** when world.json `provinces` is not exactly `PRUIDS` in
  that order, when a province owns no land cell, when provinces.json rows do not match world.json `provinces` one to
  one in order, or when a city's `provinces` holds anything else. A unit test removes one province from a fixture and
  expects the FAIL.

### 4. County equivalent
- **Census division (CD), 293.** Key **`cduid`** (4-digit string; first two digits are the `pruid`). `name` = `CDNAME`
  as published (e.g. `Division No.  1`, two spaces; the name repeats across provinces, so the UI shows it with the
  province). Used for the per-cell `division`, `_world.division_samples`, the density lens and later the L6 lenses and
  `divisions.json`. Reason: covers all 13 PR, and census tables publish at CD with fewer suppressed cells
  (`people-economy.md` §2).
- **Census subdivision (CSD), 5,161.** Key **`csduid`** (7 digits). Used only for CMA/CA membership (`cities.csds`) and
  the principal-CSD rule. No per-cell CSD; CSDs are not drawn.
- Huge northern CDs (Qikiqtaaluk 970,555 km² ≈ 600 hexes, Nord-du-Québec, Yukon, Kivalliq, Kitikmeot, Kenora, Region 1)
  are not split: every hex of a CD shows the CD's value; density spreads the CD's people over its hexes by sample share,
  as upstream. A CD that no sample point hits puts its whole population in the Canadian land cell nearest the
  area-weighted centroid of its largest ring (a derived point; the builder lists these CDs).

### 5. Metro equivalent
- Unit: the 152 CMAs and CAs of `sac_2021` (41 CMAs + 111 CAs). **All 152 are cities.** Key `id` = **`CMAUID`**
  (3-digit string, e.g. `"535"`). `metro` = true for a CMA (`CPV=A` page), false for a CA (`CPV=B`); the REST `CMATYPE`
  letters are not used (their meaning is inferred). Nunavut has none; PEI has CAs only.
- `full` = the SAC title as published (`Kitchener - Cambridge - Waterloo`); `name` = `full` cut at the first `" - "`
  (`Kitchener`). REST `CMANAME` is not used (4 areas carry "(Ontario part / …)").
- `csds` = the SAC member CSDUIDs, sorted (1,007 in all). `provinces` = the distinct `csduid[:2]` of the members, the
  principal CSD's first, then ascending.
- **Principal CSD** (replaces OMB's principal city): CSD names are the member names on the SAC pages. Normalise one by
  dropping a trailing `" (Part)"` and cutting at the first `" / "`; the area's first name is `full` cut at the first `" - "` or `" / "`. Candidates are the member
  CSDs whose normalised name equals that first name, else all members. Pick the candidate with the largest 2021 Census
  population (`census_population`; a null population is never picked). C1 measured: 152/152 resolve; the name match
  picks the city over a same-named parish or RM (Moncton, Bathurst, North Battleford); only Norfolk falls back (→
  Norfolk County); Lloydminster → the Alberta part (4810039).
- **Point**: the `cgndb` row whose `Geographical Name` equals the principal CSD's normalised name, whose
  `Province - Territory` equals its province's `PRENAME`, and whose `Concise Code` is the first present in CITY, TOWN,
  VILG, MUN1, MUN2, HAM, UNP. FAIL if there is no such row or two at that rank. C1 measured: 152/152, no ties; 4 points
  sit just off the generalised CMA polygon (Saint John, Bathurst, Ladysmith, Prince Rupert; coastal).
- **Centre** (C4): when that point lies in no population centre polygon (`statcan_boundaries` layer 7), the city sits
  at the area-weighted centroid of the largest ring of the most populous population centre (`census_profile`
  DF_POPCNTR, 2021 population) whose centroid lies inside its CMA/CA polygon; none: the point stays. C4 measured: 28
  of 152 move; Wood Buffalo 110.2 km to Fort McMurray, every other move 1.2..26.5 km (Kawartha Lakes → Lindsay),
  and the 4 banner cells that change (Belleville, Cape Breton, Kawartha Lakes, Port Hope) move to a neighbour.
- `cell` (`rules.cell`, `placement.py`): a Canadian land cell of the **principal CSD's province** within 2 rings of the
  point's cell (8 if none is in that province). If a cell of that province touching the CMA/CA polygon (any of its 7
  sample points inside) or under the point shows the principal CSD's division (`csduid[:4]`), the nearest cell showing
  that division; else the nearest cell. Bigger cities first; a displaced city takes its best free cell and trades with
  the holder of its first choice when neither loses its province or own division, the holder's new cell centre is
  within 25 km of its point, and the summed distance falls. Upstream's rule kept a cell in any member state, so
  Ottawa - Gatineau stood on a Quebec hex reading "Gatineau"; the trade puts Ingersoll east of London.
  `check` FAILs when a city's cell is not in its principal CSD's province, or the capital's cell does not show its
  principal CSD's division. Hex ownership is unchanged: a hex's province is the land's, whoever its residents are.
- `footprint`: Canadian land cells where at least 4 of the 7 sample points (world.py offsets) fall inside the area's
  polygon (all REST parts with that `CMAUID`), plus the city's own `cell`.
- `capital`: `CAPITAL_CMA = "505"` (Ottawa - Gatineau), the only hard-coded id, like upstream's Washington.
- **Fill** (C3): a province or territory none of whose CSDs is a CMA or CA member gets one city: its most populous
  CSD by `census_population` (2021; a null is never picked). Its `id` and only `csds` entry is that **CSDUID**
  (7 digits), `metro` false, `capital` false, `name` = `full` = the CSD name, `principal` that CSD, the same point
  rule; figures from the CSD's own Census Profile record (`2021A0005` + CSDUID); `gdp` and `pop_series` null (no
  CSD-level GDP; Table 17-10-0148 has no CSDs); `footprint` = its own `cell` (no CMA polygon). Today: Nunavut →
  Iqaluit (6204003). `check` FAILs when a province or territory has no city, or a CSDUID city is not one CSD.
- These rules are stored as text in `nation.json` `rules` and shown in the app.

### 6. The North
- One map, all 13 PR, no insets: the frame reaches Ellesmere Island (83.1°N). No territory is dropped or clipped.
- A land cell with no value for a lens draws as the no-data colour (`#55534d`, `world.js` `NO_DATA`), never as a low
  value. Ice is land cover (LCC 19 → cover 11), so Arctic ice caps draw as ice; ETOPO1 Ice Surface gives their height.
  Very sparse areas are drawn like any land; the density lens is log-scale with its domain from the percentiles of the
  positive values (Nunavut's CDs are about 0.02 people/km²).
- Minimap: the whole frame at 230 px wide (230 × 195), code unchanged. Home camera: fits the box of the Canadian land
  cells (`main.js` `landBox`, `owner >= 0`), code unchanged, so the home view is all of Canada.

### 7. Neighbours and water
- Foreign land (`owner` -2, fogged): Natural Earth 50m admin-0 countries with `ADM0_A3 != "CAN"` that reach the frame:
  United States (with Alaska), Greenland, Saint Pierre and Miquelon, Iceland. Foreign cells have cover 0, so Greenland's
  ice sheet draws as fogged elevation tint, not ice.
- Water uses upstream's rules unchanged (7 samples, lake first, tidal bays, sliver fix, coast = next to land or shallower
  than 200 m). Lakes come from Natural Earth 50m: the Great Lakes are cut out of the StatCan polygons, and Lake Winnipeg,
  Great Slave Lake and Lake Nipigon are inside them, but the lake test runs first. Hudson Bay, the Gulf of St. Lawrence
  and the Arctic channels are outside every PR polygon and below sea level: ocean or coast.
- **Sea ice: none.** No verified public source; the sea is drawn by depth only.
- Rivers: Natural Earth 50m, rank ≤ 8, upstream's clipping and lake-centerline rules.

### 8. Land cover
LCC = 2020 Land Cover of Canada class. Cover ids are append-only: id 6 is retired, never reused.

| LCC | class | cover id (key) | `pct` key |
|---|---|---|---|
| 1 | temperate/sub-polar needleleaf forest | 2 `forest_evergreen` | forest |
| 2 | sub-polar taiga needleleaf forest | 2 `forest_evergreen` | forest |
| 5 | temperate/sub-polar broadleaf deciduous forest | 1 `forest_deciduous` | forest |
| 6 | mixed forest | 3 `forest_mixed` | forest |
| 8 | temperate/sub-polar shrubland | 4 `scrub` (name "Shrubland") | shrub |
| 10 | temperate/sub-polar grassland | 5 `grassland` | grass |
| 11 | sub-polar/polar shrubland-lichen-moss | 12 `tundra` (new, "Tundra", `#a3a58c`) | tundra |
| 12 | sub-polar/polar grassland-lichen-moss | 12 `tundra` | tundra |
| 13 | sub-polar/polar barren-lichen-moss | 10 `barren` | none |
| 14 | wetland | 8 `wetland` | wetland |
| 15 | cropland | 7 `cropland` | crop |
| 16 | barren land | 10 `barren` | none |
| 17 | urban and built-up | 9 `urban` (threshold) | developed |
| 18 | water | ignored | none |
| 19 | snow and ice | 11 `ice` | none |
| 0 | no data | ignored | none |

- Sampling: a 2 km lattice inside each Canadian land hex, looked up in IFD6 (1,920 m) through LCC EPSG:3979; land
  samples are those not 0 and not 18. Cover 0 and pct 0 on water and foreign cells.
- Dominant cover: **urban** when round(100 × LCC 17 ÷ land) ≥ 30; otherwise the largest group, ties in this order:
  forest (1, 2, 5, 6), scrub (8), grassland (10), tundra (11, 12), cropland (15), wetland (14), barren (13, 16), ice
  (19). Forest takes the id of its largest kind: 1 and 2 → 2, 5 → 1, 6 → 3.
- Fields with no Canadian source, removed (never null arrays, never invented): `pct.pasture` and cover 6 (LCC has no
  pasture class; AAFC's crop inventory is partial and its pixel code unverified); NLCD developed intensities 22/23/24
  (one class 17 replaces them); NLCD 21 "developed open space" (grassland no longer includes lawns). Wetland stays one
  group, as upstream's `pct.wetland` already was. Table key `nlcd` → `lcc`.
- The renderer must stop assuming: `PCT_COVER.pasture` in `world.js` (replace with `tundra: 12`); farmland = crop +
  pasture (lenses, City View, Land advisor); scrub = desert or sand; grassland includes lawns; ice only on peaks;
  `terrain.js` default names and colours for ids 4, 6 and 12.

### 9. Naming
One vocabulary across code, keys, files and text. No US term survives, no alias.

| upstream | Canada |
|---|---|
| state, states (incl. "state or territory") | province, provinces (UI text: "province or territory") |
| `states.json` | `provinces.json` |
| `fips` (state) / `state_fips` | `pruid` |
| `abbr` (postal) | `abbr` (`PREABBR`, display only) and `postal` (two-letter code, world.json; rule in `rules.postal`) |
| county, counties; `counties.json` | division, divisions (census division); `divisions.json` (L6) |
| `geoid` (county) | `cduid` |
| world.json `county`, `counties`; `_world.county_samples` | `division`, `divisions`; `_world.division_samples` |
| CBSA, `cbsa` field, CBSA code | `cma` field (a `CMAUID`, CMA or CA, StatCan's own field name) |
| city `states` (abbrs), city `counties` (geoids) | city `provinces` (pruids), city `csds` (csduids) |
| principal city / place | principal CSD (`principal`) |
| Metro / Micro Area | CMA / CA (`metro` true / false) |
| `nlcd` (cover table) | `lcc` |
| US land cell | Canadian land cell |
| sources `census_boundaries`, `census_gazetteer`, `cbsa_delineation`, `nlcd` | `statcan_boundaries`, `cgndb`, `sac_2021`, `landcover_2020`; new `sgc_2021`, `census_population` |
| money: format and unit `usd`, suffixes `_usd`, `_musd` | `cad`, `_cad`, `_mcad` (Canadian dollars) |
| JS `stateColor`, `stateLines`, `stateLabels`, `stateIndex()`, `selectedState`, `STATE_PALETTE`, highlight `states`, panel kind `"state"` | `provinceColor`, `provinceLines`, `provinceLabels`, `provinceIndex()`, `selectedProvince`, `PROVINCE_PALETTE`, highlight `provinces`, `"province"` |
| `ui/statePanel.js`, `openStatePanel` | `ui/provincePanel.js`, `openProvincePanel` |
| `build/states.py`, `build/counties.py`, `tests/test_county_lenses.py` | `build/provinces.py`, `build/divisions.py` (L6), `tests/test_division_lenses.py` (L6) |
| URL `#state=` | `#province=` (a `pruid`, an `abbr` in any case, or a name) |
| `isCapital` fallback `"47900"` | none: `capital` is always present |

`web/data` core files: `world.json`, `provinces.json`, `cities.json`, `nation.json`, `lenses.json`, `sources.json`.
`nation` keeps its name.

### 10. Language
- Names keep the publisher's official form with accents (Montréal, Québec, Trois-Rivières, Nord-du-Québec).
- Where a source has English and French fields, use the English one: `PRENAME` and `PREABBR` (not `PRFNAME`,
  `PRFABBR`), the English SAC pages, `cgn_canada_csv_eng`, and `-eng.zip` tables. CD, CSD and CMA names have one
  official form and are kept as published. A bilingual "English / French" name keeps the whole string in `full` and
  the part before `" / "` in `name`.

### 11. Licences and attribution
Every `sources.json` entry has `license`, `license_url` and an `attribution` string the Almanac prints as is. `check`
FAILs on an empty `attribution`.
- Statistics Canada (`statcan_boundaries`, `sac_2021`, `sgc_2021`, `census_population`, every later StatCan table):
  Statistics Canada Open Licence. Attribution: "Adapted from Statistics Canada, <product>, <reference date>. This does
  not constitute an endorsement by Statistics Canada of this product."
- Natural Resources Canada (`cgndb`, `landcover_2020`): Open Government Licence – Canada. Attribution: "Contains
  information licensed under the Open Government Licence – Canada." plus the product name.
- NOAA (`etopo`): public domain. Cite Amante, C. and B. W. Eakins, ETOPO1 1 Arc-Minute Global Relief Model, NOAA
  Technical Memorandum NESDIS NGDC-24, 2009.
- Natural Earth: public domain; credit "Made with Natural Earth."

## Pipeline conventions

* **Sources** (`pipeline/sources/*.py`) are discovered automatically: any `Source` subclass with `info = SourceInfo(...)`.
  `process()` returns a dict. It may include `"vintage"` (str) and `"_files"` (list of raw-file paths relative to
  `data/raw/<id>/` that this processing actually used; the Almanac cites only those).
* **Builders** (`pipeline/build/*.py`) are discovered automatically: a module with `REQUIRES`, `PRODUCES` and `build()`.
  They run in dependency order. Interims made by builders start with `_`. Helpers without `build()` (e.g. `yields.py`) are fine.
* The **`_world` interim** (made by `world`) holds: `grid`, `projection` (the seven `MapProjection` kwargs), `owner`,
  `division`, `division_samples` (7 division indices per Canadian land cell, `-1` for a point in no CD, `[]` for other
  cells; sample 0 = centre), `provinces` (pruid list, world.json order), `divisions` (cduid list), `water`, `cover`,
  `pct` (as world.json). Builders that need to know whether a cell is land must use `owner[cell] >= 0`.
* Python is **standard library only**. Downloads go through `Source.download()`, which caches them and records provenance in
  `data/raw/<id>/manifest.json`; `Source.discard(rel_path)` forgets a cached file that turned out to be bad. Both wrap
  `core.fetch`.
* Under `--offline` (`core.fetch.OFFLINE`, `Source.offline`) sources skip discovery requests and use the newest complete
  cached data; a download of a file that is not cached raises `OfflineError`.
* **Builder checks.** Any module in `pipeline/build/` may define `check(web_dir: Path) -> list[(level, message)]`, level one
  of `PASS`, `NOTE`, `WARN`, `FAIL`. `pipeline check` discovers and runs them after its own checks (section "builder
  checks", each line prefixed with the module name), so a new builder never edits `pipeline/check.py`. Rules: read only
  `web_dir` (tests point it at a tiny synthetic dataset); report a **missing output as a NOTE** (never WARN/FAIL: the unit
  tests run every discovered check against a dataset without your files); a check that raises is reported as a FAIL.
  Validate your file's shape against this document (keys, types, null rules, cell ranges against world.json) and add a
  short data-quality summary (counts, coverage) as PASS/NOTE lines.
* **Census interims.** `census_profile`: `{year, characteristics, geos: {DGUID: {code: number|null}}}` for
  Canada (`2021A000011124`), each PR (`2021A0002` + pruid), each CMA (`2021S0503` + CMAUID) or CA (`2021S0504` +
  CMAUID), each CSD (`2021A0005` + CSDUID) and each population centre (`2021S0510` + PCUID); codes 1 population 2021, 2 population 2016 (2021 boundaries), 229 median household income, 1474 median
  dwelling value, 1480 median renter shelter cost, 2224/2225/2226 labour force / employed / unemployed, 2261 labour
  force by industry (all), 2262..2281 its 20 NAICS 2017 sectors (`build/yields.py` `INDUSTRIES`).
  `characteristics` holds each code's published name, exactly: the Census Profile sources check it against the
  API's codelist `CL_CHARACTERISTIC.xml` (`sources/profile_names.py`) and stop on a difference; a cache without
  the codelist builds, and `check` WARNs. `metro_gdp`:
  `{year, nation, provinces: {pruid: CAD}, cmas: {CMAUID: CAD}}` (Ottawa - Gatineau's two parts added).
  `census_population`: `{nation, provinces, divisions, csds: {code: int|null}, names: {csduid: name}}`.
  `cma_estimates`: `{areas: {CMAUID: {year: int|null}}, canada: {year: int|null}, status: {year: "preliminary"},
  status_note}`, whole CMAs (`2021S0503`) and CAs (`2021S0504`), and Canada (`2021A00001124`) apart.

## Estimates

An **estimate** is a value that depends on an allocation or a model: it is not measured or published for the unit
it is shown for (a hex, a division, the country). Not estimates: a real measure shown under its true name even when
it stands in for something else (broadband availability, defence employment, a port's map rank), a publisher's own
estimate under its published name (population estimates, owner-estimated dwelling values, survey estimates), and
plain arithmetic on published cells (sums, ratios, shares). An estimate is shown with one small icon after the
value and no text label; its tooltip text comes from `estimates.json`.

`estimates.json` (core, built by `pipeline/build/estimates.py`) holds every method:

```jsonc
{
  "version": 1,
  "ranks": {"unranked": "not ranked: estimate", "rule": "…"},  // an estimate (row or field flag) is never
                                                    // ranked; the label equals nation.json gdp_ranks.unranked
  "methods": {
    "even_spread": {
      "label": "Spread evenly over the division",      // short: the tooltip title
      "method": "…",                                    // one or two plain sentences: what the number is, how
      "inputs": ["census_population", "statcan_boundaries"],   // sources.json ids
      "vintage": "2021 Census"
    }
  }
}
```

* **Field level**: a field descriptor whose whole field is estimated carries `"estimate": [method id, …]` (the
  methods in the order applied): a lens object in `lenses.json` (it covers every per-cell array of the lens's values
  file) and a `fields[j]` of `divisions.json`.
* **Row level**, when a column mixes measured and estimated rows: the row object carries `"estimates": {field key:
  [method id, …]}`, listing only its estimated fields.
* The browser computes an estimate only from flagged data or by a method id of the file (`ui/estimate.js`
  `estMark(id)`); a unit test fails on a method id in `web/js` that the registry does not define.
* `estimates.py` `MODELLED` is the single registry of modelled fields. `check` FAILs on a flag whose method id is
  unknown or whose method lacks `label`, `method`, `inputs` (known sources) or `vintage`, and on a registered field
  that carries no flag.

| method id | used by |
|---|---|
| `even_spread` | `density` lens (`values`, and `residents` in `lenses/density.json`); City View residents per hex |
| `health_regions` | `wellbeing` lens; divisions.json `wellbeing`, `health_fair_poor`, `mental_fair_poor`, `mood_disorder` |
| `provider_regions` | `provider` lens; divisions.json `provider` |
| `gdp_share` | cities.json row flag `estimates.gdp` on every city that is not one of 36-10-0468's 41 CMAs |

**`gdp_share`** (`build/gdp_shares.py`): 36-10-0468 publishes, per province with a CMA, one row "Non-census
metropolitan areas" (no industry breakdown; read by `metro_gdp` as `non_cma`, matched to the province by name); P.E.I.
and the territories have no CMA, so their province total stands in. That total is shared among the province's other
cities and its rural rest in proportion to employed residents (Census Profile 2225, place of residence; denominator:
the province's employed minus its CMAs' parts). A city across a provincial border (Lloydminster, Hawkesbury,
Campbellton) takes a share in each province by its Census Profile provincial parts (2021S0506) and sums them. The
build asserts that the cities' parts plus the rest equal the published total per province; the method record adds
`"totals": {pruid: {published, cities, rest}}` (CAD) and `"test"`: the same rule applied to the 41 CMAs (each
province's whole GDP shared among all its cities and rest) against their published GDP, `{n, median_abs_error,
p90_abs_error, worst: [[name, error]]}`; the method text states the median and 90th percentile and the year gap (GDP
2022, census 2021). The build refuses a median absolute error above 20%. `check` FAILs on a non-CMA city with GDP
and no flag, a CMA (`metro`) with the flag, or totals that do not add up. National and provincial figures stay the
published ones; the browser never sums cities into them. An estimated GDP is shown, never ranked (nation.json
`gdp_ranks`).

## world.json

```jsonc
{
  "version": 3,
  "sources": ["statcan_boundaries", "sgc_2021", "natural_earth", "etopo", "landcover_2020"],  // sources.json ids
  "grid": {"radius": 25, "cols": 135, "rows": 132},
  "width": 5793.3, "height": 4908.3, "margin": 200,
  "owner":  [int],   // -1 water, -2 foreign land (US with Alaska, Greenland, Saint Pierre and Miquelon, Iceland),
                     // >=0 index into provinces
  "division": [int], // index into divisions, -1 if none (only on non-Canadian cells)
  "elev":   [int],   // metres. Land: mean of land samples only. Water: mean of the hex's ETOPO samples below sea
                     // level (its depth, <= 0); lakes: min(mean, 0); -4000 where ETOPO has no samples
  "elev_max": [int], // metres, the highest land sample in the hex (0 for water); the art uses it for snow
  "water":  [int],   // 0 land, 1 ocean, 2 coast (next to land or shallower than 200 m), 3 lake
  "relief": [int],   // 0 flat, 1 hills, 2 mountains, 3 peaks (alpine). 0 for water. Valley-floor easing as upstream
  "cover":  [int],   // cover id (tables.cover). 0 = none (water, foreign land, no LCC land sample)
  "pct": {           // share of the cell's land samples, 0..100 ints (Canadian land cells; 0 elsewhere)
    "forest": [int], "crop": [int], "grass": [int], "shrub": [int], "wetland": [int], "developed": [int],
    "tundra": [int]
  },
  "tables": {
    "water":  [{"id": 0, "name": "Land", "rule": "..."}, {"id": 1, "name": "Ocean", "color": "#1b4266", "rule": "..."}],
    "relief": [{"id": 0, "name": "Flat", "rule": "..."}],
    "cover":  [{"id": 12, "key": "tundra", "name": "Tundra", "color": "#a3a58c", "lcc": [11, 12], "rule": "..."}],
    "notes":  {"water": "...", "relief": "...", "cover": "..."}
  },
  "provinces": [{"pruid": "10", "abbr": "N.L.", "postal": "NL", "name": "Newfoundland and Labrador",
                 "territory": false}],  // 13; postal: pipeline/build/postal.py
  "rules": {"postal": "…",    // where the two-letter codes come from
            "province": "…",  // which province or territory owns a hex (ownership.OWNER_RULE)
            "division": "…"}, // which division a hex shows (ownership.DIVISION_RULE); every
                              // division lens description holds the same clause
  "divisions": [{"cduid": "1001", "name": "Division No.  1"}],   // 293, sorted by cduid
  "rivers":   [{"name": "Mackenzie" | null, "rank": 1, "pts": [x0, y0, x1, y1, ...]}]   // clipped to the map;
                     // name null where Natural Earth names no river (10 of 80); the app draws no name
}
```

Cover ids (append-only): 0 none · 1 forest_deciduous · 2 forest_evergreen · 3 forest_mixed · 4 scrub (Shrubland) ·
5 grassland · 6 retired · 7 cropland · 8 wetland · 9 urban · 10 barren · 11 ice · 12 tundra. Mapping and the dominant
rule: "8. Land cover" above. A cell's division (`ownership.pick_division`, built by `world.py` from `census_population`)
is the division of its owner province where most of the cell's residents live, by the density lens's even spread
(`residents.spread`: each division's 2021 population over its sample points, an unsampled division whole in its
placed cell); on a tie or with no residents, the in-province division holding most of its 7 samples, then the centre
sample, then the lowest index; else (a sliver hex along a border with no in-province sample) the most common
division of its same-province neighbours. `check` FAILs on a Canadian land cell without a division or with one
outside its province.

## cities.json

A list of the 152 CMAs and CAs plus the fill cities ("5. Metro equivalent"), sorted by population, descending:

```jsonc
{
  "id": "505",                          // CMAUID, or the CSDUID of a fill city
  "name": "Ottawa", "full": "Ottawa - Gatineau",
  "provinces": ["35", "24"], "metro": true, "capital": true,
  "seat": "35" | null,                  // the pruid whose seat of government the city holds
  "principal": {"csduid": "3506008", "name": "Ottawa", "cgndb": "<CGNDB ID>"},
  "x": 4123.4, "y": 3456.7,            // the CGNDB point, or the population centre (rule "centre"), map km
  "cell": 9876,                         // Canadian land cell, unique per city where possible; banners anchor here
  "csds": ["2481017", "3506008", "..."],   // member CSDUIDs (sac_2021), sorted
  "footprint": [9875, 9876, "..."],     // Canadian land cells of the area, sorted
  "population": 1488307,                // never null
  "...": "economic fields"
}
```

* Economic fields keep upstream's keys and meaning (definitions: `git show upstream-baseline:docs/DATA_CONTRACTS.md`,
  sections cities.json and states.json) (`employed`, `yields`, `jobs`, `median_income`, `median_rent`,
  `home_value`, `unemployment`, `rent_burden`, `gdp`, `gdp_year`, `growth`, `growth_years`, `pop_series`), money in CAD.
  C2 sources (cities, provinces and the nation alike): `census_profile` for `population`, `employed`, `jobs` (the
  labour force aged 15+ by industry, NAICS 2017 sectors, by place of residence; it includes unemployed people whose
  last job was in that sector), the four worker yields, `median_income` (household, income year 2020), `median_rent`
  (median monthly shelter cost of renters), `home_value` (median dwelling value), `unemployment` (unemployed ÷ labour
  force) and `rent_burden` (12 × the median shelter cost of renter households ÷ the median income of all
  households, owners included: two medians of different households, so it is not renters' own burden; and a year
  apart, income in 2020 against shelter costs reported in the 2021 Census. The fetched Census Profile files carry
  codes only, no definitions, so the text, nation.json `descriptions.rent_burden`, quotes the two characteristic
  names and states the years);
  `metro_gdp` for `gdp`/gold (`gdp_year` 2022): published for the 41 CMAs; for every other city an estimate,
  method `gdp_share` (row flag `"estimates": {"gdp": ["gdp_share"]}`, "Estimates" below), which also covers the gold
  yield, GDP per person and a share of Canada's GDP; such a city has no `gdp`, `gdp_per_capita` or `gold` rank
  (nation.json `gdp_ranks`). `growth` = population 2021 ÷ population 2016 − 1, `growth_years` [2016, 2021] (both
  counts on 2021 boundaries); null beyond ±25%. `pop_series` (cities only): `{year (string): population}` of
  `cma_estimates` (Table 17-10-0148-01, July 1 estimates on 2021 boundaries, the whole CMA or CA row, all genders
  and ages) for every year from nation.json `year` (the census year) to the latest; a year with a null symbol is
  null; the field is null for an area the table does not publish. They are estimates, so the 2021 value is not the
  census `population`. `pop_status` (null exactly when `pop_series` is): `{year: "preliminary"}` for the years
  of the series the publisher marks preliminary, read from the table (a "p" STATUS symbol, empty in this release)
  and from its metadata note ("… and preliminary postcensal for 2025"; `cma_estimates` `status`, the note quoted in
  `status_note` and nation.json `descriptions.pop_status`); the build raises if no single note names those years
  or the latest is not the table's latest year. A preliminary figure is published, not an estimate: no estimate
  mark. The City View prints the word after the sparkline's last value and its tooltip, and beside the
  population heading and growth figure that use it. `gdp_by_industry` is null (no GDP by industry for CMAs).
* **`gdp_per_capita`** (cities and nation.json `nation`, `build/yields.py` `per_capita`): `gdp` ÷ the July 1
  population estimate of `gdp_year` (`pop_series`, or `cma_estimates` `canada` for the nation), rounded to whole
  dollars, as note 2 of Table 36-10-0468 advises (it names 17-10-0135, which 17-10-0148 replaces); null where that
  year's estimate is missing (Iqaluit, a census subdivision), never divided by a count of another year. Text:
  nation.json `descriptions.gdp_per_capita`. A province has no such field (no provincial rows in 17-10-0148), so
  its GDP per person stays GDP ÷ the 2021 Census count and says so. `check` FAILs on a city value that is not that
  quotient. The `gdp_per_capita` rank ranks this field. A field with no Canadian
  source for an area is `null`, never `0`, and `check` accepts that null. `missing` is an object on every city:
  `{}` when nothing is missing; when `gdp` is present and `gdp_per_capita` is null it holds `"gdp_per_capita"` — a
  short sentence built from the data (e.g. "No GDP per person: Table 17-10-0148 has no 2022 population estimate for
  Iqaluit.") that the screens print where the value would be, never a bare dash.
* **`total_income`** (`yields.total_income`), **`total_income_year`** (2020): every city's total income of people
  aged 15+ in private households = Census Profile 127 (number of total income recipients) × 128 (their average total
  income), from `income_metros` (CMA or CA, or Iqaluit's CSD), 25% sample. Plain arithmetic on two published cells,
  so no estimate flag; null (never 0) when either cell is null or suppressed. `check` FAILs on a value that is not a
  positive int. Shown as "Total income" in the city panel, the City View economy section, the Economy advisor's
  leading cities table and the Explorer's cities level.
* **`ranks`**, **`peers`**: as upstream (rank among all cities, 1 = highest; equal values share a rank and the next
  one skips, standard competition ranking, `build/ranking.py`, nation.json `rules.ranks`: census counts are
  randomly rounded to a multiple of 5, so ties are common; `check` FAILs on a rank that is not 1 + the number of
  higher values; `null` where the value is null, and for
  nation.json `gdp_ranks.keys` also where the GDP is an estimate; the 5 cities closest in population by
  |log(p / q)|).
* Rules for `principal`, `x`/`y`, `cell`, `footprint`, `capital`: "5. Metro equivalent" above.
* **`seat`** (`build/seats.py`, nation.json `rules.seat`): the 13 provincial and territorial capitals of Natural
  Earth's populated places (`natural_earth_places`, feature class "Admin-1 capital"). Each place takes the province or
  territory whose 2021 boundary (`statcan_boundaries`) holds its point (Natural Earth's `adm1name` is never a key),
  then the nearest city point of that province or territory within 30 km; no name is matched. Natural Earth's
  "Admin-0 capital" (Ottawa) must land on the city marked `capital` (the build asserts it). `check` (seats.py) FAILs
  unless exactly one city holds each of the 13 pruids, each in its city's `provinces`, and one city is `capital`.
  Shown as upstream shows a state capital: districts.json's city type reads "Seat of government" when the city's
  Government plaza leads on provincial and territorial government (NAICS 912); the city panel adds a line, and the
  Almanac quotes the rule.

## provinces.json

A list in world.json `provinces` order (13 rows), each with `pruid`, `abbr`, `name`, `territory`, the same economic
fields as a city, the GDP-by-industry fields (nation.json "GDP by industry"), `growth`/`growth_years`, `ranks: {yieldKey: 1..13 | null}` (1 = largest, competition ranks as cities.json), and `label: {x, y, angle,
size}` (never null: every province owns land cells; the 14 km minimum may exceed PEI, so the frontend clamps). Also:

```jsonc
"land": {"forest": 0.31, "crop": 0.05, "grass": 0.02, "shrub": 0.04, "wetland": 0.12, "developed": 0.004, "tundra": 0.0},
"energy": {"unit": "MW", "total": 92.0, "by_type": {"hydro": 92.0, "wind": 0.0, "...": 0},
           "plants": {"hydro": 4, "wind": 0, "...": 0}, "note": "Every plant of the two NACEI files ..."} | null
```

* **`land`**: the mean of world.json `pct` over the province's cells (`owner == index`) with `cover > 0`, as 0..1
  fractions, keys as world.json `pct`.
* **`energy`** (`build/energy.py`): MW, one decimal, summed over **every** plant of the two downloaded NACEI files
  (`nacei_plants`: file A, every plant of 100 MW or more; file B, renewable plants of 1 MW or more), split by
  fuel column (nuclear, hydro, pumped_storage, coal_plant, gas_plant, oil_plant, biomass_plant, solar, tidal,
  other_source), plus every project of `wind_turbines` (wind only from there: NACEI's wind MW is dropped). `plants`
  counts the plants (or wind projects) with MW of that type; every type key appears (`0` = no plant of that type in
  the files). Fossil plants under 100 MW are in neither file (most northern diesel), so it is not a province's full
  capacity; the `note` says so and that the map's power sites (resources.json) are the 100 MW subset. **`null`** when
  no file lists a plant in the province or territory (Nunavut), never zeros. Vintages mix: wind to 2025, NACEI 2017.
  `check` FAILs unless `total` is the sum of `by_type`, a type has MW exactly when it has plants, and at least one
  plant is counted.
* **`faith`**: the share of residents of private households who report a religion (1 − "no religion and secular
  perspectives" ÷ total), 2021 Census (`census_religion`), as published for the province or territory; null when
  withheld. `check` FAILs unless it is null or 0..1.
* **`minerals`**, **`crude_oil`**, **`research`** (`build/province_output.py`, minerals in `build/province_minerals.py`): province figures only, never shared
  out to sites or cities.

```jsonc
"minerals": {"year": "2025", "preliminary": true,          // the publisher's "p" symbol
             "total_cad": 14197096000 | null, "total_status": "" | "x" | "..",
             "groups": [{"id": "metals_recoverable", "name": "Metals, recoverable", "value_cad": … | null, "status": "",
                         "parts_cad": …, "parts_null": 5}],   // published direct commodities summed; null ones
             "top_caption": "Largest published commodities" | "Largest commodities"
                            | "Largest figures: published commodities and group remainders",  // the last when `unpublished` has a line
             "top": [{"id": "gold_recoverable", "name": "Gold, recoverable", "value_cad": …, "status": "",
                      "group": "metals_recoverable"}],         // up to 6, published values, largest first
             "unpublished": [{"group": "metals_recoverable", "name": "Metals, recoverable", "value_cad": 4747539000,
                              "label": "withheld commodities, together"}],   // largest first
             "withheld": 7, "not_available": 0, "note": "…"} | null,
"crude_oil": {"year": 2024, "unit": "barrels per day", "total_bpd": 452129.7,
              "by_type": {"Heavy": 297408.0, "Light": 151151.0, "Condensate": 3570.7}, "note": "…"} | null,
"research": {"year": "2024/2025", "value_cad": 4252312000 | null, "status": "", "note": "…"} | null
```

  `minerals` (`mineral_production`, Table 16-10-0022): value of shipments in dollars (the table's thousands × 1000),
  latest year. The table nests its commodities (metadata `Parent Member ID`, carried in the interim as `parent`):
  `groups` are the children of the grand total and `top` the commodities directly under a group, so a group never
  shows beside its parts nor a commodity beside its own parts (platinum group metals, potash K2O under potash MOP,
  salt, lime, sand and gravel, stone). A suppressed cell (`x`) or a not-available one (`..`) is null with its status,
  never 0; `withheld` and `not_available` count the shown-level commodities with status `x` and `..`. When any
  shown-level commodity is null, `top_caption` says the list is of the largest *published* ones. `unpublished` is the
  only computed figure: for a group whose total is published and that has null commodities, the total less its
  published commodities (zeros included), one line per group when positive, labelled by the null ones' statuses
  ("withheld commodities", "commodities not available", or "withheld or unavailable commodities", ", together").
  It is plain arithmetic on published cells, so it carries no estimate mark; it may cover a null commodity whose own
  parts are partly published (Nova Scotia's aggregates line holds sand and gravel). `crude_oil` (`crude_oil_production`,
  CER): the year's mean barrels per day by the published type, Alberta's "Upgraded" and "Non-upgraded" shown as
  "Upgraded bitumen (synthetic crude and distillates)" and "Non-upgraded bitumen" (footnotes of CER's workbook of
  the same estimates, after AER ST3; the source fetches it and quotes them as interim `definitions`, failing if a
  phrase is gone), without Alberta's mined and in situ bitumen (CER's "Raw Mined Bitumen" and "Raw In Situ Bitumen": bitumen as
  produced before upgrading, the same oil counted again, and left out of CER's Canada total; the two pairs are not
  equal, so neither is a breakdown of the other); `total_bpd` is the sum of `by_type`; null where the file
  has no row (P.E.I., Quebec, Yukon, Nunavut). The build asserts the provinces add up to CER's Canada total.
  `research` (`research_revenue`, Table 37-10-0026): revenue of the sponsored research fund of all universities, in
  dollars; null where the table has no row (N.W.T., Nunavut). The province panel, the Energy and Resources advisor
  and the Knowledge advisor show them; mine and field markers keep no size. `check` FAILs on a non-integer or
  negative value, groups that do not add up to a published total, a fully published group that is not the sum of
  its commodities (what makes the remainder safe), an `unpublished` line that is not its group total less
  `parts_cad`, a caption that hides withheld commodities, an oil total that is not its parts or a raw bitumen type.

## nation.json

```jsonc
{
  "vintage": "2021 Census", "year": 2021,   // the census the panels show
  "gdp_vintage": "GDP at basic prices, 2022",
  "gdp_industry_vintage": "GDP at basic prices by industry, 2023",
  "gdp_industries": [{"code": "BS210", "name": "Mining, quarrying, and oil and gas extraction",
                      "sector": "mining" | null, "no_sector": null | "why"}],   // 32 rows, the table's order
  "nation": { /* same economic shape as a city: Canada, plus the GDP-by-industry fields and
              "low_income": 0.111, Census Profile characteristic 331 (LIM-AT prevalence) for Canada */ },
  "yields": [{"key": "food", "icon": "y-food", "emoji": "🌾", "label": "Food", "color": "#7fbf3f",
              "unit": "labour_force|cad", "description": "..."}],
  "industries": {"...": "..."},         // NAICS 2017 labels (C2)
  "rules": {"cities": "...", "principal": "...", "point": "...", "footprint": "...", "cell": "...",
            "capital": "...",
            "fill": "...", "centre": "...", "specialty": "...", "banners": "...", "economy_scatter": "...",
            "seat": "...", "gdp_ranks": "...", "ranks": "..."},
  "specialty": {"min_share": 0.02, "min_lq": 1.15},   // the banner badge rule the browser applies
  "banners": {"ranks": [[5, 10], [8, 18], [14, 36], [24, 60], [40, 100], [70, 140]], "lifts": 3},
  "economy_scatter": {"min_population": 250000},
  "gdp_ranks": {"keys": ["gdp", "gdp_per_capita", "gold"], "unranked": "not ranked: estimate"},
  "descriptions": {"gdp_per_capita": "...", "pop_status": "...", "rent_burden": "..."},   // text of a field the browser shows, from the builder
  "sources": ["statcan_boundaries", "sac_2021", "census_population", "cgndb", "…"]   // cities.json's too
}
```

`banners`: the banner de-cluttering rule the browser applies: `ranks` = [hex radius in css px below which, how many
of the most populous cities in view may get a banner] (closer than the last step, every city), rising in both;
`lifts` = how many plate rows a banner with no room beside its city may rise on a leader line. `economy_scatter`:
the Economy advisor's city scatter hides cities under `min_population` unless "All" is chosen. Both have rule text
in `rules`. `sources`: the sources of nation.json and of cities.json (a bare list, so its builder lists them here);
the share image credits `world.json` `sources` and these for the base map and the cities. `check` FAILs on a
falling step, `lifts` outside 0..5, a floor of 0 and a source id not in sources.json.

`rules` states, as quotable text, every selection rule of "5. Metro equivalent" and the banner badge rule; the city
panel and the Almanac show it. `specialty`: a city's badge is the industry with the highest location quotient (its
share of the city's labour force over its share of Canada's) among industries of at least `min_share`, shown only
when the quotient is at least `min_lq`; `check` FAILs unless `0 < min_share < 1` and `min_lq >= 1`.

`gdp_ranks` (`build/city_ranks.py`, rule text `rules.gdp_ranks`): an estimated GDP may be shown, never ranked.
`keys` are the cities.json `ranks` on GDP or derived from it; every rank, medal, leaderboard, top list, peer
comparison and table order on them is among the cities with a published GDP only. A city with `estimates.gdp` has
null for those ranks and the browser prints `unranked` where a rank would be, never a number; a table sorted by
such a measure puts it after the ranked rows (before nulls), the peer table draws it no bar, and scatters draw it
hollow. `check` FAILs on an estimated city with a non-null rank in `keys`, and on `gdp_ranks` not being exactly
those keys with a label. The yield report's GDP leaderboards take only cities whose rank in `keys` is non-null,
so that check covers them; the advisor tables order rows by the row flag in the browser, outside the check.

**GDP by industry** (`gdp_industry`, Table 36-10-0487-01, `build/gdp_industries.py`), for the nation and each
province or territory only: `gdp_by_industry` `{code: CAD | null}` (every `gdp_industries` code; null = no row
published for that place, e.g. Nunavut's crop and animal production), `gdp_industry_total` (the table's "Total
industries", CAD) and `gdp_industry_year` (2023). The rows are the publisher's own first level under "Total
industries" (metadata parent member, not terminated), with its codes and names, never regrouped: business-sector
industries, owner-occupied dwellings, non-profit institutions serving households and five government services.
They add up to the total (rounding to $0.1 million per row); shares are taken of `gdp_industry_total`, never of `gdp`
(that is 36-10-0468, 2022). `sector` is the nation.json `industries` key whose census jobs the row counts exactly (a
business-sector row that is one whole NAICS 2017 sector), else null, and then `no_sector` is the reason (part of one
sector, several sectors, no workers, or non-profits across sectors; `build/gdp_industries.py` `NO_SECTOR`), which
the Economy advisor shows on the row. Cities keep `gdp_by_industry: null` (no GDP by
industry for any CMA or CA). `check` FAILs on a missing code, a non-number, parts that do not add up, an unknown
`sector`, a `no_sector` reason missing when `sector` is null (or present when it is not), or a city with
industry GDP.

## lenses.json

Produced by `pipeline/build/lenses.py`. **Split for the first frame**: `lenses.json` is the index (every key below
except `values`), loaded with the core files; each lens's `values` live in `web/data/lenses/<id>.json` as
`{"id": "<id>", "values": [...]}` (plus `residents` for `density`) and load through `app.loadData("lenses/<id>")` when the lens is first shown (or before
the first frame when the URL names it). A lens object never exposes `values` until its file has arrived; consumers
that need values (`ensureLensValues` in `web/js/main/lens.js`) await it. `check` FAILs on `values` inside the index,
on a missing or mismatched values file, and runs every value check below on the joined lens.

```jsonc
{
  "vintage": "2021 Census",
  "groups": [{"id": "people", "name": "People"}, {"id": "land", "name": "Land"}],
  "lenses": [{
    "id": "density", "group": "people", "name": "Population", "icon": "l-people", "emoji": "👥",
    "unit": "people / km²", "format": "int|cad|pct|float|minutes|years",   // pct values are 0..1 fractions
    "scale": "log|linear", "domain": [0.01, 2000],   // 2nd-98th percentile of the hex values, computed at build time
    "ramp": ["#..", "..."], "higher_is": "good|bad|neutral",
    "source": "census_population", "description": "...",
    "values": [number|null],       // per cell; null on non-Canadian cells (in lenses/<id>.json, not the index)
    "note": "...",                 // optional: a short caveat the legend always shows
    "estimate": ["even_spread"]    // optional: estimates.json method ids ("Estimates")
  }],
  "omitted": [{"id": "uninsured", "name": "Uninsured", "reason": "..."}],  // upstream lenses with no source
  "no_value": "not available"      // the legend's label for hexes with no value (drawn grey)
}
```

C2 ships four lenses: `density` (people; CD 2021 Census population from
`census_population` spread to hexes by sample share, ÷ the hex's land area, as upstream; its values file also has
`"residents": [int|null]`, the people that spread puts in each hex, which the City View shows), `forest` (land; `pct.forest`),
`farmland` (land; `pct.crop`, LCC 15 only, the description says so), `developed` (land; `pct.developed`, LCC 17). L6 adds the
division lenses below; `check` requires all of them.

**Categorical lenses** (`"format": "category"`): each value is an integer index into `categories` (or null);
`"categories": [{"id": "catholic", "name": "Catholic", "color": "#…", "description"?: "…"}]` (≥ 2), `ramp` = the
categories' colours in the same order, `"scale": "linear"`, `"domain": [0, n - 1]` (so the ramp stops land exactly on the
colours). The legend shows swatches (click one to show only it) and tooltips show the category name. `check` enforces all
of this.

### Division lenses (L6)

Built by `pipeline/build/division_lenses.py` (lens metadata and the value per hex) from the per-division figures of
`pipeline/build/division_fields.py`, `division_faith.py` and `division_health.py`, which divisions.json shares, so a
lens and its divisions.json column hold the same value. Appended after the four C2 lenses.

**Value per hex**: a hex shows the figure of the one division it is assigned to, world.json `division` (the
division its tooltip names: of the hex's province's divisions, the one where most of the hex's residents live by the
density lens's even spread; on a tie or with no residents, the one holding most of its 7 samples, then its centre;
a sliver with neither takes its same-province neighbours' most common; see world.json above). No blending: a hex on
a division border shows its assigned division's published figure, unrounded, and a null figure is a null hex. A
categorical lens shows the index of its division's category. A division that has most of no hex's residents shows
on no hex; divisions.json and the advisors still list it, and `check` NOTEs them with their combined population.
The choice of division rests on the `even_spread` estimate, but the figure shown is published, so division lenses
carry no estimate flag; each description states the rule and says so in one sentence. `wellbeing` is flagged
`health_regions` and `provider` `provider_regions` (their division figures are converted, not published): their
rule text names a converted figure and closes instead with a sentence saying that figure is itself an estimate and
carries the mark (`division_meta.CLOSING`, chosen by the `estimate` key of `LENSES`). `division_lenses.py` `check` FAILs on any
hex whose lens value differs from its division's divisions.json column. The `density` lens and City View residents
keep the `even_spread` estimate.

| id | group | format, unit | value per division | source | note (legend caveat) |
|---|---|---|---|---|---|
| `income` | prosperity | `cad` | median total household income, 2020 (Profile 229) | `profile_divisions` | income year 2020 |
| `home` | prosperity | `cad` | median value of dwellings, owner-estimated (1474) | `profile_divisions` | owner-estimated |
| `low_income` | prosperity | `pct`, higher bad | prevalence of low income, LIM-AT (331 ÷ 100) | `profile_divisions` | a relative measure (below half the median adjusted after-tax income), not a poverty line; income year 2020 |
| `age` | people | `years` | median age (40) | `profile_divisions` | |
| `immigrants` | people | `pct` | immigrants ÷ immigrant-status total (1515 ÷ 1513) | `profile_divisions` | private households; non-permanent residents are not immigrants |
| `french` | people | `pct` | French as mother tongue, alone or with another language ((383 + 705 + 707 + 708) ÷ 379) | `profile_divisions` | the first language learned at home and still understood |
| `indigenous` | people | `pct` | Indigenous identity (1389 ÷ 1388) | `profile_divisions` | self-identification, private households; incompletely enumerated reserves are not in the counts |
| `bachelors` | knowledge | `pct` | adults 25+ with a bachelor's degree or higher (98-10-0387, 25-64 + 65+) | `education_divisions` | |
| `broadband` | knowledge | `pct` | households where 50/10 Mbps service is available ÷ all households (ISED `households_with_50_10` ÷ `households`, exact counts divided: no estimate) | `broadband` | availability, not subscriptions; satellite not counted (Nunavut's 0% is a published 0); the note adds ISED's reference: none stated, the speeds file's own export date |
| `commute` | life | `minutes`, higher bad | average commuting duration, all modes (98-10-0458) | `commute_divisions` | commuters only, May 2021 during COVID-19 |
| `homeownership` | life | `pct` | owner households ÷ private households (1401 ÷ 1400) | `profile_divisions` | band housing counts as not owned |
| `wellbeing` | life | `float`, `index (100 = average division)`, higher good | `100 − 10 × mean(z)` over three CCHS shares: perceived health fair or poor, perceived mental health fair or poor, mood disorder (z against the unweighted mean and SD of the divisions that have all three; printed in `description`) | `cchs_health`, `health_regions_2023` | survey estimates, not a happiness measure (the conversion from health regions, the rule below, is the `health_regions` estimate); no physical-activity indicator exists in the table |
| `provider` | life | `pct` | people 12+ with a regular health care provider (CCHS 2021/2022, 13-10-0113), health regions on 2015/2018 codes converted to divisions (rule below) | `health_provider`, `health_regions_2023` | survey estimates by health region; a hole is a region not matched (flag `provider_regions`) |
| `faith` | faith | `pct` | residents reporting a religion: 1 − no religion and secular perspectives ÷ total | `census_religion` | what residents of private households report, not congregation counts or attendance |
| `faith_tradition` | faith | `category` | the published religion group (98-10-0354, the 23 groups under the total and below "Christian") with the most people; "no religion" is not a category | `census_religion` | same caveat; categories are the groups that are largest in at least one division |

* **Health region → division** (`division_health.py`, stated in the `wellbeing` note): `health_regions_2023` gives the
  2021 population of every (health region, division) pair. A division inside one region takes that region's value;
  a division split between regions takes the mean of their values weighted by its population in each; regions with
  no value (CCHS "F", "x" or no row: Nunavik and Terres-Cries-de-la-Baie-James) are left out, and a division whose
  regions with a value hold less than half of its people is null (2021: Nord-du-Québec 2499, 32% covered; Division
  No. 18, Sask. 4718, 9%). Each indicator is converted first, then the index is computed per division.
* **Regular health care provider** (`division_provider.py`): 13-10-0113 publishes 109 health regions on 2015 codes
  (2018 for Oxford Elgin St. Thomas, 3575). A table region is used only when (1) its code is a 2023 health region,
  (2) its name agrees with the 2023 name (accents folded, any dash splits words, generic words such as health,
  regional, authority, unit and district dropped, one name's words inside the other's) and (3) its survey population
  aged 12+ (published number of persons ÷ the share) over the 2023 region's 2021 Census population is within 25% of
  that ratio for Canada. 2021/2022: 89 used; 19 codes are not 2023 regions (all of N.L. and Sask.; Elgin-St. Thomas,
  Huron, Oxford and Perth in Ont.); Northern Regional Health Authority (Man.) fails the population test. Those
  regions' divisions are null (a hole; tooltips say "not available"), never filled from neighbours. Then the
  wellbeing rule (`division_health.by_division`). The method text (built from the same verification) says what was
  and was not verified: exact outlines are not (a small transfer of area passes both tests). 2021: 35 divisions
  and 23.9% of land hexes are null.
* **Who the survey leaves out**: `cchs_health` reads the table's own coverage note from the zip's
  `13100972_MetaData.csv` (the cube note saying who is "Excluded from the survey's coverage", note 4: people on
  reserves and other Aboriginal settlements in the provinces, full-time members of the Canadian Forces, the
  institutionalized population, and the Quebec health regions of Nunavik and Terres-Cries-de-la-Baie-James) into
  interim `coverage` {table, note, text}; `process` fails without it. The `wellbeing` note and the divisions.json
  descriptions of `health_fair_poor`, `mental_fair_poor` and `mood_disorder` end with it, verbatim. `health_provider`
  reads 13-10-0113's metadata the same way; its notes state no coverage (`coverage: null`), so the `provider` note
  says so and quotes 13-10-0972's note, attributed to that table (which covers adults 18+, 2023/2024).
* **Removed, no Canadian source at this level** (listed in lenses.json `omitted` and the Almanac): `uninsured` (universal public coverage; no question), `veterans` (98-10-0142 has
  no census division level; veterans are in military.json by province and by CMA or CA).
* **Disasters** (`division_disasters.py`, group `hazards`, `int`, unit `events`, higher bad, source `cdd`; also
  divisions.json `disasters`): Canadian Disaster Database events of every category and group, each counted once in
  the 2021 division holding the POINT the database publishes for it (`GEOG_OBJ`), when (1) it is a point, not an
  area; (2) it falls inside a division outline (point in polygon on the division rings, not the hex's division);
  (3) the event's `PLACE` text names a `cgndb` populated place (accents and case folded, whole words) within 25 km
  (one hex radius) of that point; (4) the place is not just the name of a province or territory (`sgc_2021` names:
  "Quebec" would pass (3) at Québec City). Tests (3) and (4) are what make the point the place: the database also
  publishes regional points ("Prairie Provinces" at 105°W 50°N, "Canada" in Toronto, "Southern Ontario" in Halton),
  which are left out; nothing is moved or snapped, so a port whose point lies just off the generalised outline
  (Saint John, Dartmouth, Prince Rupert; 32 events in 2022's file) is not counted and the description says so. An event naming several places counts once, at its one
  point. A 0 is no located event. The description states the year window and how many events each test leaves out,
  from the data; a count of published events is not an estimate, so no flag.
* Groups in order: people, prosperity, knowledge, life, faith, hazards, land. Icons (`l-income`,
  `l-home`, `l-low-income`, `l-age`, `l-immigrants`, `l-degrees`, `l-broadband`, `l-commute`,
  `l-homeownership`, `l-wellbeing`, `l-provider` (upstream's `l-uninsured` art), `l-faith`, `l-faith-tradition`); `french` and `indigenous` use
  their emoji. Every lens has a `note`; the legend shows the source's vintage beside it.
* lenses.json gains `"omitted": [{"id", "name", "reason"}]`. `check` requires every lens above.

## resources.json

Built by `pipeline/build/resources.py` (helpers `resource_*.py`) from `nacei_plants`, `wind_turbines` and `nrcan_900a`.
Loaded with the core files (the first frame draws it). About 170 kB.

```jsonc
{
  "version": 1,
  "vintage": {"plants": "NACEI 2017 release (reference periods 2000 to 2017-08)",
              "wind": "Canadian Wind Turbine Database, saved 2026-02-05", "mines": "75th edition, 2025"},
  "sources": ["nacei_plants", "wind_turbines", "nrcan_900a"],
  "rules": {"plants": "…", "wind": "…", "solar": "…", "mines": "…", "fields": "…", "capacity": "…", "placement": "…"},  // quoted in the app
  "inputs": {"mines": 183, "fields": 275},     // Map 900A rows; check FAILs unless every one is an item
  "types": [{"id": "nuclear", "name": "Nuclear plant", "category": "energy|mineral", "emoji": "☢️",
             "icon": "r-nuclear", "color": "#e8d44d", "unit": "MW" | null, "description": "…", "source": "nacei_plants"}],
  "items": [{"type": "nuclear", "name": "Darlington", "x": 1234.5, "y": 2345.6, "cell": 4321,
             "value": 3740 | null, "detail": "Ontario Power Generation Inc, Hampton",
             "province": "35", "cma": "527" | null, "vintage": "NACEI 2017 file, reference period 2017-08"}],
  "summary": {
    "note": "Totals of the mapped sites only …",
    "national":  {"nuclear": {"count": 6, "value": 14254, "unit": "MW"}, "iron": {"count": 8, "value": null, "unit": null}},
    "provinces": {"35": {"nuclear": {"count": 3, "value": 10350, "unit": "MW"}}}   // only types present
  }
}
```

* **Types** (rank order; the frontend uses it when one icon fits a cell): power plants by NACEI's primary energy
  source (nuclear, hydro, pumped storage, coal, gas, oil, biomass), wind, solar; mines by Map 900A's own product class
  (uranium, diamonds, precious metals, base metals, iron ore, other metals, coal, industrial minerals, oil sands mine;
  a mixed class such as "Base metals and precious metals" goes to the group named first); oil and gas fields by Map
  900A's product type (bitumen, oil, oil and gas, gas).
* **Plants**: every NACEI plant of 100 MW or more (the publisher's own file A cut), one per plant; `value` = its total
  capacity without any wind MW. The file is a 2017 snapshot: plants closed or converted since (most coal) still show,
  and each item's `vintage` names its reference period.
* **Wind**: only from `wind_turbines` (current to 2025). NACEI's wind plants and the wind MW of every NACEI plant are
  dropped, so nothing is counted twice. Projects (taken once each, at their turbines' centroid) are summed per hex and
  shown where a hex holds at least 100 MW. **Solar**: NACEI solar MW of every plant, summed per hex, at least 100 MW.
* **Mines and fields**: every point of Map 900A, unranked: no public Canadian file gives a mine's size, output or
  staff, nor coal tonnes per mine, so `value` and the type's `unit` are `null` (absent, not zero) and there is no
  size filter. Fields are points, not play outlines (no open national play layer).
* **Placement**: `cell` is the Canadian land cell at the point, else the nearest land cell within 3 rings preferring
  the site's province (island mines, coastal plants). An oil or gas field farther offshore keeps the **water** cell
  at its point (the one exception to "a site's cell is land"); one beyond the map frame (the Grand Banks) goes to its
  province's land cell nearest the point, its `detail` says so and its `cma` is null. `x`/`y` are the true position, moved to the cell's
  centre only when they do not fall in the cell. `province` = the `pruid` the source files the site under (names
  matched accent-folded); `cma` = the most populous cities.json city whose `footprint` holds the cell, else null.
* **Summary**: `value` is the MW sum for a type with a unit and `null` for an unranked one; `summary.provinces` has, per
  `pruid` with an item, the types present there.
* `resources.py` defines `check(web_dir)`: shape, cells, nulls, province and cma references, that the summary matches
  the items and that every Map 900A mine and field is mapped; it prints counts by type and by province.

## divisions.json (lazy)

Built by `pipeline/build/divisions.py` (helpers `division_fields.py`, `division_faith.py`, `division_health.py`,
`division_check.py`). One row per census division, world.json `divisions` order (all 293), **column-oriented**.
Loaded on demand (`app.loadDivisions()`): the City View's division table and the advisors read it.

```jsonc
{
  "vintage": "2021 Census",
  "fields": [{"key": "population", "label": "Population", "format": "int", "unit": "people" | null,   // null: a share or text column
              "higher_is": "neutral", "source": "census_population", "description": "..."}],   // column order
  "columns": ["cduid", "name", "province", "population", "land_km2", "density", "income", "home_value",
              "low_income", "median_age", "immigrants", "french", "indigenous", "bachelors", "broadband", "commute",
              "homeownership", "wellbeing", "health_fair_poor", "mental_fair_poor", "mood_disorder", "provider", "faith",
              "faith_tradition", "disasters", "forest", "crop", "developed", "cma", "cell"],
  "rows": [["1001", "Division No.  1", "10", 270348, 9198.6, 29.4, 87000, 290000, 0.112, ...]]
}
```

* `rows[i][j]` is column `columns[j]` of division i; `fields[j].key == columns[j]`. `format` is a lens format or
  `text` (cduid, name, province, faith_tradition, cma) or `km2`; `pct` values are 0..1 fractions; `null` = no data.
* Each column that has a lens holds exactly the lens's per-division value ("Division lenses (L6)"): `income`,
  `home_value` (lens `home`), `low_income`, `median_age` (lens `age`), `immigrants`, `french`, `indigenous`,
  `bachelors`, `broadband`, `commute`, `homeownership`, `wellbeing` (with its three converted CCHS shares as 0..1), `faith`,
  `faith_tradition` (the category id), `disasters` (located events counted in the division).
* `provider` carries `"estimate": ["provider_regions"]`, the lens of that name's value.
* The four health columns' `fields[j]` carry `"estimate": ["health_regions"]` ("Estimates"): they are converted
  from health regions.
* `population`: 2021 Census (`census_population`); `land_km2`: Census Profile land area; `density` = population ÷
  land area. `forest`, `crop`, `developed`: the division's own land cover (`division_cover.py`): the
  `landcover_2020` pixels (1,920 m overview) whose centres fall inside the division's 2021 boundary (rings projected to
  EPSG:3979, filled even-odd so lakes cut out of a ring stay out), as shares of its land pixels (water 18 and no-data
  0 left out), 0..1 to 3 decimals; null when no land pixel centre falls inside. Never an average of whole hexes.
* `cma`: the cities.json `id` whose member CSDs (`csds`) hold more than half of the division's 2021 population
  (`census_population` CSD counts; a null CSD count is left out), else null. A census division does not nest in a
  CMA or CA, so most rural divisions have none.
* `cell`: a Canadian land cell of the division: the cell holding the area-weighted centroid of its largest ring,
  else the nearest Canadian land cell within 8 rings, preferring its own province (the density lens's
  placement).
* `divisions.py` defines `check(web_dir)`: columns and fields agree, all 293 cduids in world order, province =
  first two digits, pct in 0..1, `cma` and `cell` valid, `faith_tradition` among the lens categories, and the share
  of divisions with a value per column. Land cover: forest + crop + developed at most 1, the 3 densest divisions
  mostly built-up (developed > 0.5), no cropland in Nunavut, and a Saskatchewan division that is mostly cropland.

## Optional map-layer files

Every file below is **optional**: the app and `check` work without it, and each owning builder validates its own file with
a `check(web_dir)` (see Pipeline conventions). Shared rules:

* Top level always has `"version": 1`, `"vintage"` (a human string, or `{part: string}`), and `"sources": [source ids]`
  (sources.json ids, so the Almanac can cite them).
* `cell` = a world.json cell index (pointy-top odd-r, `row * cols + col`); a site's `cell` is a Canadian land cell
  (`owner >= 0`) unless stated. `x`, `y` = map km. `division` = a `cduid` from world.json `divisions` (or null), `cma` =
  a cities.json `id` (or null), `province` = a `pruid`.
* Money is **Canadian dollars** (not thousands or millions) unless the key says otherwise (`_mcad`); shares are 0..1 fractions;
  `null` = unknown, never `0`. A value that is a **lower bound** (suppressed parts left out) says so (`lower_bound: true`
  or a `suppressed` count).
* Rules that pick things (districts, wonders, routes) are published inside the file as text (`rule` / `rules`) so the UI
  and the Almanac can quote them.
* **Loading** (browser): `infrastructure`, `military`, `wonders` and `trade` load eagerly right after the first frame (keep
  each **under ~300 kB**); `citizens`, `districts`, `disasters` and each `lenses/<id>` load on demand with `app.loadData(name)`.

### citizens.json (lazy)

Per city, the mix of residents for the City View's person icons, from the 2021 Census, built by
`pipeline/build/citizens.py` (helpers `citizen_groups.py`, `citizen_rows.py`, `citizen_check.py`) from
`occupation_metros` (98-10-0449), `age_metros` (98-10-0020), `commute_metros` (98-10-0457), `education_metros`
(98-10-0384), `birthplace_metros` (98-10-0302) and `profile_citizens` (Census Profile). Figures are computed in the
pipeline with **largest-remainder rounding** (each row's figures sum exactly to its `figures` count), so the frontend
only draws icons. About 290 kB: load on demand.

```jsonc
{
  "version": 1, "vintage": "2021 Census", "year": 2021,
  "sources": ["occupation_metros", "age_metros", "commute_metros", "education_metros", "birthplace_metros",
              "profile_citizens"],
  "figures": {"workforce": 20, "age": 10, "commute": 10},   // icons per row (the other rows have no figures)
  "rows": {"workforce": "Employed residents 15+ by occupation (NOC 2021)", "age": "…", "commute": "…",
           "education": "…", "origin": "…", "birthplace": "…"},
  "notes": {"commute": "…", "origin": "…", "birthplace": "…"},     // caveats the UI shows under the row
  "missing": {"workforce": "No figure for this place in Statistics Canada table …", "…": "…"},
                                        // why a row is empty for a place, one per row
  "missing_csd": {"commute": "This place is a census subdivision, …", "…": "…"},
                                        // the same for a fill city (7-digit id): workforce, age,
                                        // commute, education (birthplace keeps its `missing` reason)
  "groups": {   // the categories of each row, in display order; every entry has "label", "lines" and "icon"
    "workforce": [{"key": "executive", "label": "Managers", "icon": "c-executive",
                   "lines": "NOC 00 + 10 + 20 + 30 + 40 + 50 + 60 + 70 + 80 + 90"}, "…"],
    "age": ["child", "young", "midlife", "elder"],
    "commute": ["drove_alone", "carpool", "transit", "walk", "other", "home"],
    "education": ["less_than_hs", "high_school", "trades", "college", "bachelors", "graduate"],
    "origin": ["non_immigrant", "immigrant", "non_permanent"],
    "birthplace": ["born_in_province", "other_province", "outside_canada"]
  },
  "rule": {"specialist_high": 1.5, "specialist_low": 0.67, "min_share": 0.01, "max_high": 4, "max_low": 2,
           "text": "…"},
  "national": { /* a row for Canada; "specialists": [] */ },
  "cities": {"535": { /* a row */ } | null}   // every cities.json id; null only for a fill city with no row
}
// a row:
{
  "workforce": {"total": 2903480, "counts": {"executive": …}, "shares": {…}, "figures": {…}} | null,
  "age": {"total": …, "counts": {…}, "shares": {…}, "figures": {…}, "median": 39.6 | null} | null,
  "commute": {"total": …, "counts": {…}, "shares": {…}, "figures": {…}} | null,
  "education": {"total": …, "counts": {…}, "shares": {…}, "bachelors_plus": 0.41} | null,
  "origin": {"total": …, "counts": {…}, "shares": {…}, "immigrant": 0.47} | null,
  "birthplace": {"total": …, "counts": {…}, "shares": {…}, "born_in_province": 0.44} | null,   // 41 CMAs only
  "specialists": [{"row": "workforce", "key": "engineer", "share": 0.12, "national": 0.07, "ratio": 1.7}]
}
```

Categories (NOC and table member names as published; codes are the source interims' keys):

* **workforce** (98-10-0449, employed 15+, by residence; NOC 2021 broad categories and major groups; the major
  groups whose second digit is 0 are management, TEER 0): executive "Managers" = 00 + 10 + 20 + … + 90; engineer
  "Scientists, engineers & coders" = 2 − 20; scholar "Teachers, lawyers, social workers & artists" = 4 − 40 + 5 − 50;
  healer "Health workers" = 3 − 30; service "Sales & service workers" = 6 − 60; clerk "Business, finance & office
  workers" = 1 − 10; farmer "Farm, forest, fishing & mine workers" = 8 − 80; builder "Trades, transport & equipment
  operators" = 7 − 70; maker "Manufacturing & utilities workers" = 9 − 90. They sum to all occupations (within the
  census's random rounding). A difference (here and born elsewhere in Canada = born in Canada − born in this
  province) is kept as computed, never clamped: both cells are randomly rounded, so a small one could fall below 0;
  `check` lists every count below 0 by area, row and category in a NOTE (none in the 2021 data: 1,224 differences),
  and the icon figures count it as 0.
* **age** (98-10-0020, single years): child under 18, young 18-34, midlife 35-64, elder 65+; `median` = "Median age".
* **commute** (98-10-0457 modes of commuters, plus "Worked at home" of the Census Profile's place of work status):
  drove_alone = driver, only worker in vehicle; carpool = drivers with passengers + passengers; transit = public
  transit; walk = walked; other = bicycle + motorcycle, scooter or moped + other method; home = worked at home.
  `total` = commuters + worked at home (workers abroad are left out). May 2021, during COVID-19: `notes.commute`.
* **education** (98-10-0384, adults 25+ = 25-64 + 65+): less_than_hs = no certificate, diploma or degree;
  high_school = high school diploma or equivalent; trades = apprenticeship or trades certificate; college = college,
  CEGEP or other non-university certificate + university certificate below bachelor; bachelors = bachelor's degree;
  graduate = university certificate above bachelor + medicine, dentistry, veterinary medicine or optometry + master's
  + earned doctorate. `bachelors_plus` = "Bachelor's degree or higher" ÷ total. No "some college" category exists.
* **origin** (Census Profile immigrant status, population in private households; all cities): non_immigrant,
  immigrant, non_permanent (non-permanent residents); `immigrant` = immigrant share.
* **birthplace** (98-10-0302; **the 41 CMAs only**, null for every CA with `notes.birthplace` saying it is not
  published): born_in_province = born in the province or territory where they live (for Ottawa - Gatineau, each
  provincial part's own province, summed); other_province = inside Canada − born_in_province; outside_canada =
  outside Canada (it includes Canadian citizens born abroad: no "native born abroad" group exists).
* `specialists`: as upstream (≥ 1.5× up to 4, ≤ 0.67× up to 2, categories under 1% both in the city and nationally
  skipped), over all six rows, from unrounded shares.
* Not ported: `reliable` (upstream greyed micropolitan 1-year ACS estimates; the census is one 25% sample for every
  city), "some college", "native born abroad". A fill city (Iqaluit, a CSD) is in none of the CMA and CA tables: its `origin`
  row comes from its own Census Profile (`profile_citizens` DF_CSD, the same codes 1513/1514/1515/1523), and every
  other row is null because the Profile's categories do not match the tables' one to one (age in 5-year groups, not
  0-17/18-34; occupation by broad category without the management split; commute drivers not split by passengers;
  education for 15+ and 25-64, not 25+).
* `citizens.py` defines `check(web_dir)`: keys, a row (or null for a fill city) for every city, categories in the
  groups' order, figures summing to `figures`, shares in 0..1, birthplace only for CMAs, and a fill city with no
  row but `origin`.

### districts.json (lazy)

Industry specialisation from the 2021 Census as strategy-game districts, built by `pipeline/build/districts.py`
(helpers `district_catalog.py`, `district_rule.py`, `district_check.py`) from `industry_metros` (Table
98-10-0448-01, employed people by NAICS 2017 industry, CMAs and CAs), `industry_divisions` (Table 98-10-0592-01, the
same for census divisions) and military.json. **People are counted where they live, not where they work**: a
district says what the residents of a metro do for a living, not where the jobs are. About 150 kB: load on demand.

```jsonc
{
  "version": 1, "vintage": "2021 Census", "year": 2021,
  "sources": ["industry_metros", "industry_divisions", "census_military", "dfrp"],
  "rule": {"min_lq": 1.25, "min_jobs": 1000, "min_share": 0.01, "specialty_lq": 3.0, "specialty_jobs": 5000,
           "specialty_share": 0.005, "max_per_city": 5, "harbor_needs_water": true, "badge_lq": 6.0,
           "badge_share": 0.03, "text": "…(quote this in the UI)…", "residence": "…", "division_note": "…",
           "encampment": "…"},
  "catalog": [{
    "id": "campus", "name": "Campus", "icon": "d-campus", "color": "#4a7bd0",
    "naics": ["5417", "6113", "5415", "5112", "5182"],    // codes summed for the district's score
    "sub": {"5417": "Research labs", "6113": "Universities", "5112": "Software", …},
    "badge": {"id": "scientific", "label": "Knowledge city", "labels": {"6113": "College town", …}},
    "description": "…", "caveat": null | "…"
  }],
  "industries": {"3361": {"title": "Motor vehicle manufacturing", "emp": 80000}},  // Canada; every code used
  "national": {"emp": 17321700},
  "cities": {"535": {
    "emp": 2903480,
    "top": [{"naics": "5112", "emp": 10575, "lq": 2.1}],   // up to 8 4-digit industries by LQ, >= 1,000 workers
    "districts": [{"id": "campus", "lq": 1.6, "emp": 80000, "share": 0.028,
                   "sub": "5415", "sub_lq": 1.9, "sub_emp": 45000,   // strongest speciality with LQ > 1 and
                                                                     // >= 1,000 workers, else null
                   "via": "broad|specialty", "strength": 30000}],   // passing the rule, strongest first, <= 5
    "badge": {"id": "scientific", "label": "Tech city", "district": "campus",
              "text": "Computer services: 1.9× the national share of workers"} | null
  } | null},                                       // null: no 4-digit industry counts for the city (Iqaluit)
  "divisions": {"3520": {"emp": 1400000, "districts": [["campus", 1.5, 70000]]}},   // [id, lq, emp], every cduid
  "encampments": {"205": {"tier": "garrison|fortress", "serving": 6995, "serving_share": 0.018,
                          "properties": ["05846"], "property_count": 26}}   // qualifying cities only
}
```

Districts (fixed ids, in this order; NAICS 2017 codes as the census publishes them):

| id | name | summed NAICS | specialities (`sub`) | badge id |
|---|---|---|---|---|
| campus | Campus | 5417, 6113, 5415, 5112, 5182 | research labs, universities, computer services, software publishers, data hosting | scientific |
| commercial_hub | Commercial hub | 52 | 5231 securities, 524 insurance | commercial |
| industrial_zone | Industrial zone | 31-33, 211, 2121 | 3361 autos, 3344 chips, 3254 pharma, 3241 refining, 331 metals, 211 oil & gas, 2121 coal | industrial |
| harbor | Harbour | 483, 4883 | shipping lines, port services | maritime |
| theater_square | Theatre square | 711, 512, 515 | arts & sports, film, broadcasting | cultural |
| entertainment_complex | Entertainment complex | 713, 721 | 7132 casinos, 713 amusement, 721 hotels | entertainment |
| aerodrome | Aerodrome | 481, 4881, 3364 | airlines, airport services, aerospace | aviation |
| government_plaza | Government plaza | 9112-9119, 912, 914 | federal (without Defence), provincial and territorial, Indigenous | governmental |
| encampment | Encampment | 9111 | Defence services | militaristic |
| aqueduct | Aqueduct & dam | 22 | 2211 power, 2213 water | utility |

* **Codes against upstream** (NAICS 2022 at BLS, NAICS 2017 in the census): software 5132 → 5112, broadcasting
  516 → 515, the government functions 921-926 → the levels of government 911-914, national security 928110 → 9111
  Defence services. Space research (927) has no Canadian code: no speciality, no "Space city". Local government (913)
  is left out as upstream left it out (it is everywhere). Ids stay upstream's (URLs, icons); names are Canadian.
* **LQ** = (the city's employed residents in the district's codes ÷ its employed residents in all industries) ÷ (the same ratio for Canada). The
  total is the table's "All industries" row of employed people aged 15 and over.
* **Rule** (also in `rule.text`): upstream's thresholds unchanged. A district appears when its LQ ≥ 1.25 and it has ≥
  1,000 workers or ≥ 1% of the city's (`via: "broad"`), or when one of its specialities has LQ ≥ 3 with ≥ 5,000
  workers or ≥ 0.5% of the city's, and never under 1,000 (`via: "specialty"`). Ranked by `strength` = workers above
  the national norm (emp − emp ÷ LQ, the larger of the district's and its qualifying speciality's); up to 5. Harbour
  needs a footprint hex that is water or next to water, or that a world.json river crosses.
* **Badge** = the strongest district's, unless a listed district has LQ ≥ 6 and ≥ 3% of the city's workers (then
  the strongest such). Label: the speciality's nickname (`labels[sub]`) when that speciality has LQ ≥ 3, else the
  district's: Knowledge city, Finance city, Factory town, Port city, Arts city, Resort city, Air hub, Government
  town, Military town, Utility town. A Government plaza in the national capital (cities.json `capital`) is "Capital
  city"; in a provincial or territorial seat of government (cities.json `seat`, nation.json `rules.seat`) whose
  Government plaza is labelled by its provincial and territorial speciality (912), it is "Seat of government"
  (upstream's state-capital label; six cities in 2021). null when no district passes ("diversified").
* Not ported, no source: wages and average pay, year-over-year change, ownership (`own`; only the level of government
  exists, as codes), suppression fields (the table has no suppressed cells; a null count makes the value null),
  the IPEDS "College town" fallback (it covered BLS withholding, which this table does not do), "Space city".
* **Cities**: every cities.json id. A fill city (a CSD: Iqaluit) is **null**: no fetched table has 4-digit industry
  counts for a census subdivision (the Census Profile has the 20 sectors only).
* **Divisions**: every cduid of world.json, same rule without the Harbour water test (`rule.division_note`).
* **Encampments** (`rule.encampment`): a city gets one when a military.json Defence property of tier `major` or
  `base` has it as `cma`, and its serving members (military.json `cities`, 2021 Census, by residence) are ≥ 1% of
  persons 17+, or ≥ 2,000 and ≥ 0.3%. Tier `fortress` at ≥ 3%, else `garrison` (upstream's thresholds; the directory
  has no service branch, so no naval flag). The serving count and industry 9111 overlap and are never added.
* `districts.py` defines `check(web_dir)`: keys, catalog ids, a row for every city and division, district ids, the
  badge naming one of the city's districts, a null row only for a fill city, encampment tiers against the rule.

### infrastructure.json (eager)

Tile improvements: roads and rail rasterised onto hex links (no polylines), plus airports and ports as sites.
Built by `pipeline/build/infrastructure.py` (helpers `hexlinks.py`, `infra_network.py`, `infra_airports.py`,
`infra_ports.py`, `infra_check.py`) from `canvec_transport` (CanVec 1:1M Transport), `airport_traffic` (StatCan tables
23-10-0253-01 and 23-10-0254-01) and `natural_earth_ports` (with `statcan_boundaries` and `natural_earth` for the
country test). About 200 kB.

```jsonc
{
  "version": 1,
  "vintage": {"roads": "CanVec 1:1M Transport, files of 2018-07-20", "rail": "…", "ports": "Natural Earth v5.1.2",
              "airports": "Statistics Canada air traffic 2025, cargo 2025; CanVec 1:1M aerodromes"},
  "sources": ["canvec_transport", "airport_traffic", "natural_earth_ports", "statcan_boundaries", "natural_earth"],
  "rules": {"roads": "…", "rail": "…", "ports": "…", "airports": "… (ends with the zoom rule)"},   // quoted in the UI
  "zoom": {"nas": 10, "regional": 15, "arctic": 22, "other": 36},   // airports drawn from this hex radius (css px), by class
  "road_classes": [{"id": "nhs", "name": "National Highway System or freeway"}, {"id": "highway", "name": "Other multi-lane highway"}],
  "rail_tiers": [{"id": "main", "name": "Main line"}, {"id": "other", "name": "Other Class 1, passenger or commuter line"}],
  "airport_classes": {"nas": "National Airports System", "regional": "…", "arctic": "…", "other": "Other airport"},
  "roads": [[3721, 3722, 0, "Queen Elizabeth Way"]],   // [cell a, cell b, class index, route name or null]; a < b, neighbours, unique pair
  "rail": [[3721, 3845, 0]],                            // [a, b, tier index]; a < b, neighbours, unique pair
  "water_ends": {"roads": [12539], "rail": []},         // water hexes where a source line really ends
  "port_zoom": 15,                                      // every port drawn from this hex radius (css px), one size
  "ports": [{"id": "1730…", "name": "Vancouver", "scalerank": 3, "tonnes": null, "website": "…" | null,
             "lon": -123.07, "lat": 49.30, "x": …, "y": …, "cell": …, "snap_km": 0.0, "province": "59",
             "division": "5915", "cma": "933" | null}],   // by province, then name
  "ports_foreign": [{"name": "Vancouver", "country": "United States of America", "km_to_canada": 300.4}],
  "airports": [{"id": "CYYZ", "name": "Toronto/Lester B Pearson International", "aerodrome": "…", "city": "Toronto",
                "class": "nas|regional|arctic|other", "enplaned": 22934955 | null, "enplaned_prev": … | null,
                "passengers": … | null, "cargo_t": … | null, "year": 2025, "cargo_year": 2025,
                "x": …, "y": …, "cell": …, "province": "35", "division": "3521", "cma": "535" | null,
                "placed_by": "exact name|name words|name part",
                "names": ["Toronto/Lester B Pearson International"],
                "missing": {"cargo_t": {"status": "no row", "last_year": 2024 | null}}}],  // by enplaned, desc; ids unique
  "unplaced": [{"name": "Fort MacKay/Firebag", "province": "48", "reason": "0 aerodromes match its name", "enplaned": 127448 | null,
                "names": ["Fort MacKay/Firebag"],
                "missing": {"enplaned": {"status": "x", "last_year": null}}}]
}
```

* **Links** join **neighbouring** cells, at least one end on Canadian land (`owner >= 0`) and neither end foreign
  (`owner == -2`). Each CanVec segment in Canada (`ctry_en == "Canada"`) is sampled every 4 km; gaps are filled by a
  hex line walk, and a cell the line only clips at a corner is dropped. A stretch of water hexes between two Canadian
  land hexes is replaced by a chain over Canadian land when one exists with at most one more step (a road along a
  shore stays on the shore). Then a link that dead-ends on a water hex is dropped, repeatedly, unless a source line
  really ends in that hex (a line end no other line of the network shares, not a junction); those hexes are
  `water_ends`, and `check` FAILs on any other link ending on water. A pair appears once, with its best class.
* **Road classes**: 0 = every segment flagged as part of the **National Highway System** (`isnathi_en`) and every
  segment CanVec classes as Freeway (`rdcls_en`: CanVec 1:1M leaves Ontario's 401 and QEW off the NHS flag); 1 =
  every other segment CanVec ranks as Multi Lane Highway (`rdsc_en`). Other expressway-highways, principal and
  secondary highways, winter, major and local roads are left out (they drew a lattice of minor links across the
  Prairies). The browser draws class 1 only when zoomed in. Route name: CanVec's route name (`rtenam1_en`, e.g. "Queen Elizabeth Way"), else "Route " + its first
  route number; on a shared link a named route wins, then the lowest number. **Rail tiers**: 0 = CanVec main lines
  (`classif_en == "Main"`), 1 = every
  other track whose owner class (`owncls_en`) is Class 1 Carrier, Passenger Carrier or Commuter Rail; short-line,
  regional and tourist railways are left out. The browser draws tier 1 only when zoomed in. The network is CanVec's
  files of 2018-07-20 at 1:1M: map art, not traffic.
* **Ports** (`infra_ports.py`, `rules.ports`): Natural Earth's 1:10m ports (public domain). Country test: a port is
  Canadian when it lies within 0.5 km of Canadian land (`statcan_boundaries`, 2021 cartographic boundaries) or nearer
  to it than to any other country's land (`natural_earth` 1:50m countries); the 0.5 km clause settles border rivers,
  which 1:50m draws as foreign land. Its `province` is the one with the nearest land. `cell` is the hex the app
  draws it on, and the browser moves nothing: the hex holding the point when that is a shore hex of the province
  (its land, or a water hex beside its land, where the dock art stands) and holds no city marker (cities.json
  `cell`, and for a city of 250,000 people or more the two hexes above it, where its banner plate sits), wonder (wonders.json `cell`) or other port; else the province's nearest such hex (ports placed by
  scalerank, then Natural Earth id). `snap_km` = km from the point to that hex's centre (0 inside), at most 75;
  `x`/`y`/`lon`/`lat` stay the true point. The other map sites keep off port hexes. Every port is drawn at one size from `port_zoom`: no open
  source ranks Canadian ports (`tonnes` is always null), and Natural Earth's `scalerank` is a cartographer's map
  rank (Liverpool, N.S. ranks with Vancouver), kept as a plain field, shown in the tooltip ("map rank N (Natural
  Earth), not cargo tonnage") and as a sortable column, never as a size or a default ranking.
  `ports_foreign` lists the ports the test left out. Names are Natural Earth's. `check` FAILs on a port off its
  province's shore, a port sharing its hex with another port, a city marker or a wonder, a non-null tonnage, a `port_zoom` other than the rule's, and on the anchors:
  Vancouver BC, the Ontario Sault Ste. Marie, Halifax, Montréal and Prince Rupert in; Vancouver WA and the
  Michigan Sault Ste. Marie out. The app shows ports with the airports under one switch ("Ports & airports", as
  upstream), a tooltip and a Commerce advisor table.
* **Airports**: every airport of the two StatCan tables placed on a CanVec aerodrome by name. Each aerodrome takes the
  province or territory whose 2021 boundary (`statcan_boundaries`) holds its point, else the owner of the nearest land
  cell within 2 rings; the source's name rule (`airport_traffic`) then runs per province, so an airport only matches
  aerodromes of its own province (Deer Lake N.L. and Deer Lake Ont. stay apart). An airport it leaves unmatched gets a
  second step: each part of its name split at "/" is matched the same way; among several aerodromes the one whose
  name has exactly those words wins, else the one of the highest CanVec policy class (National Airports System, Regional-Local, Arctic; other and
  small airports are never ranked against each other) if it is alone, and it is taken only
  if no other unmatched airport wants the same aerodrome. `placed_by` names the step. No hand-typed table. A
  passenger-only and a cargo-only row whose names match after the source's folding (accents, apostrophe, dash and
  slash variants, dropped airport generics) in one province are one airport; `names` lists the source spellings it
  was built from — one, or two when merged, the passenger spelling first.
  Anything still unmatched is in `unplaced` with its reason and is never drawn. `enplaned` (passengers enplaned: those
  boarding at the airport, as Statistics Canada counts them), `passengers` (enplaned + deplaned) and `cargo_t` (tonnes loaded + unloaded) are
  StatCan's newest year (`enplaned_prev` the year before); `0` is a published zero. A count with no published figure
  is `null` and has an entry in `missing` (exactly the null counts; for `unplaced`, `enplaned` only):
  `{status, last_year}`, status = the publisher's symbol on that year's row (`x` suppressed, `..` not available, `...`
  not applicable, `F` too unreliable), `"no value"` (a row with neither value nor symbol) or `"no row"` (that year's
  table has no row for it), and `last_year` = for `"no row"` only, the newest earlier year with a published value, else
  `null`. Only `x` reads "withheld"; the app says each other case as it is (`airportMissing.js`). An airport is listed
  when either table has a row for it in its newest year or the one before. `class` is
  CanVec's airport policy class; Canada publishes no official hub tiers by share of passengers, so upstream's have no
  counterpart.
* An airport's `cell` is the Canadian land cell at its point, else the nearest within 2 rings (a port's: the rule
  above); `x`/`y` stay the true position. The hex is only where the site is drawn: `division` and `cma` describe the
  true point (`infra_where.py`). `division` = the 2021 census division of the site's own province or territory whose
  boundary (`statcan_boundaries`) is nearest the point, 0 km inside (the generalised boundaries leave some shore
  points just outside every division), so it is never null and always of the site's province. `cma` = the
  cities.json city whose 2021 CMA/CA boundary holds the point or lies within 1 km of it (the boundaries' generalisation;
  airports such as Camrose and Cranbrook, and harbour points such as Vancouver's, sit just outside), else null; a
  city with no such boundary (Iqaluit, one
  census subdivision) is matched instead when its footprint holds the site's `cell`. `check` FAILs on an airport or
  port whose `division` is null, unknown or not of its province.
* `infrastructure.py` defines `check(web_dir)`: link shape and ends, duplicates, airport keys, land cells, counts
  null or whole, `missing` naming exactly the null counts with a known status, the same `missing` as the
  `airport_traffic` interim (re-read, as trade.json's check re-reads cfaf), references, the port rules above, and a
  summary of links, airports by class and by province, and the null counts split by status.

### trade.json (eager)

Freight "trade routes" between the zones of the Canadian Freight Analysis Framework (`cfaf`, Statistics Canada table
23-10-0142-01), newest year (2017; the program is archived). Built by `pipeline/build/trade.py` (helpers
`trade_zones.py`, `trade_flows.py`, `trade_check.py`). About 20 kB. It does not read infrastructure.json.

```jsonc
{
  "version": 1, "vintage": "Canadian Freight Analysis Framework, 2017", "year": 2017, "sources": ["cfaf"],
  "rule": "The 30 largest freight flows by value in 2017 among drawable pairs …",     // quote in the UI
  "path_note": "CFAF gives a shipment's start and end zones, not its route: …",       // quote in the UI
  "scope": "… air, rail and for-hire truck only (no marine, pipeline or own-account trucking) …",  // quote in the UI
  "units": {"value_mcad": "million current Canadian dollars", "tonnes_k": "thousand tonnes",
            "tkm_m": "million tonne-kilometres"},
  "national_mcad": {"domestic": {"value_mcad": null, "published_mcad": 1916288.8, "suppressed": 220}},
  "modes": [{"id": "air", "name": "Air"}, {"id": "rail", "name": "Rail"}, {"id": "truck", "name": "For-hire truck"}],
  "commodities": {"1": "Fuel oils and crude petroleum"},          // CFAF commodity group index (a string key) → its name
  "zones": [{"id": "7", "name": "Montréal, Quebec", "short": "Montréal", "kind": "cma|province|rest_of_province",
             "province": "24", "city": "462" | null,
             "anchor": {"cell": 3845, "x": …, "y": …, "city": "462"} | null,      // null for rest_of_province
             "partners": [["8", 94208.3 | null, "truck"]],                    // top 5 zones by published value: [zone, value_mcad, top mode]
             "totals_mcad": {"within": … | null, "other_zones": … | null, "foreign": … | null}}],  // sorted by id
  "routes": [{"a": "7", "b": "10", "rank": 1, "value_mcad": 57699.7 | null, "published_mcad": 57699.7,
              "tonnes_k": … | null, "tkm_m": … | null,
              "mode_mcad": {"air": 6550.5 | null, "rail": …, "truck": …},
              "modes": {"air": 0.1135 | null, "rail": …, "truck": …}, "top_mode": "truck", "top_commodity": 0,
              "suppressed": 0, "lower_bound": false, "withheld_modes": ["air"] | [],
              "dist_km": 506}],   // rank order (published_mcad, desc)
  "listed": [{"a": "18", "b": "20", "published_mcad": 117867.2, "…": "as a route without rank and dist_km",
              "reason": "a rest-of-province zone has no single point"}]           // the 12 largest flows not drawn
}
```

* **Zones**: CFAF's 25 domestic zones from the table's metadata; the two foreign zones count only in `totals_mcad.foreign`.
  A CMA zone's `city` is its CMAUID (the member's classification code, which is a cities.json id) and it is drawn at
  that city's banner cell. A whole-province zone (N.L., P.E.I., N.B., Y.T., N.W.T., Nvt.) is drawn at the province's
  most populous cities.json city (St. John's, Charlottetown, Moncton, Whitehorse, Yellowknife, Iqaluit): the zone
  holds that city, so the point is real geometry. A **rest-of-province** zone (the rest of N.S., Que., Ont., Man., Sask.,
  Alta., B.C.) is a province with its largest metros cut out: no single point stands for it, so it has no anchor and is
  **never drawn**; its flows are listed.
* **Routes**: CFAF cells of the year summed over modes and commodity groups, both directions together, between two
  drawable zones whose anchors are at least **150 km** apart (closer anchors, such as Toronto and Oshawa, 46 km, make an
  arc hidden under the city banners); the 30 largest by published value (`published_mcad`). **Listed**: the 12 largest flows that are not routes,
  with the reason (a rest-of-province end, or anchors under the cut). Five of the eight largest 2017 flows are listed,
  not drawn; the app names each end's largest undrawn partner in the route tooltip.
* **Suppression**: a suppressed cell (`x`, mostly air) is **null, never 0 and never part of a partial sum**. Any figure
  that would include one is null: `value_mcad`, `tonnes_k`, `tkm_m` of a pair (each by its own characteristic), the
  mode's `mode_mcad`, every share in `modes`, a partner's value and a zone's `totals_mcad` entry. `suppressed` counts
  the pair's suppressed value cells and `lower_bound` is true when there is any. `published_mcad` is the sum of the
  published value cells only: equal to `value_mcad` when nothing is suppressed, else a lower bound used only to rank
  routes and size arcs. A mode with no row in the table has `mode_mcad` and share null too, but is not withheld:
  `withheld_modes` lists exactly the modes with a suppressed value cell (`check` FAILs otherwise, against the cfaf
  interim), and the app says "withheld" only for those. `modes` sum to 1 when nothing
  is suppressed. A pair with no published value cell is neither a route nor listed. In 2017, 22 of the 30 routes
  have their total withheld (two suppressed air cells each).
* **National total**: `national_mcad.domestic` is every value cell of the year whose origin and destination are both
  domestic zones (within-zone flows included), each cell once. `published_mcad` sums the published cells, `suppressed`
  counts the null ones and `value_mcad` is null when any is suppressed (in 2017: 220 cells, so the app reads "$X +
  withheld").
* Values are CFAF's published survey and administrative figures in **million current Canadian dollars**
  (`value_mcad`), **thousand tonnes** (`tonnes_k`, from kilograms) and **million tonne-kilometres** (`tkm_m`).
  `top_mode` and `top_commodity` are the mode and commodity group with the largest published value for the pair.
* The app draws each route as an arc between the two anchor cells (`render/art/improvements/routes.js`); there is no
  `path`: CFAF assigns no route.
* `trade.py` defines `check(web_dir)`: keys, zone kinds and anchors, flows between known zones with a positive
  `published_mcad`, `value_mcad` equal to it exactly when nothing is suppressed (else null), mode shares summing to 1
  exactly when nothing is suppressed (else null), `lower_bound` matching `suppressed`, ranks in published value order,
  no route on an unanchored zone. It also re-reads the cfaf interim (`trade_withheld.py`) and FAILs when any route,
  listed flow, mode value or zone total that includes a suppressed source cell is not null, when `withheld_modes`
  differs from the modes with a suppressed cell, and when `national_mcad.domestic` differs from a recount of the cells.

### military.json (eager)

Defence properties as forts, and the people and value added of defence by province or territory. Built by
`pipeline/build/military.py` (helpers `military_rules.py`, `military_sites.py`, `military_people.py`,
`military_check.py`) from `dfrp` (Directory of Federal Real Property, National Defence properties of primary use
"Military"), `census_military` (Table 98-10-0141-01), `census_veterans` (Table 98-10-0142-01), `defence_civilians`
(TBS federal public service by province of work) and `defence_gdp` (Table 36-10-0711-01, Defence services). About 150 kB.

```jsonc
{
  "version": 1,
  "vintage": {"properties": "Directory of Federal Real Property, file of 2026-11-26", "serving": "2021 Census",
              "veterans": "2021 Census", "civilians": "Federal public service, March 2026", "value_added": "GDP at basic prices by industry, 2023",
              "defence_employed": "2021 Census"},
  "sources": ["dfrp", "census_military", "census_veterans", "defence_civilians", "defence_gdp", "industry_divisions"],
  "rules": {"properties": "…", "tier": "…", "zoom": "…", "large_ground": "…", "placement": "…", "serving": "…",
            "veterans": "…", "civilians": "…", "defence_employed": "…", "value_added": "…"},   // quotable text
  "zoom": {"major": 8, "base": 22, "site": 40},           // a tier is drawn from this hex radius (css px) in
  "caveats": "…",                                         // shown wherever properties or people appear
  "installations": [{"id": "05846",                       // DFRP property number (names repeat)
                     "name": "CFB Suffield",              // as published (often generic: "Training Site")
                     "tier": "major|base|site", "area_km2": 2653.7 | null,
                     "large": true,                        // rules.large_ground: drawn with a large-ground marker
                     "parcels": 2, "csd": "Cypress County",  // the census subdivision the directory files it in
                     "x": …, "y": …, "cell": …, "province": "48", "division": "4801", "cma": "…" | null}],
                     // sorted major → base → site, then by area, desc
  "unplaced": [{"id": "…", "name": "…", "province": "62" | null, "area_km2": … | null,
                "reason": "no point in the directory|no land hex within 3 rings"}],
  "provinces": {"12": {"serving": 9810, "persons_17plus": 800290, "serving_share": 0.0123,
                       "veterans": 32525 | null, "veterans_share": 0.0406 | null,
                       "civilians": 3430 | null,          // ON and QC exclude the National Capital Region
                       "value_added_cad": 2.4016e9 | null, "value_added_share": 0.0439 | null,
                       "properties": 63, "area_km2": 512.3}},     // all 13 pruids
  "national": {"serving": 97625, "persons_17plus": 29531855, "serving_share": 0.0033,
               "veterans": 444520, "veterans_share": 0.0151,
               "civilians": {"total": 31838, "ncr": 14149, "outside_canada": 11, "unknown": 58, "year": 2026},
               "value_added_cad": …, "value_added_scope": "the sum of the 13 provinces and territories …",
               "properties": 614, "placed": 580, "defence_employed": 112835},
  "divisions": {"3506": {"defence_employed": 15405 | null, "properties": 12}},   // divisions holding a property
  "cities": {"205": {"serving": 6995, "persons_17plus": …, "serving_share": 0.018,
                     "veterans": 16670 | null, "veterans_share": 0.0436 | null, "properties": ["…"], "property_count": 26} | null}   // every cities.json id; null: no CMA/CA row
}
```

* **Properties**: every `dfrp` National Defence property of primary use "Military" (one row per property, its
  parcels summed). The directory has no service branch, no outline, no status and no headcount, so there is one fort
  glyph and no service legend, and nothing is said about which service uses a site.
* **Tier** by land area, the only size field: `major` ≥ 10 km², `base` ≥ 1 km², else `site`. No curated list: a big
  base on little land (the Halifax dockyard, 0.4 km²) is a site. **Zoom**: `zoom[tier]` is the smallest hex radius
  (css px) at which the tier is drawn; the browser reads it from the file.
* **Large ground**: `large` is true for a property of at least 200 km². No outline is published, so its own hex
  carries a hatched marker at its point; the marker does not show the property's extent. The directory states no use
  beyond "Military", so the marker is "large Defence land", not a claim that it is a range.
* **Placement**: `cell` is the Canadian land cell at the property's point, else the nearest within 3 rings preferring
  its province; `x`/`y` stay the true point unless it falls outside the cell. `province` = the `pruid` of the
  directory's census subdivision (`csduid`), `division` = its first four digits, `csd` = that CSD's name
  (`census_population`), `cma` = the most populous cities.json city whose `csds` hold that CSD, else null. A property
  with no point, or none within reach of land, is in `unplaced` with its reason and never drawn.
* **Serving**: `census_military` "currently serving" = Regular Force or Primary Reserve, aged 17 and over in private
  households, **by place of residence**, 2021; `serving_share` = serving ÷ persons 17+. No split by service, Regular
  and Reserve, or base exists. `cities` has a row for every cities.json id; a fill city (Iqaluit, a CSD) is null.
* **Veterans**: `census_veterans` "Veteran" = served in the Regular Force or the Primary Reserve and no longer
  serves, aged 17 and over in private households, **by place of residence**, 2021 (25% sample); `veterans_share` =
  veterans ÷ the same table's persons 17+ (its own total, which differs from 98-10-0141's by rounding). The table has
  Canada, the provinces and territories and every CMA and CA, and no census division or subdivision level: there is
  no veterans lens and no divisions.json column. A suppressed count is null.
* **Civilians**: DND civilian employees by province of work, March of the file's latest year. Ontario and Quebec
  exclude the National Capital Region, which is `national.civilians.ncr`; a province with no row (Yukon, Nunavut) is
  null and the app says the file has no row.
* **Value added** (never "spending"): GDP at basic prices of Defence services (NAICS 9111), current dollars, in CAD;
  `value_added_share` = ÷ all industries. The table has no Canada row: `national.value_added_cad` is the sum of the
  13 and says so.
* **Defence employed** (`divisions`, the base-size measure): people employed in NAICS 9111 Defence services
  (Canadian Armed Forces and National Defence civilians) living in the census division, 2021 Census
  (`industry_divisions`, Table 98-10-0592-01, by place of residence, rounded to 5; a division with no row counts
  0, a suppressed count is null). One row per division that holds a placed property, so the figure is stored once
  and properties sharing a division share it; the tooltip and the Military advisor say it is a division figure and
  when it is shared. `national.defence_employed` is the table's Canada row. It is a real measure under its true
  name, not an estimate. It does not set `tier`: the fort art's size slot is the land-area tier, and a division
  figure would give every lot in a division the same size.
* Not ported (no Canadian source): service components, per-site status, restricted-ground outlines, contracts and
  grants by place, top vendors, the City View Encampment tier (returns with L9).
* `military.py` defines `check(web_dir)`: keys, tiers against the area rule, cells on Canadian land, references,
  nulls, all 13 provinces, and counts by tier and by province.

### wonders.json (eager)

Wonders, each picked by a rule on published figures stored in the file and shown in the app: the most-visited national
parks, the most-visited other Parks Canada places (landmarks) and the universities with the most federal research
council awards. Built by `pipeline/build/wonders.py` (helpers `wonder_rules.py`, `wonder_parks.py`,
`wonder_univ.py`, `wonder_check.py`) from `parks_attendance`, `parks_places`, `dfrp` (Parks Canada properties),
`nserc_awards`, `sshrc_awards`, `cihr_awards`, `psis_enrolment`, `odef_postsecondary` and `bc_postsecondary`.
About 40 kB.

```jsonc
{
  "version": 1,
  "vintage": {"parks_attendance": "Parks Canada attendance, fiscal year 2025-26", "…": "one per source id"},
  "sources": ["parks_attendance", "parks_places", "dfrp", "nserc_awards", "sshrc_awards", "cihr_awards",
              "psis_enrolment", "odef_postsecondary", "bc_postsecondary"],
  "rules": [{"id": "national_park", "kind": "natural", "kinds": ["natural"], "count": 15, "text": "…"},
            {"id": "landmark", "kind": "monument", "kinds": ["monument", "coastal"], "count": 15, "text": "…"},
            {"id": "research_university", "kind": "university", "kinds": ["university"], "count": 20,
             "text": "…"},          // names the three councils' years, says they are not one
                            // common year, and the programs left out
            {"id": "placement", "kind": null, "kinds": [], "count": null, "text": "…"},
            {"id": "names", "kind": null, "kinds": [], "count": null, "text": "…"}],   // text-only rules
  "wonders": [{"id": "park-100014", "name": "Banff National Park", "short": "Banff",
               "kind": "natural|monument|coastal|university", "rule": "national_park", "rank": 1,
               "metrics": {"visits": 4558171, "year": "2025-26", "area_km2": 6641.0, "type": "National Park"},
               // landmark: {visits, year, type (outline type or null)}; university: {awards_cad, nserc_cad,
               // sshrc_cad, cihr_cad, years, enrolment (PSIS total or null), enrolment_year (null with it)}
               "x": …, "y": …, "cell": …, "cells": [..] | null,   // national parks: land hexes whose centre the
                                                                  // outline covers (protected land)
               "province": "48", "division": "4815", "cma": "…" | null,
               "placed_by": "outline|Parks Canada property|ODEF|B.C. locations", "point_name": "…"}],
  "unplaced": [{"rule": "landmark", "name": "Rogers Pass National Historic Site", "visits": 575259,
                "reason": "no outline or Parks Canada property point has its name"}],
  "not_reported": [{"name": "Gros Morne National Park", "status": "UR"}],   // attendance rows with no count
  "unmatched": [{"name": "University Health Network", "nserc_cad": 0, "sshrc_cad": 0, "cihr_cad": 5.4e7,
                 "type": "Hospital" | null, "postsecondary": false | true | null,   // CIHR's type; null: CIHR pays it nothing
                 "city": "Toronto" | null, "province": "35", "words": ["…"]}],   // city: CIHR's; words: distinctive
  "unmatched_places": ["Rogers Pass National Historic Site"],   // attendance rows no outline or property matches
  "name_joins": [{"council": "sshrc", "name": "Western University (The University of Western Ontario)",
                  "joins": [{"council": "nserc", "name": "The University of Western Ontario"}]}]
                  // a council's own bracket naming a recipient in another council's file
}
```

* **National parks**: the 15 places of the attendance file with the most visits whose name matches (the
  `parks_attendance` name rule) a Parks Canada outline of type National Park or National Park Reserve. Placed at the
  area-weighted centroid of the outline's largest ring when that point is inside the outline on a Canadian land hex,
  else at the outline's land hex nearest it. `cells` = Canadian land hexes whose centre the outline covers.
* **Landmarks** (replaces upstream's hand-picked list): the 15 most-visited other places of the attendance file
  (national historic sites, canals, marine conservation areas) **that a real file places**: an outline (wins) or a
  Parks Canada property point in `dfrp` with the same name key. Higher rows that cannot be placed are in `unplaced`
  with their visits. Names match by the `parks_attendance` rule: equal keys, else equal with the word "national" left
  out when that names one place ("Kejimkujik National Park and Historic Site"). A row joining places with "&" or "/"
  under a plural designation ("Mount Revelstoke & Glacier National Parks") stands for every part: it matches only
  when each part does, is one wonder with its own visits (never split), drawn like one outline (the centroid of the
  largest ring of all its parts; else the largest property's point) with all parts' hexes as `cells` and their areas summed; it is a national park when every
  part is one. `unmatched_places` lists every attendance row that matches no outline and no property point; `check`
  prints them as a NOTE. Rows with no count (`UR` unable to report, `TC` closed) are in `not_reported`,
  never ranked as zero. `kind` = `coastal` for a marine conservation area outline, else `monument`.
* **Research universities**: council recipients whose name matches a postsecondary institution of `psis_enrolment`,
  `odef_postsecondary` or `bc_postsecondary`, ranked by the sum of NSERC FY2025, SSHRC FY2024 and CIHR 2025-26 awards
  (each council's latest published year), the top 20. Left out: the SSHRC-file programs that no other council's file
  carries (Research Support Fund, New Frontiers in Research Fund, Canada Biomedical Research Fund), so nothing is
  counted twice or given to the wrong council. Hospitals and research institutes are not postsecondary institutions
  and are not counted. Names join after folding accents and case, cutting a trailing "(…)" and
  the part after " / ", "&" as "and", and a leading "The". A council's own name whose trailing
  bracket names a recipient in another council's file in the same province joins that recipient
  (SSHRC's "Western University (The University of Western Ontario)" joins NSERC's "The
  University of Western Ontario"); every such join is listed in `name_joins`. No alias table: a
  name no rule can join stays apart, and recipients in any council's top 40 that match no
  institution are in `unmatched`.
  Point: the ODEF postsecondary row(s) of that name with a point, if they all fall in one hex; else the B.C. file's
  "Main Campus" row; several hexes or none: `unplaced` with the reason, never a guessed spot.
* `province` = the publisher's province or territory (DFRP, ODEF, B.C. file; for an outline, the DFRP Parks Canada
  property row of the same name key), else the owner of the outline's hex; a site whose hex another province owns
  moves to its own province's land hex one ring away (University of Ottawa; Yoho, whose outline centroid falls on
  Banff's Alberta hex).
  `division` = the cell's world.json division, `cma` the most populous
  cities.json city whose footprint holds the cell. Rules are quoted in the tooltips.
* `wonders.py` defines `check(web_dir)`: keys, ranks 1..n per rule in value order, cells on Canadian land, kinds within
  their rule, references, every wonder's cell owned by its stated `province`, counts by rule and by province; a NOTE
  listing every `name_joins` pair; and a FAIL for every group of `unmatched` rows that may be one institution and
  whose total awards together reach the last research-university line (the lowest `awards_cad` among the rule's
  wonders and `unplaced` rows, when those fill the rule's count), a split name being the likely cause. A group
  (`build/wonder_unmatched.py`): rows of the same council-published city when both have one (only CIHR publishes
  cities), else of the same province or territory, sharing a distinctive word (in under 1% of all recipient names,
  three letters or more, not a word of a council-published city), taken transitively; a single row is a group of
  one. Rows whose CIHR `type` is not postsecondary are set aside: a type is postsecondary when most CIHR recipients
  of that type join a postsecondary file (University and College; not Hospital or Research Institution), read from
  the data, no hand list; a row CIHR pays nothing has no type and stays in. A NOTE lists the five groups nearest the
  line with their gap, and the rows set aside by type with the largest of them.
* Not ported: R1 and medical-school flags, total R&D (no Canadian source), the merged National Mall, curated
  landmarks, `state_note`.

### landmarks.json (core, optional)

The ten iconic landmarks on the map. The pool of candidates is the one hand-made list in the project
(`pipeline/landmark_list.py`); the map draws the `top` (ten) candidates whose English Wikipedia articles had the
most page views in `views_year` (Wikimedia Pageviews REST API, per article, monthly, all access, agent `user`,
summed; the article is the item's `enwiki` sitelink), ties broken by pool order, passing over a candidate that
cannot be drawn (`build/landmark_rank.py`). A candidate whose Wikidata item is a human settlement (an `instance
of` label in `landmark_rank.SETTLEMENT_KINDS`), or with no English article or no page-view count, is not ranked
and is listed in `unranked` with the reason. `wikis` (Wikipedia language editions) is stored, not ranked by. Everything else about each landmark (its name on Wikidata,
its position, its kind, that count) comes from Wikidata (CC0) through `sources/wikidata_landmarks.py`; the art is
drawn in code. Built by `pipeline/build/landmarks.py` (helpers `landmark_place.py`, `landmark_rank.py`,
`landmark_check.py`) from `wikidata_landmarks`, `cities.json`, `wonders.json` and `infrastructure.json`. The browser
loads it with the core files (so the city tiles know their signature on the first frame) and treats a missing file as
no landmarks. The national capital keeps Parliament Hill on its tile whether or not it ranks (city/signature.js).

```jsonc
{
  "version": 1,
  "editorial": "The pool of candidate landmarks is an editorial selection…",
  "pool": 90, "top": 10, "views_year": 2025, "views_retrieved": "2026-11-28",
  "source": "wikidata_landmarks",
  "retrieved": "2026-11-28",
  "vintage": "Wikidata, retrieved 2026-11-28",
  "rules": {"choice": "…", "placement": "…", "merge": "…", "signature": "…"},   // plain-word sentences, shown in the app
  "signatures": [{"id": "sig-535", "city": "535", "qid": "Q134883", "name": "CN Tower", "rank": 2,
                  "views": 536328, "wikis": 79, "pool": 1, "label": "CN Tower", "description": "…", "kinds": ["…"], "art": "cnTower",
                  "lon": …, "lat": …}],                          // drawn on the city's own tile, one per city
  "sites": [{"id": "lm-q120306", "qid": "Q120306", "name": "Mount Logan", "rank": 5, "views": 167339, "pool": …,
             "label": "Mount Logan", "description": "…", "kinds": ["…"], "art": "mountLogan", "province": "60", "lon": …, "lat": …,
             "x": …, "y": …, "cell": …, "snap_km": …, "moved_by": … | null, "division": "3526"}],
  "wonder_art": [{"wonder": "park-100014", "qid": "Q…", "name": "…", "label": "…", "art": "…",
                  "why": "named in the list" | "same name"}],
  "left_out": [{"qid": "Q…", "name": "…", "art": "…", "list": "signature" | "site", "reason": "…"}],
  "unranked": [{"qid": "Q…", "name": "…", "art": "…", "list": "…", "pool": 0, "reason": "…"}]
}
```

* `signatures` are the `SIGNATURES` rows: one per city, drawn on the city's own tile. A signature is kept when
  Wikidata's point lies on one of the city's `footprint` hexes or within two rings of the city's `cell`; else it is
  left out with the distance in km from the city's hex centre. A city id missing from `cities.json` is left out too.
* `sites` are the `SITES` rows, placed exactly like ports (reusing `infra_ports.city_hexes`, `shore`, `place`): a
  site stands on the hex holding its Wikidata point when that is a free shore hex of its listed province or territory
  (its land, or water beside its land) and holds no city marker, wonder or port; else on that province's or
  territory's nearest free shore hex, at most 75 km from the point. `x`, `y` are the site's true projected point
  (rounded 0.1 km), `cell` the hex it is drawn on, `snap_km` the distance moved (0.1 km, 0 when not moved), `moved_by`
  null or the qid/name of the earlier site, "a city", "a wonder" or "a port" that held the hex at the point. A site
  whose point lies on another province's or territory's land is left out (this catches a wrong item); a point on water
  or outside the grid is fine. The app draws the site on `cell` and moves nothing.
* `wonder_art` merges a site into a wonder by identity only, never by a shared hex: a site whose list row names a
  wonder id (an optional fifth element of the row), or whose Wikidata label equals a wonder's `name` or `short` after
  folding accents and case, is not drawn twice — the wonder keeps its data and takes the site's art. The first such
  site gives a wonder its art; a later one is in `left_out`, naming the wonder and the site that gave it art.
* An item with no Wikidata coordinate (`P625`), or missing from the fetched file, is in `left_out` with the reason.
* `signatures`, `sites` and `wonder_art` hold only the ten, each with `rank` (1-10), `views`, `wikis`, `article` and `pool`
  (its index in the pool); `left_out` holds the candidates ranked above the tenth that could not be drawn.
* `landmarks.py` defines `check(web_dir)`: site cells are ints within the grid and shore hexes of the stated province;
  no two sites share a cell; no site's cell holds a city marker, wonder or port; `snap_km` ≤ 75; every `wonder_art`
  wonder id exists in `wonders.json` and has one row; every signature city exists in `cities.json` and has one row;
  qids match `^Q[0-9]+$` and art ids match `^[a-z][A-Za-z0-9]*$`; `editorial` is not empty; exactly ten are drawn,
  ranked 1-10 by `views` (most first), ties by `pool`, and every left-out candidate ranks above the tenth. A NOTE
  lists the left-out names with reasons; a missing file is a NOTE (optional), never a FAIL.

### disasters.json (lazy)

Disasters and serious incidents from the Canadian Disaster Database (`cdd`, Public Safety Canada), events from 1900
to its last update: **the database ends in December 2022** (last event 2022-12-22), and every place the layer is
described says so. Built by `pipeline/build/disasters.py` (helper `disaster_check.py`). About 530 kB: loaded when the
map switch is first turned on.

```jsonc
{
  "version": 1, "vintage": "Canadian Disaster Database extract, events to 2022-12-22", "sources": ["cdd"],
  "last_event": "2022-12-22",
  "notes": {"end": "The database ends in December 2022 …", "costs": "Costs are in dollars as published …",
            "map": "…", "provinces": "…", "abroad": "…"},   // quoted in the app
  "groups": [{"id": "Natural", "subgroups": ["Meteorological - Hydrological", "…"]}, {"id": "Technology"},
             {"id": "Conflict"}],                            // as published, in this order
  "events": [{"id": 1, "category": "Disaster|Incident", "group": "Natural", "subgroup": "…", "type": "FL",
              "type_name": "Flood", "start": "2013-06-19", "end": "2013-07-12" | null, "place": "…",
              "dead": 5 | null, "injured": … | null, "evacuated": … | null,
              "costs": {"total_cost": 6.0e9, "insurance_payments": …},   // only the columns the file fills
              "provinces": ["48"], "international": false, "abroad": false,
              "x": … | null, "y": … | null, "cell": … | null}],   // the published point, in the map frame
  "provinces": {"48": {"events": 123, "disasters": 99, "by_group": {"Natural": 90, "Technology": 30, "Conflict": 3},
                       "dead": 400, "dead_unknown": 9, "since_2000": 40}},  // all 13; events listing the province
  "labels": {"dead": "dead in events naming it alone, a lower bound",       // quoted in the app next to `dead`
             "end_before_start": "dates as published: …",  // tags an event whose end date is before its start
             "abroad": "outside Canada"},                  // shown beside an abroad event's place
  "national": {"events": 1489, "mapped": 1321, "by_group": {…}, "international": 19, "no_province": 16, "abroad": 16,
               "dead_unknown": 122}
}
```

* **Events**: every row of the extract with its published category, group, subgroup, type, dates, place, counts and
  cost columns. A count or cost the file leaves empty is null; the file also writes 0 and does not say whether 0
  means none or not recorded, so 0 is kept as published, except `total_cost`: it equals the sum of the payment
  columns wherever it is above 0, and is 0 only where no payment column is above 0 (240 events, some whose comment
  describes damage), so a total of 0 is not reported and left out; `check` FAILs on a `total_cost` of 0 or less.
  Costs are **dollars as published**: the file has no price
  year and does not say they are inflation-adjusted, so costs of different years are not comparable; the app says so
  next to every cost. Dates are as published even when the end precedes the start (event 1384: 1941-06-01 to
  1914-11-15); nothing computes a duration or an order from `end`, and `check` NOTEs every such event.
* **Map**: an event with a published point (`GEOG_OBJ` POINT) inside the map frame has `x`, `y` and `cell` (the hex at
  the point, land or water). Events published as a polygon or with no geometry have no point and are not drawn;
  nothing is placed by guess. disasters.json assigns no event to a census division: the Disasters lens does that
  by its own rule ("Division lenses (L6)").
* **Abroad**: an event is `abroad` when it has a published point inside no 2021 province or territory boundary
  (`statcan_boundaries`) and names no province (e.g. Port-au-Prince 2010); one that names a province keeps it and is
  never abroad. Abroad events are counted once in `national.abroad`, stay out of `provinces`, and the app prints
  `labels.abroad` beside their place; `notes.abroad` states the rule.
* **Provinces**: for each province or territory, the events whose province list names it (a multi-province event
  counts once in each, so the 13 rows do not add up to the national count), `disasters` = category "Disaster",
  `dead` = the published deaths of the events that name **only** that province (an epidemic naming all 13 publishes
  one national toll, which is never given to each; nulls skipped, a lower bound), `dead_unknown` = those
  single-province events that publish no death count, `since_2000` = events starting in 2000 or later.
  `national.dead_unknown` is their sum and `notes.provinces` states it; `labels.dead` is the qualifier every view
  shows beside `dead`. `check` FAILs when `dead_unknown` differs from a recount of the events, when the note leaves
  the national count out, or when `labels.dead` is empty.
* Not ported: FEMA county declarations (no Canadian declaration file; the `disasters` lens counts CDD events by
  division instead), NOAA's
  CPI-adjusted billion-dollar list (CDD costs are not adjusted and not limited by size).
* `disasters.py` defines `check(web_dir)`: keys, all 13 provinces, cells in range, counts against the events, and
  counts by group and by province.

## sources.json

A list of `{id, title, publisher, homepage, license, license_url, attribution, description, used_for, more_licenses,
vintage, files: [{file, url, retrieved, sha256, bytes}]}`, where `more_licenses` = `[{license, license_url}]` lists
each further licence a source's files come under (an https link each; `[]` for most), one per source that a builder `REQUIRES` (a fetched source no built layer
uses yet is not listed). `attribution` is the exact credit text the licence asks for (see "11.
Licences and attribution"); `check` FAILs when it is empty. `landcover_2020`'s file is a byte range: its manifest entry
has a `partial` note and `sha256`/`bytes` of the saved block.
`files` lists only files the latest `process()` used (`_files`), or every manifest entry if the source didn't say. The Census Profile sources also cite `CL_CHARACTERISTIC.xml` once it is cached (see "Census interims"); `check` WARNs for one that does not.

## Browser module boundaries (web/js)

* `world.js`: `prepareWorld(world, cities, extras) → w` with `w.grid`, `w.raw`, `w.provinceColor[]`, `w.cityByCell: Map<cell, city>`;
  `applyLens(w, lens, band = null)` sets `w.colors`/`w.rgb`; exports `WATER = -1`, `FOREIGN = -2`.
* `camera.js`: `Camera` with `fit()`, `toScreen()`, `toWorld()`, `zoomAt()`, `panBy()`, `centerOn()`, `flyTo(x, y, scale, ms)`,
  `step(dt) → bool stillMoving`, `view()`.
* `render/*`: map drawing and banners. `main.js` owns input, state and wiring. `ui/*` owns DOM panels.
* The `state` object (owned by `main.js`, read by `render/*`): `cities`, `lens` (a lenses.json lens or null = terrain),
  `band` (`[t0, t1]` in normalised lens units 0..1, or null: cells outside are dimmed, see `applyLens`), `hoverCell`,
  `selectedCity` (a city object or null), `selectedProvince` (a province index, abbr, pruid or `{index|abbr|pruid}`, or
  null; resolved with `world.js` `provinceIndex(w, ref)`), `showResources`.
* `render/snapshot.js`: `renderToCanvas(target, cam, w, state, nation, opts) → {cam, hits}` draws a full frame off-screen
  (share images, OG cards) without touching the on-screen cache. `target` is a canvas, OffscreenCanvas or 2D context;
  `opts`: `banners = true`, `overlay = true`, `dpr = 1`, `fit = "contain"|"cover"|"same"`, or an explicit `scale`, `x`, `y`.

## Browser extension API (window.__app; main.js "extension API", app/api.js)

Extensions live in `web/js/ext/<name>/index.js` and export `install(app)`; `ext/index.js` loads `cityView`, `advisors` and
`layers` (roads, rail, ports and airports, Defence forts, wonders, trade routes and disasters). The API:

**Data.**
* `app.data.<name>`: the core files (`world`, `cities`, `provinces`, `nation`, `lenses`, `sources`) are loaded before
  anything runs (`resources` and `estimates` with them, or null when missing). Optional files: `undefined` until loaded, `null` when missing (404) or invalid.
* `app.loadData(name) → Promise<data | null>`: loads `data/<name>.json` once (cached promise; later calls return the same
  promise) and sets `app.data[name]`. Emits `"data"` `{name, data}` when it arrives. `infrastructure`, `military`,
  `wonders` and `trade` are requested automatically right after the first frame; `citizens`, `districts`, `disasters` (and
  `divisions`) only when something calls `loadData`. `app.loadDivisions()` = `app.loadData("divisions")`.
* `ext/index.js` installs `layers`, `cityView` and `advisors`. The advisors (`web/js/ext/advisors/registry.js` lists
  the ones ported so far) build one data model (`core/data.js`) over three levels: the 13 provinces and territories,
  the 153 cities and the 293 census divisions, after `app.loadDivisions()`. Their CSS is `web/css/advisors*.css`.
  `main.js` `EAGER_DATA` is `["infrastructure", "military", "wonders", "trade"]`. `ext/layers`
  wraps `app.panels.province` to add a section per loaded layer file (`provinceExtras.js`).

**Static map layers** (art that belongs in the cached map, drawn once per cache render):

```js
const off = app.registerStaticLayer({
  id: "roads",                 // unique; registering the same id again replaces the layer
  z: 55,                       // where it draws among the built-in steps (app.layerZ / render/map.js Z)
  draw(ctx, vp, w, o) {},      // required. ctx starts in world km (saved/restored around the call)
  visible() { return on; },    // optional; false = not drawn, not hit-tested (part of the cache key)
  sig() { return "v1"; },      // optional; any string that changes when the art must re-render (cache key)
  minRpx: 6, maxRpx: Infinity, // optional zoom range in hex radius css px (drawn when minRpx <= Rpx < maxRpx)
  hit(xKm, yKm, Rpx) { return item | null; },   // optional hover / click test, pointer in world km
  tooltip(item) { return "<b>html</b>" | {text: "plain"} | null; },  // optional; a string is HTML: escape data yourself
  click(item, ev) { return true; },             // optional; true consumes the click (see below)
  warm(ctx, vp, w, o) {},      // optional; paint sprites for vp's zoom in idle time (stamps may land anywhere)
  snapshot: true,              // default true: drawn into share images too
  data: "military",            // optional: the web/data file the layer draws; the share image credits its `sources`
});
off();   // or app.unregisterStaticLayer("roads" | layer)
```

* `o` = `{Rpx, s, dpr, lod, lens, selectedCity, showResources, snapshot, app, cells, range: {r0, r1, c0, c1},
  world(), screen(), toScreen(x, y) → [css px]}`. `cells` are the visible cell indices; `o.screen()` switches ctx to
  screen css px of the cache canvas (use `o.toScreen`), `o.world()` back. Use sprites (`render/art/sprites.js`
  getSprite/drawSprite) for anything richer than a few paths.
* Built-in z steps: `WATER 10`, `LAND 20` (land tiles), `GRID 30`, `GLYPHS 40` (terrain), `RIVERS_BORDERS 50`, `CITIES 60`
  (city tiles), `FOG 70` (edge mist), `RESOURCES 80` (screen-space icons), `LABELS 90` (province names). A layer with z
  between two steps draws after the lower one; equal to a step = right after it. Suggested slots: 45 terrain
  improvements, **55 roads and rail**, 58 restricted ground / protected land hatching, **65 sites** (ports, airports,
  forts, wonders, plaques), **85 trade routes** (above resources, under province names).
* The cache key includes every layer's id, `visible()` and `sig()`, so toggling or restyling re-renders the cache and
  nothing else does. Errors in `draw`/`hit`/`sig`/... are logged once per layer and the layer is skipped.
* **Performance**: nothing may animate continuously (an idle map draws no frames); keep each layer under ~3 ms per cache
  render at typical zooms (time it with `drawStatic(..., {layers: app.staticLayers(), timings: T})`: it reports
  `layer:<id>`); precompute geometry once (not per draw); cull to `vp`.
* `app.staticLayers()` lists the registered layers; `app.hitLayer(mx, my)` (screen css px) → `{layer: id, item} | null`.

**Hover and click.** The hover tooltip asks the layers (highest z first, only those drawn at the current zoom) after the
city banners: the first non-null `hit()` wins and its `tooltip(item)` is shown (the cell tooltip otherwise). The
`"hover"` event payload is `{cell, city, resource, x, y, layer, item}` (`layer` = id or null). A click builds
`ev = {cell, city, resource, province, x, y, pointerType, layer, item}`; outside a mode the layer's `click(item, ev)` goes
first (true consumes it), then the `"mapclick"` handlers, then the default (select city/province). While a mode is active
(City View, advisors) the `"mapclick"` handlers go first and the layer's `click` only after them.

**Map toggles.** `app.ui.addMapToggle({id, label, icon, get() → bool, set(on), title?, default?}) → remove()`: a switch
in the "Map" menu next to the Resources toggle in the lens dock (one button + a small menu, so it fits phones). `set` is
yours (flip the state your layer's `visible()` reads); main redraws. The hash key `layers` lists the switches that are on
(`#layers=roads,rail,military`, `layers=none`) and is written only while some switch differs from its default; switches
added after load are set from it, and ids whose extension has not loaded yet stay in the URL. `app.ui.mapToggles()` →
`[{id, label, on}]`. `app.ui.setMapToggle(id, on) → bool` switches one from code exactly as the menu would (redraw,
hash), e.g. an advisor's "show roads, rail and forts" button; false if no toggle has that id (yet).

**URL.** Core keys: `lens`, `city` (CMAUID), `province`, `at`, plus extension keys (`advisor`, `layers`, ...).
* `#province=` accepts a `pruid` (`24`), an `abbr` in any case (`Que.`, `que.`) or a province name; a link keeps the
  form it was opened with.
* `at=x,y,z`: `x`, `y` = the map-km point at the centre of the screen (rounded), and `z` = **log2(camera scale ÷
  home-fit scale)**, the zoom relative to the "whole country fits" view: `0` = home framing, `1` = twice as close,
  negative = zoomed out past it. It is relative so a link frames the same area on any screen size; it is *not* the
  absolute scale (css px per km) that `app.flyTo(x, y, scale)` and `camera.scale` use. Convert with
  `scale = fitScale × 2^z`. `at` is written only once the user (or an extension) has moved the camera.
* When the hash is written: during a fly-to the link names the **destination** right away (within one 350 ms debounce
  of the flight starting); after a pan or wheel zoom it catches up 350 ms after the camera settles; `app.setMode`
  writes it on the next task. Lens, selection and mode changes push a history entry (Back undoes them); camera moves
  replace the current one. `app.hash.flush()` writes immediately (Share calls it before copying).

**Optional state and debug handles** (not data contracts; don't rely on them from other extensions without asking):
* `state.cityBadges`: an optional `Map<city id, {label, color: "#rrggbb"}>` that `render/banners.js` reads to draw a
  city-type tab on banners that show their yield row. Filled by `ext/cityView` from districts.json; absent = no tabs.
* `app.cityView.model`: read-only getter on the City View's current model (debugging).
* `app.mapArt = {model, on, layers}`: added by `ext/layers` for debugging. `model` holds `installations`, `ports`,
  `airports`, `wonders`, each item `{data (the json row), cell, x, y}`. The layers' hit items have the shape
  `{kind: "fort"|"range"|"port"|"airport"|"wonder"|"route", data}` (route items: `data.route` with `a`/`b`); the
  advisors rely on that shape for map-to-dashboard links, so keep it.

**Who reads which fields.** The advisors read every divisions.json column after `cduid`, nation.json `gdp_industries`
and the GDP-by-industry fields of nation.json and provinces.json, military.json `provinces`, districts.json
`cities` and `divisions`, and citizens.json `cities`; the City View reads citizens.json, districts.json (with
`encampments`), military.json `installations` (names), divisions.json (`cduid`, `name`, `province`, `population`,
`density`, `income`) and resources.json `cma`. Update `web/js/ext/advisors` and `web/js/ext/cityView`
when renaming a field in those files.

**Lenses.** Legend ticks print numbers only (plus short units: %, $, min, /km²); a longer `unit` is printed once under
the ticks, so keep `unit` a plain phrase ("adherents per 100 residents"), not part of the number. `lens.note` is shown in the legend; `format: "category"` lenses get a swatch legend (see lenses.json).

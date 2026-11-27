# Sources: resources, infrastructure, trade (Canada)

Working state. Delete once ported. Verified = fetched with `civ-canada-research/0.1`, server `Date` 2026-11-27 GMT (local 2026-11-26).
Samples in scratchpad `research-resources/` (not committed). "OGL-C" = Open Government Licence - Canada,
https://open.canada.ca/en/open-government-licence-canada, attribution: "Contains information licensed under the Open Government Licence – Canada."
"StatCan OL" = Statistics Canada Open Licence, https://www.statcan.gc.ca/en/terms-conditions/open-licence, attribution:
"Source: Statistics Canada, <table name>, <reference date>. Reproduced and distributed on an "as is" basis with the permission of Statistics Canada."
(if modified: "Adapted from Statistics Canada, <product>, <date>. This does not constitute an endorsement by Statistics Canada of this product.").
StatCan full-table CSV zips: `https://www150.statcan.gc.ca/n1/tbl/csv/<8-digit pid>-eng.zip`, UTF-8 with BOM, one data CSV + `_MetaData.csv`,
columns `REF_DATE,GEO,DGUID,<dims...>,UOM,UOM_ID,SCALAR_FACTOR,SCALAR_ID,VECTOR,COORDINATE,VALUE,STATUS,SYMBOL,TERMINATED,DECIMALS`.
Suppression: `STATUS` = `x` (confidential, VALUE empty), `..` (not available). Parse: `zipfile` + `csv` (`encoding="utf-8-sig"`).

---

## eia_860m -> NACEI power plants (NRCan)

- Source: North American Cooperation on Energy Information (NACEI), NRCan. Two files, Canada rows = `Country == "Canada"`.
  - A "Power Plants, 100 MW or more": https://ftp.maps.canada.ca/pub/nacei_cnaie/energy_infrastructure/PowerPlantsAllGE100MW_NorthAmerica_201708.xlsx
    - 200, `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`, 391,478 B, Last-Modified 2019-07-23. 2,266 rows, 247 Canada.
  - B "Renewable Energy Power Plants, 1 MW or more": https://ftp.maps.canada.ca/pub/nacei_cnaie/energy_infrastructure/PowerPlantsRenewGE1MW_NorthAmerica_201708.xlsx
    - 200, xlsx, 1,264,809 B, Last-Modified 2019-07-23. 6,377 rows, 1,049 Canada.
  - Catalogue: https://open.canada.ca/data/en/dataset/40fbe40c-01cd-49d3-8add-0d20ed64c90d , .../490db619-ab58-4a2a-a245-2376ce1840de
  - Also as SHP zip and ArcGIS REST (`geoappext.nrcan.gc.ca/arcgis/rest/services/NACEI/energy_infrastructure_of_north_america_en/MapServer/15` and `/28`).
- Licence: OGL-C (+ NACEI liability disclaimer in dataset notes).
- Format: xlsx, one sheet, header row 1. Stdlib: same `zipfile` + `xml.etree` reader as upstream `_resource_util.xlsx_records`.
- Columns: `Country, Facility Name, Owner Name (Company), Operator Name, Latitude, Longitude, City (Site Name), County,
  State / Province / Territory, Zip Code / Postal Code, Address, Total Capacity (MW), Total Renewable Capacity (MW),
  Primary Energy Source, Primary Renewable Energy Source, Coal (MW), Natural Gas (MW), Petroleum (MW), Other Energy Source (MW),
  Hydroelectric (MW), Pumped-Storage Hydroelectric (MW), Nuclear (MW), Solar (MW), Wind (MW), Geothermal (MW), Biomass (MW),
  Tidal (MW), Source Agency, Reference Period`.
- Coordinates: yes, decimal lat/lon on every Canada row (0 blanks).
- Ranking field: `Total Capacity (MW)` plus MW per fuel. Close equivalent: capacity is per plant and per fuel (no generator rows),
  unit not stated as net summer vs nameplate (mixed provincial sources). No status field (no operating/standby/out-of-service split),
  no operating year, no prime mover (offshore wind flag not available).
- Vintage: `Reference Period` mostly 201612–201708; renewables file has rows back to 2000. Frozen since 2017/2019, not updated.
- Coverage: file A: 10 provinces, 0 territories (no territorial plant >= 100 MW). File B adds YT (4) and NT (7). NU: none in either.
- Fuel map: Hydro 117, Gas 51, Wind 47, Coal 14, Nuclear 6, Oil 5, Biomass 4, Solar 2, Pumped storage 1 (file A, by primary source).
- Caveats: 2017 snapshot; nothing commissioned or retired after the reference period is reflected (fuel of a plant may have changed since).
  Battery storage: not in either file. Geothermal: no Canadian row has a geothermal primary source in either file.
- Dedupe trap: files A and B overlap (e.g. Robert-Bourassa and Churchill Falls are in both). Rule: take every Canada row of A; take a
  B row only if `Total Capacity (MW)` < 100 (A already holds all plants >= 100 MW). Otherwise renewables >= 100 MW are double counted.

## eia_860m (wind only) -> Canadian Wind Turbine Database (NRCan)

- URL: https://ftp.cartes.canada.ca/pub/nrcan_rncan/Wind-energy_Energie-eolienne/wind_turbines_database/Wind_Turbine_Database_en.xlsx
- Verified: 200, xlsx, 705,295 B, Last-Modified 2026-02-09. 7,841 turbine rows, 327 projects, commissioning up to 2025.
- Catalogue: https://open.canada.ca/data/en/dataset/79fdad93-9025-49ad-ba16-c26d718cc070 . Licence: OGL-C.
- Columns: `Province_Territory, Project Name, Total Project Capacity (MW), Turbine Identifier, Turbine Number, Number of Turbines in Project,
  Turbine Rated Capacity (kW), Rotor Diameter (m), Hub Height (m), Manufacturer, Model, Commissioning, Latitude, Longitude, Notes`.
- Coordinates: yes, per turbine. Ranking: `Total Project Capacity (MW)` (nameplate, from public info; may differ from sum of turbines).
- Coverage: 10 provinces + YT + NT; NU none (real).
- Use: replaces NACEI for wind (current to Sept 2025). Trap: `Total Project Capacity (MW)` repeats on every turbine row. Take it once
  per project (place at the project's turbine centroid), or sum `Turbine Rated Capacity (kW)` per hex. Never sum the project column per row.

## eia_coal -> NO national mine-level coal production

- Upstream needs tonnes per mine. No public Canadian file has it for all provinces.
- Locations only: NRCan Map 900A `ProducingMines` with `OPERATIO_E == "Coal mines"` (11 mines: BC 6, AB 3, SK 2), see msha_mines block.
- Provincial totals only: StatCan table 25-10-0046 "Coal, monthly production and exports" (2008–2026, current; id confirmed in the
  fetched WDS cube list `getAllCubesListLite`; geography not fetched, catalogue describes it as provincial, not by mine).
- Alberta only, PDF: AER ST26 annual, e.g. https://static.aer.ca/prd/documents/sts/st26/ST26_2024-12.pdf
  (200, application/pdf, 3,011,791 B, Last-Modified 2026-02-25). By-mine raw/marketable coal. PDF = not stdlib-parseable;
  AER reuse licence not verified. `ST26_Current.pdf` and `ST26_2025-12.pdf` return 404.
- BC: `bcannualcoalproduction.csv` (BC Data Catalogue, 200, 5,712 B, Last-Modified 2021-03-16) is a provincial total, not by mine.
- Status: GAP for the ranking field. Option for the builder: show 900A coal mines as unranked sites (no tonnage) or drop the type.

## msha_mines -> NRCan Map 900A "Principal Mineral Areas, Producing Mines, and Oil and Gas Fields" (75th ed., 2025)

- URL: https://ftp.maps.canada.ca/pub/nrcan_rncan/Mining-industry_Industrie-miniere/900A_and_top_100/SHP/900A_75th_2025_shape.zip
- Verified: 200, application/zip, 40,388 B, Last-Modified 2026-02-26. Older editions 2018–2024 in same dir (`900A_6Xth_YYYY_shape.zip`).
- Catalogue: https://open.canada.ca/data/en/dataset/000183ed-8864-42f0-ae43-c4313a860720 (annual, P1Y). Licence: OGL-C.
- Format: zipped shapefiles (point, shapetype 1), `.cpg` = UTF-8, projection NAD83 Canada Atlas Lambert, BUT dbf carries
  `LATITUDE`/`LONGITUDE` decimal degrees, so geometry is not needed. Stdlib: `zipfile` + `struct` DBF reader (fixed-width records).
- Layers: `900A_75th_ProducingMines` (183), `_OilAndGas` (275), `_MetalWorks`, `_Helium`.
- ProducingMines fields: `OPERATIO_E/F` (Metal 81, Nonmetal 83, Coal 11, Oil sands mine 8), `NAME_E/F`, `OWNER_E/F`, `FACILITY_E/F`,
  `PRODUCT_E/F` (Precious metals, Base metals, Iron ore, Uranium, Diamonds, Industrial minerals, Coal, Oil...), `PRD_DESC_E/F`
  (free text commodity list, e.g. "Nickel, copper, cobalt"), `CITY_E/F`, `PROVINCE_E/F`, `LATITUDE`, `LONGITUDE`.
- Coverage: all 10 provinces except PEI (no producing mine) + YT 1, NT 3, NU 4.
- Ranking field: NONE. No employees, tonnage, capacity or status field. 900A is already a "significant mines" selection by NRCan.
  Upstream's `employees >= 100` rule has no Canadian equivalent. Commodity mapping must use `PRD_DESC_E` text (multi-commodity rows).
- Supplement: Critical minerals mines/projects, https://ftp.maps.canada.ca/pub/nrcan_rncan/Mining-industry_Industrie-miniere/critical_mineral-mineraux_critiques/critical_minerals.shp.zip
  (200, application/zip, 32,519 B, Last-Modified 2026-03-18, 292 rows, OGL-C). Fields `OpGroupEn, PropNameEN, OperatorEn, ProvEN, CommodEN,
  DevStageEN, AcStatusEN, Latitude, Longitude`; no size field either. Covers uranium, lithium, REE projects.
- Caveat: 900A point = mine site per NRCan; no MSHA-style ID, so no join key to any production table.

## eia_shale_plays -> no national play-outline layer; partial provincial

- Upstream draws play polygons. No federal Canadian polygon layer of tight-oil/shale-gas plays found (NACEI resource-potential service has
  only solar layers; 900A oil/gas is points).
- 900A `_OilAndGas` (same zip as above): 275 points, fields `NAME_E/F, PRODUCT_E/F, PROVINCE_E/F, LATITUDE, LONGITUDE, Product_Ty`
  (OILGAS 114, OIL 79, GAS 62, BITUMEN 20). 7 provinces: AB 145, BC 49, SK 47, ON 13, MB 6, NL 5 (offshore fields), NB 2; NT 7, YT 1.
  Points, no area, no production. OGL-C. Usable as "oil/gas field" sites, not as play areas.
- Alberta shale/siltstone outlines (AGS Open File Report 2012-06): https://static.ags.aer.ca/files/document/DIG/DIG_2013_0024.zip
  - 200, application/zip, 77,481 B, Last-Modified 2024-11-30. Shapefile `shalegas_fms_py_ll` polygon (shapetype 5), NAD83 geographic,
    no `.cpg` (DBF ASCII). 6 polygons: Duvernay, Muskwa, Montney (AB part), Basal Banff/Exshaw, North Nordegg, Wilrich. Field `Shale_Unit`.
  - Licence: Open Government Licence - Alberta (catalogue https://open.canada.ca/data/en/dataset/f011b3ac-08fb-4521-8322-d162cb5f03f9),
    https://open.alberta.ca/licence; expected attribution "Contains information licensed under the Open Government Licence – Alberta."
    (licence page returned HTTP 520 at check time; text NOT re-verified).
  - Bundled metadata (`shalegas_fms_py_ll.txt`) confirms: "licenses this information under the Open Government License - Alberta";
    use constraint = acknowledge AER/AGS as originator. Attribution: "Alberta Energy Regulator / Alberta Geological Survey, DIG 2013-0024.
    Contains information licensed under the Open Government Licence – Alberta."
  - Caveat: evaluated resource areas (2012), Alberta only; no area field (compute from polygon).
- REJECTED (licence): BC Energy Regulator "Oil and Gas Regional Fields" (Montney, Horn River, Liard, Deep Basin polygons; WFS
  `openmaps.gov.bc.ca/geo/pub/wfs ... typeName=pub:WHSE_MINERAL_TENURE.OG_REGIONAL_FIELDS_SP` returned 200, 97,460 B, 5 features)
  is licensed "Access Only" in the BC Data Catalogue = no reuse grant. Same for "Oil and Gas Fields".
- REJECTED (licence): Alberta "Oil Sands Areas" (geospatial.alberta.ca FeatureServer, 200, 235,811 B, 4 polygons) metadata says
  redistribution "is not permitted without the prior written authorization of Alberta Energy".
- Status: GAP for BC/SK/rest-of-Canada play areas. Only AB outlines (AGS) + national field points (900A).

## usace_ports -> Transport Canada, cargo tonnage handled by Canada Port Authorities 2013–2025

- URL: https://tdih-cdit.tc.canada.ca/sites/default/files/2026-10/Cargo%20Tonnage%20handled%20by%20Canada%20Port%20Authorities%202013-2025.csv
  (linked from https://tdih-cdit.tc.canada.ca/en/dashboard/marine-and-port-dashboard ; the path carries an upload month, so it changes per release:
  scrape the dashboard page for the link like upstream does for FAA).
- Verified: 200, `text/csv`, 4,743 B, Last-Modified 2026-10-14. NOTE: host did not resolve on the local ISP DNS; resolved via 8.8.8.8
  (205.194.36.195) and fetched with `curl --resolve`. The pipeline may need the same workaround on some networks.
- Format: CSV, UTF-8 with BOM, 3 columns `Year,Port,Millions of Tonnes`, long format, 17 ports x 13 years. Stdlib `csv` (`utf-8-sig`).
- 2025 values (Mt): Vancouver-Fraser 170.4, Sept-Iles 40.1, Montreal 34.3, Saint John 28.4, Quebec 26.8, Prince Rupert 26.3,
  Hamilton-Oshawa 10.8, Thunder Bay 10.7, Halifax 8.6, Nanaimo 4.0, Windsor 3.9, Trois-Rivières 2.6, Toronto 2.2, Belledune 2.1,
  St. John's 1.6, Saguenay 1.1, Port Alberni 0.4.
- Licence: NOT stated on the hub page. Default Government of Canada website terms apply; no OGL grant found for this file and it is not
  on open.canada.ca. Owner decision needed. Attribution if used: "Source: Transport Canada, Transportation Data and Information Hub,
  Cargo Tonnage handled by Canada Port Authorities 2013-2025."
- Coordinates: NO. Port names only. Placement option: NRCan CGNDB geonames API by host place name (see geonames block).
- Ranking field: close equivalent: total tonnes handled (metric tonnes, 0.1 Mt precision) vs USACE short tons. No domestic/foreign/
  import/export split, no port type, no port statistical area.
- Coverage: only the 17 Canada Port Authorities (federal), in 6 provinces (BC, ON, QC, NB, NS, NL). Every non-CPA port and private
  terminal is absent, however large. No port in PE, MB, SK, AB, YT, NT, NU.
- Caveat: hub notes preliminary vs revised values and the 2019 Hamilton + Oshawa amalgamation.
- All-port tonnage: searched the full StatCan cube list (`https://www150.statcan.gc.ca/t1/wds/rest/getAllCubesListLite`, 200,
  application/json, 5,049,084 B) for port/marine/shipping/cargo/seaborne/tonnage titles. Only marine hit: 23-10-0236 "International
  seaborne and coastwise shipping statistics quarterly by province and territory", 1990–1999, archived, province level. NO current
  port-level public source found.

## faa_airports (boardings) -> StatCan table 23-10-0253-01 "Air passenger traffic at Canadian airports, annual"

- URL: https://www150.statcan.gc.ca/n1/tbl/csv/23100253-eng.zip
- Verified: 200, application/zip, 864,398 B, Last-Modified 2026-07-21 (CSV inside 8,936,236 B). Years to 2025.
- Licence: StatCan OL. Catalogue https://open.canada.ca/data/en/dataset/86e2e0c7-150b-4a2b-b90c-ebc62f26f8a2
- Dim `Air passenger traffic`: Total enplaned+deplaned, Passengers enplaned, Passengers deplaned, sector splits (Domestic, Transborder,
  Other International), Passenger flights. UOM Number.
- Ranking: `Passengers enplaned` = exact equivalent of FAA enplanements.
- GEO: "<airport name>, <province>" (705 members). NO airport code, DGUID blank for airports. 2025: 518 airports, only 106 with a value,
  398 suppressed `x`. 46 airports >= 10,000 enplaned with a value.
- Coverage holes from suppression (2024 and 2025): Whitehorse (YT), Charlottetown (PE), Summerside (PE) are `x`, so YT and PE have no
  visible airport value even though province totals exist (YT 2025 enplaned 262,650; PE 191,729). Do not back-derive.
- National Airports System check (26 NAS airports in CanVec), 2025 enplaned: 3 NAS airports are `x`: Charlottetown, Iqaluit, Whitehorse.
  Also `x`: Toronto/Billy Bishop Toronto City, Montréal/Mirabel, Ottawa/Gatineau, Victoria Harbour (non-NAS). All other NAS airports have
  values (Toronto Pearson 22,934,955; Montréal-Trudeau 10,742,552; Calgary 9,386,542; Edmonton 3,825,767; Ottawa 2,367,668 ...). Layer is
  viable; three territorial/PE capitals show no count.
- Hub class: no FAA hub equivalent. Closest: National Airports System flag in CanVec aerodrome layer (`airpoltyen == "National Airports System"`, 26).

## faa_airports (cargo) -> StatCan table 23-10-0254-01 "Air cargo traffic at Canadian airports, annual"

- URL: https://www150.statcan.gc.ca/n1/tbl/csv/23100254-eng.zip
- Verified: 200, application/zip, 544,014 B, Last-Modified 2026-07-21. Years to 2025. Licence StatCan OL.
- Dim: Total cargo loaded and unloaded, loaded, unloaded, sector splits, Cargo flights. UOM Tonnes.
- Ranking: close equivalent. Tonnes of cargo loaded+unloaded (all aircraft) vs FAA all-cargo-aircraft landed weight (lbs). Different measure.
- Same name-only GEO and `x` suppression (2025: 410 airport members).

## NASR (airport coordinates) -> CanVec 1M Transport, `aerodrome_0` (NRCan)

- URL: https://ftp.maps.canada.ca/pub/nrcan_rncan/vector/canvec/shp/Transport/canvec_1M_CA_Transport_shp.zip
- Verified: 200, application/zip, 6,584,633 B, Last-Modified 2019-07-24. Licence OGL-C.
  Catalogue https://open.canada.ca/data/en/dataset/2dac78ba-8543-48a6-8f07-faeef56f9895
- `aerodrome_0`: multipoint (shapetype 8), NAD83(CSRS) geographic degrees, UTF-8 `.cpg`, 1,713 rows. Fields `intercivid` (ICAO, e.g. CYWM),
  `featnam_en`, `comm_locat`, `airpoltyen` (National Airports System 26, Regional-Local 70, Arctic Airport 8, ...), `status_en`, elevation.
- Coordinates: yes (geometry; read point x/y from .shp with `struct`).
- Join caveat: StatCan GEO names do not carry ICAO codes. Tested on the 46 airports with >= 10,000 enplaned (2025):
  naive name match 27/46; adding accent folding + "city part before `/` or `(` equals `comm_locat` with exactly one non-heliport,
  non-seaplane aerodrome" gives 37/46. Unmatched 9: Halifax, Fredericton, Moncton, Montréal-Trudeau, Montréal St-Hubert, Rouyn-Noranda,
  London, Sudbury, Fort MacKay/Firebag (several aerodromes per town or town spelled differently). These need an explicit
  StatCan-name -> ICAO crosswalk committed in the repo. That is a name join between two real files; no coordinate is typed.

## natural_earth_roads -> Natural Earth covers Canada; CanVec is the better Canadian alternative

- Natural Earth v5.1.2 (same pinned files as upstream):
  - https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_10m_roads.geojson : 200, text/plain, 50,474,096 B.
    900 features with `sov_a3 == "CAN"`: level State 503, Federal 153, Interstate 73, Ferry 67, Other 33, none 71; type Secondary Highway
    679, Major Highway 149, Ferry Route 67, Beltway 5; 442 at scalerank <= 6; 137 expressway. `level` is a US taxonomy: "Interstate" on
    Canadian rows is NE's label, not a Canadian class. Names are mostly route numbers or null.
  - https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_10m_railroads.geojson : 200, text/plain, 39,598,080 B.
    No country field; >= 194 features have vertices north of 49°N in Canada's longitude band (rough lower bound). Clip to Canadian land.
  - Licence: public domain ("All versions of Natural Earth raster + vector map data found on this website are in the public domain.").
- Canadian alternative (recommended): CanVec 1M Transport zip above (same file as aerodromes). OGL-C.
  - `road_segment_1` (polyline, 27,903): `rdcls_en` (Freeway 1,521, Expressway-Highway 7,691, Winter 133), `rdsc_en` (Multi Lane Highway,
    Principal Highway, Secondary Highway, Major Road, Local Road, Winter Road), `isnathi_en` (National Highway System True 1,335),
    `rtenum1..3`, `rtenam1_en` (e.g. "Queen Elizabeth Way"), `pd_en` province: all 10 provinces + YT 76, NT 67, NU 2.
  - `track_segment_1` (polyline, 1,670): `classif_en` (Main 426, Connecting 797), `owncls_en` (Class 1 Carrier 1,274, Short Line-Regional 333,
    Commuter 34, ...), owner/operator names (CN, CPKC...). Real Canadian rail classes.
  - Vintage: built from National Road Network / National Railway Network; file dated 2019-07-24.
  - Class mapping suggestion: class 0 = `rdcls_en == "Freeway"` or NHS core; class 1 = Expressway-Highway / Principal Highway. Rail tier 0 =
    `classif_en == "Main"` + Class 1 carrier.

## faf5 -> StatCan table 23-10-0142-01 "Origin and destination of transported commodities, Canadian Freight Analysis Framework"

- URL: https://www150.statcan.gc.ca/n1/tbl/csv/23100142-eng.zip
- Verified: 200, application/zip, 5,295,515 B, Last-Modified 2021-07-08 (CSV inside 89,778,319 B, 352,326 data rows). Stream with
  `zipfile` + `csv`, never extract (upstream pattern). Licence StatCan OL.
  Catalogue https://open.canada.ca/data/en/dataset/273e0c22-21b6-4065-9223-40167c56a5aa . Program archived (50-503-X archived 2020-05-14).
- Vintage: 2011–2017 annual. Newest year 2017. No later CFAF release found.
- Geography (exact): 25 domestic zones + 2 foreign, same lists for origin (`GEO`) and destination:
  NL; PE; Halifax; Rest of NS; NB; Québec; Montréal; Rest of QC; Oshawa; Toronto; Hamilton; Windsor; Rest of ON; Winnipeg; Rest of MB;
  Saskatoon; Rest of SK; Calgary; Edmonton; Rest of AB; Vancouver; Rest of BC; YT; NT; NU; "United States and Mexico"; "Other international".
  i.e. 12 CMAs + 7 rest-of-province, whole-province zones for NL, PE, NB, and the 3 territories. (Ottawa, Regina, Victoria, Kitchener etc. are
  inside "Rest of ...".) All 10 provinces + 3 territories covered.
- Dims: Mode = Air, Rail, Truck (for-hire) only. Commodity = 12 groups (Agricultural products, Food, Minerals, Coal, Fuel oils and crude
  petroleum, Plastic and chemical products, Forest products, Base metals..., Automobiles..., Other manufactured goods, Waste and scrap,
  Miscellaneous products). Characteristics = Shipments, Weight (kg), Revenue ($), Distance (km), Tonne-kilometres, Value ($). No all-modes or
  all-commodities total row: sum.
- Ranking field: close equivalent. Value (current CAD) and Weight (kg) per OD pair per mode per commodity group.
  Differences vs FAF5: no marine, no pipeline, no private (own-account) trucking; modes are survey/admin based, not FAF's model of all freight.
  Zones are much coarser (25 vs 132).
- Suppression 2017, Value: Air 258 of 329 cells `x`; Rail and Truck 0 suppressed. StatCan warns air totals are underestimated.
- Sanity (2017, Value, both directions, excluding international), top 8 inter-zone pairs in order: Calgary–Rest of AB 117.9 B$,
  Toronto–Rest of ON 109.9 B$, Montréal–Rest of QC 94.2 B$, Montréal–Toronto 57.7 B$, Vancouver–Rest of BC 49.2 B$,
  Edmonton–Rest of AB 40.9 B$, Toronto–Vancouver 33.8 B$, Calgary–Edmonton 33.4 B$.
- Port of upstream rule: "different states" -> different provinces leaves few CMA pairs (Montréal–Toronto, Toronto–Vancouver, ...). The rule
  will need rethinking with 25 zones; numbers stay real.
- Other tables checked in the cube list: 23-10-0219 "Trucking commodity industry activities" (2004–2018, geography = Canada only, no OD);
  23-10-0217 for-hire trucking OD (1990–2003, archived). Not useful.

## faf5 (rail supplement) -> StatCan table 23-10-0062-01 "Rail industry origin and destination of transported commodities"

- URL: https://www150.statcan.gc.ca/n1/tbl/csv/23100062-eng.zip
- Verified: HEAD 200, 1,690,545 B, Last-Modified 2026-04-28. Metadata via WDS `getCubeMetadata` (POST, no key). Licence StatCan OL.
- Vintage: 2001–2024 annual. Geography: province level only, origin x destination: Atlantic Region (NL+PE+NS+NB combined), QC, ON, MB,
  SK, AB, BC, United States and Mexico, US, Mexico. No territories, no CMAs. 65 commodity groups. Measure: tonnes.
- Use: newer than CFAF but rail tonnage only and province-to-province. Could rank inter-provincial rail flows; not metro routes.

## geonames (placement helper for ports and unmatched names) -> NRCan Canadian Geographical Names Database API

- Example: https://geogratis.gc.ca/services/geoname/en/geonames.json?q=Sept-%C3%8Eles&concise=CITY
- Verified: 200, `application/json;charset=UTF-8`, 3,791 B. Items carry `name, latitude, longitude, concise.code, province.code`
  (Sept-Îles 50.209655, -66.38518, CITY, 24). Also `.csv` variant. No key. Licence OGL-C per catalogue entry "Canadian Geographical
  Names - CGN" https://open.canada.ca/data/en/dataset/e27c6eba-3c5d-4051-9db2-082dc6411c2c .
- Use: place each CPA at its host community's official coordinates. Caveat: town point, not the terminal; Vancouver-Fraser and
  Hamilton-Oshawa span several municipalities, pick one rule and state it in `rules`.

---

## Coverage table

| Upstream id / field | Canadian source | Match | Coords | Vintage | Provinces | Territories |
|---|---|---|---|---|---|---|
| eia_860m plants, fuel, MW | NACEI >=100 MW + renewables >=1 MW (NRCan) | close (no status, no net-summer, 2017) | yes | 2015–2017 | 10/10 | YT, NT (renew only); NU none |
| eia_860m wind | Canadian Wind Turbine Database (NRCan) | exact-ish (nameplate MW per project) | yes, per turbine | to 2025-09 | 10/10 | YT, NT |
| eia_860m battery | none | NO public Canadian source | – | – | – | – |
| eia_860m solar | NACEI renewables (2017) | close, stale | yes | 2017 | per file | – |
| eia_coal tonnes per mine | none national (AER ST26 PDF = AB only) | NO public Canadian source (national) | – | – | – | – |
| eia_coal mine sites | 900A ProducingMines, coal (11) | sites only, unranked | yes | 2025 | BC, AB, SK | none (real) |
| msha_mines metal mines | 900A ProducingMines (NRCan) | close, no size field | yes | 2025 | 9 (no PE mines) | YT, NT, NU |
| msha_mines employees | none | NO public Canadian source | – | – | – | – |
| eia_shale_plays polygons | AGS shale outlines (AB only) | partial | polygons | 2012 | AB | none |
| eia_shale_plays (other provinces) | none with open licence (BC fields = Access Only; AB oil sands areas = no redistribution) | NO open source | – | – | – | – |
| oil/gas fields as points | 900A OilAndGas | different form (points) | yes | 2025 | 7 | YT, NT |
| usace_ports tonnage | TC CPA cargo tonnage CSV | close (17 CPAs only, total only) | NO (use CGNDB) | 2013–2025 | 6 (BC, ON, QC, NB, NS, NL) | none |
| usace_ports dom/foreign/imp/exp | none current | NO public Canadian source | – | – | – | – |
| usace_ports all ports | none in StatCan cube list after 1999 (23-10-0236, province level) | NO current source | – | – | – | – |
| faa enplanements | StatCan 23-10-0253 (enplaned) | exact measure, many `x` | NO (join CanVec) | 2025 | 10 listed; PE value suppressed | NT, NU yes; YT suppressed |
| faa all-cargo landed lbs | StatCan 23-10-0254 (tonnes loaded+unloaded) | close (different measure) | NO (join CanVec) | 2025 | as above | as above |
| faa hub class | CanVec `airpoltyen` National Airports System | close | yes | 2019 | – | – |
| NASR coordinates | CanVec 1M aerodrome_0 (ICAO + point) | exact role | yes | 2019 | all | all |
| natural_earth roads | NE 10m (CAN rows exist) or CanVec 1M road_segment | adequate / better | lines | NE 5.1.2 / 2019 | all | YT, NT, (NU 2) |
| natural_earth rail | NE 10m (no country field) or CanVec 1M track_segment | adequate / better | lines | NE 5.1.2 / 2019 | all with rail | YT, NT |
| faf5 OD flows | StatCan CFAF 23-10-0142 | close (3 modes, 25 zones, 2017) | zone names only | 2011–2017 | 10/10 | YT, NT, NU |
| faf5 rail OD (newer) | StatCan 23-10-0062 | rail tonnes, province level | names only | 2001–2024 | 6 + Atlantic group | none |

## Gaps (no real public Canadian source found)

1. Mine-level coal production (tonnes) for Canada. Alberta only, as PDF (AER ST26), licence unverified.
2. Mine size (employees, tonnes or capacity) for metal and uranium mines. 900A and critical-minerals layers have no size field.
3. Battery storage plants with capacity.
4. A current (post-2017) national generator inventory with status and capacity for non-wind fuels.
5. Shale / tight-oil play polygons outside Alberta under an open licence (BC layers are "Access Only"; AB oil sands areas forbid redistribution).
6. Port tonnage for non-CPA ports, and any import/export/domestic split per port (no current port-level table in the StatCan cube list).
7. Port coordinates (no point in the TC file; host-town placement via CGNDB is the closest real option).
8. Licence for the Transport Canada CPA tonnage CSV: none stated.
9. Freight OD flows after 2017, by marine or pipeline, by own-account trucking, or at finer than CMA/rest-of-province zones.
10. Passenger counts for Whitehorse, Charlottetown, Iqaluit, Summerside, Toronto Billy Bishop (StatCan `x`, 2025).
11. Airport codes in StatCan traffic tables (join to CanVec must be by name).

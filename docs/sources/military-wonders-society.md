# Sources: military, wonders, society lenses (working state, delete once ported)

Fetched 2026-11-27 00:26-01:05 UTC, UA `civ-canada-research/0.1`, no key/login/form. Samples (session temp):
`C:\Users\Smitm\AppData\Local\Temp\claude\c015471426133669\7160b965-8b7b-4cf7-b610-288898b07f9e\scratchpad\research-society\`.
"Verified" = status, content-type, bytes as returned. Over the 50 MB cap: HEAD + ranged sample only. One slip:
98-10-0142 (192 MB) was pulled in full by mistake, inspected for its header, then deleted.

Licences (exact text copied from the licence pages):
- **OGL-Canada 2.0** https://open.canada.ca/en/open-government-licence-canada :
  `Contains information licensed under the Open Government Licence – Canada.`
- **Statistics Canada Open Licence** https://www.statcan.gc.ca/en/terms-conditions/open-licence :
  `Source: Statistics Canada, name of product, reference date. Reproduced and distributed on an "as is" basis with the permission of Statistics Canada.`
  Derived: `Adapted from Statistics Canada, name of product, reference date. This does not constitute an endorsement by Statistics Canada of this product.`

StatCan full table: `https://www150.statcan.gc.ca/n1/tbl/csv/<pid>-eng.zip` (`<pid>.csv` UTF-8 BOM, one row per value,
plus `<pid>_MetaData.csv`); `zipfile` + `csv`, stream. Cell API, no key: POST JSON
`[{"productId":37100232,"coordinate":"3.1.1.1.1.1.1.0.0.0","latestN":1}]` to
`https://www150.statcan.gc.ca/t1/wds/rest/getDataFromCubePidCoordAndLatestNPeriods` (`urllib.request` + `json`).
StatCan HTML pages return 403 to scripts; data files do not. MSYS curl 8.8 failed (error 43) on StatCan GETs; Windows curl.exe worked.

## mirta -> Directory of Federal Real Property (DFRP), DND
- TBS. https://open.canada.ca/data/dataset/08013e71-101a-457c-af76-c7b13a08ff64 . OGL-Canada 2.0.
- URL https://map-carte.tbs-sct.gc.ca/dfrp-rbif/oddo/dfrp-rbif.zip . Verified 200, application/x-zip-compressed,
  5,610,703 B, Last-Modified 2026-11-26 (rebuilt daily). Inside: `dfrp-rbif.xml`, 137.9 MB, UTF-8.
- Parse: `zipfile` + `xml.etree.ElementTree.iterparse` on `<Property>`. Elements: `Property_Number`,
  `Custodian@code`, `Property_Name_E`, `Primary_Use_E`, per `<Parcel>`: `Land_Area@unitofMeasure="ha"`,
  `Location@sgc` (CSD code; CD = first 4), `Province_E`, `Latitude`, `Longitude`, `Positional_Accuracy`.
- Filter `Custodian@code="DND"` AND `Primary_Use_E="Military"`: **614 properties**, all 13 P/T (ON 134, QC 81, NU 79,
  BC 76, NS 63, NL 51, AB 37, NB 22, NT 21, SK 21, MB 19, PE 8, YT 2). Other DND rows (3,433 "Transportation Marine",
  e.g. "Grondines, point of") are navigation points: exclude.
- Equivalence: points + land area = **close**. **No polygons.** Largest: Cold Lake Air Weapons Range 6,360 km2 (filed
  SK); "Military Facility Site" AB 5,388 km2 at 55.06 N 110.62 W (likely the AB side of the same range: not checked);
  CFB Suffield 2,654; Tactical Air Weapons Range NL 2,162; CFB Gagetown 1,101.
- Branch/component, active vs closed: no field. 47 DND rows lack coordinates. Names often generic ("Training Site").
- DND land polygons: **not found after checking** open.canada.ca (DND org list, "national defence lands", "military
  base boundary", Canada Lands/CLSS), ECCC CPCAD (no `OWNER_E` like Defence: count 0), DND Atlantic firing areas
  (offshore only, DFO ArcGIS). TBS map host `map-carte.tbs-sct.gc.ca/arcgis/rest/services` returned 503.

## dmdc_personnel -> three partial sources
**a) Census 2021 currently serving members, 98-10-0141** https://www150.statcan.gc.ca/n1/tbl/csv/98100141-eng.zip
StatCan Open Licence. Verified 200, application/zip, 93,747 B, Last-Modified 2022-07-13. Columns: `GEO`, `DGUID`,
`Gender (3)`, `Age (12)`, `Currently serving military service status (3):Currently serving member[2]` + `Symbol`.
Geos: Canada, 13 P/T, every CMA/CA (166). Canada 97,625; Halifax 6,995; Petawawa CA 3,895; YT 65; NT 390; NU 75.
Symbol columns all blank. Universe: 17+, private households, by residence. "Currently serving" covers Regular and
Reserve per census definition (no split column; definition not re-read). **Close for upstream ACS armed forces**
(Encampment rule); not DMDC (no duty station, branch, component, civilians).
**b) DND civilians, TBS** https://open.canada.ca/data/dataset/f0d12b41-54dc-4784-ad2b-83dffed2ab84/resource/33a658fe-3d05-4344-af2b-f462d5c1e6b7/download/pop-of-the-federal-public-service-by-department-and-province-or-territory-of-work-march-2026.csv
OGL. Verified 200, text/csv, 652,504 B, ASCII. Columns `Year,Department or agency,Province or territory of work,Number of employees`,
2010-2026 (March). DND 2026: NCR 14,149; ON-minus-NCR 4,272; NS 3,430; QC-minus-NCR 3,347; BC 2,755; AB 1,668;
NB 977; MB 800; SK 178; NL 145; NT 36; PE 12. **Close for DMDC civilian total.** NCR spans ON+QC, cannot be split.
YT and NU rows absent (absent is not proven zero). CSE is a separate department (province "Unknown").
**c) CAF national totals** https://open.canada.ca/data/dataset/9139319a-9cef-4584-ab4e-6b5f4393ed15/resource/e78e4ca5-74d9-4267-9fd3-c2403b708c7c/download/od-2016-00002-total-number-of-military-and-civilian-personnel-1.csv
OGL. 200, text/csv, 2,478 B. Canada only, 2001-2022.
- CAF Regular/Reserve by province, base or branch: **not found after checking** the 176 DND open datasets
  (only national counts; civilian file by 6 DND regions; housing units by base, no people).

## oldcc_spending -> three partial sources
**a) GDP, `Defence services [9111]`, 36-10-0711** https://www150.statcan.gc.ca/n1/tbl/csv/36100711-eng.zip
StatCan Open Licence. 200, application/zip, 6,872,608 B (CSV 52.0 MB), Last-Modified 2026-11-05. Columns `REF_DATE`,
`GEO`, `Prices` (`Current dollars`), `North American Industry Classification System (NAICS)`, `VALUE` ($ millions), `STATUS`.
13 P/T; latest with values **2023** (ON 7,353.1; QC 2,889.9; NS 2,401.6; YT 1.7; NU 5.8); 2024-25 = `..`.
**Close to `payroll` only**: value added (mostly CAF/DND compensation), not spending.
**b) Contracts over $10,000** https://open.canada.ca/data/dataset/d8f85d91-7dec-4fd1-8055-483b77225d8b/resource/fac950c0-00d5-4ec1-a4d3-9cbebf98a305/download/contracts.csv
(302 to signed blob). OGL. HEAD 200, text/csv, **654,914,720 B**, Last-Modified 2026-11-26; 200 kB ranged sample.
UTF-8 BOM. Columns used: `vendor_name`, `vendor_postal_code`, `contract_value`, `amendment_value`, `contract_date`,
`reporting_period`, `owner_org`, `owner_org_title`. Sample: 421 rows, 336 with postal code, `owner_org` values
`casdo-ocena`, `atssc-scdata` (no DND rows in the sample; `dnd-mdn` not seen yet). **Close to `contracts`/`top_vendors`**:
province from vendor postal code, not place of performance; contract values, not annual obligations; amendment
handling not checked.
**c) Grants and contributions** https://open.canada.ca/data/dataset/432527ab-7aac-45b5-81d6-7597107a7013/resource/1d15a62f-5656-49ad-8c88-f40ce689d831/download/grants.csv
OGL. HEAD 200, text/csv, **2,458,255,180 B**, Last-Modified 2026-11-26; 300 kB ranged sample. Columns include
`recipient_province`, `recipient_postal_code`, `research_organization_name`, `agreement_value`, `agreement_start_date`,
`owner_org`. Filter `owner_org` for DND: **close to `grants`** (not seen in the sample).
- By census division (`top_counties`): **no source**; postal code to CD needs the PCCF, sold by StatCan
  (licence status not checked here).

## nps_boundaries -> Places administered by Parks Canada
- https://services2.arcgis.com/wCOMu5IS7YdSyPNx/arcgis/rest/services/vw_Places_Public_lieux_public_APCA/FeatureServer/0/query?where=1%3D1&outFields=BAID,PLACE_TYPE_E,DESC_EN&outSR=4326&f=geojson
- OGL (dataset e1f0c975-f40c-4313-9be2-beb951e35f4e; notes it is not a legal boundary). 200, application/json,
  35,552,454 B, 53 MultiPolygons. `maxAllowableOffset` is ignored (0.01 and 0.05 gave the same bytes). Simplify locally.
- Fields `BAID`, `PLACE_TYPE_E` (National Park 37, NP Reserve 9, NMCA 3, NMCA Reserve 2, NHS 2), `DESC_EN`,
  `Shape__Area` (Web Mercator: recompute). No province field; P/T coverage not checked per park. **Exact** for outlines.
- Wider protected land: ECCC CPCAD https://maps-cartes.ec.gc.ca/arcgis/rest/services/CWS_SCF/CPCAD/MapServer/0
  (22,438 features, `f=geojson` 200 application/geo+json, 3,774,262 B for `O_AREA_HA>1000000`). OGL. `LOC` is a CPCAD code.

## nps_visits -> Parks Canada attendance
- https://open.canada.ca/data/dataset/1e2bd6b2-d6c7-415b-8c95-f5f6b2459759/resource/73609a87-77f6-4a69-bd96-b8e3f3451aa7/download/parks-canada-attendance-2025_26.csv
  (earlier years: one dataset per year back to 2001_02). OGL. 200, text/csv, 5,833 B. **cp1252**.
- Columns `Place`, `2025-26 FY Attendance` (quoted, thousands separators). 124 rows. Fiscal Apr-Mar.
- **Exact** ranking field. Top: Banff 4,558,171; Jasper 2,392,849; Fortifications of Quebec 2,224,062; Lachine Canal
  1,492,668; Pacific Rim 1,212,426. `UR` = unable to report (Gros Morne, Trent-Severn this year), `TC` = closed;
  legend rows at the end.
- No ID, type, province or coordinates. Name join after normalising accents/case/"of Canada"/"NHS": **109 of 124**
  rows match the places layer (41) or a DFRP Parks Canada (`CAP`) property with lat/lon (104). Unmatched include
  combined rows ("Mount Revelstoke & Glacier National Parks", "Kejimkujik National Park and Historic Site").

## nhl_landmarks -> National Historic Sites (Directory of Federal Heritage Designations)
- https://open.canada.ca/data/dataset/49d5ba7d-d860-40d9-9183-892979e4acbe/resource/682d1e12-26dd-4d30-bb40-f04658502bcd/download/dataset-of-federal-heritage-designations-as-of-march-31-2026.csv
  OGL. 200, text/csv, 13,747,002 B, as of 2026-03-31. cp1252, multi-line quoted fields.
- Columns: `Directory of Federal Heritage Designations Identifier`, `Designation name`, `Designation type`
  (1,014 `National Historic Site of Canada`), `Designation date`, `Local area`, `Province or territory`,
  `DFRP Property Number`, `CIHB Geographic Code`. All 13 P/T (+2 in France).
- **No coordinates.** `DFRP Property Number` filled for 1 of 1,014. CRHP extract (dataset e9385d68-..., 7,210,591 B
  xlsx) has no lat/lon. Point sources by name only: DFRP `CAP` properties; Parks Canada place-names layer
  https://services2.arcgis.com/wCOMu5IS7YdSyPNx/arcgis/rest/services/Place_Names_Noms_Lieux_APCA_OpenOuvert/FeatureServer/0
  (5,786 points, 71 named "...Historic Site...", geojson 200); NRCan CGNDB API
  `https://geogratis.gc.ca/services/geoname/en/geonames.json?q=<name>` (200, finds Halifax Citadel; coverage not measured).
- Upstream rule is hand-picked (not allowed here). Data-ranked substitute: Parks Canada-administered NHS by attendance.

## ipeds -> PSIS enrolments by institution (37-10-0232) + ODEF locations
- Full zip https://www150.statcan.gc.ca/n1/tbl/csv/37100232-eng.zip HEAD 200, application/zip, **103,565,167 B**.
  Use the cell API (verified 200, application/json, 658 B: Memorial 2024/2025 = 18,273). StatCan Open Licence.
- Dims: `Geography and institutions` (263 members incl. P/T parents; e.g. 137 University of Toronto, 254 Yukon
  University, 256 Aurora College, 258 Nunavut Arctic College), ISCED (incl. `Doctoral or equivalent`), institution
  type, registration status, program, student status, gender. Latest 2024/2025, released 2026-11-20.
- **Close**: PSIS headcount, not IPEDS 12-month unduplicated count. No coordinates.
- ODEF v2.1 https://www150.statcan.gc.ca/n1/pub/37-26-0001/2022001/ODEF_v2.1.zip OGL. 200, application/zip,
  1,536,420 B, 2022-11-25. CSV cp1252: `Facility_Name`, `Facility_Type`, `ISCED4Plus`, `CSDUID`, `PRUID`,
  `Longitude`, `Latitude`, `Geo_Source`, `Provider`. Postsecondary rows (ESDC) can be an aid office or PO box.
- R1 and medical-school flags: **no equivalent**. Doctoral enrolment is a published filter, not a designation.
- No shared key across PSIS, ODEF, NSERC, CIHR: joins by name.

## herd -> tri-agency awards (partial)
- NSERC https://www.nserc-crsng.gc.ca/opendata/NSERC_FY2025_Expenditures.csv OGL. HEAD 200, application/octet-stream,
  **56,565,312 B**, 2026-11-23; 60 kB sample. UTF-8 BOM. Columns `OrganizationID`, `Institution-Établissement`,
  `ProvinceEN`, `FiscalYear-Exercice financier`, `AwardAmount`, `ProgramID`.
- CIHR https://open.canada.ca/data/dataset/49edb1d7-5cb4-4fa7-897c-515d1aad5da3/resource/c7b21862-428e-4107-aa32-0b4a41d368cf/download/cihr_investments_investissements_irsc_202526.xlsx
  OGL. 200, xlsx, 12,049,168 B. Sheet `G&A_S&B` columns `FiscalYear_AnneeFinanciere`, `InstitutionPaidNameEN_NomEtablissementPayeAN`,
  `InstitutionPaidCode_CodeEtablissementPaye`, `ResearchInstitutionNameEN_NomEtablissementRechercheAN`,
  `AmountPaidFY_MontantPayeAF`. Parse `zipfile` + `xml.etree`.
- SSHRC files listed on open.canada (FY2022-2024 `SSHRC_FY<y>_Expenditures.csv`) redirect to sshrc-crsh.canada.ca: **404**.
  The grants.csv above (`owner_org` SSHRC, `research_organization_name`) may cover SSHRC: not checked.
- **Close to HERD federal R&D only.** Total R&D per university: **not found after checking** StatCan (HERD tables
  national/provincial or by institution type: 27-10-0405, 37-10-0116) and CAUBO FIUC (member login).

## usrc_2020 -> Census 2021 religion by census division (98-10-0354)
- https://www150.statcan.gc.ca/n1/tbl/csv/98100354-eng.zip StatCan Open Licence. 200, application/zip, 2,088,469 B
  (CSV 19.6 MB), 2023-06-21.
- Columns `GEO`, `DGUID`, `Age (15C)`, `Gender (3)`, `Statistics (2)` (`2021 Counts`), then 25 `Religion (25):...` + Symbol:
  Total, Buddhist, Christian, Christian n.o.s., Anabaptist, Anglican, Baptist, Catholic, Christian Orthodox, Jehovah's
  Witness, Latter Day Saints, Lutheran, Methodist and Wesleyan, Pentecostal, Presbyterian, Reformed, United Church,
  Other Christian, Hindu, Jewish, Muslim, Sikh, Traditional (North American Indigenous) spirituality, Other, No religion.
- CD rows: DGUID prefix `2021A0003`, **293 CDs**, all 13 P/T (CSDs `2021A0005` also present). Symbol columns all blank.
- **Close, different concept**: residents' self-reported religion (long-form sample, rounded to 5), not congregation
  adherents. No evangelical/mainline/black-protestant split.

## cdc_places -> CCHS health characteristics by health region (13-10-0972)
- https://www150.statcan.gc.ca/n1/tbl/csv/13100972-eng.zip StatCan Open Licence. 200, application/zip,
  28,345,293 B (CSV **511.7 MB**, stream), 2026-05-06. Periods 2015/2016 to **2023/2024**.
- Columns `REF_DATE`, `GEO`, `Age group`, `Sex`, `Indicators`, `Characteristics` (`Percent`, CIs), `VALUE`, `STATUS`.
  GEO code `[HRUID]` in metadata (e.g. 1020, 4601, 6001). 117 geos, all 13 P/T (PE, YT, NT, NU = one region each).
- Indicators: `Perceived health, fair or poor` (~ghlth), `Perceived mental health, fair or poor` (near mhlth, other
  question), `Mood disorder` (not PLACES depression), `Life satisfaction, satisfied or very satisfied`,
  `Perceived life stress...`, `Sense of belonging...`. **No physical activity** (lpa). Crude percent, no age-standardised series.
- STATUS: `E` use with caution, `F` too unreliable, `x` suppressed, `..` not available.
- **Health regions, not CDs.** Crosswalk https://www150.statcan.gc.ca/pub/82-402-x/2024001/corr/COMPREHENSIVE_HR2023_21.csv
  (301 to /n1/pub; 200, text/csv, 48,083,541 B; 3 kB sample): `DBUID2021,CSDUID2021,HRUID2023,ENGNAME,FRENAME,DBPOP2021`
  then empty trailing columns. DB population gives HR->CD weights (CD = first 4 of CSDUID).
  Boundaries https://www150.statcan.gc.ca/n1/pub/82-402-x/2024001/hrbf-flrs/carto/ArcGIS/HR_000b23a_e.zip HEAD 200,
  application/zip, 143,636,108 B. (Links read from a Wayback copy of the 403 page.)
- CCHS excludes reserves, full-time CAF, institutions.

## fema_declarations + noaa_billions -> Canadian Disaster Database (CDD)
- https://open.canada.ca/data/dataset/1c3d15f9-9cfa-4010-8462-0d67e493d9b9/resource/c701e05e-4554-4c96-b7c9-0ec4a845fe91/download/cdd-extract-1.xlsx
  Public Safety Canada, OGL. 200, xlsx, 551,792 B. Sheet `CDD EXTRACT`, 1,490 events; `zipfile` + `xml.etree`.
- Columns: `EVENT_ID`, `EVENT_CATEGORY_NAME`, `EVENT_GROUP_NAME`, `EVENT_SUBGROUP_NAME`, `EVENT_TYPE` (FL, WF, ST, SW,
  TO, HU...), `EVENT_START_DATE`, `EVENT_END_DATE`, `INJURED`, `DEAD`, `EVACUATED`, `PLACE`, `TOTAL_COST`,
  `FED_DFAA_PAYMENTS`, `PROV_DFAA_PAYMENTS`, `INSURANCE_PAYMENTS`, `GEOG_OBJ` (WKT `POINT (lon lat)`),
  `PROVINCES_AFFECTED / PROVINCES AFFECTÉES` (codes, all 13 P/T). Dates are Excel serials; last event 44917 = 2022-12-22.
  Missing = string `NULL`. Since 2000: 469 events, 162 with TOTAL_COST.
- FEMA per-county declarations: **no equivalent found** (searched open.canada for disaster/emergency declarations
  and DFAA; CDD has one point + province list per event).
- NOAA by state: **close** (count and cost by province and type); no CPI-adjustment column; not limited to $1B events.

## Coverage

| upstream field | Canadian source | status | P/T |
|---|---|---|---|
| mirta points | DFRP DND `Military` | close (points + area) | 13 |
| mirta branch, range polygons | - | not found | - |
| dmdc military by branch/duty state | - | not found | - |
| dmdc civilian total | TBS dept x province | close (NCR merged) | 11 rows |
| acs armed forces | Census 98-10-0141 | close | 13 + CMA/CA |
| oldcc payroll | GDP Defence services 2023 | close (value added) | 13 |
| oldcc contracts, vendors | contracts.csv | close (vendor location) | 13 |
| oldcc grants | grants.csv (DND rows unseen) | close, unconfirmed | 13 |
| oldcc top counties | - | not found | - |
| nps boundaries | Parks Canada places layer | exact | not checked |
| nps visits | Parks Canada attendance | exact (109/124 name-joined) | 13 |
| nhl landmarks | DFHD (no coords) + name-joined points | partial | 13 |
| ipeds enrolment / location | PSIS 37-10-0232 / ODEF | close | 13 |
| ipeds R1, med school | - | not found | - |
| herd total R&D | - | not found | - |
| herd federal R&D | NSERC + CIHR (SSHRC 404) | close, incomplete | 13 |
| usrc faith | Census 98-10-0354 (293 CDs) | close (self-report) | 13 |
| places mhlth, ghlth, depression | CCHS 13-10-0972 + HR crosswalk | close (HR, not CD) | 13 |
| places lpa | - | not in table | - |
| fema DR by county | - | not found | - |
| noaa by state & hazard | CDD | close (ends 2022) | 13 |

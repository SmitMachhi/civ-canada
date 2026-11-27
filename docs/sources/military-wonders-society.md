# Sources: military, wonders, society lenses (working state, delete once ported)

All fetches 2026-11-27 00:26-00:45 UTC, UA `civ-canada-research/0.1`, no key/login/form. Samples in
`scratchpad/research-society/` (session temp). "Verified" = HTTP status, content-type, bytes as returned.

Licences used below:
- **OGL-Canada 2.0**: https://open.canada.ca/en/open-government-licence-canada. Attribution (exact, from the licence
  page, used when the provider gives none or several providers are combined):
  `Contains information licensed under the Open Government Licence – Canada.`
- **Statistics Canada Open Licence**: https://www.statcan.gc.ca/en/terms-conditions/open-licence. Exact text:
  `Source: Statistics Canada, name of product, reference date. Reproduced and distributed on an "as is" basis with the permission of Statistics Canada.`
  If derived: `Adapted from Statistics Canada, name of product, reference date. This does not constitute an endorsement by Statistics Canada of this product.`

StatCan full-table CSV pattern: `https://www150.statcan.gc.ca/n1/tbl/csv/<8-digit pid>-eng.zip` (zip: `<pid>.csv` UTF-8 BOM,
one row per data point; `<pid>_MetaData.csv`). Parse: `zipfile` + `csv` (stream; some are huge). Cell API (no key):
POST JSON to `https://www150.statcan.gc.ca/t1/wds/rest/getDataFromCubePidCoordAndLatestNPeriods`, body
`[{"productId":37100232,"coordinate":"3.1.1.1.1.1.1.0.0.0","latestN":1}]` (`urllib.request` + `json`).
Tooling note: MSYS curl 8.8 failed (error 43) on StatCan GETs; Windows `curl.exe` and HEAD were fine. StatCan HTML
pages return 403 to scripts; data files do not.

---

## mirta -> Directory of Federal Real Property (DFRP), custodian DND
- Publisher: Treasury Board of Canada Secretariat. Dataset https://open.canada.ca/data/dataset/08013e71-101a-457c-af76-c7b13a08ff64
- URL: https://map-carte.tbs-sct.gc.ca/dfrp-rbif/oddo/dfrp-rbif.zip
- Licence: OGL-Canada 2.0.
- Verified: 200, application/x-zip-compressed, 5,610,703 B, Last-Modified 2026-11-26 06:00 GMT (rebuilt daily).
- Format: zip -> one `dfrp-rbif.xml` (137.9 MB, UTF-8). Parse: `zipfile` + `xml.etree.ElementTree.iterparse` on `<Property>`.
- Fields: `Property_Number`, `Custodian@code` (`DND`), `Property_Name_E`, `Primary_Use_E`, per `<Parcel>`: `Land_Area@ha`,
  `Location@sgc` (7-digit CSD code; CD = first 4), `Province_E`, `Latitude`, `Longitude`, `Positional_Accuracy@m`.
- Coverage: 4,432 DND properties, all 13 P/T. **Filter `Primary_Use_E == "Military"`: 614 properties** (ON 134, QC 81,
  NU 79, BC 76, NS 63, NL 51, AB 37, NB 22, NT 21, SK 21, MB 19, PE 8, YT 2). The other 3,433 DND rows are
  "Transportation Marine" (navigation points, e.g. "Grondines, point of") and must be excluded.
- Equivalence: installation point + area = **close**. Points only, **no boundary polygons**; area is a land-area
  attribute (ha), summed over parcels. Largest: Cold Lake Air Weapons Range 6,360 km2 (SK part; AB part filed as
  "Military Facility Site" 5,388 km2), CFB Suffield 2,654, Tactical Air Weapons Range (NL) 2,162, CFB Gagetown 1,101.
- Service branch (Army/RCN/RCAF/Reserve): **NO public source**. Not in DFRP; names are generic ("Training Site",
  "Military Operations Facility"). Active/closed status: no field (DFRP lists current holdings only).
- Ranges as restricted ground: **close** (largest DFRP areas), but no outline: cells can only come from the point +
  area, which upstream does not do. DND Atlantic firing/exercise areas exist only offshore (DFO ArcGIS, ocean polygons).
- Caveats: 47 DND rows lack coordinates; `Positional_Accuracy` up to 250 m+; one property can be multi-parcel.

## dmdc_personnel -> three partial sources (no single equivalent)
### a) Census 2021, currently serving military members (98-10-0141)
- URL: https://www150.statcan.gc.ca/n1/tbl/csv/98100141-eng.zip . StatCan Open Licence.
- Verified: 200, application/zip, 93,747 B, Last-Modified 2022-07-13.
- Fields: GEO, DGUID, Gender, Age, `Currently serving member`, `Not currently serving member`, Symbol columns.
- Geography: Canada, 13 P/T, all CMAs/CAs (166 geos). Values: Canada 97,625; YT 65; NT 390; NU 75; Petawawa CA 3,895.
- Universe: population 17+ in private households, **by place of residence**, Regular + Reserve combined.
- Equivalence: **close** for upstream's ACS `B23025_006` (armed forces by residence, Encampment rule); **not** DMDC
  (no duty station, no branch/component split, no civilians). Symbol columns all blank in this table.
### b) DND civilians by province: TBS "Federal public service statistics"
- URL: https://open.canada.ca/data/dataset/f0d12b41-54dc-4784-ad2b-83dffed2ab84/resource/33a658fe-3d05-4344-af2b-f462d5c1e6b7/download/pop-of-the-federal-public-service-by-department-and-province-or-territory-of-work-march-2026.csv
- Licence: OGL-Canada 2.0. Verified: 200, text/csv, 652,504 B. ASCII CSV: `Year,Department or agency,Province or territory of work,Number of employees`, 2010-2026 (March).
- DND 2026: NCR 14,149; ON (minus NCR) 4,272; NS 3,430; QC (minus NCR) 3,347; BC 2,755; AB 1,668; NB 977; MB 800;
  SK 178; NL 145; NT 36; PE 12; outside Canada 11; unknown 58. **Close** for DMDC `civilian.total`.
- Caveats: NCR is one bucket spanning ON and QC (cannot be split). YT and NU rows absent (absent is not proven zero).
  Excludes Communications Security Establishment (reported separately, province "Unknown").
### c) CAF totals, national only: DND "Total Number of Military and Civilian Personnel"
- URL: https://open.canada.ca/data/dataset/9139319a-9cef-4584-ab4e-6b5f4393ed15/resource/e78e4ca5-74d9-4267-9fd3-c2403b708c7c/download/od-2016-00002-total-number-of-military-and-civilian-personnel-1.csv
- OGL-Canada 2.0. Verified: 200, text/csv, 2,478 B. Canada only, 2001-2022, Regular/Reserve x officer/NCM x sex.
- Regular or Reserve force by province, by branch, by duty location: **NO public Canadian source found.** (DND civilian
  "regional distribution" CSV, 1,033 B, has only 6 DND regions, 2013-2024.)

## oldcc_spending -> two partial sources (no single equivalent)
### a) GDP, Defence services [NAICS 9111], by province (36-10-0711)
- URL: https://www150.statcan.gc.ca/n1/tbl/csv/36100711-eng.zip . StatCan Open Licence.
- Verified: 200, application/zip, 6,872,608 B (CSV inside 52.0 MB), Last-Modified 2026-11-05.
- Fields: REF_DATE, GEO, Prices (`Current dollars`), NAICS (`Defence services [9111]`), VALUE (millions), STATUS.
- All 13 P/T. Latest with values: **2023** (e.g. ON 7,353.1; QC 2,889.9; NS 2,401.6; YT 1.7; NU 5.8 $M).
  2024 and 2025 rows are `..` (not available).
- Equivalence: **close to OLDCC `payroll` only**. It is value added (mainly compensation of CAF and DND staff),
  not spending. No contracts, no grants, no county breakdown, no vendors.
### b) Federal contracts over $10,000 (proactive disclosure)
- URL: https://open.canada.ca/data/dataset/d8f85d91-7dec-4fd1-8055-483b77225d8b/resource/fac950c0-00d5-4ec1-a4d3-9cbebf98a305/download/contracts.csv
  (302 to a signed blob URL; follow redirects). OGL-Canada 2.0.
- Verified: HEAD 200, text/csv, **654,914,720 B**, Last-Modified 2026-11-26. Only a 200 kB ranged sample pulled (cap).
- Format: UTF-8 BOM CSV; `csv` module, stream rows. Fields used: `vendor_name`, `vendor_postal_code`,
  `contract_value`, `contract_date`, `reporting_period`, `owner_org` (`dnd-mdn`), `country_of_vendor`.
- Equivalence: **close to OLDCC `contracts` / `top_vendors`**, with differences: province from **vendor postal code**
  (first letter), not place of performance; values are contract (incl. amendment) values, not annual obligations;
  amendments appear as extra rows.
- `top_counties` by census division: **NO** (postal code -> CD needs PCCF, which is not open).
- Defence grants by province: not found as a separate figure.

## nps_boundaries -> Places administered by Parks Canada (polygons)
- Layer: https://services2.arcgis.com/wCOMu5IS7YdSyPNx/arcgis/rest/services/vw_Places_Public_lieux_public_APCA/FeatureServer/0
- Query used: `.../FeatureServer/0/query?where=1%3D1&outFields=BAID,PLACE_TYPE_E,DESC_EN&maxAllowableOffset=0.01&geometryPrecision=3&outSR=4326&f=geojson`
- Licence: OGL-Canada 2.0 (dataset https://open.canada.ca/data/dataset/e1f0c975-f40c-4313-9be2-beb951e35f4e). The layer
  notes it is not a legal boundary.
- Verified: 200, application/json, 35,552,454 B. 53 MultiPolygons, maxRecordCount 2000, dataLastEditDate ms 1795653004796.
- Fields: `BAID` (id), `PLACE_TYPE_E` (National Park 37, National Park Reserve 9, NMCA 3, NMCA Reserve 2, NHS 2),
  `DESC_EN`, `Shape__Area` (Web Mercator m2: inflated; recompute area). Parse: `json`.
- Coverage: all 13 P/T. Equivalence: **exact** for park outlines. Raise `maxAllowableOffset` to cut size.
- Wider protected land (optional): ECCC CPCAD, https://maps-cartes.ec.gc.ca/arcgis/rest/services/CWS_SCF/CPCAD/MapServer/0
  (22,438 features; geoJSON query verified 200, application/geo+json, 3,774,262 B for `O_AREA_HA>1000000`). OGL.
  `LOC` is a CPCAD jurisdiction code, not an SGC code. No DND land in it (`OWNER_E LIKE '%Defence%'` count 0).

## nps_visits -> Parks Canada attendance (fiscal year)
- URL: https://open.canada.ca/data/dataset/1e2bd6b2-d6c7-415b-8c95-f5f6b2459759/resource/73609a87-77f6-4a69-bd96-b8e3f3451aa7/download/parks-canada-attendance-2025_26.csv
  (prior years: datasets 59fb63af-... 2024_25, eaa1ff9c-... 2001_02 to 2018_19, etc.). OGL-Canada 2.0.
- Verified: 200, text/csv, 5,833 B. Encoding **cp1252** (not UTF-8). Columns: `Place`, `2025-26 FY Attendance`
  (thousands separators in quotes).
- Ranking field: **exact equivalent** (person-visits per place per fiscal year Apr-Mar, vs NPS calendar year).
- Coverage: ~140 places, all 13 P/T (parks and Parks Canada-administered NHS). Top: Banff 4,558,171; Jasper
  2,392,849; Fortifications of Quebec 2,224,062; Lachine Canal 1,492,668; Pacific Rim 1,212,426.
- Caveats: `UR` = unable to report (Gros Morne, Trent-Severn in 2025-26), `TC` = temporarily closed; legend rows at
  file end. **No ID, no type column, no coordinates**: join to the places layer / DFRP by name only; some rows combine
  units ("Mount Revelstoke & Glacier National Parks", "Klondike National Historic Sites").

## nhl_landmarks -> National Historic Sites (Directory of Federal Heritage Designations)
- URL: https://open.canada.ca/data/dataset/49d5ba7d-d860-40d9-9183-892979e4acbe/resource/682d1e12-26dd-4d30-bb40-f04658502bcd/download/dataset-of-federal-heritage-designations-as-of-march-31-2026.csv
- Licence: OGL-Canada 2.0. Verified: 200, text/csv, 13,747,002 B, as of 2026-03-31. Encoding cp1252/latin-1,
  multi-line quoted fields (`csv` module handles them).
- Fields: id, `Designation name`, `Designation type` (1,014 "National Historic Site of Canada"), `Designation date`,
  `Local area`, `Province or territory`, `DFRP Property Number`, `CIHB Geographic Code`. All 13 P/T.
- **No coordinates.** `DFRP Property Number` is filled for 1 of 1,014 NHS (keyed join fails). CRHP extract
  (https://open.canada.ca/data/dataset/e9385d68-ce65-46fa-a9fc-1b1f377f3f5d, 7,210,591 B xlsx) also has no lat/lon,
  only municipality and 3-char postal code. Coordinates exist only for Parks Canada-custodied NHS in DFRP (custodian
  `CAP`, 245 properties with "historic" in the name), joined **by name**.
- Upstream rule is hand-picked (forbidden here). A data-ranked substitute exists: rank Parks Canada-administered NHS
  by attendance (file above). Non-Parks NHS (most of the 1,014) have no coordinates and no ranking field.

## ipeds -> PSIS enrolments by institution (37-10-0232) + ODEF locations
### a) Enrolment
- Table 37-10-0232. Full zip: https://www150.statcan.gc.ca/n1/tbl/csv/37100232-eng.zip HEAD 200, application/zip,
  **103,565,167 B** (over cap, not pulled). Use the WDS cell API instead (verified: 200, application/json, 658 B for
  Memorial University, coordinate `3.1.1.1.1.1.1.0.0.0`: 2024/2025 = 18,273). StatCan Open Licence.
- Dimensions: institution (263 members incl. P/T parents; e.g. 137 University of Toronto, 254 Yukon University,
  256 Aurora College, 258 Nunavut Arctic College), ISCED level (incl. Doctoral), institution type, registration
  status, program, student status, gender. Latest academic year 2024/2025, released 2026-11-20.
- Equivalence: **close**. PSIS headcount by registration status for the academic year, not IPEDS 12-month
  unduplicated headcount. No coordinates, no IPEDS-style unit id.
### b) Locations: Open Database of Educational Facilities (ODEF v2.1)
- URL: https://www150.statcan.gc.ca/n1/pub/37-26-0001/2022001/ODEF_v2.1.zip . OGL (open.canada record
  4dd64c98-b12a-49c7-be29-21c77d22b675).
- Verified: 200, application/zip, 1,536,420 B, Last-Modified 2022-11-25. CSV cp1252. Fields: `Facility_Name`,
  `Facility_Type`, `ISCED4Plus`, `CSDUID`, `PRUID`, `Longitude`, `Latitude`, `Geo_Source`, `Provider`, `CMAUID`.
- Caveats: postsecondary rows come from ESDC and some point to an admissions/aid office or PO box (e.g. "University
  of Toronto (Admission And Awards)", Yukon University "Box 2799"); vintage 2022; join to PSIS by name only.
- Carnegie R1 flag and medical-school flag: **NO Canadian equivalent**. Doctoral-level enrolment (ISCED dimension)
  is a real, published filter that could stand in; it is not a designation.

## herd -> tri-agency award payments by institution (partial)
- NSERC: https://www.nserc-crsng.gc.ca/opendata/NSERC_FY2025_Expenditures.csv . OGL-Canada 2.0.
  HEAD 200, application/octet-stream, **56,565,312 B** (over cap; 60 kB ranged sample only), Last-Modified 2026-11-23.
  UTF-8 BOM CSV. Fields: `OrganizationID`, `Institution-Établissement`, `ProvinceEN`, `FiscalYear-Exercice financier`,
  `AwardAmount`, `ProgramID`. Stream with `csv`; drop the long summary columns.
- CIHR: https://open.canada.ca/data/dataset/49edb1d7-5cb4-4fa7-897c-515d1aad5da3/resource/c7b21862-428e-4107-aa32-0b4a41d368cf/download/cihr_investments_investissements_irsc_202526.xlsx
  OGL-Canada 2.0. Verified 200, xlsx, 12,049,168 B. Sheets `G&A_S&B`, `Institutions_Etablissements`, ... Fields
  `InstitutionPaidNameEN`, `InstitutionPaidCode`, `ResearchInstitutionNameEN`, `AmountPaidFY`, `FiscalYear` (202526).
  Parse: `zipfile` + `xml.etree` (sharedStrings + sheet1).
- SSHRC: every listed URL (https://www.sshrc-crsh.gc.ca/opendata/SSHRC_FY2024_Expenditures.csv, FY2023, FY2022)
  redirects to sshrc-crsh.canada.ca and returns **404**. Not available today.
- Equivalence: **close to HERD `federal_usd` only, and only 2 of 3 agencies**. Awards are federal research grants,
  not total R&D expenditure.
- Total R&D spending per university (`rd_usd`): **NO public source.** StatCan HERD tables are national/provincial or
  by institution type only (27-10-0405, 37-10-0116). CAUBO/StatCan FIUC per-university financials sit behind CAUBO
  member login (page fetched 200; only link is member-login).
- Caveat: no shared institution key across NSERC, CIHR, PSIS, ODEF; joins are by name.

## usrc_2020 -> Census 2021 religion by census division (98-10-0354)
- URL: https://www150.statcan.gc.ca/n1/tbl/csv/98100354-eng.zip . StatCan Open Licence.
- Verified: 200, application/zip, 2,088,469 B (CSV 19.6 MB), Last-Modified 2023-06-21.
- Fields: GEO, DGUID, Age, Gender, Statistics (`2021 Counts`, `% distribution`), 25 religion columns + Symbol:
  Total, Buddhist, Christian, Christian n.o.s., Anabaptist, Anglican, Baptist, Catholic, Christian Orthodox, Jehovah's
  Witness, **Latter Day Saints**, Lutheran, Methodist/Wesleyan, Pentecostal, Presbyterian, Reformed, United Church,
  Other Christian, Hindu, Jewish, Muslim, Sikh, Traditional (North American Indigenous) spirituality, Other, No
  religion and secular perspectives.
- Geography: Canada, 13 P/T, every census division, plus large CSDs (1,044 geos); keep CD DGUIDs only. Vintage 2021.
- Equivalence: **close, different concept**. Residents' self-reported religion (25% long-form sample), not
  congregations' adherents. "Adherents per 100" becomes "% who report a religion" (100 - No religion). Tradition
  categories differ from ARDA RELTRAD (no evangelical/mainline/black-protestant split); a Catholic / Protestant
  denominations / Orthodox / LDS / other / none mapping must use these 25 columns as published.
- Caveats: census random rounding to 5; check Symbol columns for suppressed small areas; excludes collective dwellings.

## cdc_places -> CCHS health characteristics by health region (13-10-0972)
- URL: https://www150.statcan.gc.ca/n1/tbl/csv/13100972-eng.zip . StatCan Open Licence.
- Verified: 200, application/zip, 28,345,293 B (CSV inside **511.7 MB**: stream it), Last-Modified 2026-05-06.
- Fields: REF_DATE (`2023/2024` latest; also 2015/2016-2021/2022), GEO (health region, code in metadata as `[HRUID]`),
  Age group, Sex, Indicators (27), Characteristics (`Percent`, CIs, counts), VALUE, STATUS.
- Indicators usable for Wellbeing: `Perceived health, fair or poor` (~ PLACES ghlth), `Perceived mental health, fair or
  poor` (close to mhlth, not the same question), `Mood disorder` (diagnosed; not PLACES depression),
  `Life satisfaction, satisfied or very satisfied`, `Perceived life stress`, `Sense of belonging to local community`.
  **No physical-activity indicator** in this table (lpa has no equivalent here). No age-standardised series
  (crude percent).
- Geography: 2023 health regions, 117 geos incl. all 13 P/T (PEI, YT, NT, NU are single regions).
  **Not census divisions.** Crosswalk: `https://www150.statcan.gc.ca/pub/82-402-x/2024001/corr/COMPREHENSIVE_HR2023_21.csv`
  (301 -> n1/pub; 200, text/csv, 48,083,541 B, 3 kB ranged sample): `DBUID2021,CSDUID2021,HRUID2023,ENGNAME,FRENAME,DBPOP2021`
  -> population-weighted HR<->CD shares (CD = first 4 of CSDUID). Codes match the table (e.g. 1020, 4601, 6001).
  Boundaries (if wanted): `https://www150.statcan.gc.ca/n1/pub/82-402-x/2024001/hrbf-flrs/carto/ArcGIS/HR_000b23a_e.zip`
  HEAD 200, application/zip, 143,636,108 B (over cap, not pulled). Links found via a Wayback copy of the 403 page.
- Caveats: STATUS `E` = use with caution, `F` = too unreliable (suppressed), `x` = suppressed, `..` = not available.
  CCHS excludes reserves, full-time CAF, institutions; territorial coverage is lower.

## fema_declarations + noaa_billions -> Canadian Disaster Database (CDD)
- URL: https://open.canada.ca/data/dataset/1c3d15f9-9cfa-4010-8462-0d67e493d9b9/resource/c701e05e-4554-4c96-b7c9-0ec4a845fe91/download/cdd-extract-1.xlsx
- Publisher: Public Safety Canada. OGL-Canada 2.0. Verified: 200, xlsx, 551,792 B.
- Format: xlsx, one sheet `CDD EXTRACT`, 1,490 events. Parse: `zipfile` + `xml.etree`. Dates are Excel serials
  (latest 44917 = **2022-12-22**). Missing values are the string `NULL`.
- Fields: EVENT_ID, EVENT_CATEGORY_NAME (Disaster/Incident), EVENT_GROUP/SUBGROUP, EVENT_TYPE (FL flood, WF wildfire,
  ST storm, SW winter storm, TO tornado, HU hurricane, ...), EVENT_START_DATE, DEAD, INJURED, EVACUATED, PLACE (text),
  TOTAL_COST, FED_DFAA_PAYMENTS, PROV_DFAA_PAYMENTS, INSURANCE_PAYMENTS, `GEOG_OBJ` (WKT `POINT (lon lat)`),
  `PROVINCES_AFFECTED` (space-separated codes; all 13 P/T present).
- Since 2000: 469 events; TOTAL_COST filled for 162 of them (352 of 1,490 overall).
- FEMA lens (declarations per county): **NO equivalent**. Canada has no county-level declaration record; CDD gives one
  point + province list per event. A per-CD count would need point-in-polygon on a single representative point.
- NOAA by state: **close**: count and cost by province and hazard type. Not CPI-adjusted as far as the file shows
  (unverified; no adjustment column). Not limited to billion-dollar events.
- Caveat: dataset page updated 2026-02-10 but the extract is labelled 2022 and ends December 2022.

---

## Coverage

| upstream id / field | Canadian source | status | 13 P/T |
|---|---|---|---|
| mirta installation points | DFRP, DND `Military` (614) | close (points + area, no polygons) | yes |
| mirta service branch / component | none | **NO** | - |
| mirta range boundaries | none (DFRP area only) | **NO** (polygons) | - |
| dmdc active by branch, by duty state | none | **NO** | - |
| dmdc guard/reserve by state | none | **NO** | - |
| dmdc civilian total | TBS dept x province (NCR combined) | close | 11 of 13 rows (no YT, NU) |
| acs armed forces by residence | Census 98-10-0141 (P/T, CMA/CA) | close | yes |
| oldcc payroll | GDP Defence services 9111 (2023) | close (value added) | yes |
| oldcc contracts, top vendors | proactive contracts.csv (vendor postal code) | close | yes |
| oldcc grants, top counties | none | **NO** | - |
| nps boundaries | Parks Canada places layer | exact | yes |
| nps visits | Parks Canada attendance FY | exact (name join only) | yes |
| nhl landmarks + coordinates | DFHD NHS list (no coords); DFRP points for Parks Canada NHS only | partial | yes |
| ipeds enrolment | PSIS 37-10-0232 | close | yes |
| ipeds location | ODEF v2.1 | close (office/PO-box points) | yes |
| ipeds R1 / med school | none | **NO** | - |
| herd total R&D per university | none public (FIUC member-only) | **NO** | - |
| herd federal R&D | NSERC + CIHR awards (SSHRC 404) | close, incomplete | yes |
| usrc faith rate | Census 98-10-0354 by CD | close (self-reported) | yes |
| usrc faith tradition | same, 25 groups | close (no RELTRAD split) | yes |
| places mhlth / ghlth | CCHS 13-10-0972 by HR + DB crosswalk | close (HR not CD) | yes |
| places depression | CCHS mood disorder | close (different measure) | yes |
| places lpa | none in 13-10-0972 | **NO** | - |
| fema DR declarations by county | none | **NO** | - |
| noaa cost/count by state & hazard | CDD by province/type, to 2022 | close | yes |

Gaps (no real public Canadian source found): CAF base service branch; DND range/base boundary polygons; CAF
Regular/Reserve personnel by province or base; defence grants and contract dollars by census division; total R&D
spending per university; R1/medical-school flags; coordinates for non-Parks-Canada National Historic Sites; CCHS
physical-activity measure in the current health-region table; county-level disaster declarations; SSHRC award
files (listed URLs 404 on 2026-11-27).

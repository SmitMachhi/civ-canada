# Sources: people and economy (Canada)

Working state for the next worker. Delete once ported. Verified 2026-11-27 UTC (server `Date` headers), User-Agent `civ-canada-research/0.1`, Windows `curl.exe`. Samples kept in the scratchpad `research-people/` folder (not in repo).

## Shared facts (all Statistics Canada tables below)

- **Licence:** Statistics Canada Open Licence, https://www.statcan.gc.ca/en/terms-conditions/open-licence (fetched 200, text/html, 26,451 B). Exception: 34-10-0133 (CMHC data, own licence, see that block).
- **Attribution (verbatim from licence):** raw: "Source: Statistics Canada, name of product, reference date. Reproduced and distributed on an "as is" basis with the permission of Statistics Canada." Derived: "Adapted from Statistics Canada, name of product, reference date. This does not constitute an endorsement by Statistics Canada of this product." Must not suggest endorsement.
- **Full-table download (documented):** `https://www150.statcan.gc.ca/n1/tbl/csv/{8-digit pid}-eng.zip` → zip with `{pid}.csv` (data, long format) + `{pid}_MetaData.csv` (notes, members, symbol legend). Some small 98-10 tables (e.g. 98-10-0005/0007) are wide ("pivoted") with a `Symbols` column per value.
- **Filtered download (undocumented UI endpoint, used by the "Download selected data (for database loading)" button):** `https://www150.statcan.gc.ca/t1/tbl1/en/dtl!downloadDbLoadingData-nonTraduit.action?pid={pid}01&latestN=0&startDate=20210101&endDate=20210101&csvLocale=en&selectedMembers=[[geo ids],[dim2 ids],...]&checkedLevels=` (URL-encode `[ ] ,`). Plain GET, no key, no form. Returns `text/csv;charset=UTF-8`, same long columns. The old `...-nonTraduct.action` path now 404s. Needed for census 98-10 tables whose full zips are 100 MB to 1 GB. Member ids come from `{pid}_MetaData.csv` or `POST https://www150.statcan.gc.ca/t1/wds/rest/getCubeMetadata` body `[{"productId":N}]` (keyless JSON). Geo member order is fixed per table; filter CSDs out by `geoLevel` 5.
- **Rate limit:** several back-to-back filtered requests got `429 Too Many Requests` (nginx). Space requests ~20-60 s apart; large filtered pulls take 30-60 s to generate. Retry on 429.
- **Columns (long format):** `REF_DATE, GEO, DGUID, <one column per dimension>, UOM, UOM_ID, SCALAR_FACTOR, SCALAR_ID, VECTOR, COORDINATE, VALUE, STATUS, SYMBOL, TERMINATED, DECIMALS`.
- **Encoding / parse:** UTF-8 with BOM (open with `encoding="utf-8-sig"`), comma CSV, all fields quoted. stdlib: `zipfile.ZipFile(...).open(name)` + `io.TextIOWrapper(..., encoding="utf-8-sig", newline="")` + `csv.DictReader`, streamed (some CSVs unzip to 280-380 MB). Key on `DGUID` (or member id from `COORDINATE`), never `GEO`: names repeat ("Division No.  1" in several provinces) and differ between tables ("Toronto (CMA), Ont." vs "Toronto, Ontario"). Apply `SCALAR_FACTOR` (e.g. GDP in "millions"). No Python on this machine: parsing is described, not tested.
- **Symbol legend (from 36-10-0468 and 98-10-0007 metadata, identical):** `..` not available for a specific reference period; `...` not applicable; `x` suppressed (Statistics Act confidentiality); `F` too unreliable to be published; `E` use with caution; `A`-`D` data quality excellent..acceptable; `<LOD`; `0s` value rounded to zero; `p` preliminary; `r` revised; `t` terminated. Symbols sit in `STATUS` (sometimes `SYMBOL`); `VALUE` is empty for `..`, `...`, `x`, `F`.
  - **Null rule:** `VALUE` empty, or `STATUS` in {`..`,`...`,`x`,`F`} → null. `A`-`E` keep value (`E` = flag caution). `0s` → 0.
- **Census 98-10 tables specifics (2021 Census):** counts are randomly rounded to multiples of 5; suppressed cells appear as rows with `STATUS` `x` and empty `VALUE` (seen in 98-10-0060 for small CSDs, 314 of 1,002 rows). Zero **count** cells are **not stored**: WDS `getDataFromCubePidCoordAndLatestNPeriods` returns `FAILED` for an absent coordinate; sector rows of a CD sum to its total within rounding (Stikine 340 vs 360, Canada 18,823,475 vs 18,823,480); in 98-10-0458 the only absent cells were counts (public transit in 11 CDs, other method in 1), while all 3,377 "Average commuting duration" cells were present. Rule: absent **count** = 0; absent median/average/rate/percent = null; explicit `x` etc. = null.
- **Census vintage caveat:** one census, 2021 (May 2021; income year 2020; labour/commute during COVID). No annual ACS-style survey exists below province/CMA. Next census 2026 (results release from 2027).
- **Geography:** 13 provinces/territories (10 + 3). Census divisions (CD) = 293 (2021), county equivalent, cover all 13. CMA/CA 2021 = 41 CMAs + 111 CAs (152 total; Ottawa-Gatineau also split in two parts). **Nunavut has no CMA or CA** (Iqaluit is below the 10,000 core threshold); Yukon (Whitehorse CA) and NWT (Yellowknife CA) have one each.

## Blocked source (do not use)

- **2021 Census Profile comprehensive download** (`https://www12.statcan.gc.ca/census-recensement/2021/dp-pd/prof/details/download-telecharger/comp/GetFile.cfm?Lang=E&FILETYPE=CSV&GEONO=001..`; also the `getFile.cfm` URLs listed on open.canada.ca "Census Profile, 2021 Census of Population"): **403, Cloudflare managed JS challenge** ("We are validating your web browser") for GEONO 001-006, both UAs tried. It is bot detection: not bypassed. Same for the www12 download page. Replaced by the Census Profile SDMX API (next block) and per-topic 98-10 tables.

## Census Profile 2021 via SDMX (keyless, replaces the blocked download)

- Base: `https://api.statcan.gc.ca/census-recensement/profile/sdmx/rest/`. Dataflow list `dataflow/STC_CP` -> 200, `application/vnd.sdmx.structure+xml`, 24,217 B: DF_PR, DF_CMACA, DF_CD, DF_CSD, DF_ER, DF_CT, DF_DA, DF_FED, DF_HR, DF_POPCNTR, DF_FSA, DF_ADA, DF_DPL, DF_DCSD.
- Codelists: `dataflow/STC_CP/DF_CD?references=all&detail=full` -> 200, 2,992,957 B XML (parse with `xml.etree.ElementTree`). CL_CHARACTERISTIC has 2,631 codes (the full Profile). Key order `FREQ.REF_AREA.GENDER.CHARACTERISTIC.STATISTIC`; FREQ = `A5`; GENDER 1 total / 2 men+ / 3 women+; STATISTIC 1 counts, 4 rates. REF_AREA = DGUID (`2021A0003xxxx` CD, `2021S0503xxx` CMA).
- Data, plain GET, CSV via `?format=csvfile` (or header `Accept: application/vnd.sdmx.data+csv;version=1.0.0`): `https://api.statcan.gc.ca/census-recensement/profile/sdmx/rest/data/STC_CP,DF_CD/A5..1.229+1474+1480.1?format=csvfile`. Verified 200, `application/vnd.sdmx.data+csv; charset=utf-8`, 107,311 B (Accept-header form), 879 rows = **293 CDs** × 3 characteristics, no empty values, no flags. Codes: 229 Median total income of household in 2020 ($); 1474 Median value of dwellings ($); 1480 Median monthly shelter costs for rented dwellings ($). Kitikmeot: 104,000 / 250,000 / 178.
- `DF_CMACA` same query -> 200, 58,477 B, 160 geos (152 CMA/CA + parts). Toronto CMA 1474 = 980,000, 1480 = 1,540: identical to 98-10-0256/0253, cross-check passed. `DF_PR` returned a different column layout (1 REF_AREA parsed); not inspected further, use 98-10 tables for P/T.
- Columns: `DATAFLOW,FREQ,TIME_PERIOD,REF_AREA,GENDER,CHARACTERISTIC,STATISTIC,OBS_VALUE,DECIMALS,FLAG,TOPIC,NOTE,RELEASE_DATE,GEO_LEVEL,ALT_GEO_CODE,GEO_DESC,PROV_TERR,DATA_QUALITY_FLAG,TNR_LF,TNR_SF,CI_LOW,CI_HIGH`. UTF-8, stdlib `csv`.
- Suppression: `FLAG` codes (CL_FLAG): 1 `..` not available, 2 `...` not applicable, 3 `E` use with caution, 4 `F` too unreliable, 5 `r` revised; suppressed values come with empty `OBS_VALUE` (e.g. Toronto CD gender 2/3 rows, FLAG 2). Empty `OBS_VALUE` or FLAG 1/2/4 -> null.
- Licence/attribution: Statistics Canada Open Licence (above). Product name: "Census Profile, 2021 Census of Population".
- Use it for any Profile characteristic at CD and CMA/CA level (income, dwelling value, rent, tenure, LIM-AT, education, commute, place of birth, industry sectors, occupation broad categories). 98-10 tables remain needed for 4-digit NAICS (districts) and cross-tabs.

---

## 1. acs_1yr: population, jobs by industry (C24030), income, rent, home value, unemployment; nation/state/metro

### 1a. Population, nation/province/territory, annual -> 17-10-0005-01
- Title: Population estimates on July 1, by age and gender. URL: `https://www150.statcan.gc.ca/n1/tbl/csv/17100005-eng.zip`
- Verified: 200, application/zip, 3,880,235 B, Last-Modified 2026-09-23. CSV 39.5 MB unzipped.
- Geo: Canada + 13 P/T. Vintage: July 1 1971-2026. Dims: Gender, Age group (use "Total - gender", "All ages").
- Symbols: legend above. Parse: stdlib csv.

### 1b. Population, CMA/CA, annual -> 17-10-0148-01
- Population estimates, July 1, by CMA and CA, 2021 boundaries. URL: `https://www150.statcan.gc.ca/n1/tbl/csv/17100148-eng.zip`
- Verified: 200, application/zip, 22,688,780 B (CSV 277.9 MB; stream it). Last-Modified 2026-01-14.
- Vintage: 2001-2025, one consistent series on 2021 borders (PEP twin: growth too, see 3).
- Geo per year (Total gender, All ages): 211 rows = Canada + 41 CMA (DGUID `2021S0503…`) + 111 CA (`2021S0504…`) + 2 Ottawa-Gatineau parts (`S0505`) + 6 CA parts (`S0506`: Campbellton NB/QC, Hawkesbury ON/QC, Lloydminster AB/SK) + 50 aggregate rows with empty DGUID ("All census metropolitan areas…", "All census agglomerations…", "Area outside census metropolitan areas and census agglomerations, <P/T>", by Canada and P/T). Skip rows with empty DGUID. Status column empty in all 2020-2025 total rows.
- Check: Toronto (CMA) 2025 = 7,108,874; Whitehorse (CA) 39,584; Yellowknife (CA) 23,826.

### 1c. Population, CD, annual (county lens population) -> 17-10-0152-01
- Population estimates, July 1, by census division, 2021 boundaries. URL: `https://www150.statcan.gc.ca/n1/tbl/csv/17100152-eng.zip`
- Verified: 200, application/zip, 32,290,210 B (CSV 382.3 MB; stream). Last-Modified 2026-01-14.
- Geo: Canada + 13 P/T + 293 CD (`2021A0003…`), all 307 every year 2001-2025.
- Census-day counts alternative: 98-10-0007 (Canada + CDs, wide format) `https://www150.statcan.gc.ca/n1/tbl/csv/98100007-eng.zip` 200, zip, 36,820 B; 98-10-0005 (Canada/PT/CMA/CA) 200, zip, 23,676 B. Include 2021 land area km² (density lens).

### 1d. Workers by industry (C24030 -> Food/Production/Science/Culture yields)
Two options; pick by geography:
- **CMA/CA, 2021 Census, by residence -> 98-10-0448-01** "Industry groups by class of worker including job permanency, labour force status, age and gender". Geo: Canada, 13 P/T, 41 CMA, 111 CA (+parts) = 174. Industry: NAICS 2017, 428 members (sectors, subsectors, 4-digit groups). Full zip 631,319,609 B (HEAD 200, too big); filtered pull verified: `selectedMembers=[[1..174],[2],[1],[1],[1],[1..428],[1]]` (LFS=Employed, all ages, total gender, Count, all industries, total class) -> 200 text/csv 12,729,553 B, 50,479 rows, no symbols. Toronto CMA: 5417 = 12,490; 6113 = 39,010; 5112 = 10,575; 9111 = 3,950.
- **CMA, annual 2025, LFS -> 14-10-0468-01** "Employment characteristics by census metropolitan area, annual". `https://www150.statcan.gc.ca/n1/tbl/csv/14100468-eng.zip` 200, zip, 668,450 B, 2025. 41 CMAs (43 rows incl. Ottawa-Gatineau parts); **no CAs, no territories**. Employment by LFS industry groupings (e.g. "Forestry, fishing, mining, quarrying, oil and gas [21, 113-114, 1153, 2100]", "Manufacturing [31-33]") and NOC 2021 occupation groups. Not identical to NAICS sectors (LFS merges some). Symbols 2025: 2,834 plain, 639 `x`, 10 `..`.
- Province annual by industry (residence, LFS) -> 14-10-0023-01, HEAD 200, zip, 13,392,850 B, Last-Modified 2026-01-09. **HEAD only, contents not inspected** (geography, territory coverage unverified).
- Mapping C24030 lines: census sectors are NAICS 2017 2-digit, same 20 sectors as ACS C24030 (11 ... 91). "Food" = 11; "Production" = 31-33 + 23 + 21; "Science" = 54 + 51; "Culture" = 71. Exact concept (employed by industry, place of residence).

### 1e. Median household income (B19013), aggregate income (B19025)
- **CMA/CA -> 98-10-0061-01** Household income statistics by dwelling and household characteristics (CMA/CA with parts). Filtered pull `[[geo 1..174],[1],[1],[2,3]]` -> 200 text/csv 87,036 B, 350 rows, no symbols. Members: 2 Median total income of households 2020, 3 median after-tax, 5 average, 6 aggregate total income ($'000) (25% sample), 10-16 same for 2015.
- **CD -> 98-10-0060-01** same, CD level (5,468 geos incl. CSDs; take geoLevel 0/2/3 = 307). Filtered pull -> 200 text/csv 149,054 B, 616 rows, no symbols at CD level. Nunavut 118,000; Qikiqtaaluk 123,000; Kitikmeot 104,000. CSD level has `x` (e.g. "Division No. 1, Subd. V").
- Exact concept (median total household income) but **income year 2020**, CAD. Annual alternative at province/selected-CMA only: Canadian Income Survey 11-10-0237/0238 (not fetched; provinces + selected CMAs, no territories, no CDs).

### 1f. Median gross rent (B25064)
- **CMA/CA -> 98-10-0253-01** Shelter cost by tenure. Filtered pull `[[1..166],[1],[1],[1],[1],[11,12],[1,2,5]]` -> 200 text/csv 324,824 B, 998 rows. "Median shelter cost" × Renter = monthly rent + utilities (same concept as ACS gross rent). Toronto CMA renter 1,540; Nunavut renter 408 (subsidised housing dominates). Geo: Canada, 13 P/T, 41 CMA, 111 CA (no parts) = 166.
- **CD -> Census Profile SDMX DF_CD characteristic 1480** "Median monthly shelter costs for rented dwellings ($)" (verified, 293 CDs). No www150 98-10 table has it at CD.
- **Annual, CMA/CA -> 34-10-0133-01** CMHC average rents (areas 10,000+). `https://www150.statcan.gc.ca/n1/tbl/csv/34100133-eng.zip` 200, zip, 1,545,574 B, Last-Modified 2025-12-17, years to 2025. **Average** (not median) rent of purpose-built rental units by bedroom type and structure; geography on **2011** CMA/CA boundaries (DGUID `2011S0503/4…`) plus some CSDs. Whitehorse 2025 two-bedroom = `F`; **no Nunavut rows**. Symbols: `F` (1,140 of 3,328 rows in 2025).
  - Licence: "CMHC licence agreement for the use of data", https://www.cmhc-schl.gc.ca/about-us/terms-conditions/hmip-terms-conditions (permits redistribution and commercial use). Attribution: "Source: Canada Mortgage and Housing Corporation (CMHC), name of product or information, reference date." + "This information is reproduced and distributed on an "as is" basis with the permission of CMHC." Derived: "Adapted from Canada Mortgage and Housing Corporation, name of product or information, reference date." + "This does not constitute an endorsement by Canada Mortgage and Housing Corporation of this product."

### 1g. Median home value (B25077)
- **CMA/CA -> 98-10-0256-01** Value (owner-estimated) of dwelling by structural type. Filtered pull `[[1..166],[1],[1],[1],[1],[1],[15,16],[1]]` -> 200 text/csv 117,991 B, 334 rows. Member 16 "Median value of dwelling $", 15 average. Toronto CMA median 980,000; Nunavut 400,000. Owner-estimated, 2021 (ACS is also owner-estimated).
- **CD -> Census Profile SDMX DF_CD characteristic 1474** "Median value of dwellings ($)" (verified, 293 CDs; lens "home"). No www150 98-10 table has it at CD (98-10-0257 is CSDs with 5,000+ people only).
- Annual: none. (New Housing Price Index is an index, not a value.)

### 1h. Unemployment (B23025)
- **Annual 2025, P/T + economic regions -> 14-10-0464-01** LFS by province, territory and economic region, annual. `https://www150.statcan.gc.ca/n1/tbl/csv/14100464-eng.zip` 200, zip, 174,487 B. 79 geos: Canada, 10 provinces, **3 territories** (Yukon 4.2, NWT 5.0, Nunavut 10.3 % in 2025), economic regions. Exact concept (unemployment rate, 15+ in LFS; ACS 16+).
- **Annual 2025, CMA -> 14-10-0461-01** LFS by CMA, annual. `https://www150.statcan.gc.ca/n1/tbl/csv/14100461-eng.zip` 200, zip, 2,156,423 B. 41 CMAs (+2 Ottawa-Gatineau parts), **no CAs**. 2025 rows: 10,605 plain, 1,005 `x`.
- **CMA/CA and CD, 2021 Census:** labour force status totals in 98-10-0448 (CMA/CA) and 98-10-0592 (CD), members Total LF / Employed / Unemployed; see census samples table below.
- Not verified here (from general LFS documentation): LFS excludes people living on reserves and full-time CAF members; territories use a separate LFS design. Check the table notes before relying on it.

### 1i. Citizen mix (C24010 occupation, B01001/B01002 age, C08301 commute, C15003 education, B05002 birthplace)
See census-sample table below: 98-10-0449 (occupation CMA/CA), 98-10-0456 (occupation CD), 98-10-0020/0022 (age), 98-10-0457/0458 (commute), 98-10-0384/0387 (education), 98-10-0302/0307/0300 (birthplace).
- Occupation: NOC 2021 has 10 broad categories (0-9), not SOC groups. Upstream's 9 citizen types need a new NOC mapping: 0 legislative/senior management only (middle managers sit inside each broad category as TEER 0 unit groups, so "executive" needs 98-10-0449 unit groups 00010-90010, not category 0 alone), 2 natural/applied sciences, 3 health, 4 education/law/social/government, 5 art/culture/sport, 6 sales/service, 1 business/finance/admin, 8 natural resources/agriculture, 7 trades/transport, 9 manufacturing/utilities. Close equivalent.
- Age: single years + groups + "Average age" (127) and "Median age" (128). Exact. Toronto CMA median 39.6, Whitehorse CA 38.4, Nunavut 25.6.
- Commute: main mode (car driver alone, driver with passengers, passenger, bus, subway, light rail/commuter, ferry, walked, bicycle, motorcycle, other) + duration bins + "Average commuting duration (in minutes)". Universe = employed with a usual place of work or no fixed workplace; **"worked at home" is not a mode** but a "Place of work status" member in 98-10-0456/0491 (add it to get ACS `home`). Close equivalent.
- Education: 15+ by highest certificate; age groups 25-64 and 65+ (sum = 25+). Categories: none / high school / apprenticeship-trades / college / university below bachelor / bachelor / above bachelor / medicine etc. / master / doctorate. Close equivalent (no "some college" category; postsecondary below bachelor is the nearest).
- Birthplace: 98-10-0307 (CD) and 98-10-0302 (41 CMAs, **no CAs**) carry place of birth by province (Inside Canada -> each of 13 P/T) and Outside Canada, so born-in-this-province / other province / outside Canada is exact; ACS "native born abroad" has no twin (Canadian citizens by birth born abroad are counted in "Outside Canada" non-immigrants). For CAs use 98-10-0300 (immigrant status only: non-immigrants / immigrants / non-permanent residents).

## 2. acs_5yr: county lenses -> 2021 Census by CD (293 CDs, all 13 P/T)

| upstream lens / column | Canadian table (CD level) | status |
|---|---|---|
| population, density | 98-10-0007 (pop 2021 + land km²) or 17-10-0152 (annual) | exact |
| income (B19013) | 98-10-0060 median total household income 2020 | exact concept, 2020 income |
| home (B25077) | Census Profile SDMX DF_CD code 1474 median value of dwellings | exact, 2021 |
| poverty (B17001) | 98-10-0103 prevalence of low income LIM-AT | close: relative LIM-AT, not US poverty line; see territory caveat |
| age (B01002) | 98-10-0022 median age | exact |
| foreign_born (B05012) | 98-10-0307 Outside Canada / total, or immigrants + NPR | exact-ish (immigrants+NPR vs place of birth) |
| bachelors (B15003 22-25) | 98-10-0387 "Bachelor's degree or higher", ages 25-64 + 65+ | exact |
| broadband (B28002) | none | **gap**: census has no internet question; StatCan cube list has no CD/CMA household internet subscription table (searched titles for "internet"/"broadband"); ISED/CRTC availability data not searched and would be a different measure |
| commute mean minutes (B08013/B08303) | 98-10-0458 "Average commuting duration (in minutes)" | exact |
| homeownership (B25003) | 98-10-0240 tenure Owner / total | exact |
| uninsured (B27010) | none | **gap**: no question; universal public coverage, concept n/a |
| veterans (B21001) | none at CD | **gap at CD**; 98-10-0142 has Veteran at CMA/CA only; the Profile SDMX codelist (2,631 characteristics) has no veteran/serving characteristic, only the topic name; 98-10-0141..0147 and 0280 are P/T or CMA/CA |
| armed forces resident (B23025_006) | none at CD | **gap at CD**; 98-10-0141 currently serving at CMA/CA only; 98-10-0592 industry 9111 "Defence services" (employed, by residence) at CD is a different concept |

## 3. pep_population: growth and yearly series
- 17-10-0005 (nation, P/T), 17-10-0148 (CMA/CA on 2021 borders, 2001-2025), 17-10-0152 (CD on 2021 borders). Same design as PEP: one vintage, one geography for all years. Exact equivalent. CMA member list = 17-10-0148 parts are not county lists; CMA->CSD membership comes from the 2021 geography attribute file (other domain). Note 2025 is the latest July 1 at CMA/CD level (Jan 2026 release); P/T has 2026.

## 4. bea_gdp (CAGDP2): Gold yield and GDP by industry
- **Nation + P/T, by industry, current dollars -> 36-10-0487-01** "GDP at basic prices, by sector and industry, provincial and territorial". `https://www150.statcan.gc.ca/n1/tbl/csv/36100487-eng.zip` 200, zip, 2,960,407 B. 1997-**2023**. Geo: Canada + 13 P/T (+ enclaves abroad). ~330 industries (BS codes, e.g. `[BS541700]`), plus government sectors `GS…` and non-profit `NP…`. Millions of dollars (SCALAR_FACTOR millions). Current dollars confirmed: 2021 Ontario total 903,203.1 equals 36-10-0402 "Current dollars" 2021 Ontario. 2023: Canada 2,767,712.7; Ontario 1,058,804.8; Nunavut 4,643.7. Symbols: `..` (11,662 rows), no `x`. Close to CAGDP2 lines (basic prices; BEA county GDP is not at basic prices).
- **Price basis:** 36-10-0221 is at **market prices**; 36-10-0487 and 36-10-0468 are at **basic prices** (excludes taxes less subsidies on products). Do not mix them on one map or in one ranking.
- **Nation + P/T total, latest year -> 36-10-0221-01** income-based GDP, current dollars, to **2025** (Canada 3,247,208; Ontario 1,258,597; Nunavut 7,202 $M at market prices). `https://www150.statcan.gc.ca/n1/tbl/csv/36100221-eng.zip` 200, zip, 71,752 B.
- 36-10-0402-01 (GDP by industry, P/T): 200, zip, 8,715,413 B; current dollars only to 2021 (2022-2024 = `..`), chained 2017 $ to 2024; no Canada row. Use 0487 instead.
- **CMA total -> 36-10-0468-01** "GDP at basic prices, by census metropolitan area (CMA)". `https://www150.statcan.gc.ca/n1/tbl/csv/36100468-eng.zip` 200, zip, 10,612 B, Last-Modified 2025-12-04. 2009-**2022**, current dollars (note 1: CMA + non-CMA add to provincial current-price GDP), millions. **Totals only, no industry. CMAs only (41 in 2021-2022; 35 before), no CAs, no CDs.** Ottawa-Gatineau published as two parts. CMA DGUIDs are 2011-vintage codes (`2011S0503535` Toronto), P/T 2016. Plus "Non-census metropolitan areas, <province>" remainder rows for the 10 provinces. Territories: total only. No symbols. Toronto 2022 = 522,379 $M. Lags ~3.5 years. Close equivalent for Gold at CMA level only.
- 36-10-0423-01 experimental metro GDP 2001-2009 (200, zip, 10,412 B): superseded, ignore.
- **CA level and CD level: NO public GDP found.** Search scope: full StatCan cube list (`getAllCubesListLite`, all 36-10 GDP tables), open.canada.ca and Données Québec CKAN searches, ISQ site. Other provincial statistics offices (BC Stats, Alberta, Ontario, etc.) were **not** searched.
  - Quebec only: ISQ "Produit intérieur brut régional par industrie au Québec". From a web-search summary (not read in the file): GDP at basic prices by administrative region and RMR, by industry, 2019-2023 in the 2025 edition. ISQ HTML table pages (`.../tableau/produit-interieur-brut-aux-prix-de-base-par-industrie-regions-administratives-du-quebec`, `.../tableau/produit-interieur-brut-prix-base-region-administrative-region-metropolitaine-recensement-quebec`) fetched 200 but render data in the browser. PDF verified: `https://statistique.quebec.ca/fr/fichier/produit-interieur-brut-regional-par-indutrie-quebec-edition-2025.pdf` 200, application/pdf, 2,176,485 B. HTML tables are rendered in the browser; **no verified CSV/XLSX URL**, PDF not stdlib-parseable. No MRC (CD) GDP found. Not usable as is.
- GDP by industry for cities: **NO public source** (36-10-0468 is total only).

## 5. bls_qcew: jobs by industry by county (districts, LQ, badges)
- **No QCEW twin below province.** StatCan's establishment-based payroll counts (SEPH) are province-only; the Business Register counts businesses not jobs.
- **Closest at CD: 2021 Census, by residence -> 98-10-0592-01** "Class of worker by industry groups, labour force status, age and gender: Canada, provinces and territories and census divisions". Geo 307 = Canada + 13 P/T + 293 CD. NAICS 2017, 428 members incl. 303 4-digit groups. Full zip HEAD 200, 1,004,524,565 B (too big). Filtered pull verified: `[[1..307],[1],[1],[1],[1],[1..428],[1]]` -> 200 text/csv;charset=UTF-8, 20,720,224 B, 87,414 rows, no symbols; use LFS member **2 Employed** (member 1 = labour force incl. unemployed with past job). Differences from QCEW: counts **people by where they live**, not jobs by where the establishment is; includes self-employed, farm, military; 2021 only; random rounding to 5; no wages.
- **CD of work, sectors only -> 98-10-0491-01** "Place of work status by industry sector ... census divisions and census subdivisions of work". Full zip HEAD 200, 163,952,661 B. 20 NAICS sectors only (no 3-/4-digit), place-of-work status Total / Worked at home / Usual place of work. Jobs located by **workplace CD** (closer to QCEW) but too coarse for districts. CMA/CA-of-work version: 98-10-0492.
- **CMA/CA: 98-10-0448** (see 1d), 4-digit, residence-based.
- **Province, payroll jobs by establishment, annual 2025 -> 14-10-0202-01** SEPH "Employment by industry, annual". `https://www150.statcan.gc.ca/n1/tbl/csv/14100202-eng.zip` 200, zip, 10,394,271 B, Last-Modified 2026-03-26. Canada + 13 P/T, **NAICS 2022**, 398 members (e.g. 5132 software publishers, 911/912/913/914 public administration by level of government). Symbols 2025: A 718, B 2,966, C 612, D 406, E 519, F 4,812, x 6,627, .. 56 rows. Ontario 2025: 5417 = 37,508; 6113 = 133,137; 3361 = 29,024. Nunavut most detail `x`. Use for national/provincial LQ denominators if wanted.
- QCEW fields with no Canadian CD source: **total annual wages**, **over-the-year employment change**, **ownership split (federal/state/local/private)** by industry. Partial: NAICS 911 federal / 912 provincial / 913 local / 914 Indigenous public administration exist in both census (4-digit) and SEPH, so government_plaza by level of government is available; but own-code split for other industries is not.
- NAICS crosswalk for districts.json (census is NAICS 2017): 5132 software -> **5112**; 516 broadcasting -> **515**; 5182 -> 5182 (2017 title "Data processing, hosting"); 927 space -> **none in Canadian NAICS**; 928110 national security -> **9111 Defence services** (believed, not verified here, to include Regular Force members in the census, unlike QCEW 928110 civilians; Toronto CMA 9111 = 3,950 vs 5,470 currently serving in 98-10-0141); 921-926 -> **911-914** (by level of government, not function); 4883, 483, 481, 4881, 3364, 3361, 3344, 3254, 3241, 331, 211, 2121, 5231, 524, 5417, 6113, 5415, 711, 512, 713, 7132, 721, 22, 2211, 2213, 52, 31-33 all present.
- Canadian Business Counts (33-10-1174/1176, June 2026, CMA/CSD) are **establishment counts by employment-size range**, not employment. Do not derive jobs from them.

## Census 2021 samples (filtered downloads, www150, all 200 text/csv;charset=UTF-8)

| pid | topic | geo | selection | bytes | rows | symbols seen |
|---|---|---|---|---|---|---|
| 98-10-0020 | age single years, average + median age | P/T, CMA/CA (174) | [1],[1..128],[1] | 2,927,446 | 22,108 | none |
| 98-10-0022 | same | P/T, CD (307) | same | 4,872,368 | 38,880 | none |
| 98-10-0061 | household income (median/avg/aggregate, 2020) | CMA/CA (174) | [1],[1],[2,3] | 87,036 | 350 | none |
| 98-10-0060 | same | CD (307) | same | 149,054 | 616 | none (CSD level: `x`) |
| 98-10-0253 | median shelter cost owner/renter | CMA/CA (166) | ...,[11,12],[1,2,5] | 324,824 | 998 | none |
| 98-10-0256 | median + average dwelling value | CMA/CA (166) | ...,[15,16],[1] | 117,991 | 334 | none |
| 98-10-0448 | employed by NAICS 4-digit | CMA/CA (174) | Employed × 428 industries | 12,729,553 | 50,479 | none |
| 98-10-0592 | labour force by NAICS 4-digit | CD (307) | LF total × 428 industries | 20,720,224 | 87,414 | none |
| 98-10-0449 | employed by NOC broad category | CMA/CA (174) | 10 broad + totals, Employed | 521,510 | 2,087 | none |
| 98-10-0456 | occupation broad × place-of-work status (worked at home, no fixed, outside Canada, usual place) | CD (307) | 11 occ × 5 POW | 4,199,834 | 14,289 | none |
| 98-10-0457 | commute mode (21) + average duration | CMA/CA (174) | 21 modes × [total, average min] | 1,647,228 | 6,878 | none |
| 98-10-0458 | commute mode (11) + average duration | CD (307) | 11 modes × [total, average min] | 1,583,911 | 6,744 | none |
| 98-10-0384 | highest certificate, 2021 | CMA/CA (166) | Count, ages total/25-64/65+, 15 levels, 2021 | 1,457,192 | 7,412 | none |
| 98-10-0387 | highest certificate | CD (307) | Count, ages total/25-64/65+, 16 levels | 2,649,664 | 14,510 | none |
| 98-10-0300 | immigrant status (non-immigrant/immigrant/NPR) | CMA/CA (174) | 11 statuses | 459,529 | 1,895 | none |
| 98-10-0307 | place of birth (province) × immigrant status | CD (307) | POB 1-20 × 4 statuses | 2,089,836 | 12,010 | none |
| 98-10-0102 | low income LIM-AT (count, prevalence %) | CMA/CA (174) | year 2020, LIM-AT 1-4 | 129,817 | 698 | none |
| 98-10-0103 | same | CD (307) | same | 220,166 | 1,230 | none |
| 98-10-0239 | tenure owner/renter | CMA/CA (166) | tenure 1-3 | 134,406 | 500 | none |
| 98-10-0240 | tenure owner/renter/band housing | CD (307) | tenure 1-4 | 258,746 | 1,076 | none |
| 98-10-0141 | currently serving CAF member | CMA/CA (166) | status 1-3 | 83,387 | 499 | none |
| 98-10-0142 | military service status (serving/veteran/none), 17+ | CMA/CA (174) | status 1-4 | 167,741 | 684 | none |
| 98-10-0491 | industry sector by CD **of work**, POW status | CD (307) | 21 sectors × 3 POW | 4,383,052 | 18,202 | none |

Row counts include 2 trailing blank lines. Spot values: Toronto CMA median age 39.6, Whitehorse CA 38.4, Nunavut 25.6; Toronto CD average commute 30.7 min, Kitikmeot 6.9; Toronto CD 2021 worked at home 510,240 of 1,308,110 employed (COVID); Toronto CMA veterans 24,770, currently serving 5,470; LIM-AT prevalence Toronto CMA 10.2 %, Yukon 7.6, NWT 7.2, Nunavut 14.7 (territories **do** have values in the 2021 tables).
Failed pulls (server-side, not access): 98-10-0448 and 98-10-0592 with labour-force-status members 1-3, and 98-10-0302 (41 CMAs, province of birth): `524` (Cloudflare origin timeout) on 2026-11-27 ~01:10-01:17 UTC after many requests; retry later. Values proven instead via keyless WDS `POST https://www150.statcan.gc.ca/t1/wds/rest/getDataFromCubePidCoordAndLatestNPeriods` (JSON body `[{"productId":98100592,"coordinate":"167.1.3.1.1.1.1.0.0.0","latestN":1}]`): 98-10-0592 Toronto CD unemployed 210,310, Nunavut 2,435; 98-10-0448 Toronto CMA unemployed 444,380; 98-10-0302 Canada, born in Yukon 27,600. All `statusCode` 0.
Parse gotcha: 98-10-0142 rows contain `"Total - Gender" ,"Count"` (space before comma after a closing quote). stdlib `csv` (non-strict) then yields `'Total - Gender '`: `.strip()` every field.

Full-table zip HEADs (all 200 application/zip): 98-10-0592 1,004,524,565 B; 98-10-0448 631,319,609 B; 98-10-0455 331,634,076 B; 98-10-0491 163,952,661 B; 98-10-0456 102,604,595 B.

## Field-by-field coverage

| upstream field (source) | Canadian source | geo | verdict |
|---|---|---|---|
| population (ACS B01003) | 17-10-0005 / 0148 / 0152; census 98-10-0005/0007 | Canada, P/T, CMA/CA, CD | exact |
| employed (C24030_001) | 98-10-0448 / 0592 Employed; 14-10-0468 (CMA, 2025) | CMA/CA, CD (2021); CMA (2025) | exact concept |
| jobs by 20 industries (C24030) | 98-10-0448 (CMA/CA), 98-10-0592 (CD), 14-10-0023 (P/T annual) | all | exact (NAICS 2017 sectors), 2021 |
| yields food/production/science/culture | same | all | exact |
| median_income (B19013) | 98-10-0061 (CMA/CA), 98-10-0060 (CD) | all incl. territories | exact, income year 2020 |
| aggregate income (B19025) | 98-10-0061/0060 member 6 ($'000) | all | exact |
| median_rent (B25064) | 98-10-0253 median shelter cost, renters; SDMX code 1480 | P/T, CMA/CA, CD | exact concept, 2021 |
| median_rent annual | 34-10-0133 CMHC | CMA/CA (2011 borders), not Nunavut | close: average purpose-built rent |
| home_value (B25077) | 98-10-0256 median value; SDMX code 1474 | P/T, CMA/CA, CD | exact, 2021 |
| unemployment (B23025) | 14-10-0464 (P/T, ER, 2025), 14-10-0461 (CMA 2025), 98-10-0448/0592 (2021) | all; CAs only 2021 | exact |
| rent_burden (derived) | from rent + income above; or 98-10-0253/0255 shelter-cost-to-income share 30%+ | CMA/CA, CD | exact inputs |
| workforce by occupation (C24010) | 98-10-0449 (CMA/CA), 98-10-0456 (CD) | all | close: NOC 2021 broad categories, remap 9 types |
| age groups + median (B01001/B01002) | 98-10-0020 (CMA/CA), 98-10-0022 (CD) | all | exact |
| commute mode (C08301) | 98-10-0457 (CMA/CA), 98-10-0458 (CD); home from place-of-work status | all | close (carpool split differently; home separate table) |
| education 25+ (C15003) | 98-10-0384 (CMA/CA), 98-10-0387 (CD) | all | close: no "some college"; 25+ = 25-64 + 65+ |
| nativity (B05002) | 98-10-0302 (CMA, province of birth), 98-10-0307 (CD), 98-10-0300 (CMA/CA immigrant status) | CMA, CD; CA status only | close (no "native born abroad") |
| poverty (B17001) | 98-10-0102 (CMA/CA), 98-10-0103 (CD) LIM-AT | all, incl. 3 territories | close: relative low-income measure, income year 2020 |
| broadband (B28002) | none | - | **NO public Canadian source** |
| commute mean minutes (B08013/B08303) | 98-10-0457/0458 average commuting duration | all | exact |
| foreign_born (B05012) | 98-10-0307 / 0300 | CD, CMA/CA | exact |
| bachelors (B15003) | 98-10-0384 / 0387 | all | exact |
| homeownership (B25003) | 98-10-0239 (CMA/CA), 98-10-0240 (CD) | all | exact |
| uninsured (B27010) | none | - | **NO source** (concept not applicable) |
| veterans (B21001) | 98-10-0142 Veteran | P/T, CMA/CA only | exact concept; **CD gap** |
| armed forces resident (B23025_006) | 98-10-0141 currently serving | P/T, CMA/CA only | exact concept; **CD gap** |
| growth, pop_series (PEP) | 17-10-0005/0148/0152 | all | exact |
| gdp nation/state (CAGDP2) | 36-10-0221 (total 2025, market prices), 36-10-0487 (industry 2023, basic prices) | Canada, P/T | close; pick one price basis |
| gdp metro total | 36-10-0468 | 41 CMAs, 2022 | close (no CAs) |
| gdp metro/county by industry | none | - | **NO public source** |
| gdp county (CD) total | none found (Quebec: ISQ admin regions/RMR, PDF only; other provincial offices not searched) | - | **NO public source found** |
| QCEW emp by industry by county | 98-10-0592 (residence, 2021, 4-digit) / 98-10-0491 (workplace, sectors) | CD | close, different concept |
| QCEW emp by industry by metro | 98-10-0448 (2021); 14-10-0468 (2025 broad) | CMA/CA | close |
| QCEW wages, oty change | none below P/T | - | **NO source** at CD/CMA |
| QCEW ownership codes | NAICS 911-914 levels of government only | CD/CMA (census), P/T (SEPH) | partial |
| QCEW 927 space, 928110 natsec | none / 9111 Defence services | - | 927 **none**; 928110 close |

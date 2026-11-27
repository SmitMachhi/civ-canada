# Backlog

Use: take the first `todo` item, set it to `doing`, and work only in the files it owns; when its Done lines hold and both gates pass, set it to `done` in the same commit.
No real public Canadian source, or a choice that is the owner's: set the item to `parked` and add one line under Needs user. Never approximate.
The size ratchet (`tests/test_limits.py`) runs with the gates; follow its message and lower the baseline with the change that earned it.
Lanes: one integrator at a time builds `web/data` and ports a layer's builders and browser code.
Source workers, in parallel, add only new `pipeline/sources/<id>.py` modules and their tests, run only `fetch` and `process` for their ids, and never rebuild `web/data`.
One browser-refactor worker at a time.

Port: no commit mixes US and Canadian files in `web/data`; gates are green at every commit; checks and test expectations are never weakened.
C2 removes every US layer it does not replace; each later item brings one layer back from `git show usaciv-baseline:<path>`, split to the size limits as it comes in.
Real data only: every figure in `web/data` traces to a download manifest entry. No hand-typed coordinates, rankings or landmark lists.

Every layer item (L*) is done only when: its sources are in `sources.json` with licence and attribution, its builder has a `check()`, and the layer shows on the map at `uv run python -m pipeline serve`.

## T1 Import usaciv baseline
Goal: usaciv at tag `usaciv-baseline`, rules in AGENTS.md and skill-issues.md.
Owns: whole repo. Done: tag exists, gates green. Status: done

## T2 Loop tooling
Goal: clean `uv.lock`, size ratchet, this backlog.
Owns: `uv.lock`, `tests/test_limits.py`, `tests/limits_baseline.json`, `docs/BACKLOG.md`. Done: `uv run` leaves the tree clean; ratchet green. Status: done

## T3 Build staleness ties
Goal: `test_staleness` flaked on Windows: same-tick writes share an mtime and `>=` read a tie as stale.
Owns: `pipeline/__main__.py` (`is_stale`, `cmd_build`), `docs/BACKLOG.md`. Done: a tie is fresh; inputs rebuilt in the same call are stale; test passes 60 runs in a row. Status: done

## C1 Canadian world model
Goal: decide projection, cell size, province/territory, county equivalent (census division?), metro equivalent (CMA/CA?), how the North is drawn.
Owns: `docs/DATA_CONTRACTS.md`, `docs/BACKLOG.md`. Done: each choice written with its public source and licence; orchestrator approved before C2. Status: done

## C2 Core slice
Goal: the core slice exactly as `docs/DATA_CONTRACTS.md` "Canadian world model (C1)" and the six core sections say; all US-only layers removed.
Owns: `pipeline/build/{world,provinces (from states),cities,yields,growth,lenses,catalog}.py`; sources `statcan_boundaries`, `sac_2021`, `sgc_2021`, `census_population`, `cgndb`, `etopo`, `natural_earth`, `landcover_2020` and the economic sources it picks from `docs/sources/people-economy.md`; `pipeline/check.py`; `pipeline/core/geo.py`; the six data files; the US data files, builders, sources and tests it deletes; in the browser, identifiers and data keys only (C1 naming table; text stays U1's) in `web/js/{world,main,terrain,format}.js`, `web/js/render/{map,overlays,banners}.js`, `web/js/ui/{tooltip,cityPanel,pedia,yieldReport,lenses}.js`, `web/js/ui/statePanel.js` (becomes `provincePanel.js`), `web/js/app/search.js`, and `web/js/ext/index.js` (stops installing advisors, cityView and layers until A1, L9, L2-L5). Not `web/js/render/art/`.
Done: `pipeline check` passes with a 135 x 132 grid, all 13 PRUIDs in order each owning land cells, 293 divisions, 152 cities whose principal CSD and CGNDB point resolve by the rules stored in `nation.json`, the four C2 lenses, and an `attribution` on every source; it FAILS on a fixture missing one province (test); `ls web/data` shows only the six core files; at serve the home view shows all of Canada with no console errors. Status: done

## C3 A city for Nunavut
Goal: decide a rule from a real file (for example territorial capitals from a published list) so every province and territory has at least one city; Iqaluit is not a CMA or CA.
Owns: `pipeline/build/cities.py`, its sources, `cities.json`. Done: every PRUID has a city by a rule stored in `nation.json`. Status: done

## C4 Wood Buffalo banner
Goal: Wood Buffalo's banner sits about 110 km from Fort McMurray under the CGNDB rule: find a rule from a real file that places it correctly without breaking the other 151.
Owns: `pipeline/build/cities.py`, its sources, `cities.json`. Done: the banner is at Fort McMurray by a rule stored in `nation.json`; the other 151 points unchanged. Status: done (rule "centre" moves 27 other points by 1.2..26.5 km, at most one hex; see DATA_CONTRACTS "Metro equivalent")

## L1 Resources
Goal: power plants, mines, oil and gas. Owns: `pipeline/build/resources.py`, its sources, `resources.json`, energy fields of `provinces.json`. Done: L* rule. Status: done (plants NACEI 2017 >= 100 MW, wind per hex to 2025, all 183 mines and 275 fields of Map 900A unranked)

## L2 Infrastructure
Goal: roads, rail, ports, airports. Owns: `pipeline/build/infrastructure.py`, its sources, `infrastructure.json`, `web/js/render/art/improvements.js`. Done: L* rule. Status: done (CanVec NHS and highways, main and other rail, 420 airports by name per province; no ports, see Needs user)

## L3 Military
Goal: bases, ranges, personnel and spending by province. Owns: `pipeline/build/military.py`, its sources, `military.json`, `tests/test_military.py`. Done: L* rule. Status: done (580 of 614 DFRP Defence properties placed, tiered by land area, 13 of 200 km² or more hatched; census serving members, DND civilians, Defence services value added by province; no branch, outlines, contracts or grants)

## L4 Wonders
Goal: parks, universities, landmarks, each picked by a rule stored in the file. Owns: `pipeline/build/wonders.py`, its sources, `wonders.json`, `tests/test_wonders.py`. Done: L* rule; the rule shows in the app. Status: done (15 national parks and 15 other Parks Canada places by 2025-26 visits, 20 universities by NSERC, SSHRC and CIHR awards; new source `bc_postsecondary` places UBC; 7 high-visit rows unplaced and listed)

## L5 Trade routes
Goal: largest freight flows as arcs. Owns: `pipeline/build/trade.py`, its sources, `trade.json`, `tests/test_trade.py`. Done: L* rule. Status: done (CFAF 2017, 30 routes between CMA and whole-province zones; rest-of-province flows listed)

## L6 County-equivalent lenses
Goal: `counties.json` equivalent and its lenses. Owns: `pipeline/build/counties.py`, its sources, that file, `tests/test_county_lenses.py`. Done: L* rule; every C1 county equivalent has a row (nulls allowed). Status: done (`divisions.json`, 293 rows; 13 division lenses on 2021 Census, CCHS 2023/2024 by the health-region rule; no broadband, uninsured, veterans or disasters lens: listed in the Almanac)

## L7 Disasters
Goal: disaster lens and records. Owns: `pipeline/build/disasters.py`, its sources, `disasters.json`. Done: L* rule. Status: done (all 1,489 CDD events to December 2022, 1,321 drawn at their published point, counts by province; no county declarations lens: no Canadian source)

## L8 Districts and city-type badges
Goal: districts from industry specialisation, city-type badge. Owns: `pipeline/build/districts.py`, its sources, `districts.json`, `web/js/ext/cityView/districts.js`, `tests/test_districts.py`. Done: L* rule. Status: done (2021 Census employed residents by NAICS 2017, 152 of 153 cities, Iqaluit null; plaques in the City View, badges on banners; no wages, change or ownership)

## L9 Citizens and City View
Goal: citizen rows and the whole City View. Owns: `pipeline/build/citizens.py`, `citizens.json`, `web/js/ext/cityView/`, `web/js/render/art/people.js`, `tests/test_citizens.py`, `tests/test_city_view.py`. Done: L* rule; City View opens for every city. Status: done (six rows from the 2021 Census, birthplace for the 41 CMAs only, Iqaluit null; no GDP by industry for any city; opens for all 153)

## A1 Advisor core and Economy
Owns: `web/js/ext/advisors/index.js`, `core/`, `views/economy.js`, `web/css/advisors.css`. Done: advisor opens at serve, linked to the map, sources footer lists Canadian sources. Status: done (core rebuilt over provinces, 153 cities, 293 divisions; Economy: GDP by industry 36-10-0487 for Canada and each province, CMA GDP circles, leaders, LQ by census sector, growth against output; no GDP for CAs or by industry for any city)

## A2-A9 One advisor each
A2 People, A3 Prosperity, A4 Knowledge, A5 Land, A6 Energy (after L1), A7 Military (after L3), A8 Commerce (after L2, L5), A9 Culture (after L4, L7).
Owns: `web/js/ext/advisors/views/<name>.js`. Done: as A1. Status: A2 done (growth by city or province from census counts, density histogram and age against immigrants over divisions; immigrants, not born abroad); A3 done (home value against income for divisions or cities, LIM-AT low income not a poverty line, rent burden, unemployment May 2021); A4 done (Science yield share of the labour force, degrees against income for divisions or cities, research universities by NSERC, SSHRC and CIHR awards; broadband removed: no Canadian source); A5 done (2020 Land Cover of Canada with tundra, wetland and shrubland, provinces as table or donuts, farm, forestry and fishing workers; pasture is not a separate class); A6 done (mapped plants of 100 MW or more, wind and solar hexes, every Map 900A mine and field unranked, province capacity from NACEI and wind files; no mine or field sizes); A7 done (580 DFRP properties by land tier and province, serving members, civilians and Defence services value added by province, garrison cities, large holdings; no branches, base headcounts, spending or veterans); A8 done (30 CFAF 2017 flows split by mode, 25 freight zones, 421 airports by 2025 boardings and cargo, road and rail link counts; no ports: no licensed source); A9 done (wonders by their stored rules, largest religion group and faith by division, CCHS wellbeing converted to divisions, Canadian Disaster Database by province to December 2022; no disasters lens, declarations, loneliness or amenities)

## A10 Explorer
Owns: `web/js/ext/advisors/views/explorer.js`. Done: table and scatter over provinces, metros and county equivalents; selection highlights the map. Status: done (provinces and territories 13 rows, 98 columns; cities 153, 78; census divisions 293, 25; nulls shown as a dash and left out of the plot; brush selection outlined on the map)

## U1 User-facing text
Goal: top bar, search, emblem, help, Almanac and all remaining US text. Owns: `web/index.html`, `web/js/ui/`, `web/js/app/{search,help}.js`, `web/js/ext/advisors/core/emblems.js`, `web/css/style.css`. Done: `git grep -inE "united states|u\.s\.|\bstates?\b|county|interstate" web/js web/index.html` shows only reviewed hits. Status: done outside `web/js/ext/` (its text goes with the A and L items)

## U2 Sharing and README
Goal: share images, `web/og-image.png`, README with usaciv credit and the Canadian source table. Owns: `web/js/app/share.js`, `web/js/render/snapshot.js`, `web/og-image.png`, `README.md`, `docs/images/`. Done: share image and og-image show Canada; README table matches `sources.json`. Status: todo

## D1 Dev art gallery
Owns: `web/dev/art.html`, `web/dev/gallery.js`. Done: `/dev/art.html` renders every specimen with Canadian data. Status: done

## D2 Trailer
Owns: `web/dev/trailer.html`, `web/dev/trailer/`. Done: `/dev/trailer.html` renders a Canadian 30 s MP4. Status: todo

## P1 Pipeline package
Owns: `pipeline/__main__.py` (package command). Done: `uv run python -m pipeline package` builds a zip named for this project with no US names. Status: todo

## R0 Split art and icon files, pixel-identical
Goal: split the usaciv map art and icons by idea to the size limits while the US data is in, so a before/after pixel hash proves no change.
Owns: `web/js/render/art/{terrain,city,sites,water,improvements,people,sprites,lod}.js`, `web/js/icons.js`, new files beside them. Done: those files within limits; parity hashes identical. Status: done

## R1 Ratchet to empty
Goal: every file under the size limits. Owns: whatever `tests/limits_baseline.json` lists. Done: the baseline file is `{}`. Status: todo

## F1 Final parity
Goal: feature by feature against the README at `usaciv-baseline`, zero US leftovers in code, data or text. Done: each README feature checked at serve; a US-term `git grep` over the repo shows only the usaciv credit. Status: todo

## Needs user

- Ports: no licensed public source for port tonnage or locations; map ships without ports
- Site address: where will this be hosted? Needed for social-card tags and the URL printed on share images

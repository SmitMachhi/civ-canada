# Backlog

Use: take the first `todo` item, set it to `doing`, and work only in the files it owns; when its Done lines hold and both gates pass, set it to `done` in the same commit.
No real public Canadian source, or a choice that is the owner's: set the item to `parked` and add one line under Needs user. Never approximate.
The size ratchet (`tests/test_limits.py`) runs with the gates; follow its message and lower the baseline with the change that earned it.
Lanes: one integrator at a time builds `web/data` and ports a layer's builders and browser code.
Source workers, in parallel, add only new `pipeline/sources/<id>.py` modules and their tests, run only `fetch` and `process` for their ids, and never rebuild `web/data`.
One browser-refactor worker at a time.

Port: no commit mixes US and Canadian files in `web/data`; gates are green at every commit; checks and test expectations are never weakened.
C2 removes every US layer it does not replace; each later item brings one layer back from `git show upstream-baseline:<path>`, split to the size limits as it comes in.
Real data only: every figure in `web/data` traces to a download manifest entry. No hand-typed coordinates, rankings or landmark lists.
Estimates (owner's rule): allowed only when marked by one small icon with a hover tooltip whose text comes from the data file; no text label. Contract: DATA_CONTRACTS.md "Estimates" (`estimates.json`, `estimate` flags, the `MODELLED` registry in `pipeline/build/estimates.py`, `ui/estimate.js` `estMark`). Done for residents per hex, the density spread and the wellbeing conversion. Decided: a published division figure shown on its division's hexes is real (no icon); the Canada low-income rate is the Census Profile's own.

Every layer item (L*) is done only when: its sources are in `sources.json` with licence and attribution, its builder has a `check()`, and the layer shows on the map at `uv run python -m pipeline serve`.

## Done

- T1 Import upstream baseline: done
- T2 Loop tooling: done
- T3 Build staleness ties: done
- C1 Canadian world model: done
- C2 Core slice: done
- C3 A city for Nunavut: done
- C4 Wood Buffalo banner: done
- L1 Resources: done
- L2 Infrastructure: done
- L3 Military: done
- L4 Wonders: done
- L5 Trade routes: done
- L6 County-equivalent lenses: done
- L7 Disasters: done
- L8 Districts and city-type badges: done
- L9 Citizens and City View: done
- A1 Advisor core and Economy: done
- A2-A9 One advisor each: done
- A10 Explorer: done
- U1 User-facing text: done
- U2 Sharing and README: done
- D1 Dev art gallery: done
- P1 Pipeline package: done
- R0 Split art and icon files, pixel-identical: done
- I1 Audit data fixes (17613df audit, integrator lane: items 1, 2, 5, 6, 8, 9, 10, 11, 12, 13, 17, 20, 22, 24, 30 and extras a-d): done
- I2 Parity merges of 2026-11-27 (main at c574caa): browser pass fixes (minerals sorted with their remainders, disaster bars and dates, phone and almanac fixes); advisor parity for Culture, Land, Energy, Military, Commerce, Explorer and Economy; airport status and location; minerals, oil and disaster fixes; university name join; search, phone and dev fixes; each hex shows the division where most of its residents live; Disasters lens by census division; shared city ranks and population estimates; Parliament Hill on the capital tile; art brace expansion: done
- I3 Docs and checks leftovers: README source table generated from `sources.json` (`pipeline.readme`, `tests/test_readme.py`); contract drift fixed; census income described as 100% data; Census Profile codes checked against the publisher's codelist; census parts checked against their totals; unmatched award recipients grouped and typed by CIHR; text files stored with LF (`.gitattributes`): done

## D2 Trailer
Owns: `web/dev/trailer.html`, `web/dev/trailer/`. Done: `/dev/trailer.html` renders a Canadian 30 s MP4. Status: done

## R1 Ratchet to empty
Goal: every file under the size limits. Owns: whatever `tests/limits_baseline.json` lists. Done: the baseline file is `{}`. Status: doing. Left: `web/index.html` long lines (browser worker).

## F1 Final parity
Goal: feature by feature against the README at `upstream-baseline`, zero US leftovers in code, data or text. Done: each README feature checked at serve; a US-term `git grep` over the repo shows only the upstream credit. Status: todo

## H1 Hosting
Decided: an assets-only Cloudflare Worker `civ-canada` on workers.dev (`wrangler.jsonc`). The site address is read from the first deploy, which waits for the owner's go-ahead. Status: todo

## G1 Ports
Source: `natural_earth_ports` (ne_10m_ports, public domain). Country test against StatCan provinces and Natural Earth 1:50m countries, with a 0.5 km border-river clause; every port one size (map rank is a plain field: "map rank N (Natural Earth), not cargo tonnage"); placed once in the builder on a shore hex free of cities, banners, wonders and other ports; 63 Canadian ports, Ports & airports switch, Commerce advisor table by province. Tonnage stays blank. Status: done

## G2 Broadband lens
Source: `broadband` (ISED National Broadband Data). Share of households with 50/10 Mbps available per census division (availability, not subscriptions; the households pair matches ISED's published share). Tooltip says satellite is excluded (Nunavut's 0% is published). Decided: no reference date exists; the note quotes the speeds file's own export date (2026-05-12). Lens in the Knowledge group and the Knowledge advisor's map picker. Status: done

## G3 Health provider lens
Source: `health_provider` (Table 13-10-0113, 2021/2022). Share with a regular health care provider, per health region where the 2015/2018 codes match the 2023 regions; null for the 19 that do not (all of N.L. and Sask., 4 in Ont.). Decided: a matched code is used only if its name agrees and its survey population (persons ÷ share) is within 25% of Canada's ratio to the 2021 census; Northern RHA (Man.) fails that test and is null too. Flag `provider_regions`; 35 divisions and 23.9% of land hexes are null (check WARNs). Status: done

## G4 Base size
Source: `industry_divisions` (NAICS 9111 Defence services, employed, per census division; no new download). Label: Armed Forces members and DND civilians living in the division. Shown in the fort tooltip and the Military advisor as a shared division figure. Decided (owner): the fort size stays the land-area tier. Status: done

## G5 Mines and oil fields by province
Sources: `mineral_production` (Table 16-10-0022) and `crude_oil_production` (CER, by province). Province totals only; AER per-project data has non-commercial terms and is skipped. Province panel and Energy advisor; one nesting level from the table's metadata. Status: done

## G6 University research by province
Source: `research_revenue` (Table 37-10-0026). Province totals; the per-institution rule stays research council awards. Province panel and Knowledge advisor. Status: done

## G7 Seat of government
Source: `natural_earth_places` (Natural Earth populated places, Admin-1 capital). Spatial join (province by point, nearest city within 30 km); cities.json `seat`, "Seat of government" city type, city panel line. Status: done

## G8 City economy
Source: `income_metros` (census recipients x average income, 2021 boundaries) shown as "Total income" for every city. GDP for cities outside the 41 CMAs is an estimate (`gdp_share`, row flag): the province's non-CMA GDP row of 36-10-0468 shared out by employed residents (the table has no industry breakdown for that row, so no industry weighting; P.E.I. and the territories use the province total); sums to the published total per province; back-test on the 41 CMAs: median absolute error 15.4%, 90th percentile 47.9%. Status: done

## Q1 One-line conditionals
Goal: no one-line `if`/loop bodies (skill-issues.md: "Do not one-line loops or conditionals") outside `web/js/render/art`, which is done. Left: about 1,000 lines of `if (…) statement;` in some 200 files of `web/js` and `web/dev` (a regex count, so approximate), and about 47 one-line `if`/`for` bodies in 36 `pipeline` files. One browser-refactor worker at a time, pixel-identical. Status: todo

## H2 Social card and site address
At the first deploy (H1): the social card image and its tags in `web/index.html`, and `SITE_URL` in `web/js/app/shareImage.js`, from the address the deploy gives; the README then names it. Status: todo (waits for H1)

## L10 Iconic landmarks
The owner asked for iconic landmarks (as upstream's monuments) beyond the Parks Canada rules. Needs a real public source that ranks or lists them; no hand-typed landmark list. Status: todo

## Census codelist
The Census Profile sources now cache the API's `CL_CHARACTERISTIC.xml` with their data; caches made before that build without it and `check` WARNs. Left: one online `pipeline fetch census_profile profile_divisions profile_citizens income_metros` on the main data folder. Status: todo

## Needs user

- Port tonnage: no licensed public source; G1 places ports by Natural Earth rank only
- GDP estimates: resource-province towns rank top for GDP per person (Canmore $220K, Wood Buffalo $214K, Iqaluit $190K) because the whole non-CMA GDP, oil included, follows employed residents. Keep, or hide estimated cities from per-person rankings?
- Division lenses: 26 small divisions (among them Montréal 2466 and Laval 2465) hold no hex centre, so their published figures show on no hex. Accept, or give each its own hex?

# civ-canada: Canada as a strategy-game map, built from real public data

A port to Canada of an MIT-licensed project by Andrej Karpathy.

![Canada drawn as a hex strategy map: painted terrain, the Arctic islands, province names and city banners](docs/images/hero.jpg)

civ-canada draws the real Canada like a turn-based strategy map. It is a visualizer, not a game. The
terrain comes from elevation and land-cover data, the 153 cities carry yield banners built from
census job counts and GDP, and the resources, roads, railways, ports, airports, forts and wonders
are real places from public files. Every number traces back to a published table, listed in the
in-app **Almanac**.

It is a static site: plain ES modules and Canvas 2D, with no framework, no npm and no build step. A
small Python pipeline that uses only the standard library builds the data from public downloads that
need no API keys. There is no public copy online yet.

<table>
<tr> <td><img src="docs/images/corridor.jpg" alt="Southern Ontario and Quebec at mid zoom: highways
and railways from Windsor to Quebec City, with the banners of Toronto, Ottawa and Montreal"></td>
<td><img src="docs/images/west.jpg" alt="British Columbia and the Prairies: the mountains,
Vancouver, Kelowna, Calgary, Edmonton and the farm belt of Saskatchewan"></td> </tr> <tr> <td><img
src="docs/images/lens-income.jpg" alt="The income lens: every hex coloured by the median household
income of its census divisions, with the legend histogram"></td> <td><img
src="docs/images/advisor-military.jpg" alt="The Military advisor with the Nova Scotia card: serving
members, veterans, Defence civilians, value added and the largest Defence properties"></td> </tr>
</table>

## What's in it

- **The map.** 17,820 hexes of 25 km on an Albers equal-area projection, holding all 13 provinces
  and territories and their 293 census divisions. Terrain is painted from ETOPO1 relief and the 2020
  Land Cover of Canada: forest, tundra, wetland, cropland, snow and ice. All art is drawn in code.
- **Cities.** 153 cities: the 41 census metropolitan areas, the 111 census agglomerations of 2021
  and Iqaluit, so that Nunavut has one. Each city grows from a village to a skyline over its own
  hexes. Ottawa's tile draws Parliament Hill, and the city panel names the seat of government of
  each province and territory, by a rule stored in the data file.
- **Yields.** Food, Production, Gold, Science, Culture. Gold is GDP; the others are the labour
  force by industry from the 2021 Census (employed, or unemployed with a last job in it). Click a yield for a report with leaderboards.
- **Resources.** 198 power plants of 100 MW or more, wind and solar farms by hex, 183 producing
  mines and 275 oil and gas fields from NRCan Map 900A. Mineral shipments, crude oil production and
  university research revenue are shown by province and territory.
- **Tile improvements.** 459 road links (National Highway System and freeways; other multi-lane
  highways close in), 712 rail links, 421 airports with their passengers and cargo, and 63 ports
  from Natural Earth's map selection, all drawn at one size.
- **Military.** 580 of the 614 National Defence properties as forts, tiered by land area. Serving
  members (97,625), veterans (444,520), Defence civilians and the value added of Defence services by
  province, territory and city.
- **Wonders.** 50 wonders, each picked by a rule stored in the data file and shown in the app: the
  15 most-visited national parks, the 15 most-visited other Parks Canada places and the 20
  universities with the most federal research council awards.
- **Trade routes.** The 30 largest freight flows of the Canadian Freight Analysis Framework (2017)
  as caravan arcs.
- **Lenses.** 20 lenses: Population, Forest, Farmland, Built-up, Income, Home value, Low income
  (LIM-AT), Median age, Immigrants, French mother tongue, Indigenous identity, Degrees, Broadband,
  Commute, Homeowners, Wellbeing, Health care provider, Religion, Largest religion, Disasters. The
  legend is a histogram you can brush, and it states each lens's caveat. A lens's values load the
  first time it is shown.
- **Disasters.** All 1,489 events of the Canadian Disaster Database to 2022-12, 1,321 of them at
  their published point; the Disasters lens counts the located ones by census division.
- **City View.** Click a city for its citizens (rows of figures by occupation, age, commute,
  education and origin), its districts from industry specialisation (Campus, Commercial hub,
  Industrial zone, Harbour, Theatre square, Entertainment complex, Aerodrome, Government plaza,
  Encampment, Aqueduct & dam) and its city-type badge.
- **Advisors.** Docked dashboards for Economy, People, Prosperity, Knowledge, Land, Energy,
  Military, Commerce and Culture, linked both ways with the map. The **Explorer** turns any column
  of the provinces and territories, the cities or the census divisions into a filterable table and a
  scatter plot, and outlines your selection on the map.
- **Sharing.** Every view has a link (the URL hash holds it). Share images are rendered off-screen.
  Search with `/`; press `?` for keyboard help. It works on phones.
- **Art gallery** at `/dev/art.html`: every terrain, city, icon, banner and map-layer specimen with
  Canadian data. The trailer maker at `/dev/trailer.html` renders a 30-second video of Canada, at
  1920x1080 or 3840x2160 and 30 or 60 frames per second.

## Quick start

You need [uv](https://docs.astral.sh/uv/), which fetches a suitable Python (3.11+). Nothing else
needs installing.

```bash
uv run python -m pipeline serve        # http://127.0.0.1:8765
```

The built data in `web/data/` is in the repository, so that is all it takes. `web/` is a static
site.

To rebuild the data from the publishers:

```bash
uv run python -m pipeline all          # download (cached) → process → build web/data → check
```

Downloads are cached in `data/raw/`, each with a manifest entry (URL, sha256, size, time). Later
runs reuse the cache.

### Commands

```bash
uv run python -m pipeline list                        # sources and builders (in build order)
uv run python -m pipeline fetch [source …]            # download raw files (cached; --force)
uv run python -m pipeline process [source …]          # raw → data/interim/<source>.json
uv run python -m pipeline build [builder …]           # interim → web/data; skips up-to-date ones
uv run python -m pipeline build cities --deps         # …also run the builders `cities` depends on
uv run python -m pipeline build --force               # rebuild everything
uv run python -m pipeline check                       # validate web/data (exit 1 on any FAIL)
uv run python -m pipeline all [--offline]             # fetch + process + build + check
uv run python -m pipeline serve [--port 8765]         # serve web/
uv run python -m pipeline package                     # civ-canada.zip: site and source
uv run python -m unittest discover -s tests           # tests
```

`--offline` never touches the network: it uses the newest complete cached file of each source.
`package` writes `dist/civ-canada/`: `web/` without the dev pages, plus `civ-canada-source.zip`
(and the same folder zipped as `civ-canada.zip`). The site is hosted as an assets-only Cloudflare
Worker named `civ-canada`; `wrangler.jsonc` points it at `dist/civ-canada/`. To deploy:

```bash
uv run python -m pipeline package
wrangler deploy
```

The public address is still to be set, and the app does not link to the source zip until it is.
Once it is, set the address in `web/index.html` (the social-card tags) and in `SITE_URL` in
`web/js/app/shareImage.js`; until then share images print no address.

`web/og-image.png`, the 1200×630 social card, has its own composition (`web/dev/og.js` and
`web/dev/og/`): the app's terrain map across the whole card, the capital and the three largest
cities on the app's banner plates, and one caption with the flag and a data credit counted from
`sources.json`. Remake it after the data or the map art changes: run
`uv run python -m pipeline serve`, open `http://127.0.0.1:8765/dev/og.html`, wait for "Done", then
save the canvas (no download needed), for example from a browser-use script on that tab:

```python
import base64
assert js("window.ogCard.checks.pass")  # the map fills the card, no plate covers the caption
png = base64.b64decode(js("window.ogCard.dataUrl").split(",", 1)[1])
assert len(png) < 2**20  # under 1 MiB
open("web/og-image.png", "wb").write(png)
```

The page also shows the card at 600×315, about the size of a link preview. A browser that adds
noise to canvas readback (a fingerprinting protection) changes the last bit of a few hundred
pixels from one save to the next; the drawing itself is the same for the same data.

## How it works

`pipeline/sources/` has one module per source, `pipeline/build/` one builder per data file,
`pipeline/checks/` the contract checks; `web/js/` is the app and `web/js/ext/` its extensions (City
View, Advisors, map layers); `web/data/lenses/` holds one file of values per lens;
`docs/DATA_CONTRACTS.md` is the shape of every data file. The flow is always **source → interim →
builder → web/data**:

- **Sources** know nothing about hexes or the UI. Each turns a publisher's files into tidy JSON. Any
  `Source` subclass with a `SourceInfo` is discovered automatically.
- **Builders** put that data on the hex grid. They declare `REQUIRES` and `PRODUCES`, run in
  dependency order and are skipped when up to date. A builder may define `check(web_dir)` to add its
  own lines.
- **`catalog`** writes `sources.json` from the source registry and the download manifests. That is
  the Almanac's bibliography, so provenance stays exact.
- **`check`** is the gate: every line is PASS, NOTE, WARN or FAIL, and any FAIL exits 1. It fails,
  for example, when a province or territory is missing or a source has no attribution.

The browser side has a small app API (`web/js/app/api.js`, documented in `docs/DATA_CONTRACTS.md`).
The City View, the Advisors and the map layers are extensions on it: `registerStaticLayer` draws
into the cached map, `registerOverlay` draws per frame, `registerMode` and `ui.dock` give a docked
screen, `loadData` loads a data file on demand and `setHighlight` links a view to the map.

### Adding a data source

1. Create `pipeline/sources/<name>.py` with a `Source` subclass and a `SourceInfo`: title,
   publisher, licence, licence URL, the attribution text the licence asks for, a description and
   what it is used for. Give it a `fetch()` that calls `self.download(url, filename)` and a
   `process()` that returns a dict. Missing or suppressed values are `null`, never 0.
2. Add a test on a tiny synthetic copy of the file's layout in `tests/`.
3. Use it from a builder: extend one or add a module to `pipeline/build/` with `REQUIRES`,
   `PRODUCES`, `build()` and `check()`. Write any new file shape in `docs/DATA_CONTRACTS.md` first.
4. Run `uv run python -m pipeline fetch <name>`, then `process <name>`, `build --deps <builder>` and
   `check`.

## Data sources

<!-- sources table: generated by `uv run python -m pipeline.readme` -->

56 sources, generated from `web/data/sources.json`. The Almanac lists the same sources
with every file's URL, size and retrieval date.

| Source | Publisher | Licence | Used for | Attribution |
|---|---|---|---|---|
| [Estimated Production of Canadian Crude Oil and Equivalent](https://www.cer-rec.gc.ca/en/data-analysis/energy-commodities/crude-oil-petroleum-products/statistics/estimated-production-canadian-crude-oil-equivalent.html) | Canada Energy Regulator | [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada) | Crude oil production by province | Contains information licensed under the Open Government Licence – Canada. Estimated Production of Canadian Crude Oil and Equivalent, Canada Energy Regulator. |
| [CIHR Grants and Awards](https://open.canada.ca/data/dataset/49edb1d7-5cb4-4fa7-897c-515d1aad5da3) | Canadian Institutes of Health Research | [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada) | Wonders: research awards per university | Contains information licensed under the Open Government Licence – Canada. CIHR Grants and Awards, Canadian Institutes of Health Research. |
| [Locations of B.C. Post-Secondary Institutions](https://catalogue.data.gov.bc.ca/dataset/locations-of-b-c-post-secondary-institutions) | Government of British Columbia | [Open Government Licence – British Columbia](https://www2.gov.bc.ca/gov/content/data/policy-standards/open-data/open-government-licence-bc) | Wonders: points of British Columbia's universities | Contains information licensed under the Open Government Licence – British Columbia. Locations of B.C. Post-Secondary Institutions. |
| [National Broadband Data: 50/10 Mbps service availability](https://open.canada.ca/data/en/dataset/00a331db-121b-445d-b119-35dbbe3eedd9) | Innovation, Science and Economic Development Canada | [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada) | Divisions: 50/10 Mbps internet availability | Contains information licensed under the Open Government Licence – Canada. National Broadband Data and Pseudo-Household Demographic Distribution (2021), Innovation, Science and Economic Development Canada. |
| [ETOPO1 global relief model (Ice Surface)](https://www.ncei.noaa.gov/products/etopo-global-relief-model) | NOAA National Centers for Environmental Information (via ERDDAP) | [Public domain (U.S. Government work)](https://www.ncei.noaa.gov/metadata/geoportal/rest/metadata/item/gov.noaa.ngdc.mgg.dem:316/html) | Relief (hills, mountains); Hill-shading; Ocean depth | Amante, C. and B. W. Eakins, ETOPO1 1 Arc-Minute Global Relief Model: Procedures, Data Sources and Analysis. NOAA Technical Memorandum NESDIS NGDC-24, 19 pp, March 2009. |
| [Natural Earth 1:10m populated places](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-populated-places/) | Natural Earth | [Public domain](https://www.naturalearthdata.com/about/terms-of-use/) | Capitals | Made with Natural Earth. Free vector and raster map data @ naturalearthdata.com. |
| [Natural Earth 1:10m ports](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/ports/) | Natural Earth | [Public domain](https://www.naturalearthdata.com/about/terms-of-use/) | Ports | Made with Natural Earth. Free vector and raster map data @ naturalearthdata.com. |
| [Natural Earth 1:50m (countries, lakes, rivers)](https://www.naturalearthdata.com/) | Natural Earth | [Public domain](https://www.naturalearthdata.com/about/terms-of-use/) | Foreign land (United States, Greenland, Saint Pierre and Miquelon, Iceland); Lakes; Rivers | Made with Natural Earth. Free vector and raster map data @ naturalearthdata.com. |
| [CanVec Series, Transport Features, 1:1,000,000 (Canada)](https://open.canada.ca/data/en/dataset/2dac78ba-8543-48a6-8f07-faeef56f9895) | Natural Resources Canada | [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada) | Roads and railways on the map; Airport positions | Contains information licensed under the Open Government Licence – Canada. CanVec Series, Transport Features, 1:1,000,000, Natural Resources Canada. |
| [Canadian Geographical Names Database (CGNDB)](https://open.canada.ca/data/en/dataset/e27c6eba-3c5d-4051-9db2-082dc6411c2c) | Natural Resources Canada | [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada) | City points | Contains information licensed under the Open Government Licence – Canada. Canadian Geographical Names Database, Natural Resources Canada. |
| [Canadian Wind Turbine Database](https://open.canada.ca/data/en/dataset/79fdad93-9025-49ad-ba16-c26d718cc070) | Natural Resources Canada | [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada) | Wind-farm resources | Contains information licensed under the Open Government Licence – Canada. Canadian Wind Turbine Database, Natural Resources Canada. |
| [Power Plants, 100 MW or more, and Renewable Energy Power Plants, 1 MW or more (North American Cooperation on Energy Information)](https://open.canada.ca/data/en/dataset/40fbe40c-01cd-49d3-8add-0d20ed64c90d) | Natural Resources Canada | [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada) | Power-plant resources (hydro, nuclear, coal, gas, solar, biomass) | Contains information licensed under the Open Government Licence – Canada. North American Cooperation on Energy Information, Power Plants (100 MW or more) and Renewable Energy Power Plants (1 MW or more), Natural Resources Canada. |
| [Principal Mineral Areas, Producing Mines, and Oil and Gas Fields (Map 900A), 75th edition, 2025](https://open.canada.ca/data/en/dataset/000183ed-8864-42f0-ae43-c4313a860720) | Natural Resources Canada | [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada) | Mine and oil and gas field resources | Contains information licensed under the Open Government Licence – Canada. Principal Mineral Areas, Producing Mines, and Oil and Gas Fields (900A), 75th edition, 2025, Natural Resources Canada. |
| [2020 Land Cover of Canada](https://open.canada.ca/data/en/dataset/ee1580ab-a23d-4f86-a09b-79763677eb47) | Natural Resources Canada, Canada Centre for Remote Sensing | [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada) | Hex land cover; Forest / cropland / built-up / tundra shares | Contains information licensed under the Open Government Licence – Canada. 2020 Land Cover of Canada, Canada Centre for Remote Sensing, Natural Resources Canada. |
| [NSERC's Awards Data](https://open.canada.ca/data/en/dataset/c1b0f627-8c29-427c-ab73-33968ad9176e) | Natural Sciences and Engineering Research Council of Canada | [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada) | Wonders: research awards per university | Contains information licensed under the Open Government Licence – Canada. NSERC Awards Data, Natural Sciences and Engineering Research Council of Canada. |
| [Parks Canada attendance](https://open.canada.ca/data/dataset/1e2bd6b2-d6c7-415b-8c95-f5f6b2459759) | Parks Canada | [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada) | Wonders: parks and historic sites ranked by visits | Contains information licensed under the Open Government Licence – Canada. Parks Canada attendance, Parks Canada. |
| [Places administered by Parks Canada](https://open.canada.ca/data/dataset/e1f0c975-f40c-4313-9be2-beb951e35f4e) | Parks Canada | [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada) | Wonders: park outlines and protected land | Contains information licensed under the Open Government Licence – Canada. Places administered by Parks Canada, Parks Canada. |
| [Canadian Disaster Database](https://open.canada.ca/data/dataset/1c3d15f9-9cfa-4010-8462-0d67e493d9b9) | Public Safety Canada | [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada) | Disasters map layer; Disasters lens and divisions table (located events by census division); Culture advisor (events, deaths and costs by province and territory) | Contains information licensed under the Open Government Licence – Canada. Canadian Disaster Database, Public Safety Canada. |
| [SSHRC's Expenditures File](https://open.canada.ca/data/en/dataset/b4e2b302-9bc6-4b33-b880-6496f8cef0f1) | Social Sciences and Humanities Research Council of Canada | [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada) | Wonders: research awards per university | Contains information licensed under the Open Government Licence – Canada. SSHRC's Expenditures File, Social Sciences and Humanities Research Council of Canada. |
| [2021 Census Cartographic Boundary Files](https://geo.statcan.gc.ca/geo_wa/rest/services/2021/Cartographic_boundary_files/MapServer) | Statistics Canada | [Statistics Canada Open Licence](https://www.statcan.gc.ca/en/terms-conditions/open-licence) | Map: land vs. water; Province borders; Census division lookup; City footprints; City points | Adapted from Statistics Canada, 2021 Census Cartographic Boundary Files, 2022-09-21. This does not constitute an endorsement by Statistics Canada of this product. |
| [Age (in single years), average age and median age and gender: CMAs and CAs, 2021 Census (Table 98-10-0020-01)](https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=9810002001) | Statistics Canada | [Statistics Canada Open Licence](https://www.statcan.gc.ca/en/terms-conditions/open-licence) | City View citizens (age) | Adapted from Statistics Canada, Table 98-10-0020-01 Age (in single years), average age and median age and gender: Canada, provinces and territories, census metropolitan areas and census agglomerations with parts, 2021 Census. This does not constitute an endorsement by Statistics Canada of this product. |
| [Census Profile, 2021 Census of Population](https://www12.statcan.gc.ca/census-recensement/2021/dp-pd/prof/index.cfm) | Statistics Canada | [Statistics Canada Open Licence](https://www.statcan.gc.ca/en/terms-conditions/open-licence) | City, province and nation figures; Yields (labour force by industry); Growth | Adapted from Statistics Canada, Census Profile, 2021 Census of Population, 2021. This does not constitute an endorsement by Statistics Canada of this product. |
| [Census Profile, 2021 Census of Population: CMAs and CAs (work at home, immigrant and generation status)](https://www12.statcan.gc.ca/census-recensement/2021/dp-pd/prof/index.cfm) | Statistics Canada | [Statistics Canada Open Licence](https://www.statcan.gc.ca/en/terms-conditions/open-licence) | City View citizens (work from home, nativity) | Adapted from Statistics Canada, Census Profile, 2021 Census of Population, 2021. This does not constitute an endorsement by Statistics Canada of this product. |
| [Census Profile, 2021 Census of Population: census divisions](https://www12.statcan.gc.ca/census-recensement/2021/dp-pd/prof/index.cfm) | Statistics Canada | [Statistics Canada Open Licence](https://www.statcan.gc.ca/en/terms-conditions/open-licence) | Division lenses; Divisions table | Adapted from Statistics Canada, Census Profile, 2021 Census of Population, 2021. This does not constitute an endorsement by Statistics Canada of this product. |
| [Census Profile, 2021 Census of Population: total income of recipients](https://www12.statcan.gc.ca/census-recensement/2021/dp-pd/prof/index.cfm) | Statistics Canada | [Statistics Canada Open Licence](https://www.statcan.gc.ca/en/terms-conditions/open-licence) | City average income | Adapted from Statistics Canada, Census Profile, 2021 Census of Population, 2021. This does not constitute an endorsement by Statistics Canada of this product. |
| [Class of worker by industry groups, labour force status, age and gender: census divisions, 2021 Census (Table 98-10-0592-01)](https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=9810059201) | Statistics Canada | [Statistics Canada Open Licence](https://www.statcan.gc.ca/en/terms-conditions/open-licence) | Districts and city types (location quotients) by census division | Adapted from Statistics Canada, Table 98-10-0592-01 Class of worker by industry groups, labour force status, age and gender: Canada, provinces and territories and census divisions, 2021 Census. This does not constitute an endorsement by Statistics Canada of this product. |
| [Currently serving military service status, age and gender, 2021 Census (Table 98-10-0141-01)](https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=9810014101) | Statistics Canada | [Statistics Canada Open Licence](https://www.statcan.gc.ca/en/terms-conditions/open-licence) | Military personnel by province; Encampment rule for cities | Adapted from Statistics Canada, Table 98-10-0141-01 Currently serving military service status, age and gender: Canada, provinces and territories, census metropolitan areas and census agglomerations, 2021 Census. This does not constitute an endorsement by Statistics Canada of this product. |
| [Demographic characteristics of Canada's military and veteran population, 2021 Census (Table 98-10-0142-01)](https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=9810014201) | Statistics Canada | [Statistics Canada Open Licence](https://www.statcan.gc.ca/en/terms-conditions/open-licence) | Veterans by province and city (Military advisor, Explorer) | Adapted from Statistics Canada, Table 98-10-0142-01 Demographic characteristics of Canada's military and veteran population: Canada, provinces and territories, census metropolitan areas and census agglomerations with parts, 2021 Census. This does not constitute an endorsement by Statistics Canada of this product. |
| [Gross domestic product (GDP) at basic prices, by census metropolitan area (Table 36-10-0468-01)](https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=3610046801) | Statistics Canada | [Statistics Canada Open Licence](https://www.statcan.gc.ca/en/terms-conditions/open-licence) | Gold (GDP) | Adapted from Statistics Canada, Table 36-10-0468-01 Gross domestic product (GDP) at basic prices, by census metropolitan area (CMA), 2022. This does not constitute an endorsement by Statistics Canada of this product. |
| [Gross domestic product (GDP) at basic prices, by industry, provinces and territories (Table 36-10-0711-01): Defence services](https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=3610071101) | Statistics Canada | [Statistics Canada Open Licence](https://www.statcan.gc.ca/en/terms-conditions/open-licence) | Defence value added by province | Adapted from Statistics Canada, Table 36-10-0711-01 Gross domestic product (GDP) at basic prices, by industry, provinces and territories, 2023. This does not constitute an endorsement by Statistics Canada of this product. |
| [Gross domestic product (GDP) at basic prices, by sector and industry, provincial and territorial (Table 36-10-0487-01)](https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=3610048701) | Statistics Canada | [Statistics Canada Open Licence](https://www.statcan.gc.ca/en/terms-conditions/open-licence) | GDP by industry (Economy advisor) | Adapted from Statistics Canada, Table 36-10-0487-01 Gross domestic product (GDP) at basic prices, by sector and industry, provincial and territorial, 2023. This does not constitute an endorsement by Statistics Canada of this product. |
| [Health Regions: Boundaries and Correspondence with Census Geography, 2015 (82-402-X): correspondence files](https://www150.statcan.gc.ca/n1/en/catalogue/82-402-X2015002) | Statistics Canada | [Statistics Canada Open Licence](https://www.statcan.gc.ca/en/terms-conditions/open-licence) | Health care provider lens by census division | Adapted from Statistics Canada, Health Regions: Boundaries and Correspondence with Census Geography, 82-402-X, 2015. This does not constitute an endorsement by Statistics Canada of this product. |
| [Health Regions: Boundaries and Correspondence with Census Geography, 2023 (82-402-X): correspondence file](https://www150.statcan.gc.ca/n1/en/catalogue/82-402-X) | Statistics Canada | [Statistics Canada Open Licence](https://www.statcan.gc.ca/en/terms-conditions/open-licence) | Health lenses by census division | Adapted from Statistics Canada, Health Regions: Boundaries and Correspondence with Census Geography, 82-402-X, 2023. This does not constitute an endorsement by Statistics Canada of this product. |
| [Health characteristics, two-year period estimates, by health region (Table 13-10-0972-01)](https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=1310097201) | Statistics Canada | [Statistics Canada Open Licence](https://www.statcan.gc.ca/en/terms-conditions/open-licence) | Health lenses by census division (through the health region file) | Adapted from Statistics Canada, Table 13-10-0972-01 Health characteristics, two-year period estimates, by health region (2023 boundaries), 2023/2024. This does not constitute an endorsement by Statistics Canada of this product. |
| [Health characteristics, two-year period estimates, inactive (Table 13-10-0113-01)](https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=1310011301) | Statistics Canada | [Statistics Canada Open Licence](https://www.statcan.gc.ca/en/terms-conditions/open-licence) | Regular healthcare provider by health region | Adapted from Statistics Canada, Table 13-10-0113-01 Health characteristics, two-year period estimates, 2021/2022. This does not constitute an endorsement by Statistics Canada of this product. |
| [Highest level of education by census year: CMAs and CAs, 2021 Census (Table 98-10-0384-01)](https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=9810038401) | Statistics Canada | [Statistics Canada Open Licence](https://www.statcan.gc.ca/en/terms-conditions/open-licence) | City View citizens (education) | Adapted from Statistics Canada, Table 98-10-0384-01 Highest level of education by census year: Canada, provinces and territories, census metropolitan areas and census agglomerations, 2021 Census. This does not constitute an endorsement by Statistics Canada of this product. |
| [Highest level of education by geography: census divisions, 2021 Census (Table 98-10-0387-01)](https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=9810038701) | Statistics Canada | [Statistics Canada Open Licence](https://www.statcan.gc.ca/en/terms-conditions/open-licence) | Degrees lens; Divisions table | Adapted from Statistics Canada, Table 98-10-0387-01 Highest level of education by geography: Census divisions, 2021 Census. This does not constitute an endorsement by Statistics Canada of this product. |
| [Immigrant status and period of immigration by place of birth and citizenship: CMAs, 2021 Census (Table 98-10-0302-01)](https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=9810030201) | Statistics Canada | [Statistics Canada Open Licence](https://www.statcan.gc.ca/en/terms-conditions/open-licence) | City View citizens (place of birth) | Adapted from Statistics Canada, Table 98-10-0302-01 Immigrant status and period of immigration by place of birth and citizenship: Canada, provinces and territories and census metropolitan areas with parts, 2021 Census. This does not constitute an endorsement by Statistics Canada of this product. |
| [Industry groups by class of worker including job permanency, labour force status, age and gender: CMAs and CAs, 2021 Census (Table 98-10-0448-01)](https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=9810044801) | Statistics Canada | [Statistics Canada Open Licence](https://www.statcan.gc.ca/en/terms-conditions/open-licence) | Districts and city types (location quotients) | Adapted from Statistics Canada, Table 98-10-0448-01 Industry groups by class of worker including job permanency, labour force status, age and gender: Canada, provinces and territories, census metropolitan areas and census agglomerations with parts, 2021 Census. This does not constitute an endorsement by Statistics Canada of this product. |
| [Main mode of commuting by commuting duration, time leaving for work, age and gender: CMAs and CAs, 2021 Census (Table 98-10-0457-01)](https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=9810045701) | Statistics Canada | [Statistics Canada Open Licence](https://www.statcan.gc.ca/en/terms-conditions/open-licence) | City View citizens (commute) | Adapted from Statistics Canada, Table 98-10-0457-01 Main mode of commuting by commuting duration, time leaving for work, age and gender: Canada, provinces and territories, census metropolitan areas and census agglomerations with parts, 2021 Census. This does not constitute an endorsement by Statistics Canada of this product. |
| [Main mode of commuting by commuting duration, time leaving for work, age and gender: census divisions, 2021 Census (Table 98-10-0458-01)](https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=9810045801) | Statistics Canada | [Statistics Canada Open Licence](https://www.statcan.gc.ca/en/terms-conditions/open-licence) | Commute lens; Divisions table | Adapted from Statistics Canada, Table 98-10-0458-01 Main mode of commuting by commuting duration, time leaving for work, age and gender: Canada, provinces and territories, census divisions and census subdivisions, 2021 Census. This does not constitute an endorsement by Statistics Canada of this product. |
| [Occupation unit group by labour force status, highest level of education, age and gender: CMAs and CAs, 2021 Census (Table 98-10-0449-01)](https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=9810044901) | Statistics Canada | [Statistics Canada Open Licence](https://www.statcan.gc.ca/en/terms-conditions/open-licence) | City View citizens (workforce) | Adapted from Statistics Canada, Table 98-10-0449-01 Occupation unit group by labour force status, highest level of education, age and gender: Canada, provinces and territories, census metropolitan areas and census agglomerations with parts, 2021 Census. This does not constitute an endorsement by Statistics Canada of this product. |
| [Origin and destination of transported commodities, Canadian Freight Analysis Framework (Table 23-10-0142-01)](https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=2310014201) | Statistics Canada | [Statistics Canada Open Licence](https://www.statcan.gc.ca/en/terms-conditions/open-licence) | Trade routes (largest freight flows between zones) | Adapted from Statistics Canada, Table 23-10-0142-01 Origin and destination of transported commodities, Canadian Freight Analysis Framework, 2011 to 2017. This does not constitute an endorsement by Statistics Canada of this product. |
| [Population and dwelling counts, 2021 Census (Table 98-10-0002-01)](https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=9810000201) | Statistics Canada | [Statistics Canada Open Licence](https://www.statcan.gc.ca/en/terms-conditions/open-licence) | Population density lens; Principal census subdivision of each city | Adapted from Statistics Canada, Table 98-10-0002-01 Population and dwelling counts: Canada and census subdivisions (municipalities), 2021 Census. This does not constitute an endorsement by Statistics Canada of this product. |
| [Population estimates, July 1, by census metropolitan area and census agglomeration, 2021 boundaries (Table 17-10-0148-01)](https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=1710014801) | Statistics Canada | [Statistics Canada Open Licence](https://www.statcan.gc.ca/en/terms-conditions/open-licence) | City population by year | Adapted from Statistics Canada, Table 17-10-0148-01 Population estimates, July 1, by census metropolitan area and census agglomeration, 2021 boundaries. This does not constitute an endorsement by Statistics Canada of this product. |
| [Postsecondary enrolments, by institution (Table 37-10-0232-01)](https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=3710023201) | Statistics Canada | [Statistics Canada Open Licence](https://www.statcan.gc.ca/en/terms-conditions/open-licence) | Wonders: research universities' names and enrolment (the ranking is by research council awards) | Adapted from Statistics Canada, Table 37-10-0232-01 Postsecondary enrolments, by institution, 2024/2025. This does not constitute an endorsement by Statistics Canada of this product. |
| [Production of metallic, non-metallic, aggregates, clay and refractory minerals in quantities, annual (Table 16-10-0022-01)](https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=1610002201) | Statistics Canada | [Statistics Canada Open Licence](https://www.statcan.gc.ca/en/terms-conditions/open-licence) | Mineral production by province | Adapted from Statistics Canada, Table 16-10-0022-01 Production of metallic, non-metallic, aggregates, clay and refractory minerals in quantities, annual. This does not constitute an endorsement by Statistics Canada of this product. |
| [Religion by gender and age: Census divisions, 2021 Census (Table 98-10-0354-01)](https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=9810035401) | Statistics Canada | [Statistics Canada Open Licence](https://www.statcan.gc.ca/en/terms-conditions/open-licence) | Faith lens by census division | Adapted from Statistics Canada, Table 98-10-0354-01 Religion by gender and age: Census divisions, 2021 Census. This does not constitute an endorsement by Statistics Canada of this product. |
| [Revenue of universities by type of revenues and funds (Table 37-10-0026-01)](https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=3710002601) | Statistics Canada | [Statistics Canada Open Licence](https://www.statcan.gc.ca/en/terms-conditions/open-licence) | University research revenue by province | Adapted from Statistics Canada, Table 37-10-0026-01 Revenue of universities by type of revenues and funds (in current Canadian dollars). This does not constitute an endorsement by Statistics Canada of this product. |
| [Standard Geographical Classification (SGC) 2021, structure file](https://www.statcan.gc.ca/en/subjects/standard/sgc/2021/index) | Statistics Canada | [Statistics Canada Open Licence](https://www.statcan.gc.ca/en/terms-conditions/open-licence) | Province or territory | Adapted from Statistics Canada, Standard Geographical Classification (SGC) 2021, 2021. This does not constitute an endorsement by Statistics Canada of this product. |
| [Standard Geographical Classification 2021, Statistical Area Classification variant](https://www23.statcan.gc.ca/imdb/p3VD.pl?Function=getVD&TVD=1348193) | Statistics Canada | [Statistics Canada Open Licence](https://www.statcan.gc.ca/en/terms-conditions/open-licence) | Which areas are cities; CMA vs CA; City names; Member CSDs | Adapted from Statistics Canada, Standard Geographical Classification (SGC) 2021, Statistical Area Classification variant, 2021. This does not constitute an endorsement by Statistics Canada of this product. |
| [The Open Database of Educational Facilities (ODEF), version 2.1: postsecondary](https://open.canada.ca/data/dataset/4dd64c98-b12a-49c7-be29-21c77d22b675) | Statistics Canada | [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada) | Wonders: points of universities | Contains information licensed under the Open Government Licence – Canada. The Open Database of Educational Facilities (ODEF), version 2.1, Statistics Canada. |
| [Air passenger traffic (Table 23-10-0253-01) and air cargo traffic (Table 23-10-0254-01) at Canadian airports, annual](https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=2310025301) | Statistics Canada; airport positions from Natural Resources Canada (CanVec) | [Statistics Canada Open Licence](https://www.statcan.gc.ca/en/terms-conditions/open-licence); [Open Government Licence – Canada (CanVec)](https://open.canada.ca/en/open-government-licence-canada) | Airports on the map | Adapted from Statistics Canada, Table 23-10-0253-01 Air passenger traffic at Canadian airports, annual, 2024 and 2025, and Table 23-10-0254-01 Air cargo traffic at Canadian airports, annual, 2025. This does not constitute an endorsement by Statistics Canada of this product. Contains information licensed under the Open Government Licence – Canada (CanVec Series, Transport Features, 1:1,000,000, Natural Resources Canada). |
| [Directory of Federal Real Property](https://open.canada.ca/data/dataset/08013e71-101a-457c-af76-c7b13a08ff64) | Treasury Board of Canada Secretariat | [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada) | Military: Defence properties; Wonders: points of Parks Canada sites | Contains information licensed under the Open Government Licence – Canada. Directory of Federal Real Property, Treasury Board of Canada Secretariat. |
| [Population of the federal public service by department and province or territory of work: National Defence](https://open.canada.ca/data/dataset/f0d12b41-54dc-4784-ad2b-83dffed2ab84) | Treasury Board of Canada Secretariat | [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada) | Defence civilians by province | Contains information licensed under the Open Government Licence – Canada. Population of the federal public service by department and province or territory of work, Treasury Board of Canada Secretariat. |
| [Wikidata items of the landmark list](https://www.wikidata.org/) | Wikimedia Foundation (Wikidata) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | Landmarks: names, positions, kinds and popularity | Wikidata (CC0). |

<!-- end of sources table -->

## Reading the map honestly

The map is drawn to be fun, but the numbers are real. Here is where it differs from the US original
and where the game metaphor stops.

- **Yields are names for real figures.** Gold is GDP; Food, Production, Science and Culture are
  the labour force by industry from the 2021 Census, counted where they live, not where they
  work. That includes unemployed people whose last job was in the industry, and it exists for
  every city.
- **GDP only for the 41 census metropolitan areas**, and not by industry for any city. Census
  agglomerations and Iqaluit have no GDP; it shows as no data.
- **Ports have no size.** Natural Earth's ports are a map-making selection with a map rank, not a
  register: no openly licensed source gives Canadian port tonnage, so every port is drawn the same
  size, and ports such as Churchill and Thunder Bay are not in the file.
- **Power plants are the 2017-era inventory** (NACEI, plants of 100 MW or more); wind farms are
  newer (to 2025). **Freight flows are 2017**, the latest year of the Canadian Freight Analysis
  Framework.
- **Mines and fields have no size.** Map 900A gives a point, an operation and the commodities, so
  every mine and field is drawn the same size and none is ranked.
- **One fort glyph, no service branches.** The Directory of Federal Real Property gives no branch,
  outline or headcount; forts are sized by land area. Defence money is value added (mostly pay), not
  spending.
- **Universities are ranked by federal research council awards** (NSERC, SSHRC and CIHR), not by
  research spending, which has no national table by institution.
- **Disaster costs are as published** in the Canadian Disaster Database, which runs to 2022-12; many
  events have no cost.
- **Health data is converted from health regions.** The Wellbeing and Health care provider lenses
  come from the Canadian Community Health Survey by health region, converted to census divisions by
  population. Wellbeing is not a happiness measure.
- **Suppressed values are shown as withheld**, never as zero.
- **Two upstream lenses have no Canadian source:** Uninsured (public health insurance is
  universal) and Veterans, which are published by province and city only, so they are in the
  Military advisor and the Explorer instead. **Broadband is availability**, where 50/10 Mbps service
  can be bought, not who subscribes. **The Disasters lens counts located events**, not declarations:
  the Canadian Disaster Database has no declaration file. **Three lenses are new:** French mother
  tongue, Indigenous identity and Health care provider.
- **Positions are schematic.** Each hex is about 1,600 km². Roads and rail are generalised line work
  from the 1:1M CanVec network, kept on land where a road runs along a shore.
- **Selections are rules, not opinions.** Wonders, forts, districts and trade routes are picked by
  rules stored in the data files and shown in the app.

## Licences and attributions

The code is MIT-licensed (see [LICENSE](LICENSE)), like the upstream project, of which this is a port. The licence
covers the code only, not the data. The data is mostly Canadian open data, which is licensed, not
public domain:

- Statistics Canada data is used under the [Statistics Canada Open
  Licence](https://www.statcan.gc.ca/en/terms-conditions/open-licence). It is adapted, so each table
  is credited as "Adapted from Statistics Canada, [product], [reference date]. This does not
  constitute an endorsement by Statistics Canada of this product."
- Data of Natural Resources Canada, the Canada Energy Regulator, Innovation, Science and Economic
  Development Canada, Parks Canada, the Treasury Board of Canada Secretariat, Public Safety Canada,
  the research councils and Statistics Canada's Open Database of Educational Facilities is used
  under the [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada):
  "Contains information licensed under the Open Government Licence – Canada."
- The B.C. post-secondary locations are used under the Open Government Licence – British Columbia:
  "Contains information licensed under the Open Government Licence – British Columbia."
- ETOPO1 (NOAA) is in the public domain: Amante, C. and B. W. Eakins, ETOPO1 1 Arc-Minute Global
  Relief Model, NOAA Technical Memorandum NESDIS NGDC-24, 2009. Natural Earth (countries, lakes,
  rivers, populated places and ports) is in the public domain: made with Natural Earth.

The Attribution column of the data source table gives each source's credit in the words its
licence asks for, with the product name and reference date; the Almanac prints the same text.

The look is inspired by turn-based strategy games, but every glyph, icon and texture here is
original and drawn in code. This project is not affiliated with or endorsed by any game publisher,
Statistics Canada or the Government of Canada.

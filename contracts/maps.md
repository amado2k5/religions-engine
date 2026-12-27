# Contract: maps

Tools: `tools/maps/build-basemap.py`, `tools/maps/build-geo.py`, `tools/maps/build-locator.py` and their shared library. They are **no importer** and no step of `ingest/order.json`: they make files and no records.

They make the first four things of this list for a museum. The fifth is the reader, which order E-15 builds (section 6a):

1. the land under the atlas: one archive of map tiles for each of the two themes;
2. the locator: one small drawing of the country, for the page of every record with a position;
3. the shapes of the units: for the point-in-polygon tests of the importers and for the lists of the atlas;
4. the overlays: borders with a date, routes. All of them are **off at first**;
5. the moving map in the browser: its element, its index, its points.

All counts were measured on 26 December 2026, on the four museums that the tables name. The harvest was still growing. For Pakistan, Yemen, Sudan and Algeria nobody has counted the lines of the harvest: `tools/maps/inputs.ts` prints them.

**Words.** A *tile* is one square picture of a map. *Zoom* 4 shows a continent, zoom 12 a town. *PMTiles* is one file that holds all tiles. *DEM* is a grid of heights. *OSM* is OpenStreetMap. *ODbL* is
its licence for data. A *Class A operation* is one write to the storage of the museums (R2).

**The most important facts.**

- The notice that Copernicus **requires** has the words "all rights reserved", and the engine closes every file whose statement has them. E-09 gives the licence reader a rule for this one notice (section 3.0).
- The extracts of OpenStreetMap are whole for all eight countries (section 2.5). Sudan and Algeria still wait for a manifest line (section 12); the other six have theirs.
- The colours of the eight maps are decided (decision E30, section 4.1). No tool and no builder chooses a colour.
- OpenStreetMap draws a border by who controls the ground. **It is no source for a border line in any museum** (section 5).
- So a museum can build its map as soon as E-09 is merged, and show it as soon as E-15 is.

The lead's rulings and the founder's decisions of 26 December 2026 are in the sections. Section 12 holds only what waits for somebody else.

## 1. What they read

| `source` | Turkey | Iraq | Syria | Indonesia | Class | Licence reader today | Use |
|---|---|---|---|---|---|---|---|
| `copernicus-dem`, `copernicus-dem-glo30` (30 m) | 184 | 138 | 79 | 541 | `copernicus` | **all held** until the rule of section 3.0 | relief |
| `copernicus-dem` (90 m, "GLO-90" in the line) | 9 | 4 | 0 | 0 | `copernicus` | the same | relief at the edge |
| `esa-worldcover` | 27 | 16 (15 tiles, 1 grid) | 9 (8, 1) | 74 (73, 1) | `cc-by` | passes | land cover, water |
| `natural-earth` | 6 | 6 | 6 | 9 | `pd` | passes in all four | sea, coast, land abroad |
| `geoboundaries` | 2 | 3 | 4 | 3 | `cc-by`, `cc-by-sa`, `odbl`, `pd`, `cc0` | passes in all four. Turkey's 2 are `cc-by-sa` 2.0 and `odbl` | shapes of the units |
| `iraq-admin-divisions` | 0 | 488 | 0 | 0 | `cc-by` | passes | names of units, not shapes |
| `openstreetmap` | 1 | 1 | 1 | 1 | `odbl` | passes as data. One line also for Pakistan and Yemen; none yet for Sudan and Algeria | rivers, canals, lakes, coast |
| `awmc` | 1 | 1 | 1 | 0 | `odbl` | passes as data | not read by default |
| routes of the museum | – | – | – | – | – | – | `derived/geo/routes.geojson`, `contracts/routes.md` |

**Files that look like maps and are not layers of the land**

| `source` | Lines (Turkey / Iraq / Syria / Indonesia) | What they are | Open? |
|---|---|---|---|
| `pcl-maps` | 182 / 174 / 101 / 776 | scans of printed maps, University of Texas | 1,045 accepted, 182 held, 6 `read-only`: section 7a |
| `pcl` | 0 / 5 / 0 / 0 | pages of an index | `read-only` |
| `icgc` | 26 / 8 / 0 / 0 | scans of old maps, Cartographic Institute of Catalonia | yes (`pdm`): `media` |
| `nasa` | 305 / 378 / 203 / 0 | photographs from space, with captions | yes (`us-gov`): `media` |
| `esa` | 18 / 8 / 10 / 0 | pictures from space, CC BY-SA 3.0 IGO | yes, share-alike: `media` |
| `usgs` | 580 / 246 / 389 / 1,686 | reports, grids and pictures of earthquakes | yes, but for 3 files: events and `media`. Never a layer of the land |
| `noaa-ghcn`, `noaa-ncei-hazards` | 60 / 7 / 18 / 110; 0 / 0 / 0 / 20 | weather series, lists of disasters | data for texts |
| `hdx` | 0 / 39 / 97 / 83 | population and displacement | 27 / 23 / 34 of Iraq, Syria and Indonesia say "CC BY-IGO" without a version: facts and a link, nothing copied (below). **Never** on a map without the frame of the museum |

**"CC BY-IGO" without a version is no open licence** (decided by the founder on 26 December 2026: some bodies of the United Nations use non-commercial licences). The class is `unknown`: facts and a link, nothing copied, and the report counts it as "IGO licence without a version". So the boundaries of OCHA on HDX (`places/hdx/cod-ab-…`) are never copied into a map. The shapes of `geoboundaries` that rest on OCHA name "CC BY 3.0 IGO" in full, and pass (Iraq 1 file, Syria 3, Indonesia 1).

**A map that somebody drew is never copied into the land.** The land is drawn from data only. No tile comes from a map service.

## 2. The shape of the files

### 2.1 Heights

Turkey: `datasets/elevation/copernicus-dem-glo30/`. The other three: `land/copernicus-dem-glo30/`. One file is one square degree: `Copernicus_DSM_COG_10_N35_00_E025_00_DEM.tif`; the name gives the **south-west** corner. A square that is all sea has no file.

**The edge.** Since 26 December 2026 the ground work also brings the squares around each country (`manifests/harvest_manifest-dem-margin.jsonl`): Turkey 50 more, Iraq 81, Syria 45, Indonesia 122. So the frame of section 9 has relief abroad too. Beyond the squares the land is flat; that is accepted.

**Two sizes of squares.** Some squares do not exist at 30 m. They come from the 90 m set:

| | 30 m | 90 m |
|---|---|---|
| Name of the file | `Copernicus_DSM_COG_10_…` | `Copernicus_DSM_COG_30_…` |
| Folder | `…/copernicus-dem-glo30/` | **the same folder**: only the name and the line tell them apart |
| Which | all the others | Turkey: N38 E045, N39 E044 and E045, N40 E043, E044 and E045, N41 E043, E044 and E045. Iraq: N38 E045, E046, E048 and E049 |

How a 90 m square is used beside 30 m squares:

1. The size comes from the name (`COG_10`, `COG_30`), and is compared with the size of the raster. When they differ, the tool stops.
2. A 90 m square is used only where no 30 m square of the same corner exists.
3. It is brought to the grid of the 30 m squares, bilinear, **before** the squares are joined and before the shading is computed. So the shading has no seam. Heights are never shaded at 90 m and joined after.
4. The two are not blended: the 30 m value stands up to the edge. A test on made-up squares shows that the shading does not jump at the edge more than it does inside a square.
5. The tiles of all zooms are drawn there. Land cover and rivers are as exact as elsewhere; only the relief is softer. `inputs.json` and the metadata of the archive list the 90 m squares.
6. The credit then names both sets (section 3.1).

### 2.2 Land cover

`ESA_WorldCover_10m_2021_v200_N33E024_Map.tif`: three degrees by three. The value of a pixel is a class: 10 trees, 20 shrubs, 30 grass, 40 crops, 50 built, 60 bare, 70 snow, 80 water, 90 wetland, 95 mangroves, 100 moss, 0 no data (open sea). `esa_worldcover_grid.geojson` is only the grid.

### 2.3 Natural Earth: `places/natural-earth/ne_10m_*.zip`

Shapefiles: `admin_0_countries`, `admin_0_disputed_areas`, `admin_1_states_provinces`, `coastline`, `populated_places`, `rivers_lake_centerlines`; Indonesia also `land`, `minor_islands`, `reefs`. There is **no file of lakes**: water comes from the land cover.
`disputed_areas` has rows for "Golan Heights" ("Admin. By Israel; Claimed by Syria"), "UNDOF Zone", "Shebaa Farms", "N. Cyprus" and "Cyprus U.N. Buffer Zone". No row names Papua. These are the words of Natural Earth, not of a museum: they are never printed.

### 2.4 Shapes: `places/admin-divisions/geoBoundaries-<ISO>-ADM<n>-all.zip`

Each has a `…_simplified.geojson` (`properties.shapeName`) and a `metaData.json` with the year, the source and the licence.

| File | Units | Year | Source | Licence in the file | What it says about a disputed place |
|---|---|---|---|---|---|
| TUR ADM1 | 81 | 2021 | OpenStreetMap | **CC BY-SA 2.0** (the manifest says "CC BY 4.0 / ODbL") | Hatay is a province |
| TUR ADM2 | 973 | 2021 | OpenStreetMap | **ODbL 1.0** | the same |
| IRQ ADM0 | 1 | 2021 | Natural Earth | public domain | – |
| IRQ ADM1 | 18 | 2022 | geoBoundaries, Wikimedia Commons | CC0 | Kirkuk is a unit; Halabja lies in Al-Sulaimaniyah |
| IRQ ADM2 | 101 | 2021 | Iraq's statistics office, OCHA | CC BY 3.0 IGO | – |
| SYR ADM0 | 1 | 2017 | OpenStreetMap | ODbL | **the Golan is outside** |
| SYR ADM1, 2, 3 | 14, 61, 272 | 2017 | United Nations and OCHA | CC BY 3.0 IGO | **the Golan is inside**, in Quneitra |
| IDN ADM0, ADM1 | 1, 34 | 2017 | OpenStreetMap | ODbL | Papua inside, Timor-Leste outside |
| IDN ADM2 | 519 | 2020 | Statistics Indonesia, WFP, OCHA | CC BY 3.0 IGO | the same |

Two files of one country can disagree on the outline of the country. Syria's do. The tools therefore never take "the outline of the country" from a file by themselves (section 5).

### 2.5 OpenStreetMap: `/Volumes/LaCie/country-museums/osm/`

The ground work cut the ten extracts from the planet file of 21 December 2026 (`planet-261221.osm.pbf`). They are under ODbL 1.0. Each is `extracts/<country>.osm.pbf`; the hashes are in `extracts/SHA256SUMS`, the boxes in `extracts.json`.
West, south, east, north:

| Country | Box of the cut | Bytes | Manifest line |
|---|---|---|---|
| Turkey | 25.5, 35.7, 45.0, 42.3 | 989,096,956 | yes |
| Iraq | 38.6, 28.9, 48.8, 37.5 | 216,533,776 | yes |
| Syria | 35.5, 32.2, 42.5, 37.4 | 233,893,940 | yes |
| Indonesia | 94.7, -11.3, 141.3, 6.4 | 2,367,359,975 | yes |
| Pakistan | 60.7, 23.4, 77.9, 37.2 | 604,572,370 | yes |
| Yemen | 41.6, 11.8, 54.8, 19.1 | 71,268,971 | yes |
| Sudan | 21.7, 8.5, 38.8, 22.4 | 376,355,477 | not yet |
| Algeria | -8.8, 18.8, 12.1, 37.3 | 869,495,713 | not yet |

The line stands in `manifests/harvest_manifest-osm.jsonl` of the country's raw folder: `source` "openstreetmap", `source_id` "planet-261221/<country>", `license_class` "odbl", `kind` "map-extract", the absolute path and the hash.
Where the planet file came from is `source_url` of that line, and no document of a museum says it otherwise: the text on the sources copies the address from the line, and names no other host. The credit stays "© OpenStreetMap contributors" (section 3.2). **No builder fetches a planet file or an extract.**

**The first step of every build of a map: copy the extract to the Mac's own disk and check its hash there.** The drive is shared, and a build reads the extract many times. For Syria:

```sh
mkdir -p /Volumes/country-build/work/maps/osm
cp /Volumes/LaCie/country-museums/osm/extracts/syria.osm.pbf /Volumes/country-build/work/maps/osm/
cd /Volumes/country-build/work/maps/osm && grep ' syria.osm.pbf$' /Volumes/LaCie/country-museums/osm/extracts/SHA256SUMS | shasum -a 256 -c -
```

Right result: `syria.osm.pbf: OK`. The key `osm` of `ingest/maps.json` names the copy. `inputs.ts` compares its hash with the manifest line, whose path is that of the drive; another path is no fault, another hash is. The copy is deleted when the archives are accepted.

A box holds parts of the neighbours. The tools read these things only: `waterway` = river, canal; `natural` = water, coastline; relations of the type `waterway`. **They read no names, no roads, no buildings, no military or security object, and no border.**

## 3. The licence of each source, and its exact credit

### 3.0 The rule for the Copernicus notice in the licence reader

E-09 adds it to `classOfLine` (`tools/ingest/lib/licence-class.ts`). The notice is kept letter for letter in `schema/copernicus-notice.json`:

```json
{ "v": 1, "read_in": "copernicus-dem-licences-2025-02-21.pdf, article 6(a)", "notice": "© DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved" }
```

1. Only for the class `copernicus`: the statement must begin with the name of the licence, as today, and must hold the notice, letter for letter. Without it the line is held: "the notice of Copernicus is missing or changed".
2. The reader takes the notice out and reads the rest as it does today. So the words "all rights reserved" **inside** the notice do not close the file; the same words anywhere else in the statement do.
3. In every other class nothing changes: the same notice there closes the file.

Tests: the exact notice passes, as data only; the notice with one word changed is held; the exact notice in the classes `cc-by`, `pd` and `cc0` is held; the exact notice with a second "all rights reserved" after it is held.
Tried on a line of Iraq: with the notice taken out the reader of today gives `copernicus`, data only. The corrected lines of all four countries hold the notice letter for letter (Turkey 193 of 193, Iraq 142, Syria 79, Indonesia 541), and they are in force.

### 3.1 Copernicus: checked in the licence itself

The credit that the engine had was written from memory. It was compared on 26 December 2026 with the licence text "Licence for Copernicus DEM instance COP-DEM-GLO-30-F Global 30m Full, Free & Open"
(`/Volumes/LaCie/morocco-museum-raw/datasets/elevation/licence/copernicus-dem-licences-2025-02-21.pdf`).

- Article 4 allows copying, distribution, communication to the public and adaptation. Article 5: free of charge.
- Article 6(a), data that was **not changed**: "© DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved."
- Article 6(b), data that was **changed**. Relief shading is a change, so **this is the museums' line**:

  > produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved

- Article 6(c), to be added:

  > The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30

- Article 6(d): nothing may suggest that they endorse the museum. Article 6(e): who passes the data on, passes these duties on.

**The 90 m set has a licence of its own**, in the same document ("COP-DEM-GLO-90-F Global 90m Full, Free & Open"). Its article 6(a) is the same notice, so the rule of section 3.0 fits both. But its sentences 6(b) and 6(c), which a map needs, **name the other product**: "WorldDEM™-90" in the place of "WorldDEM-30". A map with a 90 m square in it adds these two:

  > produced using Copernicus WorldDEM™-90 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved

  > The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM™-90

Egypt's credit has 6(b) word for word. **The sentence of 6(c) was found nowhere in Egypt's map document and map tools.** Egypt should add it; that is a matter for the lead, not for E-09. Turkey's older lines said "Airbus 2017-2018", which is wrong; the corrected ones, now in force, say 2014-2018.

### 3.2 The credits

| Data | Licence | Credit, word for word |
|---|---|---|
| Copernicus DEM, 30 m; and 90 m where it is used | its own; data only | 6(b) and 6(c) above, for each set in the map |
| ESA WorldCover 2021 | CC BY 4.0 | "© ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium", with "CC BY 4.0" |
| OpenStreetMap | ODbL 1.0; data only | "© OpenStreetMap contributors", with a link to `https://www.openstreetmap.org/copyright`, and "ODbL 1.0" |
| Natural Earth | public domain ("All versions of Natural Earth raster + vector map data found on this website are in the public domain.") | "Made with Natural Earth." |
| geoBoundaries | by file, section 2.4 | "geoBoundaries", the source of the file and its licence |
| Itiner-e | CC BY 4.0 | the credit of `contracts/routes.md` |

The full line for the land:

> Relief: produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved. The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30. Land cover: © ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium, CC BY 4.0. Rivers and coast: © OpenStreetMap contributors, ODbL 1.0. Seas and land abroad: made with Natural Earth.

**Where it stands.** In the metadata of each archive. On the page of the licences. On **every** map: the atlas, a map in a story, a still map. The locator has only Natural Earth and rivers: its credit names only what it holds.
A layer that is not in the map is not in its credit; the builder makes the line from the layers that it drew. **The whole line stands on every map. There is no short form**, on a narrow screen either: it may fold under the map, but its words are in the page and need no script.

**ODbL.** A file of shapes or lines that was made from OpenStreetMap is a database made from it. It stands in a file of its own, with the licence and the credit in its head, and is offered under ODbL. A **picture** with these lines in it needs the credit alone. No ODbL file is mixed with one of another licence.

**CC BY-SA.** Turkey's provinces (TUR ADM1) are under CC BY-SA 2.0. The rule is that of `contracts/inscriptions.md`, section 1a: the file `schema/geo/units-1.json` stands by itself under CC BY-SA 2.0, with that licence and the credit at its head. It says in which province a point lies; it is never drawn, because its lines come from OpenStreetMap (section 5). It is never joined with the districts (TUR ADM2, ODbL) in one file. That a place lies in a province is a fact and goes into its record.

## 4. The land

### 4.1 The model

Egypt's map, which is live. Its tools are the pattern: `/Volumes/country-build/reference/egypt-museum/tools/maps/` (`build_basemap.py`, `geodata.py`, `build_geo.py`, `build_placemap.py`, 2,676 lines with the small ones) and its document `docs/engineering/07-maps.md`. What they do for Egypt alone (the Nile, 27 governorates, latitude 22) becomes a setting or goes.

- Web Mercator; tiles of 512 × 512 pixels; WebP, quality 80; PMTiles version 3. Two archives, one for each theme.
- Layers from below: relief; scrub; cultivated land; wetland; built land; rivers and canals; water; shore. **No name, no border, no road, no point.** Egypt's step 7, the border, is left out for the eight museums: their law says that borders are overlays, off at first.
- The land abroad is drawn as flat land without relief, from Natural Earth. The map fades to the background of the page at the edge of its frame.
- The colours are the museum's own, and they are decided (E30).

**`site/map-styles.json`.** The file of each museum is `/Volumes/country-build/work/design/map-styles/<country>.json`, copied letter by letter. Nobody changes a value in a map order. It has three keys: `about` (a sentence), `light` and `dark`. Each theme has these keys, all of them and no other:

| Key | Form | What it colours |
|---|---|---|
| `background` | colour | the page's own ground, into which the map fades |
| `land` | `{ "shadow", "flat", "light" }`, three colours | bare land: the slope away from the light, level ground, the slope to the light |
| `cultivated` | the same | crops |
| `scrub`, `scrub_strength` | colour; number | trees, shrubs and grass, laid over the land with this strength |
| `built`, `built_strength` | colour; number | towns, the same way |
| `wetland` | colour | wetland and mangroves |
| `water_shallow`, `water_deep` | colours | water at the shore and in lakes; water far from the shore |
| `river_line`, `canal_line` | colours | the lines of rivers and canals |
| `coast_line`, `coast_strength` | colour; number | the line of the shore |
| `relief_on_cultivated` | number | how much of the shading shows on crops |
| `point` | colour | a place on the moving map. It is not in the picture: the reader draws it |

A colour is `#` and six hexadecimal digits. A strength is a number from 0 to 1. **There is no key for a border**, and a tool that finds one stops.

**The check `map-styles`** (`tools/check/map-styles.ts`, order E-09, in the set `sources` of `museum check`). `mapStyleFaults(styles, design)` is pure, and `inputs.ts` calls it too, so that no archive is drawn in wrong colours. Without `site/map-styles.json` the check passes with the note "the museum has no map yet". It fails when, in one of the two themes:

1. a key is missing, or a key is there that the table does not have. A key with "border" or "boundary" in its name gets a sentence of its own: "no border is drawn (E30)";
2. a colour or a strength does not have its form;
3. `background` is not the `ground` of the surface named `ground` in `site/design.json` (capitals do not count);
4. `point` is no colour of the museum: it must be in `text` or `ui` of the surface `ground`, or be the `ground` of the third surface;
5. the contrast of `point` (WCAG 2.2, `ratio()` and `hex()` of `tools/check/contrast.ts`) is below 3 against one of these twelve: the three colours of `land`, the three of `cultivated`, `scrub`, `built`, `wetland`, `water_shallow`, `water_deep`, `background`. The lines are not in the list: a point has a ring of 2 px in the ground, which parts it from a line under it;
6. two colours are too near to each other (CIE76, `cie76()` of `tools/lib/colour.ts`):

| Pair | At least |
|---|---|
| `river_line` and `land.flat`; `river_line` and `cultivated.flat` | 8 |
| `water_deep` and `land.flat`; `water_shallow` and `cultivated.flat`; `water_deep` and `background` | 8 |
| `built` and `land.flat` | 8 |
| `cultivated.flat` and `land.flat` | 6 |

`land.flat` and `background` have no least distance. The arithmetic is that of `/Volumes/country-build/work/design/map-styles-check.py`. The eight files pass: the weakest point has 3.06 (Syria by day, on `water_shallow`), the nearest pair 7.3 (`cultivated.flat` and `land.flat`).
Every message names the theme, the key, the two values and the number.

**The test museum** has made-up colours. `fixture/site/map-styles.json` is this, letter by letter; of E-09 and E-15 the first one to come writes it:

```json
{ "about": "The colours of the made-up land of Testland, in both themes.",
  "light": { "background": "#ffffff", "land": {"shadow": "#c8c8c8", "flat": "#e6e6e6", "light": "#fafafa"}, "cultivated": {"shadow": "#b4cdb4", "flat": "#cde1cd", "light": "#e1f0e1"}, "scrub": "#d7dcc8", "scrub_strength": 0.4, "built": "#c8aa96", "built_strength": 0.8, "wetland": "#afd2cd", "water_shallow": "#91b4dc", "water_deep": "#b9cdeb", "river_line": "#6e96c8", "canal_line": "#91b4dc", "coast_line": "#555555", "coast_strength": 0.5, "relief_on_cultivated": 0.5, "point": "#1a1a1a" },
  "dark": { "background": "#16181c", "land": {"shadow": "#101216", "flat": "#2a2d33", "light": "#444850"}, "cultivated": {"shadow": "#1c2e1e", "flat": "#263f29", "light": "#345538"}, "scrub": "#30342a", "scrub_strength": 0.4, "built": "#54402f", "built_strength": 0.8, "wetland": "#1e4642", "water_shallow": "#234b82", "water_deep": "#162f5a", "river_line": "#3764aa", "canal_line": "#234b82", "coast_line": "#8c8c8c", "coast_strength": 0.5, "relief_on_cultivated": 0.5, "point": "#ececec" } }
```

### 4.2 Zooms

- **Zooms 4 to 10** for the whole frame.
- **Zooms 11 and 12** only where people live. Egypt draws them where crops, trees and built land cover 0.4% of a tile. In Indonesia trees cover nearly everything, so that rule would draw every tile. The rule here: crops (40) and built land (50) only, **and** the tile touches the country, and at most `detail_tiles` tiles; when there are more, those with the most built land come first.
- No zoom 13 or more. The heights have 30 m; a finer map would be invented.

### 4.3 How many tiles, and what they cost

Computed from the boxes of section 2.5. The first three rows are exact for that box: they are counted, not estimated; how many tiles of zooms 11 and 12 are **drawn** is an **estimate** with Egypt's shares (10.4% and 6.9% of the tiles of its frame). The sizes are an estimate from Egypt's bytes per tile (30.4 and 55.2 million bytes for 5,711 tiles).

| | Turkey | Iraq | Syria | Indonesia |
|---|---|---|---|---|
| tiles, zooms 4–10 | 2,021 | 1,290 | 557 | 9,416 |
| the same, with an edge of 2° and 1.5° | 3,353 | 2,256 | 1,352 | 11,778 |
| all tiles of zooms 11 and 12 | 27,454 | 17,346 | 7,430 | 134,925 |
| tiles of one archive, estimated | 4,100 | 2,600 | 1,100 | 19,700 |
| size of the two archives, million bytes | 22 and 40 | 14 and 25 | 6 and 11 | 105 and 191 |
| **Class A operations to upload both** | 2 | 2 | 2 | 14 |

A file up to 64 MiB is one Class A operation; a larger one is `ceil(size / 32 MiB) + 2`. **The number of tiles does not cost writes; the size of the archive does.** UAT and production are two uploads: 40 operations for all four museums, of about one million a month for the whole family. The build prints the number for each of the other four.
A PUT that fails its condition still counts as an operation. So the upload is asked for once, by the founder, after the list was checked.

The other four, counted the same way; their sizes were not estimated:

| | Pakistan | Yemen | Sudan | Algeria |
|---|---|---|---|---|
| tiles, zooms 4–10 | 3,177 | 1,190 | 2,860 | 5,057 |
| the same, with an edge of 2° and 1.5° | 4,783 | 2,109 | 4,322 | 6,914 |
| all tiles of zooms 11 and 12 | 45,455 | 16,481 | 40,474 | 72,119 |

**Never upload tiles as single files.** Indonesia's would cost about 39,000 operations for each bucket.

An archive never changes under its name. A new build has a new name: `light-<yyyymmdd>.pmtiles` and `dark-<yyyymmdd>.pmtiles`, with the day of the build. The first word is always `light` or `dark`, never the museum's own name of a theme: the reader finds the theme by it. The old one stays in the bucket until a person deletes it.

Time: Egypt's build took about 29 minutes with four processes. For Indonesia nothing was measured.

## 5. Borders and disputed land

1. **The land and the locator have no border line.** The locator shows the coast and the rivers, and never the shape of the country (E30). No setting changes that.
2. **A border is an overlay**, off at first, with its source and its date in its name: "Governorates of Syria, 2017, United Nations". The page is whole without it. **The year of the shapes stands on the map**, beside the name of the overlay and in the legend: Iraq's of 2022 has Halabja inside Al-Sulaimaniyah.
3. **Only a border that the museum's frames allow, from a source that may draw one.** OpenStreetMap may not: it draws who controls the ground. So the tools stop at an overlay whose shapes come from OpenStreetMap; in section 2.4 these are TUR ADM1 and ADM2, SYR ADM0, IDN ADM0 and ADM1. Such a file serves one purpose alone, the test whether a point lies in a unit, and its lines are never drawn. `ingest/maps.json` has one row for each overlay, and each row names the section of `docs/engineering/05-editorial-frames.md` that allows it. Without that, the build stops.
4. The note stands beside the map as text, not in the picture, and is the same as on the pages.

**Overlays: none by default.** Each museum's map order takes its layers from its `03-information-architecture.md`. What the documents of four museums ask for (read on 26 December 2026). For Pakistan, Yemen, Sudan and Algeria the museum's own map order says it; where their documents speak of a drawn line of control or of contested land, the sentence stands and no line is drawn (E30):

| Museum | Section | The map shows | Lines that a visitor may turn on | Note |
|---|---|---|---|---|
| Turkey | 2.22 | relief, rivers and coast; the places of one level; each region with a still map | borders, off at first; "each one names its source and date" | on a contested subject, the note of its page |
| Iraq | 2.22 | cities, tells and monuments; the list by the five parts, each with a small map | borders, off at first; each with source and date | disputed territories; block 5, on mass graves and sites |
| Syria | 2.23 | the drawing of the country; the places of the five lands, one file of points for each land | boundaries, off; each with source and date | the Golan, on every map, as text beside it and linked |
| Indonesia | 2.31 | the places by island group; seven still maps; seas and straits | "none at first. A visitor may turn boundaries on"; source and date | Papua, when Papua is in view |

So all four ask for one kind of overlay: the borders of today with a source and a date. **None asks for the lines of routes, for the secondary roads, or for the borders of a former state.** Those are built only when a museum's document asks for them.
In Indonesia "a point under a frame has a name and no picture".

The sentences below come from `05-editorial-frames.md` and `03-information-architecture.md` of each museum, and from `RULINGS-REVIEW-1.md` (point N3, for Papua). For Indonesia both were read in `/Volumes/country-build/work/concepts/indonesia/`. The builder copies a sentence from the museum's file of that day, not from this table.

| Museum | Place | What the museum's documents say | What the tools do |
|---|---|---|---|
| Syria | the Golan | on every map: "The Golan, which Israel has held since June 1967. The UN's term is “the occupied Syrian Golan”." | the note on every map. Overlays only from ADM1 to ADM3 (United Nations). SYR ADM0 is **never** used: it cuts the Golan off without a word |
| Syria, Turkey | Hatay | "the Sanjak of Alexandretta, today's Hatay in Turkey"; in Turkey "the Sanjak of Alexandretta, today's Hatay" | an overlay of the years before 1939 needs a source of its own; none is in the harvest |
| Turkey | Cyprus | outside the museum's borders | land abroad, no overlay |
| Iraq | "the territories that the constitution calls disputed" | that wording | no line around them: no file in the harvest has one |
| Iraq | mass graves, damaged sites | "This map does not show the places of mass graves. It leaves out details that could put a damaged or unguarded site at risk." | such points are dropped before a file is written, and counted; the sentence stands on the map |
| Indonesia | Papua | every map of Papua carries, and nothing more: "How this land became part of Indonesia is told on its own page, with the account of each side and the documents of the United Nations." | that sentence. It becomes a link when that page exists. No line around Papua, no word about its status |
| Indonesia | East Timor | on a map of East Timor: "the years of Indonesian rule, 1975 to 1999". It is told to 2002 and no further | outside in every file of today. It is land abroad, without an overlay |

5. Every still map and every list works **without scripts**. The atlas without scripts is the list of the areas, each with its still map.

## 6. What the tools write

| File | In git | Holds |
|---|---|---|
| `<out>/light-<yyyymmdd>.pmtiles`, `<out>/dark-<yyyymmdd>.pmtiles` | no; files of the release `media-packs` (section 6b) | the land; the credit in its metadata |
| `derived/tiles/tiles.json` | yes. **This path and no other**, in every museum, every tool and every order | the list of the archives, below |
| `site/static/map-<country>.svg` | yes, at most 40,000 bytes | the locator: coast, rivers, the frame. A page draws only its own point |
| `schema/geo/units-<level>.json` | yes, below 900 KB | the shapes of the units, made simpler by about 120 m, neighbours with one common line; `source`, `licence`, `credit`, `year` at the head |
| `schema/geo/water.json` | yes | the large rivers and lakes; ODbL when they come from OSM |
| `derived/geo/overlays/<name>.json` | yes | one overlay, with `source`, `licence`, `credit`, `date`, `note`, `frame`, and `lines`: GeoJSON of the type MultiLineString, longitude first, four decimals, at most 500,000 bytes for the file |

**The list of the archives.** `node tools/maps/tile-list.mjs --from <folder>` writes it (the tool exists; E-09 adds `credit`):

```json
{ "v": 1, "credit": "Relief: produced using … Seas and land abroad: made with Natural Earth.",
  "archives": [ { "name": "dark-20261227.pmtiles", "sha256": "<64 hex digits>", "bytes": 11000000 },
                { "name": "light-20261227.pmtiles", "sha256": "<64 hex digits>", "bytes": 6000000 } ] }
```

`credit` is the full line of section 3.2. The tool reads it from the key `attribution` in the metadata of each archive. It stops when one has none, or when two archives have two lines. The publisher reads `archives` alone. There is exactly one archive that begins with `light-` and one that begins with `dark-`.

They write **no records**. The sources (`source/copernicus-dem`, `source/esa-worldcover`, `source/openstreetmap`, `source/natural-earth`, `source/geoboundaries`) stand in the museum's `schema/sources.json`, written by hand with the credits of section 3.

Joins: a shape is joined to a place record by an identifier only. geoBoundaries has none that the museums use, so `ingest/maps.json` holds the pairs `{ "shape": "Al-Sulaimaniyah", "place": "place/…" }`, made by a person or proposed by a tool and read by a person. The test: the point of the place lies in the shape. The name of a shape is never printed; the label of the place is.

A date on a map: the year of the data, as the file gives it. A file without a year is not used for an overlay.

## 6a. The moving map: the element, the index, the points

Decision E30; order E-15 builds it. The engine gives the behaviour. The museum gives the page, the still map, the lists, the words, the shapes and the colours.

**What the museum calls.** Its template of the page `/map/` calls one function of the kit, `site/kit/atlas.ts`:

```ts
export type MapCut = { file: string; group: string; step: 1 | 2 | 3; rank: number };
export type MapOptions = {
  still: Raw;                                             // the still map: a picture or a drawing with its own text for people who do not see it
  lists: Raw;                                             // the museum's lists of its places, whole, as links
  groups: readonly { id: string; label: string }[];       // in the order of the switches
  cut: (r: R) => MapCut | null;                           // null: no point, the place stands in the lists alone
  address?: string;                                       // a file of site/scripts/ that reads the museum's own form of an address
};
export type MapParts = { part: Raw; scripts: Raw; styles: readonly string[]; moving: boolean };
export function mapPart(ctx: Ctx, o: MapOptions): MapParts;
```

`part` goes into `<main>`, `scripts` to the end of `<body>`, `styles` into the `styles` of `head()`. The kit writes the index, the points, the lines of the overlays and the scripts itself, through `ctx.out`.

**A museum without `derived/tiles/tiles.json` is whole and green.** Then `part` holds the still map, the lists and the notes, `scripts` and `styles` are empty, `moving` is false, and no file of the moving map is in the build. The template needs no second way.

**The index**, `/map/index.json`:

```json
{ "v": 1, "frame": [35.5, 32.2, 42.5, 37.4],
  "tiles": { "light": "/tiles/light-20261227.pmtiles", "dark": "/tiles/dark-20261227.pmtiles" },
  "first": "/map/first.json",
  "files": [ { "file": "/map/coast.json", "box": [35.7, 34.6, 36.4, 35.9], "group": "coast" } ],
  "groups": [ { "id": "coast", "label": "The coast" } ],
  "notes": [ "…" ], "credits": "…" }
```

| Key | Where it comes from |
|---|---|
| `frame` | `map.frame` of `museum.json`: west, south, east, north. The first view shows it whole |
| `tiles` | `derived/tiles/tiles.json`: the archive that begins with `light-`, and the one with `dark-` |
| `first` | the points of step 1, of all groups. It is loaded at once |
| `files` | the points of steps 2 and 3. `box` holds all points of the file. All points of one file have one group |
| `groups` | the option `groups`. A group without a point is left out |
| `notes` | `notes` of `ingest/maps.json`. The first is the museum's sentence on borders |
| `credits` | `credit` of `derived/tiles/tiles.json`, and the credit of each overlay of the page |

**A point** is one row of a file: `[lat, lon, id, name, group, step, rank, own, lang]`.

| Place | Value |
|---|---|
| `lat`, `lon` | four decimals |
| `id` | the address of the record's page without its first and its last slash: `place/konya`. For a class that the museum shows at another address (`standsFor`) it is that address |
| `name` | the label of the record |
| `group` | an id of `groups` |
| `step` | 1: seen at every zoom. 2: from zoom 8. 3: from zoom 11 |
| `rank` | 0 to 99: whose name is written first |
| `own`, `lang` | the name in its own script and its language, both from one row of `names`; or `null` and `null` |

- **Which records.** Places and monuments that have a page in this build (`ctx.records`). The position must be sure: `geop` is `exact`, and the record has none of the flags `rough-position`, `doubtful-position` and `snapped`. A record without `geop` is no point.
- Nothing of `no_points` of `ingest/maps.json` becomes a point. A row is `kind:<kind>` or `flag:<flag>`.
- What is left out is counted by its reason in the report of the build, as a number, never as a list of places.
- **The museum cuts.** `cut` names the file, the group, the step and the rank of each record: Turkey by level and region, Syria by land. The name of a file has small letters, digits and dashes; `index` and `first` are taken.
- **No file is above 100,000 bytes.** The kit stops, names the file and its size, and the museum cuts finer. For `first`: give fewer places step 1. A row has about 90 bytes, so a file holds about 1,000 places.
- Two builds give the same bytes: files by name, rows by rank and then by `id`.

**The address of a view:** `#<zoom>/<lat>/<lon>`, for example `#8/34.5522/38.2695`. The zoom is that of Leaflet, so one address shows the same ground on every screen. The script writes it only after the visitor has moved the map, and it writes no entry into the history. The museum's own form is read by the file that `address` names. It exports one pure function that asks no network:

```js
/** `hash` without "#". null: this is no form of mine. */
export function readAddress(hash, index) { return { group: 'coast' }; }   // or { view: [8, 34.5522, 38.2695] }, or both
```

`group` switches the other groups off. While one group alone is on, its files are loaded and its steps 1 and 2 are seen at every zoom. A form behind `?` is not possible: it would reach the server.

**The words** are strings of the engine that a museum says in its own way in `site/strings/en.json`: `map.label`, `map.wait`, `map.off`, `map.part-off`, `map.count`, `map.count-most`, `map.none`, `map.groups`, `map.lines`, `map.list`, `map.to-list`, `map.close`, `map.credit`, `map.in`, `map.out`, `map.north`, `map.south`, `map.west`, `map.east`, `map.whole`.

**The three states** (`data-fills="map"`, service `map` in `site/check-pages.json`): the places are there; this view holds none (`map.none`); the map did not load, and the still map stays (`map.off`).

**Look.** The museum's sheet gives four custom properties to `.map-part`: `--map-text` (names and lines of the overlays), `--map-face` (the interface face), `--map-size` (the size of the names, at least 12 px) and `--map-room` (the height of the map). The colours of the points and of the ring come from `site/map-styles.json`, so they cannot differ from the land.

**What the museum promises.** `site/promises.json` says what the smoke test of a deploy asks for (`tools/deploy/smoke-parts.mjs` reads it for `smoke.mjs`). When the moving map stands, the key `atlas` has exactly this form, with these two keys:

```json
"atlas": { "page": "/map/", "index": "/map/index.json" }
```

- The archives are not named there: the test takes them from `derived/tiles/tiles.json`. It asks for the page, the index, `first` and the first of `files`, and by a range request for the first 16,384 and the last 1,024 bytes of **every** archive of the list.
- **`"atlas": false` means that nobody asks.** With it, a deploy is green although the map does not load. So the pull request that brings `derived/tiles/tiles.json` sets `atlas` too, and the check `map` fails when only one of the two is there.
- **`/search/map.json` goes out of `search`** in the pull request with which the museum stops writing that file. Else the smoke test asks for a file that is not there, and the deploy is red after it was published. A museum that still writes the file for something else keeps the line.
- `about` of the file is a sentence for people. Where it says that the museum has no atlas, it is corrected in the same pull request.
- A museum without a land keeps `"atlas": false`.

## 6b. How the archives reach the visitor

The archives are not in git. They travel as the packs of the pictures do: as files of the release `media-packs` of the museum's own repository, from there into the bucket.

| Step | Who | What |
|---|---|---|
| 1 | the builder | builds into the folder that the order names, `/Volumes/country-build/work/maps/<country>/tiles/`; writes `derived/tiles/tiles.json` from that folder; its pull request is merged |
| 2 | the builder | runs `node .engine/tools/maps/release-tiles.mjs --from <folder>`. The tool compares the files with the list, and prints the commands of step 3 with the names filled in. It uploads nothing. The output goes into the hand-back |
| 3 | **the founder** | attaches the two files to the release, and publishes the release when it is still a draft (`docs/runbook.md`, step 4) |
| 4 | anybody | `node .engine/tools/maps/release-tiles.mjs --check`: the public release holds both files, with the bytes and the hash of the list. It reads only |
| 5 | **the founder** | starts the workflow Media, four runs (`docs/runbook.md`, step 5). `publish-tiles.mjs` takes each file from the release, checks its hash and uploads it to `<slug>/tiles/<name>` |
| 6 | the founder | starts the deploy. It stops when an archive of the list is not in the bucket |

- **A file that is attached to a public release is public at once.** So step 3 is an upload and a publication, and nobody but the founder does it.
- A name never means other bytes. A changed land gets a new day in its name. Nobody replaces a file of the release.
- `tile-list.mjs` and `publish-tiles.mjs` exist. `release-tiles.mjs` does not: before E-15 no tool stood between the folder and the release. E-15 builds it.
- **A museum without a land** has no `tiles.json` and says `"atlas": false` in `site/promises.json`. The step for the tiles then prints one line, asks the bucket nothing and ends well, in Media and in both deploys. A museum without the list whose promise is anything else stops there.

## 7. What is left out, and why

- Every file that the licence reader holds. The tools ask `classOfLine` for each manifest line that they read, and stop with the list of what is held. No tool has its own idea of a licence.
- A withdrawn line, and a file whose hash is not that of its line.
- Names from OpenStreetMap and geoBoundaries: labels come from the museum's records, which passed the hard block and the name guard. **The hard block also reads the credits, sources and addresses that a file of the tools holds, at the door.**
- Bases, checkpoints, front lines, camps, and who holds a town today.
- Pictures of satellites, and every scan of a printed map (section 1).

## 7a. The scans of printed maps (`pcl-maps`): the series of the United States are accepted

1,233 scans of the University of Texas Libraries (Perry-Castañeda Library): 1,227 of the class `pd` or `us-gov`, and 6 of Iraq that are `read-only`. The library's own statement is **the same for every series**: "Most of the maps scanned by the University of Texas Libraries … are in the public domain". *Most* is no licence for one map. So the maker decides.

**Decided by the founder on 26 December 2026.** The series that agencies of the United States government made are accepted as public domain, as works of that government (`us-gov`). The series `historical`, and everything else, stays held until a person has looked at the sheet.

**The guard.** The tool reads the *maker's part* of the line: what stands after "credit 'University of Texas Libraries')". A line is accepted when **all five** are true:

1. Its class is `us-gov`, and its folder is not `historical`.
2. The maker's part has the word "Producer:".
3. After "Producer:" stands one of these names: "Army Map Service", "Defense Mapping Agency", "National Imagery and Mapping Agency", "National Geospatial-Intelligence Agency", "Central Intelligence Agency", "Director of Central Intelligence", "CIA" (as a word of its own), "Department of State", "Department of Defense", "U.S. Air Force". These are all the agencies in the lines of the four museums. No file name gives one, so the file name is not read.
4. The maker's part does not have the words "reproduced by". There the United States printed the sheet again, and another survey made it.
5. Its folder is not one of these three: `turkey-200k-k511` (Series K511, made by the British War Office), `turkey-800k` (Series K300, the same), `imw-1m` (the International Map of the World; no line names an agency as its maker). The folder is closed as a whole, because two museums describe the same sheets of `turkey-800k` in two ways: Syria's lines name the War Office, Turkey's name the Army Map Service.

Anything else is held, with the first test that failed as the reason.

| Museum | Accepted | Held | Of these held: `historical` | another maker, or none named | `read-only` |
|---|---|---|---|---|---|
| Turkey | 62 | 120 | 43 | 77 (`turkey-200k-k511` 60, `imw-1m` 10, `turkey-800k` 7) | 0 |
| Iraq | 145 | 23 | 23 | 0 | 6 |
| Syria | 75 | 26 | 22 | 4 (`turkey-800k` 3, `imw-1m` 1) | 0 |
| Indonesia | 763 | 13 | 13 | 0 | 0 |
| Together | 1,045 | 182 | 101 | 81 | 6 |

**What the accepted lines say about older surveys.** 747 lines of Indonesia name the Army Map Service as the maker and add that "many AMS sheets of the 1940s are reproductions of Dutch Topografische Dienst surveys"; they do not say which sheets. Iraq's 41 lines of `iraq-iran-253k-k501` name the Army Map Service and add "compiled from Survey of India and War Office sheets". They pass, because the maker that they name is the agency. The credit of such a map keeps these words.

An accepted map goes through `media`, never into the land. The engine's licence reader still holds all 1,227, because it stops at the words "not marked as copyrighted" in the library's statement: E-09, step 12, gives it this guard. For the 182 held scans E-09 writes `docs/work-orders/notes/pcl-maps-by-series.md`: each series with one example, the maker and the year where the lines have them, the reason, and the library's statement word for word.

| Series (folder under `maps/pcl/`) | Turkey | Iraq | Syria | Indonesia | Class in the lines | |
|---|---|---|---|---|---|---|
| `country` | 41 | 66 | 26 | 16 | `us-gov` | accepted |
| `historical` | 43 | 29 | 22 | 13 | `pd`; 3 of Indonesia `us-gov`; 6 of Iraq `read-only` | held |
| `city` | 0 | 5 | 2 | 0 | `us-gov` | accepted |
| `turkey-200k-k511` | 60 | 0 | 0 | 0 | `us-gov` | held |
| `iraq-iran-253k-k501` | 6 | 41 | 0 | 0 | `us-gov` | accepted |
| `iraq-jog-250k`, `syria-jog-250k` | 0 | 29 | 10 | 0 | `us-gov` | accepted |
| `syria-200k-k521` | 3 | 0 | 13 | 0 | `us-gov` | accepted |
| `sw-asia-250k-k502` | 0 | 4 | 10 | 0 | `us-gov` | accepted |
| `turkey-800k` | 7 | 0 | 3 | 0 | `us-gov` | held |
| `levant-500k-k421` | 0 | 0 | 7 | 0 | `us-gov` | accepted |
| `imw-1m` | 10 | 0 | 1 | 0 | `us-gov` | held |
| `onc-1m` | 0 | 0 | 1 | 0 | `us-gov` | accepted |
| `mediterranee-orientale-2m` | 4 | 0 | 2 | 0 | `us-gov` | accepted |
| `caucasia-253k-n561`, `europe-500k`, `tpc-500k` | 8 | 0 | 4 | 0 | `us-gov` | accepted |
| `ams-java_and_madura`, `…_100k` | 0 | 0 | 0 | 245 | `us-gov` | accepted |
| `ams-indonesia`, `ams-east_indies` | 0 | 0 | 0 | 200 | `us-gov` | accepted |
| `ams-sumatra`, `…_750k` | 0 | 0 | 0 | 73 | `us-gov` | accepted |
| `ams-borneo`, `…_250k`, `ams-southeastern_borneo`, `…_100k` | 0 | 0 | 0 | 119 | `us-gov` | accepted |
| `ams-new_guinea`, `…_500k` | 0 | 0 | 0 | 101 | `us-gov` | accepted |
| `ams-celebes` | 0 | 0 | 0 | 9 | `us-gov` | accepted |

## 8. A worked example

Syria, the frame of the thin slice, Palmyra (34.5522 N, 38.2695 E, Pleiades 668331).

The manifest line of the heights under it has this form (this one is from Iraq, `N29 E043`):

```json
{"source":"copernicus-dem-glo30","source_id":"Copernicus_DSM_COG_10_N29_00_E043_00_DEM","local_path":"land/copernicus-dem-glo30/Copernicus_DSM_COG_10_N29_00_E043_00_DEM.tif","license":"Copernicus DEM GLO-30 licence (free of charge, worldwide, any use incl. commercial and derivatives; required credit: '© DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved'); copy on the AWS Open Data Registry bucket copernicus-dem-30m","license_class":"copernicus","file_size_bytes":37827489,"timestamp_utc":"2026-12-26T07:15:35Z","kind":"file"}
```

Palmyra lies in the squares `N34 E038` (heights) and `N33 E036` (land cover, 33 to 36 N, 36 to 39 E). With the engine of today, and the 45 squares of the edge, the build stops:

```
held: 79 files of the Copernicus heights: the class is "copernicus", and the statement closes the work
nothing was written
```

With the rule of section 3.0 this line goes, and the plan for Syria is:

```json
{"v":1,"country":"syria","frame":[33.5,30.7,44.5,38.9],"zooms":[4,12],
 "tiles":{"z4_10":1352,"z11_12":"by the land cover, at most detail_tiles"},
 "archives":["dark-20261227.pmtiles","light-20261227.pmtiles"],
 "class_a_operations":2,
 "note":"The Golan, which Israel has held since June 1967. The UN's term is “the occupied Syrian Golan”."}
```

One overlay, `derived/geo/overlays/governorates-2017.json` (two points stand here for its lines):

```json
{"v":1,"name":"Governorates of Syria, 2017","date":2017,"on":false,
 "source":"geoBoundaries SYR ADM1: United Nations Cartographic Section and OCHA","licence":"CC BY 3.0 IGO",
 "credit":"geoBoundaries; United Nations Cartographic Section and OCHA; CC BY 3.0 IGO","frame":"05-editorial-frames.md, the Golan",
 "note":"The Golan, which Israel has held since June 1967. The UN's term is “the occupied Syrian Golan”.",
 "shapes":14,"lines":{"type":"MultiLineString","coordinates":[[[36.1234,33.1234],[36.2345,33.2345]]]}}
```

## 9. Settings: `ingest/maps.json`

| Key | Default | Meaning |
|---|---|---|
| `frame` | `map.frame` of `museum.json` with an edge of 2° and 1.5° | west, south, east, north |
| `zooms` | `[4, 12]` | first and last |
| `detail_tiles` | 6,000 | the most tiles of zooms 11 and 12 |
| `osm` | none | `{ "path", "sha256", "planet" }`: the copy of the extract on the Mac's own disk (section 2.5), its hash, and the day of the planet file, `"2026-12-21"` |
| `units` | `[]` | the files of shapes that become `schema/geo/units-…` |
| `pairs` | `{}` | shape and place |
| `overlays` | `[]` | `{ "name", "from", "date", "frame", "asked_in", "note" }`; `asked_in` is the section of the museum's `03-information-architecture.md` |
| `notes` | `[]` | sentences for every map, plain text. The first is the museum's sentence on borders. The build of a museum with archives stops without one |
| `no_points` | `[]` | kinds and flags of records whose point is never given to a map: `["kind:cemetery", "flag:human-remains"]` |

An unknown key stops the tools. The build of the site reads three of these keys, `notes`, `no_points` and `overlays`, and none of the others.

## 10. The report

`<work>/report.json` and a table on the screen: files used and held, by source; squares without a file, with "sea" or "abroad"; squares of 90 m; tiles and bytes by zoom; Class A operations of an upload; the credit line; overlays with source and date; points that were dropped, as a number and never as a list of places.

## 11. What differs

| | Turkey | Iraq | Syria | Indonesia |
|---|---|---|---|---|
| Folder of the heights | `datasets/elevation/…` | `land/…` | `land/…` | `land/…` |
| Squares of 90 m | 9 | 4 | none | none so far |
| Folder of the land cover | `datasets/landcover/…` | `land/esa-worldcover-2021/` | the same | the same |
| Shapes pass today | yes | yes | yes | yes |
| Archive below 64 MiB | yes | yes | yes | no |
| Crosses the equator | no | no | no | yes: test names with S |
| What the land shows best | relief | rivers | relief, steppe | coast and islands |
| Note on every map | – | mass graves and sites at risk | the Golan | Papua, on its maps |

Do not build a land for Egypt or Morocco: they have their own.

## 12. Open points

Only what waits for somebody else. Everything else is decided above.

1. **Waits for the ground work: the manifest line of the extract for Sudan and for Algeria.** The extracts are there (section 2.5). The lines come when the raw folders of the two countries exist. Without a line the ledger cannot say which planet a map rests on, so `inputs.ts` stops for these two, and names the line that is missing.

Closed on 27 December 2026: the ten extracts are whole, and six of the eight museums have their line.

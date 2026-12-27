# Contract: routes

Importer: `tools/ingest/routes.ts`. In `ingest/order.json`: `{ "name": "routes", "run": "routes", "stage": "routes" }`.

It makes `route` records: a road with its stops in order. Each stop is a place of the museum, or a named point.

All counts were measured on 26 December 2026. The harvest was still growing.

**Words.** *Itiner-e* is an open atlas of the roads of the Roman Empire. A *segment* is one piece of a road, from one point to the next. *Pleiades* is a list of ancient
places with a number for each. *al-Thurayya* is a list of places and roads of the early Islamic world.

**The most important fact.** The harvest has routes for the Roman roads of Turkey and Syria, and segments without names for the early Islamic world. It has **nothing** for caravans, pilgrims, spices, railways or the sea of Indonesia. Those routes are written by hand from cited sources (section 6).

The lead's rulings of 26 December 2026 are in the sections. Section 12 holds only what waits for somebody else.

## 1. The manifest lines that it reads

| `source` | `kind` | Turkey | Iraq | Syria | Indonesia | Class | Use |
|---|---|---|---|---|---|---|---|
| `itiner-e` | data files | 3 (2,565 segments) | 3 (23) | 3 (604) | 0 | `cc-by` | main roads: records. Secondary roads: a layer of the map |
| `al-thurayya` | `file` | 1 archive | 1 | 1 | 0 | `cc-by` | **held**: its roads and its names |
| `awmc` | `file` | 1 archive (3,166 lines of roads) | 1 | 1 | 0 | `odbl` | **not read**: 3,049 lines have no name. Data for a map at most |
| `pleiades` | `file` | 4 | 4 | 4 | 0 | `cc-by` | not read here. The step `places` gives the numbers |

Of Iraq's 23 segments none lies in Iraq. Of Turkey's, 2,359 lie in the country; of Syria's, 294.

## 2. The shape of the files

### 2.1 Itiner-e: `datasets/itiner-e/route-segments-<country>.ndjson`

One segment on each line. `route-segments-<country>.geojson` has the same segments; `_filter.json` says how they were chosen. Neither is read.

| Field | Example | Missing or other |
|---|---|---|
| `id`, `properties._id` | 23629 | – |
| `properties.name` | "Palmyra-Soura" | never empty. It is the name of the **road**; several segments share it. Rarely it names no two ends: "Cassius Mons", "Golan Road", "Byzantium ferry" |
| `properties.type` | "Main Road", "Secondary Road", "Sea Lane", "River" | – |
| `properties.lowerDate`, `upperDate`, `lowerDateError`, `upperDateError` | 0 | **0 means "no value"**, not a year |
| `properties.constructionPeriod` | "Vespasian (75 CE)", "Tetrarchy (293-305 CE)", "Augustus (6 BCE)", "Manius Aquilius (129-126 BCE)" | `null` often. Filled in 1,030 segments of Turkey, 180 of Syria. Every value of the roads that become records has this form |
| `properties.segmentCertainty` | "Conjectured" 2,211 / 394; "Certain" 315 / 160; "Hypothetical" 39 / 50 (Turkey / Syria) | – |
| `properties.itinerary` | "Tabula Peutingeriana" | `null` often |
| `properties.bibliography` | "Poidebard 1934, Bauzou 1989, Konrad 1999"; "TIB 4, RRMAM 3.2" | short names. The full titles are not in the file |
| `properties.author` | "Adam Pažout" | who drew the segment |
| `properties._lengthInKm` | 91.82924227370228 | – |
| `properties.description`, `extraProperties` | `null` | not read |
| `geometry` | a `LineString`, `[longitude, latitude]` | – |
| `pleiadesPlaces[]` | `{ "id": 668331, "properties": { "name": "Palmyra", … }, "geometry": { "type": "Point", "coordinates": [38.2695, 34.5522] } }` | names with "/", with "?", or "Untitled" |
| `in_country` | `true` | the ground work's test |

The segments of one road do **not** stand in order: the four of Palmyra-Soura stand as 23629, 23630, 23631, 23632, and the third lies between the first and the second.

### 2.2 al-Thurayya: `places/al-thurayya/althurayya-master.tar.gz`

- `…/master/routes.json`: 2,053 segments. `{ "sToponym": "…", "eToponym": "…", "id": "CR0315_FROM438E342N_TO436E345N", "Meter": … }`. No segment has a name, a road or a date.
- `…/master/places.geojson`: 2,518 places. `cornuData` has `cornu_URI` "SAMARRA_438E342N_S", `toponym_arabic` "سامراء", `toponym_translit`, `top_type_hom`, `coord_certainty`. All ends of segments are found among them.
- `DATA-LICENSE.md` says that CC BY 4.0 "does not automatically apply to source-derived material". The lines were drawn after a printed atlas (Cornu, Brill 1983). So nothing of it is read here. The shape stands here only for the day when it is opened.

In a box around each country lie 147 places of Turkey, 289 of Iraq and 201 of Syria.

## 3. From a field to a record

### 3.1 Itiner-e: from segments to a road

1. Take the segments with the type "Main Road". Group them by `name`. **Only main roads become records.** Secondary roads are a layer of the map (section 3.5).
2. **A road belongs to the museum in whose borders of today most of its length lies.** So leave the group out when less than half of its length lies in the country (`in_country`, `_lengthInKm`), and list it with its share: the other museum has the record, and this museum links to it. When no country has half, a person gives it to the one with the most.
3. Put the segments in order: begin with the first, and always add the one whose end lies nearest to an end of the line, turned round when needed. A gap of more than 2 km: the road does not make one line. Hold it.
4. Direction: from the place that the name says first. When the stop whose name fits the first part of the name (`normName`, each half of a name with "/") lies at the end, turn the line round. When neither end fits, keep the order in which the smallest `id` comes first.
5. Collect the `pleiadesPlaces` of all segments, each once. Leave out names that begin with "Untitled". Measure from each to the nearest point of the line. Keep it when the distance is 2 km or less.
6. Order the stops by where that nearest point lies on the line.
7. Two stops with less than 2 km between them on the line are one stop: keep the one that lies nearer to the line.
8. Fewer than two stops: no record. It is counted.

Measured with this rule, before step 7:

| | Turkey | Iraq | Syria |
|---|---|---|---|
| main roads (groups) | 277 | 6 | 99 |
| less than half in the country | 19 | 6 | 44 |
| does not make one line | 8 | 0 | 2 |
| fewer than two stops | 46 | 0 | 6 |
| **records** | **204** | 0 | **47** |
| of these with a building date | 147 | 0 | 19 |
| secondary segments in the country, for the map | 1,137 | 0 | 121 |

### 3.2 The record

| Key | From | When it is missing |
|---|---|---|
| `id` | `route/<slug>`, section 4 | – |
| `kind` | `roman-road` | – |
| `label` | `name`, with a long dash between the ends, and the word "road": "Palmyra–Soura road". A name that ends with "Road" stays as it is. The museum does not change the spelling | – |
| `names` | nothing | – |
| `desc` | nothing. The sentence that ties the ancient names to the towns of today ("from Konya to Ankara") is a writer's work in each museum's routes order: 204 in Turkey, 47 in Syria | counted |
| `start` | section 3.3 | counted |
| `end` | nothing: nobody says when a road ended | – |
| `stops[]` | section 3.4 | – |
| `rel` | nothing. `stops` holds the places; the build shows the road on their pages. `in_period` comes from the date | – |
| `facts` | `length` (`"u": "km"`, whole kilometres of the line); `kind of road` ("main road"); `certainty`; `built under`; `ancient itinerary`; `literature` | the fact is absent |
| `ext` | `itiner-e`: the smallest `id` of its segments | – |
| `src` | `{ "id": "source/itiner-e", "loc": "segments 23629, 23630, 23631, 23632", "url": "https://itiner-e.org/", "at" }` | – |
| `x.segments` | the ids in the order of the line | – |
| `x.conjectured` | `true` when a segment of the road is "Conjectured" or "Hypothetical"; the page then says: "A part of this line is a scholar's reconstruction." | absent: every segment is certain |
| `imp` | 2 | – |

`certainty`: when all segments say the same, that word. Otherwise the share of each, by length: "certain 34%, conjectured 66%". It must be printed: most lines are a scholar's best guess.

`literature`: the short names as they stand, divided by ", ". They are no sources of the museum, because nobody opened these books.

### 3.3 Dates

| `constructionPeriod` | `start` |
|---|---|
| "Vespasian (75 CE)" | `{ "y": 75, "p": "year" }`, fact `built under` "Vespasian" |
| "Tetrarchy (293-305 CE)" | `{ "y": 293, "p": "circa", "note": "between 293 and 305 CE" }` |
| "Augustus (6 BCE)" | `{ "y": -6, "p": "year" }` |
| "Manius Aquilius (129-126 BCE)" | `{ "y": -129, "p": "circa", "note": "between 129 and 126 BCE" }` |
| segments with different periods (8 main roads of Turkey) | the earliest one is `start`; `note` names the others: "parts built under Hadrian (129 CE)" |
| `null` | no `start` |
| any other form | no `start`; listed |

`lowerDate` and `upperDate` are never read. The date is that of the **building of the Roman road**. A track on the same line can be older; a writer may say so with a source.

### 3.4 Stops

- A place of the museum: `{ "id": "place/palmyra", "s": 0 }`. Join by `gate.join` with `{ "name": <the name as the file has it>, "ext": { "pleiades": { "id": "668331", "line": "datasets/itiner-e/route-segments-syria.ndjson" } } }`, classes `place` and `monument`. The file holds the number beside the name, so the gate can prove it.
- No such place in the museum: a named point, `{ "t": "Helela", "geo": [34.7787, 38.733], "s": 0 }`. `geo` is `[latitude, longitude]`; the file has longitude first. For a name with "/", `t` is its first part. "Adada?" keeps its question mark: the place is doubtful.
- A name alone never joins.

### 3.5 The line on the map

The record holds **no line**: it has no key for one. A second tool, `tools/maps/route-lines.ts`, reads `x.segments` of the finished records and the harvest, and writes `derived/geo/routes.geojson` for the atlas:
one `LineString` for each segment with `route` (the id of the record), `certainty`, and at the head `source`, `licence` ("CC BY 4.0") and `credit`. The line is made simpler by at most 100 m and has five decimals. **A conjectured or hypothetical segment is drawn broken, a certain one whole**, and the legend says so.
The same file holds the secondary segments of the country as a layer without records: `"layer": "secondary"`, `name`, `certainty`, and no `route`. Nothing links to them. A map shows this layer only when the museum's map order asks for it (`contracts/maps.md`, section 5).
The page of a road works without the map: it is the list of its stops.

## 4. Kind and slug

| Source | `kind` |
|---|---|
| Itiner-e, main roads | `roman-road` |

The engine also has `pilgrim-route`, `sea-route`, `railway`, `road`, `mountain-pass-road`: for hand-made routes.

Slug: `slugify(name)`: "palmyra-soura", "iconium-ankyra". One name is one main road. `gate.registry.mint` keeps it for good with the key `itiner-e:<smallest id>`.

## 5. Joins of the route itself

The gate looks for a twin by identifier. Two roads of the same name are never one road by name alone. A route that Wikidata gives (`contracts/wikidata.md`) and one of Itiner-e are listed as "perhaps the same", when their labels fit, and stay two.

## 6. Which routes have data, and which a writer must build

**What the designs name** (read on 26 December 2026 in the concept, the journeys, the information architecture, the design system and the frames of each museum):

| Museum | The page | Routes that the documents name |
|---|---|---|
| Turkey | `/route/<slug>/`, "Its stops", in order | none by name |
| Iraq | the same, "the stops in order" | none by name. "The west and the Euphrates road" is the name of an area, not a route |
| Syria | the same, "each a place, from one end to the other" | none by name |
| Indonesia | "A sea route or a road": stops, what travelled on it, "In these voyages" | **the spice trade of the islands; the sea road of the pilgrims** |

The voyages of Indonesia are **not** routes: a voyage is an age (class `period`), and its harbours stand in the museum's own `schema/voyages.json`. `stops` belong to a route.
For Iraq, writers choose the routes in the museum's routes order and build them by hand from cited sources; for Indonesia they begin with the two that the design names.

What exists as data:

| Route | Data in the harvest | Who makes it |
|---|---|---|
| Roman roads of Anatolia and Syria | Itiner-e | this importer |
| roads between the towns of the early Islamic world (Baghdad to Samarra, Damascus to Aleppo) | al-Thurayya: distances between towns, no name of a road | held. A writer, by hand, from a cited source; not from al-Thurayya |
| caravan roads and caravanserais of the Seljuks | three studies in `zenodo` (records 6604225, 18793079 and 12635113), no route data | a writer, by hand |
| the pilgrim road to Mecca, Ottoman post roads | none | a writer, by hand |
| railways (the Baghdad and the Hejaz railway) | none | a writer, by hand |
| Indonesia: the spice trade, the sea road of the pilgrims, sailing with the monsoon | none | a writer, by hand, as routes; the harbours of the voyages separately in `schema/voyages.json` |

**A route by hand** needs no new tool. It is a list for the importer `selected` (`ingest/selected/routes.json`, `contracts/selected.md`): a record of the class `route` with `stops`, each stop with `s`. The rules for the writer: every stop has a source that names it **on this route**; the order is that of the source; a date is the date of a journey or of a building that the source gives; a line on the map is drawn only when a source has the line, else the stops are points without a line between them. No name and no distance comes from al-Thurayya.

## 7. What is left out, and why

- "Sea Lane" (302 segments of Turkey, 73 of Syria): lines that a computer drew as the cheapest way over the water, not roads that a source names. "River" (55 and 34).
- Main roads that lie mostly in another country: 19 and 44, and all 6 of Iraq. They are listed for the link to the other museum.
- Secondary roads as records. They are a layer of the map.
- al-Thurayya, roads and names.
- `awmc`: no names, and ODbL.
- Withdrawn lines; names, authors and addresses that the hard block refuses **at the door**. None was caught on 26 December 2026.
- A stop on a modern border, a camp or a battle line of today is not in these data. A museum that adds one by hand follows its editorial frames.

## 8. Worked examples

### 8.1 Palmyra to Soura (Syria)

```json
{"source":"itiner-e","local_path":"datasets/itiner-e/route-segments-syria.ndjson","license":"CC BY 4.0 (Itiner-e: the digital atlas of ancient roads, (c) 2024 Brughmans, Pazout, de Soto and Bjerregaard Vahlstrup, https://itiner-e.org/about)","license_class":"cc-by","sha256":"9b80080968cf78e37e0f57c02b906263062afea8cb50ea4ee7f7c5b008edc680","file_size_bytes":2759041,"timestamp_utc":"2026-12-26T10:34:59Z"}
```

Lines 266 to 269 of the file, shortened:

```json
{"id":23629,"properties":{"name":"Palmyra-Soura","type":"Main Road","lowerDate":0,"upperDate":0,"constructionPeriod":"Vespasian (75 CE)","segmentCertainty":"Conjectured","itinerary":"Tabula Peutingeriana","author":"Adam Pažout","bibliography":"Poidebard 1934, Bauzou 1989, Konrad 1999","_lengthInKm":91.82924227370228},"geometry":{"type":"LineString","coordinates":[[38.268583,34.551129],"… 129 points …",[38.912186,35.068103]]},"in_country":true}
{"id":23630,"…":"from [38.917596,35.091939] to [38.754307,35.629969], 66.06 km"}
{"id":23631,"…":"from [38.912186,35.068103] to [38.917596,35.091939], 2.71 km"}
{"id":23632,"…":"from [38.754307,35.629969] to [38.779523,35.897399], 31.01 km"}
```

The line is 23629, 23631, 23630, 23632: 191.6 km. The stops, by their place on the line:

| km | Pleiades | Name | From the line | |
|---|---|---|---|---|
| 0 | 668331 | Palmyra | 0.15 km | joined |
| 0 | 238679519 | Camp of Diocletian at Palmyra | 0.86 km | left out: less than 2 km from Palmyra on the line, and farther from it |
| 32.4 | 668196 | Aracha/Anatha/‘Harae’ | 1.26 km | |
| 51.3 | 668259 | Helela | 0.25 km | |
| 70.7 | 668178 | Adada? | 0.65 km | |
| – | 668323, 668275 | Oriza/Oruba/Oresa, Juwal | more than 2 km | left out |
| 145.7 | 668228 | Cholle | 1.53 km | |
| 160.6 | 668354 | Resapha/Sergioupolis | 0.28 km | |
| 179.8 | 668385 | Tetrapyrgium | 1.93 km | |
| 191.6 | 668376 | Soura | 0.08 km | |

The record. Only Palmyra is joined here, because only its place record was seen (`contracts/places.md`, section 7). Each other stop becomes `{ "id", "s" }` when the museum has a place with its number.

```json
{"id":"route/palmyra-soura","kind":"roman-road","label":"Palmyra–Soura road",
 "start":{"y":75,"p":"year","s":0},
 "stops":[{"id":"place/palmyra","s":0},
          {"t":"Aracha","geo":[34.67129,38.58252],"s":0},
          {"t":"Helela","geo":[34.77868,38.73305],"s":0},
          {"t":"Adada?","geo":[34.90088,38.88286],"s":0},
          {"t":"Cholle","geo":[35.50382,38.80537],"s":0},
          {"t":"Resapha","geo":[35.62898,38.75717],"s":0},
          {"t":"Tetrapyrgium","geo":[35.80174,38.81301],"s":0},
          {"t":"Soura","geo":[35.89771,38.78029],"s":0}],
 "facts":[{"k":"length","v":192,"u":"km","s":0},{"k":"kind of road","v":"main road","s":0},{"k":"certainty","v":"conjectured","s":0},
          {"k":"built under","v":"Vespasian","s":0},{"k":"ancient itinerary","v":"Tabula Peutingeriana","s":0},
          {"k":"literature","v":"Poidebard 1934, Bauzou 1989, Konrad 1999","s":0}],
 "ext":{"itiner-e":"23629"},
 "src":[{"id":"source/itiner-e","loc":"segments 23629, 23631, 23630, 23632","url":"https://itiner-e.org/","at":"2026-12-26"}],
 "prov":{"by":"ingest/routes","v":1},"imp":2,"x":{"segments":[23629,23631,23630,23632],"conjectured":true}}
```

### 8.2 Iconium (Konya) to Ankyra (Ankara), Turkey: several dates

Main Road, six segments (9697, 24654, 24656, 24657, 24670, 24677), 214.0 km. Two say "Domitian (89-90 CE)", four "Hadrian (129 CE)". Five are "Certain" (72.2 km), one is "Conjectured" (141.75 km).
Stops: Iconium 648647 at 0 km, Kongoustos 619190 at 61.0, Cıhanbeylı 619138 at 99.5, Yaraşlı 619282 at 159.8. No stop stands at Ankyra, because its point is more than 2 km from the line or not in the segments. The record does not add it.

`"start": {"y":89,"p":"circa","note":"between 89 and 90 CE; parts built under Hadrian (129 CE)","s":0}`, `"certainty": "certain 34%, conjectured 66%"`.

### 8.3 Baghdad to Samarra (Iraq): what is held

The importer makes no such record. al-Thurayya would give 113,584 m over seven places: BAGHDAD_443E333N_S, BARADAN_443E335N_S, UKBARA_442E338N_S, HARBA_441E339N_S, ALTH_440E340N_S, QADISIYYA_439E340N_S, SAMARRA_438E342N_S. The road has no name and no date in the data. A writer who wants this road takes its stops, its name and its date from a cited source.

## 9. Settings: `ingest/routes.json`

```json
{ "v": 1, "near_km": 2, "gap_km": 2, "min_stops": 2, "to": {} }
```

`to`: a road that no country holds by half, and the museum that gets it: `{ "<name>": "turkey" }`. An unknown key stops the step.

## 10. Its report

Counted: segments read; roads made; how many have a conjectured part; roads without a sentence (`desc`); segments of the secondary layer; left out, by reason of section 3.1; roads without a date; stops joined and stops that are only points.
Listed for a person: roads that belong to another museum, with the share of each; roads that do not make one line; the places that most roads name and the museum does not have (candidates for the gazetteer); names without two ends; forms of a date that were not read.

## 11. What differs

| | Turkey | Syria | Iraq | Indonesia |
|---|---|---|---|---|
| Roman main roads, records | 204 | 47 | 0 | 0 |
| Secondary segments, map only | 1,137 | 121 | 0 | 0 |
| Sentences for a writer | 204 | 47 | 0 | 0 |
| Routes by hand, chosen in the museum's routes order | for example Seljuk and Ottoman roads, railways | for example caravans, the pilgrim road | all | all: the spice trade and the sea road of the pilgrims first |

The other four countries will have the same two shapes. How many roads of Itiner-e lie in them was not measured.

## 12. Open points

Only what waits for somebody else. Everything else is decided above.

1. **Waits for the ground work: open data on routes for Iraq and Indonesia.** The search runs. Until something is found, writers build these routes by hand (section 6).

At the border near Antioch both harvests have the road "Cassius Mons". The rule of length (section 3.1) decides it: it is no open point.

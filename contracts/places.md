# Contract: places

Importer: `tools/ingest/places.ts`. In `ingest/order.json`: `{ "name": "places", "run": "places", "stage": "places" }`.

It makes the place records of a museum: administrative units, towns, ancient cities, villages that something in the museum
names, and the larger rivers, mountains and islands. It runs first after `base`, because every other importer points to places.

All counts were measured on 26 December 2026. Indonesia's and Turkey's harvests were still growing on that day.

**Three words.** An *item* is one entry of Wikidata, named by a Q number (Konya is Q79857). A *part file* is one file of the
harvest with 500 items. A *P number* is a property of an item (P625 is the position).

## 1. The manifest lines that it reads

| `source` | `kind` | What | Turkey | Iraq | Syria | Indonesia |
|---|---|---|---|---|---|---|
| `wikidata` | `entities` | part files with 500 items each | 617 | 90 | 75 | 1,443 |
| `pleiades` | `file` | the gazetteer of ancient places, a dump of the whole world | 4 | 4 | 4 | 0 |
| `al-thurayya` | `file` | a gazetteer of the early Islamic world, one archive | 1 | 1 | 1 | 0 |
| `iraq-admin-divisions` | `file` | governorates, districts and subdistricts of Iraq | 0 | 488 | 0 | 0 |
| `hdx`, licence "CC BY-IGO" | `dataset-file` | places with a code and a position, from the UN office OCHA (section 2.6) | 0 | 3 files used | 1 file used | 0 |
| `index` (asked for, not there yet) | `index` | the three lists of the ground work, below | – | – | – | – |

**What it does not read**, and why:

| `source` | Why not |
|---|---|
| `hdx`, licence ODbL (OpenStreetMap) | ODbL is data for a map layer only. A position from OpenStreetMap never goes into a record |
| `awmc` | ODbL, for the same reason |
| `geoboundaries` | Shapes of areas, not places. They belong to the contract of the map (E-09), which makes `schema/geo/` of the museum |
| `natural-earth`, `pcl-maps` | Shapes and scans of maps, not places: `contracts/maps.md` |
| `syriaca` | Its records of places belong to the text importers. A link by identifier can be added later |

**The files of `index/`.** The importer asks for them with `want`, like for any other file. On 26 December 2026 they had no manifest line in
any of the four countries. The ground work was asked for lines (kind `index`) for `index/gazetteer/`, `index/must-not-miss/` and
`index/wikidata/`. Without a line the importer stops, and its message names the file and says: "no manifest line: asked of the ground work on
26 December 2026". A museum never writes a line in its own manifest for a file of the harvest. The files are read only as lists of
identifiers. No name, date or position of a record comes from them:

- `index/gazetteer/<country>-places.jsonl`: which items the ground work counts as settlements. Turkey 52,796, Iraq 7,950, Syria 5,554. Indonesia has no such file.
- `index/must-not-miss/places-top-1000.json`: 1,000 items in each of the four countries.
- `index/must-not-miss/summary.json`: for the report.
- `index/gazetteer/<country>-coordinates-joined.jsonl` (Iraq, Syria): which item belongs to which code of OCHA. Only the pair is read (section 2.6).

`index/gazetteer/<country>-divisions.json` is empty (`{}`) in Turkey, Iraq and Syria. Do not read it.
Skip every file whose name begins with `._`: macOS writes them.

## 2. The shape of the files

### 2.1 Wikidata: `wikidata/entities/part-NNNNN.jsonl.gz`

One item on each line, as the Wikidata API gives it. The importer does not read the part files itself. The tool
`tools/ingest/wikidata-compact.ts` reads them once and writes `$MUSEUM_WORK/wd/compact.jsonl` and `compact.meta.json`; the shape
is `WdEntity` in `tools/ingest/lib/wd.ts`, with the additions of section 2.2. The importer asks the gate for every part file
(`want`), and names, for each record, the part file in which its item stands.

Do **not** use the ground work's own `index/wikidata/compact.jsonl.gz`. It has lost what this contract needs: the
label "mul", the ranks of statements, population, elevation, and the qualifiers P518 and P1480.

| Property | Example (from the data) | When it is missing, or a list |
|---|---|---|
| `labels.<lang>.value` | `en` "Konya", `tr` "Konya", `ar` "قونية" | no `en`: "mul" is taken, then the title of the English article. In a sample of 4,000 items a country, 4 to 19 items had "mul" and no `en` |
| `aliases.<lang>[].value` | `mul` "Iconium" | missing: no variants |
| P31, type | Q515, Q1549591, Q6024226 | missing: the item is not a place, unless `named` in the type table names it |
| P17, country | Q43 (preferred), Q12560 with the years 1467 to 1923 | a list is usual. The item is in the country when any value of best rank is the country of `museum.json` |
| P131, lies in | Q81551 (from 1923), Q1410367 (1867 to 1923) | missing: the unit is found from the position (section 5) |
| P625, position | 37.872769, 32.492139; and 37.847054, 32.5161 | a list is usual. `pointOf` in `lib/geo.ts` chooses |
| P1082, population | 2232374 with P585 = 2019, preferred | missing: no fact |
| P2044, elevation (and whether the statement names a source: section 3.7) | 1019, unit metre | without a unit in the table of `lib/wd.ts`: no fact |
| P571, founded | the year -700 (Konya); 7 December 1956 (Aceh) | section 3 |
| P1448 official name, P1705 native name | "Konya", language `tr` | missing: no official name |
| P1584, P1566 | Pleiades "648647"; GeoNames "306571" | missing: no identifier |

### 2.2 What `wikidata-compact.ts` keeps

It is a port of Egypt's `/Volumes/egypt-build/egypt-museum/tools/ingest/wikidata-compact.ts`. Take its list of properties and its
rules as they are: statements of rank "deprecated" are dropped; a normal statement beside a preferred one is marked `n: 1`; a
position off the Earth is dropped; positions have five decimals. Add:

1. Properties: P300 (the ISO code of a unit), P2561 (name), and those by which an organisation is tied to people and people to it: P945, P1416, P488, P3975, P169, P1037, P35, P6 (`contracts/wikidata.md`, section 3.1).
2. Qualifiers kept: P580 P582 P585 P1545 P1365 P1366 P642 P1326 P1319 P518 P2241 P1480 P5102 P1039 P1001, and the unit. They are written into `compact.meta.json` as `quals`, for `needQualifiers`.
3. Two new keys: `l` (labels by language) and `al` (aliases by language), **only** for the languages of section 3.2. `en`, `ar`, `aen` and `aar` stay, because the shared library reads them. P18 and P373 stay too: the importer writes them as identifiers in `x` (section 3).
4. For P2044 a mark `r: 1` on a statement with a reference that is more than "imported from" a Wikipedia (P143): section 3.7 asks it. No reference itself is kept.
5. A new key `f`: the path of the part file. It becomes the manifest line of the record.
6. Items of `wikidata/entities-extra/` too. An item that stands in two files is taken from the file whose `modified` is newer.

### 2.3 Pleiades

`places/pleiades/pleiades-places-latest.csv.gz`: `id` "668331", `title` "Palmyra", `featureTypes` "urban, oasis, station,
archaeological-site, settlement", `locationPrecision` "precise" | "rough" | "related" | "unlocated", `reprLat`, `reprLong`,
`minDate` "-1600", `maxDate` "2100", `timePeriodsKeys`. Missing is an empty string.

`places/pleiades/pleiades-names-latest.csv.gz`: `pid` "/places/668331", `nameAttested` "Πάλμυρα" (often empty),
`nameLanguage` "grc", `nameTransliterated` "Palmyra" or several with commas, `minDate`, `maxDate`.

The field `minDate` is the first period in which somebody lived or worked there. It is not a founding date: never `start`.

### 2.4 al-Thurayya

In `places/al-thurayya/althurayya-master.tar.gz`, the file `…/experimental/Data/places.geojson`: 2,527 places. Used fields:
`properties.cornuData.cornu_URI` "SAMARRA_438E342N_S_IRAQ", `toponym_arabic` "سامراء", `toponym_translit` "Sāmarrāʾ",
`top_type_hom` "capitals", `coord_lat`, `coord_lon` (text). Inside today's borders lie 83 (Turkey), 155 (Iraq), 132 (Syria).

### 2.5 The units of Iraq

`places/admin-divisions/open-admin-data/data/all-governorate.json` (18), `all-district.json` (101), `all-subdistrict.json` (294):

```json
{"id":"IQG16","level":1,"name":{"local":"صلاح الدين","en":"Salah Al-Din","slug":"salah-al-din-iqg16"},"parent":null,"geo":{"lat":"34.66","lon":"43.634"}}
```

The positions are middle points. The list has 18 governorates; it does not have Halabja as one of its own.

### 2.6 The places of OCHA (Iraq, Syria)

| Country | File with the positions | Statement in the manifest |
|---|---|---|
| Iraq | `places/hdx/ocha-populated-places-2021/iraq-populated-places-2021-p-coded.xlsx` | "Creative Commons Attribution for Intergovernmental Organisations (CC BY-IGO) (cc-by-igo); … source: OSM, IOM-DTM, DIVA, organisation: OCHA Iraq (inactive)" |
| Iraq | `places/hdx/ocha-settlements-2014/irq_pplp_ocha_20140722.zip` | the same licence; "source: IOM's placename database" |
| Syria | `places/hdx/ocha-populated-places-2020/syr_humanitarian_locations_20200816.xlsx` | the same licence; source: UNCS and UNOCHA |

The joined file of the ground work gives the pair. An example (shortened):

```json
{"wikidata":"Q25450058","coord_source":"ocha-settlements-2014","coord_source_id":"IQ-P20079","match":"normalised name","candidates_in_unit":1,"inside_unit_polygon":true}
```

A pair counts only when `match` is "normalised name", `candidates_in_unit` is 1 and `inside_unit_polygon` is true: Iraq 879 pairs, Syria 590. A pair
by "consonant skeleton" does not count. The position itself is read from OCHA's own file, by the code, so the record rests on the
manifest line of that file. When the code is not in the file, there is no position, and the case is listed.

**The licence.** *Decided by the founder on 26 December 2026; it replaces the lead's earlier ruling.* "CC BY-IGO" without a version is **not** read as CC BY 3.0 IGO, because some bodies of the United Nations use non-commercial licences. The engine reads such a line as the class
`unknown`: facts and a link, nothing copied. The report counts it under "IGO licence without a version". A position is a fact, so a joined place may take the numbers of its position from OCHA, one by one, and the source record leads to OCHA's page on HDX (`source_url` of the line). No name, no text
and no list of OCHA is copied, no file of it is given to a visitor, and the record states no open licence for it. The source record keeps the words after "source:" and "organisation:" as the name of the holder. The first list of Iraq names OpenStreetMap among its own sources; the source record says so. Rows that the ground work took from OpenStreetMap itself (`hotosm-…`) are never used.

How many lines say "CC BY-IGO" without a version, all of them from `hdx` (26 December 2026): Turkey 0, Iraq 27, Syria 23, Indonesia 34. This importer uses 3 of Iraq and 1 of Syria. A line that names "CC BY 3.0 IGO" in full stays open.

## 3. From field to record

| Record key | Comes from | Missing |
|---|---|---|
| `label` | `en`; else "mul"; else the English article's title without its last brackets; else the label in the first Latin-letter language of section 3.2, and a report row | without any: no record, counted |
| `names[]` | section 3.2 | none |
| `desc` | nothing. The importer writes no description. Wikidata's and Pleiades' own go to the gate as `raw`, so that no later tool can copy them | counted, for a writer |
| `start` | P571, only for an administrative unit, or where the year is not before `first_dated_year` of `schema/periods.json` | none. A founding date that is left out is listed for a person |
| `end` | nothing, except P576 of the kind `former-settlement` | none |
| `geo`, `geop` | section 3.3 | none, counted |
| `rel` | section 3.4 | none |
| `facts` | `population` with `at` (the year of P585), `elevation` with `u` "m" (without a sourced number at Wikidata: section 3.7) | none. A population without a year is left out |
| `ext` | `wikidata`, `pleiades`, `geonames`; `thurayya`, `iq-admin` and `ocha` after a join (section 5) | none |
| `x.p18`, `x.commonscat` | P18 and P373, as identifiers only, by the rule of `contracts/wikidata.md`, section 3.7 | none |
| `src` | row 0 `source/wikidata`; then `source/pleiades`, `source/al-thurayya`, `source/iraq-admin-divisions`, `source/ocha-iraq`, `source/ocha-syria` where a statement rests on it. `s` on every name, fact, date and relation names the row | – |
| `imp` | 40 or more Wikipedias: 1. 10 to 39: 2. Else 3 | 3 |
| `img` | nothing. Pictures come from the media importer | – |

**Why `end` is not P576.** Palmyra's item says "dissolved 1929" and "dissolved 2015". Both would be false on the page of a city.

**Why an early founding year is left out.** Konya's item says "founded in the year 700 BCE", as an exact year, with no source.
Pleiades has people there from the Neolithic.

### 3.1 The best statement

`best()` in `lib/wd.ts` gives the preferred statements, or all where none is preferred. For P131, a statement with an end (P582) is
history and gives no `located_in`. For population, the best statement with the newest year is taken.

### 3.2 Names: languages, scripts and the hard block

The hard block is the content-safety list of the family. Its reader is `findBlocked` in `tools/safety/blocked.ts`. A name of the list
is never written into a record, a report, a log, a test or this contract. We say "an entry of the list".

1. **Languages.** The importer keeps names and aliases only in the museum's languages, and in the languages of the country that are written in
   a script the museum sets. The list is `name_languages` in `ingest/places.json`. A name is kept when its language is on the list **and** its letters are of
   the script that the list gives. A language outside a set script is not imported: `wikidata-compact.ts` does not even write it down. The label "mul" counts as `en`.
2. **Every kept label and alias passes the hard-block reader**, one by one, before the record goes to the gate.
3. **A label or an alias is caught, and the item is a place, or its dates end before 1900:** the caught name alone is left out. The
   record stays. The case goes on the list for a person, in the report outside the repository, with the number of the entry and the
   Q number, never with the name.
4. **A label or an alias is caught, and the record has no date before 1900 and is no place:** the whole record is held back at
   the door and counted. (In this importer that cannot happen. The importer `wikidata` has the same rule and needs it.)
5. When the **English label** of a place is caught, the next label of section 3 is taken. If none is left, the record is held back.

The gate looks at the whole record and refuses it when any name is caught. So the importer must take the caught name out
**before** `gate.add`. The reason for this rule: in the museum of Morocco a battle of the year 1086 was lost, because an alias
in a language that the museum does not show met a pattern of the list.

Measured, all classes together: in Iraq 42 items are caught by a name in any language, and 33 by a name in the kept languages. In
Syria 45 and 31. Of these, 1 in Iraq and 1 in Syria end before 1900, and 2 and 5 more have a position.

The default list for each country. The scripts come from section 2.1 of each design document. `Latn`, `Arab` and the like are the usual four-letter names of scripts:

| Museum | `name_languages` |
|---|---|
| Turkey | Latin: en tr ku diq lad lzz. Arabic letters: ar ota. Greek: grc el. Armenian: hy hyw. Hebrew: he hbo. Syriac: syc. Dead languages, in the scripts of the design: hit hlu akk xld xlc xcr xpg otk |
| Iraq | Latin: en ku. Arabic letters: ar ckb. Hebrew: he hbo. Syriac: syc. Others of the design: akk sux arc mid pal |
| Syria | Latin: en ku. Arabic letters: ar ota. Greek: grc. Armenian: hy hyw. Hebrew: he hbo. Syriac: syc. Others of the design: uga phn arc akk |
| Indonesia | Latin: en id ms ace jv su min bug mad ban nl bbc btk rej mak kaw. Own scripts of the design: jv ban su bug mak rej btk kaw. Arabic letters: ms ace |

Labels that the harvest holds in all items, and how many of them differ from the English label. Only those that differ add a name:

| Turkey | all | differ | Iraq | all | differ | Syria | all | differ |
|---|---|---|---|---|---|---|---|---|
| tr | 240,705 | 85,810 | ar | 26,035 | 26,017 | ar | 23,603 | 23,587 |
| ar | 20,672 | 20,591 | ckb | 8,626 | 8,621 | he | 2,787 | 2,786 |
| hy | 19,673 | 19,588 | ku | 2,975 | 2,722 | hy | 1,681 | 1,675 |
| el | 14,058 | 13,977 | he | 2,719 | 2,715 | ku | 688 | 483 |
| ku | 10,669 | 8,338 | arc | 204 | 204 | hyw | 358 | 357 |
| he | 8,069 | 8,045 | | | | arc | 103 | 103 |
| diq | 6,681 | 3,268 | | | | grc | 80 | 79 |
| hyw | 2,371 | 2,370 | | | | ota | 10 | 10 |
| grc | 827 | 823 | | | | | | |
| ota | 355 | 352 | | | | | | |
| lad | 532 | 151 | | | | | | |
| lzz | 265 | 36 | | | | | | |

| Indonesia | all | differ: each adds a name |
|---|---|---|
| id Indonesian | 598,531 | 131,153 |
| nl Dutch | 157,637 | 25,638 |
| ms Malay | 91,462 | 23,656 |
| ace Acehnese | 78,457 | 15,635 |
| su Sundanese | 69,273 | 37,722 |
| jv Javanese | 62,953 | 29,747 |
| min Minangkabau | 55,159 | 20,490 |
| ban Balinese | 39,096 | 21,745 |
| mad Madurese | 19,271 | 6,143 |
| bbc Toba Batak | 15,668 | 3,210 |
| bug Buginese | 15,448 | 2,562 |

The numbers of Indonesia count every script together: the harvest has Buginese names in Latin letters and in the Buginese script. All items are counted, also the many that never become a record. `mak` and `btk` have no label.
Five more languages of Indonesia have labels and are **not** on the default list: Gorontalo `gor` (9,589 differ), Banjar `bjn` (8,593), Banyumasan `map-bms` (3,988), Betawi `bew` (3,559), Nias `nia` (748). The museum may add them, with a decision.

No item has a label in `syc`, `akk`, `sux`, `uga`, `phn`, `hit`, `mid` or `hbo`. They stay on the list, because Pleiades has some of them.
A museum changes its list with a line in its `decisions.md`.

**What a name becomes:**

| Source | Row |
|---|---|
| the label in each kept language except `en`, when its text is not the English label | `{ t, lang }` |
| P1448 where it has no end (P582) | `{ t, lang, type: "official" }`. It replaces a label row with the same text |
| P1448 with an end | `{ t, lang, type: "old" }` |
| P1705 | `{ t, lang, type: "native" }`, unless the text is there |
| labels in a dead language (`grc hit hlu akk sux arc uga phn xld xlc xcr xpg hbo pal kaw`) | `type: "ancient"` |
| an alias | `{ t, lang, type: "variant" }`, at most 8, and only after the test below |
| Pleiades: `nameAttested`, when it is not empty and its language is kept | `{ t, lang, type: "ancient", s: 1 }`, at most 8 |

**The test of an alias.** Aliases of places hold mistakes. Samarra's Arabic aliases hold the titles of two books, the
words "the shrine of the two imams", and "سامراء|" with a stroke. Konya's Turkish ones hold the sentence "Konia olarak da
bilinir." (also known as Konia). So an alias is kept only when all three are true:

- It has no `|`, no digit, no full stop at its end, and at most four words.
- It is written in a script of its language.
- `likeLabels` or `arAgree` (`lib/placenames.ts`) finds it like a label of the item; **or** Pleiades or al-Thurayya has the same name for the joined place.

The others are listed for a person. Real old names can be among them: "سر من رأى" is one for Samarra.

**Pleiades: only `nameAttested`.** Names with a transliteration alone are left out. For Samarra they are the names of palaces,
gates and mosques inside the city ("Dār al-Ḫilāfa", "Tall al-Maḫālī"), not of the city.

### 3.3 Position

- `pointOf` chooses. It passes over a pair of whole degrees and prefers a point of the whole to a point of a part (P518).
- `geop`: `exact` for a settlement or a site; `centroid` for a unit, a region, a river, a range, an island; `approx` with the flag `rough-position` when Wikidata's own precision is 0.1 degree or coarser, or Pleiades says "rough".
- The tests with the country's outline need `schema/geo/` of the museum, which the contract of the map (E-09) makes. Until it is there these tests do not run, and the report says so.
- A point outside the country's outline by more than 5 km, for an item with P17 = the country: the position is left out, and the case is listed.
- No position from Wikidata: Pleiades' point, when the place is joined and says "precise" or "rough". Then `s` of the position is the row of Pleiades (`x.s.geo`).
- Still none: OCHA's position, by section 2.6, as `approx`. Under rule A this fills 34 of the 646 places of Iraq without a position, and 15 of the 67 of Syria.
- A position from OpenStreetMap never goes into a record.
- No position at all: the record stays without a map. It is counted. No position is ever guessed from the unit.

### 3.4 Relations

| Predicate | From | Rule |
|---|---|---|
| `located_in` | P131 | the nearest unit that has a record. When the item of P131 has no record, go up P131, at most five steps |
| `part_of` | P361, P706 | only to a place that has a record |
| `in_area` | the chain of P131, below. No shape is needed | the area of `schema/areas.json`. One for each place |

**The chain for `in_area`.** P131 is "located in the administrative territorial entity". The importer goes up from the place:

1. If the item itself is a unit of an area, that is its area. Stop. The table below says how the importer knows it.
2. Else take its P131 statements. Drop the rank "deprecated". Drop each statement with an end (P582), and each with a start (P580) after the day of the harvest.
3. If any of the rest is preferred, keep only the preferred ones.
4. Go to each item that is left, and begin again at 1. Never visit an item twice. Stop after eight steps.
5. All ways lead to one area: write it. They lead to two or more areas: write none, and list the place with the areas. They lead to none: write none, and count it.

**The units of an area.** `areas[].units` of `schema/areas.json` holds two kinds of value, and both may stand in one list:

| Value | What it is | How the importer gets the Q number |
|---|---|---|
| `Q` and digits | the Wikidata item of the unit | it is there |
| anything else, for example `tn` | a key: the value `unit` of a row of `units` in `schema/admin.json` | `item` of that row (section 3.6) |

```json
{ "areas": [ { "id": "area/test-north", "order": 1, "label": "Test North", "units": [ "tn", "Q1000002" ] } ] }
```

Before it reads a place, the importer makes one table from Q number to area. It stops, and names the value and the area, when a key has no row in `units`, when two rows have that key, when its row has no `item`, or when
one item stands in two areas, whether as a key, as a number or as both. A list that names nothing makes no table: then no place gets an `in_area`, and the report says so.

**The nearest unit wins, at any level.** The list of an area may hold a province, and the list of another area one district of that province. The way goes up from the place and stops at the first unit that it meets: a town of that district
belongs to the area of the district, every other town of the province to the area of the province. No rank of `levels` is asked.

**One place that the chain puts into the wrong area,** or into none, says its own area by a row of `rels` in `schema/record-fixes.json`:

```json
{ "rels": [ { "wikidata": "Q1000001", "label": "Test Town Alpha", "pred": "in_area", "target": "area/test-north", "targetLabel": "Test North",
              "alone": true, "src": { "id": "source/test-book", "loc": "p. 5" }, "says": "The words of the page that say it." } ] }
```

- `wikidata` and `label` are those of the stored file; `target` and `targetLabel` are the id and the label of the area. `src` names a source record with its page, and `says` what stands there.
- `"alone": true` means: this relation stands in the place of every other `in_area` of the place, and the chain is not asked. In a row for `in_area` it must be there, because a place has one area.
- The importer stops when a row finds no place, when a label is another one, when there is no such area, when a row for `in_area` has no `alone`, and when two rows name one place. For each row the report gives the area that the chain had found: a row that says the same as the chain is no longer needed, and it is listed.
- Rows of `rels` with another `pred` are not read by this importer.

So today's places use today's units. Konya has two statements: "Konya Province" from 1923, and "Konya vilayet" from 1867 to 1923. The second has an end, so only the first counts.
A place whose statements have all ended gets no `in_area`. The position is never used instead. A former unit (kind `former-division`) follows
`contracts/wikidata.md`, section 4.1.

How far the chain leads to one province or governorate, measured without step 3 on towns, cities, ancient places and other well-known places: Turkey 1,991 of 2,863 (26 lead to two),
Iraq 297 of 425 (3 lead to two), Indonesia 339 of 458 (28 lead to two). For Syria, on towns and cities alone: 138 of 180.

`capital_of` is not written here: states do not exist yet when this step runs. The importer `wikidata` writes it from the state's side.
A relation to a place that has no record is not written, and is counted.

### 3.5 Text dates

There are none. Every date in these files is a Wikidata time (`+1956-12-07T00:00:00Z`, precision 11 = day, 10 = month, 9 = year, 8 =
decade, 7 = century, 6 or less = millennium) and is read by `dateFromWikidata` in `lib/chronology.ts`. A year before
`first_dated_year` becomes "circa" in the writer.

### 3.6 The units: which record stands for one, and a line for every age

`museum check:launch places-complete` asks of every unit of `schema/admin.json`: a page, its names, a position, and a line for every chapter. The importer
writes none of this from the harvest. A person writes two files, and the gate puts them on the records.

**The record of a unit.** A row of `units` in `schema/admin.json` may name it:

```json
{ "unit_key": "unit", "levels": [ … ], "units": [ { "unit": "tn", "kind": "province", "name": "Test Province North", "item": "Q1000003", "record": "place/test-province-north" } ] }
```

**The item of a unit.** `item` is the Wikidata id of the unit, `Q` and digits. A person or an order writes it, after a look at the label, the kind and the country of the item. The importer reads it for the chain of section 3.4, and needs it for every key that stands in
`areas[].units`; a row without it is no fault as long as no area names its key. Two rows never have one `item`. It is no second name for `record`: `record` is the id of the page in this museum, and `item` is there before the first import has made any record.
The check `schema` accepts the key and does not read it: a wrong `item` is found by the importer alone.

The gate writes `x[<unit_key>] = <unit>` on that record. It stops when the record is not there after all steps, when its class is not `place`, when its `kind` is not the
kind of the row, and when two rows name one record. `museum unit-lines` lists the rows without a `record`, with the places of the same name as proposals. A person or an order picks: a name is not a place.
The key of the unit is not a line of the ledger: when the row goes, the key goes with the next import.

**The lines.** `ingest/unit-lines.json`, for the value of `unit_key` and the id of the chapter:

```json
{ "v": 1, "lines": { "tn": {
  "period/test-chapter-one": { "line": "One sentence, at most 200 signs.", "src": "source/test-book", "at": "p. 5" },
  "period/test-chapter-two": { "none": true } } } }
```

- The gate writes a line as `x.chapter_lines[<chapter>]` and its source as a row of `src`, which `x.s.chapter_lines[<chapter>]` names. The page prints the line with that number.
- It stops on an unknown unit, an unknown chapter, a source without a record, a line without a source or without its place in it, more than 200 signs, a word that `own-voice` refuses, and an entry of the hard block (by its number alone).
- `{ "none": true }` stands where the museum holds no record of that age in that unit. The page prints the engine's sentence "This museum holds nothing for this age here yet." The check counts it as a line and
  prints how many there are. The gate and the check refuse it where the museum does hold a record there.

**`museum unit-lines`** prints the units by age: how many records the museum holds there (by the tie to a place, by the area when it has one unit alone, and by the dates), and whether a line stands.
`museum unit-lines --fill` writes the entry `none` where the museum holds nothing and no line stands, and takes it away where the museum holds something now. It never touches a line that a person wrote.

### 3.7 The height of a place

Yemen's museum is built on height, and Wikidata has a height for few of its places. So a second source fills the gap: the heights of Copernicus, the tiles of the ground work for the maps (`contracts/maps.md`, section 2.1).

**Which number a record gets.**

1. Wikidata's P2044 when the statement names a source of its own (`r: 1`, section 2.2). It always wins.
2. Else the height model, for a place that rule 3 lets through. `elevation` then rests on `source/copernicus-dem-glo30`, and the row of `src` says so on the page: `{ "id": "source/copernicus-dem-glo30", "loc": "N15 E044", "note": "from the height model" }`.
3. The model is read only for a point that is `exact`, of a settlement or a site. A unit, a region, a river, a range, an island, a point with `rough-position` or `doubtful-position`: none, because one point does not say its height. A mountain: none, because a square of 30 m cuts its top off.
4. Else Wikidata's number without a source, as before. Else no height, and the report counts it. No height is ever guessed from a neighbour.

**How it is read.** By the reader of tiles of the maps, `tools/maps/geodata.py` (order E-09, step 5), and by no second one: it knows the names of the squares with S and W, the two sizes of squares and the hash of each file. The height is the middle value of the nine cells round the point, so that one roof or one tree does not decide. It is rounded to 10 m: the model holds the surface with its houses and trees, and a finer number would be invented. A cell without a value counts for nothing; without five cells with a value there is no height.

**The licence.** The class `copernicus` is open as data alone, and only with the notice of `contracts/maps.md`, section 3.0. A height that was read and rounded is changed data: the record of the source carries the sentences of articles 6(b) and 6(c) as its credit, for each size of squares that was used (`contracts/maps.md`, section 3.1). The page of the licences and the file of the places in `data/index.json` print them.

**The command, the output and the check.** The tool is not built yet: order E-01, step 18, builds it when E-09, step 5, is merged.

```sh
museum ingest --on <day>                                            # first: the places and their points
node tools/maps/inputs.ts --layers heights --work <work>            # which squares may be used: class, hash, size
uv run tools/maps/heights.py --work <work>                          # reads the points of data/place/, writes ingest/heights.json
museum ingest --on <day>                                            # puts the heights on the records
```

- **Output**: `ingest/heights.json` of the museum, in git, sorted by id, the same bytes for the same input:
  `{ "v": 1, "heights": { "place/<slug>": { "m": <a multiple of 10>, "geo": [<lat>, <lon>], "square": "N15 E044", "cell": 30 } } }`. The importer `places` reads it, and nothing else writes a height of the model.
- **Last line of the tool**: `heights: <n> read, <n> with a sourced number at Wikidata, <n> not read by rule 3, <n> without a square`.
- **The check** `heights` of `museum check` needs no raster. It fails when a row names a record that is not there; when `geo` is not the point of the record today (the place moved: read it again); when the point does not lie in the square that the row names; when `m` is no multiple of 10 or lies outside -450 to 8,900; and when a record says "from the height model" and has no row, or the row has another number.
- **In the report `places.md`**: the counts of the last line, and each place whose sourced number at Wikidata lies more than 100 m from the model, for a person. Nothing is corrected by it: often the point is wrong, and not the height.
- **What it needs of the ground work**: the squares of the country, with their manifest lines, in the raw folder of the museum. Yemen's had none on 26 December 2026. Without them the tool stops, names the folder that it looked in, and writes nothing.

## 4. Which places become records

### 4.1 Class and kind

`classify` (`lib/wd.ts`) reads `schema/wikidata-types.json` of the engine and of the museum. The engine's table does not know the
words of each country, so the museum's own file must add these rows. Each label was read from the data, unless the table says otherwise:

| Museum | Type | Items | Kind |
|---|---|---|---|
| Turkey | Q17051044 mahalle | 27,958 | `quarter` |
| Turkey | Q1529096 village of Turkey | 19,744 | `village` |
| Turkey | Q815324 town municipality of Turkey | 689 | `town` |
| Turkey | Q136544643 former village of Turkey | 219 | `former-settlement` |
| Turkey | Q48336 (its label is not in the harvest; Konya Province has it) | 81 | `province` |
| Iraq | Q841753 governorate of Iraq | 20 | `governorate` |
| Iraq | Q4117798 district of Iraq | 194 | `district` |
| Iraq | Q12249052 subdistrict of Iraq | 478 | `subdistrict` |
| Syria | Q12249051 subdistrict of Syria | 288 | `subdistrict` |
| Syria | Q2915776 district of Syria | 68 | `district` |
| Syria | Q16127605 populated place in Syria | 78 with no other type | `settlement` |
| Indonesia | Q5098 province of Indonesia | 43, former ones among them | `province` |
| Indonesia | Q3191695 regency of Indonesia | 432 | `regency` |
| Indonesia | Q3700011 kecamatan | 6,721 | `subdistrict` |
| Indonesia | Q26211545 desa | 62,603 | `village` |
| Indonesia | Q965568 kelurahan | 8,634 | `quarter` |
| Indonesia | Q12488913 kampung of Papua | 7,466 | `village` |
| Indonesia | Q4285979 gampong of Aceh Province | 6,494 | `village` |

The kinds `governorate`, `district`, `subdistrict` and `regency` are new. They are added to `place` in the engine's `schema/kinds.json`.

**One repair in the engine.** `classify` takes the first type in the order of the table. "Protected area" (Q473972) stands before
"mosque" (Q32815). So the Great Mosque of Samarra (Q593115) would become a place of the kind `protected-area`. Change `classify`: the
type Q473972 counts only when no other type of the item is in the table.

**A place and an archaeological site.** "Archaeological site" alone is `monument/archaeological-site` in the engine's table. It is not
imported here. With "ancient city" or "city" beside it, the item is a place: Palmyra, Samarra.

### 4.2 The floor

A museum's graph holds at most 200,000 records. Turkey alone has 67,031 place items and Indonesia 172,303. Most are villages about which
the sources say only a name and a point. A page like that helps nobody. **A place becomes a record when it has a label and at least one
of these is true:**

- **a.** It is an administrative unit: province, governorate, regency, district or subdistrict.
- **b.** Its kind is `city`, `town`, `ancient-city` or `former-settlement`.
- **c.** It has a Pleiades identifier (P1584).
- **d.** It is on the list `must-not-miss/places-top-1000.json`.
- **e.** An item that will be a record names it: a birth, a death, a place of a monument, an event or an object, a capital.
- **f.** It is a natural feature with an English or Arabic article and five or more Wikipedias.

**This is rule A, and it is the rule for all eight museums.** It stands in `ingest/places.json` as `"floor": "A"`. No museum changes it without a decision in its
`decisions.md`. The other value is "C": rule A, and every settlement with a position.

A place outside the country becomes a record only under **e**. It gets no `in_area`, and its country stands in the fact `country`.

For **e** the importer asks `verdict` (`lib/leftout.ts`) about every item that is not a place: the same function that the
importer `wikidata` uses. So the two agree without waiting for each other.

| | Turkey | Iraq | Syria | Indonesia |
|---|---|---|---|---|
| place items in the country | 67,031 | 16,363 | 11,230 | 172,303 |
| a. units | 166 | 719 | 375 | 7,200 |
| b. towns and ancient cities | 2,926 | 256 | 157 | 56 |
| c. with Pleiades | 1,199 | 68 | 59 | 0 |
| d. on the list | 939 | 897 | 879 | 962 |
| e. named by a record | 2,574 | 371 | 455 | 3,840 |
| f. natural features | 374 | 51 | 64 | 697 |
| **this rule (A), in the country** | **4,901** | **1,706** | **1,433** | **10,018** |
| of these without a position | 263 | 646 | 67 | 273 |
| places abroad, under e | 637 | 253 | 287 | 2 |
| rule C: A, and every settlement with a position | 46,019 | 2,007 | 4,333 | 89,215 |
| rule B: every place with a label and a position | 56,772 | 8,174 | 8,317 | 167,136 |

The counts for **e** used the ground work's compact file and the engine's type table without the museum's rows. The true number will
differ a little. A run that gives more than 15 percent more or less than rule A stops and says so (`expect` in the settings).

The number of Wikipedias is **not** used as a floor for villages. In Turkey 20,985 of the 52,796 settlements have an English
article and most have four or more Wikipedias, because programs wrote these articles.

What is left out is not lost. `ingest/reports/places.md` counts it by kind and by reason, and a later run brings a village in on the day
when something names it.

### 4.3 Ancient places that only Pleiades has

A place of Pleiades that no item joins becomes a record when it lies inside the country's outline (`schema/geo/`; without that file none is made, and the report says so), its precision is "precise" or
"rough", it has a period, its title is a name (not "Untitled", not in square brackets), and its types hold `settlement`, `urban`,
`archaeological-site`, `tell`, `fort`, `fort-2`, `sanctuary`, `station`, `port`, `tumulus` or `cemetery`. Its kind is `ancient-place`.

| | Turkey | Iraq | Syria |
|---|---|---|---|
| Pleiades places inside the country | 3,692 | 754 | 917 |
| joined by P1584 | 1,471 | 152 | 396 |
| not joined, of these types, with a position | 968 | 263 | 303 |

Such a record can be a second page for a place that Wikidata has without P1584. So before it is written, every place record
within 3 km is compared by name. If a name agrees, the Pleiades place is **not** written and **not** joined. The pair is listed
for a person.

### 4.4 The slug

`place/<slugify(label)>`; when it is taken, `place/<label>-<kind>`; then `place/<label>-<unit>`; then `place/<label>-<q number>`. The
order in which slugs are given: `imp`, then the number of Wikipedias (most first), then the Q number (lowest first). So the city of Konya
gets `place/konya`, and the plainer item Q6430439, also called Konya, gets a longer one. `registry.mint` gives an item the same slug in every
later run, by the key `wikidata:Q…` or `pleiades:…`.

## 5. Joins

A name alone never joins two places. "Salah al-Din" is a governorate of Iraq and also a subdistrict in another governorate.

| Pair | Joined when | Refused when |
|---|---|---|
| Wikidata and Pleiades | P1584 of the item is the `id`, and the two points lie within 25 km | the points are farther apart: listed. Two items name one id: neither is joined, listed |
| Wikidata and GeoNames | P1566. The number is only copied: there is no GeoNames file in the harvest | – |
| Wikidata and al-Thurayya | the Arabic names agree (`arAgree`), the points lie within 10 km, and no second place does so | anything else: no join, counted |
| Wikidata and OCHA | the pair of the ground work passes the three tests of section 2.6 | anything else: no join, counted |
| Wikidata and the units of Iraq | the Arabic names agree, the level is the same, and the parents are joined | two candidates: listed |
| a unit that Wikidata lacks | – | it is not made from the list alone. It is listed |
| islam.museum | by the importer `im`, through `ext.wikidata` | – |

## 6. What is left out, and why

- Lines of the class `withdrawn`, and lines whose text the hard block catches: the gate does both.
- Items below the floor (section 4.2).
- Items whose only type is a country, a continent or a piece of the sky: `skip` in the type table.
- Every Wikidata description. It is nobody's checked sentence.
- Today's religion or people of a town (P140, P172), its head of government (P6), its telephone code. They age, or they name living people.
- Names in a language outside `name_languages`, or outside a script that the museum sets.
- Positions from OpenStreetMap.
- Pictures, flags and coats of arms: the media importer's work.

A contested place keeps its record with the flag `contested`. The museum's list `ingest/places.json`, key `contested`, names such
items with a reason. The importer never decides it.

**Items of the type Q582706 (Syria, 75 items in the country).** They are held: `places` does not import them, and `wikidata` does not either. They come in only
with Syria's frame page on that land (its work order of kind B), in the words of that frame. The type stands in `hold_types` of the settings. The report gives the
type number and the count, and nothing else.

## 7. A worked example

### 7.1 Konya (Turkey)

The manifest line, in `manifests/harvest_manifest-wikidata.jsonl`:

```json
{"source":"wikidata","source_id":"Q48336..Q125720","local_path":"wikidata/entities/part-00001.jsonl.gz","source_url":"https://www.wikidata.org/w/api.php?action=wbgetentities","license":"CC0 1.0 (Wikidata)","license_class":"cc0","sha256":"053e2cc9371fb498e02827bef6afd961d9582d4979c69bae97fc6f1451f85409","file_size_bytes":4659356,"timestamp_utc":"2026-12-26T01:43:40Z","kind":"entities","count":500}
```

The item, with the fields that the importer reads (shortened; `n: 1` marks a normal statement beside a preferred one):

```json
{"q":"Q79857","f":"wikidata/entities/part-00001.jsonl.gz","en":"Konya","ar":"قونية",
 "l":{"tr":"Konya","ar":"قونية","grc":"Ἰκόνιον","he":"קוניה","hy":"Քոնիա","ku":"Qonye"},
 "al":{"en":["Mint of Iconium"],"mul":["Iconium"],"ar":["قونيه","قوني"],"ku":["Qonya"],"tr":["İkonium","Konien","Konia olarak da bilinir."]},
 "c":{"P31":["Q515","Q1549591","Q6024226"],
  "P17":[{"v":"Q43","q":{"P580":{"t":"+1923-00-00","p":9}}},{"v":"Q12560","n":1},{"v":"Q975405","n":1}],
  "P131":[{"v":"Q81551","q":{"P580":{"t":"+1923-00-00","p":9}}},{"v":"Q1410367","q":{"P582":{"t":"+1923-00-00","p":9}}}],
  "P625":[[37.87277,32.49214],[37.84705,32.5161]],"P571":[{"t":"-0700-00-00","p":9,"j":1}],
  "P1082":[{"v":2205609,"q":{"P585":{"t":"+2018-00-00","p":9}},"n":1},{"v":2232374,"q":{"P585":{"t":"+2019-00-00","p":9}}}],
  "P2044":[{"v":1019,"u":"Q11573"}],"P1448":[{"mt":"Konya","l":"tr"}],"P1584":["648647"],"P1566":["306571"]}}
```

Labels checked in the data: Q81551 is "Konya Province", Q1410367 "Konya vilayet", Q12560 "Ottoman Empire", Q975405 "Sultanate of Rum".
Pleiades 648647 is "Iconium/Claudiconium"; its description says "modern Konya"; its point is 37.87246, 32.49230.

The record:

```json
{"id":"place/konya","kind":"city","label":"Konya","names":[{"t":"Konya","lang":"tr","type":"official","s":0},{"t":"قونية","lang":"ar","s":0},{"t":"Ἰκόνιον","lang":"grc","type":"ancient","s":0},{"t":"קוניה","lang":"he","s":0},{"t":"Քոնիա","lang":"hy","s":0},{"t":"Qonye","lang":"ku","s":0},{"t":"Iconium","lang":"en","type":"variant","s":0}],"geo":[37.87277,32.49214],"geop":"exact","rel":[["located_in","place/konya-province",{"s":0}]],"facts":[{"k":"population","v":2232374,"at":"2019","s":0},{"k":"elevation","v":1019,"u":"m","s":0}],"ext":{"wikidata":"Q79857","geonames":"306571","pleiades":"648647"},"x":{"p18":"City of Konya.jpg","commonscat":"Konya"},"src":[{"id":"source/wikidata","loc":"Q79857","url":"https://www.wikidata.org/wiki/Q79857","at":"2026-12-26"},{"id":"source/pleiades","loc":"648647","url":"https://pleiades.stoa.org/places/648647","at":"2026-12-26"}],"prov":{"by":"ingest/places","v":1},"imp":1}
```

"Iconium" is kept because Pleiades has the same name. "Mint of Iconium" is not like a label, and is listed. The year 700 BCE is
listed. `in_area` is added when the museum has its `schema/areas.json`: the chain gives Q81551. The Armenian, Greek and Zazaki labels follow the same rule and are left out of the example.
`x.p18` and `x.commonscat` are identifiers for the importer `commons`. No picture is taken from them here.

### 7.2 Samarra (Iraq), Palmyra (Syria), Aceh (Indonesia)

Their part files are `wikidata/entities/part-00000.jsonl.gz` of each raw folder. The records:

```json
{"id":"place/samarra","kind":"city","label":"Samarra","names":[{"t":"سامراء","lang":"ar","type":"native","s":0}],"geo":[34.1959,43.88568],"geop":"exact","rel":[["located_in","place/saladin-governorate",{"s":0}]],"facts":[{"k":"population","v":140400,"at":"2015","s":0},{"k":"elevation","v":80,"u":"m","s":0}],"ext":{"wikidata":"Q170047","geonames":"91597","pleiades":"894082"},"x":{"p18":"The spiral minaret in Samarra.jpg","commonscat":"Samarra"},"src":[{"id":"source/wikidata","loc":"Q170047","url":"https://www.wikidata.org/wiki/Q170047","at":"2026-12-26"},{"id":"source/pleiades","loc":"894082","url":"https://pleiades.stoa.org/places/894082","at":"2026-12-26"}],"prov":{"by":"ingest/places","v":1},"imp":1}
{"id":"place/palmyra","kind":"ancient-city","label":"Palmyra","names":[{"t":"تدمر","lang":"ar","s":0},{"t":"Παλμύρα","lang":"grc","type":"ancient","s":0},{"t":"Θαδάμορα","lang":"grc","type":"ancient","s":1},{"t":"Ἁδριανοπόλις","lang":"grc","type":"ancient","s":1},{"t":"תַּדְמֹר","lang":"hbo","type":"ancient","s":1},{"t":"Palmira","lang":"en","type":"variant","s":0},{"t":"Tadmor","lang":"en","type":"variant","s":0}],"geo":[34.55038,38.26979],"geop":"exact","rel":[["located_in","place/tadmur",{"s":0}]],"ext":{"wikidata":"Q5747","geonames":"163808","pleiades":"668331"},"x":{"p18":"Palmira al capvespre (2495033007).jpg","commonscat":"Palmyra"},"src":[{"id":"source/wikidata","loc":"Q5747","url":"https://www.wikidata.org/wiki/Q5747","at":"2026-12-26"},{"id":"source/pleiades","loc":"668331","url":"https://pleiades.stoa.org/places/668331","at":"2026-12-26"}],"prov":{"by":"ingest/places","v":1},"imp":1}
{"id":"place/aceh","kind":"province","label":"Aceh","names":[{"t":"Provinsi Aceh","lang":"id","type":"official","s":0},{"t":"Acèh","lang":"ace","s":0},{"t":"Acèh","lang":"jv","s":0},{"t":"Acéh","lang":"su","s":0},{"t":"ᨕᨌᨙ","lang":"bug","s":0},{"t":"Acèh","lang":"mad","s":0},{"t":"Acéh","lang":"ban","s":0},{"t":"Atjeh","lang":"nl","s":0}],"start":{"y":1956,"m":12,"d":7,"p":"day","s":0},"geo":[5.57028,95.34078],"geop":"centroid","facts":[{"k":"population","v":5554800,"at":"2024","s":0},{"k":"elevation","v":3466,"u":"m","s":0}],"ext":{"wikidata":"Q1823","geonames":"1215638"},"x":{"p18":"Meuseujid Raya Baiturrahman, Aceh.jpg","commonscat":"Aceh"},"src":[{"id":"source/wikidata","loc":"Q1823","url":"https://www.wikidata.org/wiki/Q1823","at":"2026-12-26"}],"prov":{"by":"ingest/places","v":1},"imp":1}
```

Labels checked: Q190131 "Saladin Governorate", Q938457 "Tadmur" (the modern town), Pleiades 668331 "Palmyra", Pleiades 894082
"[Samarra]/‘Sumere’". The examples are shortened: other languages and Pleiades names of Palmyra follow the same rules. The four records of this
section pass the engine's writer (`recordLine`). The builder's run decides the final bytes.

## 8. Settings: `ingest/places.json`

```json
{ "v": 1, "floor": "A", "max_records": 20000, "expect": { "records": 4901, "within": 0.15 },
  "nature_wikipedias": 5, "pleiades_only": true, "join_km": { "pleiades": 25, "thurayya": 10, "same_name": 3 },
  "units": null, "name_languages": { "en": ["Latn"], "tr": ["Latn"], "ota": ["Arab"] },
  "hold_types": [], "contested": [], "keep": [], "leave_out": [] }
```

- `floor`: "A" (the default) or "C" (section 4.2). A change needs a decision in `decisions.md`. `max_records`: above it the run stops and writes nothing.
- `units`: for Iraq `"iraq-admin-divisions"`; else `null`.
- `keep`, `leave_out`, `contested`: rows `["Q…", "label as it stands in the data", "reason"]`. A row whose label is not the item's label stops the run.
- `expect.records`: Turkey 4901, Iraq 1706, Syria 1433, Indonesia 10018, before places abroad and Pleiades-only places.

- `name_languages`: the language, and the scripts in which it is kept (section 3.2). The example is shortened. The importers `im` and `wikidata` read it too. The run stops when a language of `museum.json` is not in it.
- `hold_types`: rows `["Q…", "reason"]`. For Syria: Q582706, "waits for the frame page".

## 9. Its report

`ingest/reports/places.md`, beside the reports that the gate writes:

- records by kind and by rule (a to f, abroad, Pleiades only); items left out, by kind and reason;
- types that are in no table, with their counts, the largest first;
- records without a position, without a name in a language of the country, without a unit, without an area; places whose chain leads to two areas;
- heights: from Wikidata with a source, from the height model, from Wikidata without a source, none (section 3.7);
- positions from OCHA; types without a label, by number (nothing is guessed from a number); held types, by number and count;
- joins refused, with both identifiers; pairs within 3 km; aliases and founding dates for a person (at most 200 rows each, and the count);
- the items of must-not-miss that did not become a record, each with its reason. On 26 December, 54 (Turkey), 95 (Iraq), 115 (Syria) and 38 (Indonesia) of the 1,000 have another class or no type.

Outside every repository, in the file of `--blocked-report`: the cases of section 3.2, by entry number and Q number, never with a name.

## 10. What differs from country to country

| | Turkey | Iraq | Syria | Indonesia |
|---|---|---|---|---|
| gazetteer of the ground work | 52,796 | 7,950 | 5,554 | none |
| of these with a position | 45,761 | 814 | 4,053 | – |
| without a label in en, ar or tr | 421 | 5,395 | 22 | – |
| positions from OCHA that rule A uses | none | 34 | 15 | none |
| official list of units in the harvest | none | 18, 101, 294 | none that is used | none that is used |
| Pleiades | yes | yes | yes | no |
| al-Thurayya | yes | yes | yes | no |
| the main trouble | quarters and villages by the ten thousand | places without a position | two items for one town, ancient and modern | subdistricts are two thirds of the records |

## 11. Open points

Everything else was decided by the lead or the founder on 26 December 2026 and stands in the sections above.

1. **Waits for the ground work: lines for `index/`.** Asked on 26 December 2026. Until they are there the importer stops (section 1).
2. **Waits for the ground work: labels of types.** Asked for as `wikidata/labels/`, in Egypt's shape. Q48336 is one type without a label. Until then the importer reports what has no label and does not guess.
3. **Waits for the ground work: the manifest line of Turkey's shapes.** `places/admin-divisions/geoBoundaries-TUR-ADM1-all.zip` stands there as "CC BY 4.0 / ODbL". Its own file says CC BY-SA 2.0. `in_area` does not need it. The outline tests of section 3.3 and the places of section 4.3 (968 in Turkey) do, through E-09.

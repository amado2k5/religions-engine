# Contract: inscriptions

Importer: `tools/ingest/inscriptions.ts`. In `ingest/order.json`: `{ "name": "inscriptions", "run": "inscriptions", "stage": "inscriptions" }`.
The stage `inscriptions` is new and comes after `library`, as the last one. E-11 adds it to `STAGES` in `tools/ingest/run.ts` and amends `docs/engineering/03-data-and-ingest.md`, section 6, and the line on the order in `02-architecture.md`.

It makes one `object` for each inscription, with its text in its own script, its date, its place of finding and its edition.

All counts were measured on 26 December 2026 from the manifest lines (the latest line of a path wins) and from the files that are named. The harvest was still growing.

**Words.** An *edition* is the text as a scholar read it from the stone. *EpiDoc* is a form of XML for editions. A *transliteration* gives the text in Latin letters.
EDH is the Epigraphic Database Heidelberg. IAph is "Inscriptions of Aphrodisias" (King's College London, 2007). DHARMA is a project on the inscriptions of South and Southeast Asia.
Oracc is a collection of cuneiform texts. eBL is the electronic Babylonian Library. PAT, IGLS, CIS and RES are printed collections of inscriptions; a number in one of them names one inscription.

**The most important fact.** EDH, DHARMA and the Urartian texts are under CC BY-SA. The engine has the rule of section 1a for them (`termsOf` and `dataFiles` in `site/lib/licence.ts`), so these inscriptions are written like the others.

The lead's rulings of 26 December 2026 are in the sections. Section 11 holds only what waits for somebody else.

## 1. The manifest lines that it reads

| `source` | `kind` | Turkey | Iraq | Syria | Indonesia | Class | Written |
|---|---|---|---|---|---|---|---|
| `iaph2007` | archive and record | 2 (1,505 inscriptions) | 0 | 0 | 0 | `cc-by` | **yes** |
| `zenodo`, record 18934260 "Public Inscriptions from Palmyra" | `dataset-file` | 0 | 0 | 5 (1,135 inscriptions) | 0 | `cc-by` | **yes** |
| `oracc` | one archive for each project | 0 | 198 (197 archives, 126,772 text files) | 12 (11 archives, 3,739) | 0 | `cc0` | yes: every project whose own statement is open, section 3.6 |
| `edh` | `epidoc-xml`, tables | 1,329 (1,323 inscriptions) | 10 (4) | 300 (294) | 0 | `cc-by-sa` | yes, under section 1a |
| `dharma` | files | 0 | 0 | 0 | 511 (311 inscriptions) | `cc-by-sa` (the 311 lines say so since 26 December 2026, from each file) | yes, under section 1a |
| `oracc-ecut` | archive | 2 (816 texts) | 0 | 0 | 0 | `cc-by-sa` | yes, under section 1a |
| `calfa` | notices | 3 (267 notices for Ani) | 0 | 0 | 0 | `cc-by-sa` | **no**: a machine read them, and 3 of the 267 were checked |

**Found under the name of inscriptions, and not read here**

| `source` | Lines | Why |
|---|---|---|
| `cdli` | 0 / 3 / 4 / 0 | `read-only`: no open licence. A CDLI number (P500443) may stand in `ext`, nothing else |
| `ebl` | 0 / 3 / 0 / 0 | CC BY 4.0. `fragments.json` (73.9 MB) holds literary fragments: works, `contracts/library.md`, section 3.8 |
| `syriaca` | 9,340 / 735 / 679 / 0 | persons, places and works. No inscription |
| `syriac-corpus` | 0 / 633 / 0 / 0 | literary texts: works, the same section |
| `dharma`, folder `nusantara-philology` | 102 editions, 95 plain texts | manuscripts: works, the same section |

## 1a. The rule for CC BY-SA (one rule for all families)

**Built** on 26 December 2026 (decision E29, point M), but for the files of texts and shapes in the last row but one, which the orders that make them write. E-09 and E-10 use it.

The licence of a data file stands in its name, in `data/index.json` beside its sources and their credit, and in words in `data/LICENCES.txt`: a line of the file is a record, and nothing else stands in it. Wikipedia stays a source that is cited: its text is not copied, so it is no data source and has no part in this rule.

1. **Content** from a CC BY-SA source is published with its licence and its credit, marked on the page, in a data file of its own under CC BY-SA. It is never merged into the file under the museum's own licence. The engine already does this for ODbL.
2. **Facts** taken from such a source (a find-spot, a date, a measure, an identifier) are facts. They go into any record, with the source in `src`.

| What the engine does | How |
|---|---|
| `Terms` has a fourth value | `'cc0' \| 'by' \| 'by-sa' \| 'odbl'` |
| `termsOf` of a record with a data source of the class `cc-by-sa` | `by-sa`. This is the safe default. A source counts as a data source when its kind says so, and, whatever its kind, when a text of the record (`x.text[]`, `x.texts[]`, `x.ds`) points to it with its `s` |
| the same, when `x.facts_only` lists that source (`["source/edh"]`) | the source does not count for the terms. The importer writes this key on a record that takes nothing but facts from it |
| the check of `x.facts_only` | `museum check` fails when a text of the record (`x.text[]`, `x.texts[]`, `x.ds`, `desc`) points with its `s` to a source of that list |
| a record with content under CC BY-SA **and** a data source under ODbL | the build stops and names both: the two licences cannot stand in one file |
| another share-alike licence that has no rule | the build stops, as today |
| `dataFiles` | a file of its own for each class and each exact licence: `<class>.cc-by-sa-4.0.jsonl.gz`, `<class>.cc-by-sa-3.0.jsonl.gz`. Nobody has to guess which record has which version |
| `data/index.json` | `"terms": "by-sa"`; its text `about` names the new files |
| the line of the terms (`data.terms.*`), the page of the licences, `llms.txt` | one more part: "records with texts from sources under CC BY-SA are CC BY-SA". Build the sentence from parts, not from one string for each combination |
| the page of the record | beside the text: "Text: <credit>, CC BY-SA 4.0", with a link to the licence |
| a text or a file of shapes (`texts/work/…`, `schema/geo/…`) | a file of its own with `licence` and `credit` at its head, never with another licence in it |
| `EXACT_URL` | also CC BY 2.5, CC BY-SA 2.0, 3.0, 3.0 IGO |

A picture under CC BY-SA keeps its own rule: its credit stands beside it.

## 2. The shape of the files

### 2.1 Palmyra: `datasets/zenodo/palmyra-public-inscriptions/Palmyra_Public_Inscriptions.xlsx`

An Excel file is a zip archive of XML. The first sheet has a head and 1,135 rows. Empty cells are **absent** from the XML: read the column letter of each cell, never its position. Three heads end with a space ("Medium ", "Places ").

| Column | Example | Filled | Rule |
|---|---|---|---|
| `PAT_number` | "9" | 828 | all different |
| `IGLS_number` | "513" | 452 | 282 rows have this and no PAT number, all different |
| `CIS`, `RES` | "2157" | 248, 65 | 5 rows have only RES. 25 rows have none of the four numbers |
| `Year_min`, `Year_max` | "146", "146"; "75", "100"; "-50" | all | negative is BCE. **0 is a filler**: 275 rows have it, 215 of them "0" and "273", the whole life of the city |
| `Language` | "Palmyrene" 677, "Greek" 223, "GrPal" 199, "Latin" 26, "LatGrPal" 8, "LatGr" 1, "LatPal" 1 | all | – |
| `Medium` | "Limestone" 1,093, "Graffitti" 31, "Marble" 4, "Gypsum" 3, "Granite" 2, "Bronze", "Tuff" | nearly all | "Graffitti" is no material |
| `object_type` | "altar" 293, "plaque" 96, "door lintel" 90, "statue console" 90, "unknown fragment" 83 | 1,131 | 4 are missing |
| `topic_primary`, `topic_secondary` | "votive" 341, "honorific" 293, "funerary" 191, "unknown" 159 | – | – |
| `building_name` | "Temple of Nabu"; "Agora"; "unknown" 121 | 665 | "unknown" and "Unknown" are no name |
| `Insitu?`, `secondary_context` | "yes", "no" 940, "unknown"; "in the cella of the Temple of Nabu" | – | – |
| `Latitude`, `Longitude` | "34.549844999999998" | 368 | the point of the building, not of the stone |
| `Names`, `Gods`, `Founder`, `IndA` … | "Moqeimô"; "Nabu" | 863, 340 | spellings differ between columns ("Moqeimô", "Moqîmû") |
| `not_before`, `not_after` | "96", "273" | – | the dates of the **building**. Do not read them as the date of the inscription |
| `random_dates`, `Unnamed: 0_x`, `Year_mean`, `timespan_*`, `*_new` | – | – | traces of a calculation. Not read |

The file has **no text** of any inscription. `_record.json` gives the DOI 10.5281/zenodo.18934260 and four creators (Raja, Steding, Yon, Romanowska).

### 2.2 IAph: `datasets/inscriptions/iaph2007/IAph2007inscriptionsXML.zip`

1,505 files `iAphNNNNNN.xml`, an old form of TEI (`TEI.2`, no namespace, with a `DOCTYPE`). Read the file without loading the `DOCTYPE`.

| Element | Example | Missing or other |
|---|---|---|
| `TEI.2/@id` | "iAph010002" | – |
| `title` | "Building dedication for Aphrodite by C. Julius Zoilos" | always there |
| `rs type="textType"` | "Building dedication" | – |
| `rs type="objectType"`, `rs type="material"` | "lintel", "white marble" | absent: no fact |
| `div n="date"//date` with `notBefore`, `notAfter` | "-0033", "-0001", text "Late first century B.C." | 1,477 files have the numbers. The others have only words such as "Unknown" |
| `div type="edition"/@lang` | "grc" 1,495, "la" 4, none 1 | 5 files have no edition |
| `div type="translation"` | "C. Julius Zoilos, priest of the god Aphrodite, …" | 673 are real. "No translation yet (2007)", "No translation possible.", "No words discernible.", "...", "None" mean: there is none |
| `rs type="found"` | "Temple/Church: lying in the atrium" | – |
| `rs type="lastLocation"` | "Findspot (1980)" | – |
| `rs type="invNo"` | an inventory number | in 597 files |
| `persName` | in 915 files | not joined |
| `div type="bibliography"` | text | 514 were not published before |

Every file says "Creative Commons licence Attribution 2.5" and asks for a link to `http://insaph.kcl.ac.uk/`. The manifest line and figshare (DOI 10.18742/28256156.v1) say CC BY 4.0. **The file wins:** `source/iaph2007` has `x.terms` "CC BY 2.5" and a credit with that link.

### 2.3 EDH: `datasets/edh/edh_data_text.csv` and `epidoc/HDnnnnnn.xml`

A table in UTF-8 with commas; one row an inscription; 1,323, 4 and 294 rows, all `hd_nr` different. An empty cell is the empty string.

| Column | Example | Filled (Turkey / Iraq / Syria) | Rule |
|---|---|---|---|
| `hd_nr` | "HD044000" | all | the identifier |
| `fo_antik` | "Palmyra"; "Libyssa, bei"; "Smyrna?" | 1,133 / 3 / 247 | "bei" is "near", "inter … " is "between", "?" is doubt |
| `fo_modern` | "Tadmur"; "Beyrouth" | 1,113 / 4 / 290 | – |
| `land` | "sy" | all | **wrong** for 43 rows of Berytus (Beirut), which say "sy" |
| `pl_ancient_loc1` | "668331", a Pleiades number | 747 / 4 / 172 | – |
| `koordinaten1` | "34.547951,38.278671" (latitude, longitude) | 1,199 / 4 / 278 | the point of the place |
| `fundstelle` | "Agora, bei"; some in braces "{…}" | – | the spot, in German |
| `aufbewahrung` | "Museum von Palmyra"; "verschollen" (lost) | 236 / 1 / 41 | where it is, in German |
| `i_gattung` | "titsep", "titsac" | 818 / 1 / 105 | the type of the text, table below |
| `denkmaltyp` | "Tafel", "Altar?" | 701 / 1 / 101 | the type of the object, in German |
| `material` | "Kalkstein" | 167 / 1 / 9 | German |
| `hoehe`, `breite`, `tiefe` | "85.0", "121.0", "-37.0" | – | centimetres. A minus sign: the stone is broken, this is what is left |
| `nl_text` | "L" 940/4/275, "G" 196/0/9, "GL" 186/0/8, "PyGL" 1/0/2 | all | Latin, Greek, both, Palmyrene with both |
| `dat_jahr_a`, `dat_jahr_e` | "52" and ""; "101" and "200"; "-27" | start 596 / 2 / 70; end 435 / 1 / 45 | only a start: **the text is of that year** (EpiDoc: "52 AD"). 0 does not occur |
| `atext` | the text with the editor's signs | all | " / " is a new line, " // " a new field |
| `literatur` | "AE 2002, 1509. #" | all | parts divided by "#" |
| `tm_nr` | "198634" | all | a number of Trismegistos. **Not unique**: 2 occur twice in Turkey |
| `people_uris` | "https://www.wikidata.org/wiki/Q1434" | 131 / 2 / 9 | several, divided by spaces |
| `kommentar` | German | 306 in Turkey | not read |

The EpiDoc file has the same data with English words for the types. No inscription has a translation. The photographs were not harvested: they need "separate clearance".

### 2.4 DHARMA: `texts/dharma/nusantara-epigraphy/xml/DHARMA_INSIDENK*.xml`

311 files. **All 311 say CC BY-SA 4.0**. `<repository>` is "as per external metadata" in every file. No file has a place, a date, an object type or a material as a field. They stand only in the title:
"N. 24. River stone from Kambang Purun, at Palembang (ca. 8th c. CE)", "Charter of Kasugihan, 829 Śaka (907-11-18 CE)", "Samalagi ([824 Ś], 902-10-29)". 119 titles have no number that looks like a date.
`div type="edition"/@xml:lang`: "kaw-Latn" 193, "san-Latn" 65, "omy-Latn" 21, "osn-Latn" 14, none 18. The text is a transliteration; the script of the stone is never given. 11 editions are empty.
`div type="translation"` has text in 205 files (English 207 parts, Dutch 6, Indonesian 2).

### 2.5 Oracc: `texts/oracc/<project>.zip`

`<project>/metadata.json`, `<project>/catalogue.json` (absent in 9 of Iraq's 197), `<project>/corpusjson/<P number>.json`. An entry of `catalogue.json` → `members`:

```json
{"id_text":"P500443","designation":"Statue of Idrimi Body Inscription","genre":"Royal Inscription","period":"Middle Babylonian","provenience":"Alalakh","museum_no":"BM 130738","accession_no":"1939,0613.101","primary_publication":"UF 13, 201-268","credits":"Edition by Jacob Lauinger","trans":["en"],"uri":"http://cdli.ucla.edu/P500443"}
```

`members` can be missing (project `aemw`). Other fields were seen in this one project only; the fields of the other projects were not counted. In `corpusjson` a word is a node `{"node":"l","frag":"LUGAL-ku","f":{"lang":"akk-x-mbperi","gw":"king"}}`.
The same text stands in several projects (`aemw-amarna`, `aemw-amarnax`, `aemw-myamarna`).

### 2.6 Calfa: `notices.jsonl`

7,589 notices about Armenian inscriptions; volume 1 (Ani, in Turkey) has 267. A machine read them from a printed book. Three notices of volume 1 were checked by a person. **Not imported.**

## 3. From a field to a record

### 3.1 Object or work

An inscription is an **`object` of the kind `inscription`**. A stone was made once, stands or stood in one place, and has one date. A visitor looks for it by place. A `work` of the kind `inscription-text` is for one text that
stands on many objects (a standard royal inscription, the Res Gestae). No source here says which texts are such; the importer makes no `work`.
Every one has the kind `inscription`, also when it stands on an altar or a sarcophagus. The type of the object is a fact. So a list of inscriptions is complete.

### 3.2 The record

| Key | From | When it is missing |
|---|---|---|
| `id` | `object/<slug>`, section 4 | – |
| `label` | section 3.3 | – |
| `names` | nothing | – |
| `desc` | nothing: a writer's sentence | counted |
| `start`, `end` | section 3.4 | no date; counted |
| `rel` | `found_at` a place (section 5); `held_by` only when `ingest/inscriptions.json` maps the words of the location to a holder | no edge; counted |
| `geo` | only when no place is joined: the point of the row, `geop: "approx"` | none |
| `facts` | `object type`, `material`, `type of text`, `language`, `height`, `width`, `depth` (`"u": "cm"`), `building`, `place of finding` (as the source writes it), `present location`, `inventory number`, `edition` (up to 6 references) | the fact is absent |
| `x.text` | section 3.5 | counted |
| `ext` | section 5 | – |
| `src` | row 0: the data set, `{ "id": "source/edh", "loc": "HD044000", "url": …, "at" }` | – |
| `imp` | 3 | – |
| `x.facts_only` | not used here: these records hold the text or the title of the edition | – |
| `flags` | none from the importer. The gate reads the words. "sarcophagus" and "urn" are no human remains | – |

A dimension with a minus sign is written without the sign, under another key: `height, broken` in place of `height`. A fact has no field for a note.

### 3.3 The label

The label says what it is, where, and its number, so that two hundred epitaphs from Ephesus can be told apart.

- EDH: `<Type of text> from <place> (<hd_nr>)`: "Epitaph from Palmyra (HD044000)". Type from the table below; none: "Inscription". A "?" is dropped from the label and kept in the fact. ", bei" becomes "from near". No ancient name: the modern one. None: "Inscription (HD…)".
- Palmyra: `<Object type> with a <language> inscription, <building> (<number>)`: "Statue base with a Palmyrene inscription, Temple of Nabu (PAT 9)". No building: "…, Palmyra". No type or "unknown fragment": "Fragment with a …".
  Languages: "Palmyrene", "Greek", "Greek and Palmyrene", "Latin", "Latin, Greek and Palmyrene", "Latin and Greek", "Latin and Palmyrene".
- IAph: the title. When two are the same, add the number: "(IAph 1.2)" for `iAph010002`.
- DHARMA: the title without its number at the start and without the brackets at the end: "River stone from Kambang Purun, at Palembang".
- Oracc and eCUT: `designation`.

EDH's codes, with the English word of EDH's own files:

| `i_gattung` | Type of text | `i_gattung` | Type of text |
|---|---|---|---|
| titsep | epitaph | titaccl | acclamation |
| miliarium | milestone | titreiexpl | label |
| tithon | honorific inscription | oratio | prayer |
| titpossfabr | owner's or maker's inscription | indexlaterc | list |
| titoppubpriv | building or dedicatory inscription | diplmil | military diploma |
| titsac | votive inscription | titiurpriv | private legal inscription |
| titiurpub | public legal inscription | elogium | elogium |
| nota | identification inscription | titterm | boundary inscription |

| `denkmaltyp` | Object type | `denkmaltyp` | Object type |
|---|---|---|---|
| Meilenstein | milestone | EhrenVotivsäule | honorific, grave or votive column |
| Stele | stele | EhrenVotivbogen | honorific or votive arch |
| Block | block | Ziegel | tile |
| Statuenbasis | statue base | Platte | slab |
| Tafel | tablet | Stadtbefestigung | fortification |
| Architekturteil | architectural element | Cippus | cippus |
| Altar | altar | Herme | herm |
| Sarkophag | sarcophagus | Grabbau | grave monument |
| Fels | rock face | Schmuck | jewellery |
| Basis | base | Mensa | table |
| Urne | urn | Relief, Statue | relief, statue |
| instrdom | household object | instrmil | military equipment |

| `material` | English | `material` | English |
|---|---|---|---|
| Marmor | marble | Gesteine | stone |
| Marmor, weiß | white marble | Konglomerat | conglomerate |
| Marmor, geädert / farbig | veined or coloured marble | Blei, Bronze | lead, bronze |
| Kalkstein | limestone | Ton | clay |
| Basalt, Travertin | basalt, travertine | Marmor, Granit | marble, granite |

A word that is in no table gives no fact and is listed. It is never translated by the builder.

### 3.4 Dates

| Source | Text | Date |
|---|---|---|
| EDH | start "52", no end | `start` and `end` `{ "y": 52, "p": "year" }` |
| EDH | "101" and "200" | `start` `{ "y": 101, "p": "circa" }`, `end` `{ "y": 200, "p": "circa" }`: a span in which the stone was made |
| EDH | "-27" | `{ "y": -27 }`: EDH, like the engine, has no year 0 |
| EDH, IAph | the span is exactly a century (`ordinalSpan`) | both ends with `"p": "century"` |
| Palmyra | equal years | `"p": "year"` |
| Palmyra | two years | both `"p": "circa"` |
| Palmyra | one of them is 0 | **no date**; counted as "no date in the source" |
| IAph | `notBefore="-0033" notAfter="-0001"` | -33 to -1, both `"p": "circa"`; the words of the element go into `note` |
| IAph | only words ("Unknown") | no date |
| DHARMA | "(907-11-18 CE)", "902-10-29" in the title | `{ "y": 907, "m": 11, "d": 18, "p": "day" }`; the Śaka year goes into `note`: "829 Śaka" |
| DHARMA | "(ca. 8th c. CE)" | 701 to 800, `"p": "century"` |
| DHARMA | only "829 Śaka" or "[824 Ś]" | `dateFromSakaYear(829)`: `{ "y": 907, "p": "circa", "note": "829 Śaka, which is 907 or 908" }`, and the fact `date on the stone` "829 Śaka" |
| Oracc | `period` "Middle Babylonian" | no date. A fact `period`; `in_period` only through a table in the settings |

**The Śaka year.** `dateFromSakaYear` is a new function of `lib/chronology.ts`, beside `dateFromHijriYear` and in its form. The year of the common era is the Śaka year and 78, or one more: the Śaka year begins in spring. The stated year and its calendar are kept in the note and in the fact. The converted span is made by the function, and is never typed by a person or a model. It takes 1 to 1900 and refuses the rest. When the title also gives the full day of the common era, that day is the date.

**Do not give a title of DHARMA to `readSpan`.** It reads "829 Śaka (907-11-18 CE)" as the years 907 to 911. Write the two patterns yourself.
"AH 648" does not occur in these sources; when it does, `dateFromHijriYear(648)` gives circa 1250 with both years in the note.

### 3.5 The text

`x.text` is a list, in the order of the stone: `{ "role": "edition" | "transliteration" | "translation", "lang", "t", "by", "s": 0 }`. A template prints it; no other key holds it.

- EDH: `atext`. Divide it at " // ". A part with Greek letters is `grc`, a part with Latin letters `la`. Another script: `und`, and listed. Keep the editor's signs: `[ ]` lost and restored, `( )` an abbreviation written out. Drop nothing. " / " stays: a template makes the lines.
- IAph: the text of `div type="edition"`: `<lb>` gives " / "; `<supplied>` stands in `[ ]`; `<ex>` in `( )`; `<unclear>` without a sign; `<gap>` gives "[…]"; all other marks are dropped. `<space>` gives one space. White space is made one space.
- DHARMA: the same rule; `role` "transliteration"; `lang` as the file has it ("omy-Latn").
- Oracc: the `frag` of each word, with a space between; `role` "transliteration"; `lang` the most frequent language.
- Palmyra: no text.

A translation stands there **only when the edition has one under the same open licence**: IAph 673 and DHARMA 205 files. A text that says there is none counts as none. The museum may write its own translation later, as a text of its own.
Nothing is translated, corrected or completed by the importer or by a model.

### 3.6 Oracc: which projects, which text

1. **Every project whose own statement is open.** The statement stands in `metadata.json` of its archive; it is read with the licence reader. A project without one, or with a closed one, is held and listed. `epsd2-literary` is held by the engine itself (`oracc_closed` in its `schema/inscriptions.json`), because its text is non-commercial. Its line is `read-only` too (corrected on 26 December 2026, and in force). It is never named in a museum's settings.
2. **One record for one text.** Texts are joined by the catalogue number: `id_text` "P500443" is one tablet or stone. A number that begins with "Q" is a text put together from several objects: it is no object. It gets no record here and is counted.
3. **Which version is shown.** When several projects have the same P number, the order is: a. the project whose archive holds a translation of this text; b. a project that has the text in `corpusjson`; c. a project that has only the catalogue entry. Within a, b and c: the longer text first, then the name of the project in the order of the alphabet. The other projects are named in the fact `also edited in`. Metadata of the shown project win; an empty field is filled from the next one.
4. A catalogue says "trans": ["en"] when the project has a translation. **Whether the archives hold its words was not checked.** Step 2 of E-11 looks. When they do not, the record keeps the address of the project, and rule a counts a project with `trans` that is not empty.
5. **Only texts with a find-spot inside the country.** `provenience` is words ("Alalakh"). `ingest/inscription-places.json` maps them to a place of the museum, or to `"out"`; a person writes it, with a source for each. A text whose words are not in the table is held and listed by its words, the most frequent first.
6. **Measure first.** Before the reader is written, E-11 counts the P numbers with a find-spot in each country. Over 20,000 in one country: it stops and reports.

eCUT (Turkey) has the same form. Its class is `cc-by-sa`: section 1a. It is a project like the others for the rules 2, 3 and 5.

## 4. Class, kind and slug

`object`, kind `inscription`. The slug is the number of the edition, because labels change and are not unique:
`object/edh-hd044000`, `object/palmyra-pat-9` (else `palmyra-igls-513`, else `palmyra-res-2157`), `object/iaph-010002`, `object/dharma-insidenk00024`, `object/oracc-p500443`.
A row without a number (25 at Palmyra) gets no record and is listed: a row number is no identifier.

## 5. Identifiers and joins

`ext`: `edh`, `trismegistos`, `pat`, `iaph`, `dharma`, `cdli` (P numbers). `trismegistos` alone never joins two records, because its numbers repeat.

**The place.**

1. EDH: `gate.join` with `{ "name": <fo_antik as written>, "ext": { "pleiades": { "id", "line": "datasets/edh/edh_data_text.csv" } } }`. The gate's reader `jsonOf` reads JSON only: the work order adds tables. The place must have `ext.pleiades`, which the step `places` gives.
2. IAph and Palmyra: each data set is about one site. The settings name the place (`place/aphrodisias`, `place/palmyra`). The importer checks that the place has the Pleiades number of the settings.
3. DHARMA and Oracc: the place is words only. `ingest/inscription-places.json`, written by a person, maps the words to a place, with a source. DHARMA without a line there: the record is written without a place and listed.
4. A name alone never joins. `fo_modern` never joins.

**The country.** `land` is not trusted. A row with a point is in the country when the point lies in the shape of `schema/geo/`, or not more than 5 km outside it. Measured without the 5 km: Turkey 1,179 inside, 20 outside (coast towns such as Side and Kyme), 124 without a point; Syria 213, 65 and 16.
**The rows outside are counted by place and not imported**: the place lies outside the borders of today. 43 of them are Berytus (Beirut, in Lebanon). `keep` is only for a row whose point is wrong and whose place lies in the country. A row without a point is written when its place is joined; else it is listed.

**Persons.** No person is joined by a name. A `people_uris` address of Wikidata is an identifier that the edition gives: `features` to the person when the museum has a record with that number, and the name stands in the row. SNAP numbers are not used.

**The same stone in two sources.** The Palmyra table and EDH both have stones of Palmyra (1,135 and 35 rows). They share no field. When EDH's `literatur` names "PAT" or "IGLS" with the number, the pair is listed for a person. It is not joined by the machine.

**The edition as a source.** The data set is `src[0]`. Its record (`source/edh`, `source/iaph2007`, `source/palmyra-public-inscriptions`, `source/oracc`, `source/dharma-nusantara`) stands in the museum's `schema/sources.json` with kind `database` or `dataset`, its licence and its credit. The step stops when one that it needs is missing. A printed edition ("AE 2002, 1509") is a fact, not a source: nobody opened that book.

## 6. What is left out, and why

- Withdrawn and unfinished lines; everything with a class that is not copied (`cdli`).
- Calfa: a machine reading.
- Texts of Oracc with a "Q" number, and `epsd2-literary` (section 3.6).
- Rows whose place lies outside the country, Berytus among them.
- Photographs. EDH's need a clearance; IAph's are named and not in the archive.
- German commentary, people's data, and scholars' working columns.
- The hard block reads the label, the names of places, the edition line and the address **at the door**. None of the lines of these sources was caught on 26 December 2026.
- Curses and insults in ancient texts stay in `x.text`; the label never quotes the text.
- "gift", "purchase", "find": never written. "found at" means only that the edition gives a place of finding.
- Texts of mosques and graves with verses of the Qur'an: none in these sources. If one comes, the verse is not copied; its reference is named.

## 7. Worked examples

### 7.1 Palmyra (Syria), from the table

```json
{"source":"zenodo","source_id":"18934260/Palmyra_Public_Inscriptions.xlsx","local_path":"datasets/zenodo/palmyra-public-inscriptions/Palmyra_Public_Inscriptions.xlsx","source_url":"https://zenodo.org/api/records/18934260/files/Palmyra_Public_Inscriptions.xlsx/content","license":"cc-by-4.0 (Zenodo record 18934260, DOI 10.5281/zenodo.18934260)","license_class":"cc-by","sha256":"31f9418106f002db8f6cb0d15481df6fb3b19d864a4ecaa8042303e3875512fb","file_size_bytes":315943,"timestamp_utc":"2026-12-26T10:36:54Z","kind":"dataset-file","title":"Public Inscriptions from Palmyra"}
```

The row: `PAT_number` 9, `Year_min` 146, `Year_max` 146, `Language` Palmyrene, `Medium ` Limestone, `Founder` Moqeimô, `topic_primary` votive, `topic_secondary` honorific, `object_type` statue base, `building_name` Temple of Nabu,
`Latitude` 34.549844999999998, `Longitude` 38.270372999999999, `Insitu?` no, `secondary_context` "in the cella of the Temple of Nabu", `Gods` Nabu, `not_before` 96, `not_after` 273.

```json
{"id":"object/palmyra-pat-9","kind":"inscription","label":"Statue base with a Palmyrene inscription, Temple of Nabu (PAT 9)",
 "start":{"y":146,"p":"year","s":0},"end":{"y":146,"p":"year","s":0},
 "rel":[["found_at","place/palmyra",{"s":0}]],
 "facts":[{"k":"object type","v":"statue base","s":0},{"k":"material","v":"limestone","s":0},{"k":"type of text","v":"votive, honorific","s":0},
          {"k":"language","v":"Palmyrene","s":0},{"k":"building","v":"Temple of Nabu","s":0},{"k":"place of finding","v":"in the cella of the Temple of Nabu","s":0}],
 "ext":{"pat":"9"},
 "src":[{"id":"source/palmyra-public-inscriptions","loc":"PAT 9","url":"https://zenodo.org/records/18934260","at":"2026-12-26"}],
 "prov":{"by":"ingest/inscriptions","v":1},"imp":3}
```

146 is the year of the text; 96 and 273 belong to the temple and are not used. The point is the temple's and is not used, because the place is joined.

### 7.2 Palmyra, from EDH: a record under CC BY-SA

Line: `datasets/edh/epidoc/HD044000.xml`, class `cc-by-sa`, statement "CC BY-SA 4.0 (Epigraphic Database Heidelberg open data: 'All data can be reused under the CC BY_SA 4.0 licence')", page `https://edh.ub.uni-heidelberg.de/edh/inschrift/HD044000`. The fields stand in section 2.3. Its terms are `by-sa`: it goes into `object-by-sa.jsonl.gz`, and its page shows "CC BY-SA 4.0" beside the text.

```json
{"id":"object/edh-hd044000","kind":"inscription","label":"Epitaph from Palmyra (HD044000)",
 "start":{"y":52,"p":"year","s":0},"end":{"y":52,"p":"year","s":0},
 "rel":[["found_at","place/palmyra",{"s":0}]],
 "facts":[{"k":"object type","v":"tablet","s":0},{"k":"material","v":"limestone","s":0},{"k":"type of text","v":"epitaph","s":0},{"k":"language","v":"Greek and Latin","s":0},
          {"k":"height","v":85,"u":"cm","s":0},{"k":"width","v":121,"u":"cm","s":0},{"k":"place of finding","v":"Agora, bei","s":0},
          {"k":"present location","v":"Museum von Palmyra","s":0},{"k":"edition","v":"AE 2002, 1509","s":0}],
 "ext":{"edh":"HD044000","trismegistos":"198634"},
 "src":[{"id":"source/edh","loc":"HD044000","url":"https://edh.ub.uni-heidelberg.de/edh/inschrift/HD044000","at":"2026-12-26"}],
 "prov":{"by":"ingest/inscriptions","v":1},"imp":3,
 "x":{"text":[{"role":"edition","lang":"la","t":"Haeranes Bonne Rabbeli / f(ilius) Palmyrenus phyles Mithenon / sibi et suis fecit.","s":0},
              {"role":"edition","lang":"grc","t":"Ἔτους γξτʹ μηνὸς Ξανδικοῦ, / Αἱρανης Βωνναίου τοῦ Ῥαββηλου / Παλμυρηνὸς φυλῆς Μειθηνων ἑαυτῷ / καὶ Βωννη πατρὶ αὐτοῦ καὶ Βααλθηγα μητρὶ / αὐτοῦ εὐνοίας ἕνεκεν καὶ ἰδίοις αὐτοῦ.","s":0}]}}
```

`foto_nr` names a picture. It is not harvested and not used. Pleiades 668331 is "Palmyra" in the row and in the place record.

## 8. Settings: `ingest/inscriptions.json`

```json
{ "v": 1, "off": [], "sites": {}, "holders": {}, "keep": [] }
```

| Key | Default | Meaning |
|---|---|---|
| `off` | `[]` | sources that are not read |
| `sites` | `{}` | Syria: `{ "zenodo:18934260": { "place": "place/palmyra", "pleiades": "668331" } }`; Turkey: `{ "iaph2007": { "place": "place/aphrodisias", "pleiades": "638753" } }`. A data set without an entry is held |
| `holders` | `{}` | words of a present location, and the holder that they mean |
| `keep` | `[]` | numbers of inscriptions whose point is wrong and whose place lies in the country |

An unknown key stops the step.

## 9. Its report

Counted for each source: rows, records, held (by reason), without a date, a place, a text, a translation, an object type. Rows by language.
Listed: rows without a number; rows outside the country, by place, with their number; Oracc's words of places that are in no table; projects held; words in no table; places that did not join; pairs that may be the same stone; dates that were refused.

| | Turkey | Iraq | Syria | Indonesia |
|---|---|---|---|---|
| Palmyra table, IAph | 1,505 | – | 1,110 (1,135 less 25) | – |
| EDH, at most | 1,323 | 4 | 229 (294 less 65 outside) | – |
| DHARMA | – | – | – | 311 |
| eCUT, Oracc | at most 816 | not measured | not measured | – |

The 5 km at the coast let some of the 20 and 65 rows in again. How many rows without a point are written depends on the step `places`.

## 10. What differs

| | Palmyra table | IAph | EDH | DHARMA | Oracc |
|---|---|---|---|---|---|
| Country | Syria | Turkey | Turkey, Iraq, Syria | Indonesia | Iraq, Syria |
| File | Excel | zip of XML | table, XML | XML | zip of JSON |
| Text | none | yes, with signs | yes, with signs | transliteration | transliteration |
| Translation | none | 673 | none | 205 | not checked: section 3.6 |
| Date | two years | numbers and words | two years | in the title | a period |
| Place | the settings | the settings | Pleiades | words | words |
| Year 0 | means "not known" | does not occur | does not occur | – | – |

## 11. Open points

Only what waits for somebody else. Everything else is decided above.

1. **Waits for the ground work: a source for inscriptions of the Islamic era.** The search runs. No Arabic, Ottoman or Persian inscription is in any source of the four countries, and none from Aceh. Konya has 18 rows of EDH, all Roman. Until a source exists, these inscriptions are a writer's work in **each museum's library order**, from cited books: one record for each, with its text only when the book is open.

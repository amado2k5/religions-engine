# Contract: objects of open museum collections

Importer: `tools/ingest/objects.ts`. In `ingest/order.json`: `{ "name": "objects", "run": "objects", "stage": "objects" }`.
It needs one new row in `ENGINE_IMPORTERS` of `tools/ingest/run.ts`: `objects: 'objects.ts'`.

It turns the open data of twelve holders into records of the class `object`, each with its pictures. The museum files an
object by **the place it comes from**, never by the city of the holder. The harvest found its files by search words, so many
of its lines are not from the country at all. The importer therefore decides the origin again, from the holder's own fields.

All counts are of **26 December 2026**. The harvest grows: count again before you start. "Holder" is the museum that keeps
the thing. "Line" is one line of a manifest. All paths are relative to `/Volumes/LaCie/<country>-museum-raw/`.

## 1. What it reads

Live lines (withdrawn lines are not in these numbers). `md` is a line of a record file, `img` of a picture.

| `source` | Kinds of line used | Turkey | Iraq | Syria | Indonesia |
|---|---|---|---|---|---|
| `met` | `metadata`, `image` | 2,467 md, 2,467 img | 2,834 md, 2,831 img | 1,327 md, 1,326 img | 1,303 md, 1,303 img |
| `cleveland` | `metadata`, `image` | 1,384 md, 1,376 img | 227 md, 222 img | 140 md, 135 img | – |
| `rijksmuseum` | `metadata`, `image` | 1,585 md; 1,394 img, **never read** (below) | 327 md | 444 md | 4,623 md |
| `berlin-muenzkabinett` | `metadata`, `image` | 1,242 md (621 coins), 1,226 img | 412 md (206 coins), 412 img | 158 md (79 coins), 158 img | – |
| `princeton` | `metadata`, `image` | 1,275 md, 537 img | 124 md, 120 img | 250 md, 239 img | – |
| `walters` | `metadata` | 843 | 274 | 45 | – |
| `aic` | `metadata` | 337 | 7 | 183 | 126 |
| `mia` | `metadata` | 270 | 59 | 117 | – |
| `nga` | `dataset-file`, `image` | 5 files, 50 img (85 rows) | 5 files, 11 img (22 rows) | 5 files, 9 img (14 rows) | – |
| `smithsonian` | `metadata` (one file for each unit) | 8 files, 8,145 rows | 10 files, 5,563 rows | 10 files, 2,509 rows | 9 files, 12,747 rows |
| `penn-museum` | `dataset-file` | 1 file, 2,104 rows | 1 file, 42,242 rows | 1 file, 1,867 rows | 1 file, 2,872 rows |
| `wellcome` | `metadata`, `image` | 330 md, 330 img | 24 md, 24 img | 85 md, 82 img | – |
| `ans` | none: every line is withdrawn | 0 (5,842 withdrawn) | 0 (1,728 withdrawn) | – | – |

`aic` is the Art Institute of Chicago, `mia` the Minneapolis Institute of Art, `nga` the National Gallery of Art in Washington,
`ans` the American Numismatic Society. `berlin-muenzkabinett` is the coin cabinet of the Berlin State Museums.

Rows of the Smithsonian by unit (Turkey / Iraq / Syria / Indonesia): `nmah` 3,905 / 274 / 158 / 410; `nmnhanthro` 1,960 / 4,123 / 1,358 /
8,244; `chndm` 142 / 12 / 84 / 70; `saam` 69 / 3 / 8 / 6; `fsg` 6 / 4 / 253 / 2; `sil` 2,063 / 1,147 / 648 / 4,015.

Never read by this importer:

- **`sil`**: the catalogue of the Smithsonian Libraries. Its rows are books, not objects.
- The kinds `dump` (`museums/walters/art.csv` and `museums/walters/media.csv`), `derived-id-list` (`met`) and `file` of `penn-museum`
  (`museums/penn/Penn_Museum_Collections_Data.csv`, the whole collection of the world). The record files hold the same rows.
- **The `.jsonld` file of a Berlin coin.** Each coin has two record files. The `.json` file is the richer one. Skip a path that ends in `.jsonld`.
- Pakistan, Yemen, Sudan and Algeria have no lines yet. The importer then makes no record and does not fail.

- **Every picture of a holder on the list `no_pictures_from`** (section 7). Today that is the Rijksmuseum: 1,394 pictures of Turkey.

Maps (`icgc`) belong to the family `maps`. Pictures with no object behind them (`wikimedia-commons`, `gertrude-bell`, `nasa`, `esa`,
`dvids`, `awm`) belong to the family `commons`.

## 2. Input files and their shape

An empty value is written differently by each holder. Treat all of these as **missing**: no key, `null`, `""`, a text of blanks, `[]`, `{}`,
and, where the table says so, `0`.

### met: `met-open-access/metadata/<objectID>.json`, picture `met-open-access/images/<objectID>.jpg`

One flat object. Missing is `""`.

| Field | Example | Notes |
|---|---|---|
| `objectID`, `accessionNumber` | `30690`, `"36.25.2079"` | |
| `title`, `objectName`, `classification` | `"Spear"`, `"Spear"`, `"Shafted Weapons"` | English |
| `objectDate`, `objectBeginDate`, `objectEndDate` | `"late 18th century and early 19th century"`, `1750`, `1850` | |
| `medium`, `dimensions`, `creditLine`, `department` | `"Wood, silver, steel"` | |
| `geographyType` | `""`, `"Made in"`, `"Attributed to"`, `"Country of Origin"`, `"From"`, `"Found/excavated"`, `"Excavated in"`, `"Found"`, `"Probably made in"`, `"Used"` | says what the place fields mean |
| `country`, `region`, `subregion`, `state`, `city`, `locale`, `locus`, `excavation`, `river` | `"Iraq or Iran"`, `"probably from Palmyra"` (`subregion`), `"probably Konya"` (`city`) | a doubt can stand inside the text |
| `culture`, `period`, `dynasty`, `reign` | `"Aceh, Sumatra; lock, British"` | |
| `isHighlight`, `primaryImage`, `additionalImages`, `objectURL`, `objectWikidata_URL` | `false`, an address, a list | only the primary picture is in the harvest |

### cleveland: `cleveland-open-access/metadata/<id>.json`, picture `cleveland-open-access/images/<id>.jpg`

| Field | Example | Notes |
|---|---|---|
| `id`, `accession_number`, `url` | `140425`, `"1964.359"`, `"https://clevelandart.org/art/1964.359"` | |
| `title`, `type`, `department` | `"Tomb Relief"`, `"Sculpture"` | `type` is a broad group |
| `creation_date`, `creation_date_earliest`, `creation_date_latest` | `"230 CE"`, `230`, `230`; also `"1100s"` | `1100s` is the 12th century here |
| `culture` | `["Syria, Palmyra"]`, `["Iran, Seljuk Period, 11th-12th Century"]` | a list. The place stands here |
| `find_spot` | `null` | nearly always |
| `technique`, `measurements`, `creditline` | `"limestone"`, `"Overall: 55.3 x 73.7 x 18.5 cm (…)"`, `"Leonard C. Hanna Jr. Fund"` | `dimensions` holds numbers in metres: do not use it |
| `provenance` | `[{"description":"H. Herzer & Co., Munich","date":"by 1964","footnotes":…,"sortorder":…}]` | a list, or `[]` |
| `external_resources.wikidata` | `["https://www.wikidata.org/wiki/Q80038619"]` | on nearly every file |
| `description` | text with `<br>` | read for flags only |

### rijksmuseum: `museums/rijksmuseum/metadata/<object number>.json`, picture `museums/rijksmuseum/images/<object number>.jpg`

`{ "_harvest": {…}, "record": {…} }`. `record` is Linked Art, a JSON form for museum data. **Any value that can be a list may also be a single
object.** `notation` too. Write one helper that always gives a list. Types are named by numbers of the Getty thesaurus (AAT).

| What | Where in `record` | Example |
|---|---|---|
| own number | `id` | `"https://id.rijksmuseum.nl/20096238"` → `20096238` |
| object number | `identified_by[]`, type `Identifier`, `classified_as[].id` ends in `300312355` | `"KOG-MP-1-4360"` |
| title | `identified_by[]`, type `Name`; language id ends in `300388256` (Dutch) or `300388277` (English) | `"Atjeh, Sumatra, sultanah Inayat Shah, mas"`. English on 2 to 4 of 90 looked at |
| kind | `classified_as[].notation` | `{"@language":"en","@value":"coin"}`, or Dutch alone: `"mas"` |
| material, technique | `made_of[].notation`, `produced_by.technique[].notation` | `"gold (metal)"`, `"striking (metalworking)"` |
| place | `produced_by.took_place_at[]` and `produced_by.part[].took_place_at[]` | `equivalent[].id`: `"http://www.wikidata.org/entity/Q1823"`; `notation`: `"Atjeh"` |
| date | `produced_by.timespan`: `begin_of_the_begin`, `end_of_the_end`, and the English `Name` | `"1678-01-01T00:00:00Z"`, `"1688-12-31T23:59:59Z"`, `"1678 - 1688"` |
| credit line | `referred_to_by[]`, class `300026687` | `"On loan from the Koninklijk Oudheidkundig Genootschap"` (English), `"Bruikleen van het …"` (Dutch) |
| dimensions | `referred_to_by[]`, class `300435430` | `"diameter 1.3 cm x weight 0.55 g"` (English). Write `; ` for ` x ` between two named measures |
| description | `referred_to_by[]`, class `300435452` | Dutch. For flags only |
| permanent address | `equivalent[].id` on `hdl.handle.net` | `"http://hdl.handle.net/10934/RM0001.COLLECT.814889"` |

`_harvest.match_tier`, `_harvest.matched_terms` and `_harvest.object_type` are notes of the harvest. They decide nothing.

### berlin-muenzkabinett: `images/berlin-muenzkabinett/<id>/<id>.json`, pictures `<id>_vs.jpg` (front) and `<id>_rs.jpg` (back)

| Field | Example | Notes |
|---|---|---|
| `ikmk_mds_id`, `title`, `permalink` | `18200075` | German title |
| `mint[0]` | `mint_name_en` `"Aspendus"`, `mint_nomisma_id`, `mint_geoname_id`, `country_name_en` | the mint can lie in another country (Miletus in the harvest of Syria) |
| `date_verbal`, `year_start`, `year_end` | `"ca. 440-420 v. Chr."`, `"-440"`, `"-420"` | `"0"` is missing |
| `item.item_en`, `material.material_name_en`, `weight`, `diameter`, `die_axis` | `"Coin"` | |
| `accession`, `access_year`, `access_type.access_type_name` | `"1875 Prokesch-Osten"`, `"Kauf"` | German |
| `avers` and `revers`: `photographer`, `copyright.short` | | front and back |

### princeton: `museums/princeton/metadata/<objectid>.json`, picture `museums/princeton/images/<objectid>.jpg`

All below `record`: `objectid`, `objectnumber`, `displaytitle`, `displaydate`, `datebegin`, `dateend` (`0` is missing), `medium`, `creditline`,
`classification` (`"Metal"`: a broad group), `terms[].term`, `cultures[]`, `periods[]`, `texts[]` (`textpurpose` `"Provenance"`, `textentryhtml`), and
`geography[]` with `displaygeography` and `code`: `"Place made"`, `"Place excavated"`, `"Place collected"`, `"Place depicted"`.
**Never use `daterange`**: it names a section of the gallery (`"15000-2000 B.C."`), not the object.

### walters: `museums/walters/metadata/<ObjectID>.json`

All below `object`; every value is text: `ObjectID`, `AccessionNumber` `"42.569"`, `ObjectName` `"cylinder seals"`, `Title`, `DateText`
`"ca. 2334-2193 BCE (Akkadian)"`, `DateBeginYear` `"-2334"`, `DateEndYear`, `Medium`, `Culture` `"Akkadian"`, `Period`, `Classification`,
`Provenance`, `CreditLine`, `Description` (HTML), `ResourceURL`. There is **no place field**, and no picture in the harvest.

### aic: `museums/aic/metadata/<id>.json`

Flat: `id`, `main_reference_number` `"1947.928"`, `title`, `date_display` `"1775/1825"`, `date_start`, `date_end`, `place_of_origin` `"Syria"`,
`medium_display`, `classification_title` `"glass"` (broad), `credit_line`, `provenance_text`. No pictures.

### mia: `museums/mia/metadata/<id>.json`

Below `record`: `id`, `accession_number`, `title`, `object_name`, `classification`, `medium`, `dated` `"19th century"`, `country` `"Iran, Iraq"`,
`culture`, `style`, `creditline`, `text`. No numbers for the date, no pictures.

### nga: `datasets/nga/objects.csv`, pictures `images/nga/<objectid>/<uuid>.jpg`

Columns: `objectid`, `accessionnum`, `title`, `displaydate`, `beginyear`, `endyear`, `medium`, `inscription`, `attribution`, `provenancetext`,
`creditline`, `classification`, `wikidataid`. The rows are nearly all Western prints and drawings that show the country.

### smithsonian: `museums/smithsonian/<unit>/records.jsonl`

One record on each line. A file of a unit without records holds one blank line (`naa`, `sia`, `eepa`, `fsa`, `hsfa`): skip blank lines.
`content.descriptiveNonRepeating`: `record_ID`, `title.content`, `record_link`, `guid`, `metadata_usage.access` (`"CC0"`).
`content.freetext`: lists of `{ "label", "content" }`:

| List | Labels to use | Not to use |
|---|---|---|
| `date` | `"date made"`, `"Date"`, `"Date made"` | **`"Accession Date"` and `"Collection Date"`: the day it came to the museum, never the day it was made** |
| `place` | `"place made"`, `"made in"`, `"Origin"`, `"Place"` | |
| `identifier` | `"Accession Number"`, `"USNM Number"`, `"ID Number"`, `"catalog number"` | |
| `culture`, `objectType`, `physicalDescription`, `creditLine` | all | |
| `name` | `"Donor Name"` and makers, as facts | |

### penn-museum: `museums/penn/penn-museum-<country>.csv`

One row for each object: `Record URL`, `identifier`, `curatorialSection`, `objectName`, `nativeName`, `title` (mostly empty), `creditLine`,
`description`, `placeName` `"Iraq,Tepe Gawra"` (also `"… (uncertain)"`), `locus`, `culture`, `period`, `material`, `technique`, `iconography`,
`dateMade` `"3100-2800 BCE"`, `earlyDate`, `lateDate`. No pictures.

### wellcome: `museums/wellcome/metadata/<id>.json`, picture `museums/wellcome/images/<id>.jpg`

`locations[0].credit`, `locations[0].license.id`, `source.title`, `source.id`, `source.genres[].label`, `source.subjects[].label` with
`concepts[].type` (`"Place"`). It has **no origin, no date and no accession number**. These are pictures, not objects: section 4, rule 3.

## 3. The records: which field becomes what

Everything in a fact stands in the holder's words, in the holder's language, on one line, without HTML. A missing value makes no fact. It is counted.

| Key of the record | Rule | When it is missing |
|---|---|---|
| `id` | section 5 | never missing |
| `kind` | `objectKind({ name, title, classification })` of `tools/ingest/lib/object-kind.ts`, with the arguments of section 10 | the function gives `artefact` |
| `label` | the English title, cut at a word to 90 letters with `…` | see "The label" below |
| `names[]` | a title that is not English: `{ "t": title, "lang": "nl" or "de", "s": 0 }`; Penn's `nativeName` goes into a fact `native name`, because its language is not given | no names |
| `desc` | **never written.** The text of a holder is not the museum's sentence | – |
| `start`, `end` | section 6 | no date; counted |
| `rel` `held_by` | the record of the holder, section 5 | the step stops: the museum's `schema/holders.json` lacks the row |
| `rel` `found_at`, `made_in`, `minted_at`, `from_place` | section 4 | no edge; counted |
| `facts[]` | `accession number`, `object name`, `classification`, `place of origin`, `find place`, `culture`, `period`, `medium`, `technique`, `dimensions`, `inscription`, `date in the words of the holder`, `credit line`, `provenance` (one fact for each entry), `acquisition` | no fact |
| `ext` | the holder's own number (section 5), and `wikidata` where the holder's file gives it | no `wikidata` |
| `img[]` | the ids of the pictures made in the same step | no `img` |
| `imp` | `Importance.load().of(id) ?? importanceByRule({ highlight, picture, spot })`. `highlight` is `isHighlight` of `met`; `spot` is true with a `found_at` edge | – |
| `src[0]` | `{ "id": "<the holder's source, section 5>", "loc": accession number, "url": page at the holder, "at": gate.dayOf(path) }` | – |
| `x` | `{}`; the engine adds nothing here | – |

**The label.** Use the first that is there: (1) the English title; (2) for Smithsonian and Penn the object name, first letter large; (3) for a title in
another language: `<Kind> from <label of the place record>, <years>`, for example `Coin from Aceh, 1678 to 1688`, with the kind's name from
`schema/kinds.json`, and without the part that is not known; (4) `<Kind>, <accession number>`. Then `englishTitle(rec)` of `tools/ingest/lib/english-titles.ts`
puts in the title that a person wrote, if there is one. Nearly all of the 6,979 Rijksmuseum records have a Dutch title: they keep the built label until then.

**Materials and techniques.** The engine has no list of them: `schema/values.json` holds only occupations, offices and titles. So they stay facts in the
holder's words: `medium` and `technique`. Do not translate, split or tidy them.

**Provenance.** The facts `provenance`, `credit line` and `acquisition` repeat the holder word for word. The importer never writes "gift", "purchase", "found",
"excavated" or "bought" by itself. So the German word `Kauf` stays `Kauf`. What a holder says of an acquisition in colonial times stands as the holder says it.
A judgement on it is a text of the museum, written by a person.

## 4. Where an object comes from

### Rule 1. Home, elsewhere, both or neither

Read the place fields of the holder (section 10). Only when all of them are empty, read culture and period. Give the texts to `placeReader` of
`tools/ingest/lib/commons-places.ts`, with the word lists `home` and `elsewhere` of the settings.

| Answer | What happens |
|---|---|
| `home` | an object record |
| `both` ("Iraq or Iran", "Egypt or Syria") | an object record, **no place edge**; the words go into the fact `place of origin`; counted |
| `elsewhere` | **no object record**; counted, with ten examples; then rule 3 |
| `neither`, and the culture is a word of `cultures` in the settings | an object record, no place edge, the words in the fact `culture`; counted |
| `neither`, and it is not | held for a person: "names no place that the lists know" |

The harvest's own `match` is no proof. Cleveland 113886 "Harpy" (`"Iran, Seljuk Period, 11th-12th Century"`) and a leaf from "Seljuk Iran" (118471) stand in the harvest of Turkey.
In a sample of up to 90 records for each holder and country, `elsewhere` was: Cleveland Iraq 43 of 90, Rijksmuseum Iraq 56 of 90, Rijksmuseum Turkey 43 of 90,
Met Turkey 16 of 90. For Walters Turkey 88 of 90 were `neither`: it names only a culture such as "Ottoman" or "Byzantine".

### Rule 2. The edge

One edge for each object, at most two (found and made). **The predicate says what the holder says, and no edge carries a caveat (`cert`).**

| The holder says | Edge |
|---|---|
| Met `Found/excavated`, `Excavated in`, `Found`; Princeton `Place excavated`; Cleveland `find_spot` | `found_at` |
| Met `Made in`; Princeton `Place made`; Rijksmuseum `took_place_at` (it stands under `produced_by`); Smithsonian `place made`, `made in` | `made_in` |
| Berlin `mint[0]`; a Rijksmuseum object of the kind `coin` with `took_place_at` | `minted_at` |
| Met `""`, `Country of Origin`, `From`, `Attributed to`; Cleveland `culture`; AIC `place_of_origin`; Mia `country`; Smithsonian `Origin`, `Place`; Penn `placeName` | `from_place` |
| Met `Probably made in`, or any of the above with a word of doubt at the place | no edge to that place. A wider place that the same holder gives without a doubt takes the edge `from_place`; if there is none, no edge. The holder's words, with the doubt, stand in the fact `place of origin` or `find place` |
| Met `Used`; Princeton `Place collected` | none: a fact `place used` or `place collected` |
| Princeton `Place depicted` | none, and it is no origin |

`from_place` is new: "comes from", as the holder states it. It says neither made nor found. Order E-13 adds it to `schema/predicates.json`, after `minted_at`:

```json
"from_place": {"out": "Comes from", "in": "Objects that come from here"}
```

`found_at`, `made_in` and `minted_at` are in the schema already. `made_in` stands only where the holder says made; `found_at` only where the holder says found or excavated. Three lists of place predicates in the code need the new word too:
`ALONE` in `site/kit/views.ts`, `KIN_PLACE` in `site/lib/place-in-time.ts` (after `minted_at`) and `PLACE` in `tools/ingest/lib/ledger.ts` (after `minted_at`). The two places that read `found_at` for the words "found at" (`site/kit/views.ts`, `site/lib/store.ts`) stay as they are.

Words of doubt: `probably`, `possibly`, `perhaps`, `said to be`, `uncertain`, `reportedly`, `?`. Example: Met `country` "Syria", `subregion` "probably from Palmyra" gives `from_place` Syria when the table `places` has Syria, and none to Palmyra.
Penn's `placeName` is an origin and no statement of a find, although much of it was dug up: the column does not say so.

The place is joined **by identifier only**. The settings hold a table `places`: a word, the name that stands beside the identifier in the Wikidata file, the
identifier, and the manifest path of that file. Take the most exact place word that is in the table (city before region before country). Then:

```ts
gate.join(`\`${id}\`, from_place`, { name: row.name, ext: { wikidata: { id: row.id, line: row.line } } }, ['place', 'monument', 'area'])
```

- Name every `row.line` in `gate.want(…)` and pass it in `reads` of `gate.add`.
- **Ask once for each row of the table and keep the answer in a `Map`.** Each call reads and unpacks a large file.
- The Rijksmuseum gives the Wikidata number itself (`equivalent`). Look the number up in the table. A number that is not there is listed, not joined.
- A place word that is not in the table gives no edge. The word stays in the fact and is listed in the report with its count.
- Never join a place by its name alone: the gate refuses it, because a place has no years to compare.

### Rule 3. A view of the country that was made elsewhere

A Dutch print of Baghdad is not an object of Iraq. It may be a good picture of Iraq. So for a line that rule 1 calls `elsewhere`, and for **every** line of
`nga` and `wellcome`:

- no object record;
- when the line has a picture that may be copied, a record `media/<source>-<number>` of the kind `image`, with the set `views-<source>`;
- `depicts` only when a **subject field** of the holder names a place of the table `places` (Wellcome `subjects` with the type `Place`, Princeton `Place depicted`).
  A word in a title makes no edge;
- without a picture: counted, no record.

A line of `wellcome` whose title or subjects name a plant of the settings' list `not_the_country` ("turkey rhubarb") is left out and counted.

## 5. Identifiers, addresses and joins

| `source` | id of the object | key in `ext` | `src.id`, for a museum that has none yet | holder record |
|---|---|---|---|---|
| `met` | `object/met-<objectID>` | `met` | `source/met` | `holder/metropolitan-museum-of-art` |
| `cleveland` | `object/cleveland-<id>` | `cleveland` | `source/cleveland` | `holder/cleveland-museum-of-art` |
| `rijksmuseum` | `object/rijksmuseum-<object number>` | `rijksmuseum` (the number in `id`) | `source/rijksmuseum` | `holder/rijksmuseum` |
| `berlin-muenzkabinett` | `object/berlin-<ikmk_mds_id>` | `berlin` | `source/berlin-muenzkabinett` | `holder/muenzkabinett-berlin` |
| `princeton` | `object/princeton-<objectid>` | `princeton` | `source/princeton` | `holder/princeton-university-art-museum` |
| `walters` | `object/walters-<ObjectID>` | `walters` | `source/walters` | `holder/walters-art-museum` |
| `aic` | `object/aic-<id>` | `aic` | `source/aic` | `holder/art-institute-of-chicago` |
| `mia` | `object/mia-<id>` | `mia` | `source/mia` | `holder/minneapolis-institute-of-art` |
| `nga` | none (rule 3): `media/nga-<objectid>` | `nga` | `source/nga` | `holder/national-gallery-of-art` |
| `smithsonian` | `object/si-<siSlug(record_ID)>` | `si` | `source/smithsonian` | by unit: `holder/national-museum-of-american-history` (`nmah`), `holder/national-museum-of-natural-history` (`nmnhanthro`), `holder/cooper-hewitt` (`chndm`), `holder/smithsonian-american-art-museum` (`saam`), `holder/national-museum-of-asian-art` (`fsg`) |
| `penn-museum` | `object/penn-<identifier>` | `penn` | `source/penn-museum` | `holder/penn-museum` |
| `wellcome` | none (rule 3): `media/wellcome-<id>` | `wellcome` | `source/wellcome` | `holder/wellcome-collection` |

1. The part after the first hyphen is `slugify(…)` of the holder's number (small letters, digits, hyphens). No word of a title goes into an id. So a second
   run, a new title and a new country give the same id. Take it with `gate.registry.mint('object', [slug], ['met:30690'])`.
2. The part before the first hyphen has **no hyphen**, because the address of a picture is made from it: `media/met-30690` has the base `met/30690`.
3. The first picture of an object has the id of the object with `media/`. Berlin has two: `media/berlin-<id>-vs` and `media/berlin-<id>-rs`.
4. Two numbers of one holder that give one slug: the second gets `-2` from `mint`. List it.
5. **The same thing in two harvests** joins by `wikidata`. The gate does it (`twins`): the file of the record must hold the number **beside the record's
   label**. It does not hold a bare number inside an address: so a Cleveland object with `ext.wikidata` meets its Wikidata record only when the Wikidata file is
   among `reads`. The importer does not search for it. Never join two objects by title, or by accession number across holders. So two records of one thing are possible; this is accepted.
6. The records of `schema/holders.json` and `schema/sources.json` belong to the museum and are made by the step `base`. The importer makes none. When a row is
   missing, stop with one message that names every missing id.
7. **`src.id` is the museum's.** The importer reads it from the museum: the `source` of the holder's row in `schema/holders.json`; where no row has the holder, the row of `schema/sources.json` with the host of the holder
   (`sourcesOfHost`, `tools/lib/holder-sources.ts`). Two museums may call one source by two names (`source/met` in Turkey and Indonesia, `source/met-open-access` in Iraq, Syria and Yemen): judged pages cite both, so nobody
   renames. The column of the table is the name for a museum that has no row yet. No tool has an id of a holder's source in its code.

## 6. Dates

Copy this function into `tools/ingest/lib/holder-date.ts`. It was run on a sample of 2,260 records of eight holders in the four countries:
2,064 were read from the words, 27 from the numbers, 8 with the wider numbers; 133 have no date at the holder, 22 are too wide, 6 could not be read.

```ts
import { dateFromHijriYear } from './chronology.ts';
import { readSpan, type Span } from './object-date.ts';

export type HolderDate = { span: Span; how: 'text' | 'hijri' | 'numbers' | 'wider' | 'none' | 'unread' | 'too-wide' | 'refused' };
const nth = (n: number): string => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;
const WIDTH: Record<string, number> = { day: 1, month: 1, year: 1, circa: 10, decade: 10, century: 100, millennium: 1000 };

/** The date of a holder: its words first, its two numbers second. `hundreds`: "1100s" is the 12th century (Cleveland). */
export function holderDate(given: string | undefined, b?: unknown, e?: unknown, hundreds = false): HolderDate {
  const words = (given ?? '').trim();
  const text = hundreds ? words.replace(/\b(\d{1,2})00s\b(?!\s*B)/g, (_, n: string) => `${nth(Number(n) + 1)} century`) : words;
  const begin = Number(b) || undefined, end = Number(e) || undefined;
  const ah = /^A\.?H\.?\s*(\d{1,4})$/i.exec(text);
  if (ah && !begin && !end) {
    const d = dateFromHijriYear(Number(ah[1]));
    return d ? { span: { start: d, end: d }, how: 'hijri' } : { span: {}, how: 'unread' };
  }
  const note = words ? `the holder's own years for "${words}"` : "the holder's own years";
  const read = readSpan(text || undefined).span;
  if (!read.start && !read.end) {
    if (begin === undefined || end === undefined) return { span: {}, how: words ? 'unread' : 'none' };
    if (!words && end - begin > 500) return { span: {}, how: 'too-wide' };
    const n = readSpan(undefined, begin, end);
    if (n.refused || !n.span.start || !n.span.end) return { span: {}, how: 'refused' };
    return { span: { start: { ...n.span.start, p: 'circa', note }, end: { ...n.span.end, p: 'circa', note } }, how: 'numbers' };
  }
  const whole = readSpan(text, begin, end);
  const { start, end: last } = whole.span;
  // The words name two times and the reader took one of them: the numbers of the holder reach further.
  if (begin !== undefined && end !== undefined && start && last && !/\bA\.?\s?H\b/i.test(text) && /\b(?:and|or|to)\b|[;,/&]/.test(text)) {
    const w = (WIDTH[last.p ?? 'year'] ?? 1) / 2;
    if ((end - last.y >= w || start.y - begin >= w) && begin <= last.y && end >= start.y) return { span: { start: { y: begin, p: 'circa', note }, end: { y: end, p: 'circa', note } }, how: 'wider' };
  }
  return whole.refused ? { span: {}, how: 'refused' } : { span: whole.span, how: 'text' };
}
```

What it gives (these are the tests to write):

| Text, begin, end | Result |
|---|---|
| `ca. 1250` | 1250 to 1250, `circa` |
| `13th century` | 1201 to 1300, `century` |
| `AH 648` (years of the Hijra) | 1250, `circa`, note `AH 648, which is 1250 to 1251` |
| `AH 648/1250–51 CE`, 1250, 1251 | 1250 to 1251, `year` |
| `dated 715 AH/1315 CE`, 1314, 1316 | 1315, `year` |
| `ca. 311-300 v. Chr.`, -311, -300 | -311 to -300, `circa` |
| `1100s`, 1100, 1199, Cleveland | 1101 to 1200, `century` |
| `1000s-1100s`, 1000, 1199, Cleveland | 1001 to 1200, `century` |
| `late 18th century and early 19th century`, 1750, 1850 | 1750 to 1850, `circa`, with a note |
| no text, -550, -331 | -550 to -331, `circa`, note `the holder's own years` |
| no text, -10000, 637 (wider than 500 years) | no date, counted as `too-wide` |
| `Seljuk period`, no numbers | no date, counted as `unread`; the words stay in the fact |

- The words come first. Pass `hundreds: true` for Cleveland alone. Its `1100s` means the century; without this the engine reads 1100 to 1109.
- `0` as a year is missing. Never write `cal`: the computed year is of the common era, and the note keeps the year of the Hijra.
- Holders without words or numbers (all of Wellcome) have no date.
- The words of the holder always go into the fact `date in the words of the holder`.
- An unread text is listed with its count, so that a person sees which form to add.

## 7. Pictures

The shared code goes into `tools/ingest/lib/picture.ts`, because the family `commons` uses it too.

1. One media record for each picture line, of the kind `photograph` for an object and `image` for a view. It is handed to the gate **in the same step** as its
   object: only then do the flags pass from one to the other.
2. First ask the list `no_pictures_from` (below). Then ask `gate.licence(path, 'picture')`. The gate refuses the rest.
3. `file`: read the bytes with `gate.look(path)`, and the size with `sharp`, as `tools/ingest/selected.ts` does: turned when the orientation is 5 or more, longer side
   at least 200 pixels, `{ "base": baseOfMediaId(id), "w": widthsFor(ow), "ow", "oh", "fmt": FORMAT }`. When the line is in `same` of the answer of `gate.want`, take the
   `file` of the record that is there: a run must not read every picture again.
4. `credit`: the `credit` of the manifest line, word for word, when it has one (409 of the 436 Wellcome lines). Otherwise `<label of the holder>, <credit line>, <accession number>`,
   without the part that is missing. Berlin adds `, photograph: <photographer>`.
5. `desc` is the text for people who do not see the picture. The importer writes `<label>, <place in the holder's words>, <date in the holder's words>`. It names what
   the thing is, and says nothing of what the picture shows. A better sentence is written by a person, in `ingest/alt.json` of the museum: the gate puts it on the record as `x.alt`, and
   the page says it in the place of `desc` (`docs/engineering/03-data-and-ingest.md`, section 7a). The importer never writes `x.alt`.
6. `facts`: `licence`, for example `CC0 1.0`. `page`: the page at the holder. `x`: `{ "set": "objects-<source>", "original": <manifest path> }`.
7. `rel`: `[["depicts", <id of the object>, { "s": 0 }]]`.
8. `opts.lines[0][0]` is the manifest path of the picture file.

### Pictures that are never copied: `no_pictures_from`

Some hosts forbid our agent to fetch pictures, or anything at all, in their `robots.txt`. The engine holds the list `schema/no-pictures-from.json` with one key, `no_pictures_from`. A museum has no file of this name and cannot change it.
**No picture is copied when the `source` of its line is on the list, or when the host of its `source_url` is.** That holds also when the file is in the harvest and its licence is open. The object record is made as usual, without `img`; `src[0].url` is the link to the page at the holder. The pictures left out are counted.

| `source` | Hosts | Where it was decided (`sources-raw/decisions.md`) |
|---|---|---|
| `rijksmuseum` | `rijksmuseum.nl`, `iiif.micr.io` | Iraq 21 |
| `smithsonian` | `ids.si.edu` | Turkey 25, Iraq 21 |
| `ans` | `numismatics.org` (everything, not only pictures) | Turkey 24, Iraq 22, Syria 10 |
| `british-museum` | `britishmuseum.org` | Iraq 21, Syria 7 and 18 |
| `louvre` | `louvre.fr` | Iraq 21 |
| `vhmml` | `vhmml.org` | Iraq 18, Syria 18 |
| `wereldmuseum` | `collectie.wereldmuseum.nl`, `collectie.wereldculturen.nl` | Indonesia 1 |
| `nationaal-archief` | `nationaalarchief.nl` | Indonesia 1 |
| `kitlv` | `digitalcollections.universiteitleiden.nl` | Indonesia 1 and 2 |
| `paris-musees` | `parismuseescollections.paris.fr` | Syria 18 |
| `edinburgh-datashare` | `datashare.ed.ac.uk` | Syria 18 |
| `ucl-discovery` | `discovery.ucl.ac.uk` | Syria 18 |
| `dpla` | `dp.la` | Syria 18 |
| `unesco` | `whc.unesco.org` | Syria 7 and 18 |
| `medihal` | `medihal.archives-ouvertes.fr` | Syria 7 |
| `persee` | `persee.fr` | Syria 7 and 18 |
| `e-manuscripta` | `e-manuscripta.ch` | Syria 18 |
| `e-rara` | `e-rara.ch` (admits only agents that it names) | Syria 18 |
| `aleppo-codex` | `aleppocodex.org` | Syria 7 and 18 |
| – | `www.penn.museum`, `www.smb.museum` (these hosts alone: `collections.penn.museum` and `ikmk.smb.museum` allow us) | Iraq 23, Syria 7 |

A host on the list covers its subdomains (`data.rijksmuseum.nl`), but a host that begins with `www.` covers itself alone. The first three rows are `source` names of today's harvest, and so is `vhmml`; the other names are given here so that a later harvest uses them.
The decisions also name the Iraqi Jewish Archive (Iraq 18), HMML, the Smithsonian's Cultural Rescue site and the website of Pleiades (Syria 7), without an address. When a line of one of them appears, add its host first.
A copy of such a holder's picture on Wikimedia Commons is another host with another `source`: it is allowed (Indonesia 1).

## 8. What is left out, and why

| What | Rule |
|---|---|
| Withdrawn lines | the reader never gives them. All of `ans` (7,570 lines) and 350 pictures of the Smithsonian for Turkey |
| **A holder whose terms forbid the harvest** | cited by link only. Today: the American Numismatic Society. Its `robots.txt` names our agent (`sources-raw/decisions.md`: Turkey 24, Iraq 22, Syria 10). The importer makes no record from it. A link to a coin there is written by a person |
| A line whose record may not be copied | the gate refuses it (`mayUse`). Today 1,152 record lines: see below the table |
| Lines and records with an entry of the hard-block list | the gate refuses them. In the lines of these sources there was none on 26 December. Never write the name of an entry anywhere |
| **Human remains** | flag `human-remains`: (a) when the engine's words say so; (b) when the kind is `human-remains`; (c) when the line or `_harvest` has `human_remains: true` or `sensitive: "human-remains"`; (d) when a Dutch or German word of the list below is in the title, the kind or the description. The record stays; the picture is not made until a person has looked (`schema/media-review/<source>.json`, list `seen`) |
| **Funerary objects** (coffin, sarcophagus, shroud, urn, tomb relief) | they are no human remains and get no flag from the word alone. List each in the report under "things from graves", so that a person reads the words on its page |
| **Pictures of a prophet or a Companion** | flag `prophet-depiction`: by the engine's words, by `image_withheld: "depicts-prophet-or-companion"` on the line or in `_harvest`, or by a word of the list below. The gate then removes the file. The record keeps its text. No tradition is an exception: icons, prints and miniatures alike |
| **A picture of a record that is never shown** | the gate asks the rule of the pictures (`tools/safety/pictures/rule.ts`): a picture that `depicts` an object, an event, a topic or a person that carries `prophet-depiction`, `no-depiction` or `modern-dead` is not written with a file, also when the picture itself has no flag and no word. So is the picture of an object or a work that itself `depicts` or `features` such a record, to the end of the chain, also over `part_of`, `same_as` and `example_of`: give the object its edge `depicts` to the person or the event that it shows. A painting, a print, a miniature, a leaf or a textile, and an object of an unknown kind, that shows an event in which such a person took part, shows that person. Where a vessel, a coin or a manuscript shows such an event, where an object shows a monument that shows such a record, and where it is only `about` one, the picture is written, and waits for one reader (`no-figure`) |
| Other figures of a religious subject (saints, angels, the Virgin) | the gate holds a picture until `content/reviews/media.json` has a line of two readers for it (`"answer": "no-figure"`) |
| A picture of a work of art whose words hold a name of the engine's lists (the wide net) | written, and it waits: no file is made, shown or uploaded until one reader who is not the importer has answered `no-figure` in `content/reviews/media.json` |
| **A holder's picture of its own object** (the kind `photograph`, made by this importer: `prov.by` is `ingest/objects-<source>`; one `depicts` edge, to its object) | written, and **it does not wait for the look for people**, when the object is not of the kind `photograph`, `postcard`, `negative`, `film` or `album`; when its `medium` or its `classification` has a word of the closed list of materials and things that are never photographs, in English, Dutch, German or French (`tools/safety/pictures/own-object.ts`; silver, platinum and glass count only where the kind or a word says which thing it is); when no word for a photograph, a negative, a print from a negative, a postcard, a film, a tintype, a cabinet card or an album (`PHOTOGRAPHIC_WORDS`) stands in its medium, classification, object name, technique, label, names or description, nor in the title of the picture; when, for an object of 1840 or later or without a date, no word there says paper, print, poster, book or newspaper, and it is no part of an album (an object dated before 1840 on paper keeps the exemption); when no record that is no object names the picture; and when neither the picture nor the object carries or owes `human-remains`, `prophet-depiction`, `no-depiction`, `modern-dead` or `image-withheld`. The nets, the word list of the modern dead and every flag apply to it as to any picture |
| **Every other photograph** of 1900 or later, or without a date: the picture of an object that is itself a photograph, a postcard, a negative, a film or an album, by its kind or by the words of its holder; the picture of an object whose medium and classification have no word of the list ("Unknown", "Mixed media", or nothing); the picture of a work on paper, a print, a book or a newspaper of 1840 or later or without a date; a view (the kind `image`, which depicts a place) with a year of 1900 or later **or without a year**; a film, a plate or a slide with such a year or without one | written, and they wait in the same way until one reader has answered `no-people` or `people-alive-and-free`; `refuse` sets `modern-dead` |
| A picture whose object carries or owes a flag of the rule | **one reader is not enough.** `prophet-depiction`, `no-depiction` or `modern-dead` on the object: never shown, and the flags `prophet-depiction` and `modern-dead` on the picture itself open to nobody. `human-remains` or `image-withheld`: the review mark of two readers |
| **A picture of human remains**: judged by the date of the remains, not of the photograph | the object is dated 1900 or later: `modern-dead`, and no file. The object is dated before 1900: the review mark of two readers, then behind the notice. The object has no date: it waits for a line of two readers, `"answer": "remains-before-1900"`, with a reason that names the source of the date |
| Pictures from 1900 or later with people | not made until a person has looked: list as in the contract of `commons`, section 8 |
| Modern dead, wounded or detained people | never imported: `modernDeadWord(text)` of `tools/check/depiction-modern.ts` with a date from 1900 or no date → no media record; counted |

**What the rule of the pictures asks after an import** (`tools/safety/pictures/rule.ts`; `docs/engineering/02-architecture.md`, section 5f; `docs/runbook.md`, "Review the pictures"). The importer decides none of it: it writes the kind, the dates, the flags, the `depicts` edges and `prov`, and the rule reads them.

- **The look for people.** Every photograph of 1900 or later, or without a date, waits in the museum (no file made, shown or uploaded) until a line for that picture stands in `content/reviews/media.json`: `{ "id", "reader", "date", "answer", "saw" }`, with `saw` as the SHA-256 of a derived file of the picture.
- **The answers.** `no-people`, `people-alive-and-free`, `no-figure` (for the nets), `remains-before-1900` (human remains that nothing dates), `refuse` (then the record must carry `modern-dead` or `prophet-depiction`).
- **The reader** is a person or a model with its version, with a role behind a comma ("Claude Opus 5.6, reader A"), and never the importer of the record (`prov.by`: here `ingest/objects-<source>`). The importer writes no line. A line without a readable answer, or a list that is no JSON, stops the build, the pack and the upload.
- **Two readers**, who are two only when neither name with its role holds the other ("reader A" and "reader B" of one model are two; a person is one reader under every role), with a `reason` and a `second`: for what the narrow net, the word list of the modern dead or a record that is never shown holds back, and for `remains-before-1900`, whose reason names the source of the date. The review mark of human remains (`seen`) and the removal of a protective flag (`content/reviews/flags.json`) ask for two readers too.
- **Human remains are judged by the date of the remains, not of the photograph.** A picture that carries `human-remains` and depicts an object or a person of 1900 or later gets `modern-dead` and no file. One that depicts an object or a person dated before 1900 goes to the review mark and the veil, whatever the year of the photograph. A photograph of 1900 or later, or without a date, that depicts neither waits for the two readers of `remains-before-1900`; a place, a building or an event dates nothing.
- **The lock.** After each import: `museum flags:lock`, and commit `schema/flags.lock.json`.

**The 1,152 record lines that the licence gate refuses.** Three causes, and no other:

| Holder | Lines | The statement | Example | Who repairs it |
|---|---|---|---|---|
| Princeton | 753: Turkey 738, Iraq 4, Syria 11 (class `read-only` 746, `unknown` 7) | `metadata: Princeton University Art Museum open API (facts); image: not saved` | `museums/princeton/metadata/106375.json` (Turkey) | the ground work: read the terms of the holder. Nobody has established that they cover the text of the record |
| Rijksmuseum | 310: Turkey 78, Iraq 20, Syria 8, Indonesia 204 | `metadata CC0 1.0; image https://rightsstatements.org/vocab/InC/1.0/` | `museums/rijksmuseum/metadata/NG-1977-275-37.json` (Turkey) | the ground work: a statement to correct. The record is CC0; the words on the picture close the line |
| Minneapolis | 89: Turkey 51, Iraq 11, Syria 27 | `metadata CC0 1.0; image not saved (not public domain)` | `museums/mia/metadata/104307.json` (Turkey) | the ground work: a statement to correct, for the same reason |

`metadata CC0 1.0` alone passes the gate (tried). The importer never changes a statement: it holds the line.

The harvest's own flag for human remains is often wrong: `museums/mia/metadata/105679.json` in Iraq is a print of 2006 from a project on detainees. The importer keeps the flag, and a person clears it.

The engine's word lists are English and French. The Rijksmuseum writes Dutch, Berlin German. On 26 December `flagsFor` gave nothing for "Schedel van een man" or
"De profeet Mohammed", and `modernDeadWord` nothing for "Gesneuvelde soldaten". So the importer has a list of its own in `tools/ingest/lib/dutch-german-words.ts`. Whole words, any capitals:

- remains: `schedel`, `skelet`, `mummie`, `lijk`, `lijken`, `menselijke resten`, `schädel`, `skelett`, `mumie`, `menschliche überreste`;
- prophets and Companions: `profeet`, `mohammed`, `mohamed`, `mozes`, `abraham`, `noach`, `jona`, `jonas`, `jozef`, `david`, `salomo`, `christus`, `jezus`, `prophet`, `moses`, `noah`, `jesus`;
- modern dead: `gesneuvelde*`, `gesneuveld`, `gewonde*`, `gevangene*`, `krijgsgevangene*`, `gefallene*`, `verwundete*`, `gefangene*`.

They over-count on purpose: a wrong flag costs one look, a missing flag costs a published picture. In all 6,979 Rijksmuseum records 173 titles have a word for a prophet
(34 Turkey, 94 Iraq, 20 Syria, 25 Indonesia). Known wrong hits: "Schedel" as the name of the author Hartmann Schedel, and "Mohammed" in the name of a sultan. A person clears them.

## 9. A worked example

Three real things. The records of 9.1 and 9.2 came out of the engine's own gate on 26 December 2026, in a scratch copy of the test museum, without a complaint; 9.1 with the new predicate `from_place` in the schema of that copy.
In that copy the places Palmyra and Aceh and the two holders stood as records.

### 9.1 Palmyra (Syria): a tomb relief in Cleveland

The lines (shortened to the fields that matter):

```json
{"source":"cleveland","source_id":"140425","local_path":"cleveland-open-access/metadata/140425.json","source_url":"https://openaccess-api.clevelandart.org/api/artworks/140425","license":"CC0 1.0 (Cleveland Museum of Art Open Access)","license_class":"cc0","sha256":"b06504e0bdc7de2074fe9e60beb4662a5d05fa968b930c30130decc879d72ce4","file_size_bytes":13303,"timestamp_utc":"2026-12-26T10:55:05Z","kind":"metadata","accession_number":"1964.359"}
{"source":"cleveland","source_id":"140425","local_path":"cleveland-open-access/images/140425.jpg","source_url":"https://openaccess-cdn.clevelandart.org/1964.359/1964.359_web.jpg","license":"CC0 1.0 (Cleveland Museum of Art Open Access)","license_class":"cc0","sha256":"7ccaa6c88d70e38f689fe428e318ea2cd1899e7175265363c9032a9a4d238e6e","file_size_bytes":279613,"timestamp_utc":"2026-12-26T10:55:12Z","kind":"image","image_variant":"web","accession_number":"1964.359"}
```

The file (shortened): `"title": "Tomb Relief"`, `"creation_date": "230 CE"`, `"culture": ["Syria, Palmyra"]`, `"find_spot": null`, `"type": "Sculpture"`,
`"technique": "limestone"`, `"measurements": "Overall: 55.3 x 73.7 x 18.5 cm (21 3/4 x 29 x 7 5/16 in.)"`, `"creditline": "Leonard C. Hanna Jr. Fund"`,
`"provenance": [{"description": "H. Herzer & Co., Munich", "date": "by 1964"}]`. Its description says that the findspot is unknown. So there is **no `found_at`**, and nothing says "made": the edge is `from_place`.

The place: the row `{ "word": "palmyra", "name": "Palmyra", "id": "Q5747", "line": "wikidata/entities/part-00000.jsonl.gz" }`. That file calls Q5747 "Palmyra, ancient city
in Homs Governorate, Syria". (Q204541 is also "Palmyra", but it is a titular see: this is why a row is checked by its description.)

The records:

```json
{"id": "media/cleveland-140425",
 "kind": "photograph",
 "label": "Tomb Relief",
 "desc": "Tomb Relief, Syria, Palmyra, 230 CE",
 "rel": [["depicts", "object/cleveland-140425", {"s": 0}]],
 "facts": [{"k": "licence", "v": "CC0 1.0", "s": 0}],
 "file": {"base": "cleveland/140425", "w": [400, 900], "ow": 900, "oh": 688},
 "lic": "cc0",
 "credit": "The Cleveland Museum of Art, Leonard C. Hanna Jr. Fund, 1964.359",
 "page": "https://clevelandart.org/art/1964.359",
 "x": {"set": "objects-cleveland", "original": "cleveland-open-access/images/140425.jpg"},
 "src": [{"id": "source/cleveland", "loc": "1964.359", "url": "https://openaccess-cdn.clevelandart.org/1964.359/1964.359_web.jpg", "at": "2026-12-26"}],
 "prov": {"by": "ingest/objects-cleveland", "v": 1}}

{"id": "object/cleveland-140425",
 "kind": "relief",
 "label": "Tomb Relief",
 "start": {"y": 230, "p": "year"},
 "end": {"y": 230, "p": "year"},
 "rel": [["from_place", "place/palmyra", {"s": 0}], ["held_by", "holder/cleveland-museum-of-art", {"s": 0}]],
 "facts": [{"k": "accession number", "v": "1964.359", "s": 0}, {"k": "classification", "v": "Sculpture", "s": 0}, {"k": "place of origin", "v": "Syria, Palmyra", "s": 0}, {"k": "medium", "v": "limestone", "s": 0}, {"k": "dimensions", "v": "Overall: 55.3 x 73.7 x 18.5 cm (21 3/4 x 29 x 7 5/16 in.)", "s": 0}, {"k": "date in the words of the holder", "v": "230 CE", "s": 0}, {"k": "credit line", "v": "Leonard C. Hanna Jr. Fund", "s": 0}, {"k": "provenance", "v": "H. Herzer & Co., Munich, by 1964", "s": 0}],
 "ext": {"cleveland": "140425", "wikidata": "Q80038619"},
 "img": ["media/cleveland-140425"],
 "src": [{"id": "source/cleveland", "loc": "1964.359", "url": "https://clevelandart.org/art/1964.359", "at": "2026-12-26"}],
 "prov": {"by": "ingest/objects-cleveland", "v": 1},
 "imp": 3}
```

The kind is `relief` because `type` ("Sculpture") was given as `classification`. Given as `name` it would be `statue`, which is wrong.

### 9.2 Aceh (Indonesia): a gold coin in the Rijksmuseum

The line: `"source": "rijksmuseum"`, `"source_id": "KOG-MP-1-4360"`, `"local_path": "museums/rijksmuseum/metadata/KOG-MP-1-4360.json"`,
`"source_url": "https://id.rijksmuseum.nl/20096238"`, `"license": "metadata CC0 1.0; image https://creativecommons.org/publicdomain/mark/1.0/"`, `"license_class": "cc0"`,
`"sha256": "5e0c90441960e0cc53feb84aeee113ba9782b3875f5b723e1a067b0ba5cf3dc7"`, `"file_size_bytes": 16404`, `"kind": "metadata"`. No picture was saved, so there is no `img`.

The file gives the place itself: `took_place_at` with `"notation": "Atjeh"` and `"http://www.wikidata.org/entity/Q1823"`. In the harvest of Indonesia Q1823 is
"Aceh, province of Indonesia", in Dutch "Atjeh". (Q340520 is also "Aceh": the people.) The title is Dutch, so the label is built and the title becomes a name.

```json
{"id": "object/rijksmuseum-kog-mp-1-4360",
 "kind": "coin",
 "label": "Coin from Aceh, 1678 to 1688",
 "names": [{"t": "Atjeh, Sumatra, sultanah Inayat Shah, mas", "lang": "nl", "s": 0}],
 "start": {"y": 1678, "p": "year"},
 "end": {"y": 1688, "p": "year"},
 "rel": [["minted_at", "place/aceh", {"s": 0}], ["held_by", "holder/rijksmuseum", {"s": 0}]],
 "facts": [{"k": "accession number", "v": "KOG-MP-1-4360", "s": 0}, {"k": "object name", "v": "coin", "s": 0}, {"k": "place of origin", "v": "Atjeh", "s": 0}, {"k": "medium", "v": "gold (metal)", "s": 0}, {"k": "technique", "v": "striking (metalworking)", "s": 0}, {"k": "dimensions", "v": "diameter 1.3 cm; weight 0.55 g", "s": 0}, {"k": "date in the words of the holder", "v": "1678 - 1688", "s": 0}, {"k": "credit line", "v": "On loan from the Koninklijk Oudheidkundig Genootschap", "s": 0}],
 "ext": {"rijksmuseum": "20096238"},
 "src": [{"id": "source/rijksmuseum", "loc": "KOG-MP-1-4360", "url": "http://hdl.handle.net/10934/RM0001.COLLECT.814889", "at": "2026-12-26"}],
 "prov": {"by": "ingest/objects-rijksmuseum", "v": 1},
 "imp": 3}
```

### 9.3 A line that gives no object

`cleveland-open-access/metadata/113886.json` in the harvest of **Turkey**: "Harpy", culture "Iran, Seljuk Period, 11th-12th Century". Rule 1 says `elsewhere`. No object record is made. It is
counted under "made elsewhere". Its picture is copied only as a view (rule 3), without an edge.

## 10. What differs between the holders

One importer, with one small adapter for each holder. An adapter only reads fields. It gives one common shape, and everything after it is shared:

```ts
type HolderObject = {
  source: string; number: string; accession?: string; titles: { t: string; lang: string }[];
  kind: { name?: string; title?: string; classification?: string };
  places: { text: string; says: 'found' | 'made' | 'minted' | 'origin' | 'used' | 'collected' | 'depicted'; doubt?: string; wikidata?: string }[];
  cultures: string[]; dates: { text?: string; begin?: unknown; end?: unknown; hundreds?: boolean };
  facts: { k: string; v: string }[]; ext: Record<string, string>; page: string; highlight?: boolean;
  flagWords: { name?: string; title?: string; medium?: string; desc?: string }[];
  record: string; pictures: { path: string; suffix?: string; photographer?: string }[];
};
```

| Holder | File | `kind.name` | `kind.classification` | Place fields | Date | Language of titles | Licence of the record / of the picture |
|---|---|---|---|---|---|---|---|
| Met | one JSON for each | `objectName` | `classification` | `country` … `river`, with `geographyType` | text and two numbers | English | CC0 / CC0 |
| Cleveland | one JSON for each | – | `type` | `find_spot`, `culture[]` | text and two numbers, `hundreds` | English | CC0 / CC0 |
| Rijksmuseum | one JSON for each, Linked Art | English `notation` of `classified_as`, all joined with `; ` | – | `took_place_at` | English `Name` and two times | mostly Dutch | CC0 / never copied (`no_pictures_from`) |
| Berlin | two for each coin, use `.json` | `item.item_en` | – | `mint[0]`: country, region, mint | German text and two numbers | German | CC BY-SA / mark of the public domain |
| Princeton | one JSON for each | – | `classification` | `geography[]` with `code` | `displaydate`, `datebegin`, `dateend` | English | not established (section 8) / public domain with the holder's mark |
| Walters | one JSON for each | `ObjectName` | `Classification` | **none**: `Culture`, `Period` | text and two numbers | English | CC0 / none |
| Chicago | one JSON for each | – | `classification_title` | `place_of_origin` | text and two numbers | English | CC0 / none |
| Minneapolis | one JSON for each | `object_name` | `classification` | `country` | text only | English | CC0, stated together with the closed picture / none |
| Washington (`nga`) | one table | – | `classification` | none: rule 3 | – | English | CC0 / CC0 |
| Smithsonian | one file for each unit | `objectType` | – | `freetext.place` | text only | English | CC0 / withdrawn |
| Penn | one table for each country | `objectName` | – | `placeName`, with "(uncertain)" | text and two numbers | English | CC BY / none |
| Wellcome | one JSON for each | – | `genres[]` | none: rule 3 | none | English, some French | CC0 / mark, or CC BY |

Between the countries only the settings differ. The harvest of Turkey holds pictures of the Rijksmuseum, the other three do not: the importer treats all four alike and copies none.

## 11. Settings: `ingest/objects.json` of the museum

```json
{
 "v": 1,
 "holders": ["met", "cleveland", "rijksmuseum", "berlin-muenzkabinett", "princeton", "walters", "aic", "mia", "nga", "smithsonian", "wellcome"],
 "units": ["nmah", "chndm", "saam", "fsg"],
 "home": ["syria", "syrian", "syrië", "damascus", "damaskus", "palmyra", "palmyrene", "aleppo", "dura-europos", "tell halaf", "tell brak"],
 "elsewhere": ["egypt*", "iran*", "persia*", "iraq*", "turkey", "anatolia*", "greece", "italy", "france", "germany", "england", "netherlands", "india", "china"],
 "cultures": [],
 "not_the_country": [],
 "places": [ { "word": "palmyra", "name": "Palmyra", "id": "Q5747", "line": "wikidata/entities/part-00000.jsonl.gz" } ]
}
```

| Key | Default when missing | Meaning |
|---|---|---|
| `holders` | all of section 1 **except `penn-museum`** | which `source` values are read. `penn-museum` is off: see below. `berlin-muenzkabinett` is on, with a cap (the founder, 26 December 2026): see below |
| `coins_per_mint_and_period` | `12` | the most coins of `berlin-muenzkabinett` for each pair of mint and period. A whole number from 1 to 12: a museum may lower it and never raise it |
| `units` | `nmah`, `chndm`, `saam`, `fsg` | the units of the Smithsonian. `nmnhanthro` is off: see below |
| `home`, `elsewhere` | none: the step stops with a message | word lists in small letters, at least three letters, `*` for further letters. No word may stand in both (`placesProblems` checks this) |
| `cultures` | `[]` | words of culture or period that are enough to take an object without a place |
| `not_the_country` | `[]`; Turkey: `["turkey rhubarb", "turkey red", "turkey oak"]` | phrases that hold the name of the country and mean something else |
| `places` | `[]` | the hand table of section 4, rule 2 |

**The coins of Berlin have a cap.** The founder decided on 26 December 2026: `berlin-muenzkabinett` is on, with **at most 12 coins for each pair of mint and period of the museum**. In an earlier sister museum the coins of one cabinet were the largest single group of objects and crowded out the rest.
Facts only are taken: number, mint, date, material, weight and the like. No description is copied, because the texts are CC BY-SA 4.0.

Choose the coins in this way, after rule 1 of section 4 and before any record is made:

1. Take the coins that rule 1 calls `home`, whose record file can be read and may be used.
2. **The mint** is `mint[0].mint_nomisma_id`; when that is empty, `mint[0].ikmk_mint_id`; when both are empty, the group "no mint".
3. **The period** is a chapter of `schema/periods.json` of the museum. Take the date that `holderDate` gives (section 6), and the year in the middle: `Math.floor((start.y + end.y) / 2)`, or the one year that is there. `chapterForYear(year)` of `tools/ingest/lib/chronology.ts` gives the chapter. A coin without a date goes into the group "no date" of its mint, with the same cap.
4. In each group sort the coins: first those with both pictures (a live line for `_vs.jpg` and one for `_rs.jpg`), then the others; inside each part by `ikmk_mds_id`, as a number, from the lowest up. **Take the first 12.**
5. Count the rest in the report, for each mint and period. They get no record and no picture.

The order uses nothing but the lines and the files. So two runs on the same harvest give the same coins.
A museum may set a lower number in `coins_per_mint_and_period` of `ingest/objects.json`, never a higher one. The step stops with a message when the value is no whole number from 1 to 12.

| Museum | Coins in the harvest | Coins that can be read | Imported under the cap | Beyond it |
|---|---|---|---|---|
| Turkey | 621 | 615 | about 420 (65 groups) | about 195 |
| Iraq | 206 | 206 | 23 (3 groups) | 183 |
| Syria | 79 | 79 | 35 (7 groups) | 44 |

**The numbers are provisional.** `schema/periods.json` of the museum makes them final. No museum has this file yet, so the periods of each museum's `docs/engineering/01-concept.md` were used: working dates. In Iraq 195 of the coins are of one mint, Babylon. In Turkey 223 coins have no date. Indonesia has no coins of this cabinet.

**Penn and the unit `nmnhanthro` are off by default.**

- `penn-museum`: 42,242 rows for Iraq alone, more than all other holders together; no pictures; only 11 rows fill the column `title`, the others have an `objectName` alone; 21,750 rows are from one site, Nippur; more than 900 rows name a grave, a tomb, a burial or a coffin.
- `nmnhanthro` (the anthropology of the Smithsonian): 15,685 rows in the four countries; no pictures; in Iraq 3,612 of 4,123 rows name Shanidar, mostly animal bones, stone flakes and soil samples; in Indonesia 8,244 rows, much of it from living peoples; human remains stand among them.

**A museum's own work order turns one on** in `ingest/objects.json`: `penn-museum` in `holders`, or `nmnhanthro` in `units`. Penn stays off by default, and Iraq's objects order turns it on. When it is on, a row becomes a record only when all of this holds. Test in this order, and count what each step leaves out:

1. it has a title: Penn's column `title`, and where that is empty its `objectName` ("Bowl"), because the holder's own name for the thing is a title; Smithsonian `title.content`;
2. it has the holder's number: Penn `identifier`; Smithsonian `USNM Number` or `Accession Number`;
3. its most exact place word has a row in `places` and joins, without a word of doubt ("near" and "vicinity of" count as doubt here);
4. it is no human remains: Penn's column `human_remains` is empty, the engine's words and the list of section 8 find nothing, and no field has `skeleton`, `skull`, `cranium`, `mummy`, `human bone`, `human tooth`, `human hair` or `cremat*` (each also in the plural);
5. it is from no burial: no field has `grave`, `burial`, `buried`, `tomb`, `cemetery`, `coffin`, `sarcophagus`, `funerary`, `mortuary`, `necropolis`, `death pit` or `PG` with a number (each also in the plural).

The rows of steps 4 and 5 are counted and never listed. This rule is for these two sources alone; the other holders keep the rule for graves of section 8.
What it leaves for **Iraq** (counted on 26 December with the first rows of `places` below and Ur, which Iraq must add):

| Rows left after | Penn | `nmnhanthro` |
|---|---|---|
| all rows | 42,242 | 4,123 |
| 1. a title | 42,238 | 4,123 |
| 2. a number | 42,238 | 4,123 |
| 3. a place that joins | 29,762 | 52 |
| 4. no human remains | 29,735 | 52 |
| 5. no burial | **28,805** | **52** (all name Baghdad) |

Of the 28,805 rows of Penn, 21,499 are from Nippur and 7,273 from Ur.

First word lists for `home`, used in the trial of this contract:

- **turkey**: turkey, türkiye, turkije, ottoman empire, anatolia*, asia minor, constantinople, constantinopel, istanbul, iznik, bursa, konya, antakya, antioch, sardis, ephesus, izmir, smyrna, kültepe, acemhöyük, lydia*, phrygia*, urartu*, hittite.
- **iraq**: iraq, irak, baghdad, bagdad, basra, samarra, nippur, babylon*, nimrud, nineveh, ctesiphon, uruk, girsu, sippar, drehem, assyria*, sumerian.
- **syria**: as in the example above.
- **indonesia**: indonesi*, java, javanese, sumatra*, bali, balinese, borneo, sulawesi, maluku, timor, batavia, jakarta, atjeh, aceh, nias, rembang, soerakarta, surabaya, soerabaja, semarang.

First rows for `places`. Each identifier was read in the Wikidata files of the harvest (`wikidata/entities/`, column "File"), with this description:

| Country | Word | Identifier | Description in the file | File |
|---|---|---|---|---|
| turkey | istanbul | Q406 | largest city in Turkey | `part-00000.jsonl.gz` |
| turkey | ephesus | Q47611 | ancient Greek city in Anatolia | `part-00000.jsonl.gz` |
| turkey | konya | Q79857 | metropolitan municipality in Central Anatolia, Turkey | `part-00001.jsonl.gz` |
| turkey | iznik | Q217125 | district and town in the Province of Bursa, Turkey (`name`: `İznik`) | `part-00003.jsonl.gz` |
| iraq | baghdad | Q1530 | capital city of Iraq | `part-00000.jsonl.gz` |
| iraq | samarra | Q170047 | city in Iraq | `part-00000.jsonl.gz` |
| iraq | nippur | Q188395 | ancient city in modern day Iraq | `part-00000.jsonl.gz` |
| iraq | nimrud | Q237614 | ancient Assyrian city | `part-00000.jsonl.gz` |
| iraq | basra | Q48195 | capital of Basra Governorate, in southern Iraq | `part-00000.jsonl.gz` |
| syria | palmyra | Q5747 | ancient city in Homs Governorate, Syria | `part-00000.jsonl.gz` |
| syria | damascus | Q3766 | capital and largest city of Syria | `part-00000.jsonl.gz` |
| syria | aleppo | Q41183 | city in Aleppo Governorate, Syria | `part-00000.jsonl.gz` |
| syria | raqqa | Q283368 | city in Syria | `part-00000.jsonl.gz` |
| syria | dura-europos | Q464266 | ancient Syrian city | `part-00001.jsonl.gz` |
| indonesia | atjeh, aceh | Q1823 | province of Indonesia (`name` for `atjeh`: `Atjeh`) | `part-00000.jsonl.gz` |
| indonesia | java | Q3757 | island of Indonesia | `part-00000.jsonl.gz` |
| indonesia | jakarta, batavia | Q3630 | capital and largest city of Indonesia (`name`: `Jakarta`) | `part-00000.jsonl.gz` |
| indonesia | surakarta, soerakarta | Q4803 | city in Central Java Province, Indonesia (`name`: `Surakarta`) | `part-00000.jsonl.gz` |

## 12. How it runs, and its report

`run` opens **one gate for each holder**: `new Gate(run, { by: 'ingest/objects-<source>', v, step: step.name, shard: 'objects-<source>', whole: true })`. Each needs its own `by`: two gates
with one `by` would take each other's lines back. `inputs` gives the text of the settings and, for each line that it reads, what `selected.ts` gives: the line without its time, and whether
its file is finished.

```
museum ingest --plan --quick --raw /Volumes/LaCie/syria-museum-raw base objects
museum ingest --on 2026-12-27 --blocked-report ~/blocked.json
```

Beside the engine's reports the importer writes `ingest/reports/objects.md` with `run.report(…)`. One part for each holder:

- **Counts:** lines read; records made; `home`, `both`, `elsewhere`, `neither`; with a place edge and without; each `how` of the date; without a title; without an accession number; pictures made, refused, too small, and left out by `no_pictures_from`; for `berlin-muenzkabinett` the coins beyond the cap, for each mint and period (section 11).
- **Lists for a person** (at most 50 rows each, with the number of all):
  1. place words with no row in `places`, the most frequent first;
  2. lines that name no place that the lists know;
  3. date texts that could not be read;
  4. records with a flag, and the word or field that gave it;
  5. things from graves;
  6. records whose licence line stops them;
  7. Smithsonian and Penn rows that the settings leave out: their number for each unit; and, when one is on, the number that each of the five steps of section 11 leaves out.

## 13. Open points

Only what waits for someone else. Everything else is decided above.

1. **Waits for the ground work:** the 1,394 pictures of the Rijksmuseum in the harvest of Turkey (`museums/rijksmuseum/images/`, example `BI-1893-3601-10.jpg`). It has been told. The importer copies none of them, whatever happens to the lines.
2. **Waits for the ground work:** the statements of 310 lines of the Rijksmuseum and 89 of Minneapolis, to correct to `metadata CC0 1.0` (section 8).
3. **Waits for the ground work:** Princeton, 753 lines. Do the holder's terms open the text of its records? If they do, the statement must say so (section 8).
4. **Waits for the ground work:** Penn in Turkey. The file holds 2,104 rows, the report of the ground work says 2,272. The reason is not known.
5. **Waits for the ground work:** six coins of Berlin in Turkey, whose `.json` file holds an error page of the holder ("no connection to the database", in German) in place of the record. Example: `images/berlin-muenzkabinett/18277827/18277827.json`. The importer holds them until the files are fetched again. **Repaired on 26 December 2026:** the ground work fetched them again. The error page stood in the `.json` and `.jsonld` files of nine coins, not six (also 18281372, 18281373, 18281375); all 15 files now hold data, and their corrected lines are in `manifests/harvest_manifest-ikmk-refetch.jsonl` on the drive. The importer still holds any coin whose file is such a page.

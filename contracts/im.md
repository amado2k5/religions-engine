# Contract: records of islam.museum

Importer: `tools/ingest/im.ts`. In `ingest/order.json`: `{ "name": "im", "run": "im", "stage": "im" }`.

islam.museum is the elder museum of the family. A person, a battle or a building that belongs to one country can have a record there
already. This importer copies such records, unchanged in meaning, with `own: "im"` and a link back. A copied record is read-only here: a
mistake is corrected in islam.museum and copied again. It runs after `places` and before `wikidata`.

All counts were made on 26 December 2026, on commit `dd36d8908e15967c3c6641aad2968990a322bd81` of islam.museum.

## 1. What it reads

There are no manifest lines. The records are in a git repository, `amado2k5/islam-museum`, not in the harvest. The version is a commit.

- `IM_REPO` names a clone. The importer never checks out, fetches or writes there. It reads one commit, with `git -C "$IM_REPO" archive <commit> data` into memory or into `$MUSEUM_WORK/im/<commit>/`.
- The commit stands in `ingest/im.json`, and with its day in `IM_VERSIONS` of `lib/im-version.ts`. Add `dd36d8908e1: '2026-12-26'`. A commit that is not there stops the run.
- The inputs of the step are the commit, the settings, the country's outline (`schema/geo/` of the museum, made by the contract of the map, E-09) and the places of the museum. Without the outline the step stops and names the file: with Wikidata numbers and `located_in` alone, only 231 of 485 (Turkey), 667 of 1,169 (Iraq), 639 of 746 (Syria) and 82 of 98 (Indonesia) published records are found.

| Class at islam.museum | Records | `published` | Turkey | Iraq | Syria | Indonesia |
|---|---|---|---|---|---|---|
| person | 14,205 | 6,386 | 348 | 928 | 545 | 95 |
| event | 5,671 | 891 | 69 | 138 | 151 | 0 |
| building | 5,792 | 227 | 33 | 4 | 0 | 0 |
| place | 4,116 | 150 | 14 | 2 | 2 | 1 |
| polity | 233 | 29 | 3 | 2 | 4 | 1 |
| work | 5,978 | 3,373 | 3 | 7 | 2 | 0 |
| object | 556 | 34 | 0 | 2 | 4 | 0 |
| group | 639 | 140 | 2 | 2 | 1 | 1 |
| **chosen by section 4** | | | **472** | **1,085** | **709** | **98** |

131 records belong to more than one of the four countries. Each museum copies them.

**The licence.** `LICENSE-CONTENT.md` of islam.museum: everything in `data/` is CC0 1.0 and may be copied. The long texts in `content/` are CC BY-SA 4.0,
"islam.museum contributors, <page URL>, CC BY-SA 4.0". The importer copies nothing from `content/`. Media and quotations keep
their own licences, record by record (`data/media/*.yaml`): they are not copied.

## 2. The shape of a record

One YAML file for each record: `data/<class>/<slug>.yaml`. Read it with a YAML reader that makes only plain values, and check that `id` is `<class>/<slug>`.

| Field | Example | Missing, or a list |
|---|---|---|
| `id`, `class`, `kind` | "place/konya", "place", "city" | a person has no `kind` |
| `label.<lang>` | `en` "Konya", `ar` "قونية", `tr` "Konya" | without `en`: not copied, counted |
| `aliases` | ["person/al-rashid"] | old ids of the record. For finding a target, not names |
| `names[]` (person) | `{kind: "laqab", lang: "ar", value: "مولانا"}` | none |
| `historical_names[]` (place) | in 20 records | none |
| `summary.en` | "… founder of the Mawlawiyya order, born at Balkh in 604/1207, … {cite:britannica-rumi}." | no `desc`. 2, 10, 4 and 0 of the chosen records have none |
| `born`, `died`, `date`, `built`, `start`, `end`, `made`, `composed`, `founded` | `{edtf: "1207-09-30~", hijri: "0604", calendar: "gregorian", precision: "day", status: "historical", note, sources}` | no date, counted |
| `relations[]` | `{type: "died_in", target: "place/konya", confidence, note, role, start, end, sources}` | none |
| `coordinates`, `coordinate_precision` | [37.8713, 32.4846], "site" | no position |
| `external_ids` | `{wikidata: "Q43347", viaf: "98930150"}` | no join by number. Of the published records 197, 776, 495 and 30 have none |
| `roles[]`, `occupations[].job` | ["poet-scholar","sufi"], "job/caliph" | none |
| `sources[]` | ["source/britannica-rumi", …] | always there in the chosen records |
| `importance` | 1 | 3 |
| `status.review` | "published" or "draft" | not copied |
| `sensitivity`, `perspectives`, `issue` | "contested" | none |
| `story_roles`, `tags`, `themes` | – | read by `imMarks` alone |

**How `edtf` looks** (EDTF is a way of writing uncertain dates): `1273` 6,899 times; `1273-12-17` 2,946; `1273~` 2,156; `809~` 1,873; `809` 1,762; `1118/1155` 384;
`12XX` 82; `127X` 44; `-460~` 5; `1273/..` 2; `1273?` 2; one is empty; 5,870 dates have only `hijri` or a note.

## 3. From field to record

| Record key | Comes from |
|---|---|
| `id` | the same slug, in the class of the table below. Only when the museum has the slug for another thing, `<slug>-im` |
| `label` | `label.en` |
| `names[]` | `label` in the languages and scripts of `name_languages` in `ingest/places.json`; `names[].value` as `variant`, for `kunya`, `laqab` and `nisba` with `type` `kunya`, `variant`, `nisba`; `historical_names` as `old` |
| `desc` | `firstSentence(summary.en)`: at most 300 letters, without `{cite:…}`. islam.museum wrote it, and it is CC0. The gate still refuses the first sentence of an encyclopedia |
| `start`, `end` | person `born`, `died`; building `built`; event `date`; polity `start`, `end`; group `founded`, `dissolved`; work `composed`; object `made`. Section 3.1 |
| `rel` | section 3.2 |
| `facts` | `occupation` from `roles`, through `schema/values.json`; `material`; `accession number` |
| `geo`, `geop` | `coordinates`: `exact` for "site", else `approx`. The kinds region, river and sea: `centroid` |
| `ext` | `im` (the id), `wikidata`, `pleiades`, `geonames`, `viaf`, `nomisma` |
| `flags` | section 5 |
| `imp` | `importance`; missing is 3 |
| `src` | row 0 is `{ "id": "source/islam-museum", "loc": "<id>", "url": "https://islam.museum/en/<id>/", "at": "<first 11 letters of the commit>" }`. Then the sources that the record cites, at most 12, as records of the class `source` with `own: "im"` |
| `own` | `"im"` |
| `x.im` | `{ "sensitivity", "issue", "perspectives": true }`, when the record has them |

Classes: person → person, event → event, building → monument, polity → state, group → group, object → object, place → place, work → work, source → source. Kinds are mapped by Egypt's table
`KIND` in `/Volumes/egypt-build/egypt-museum/tools/ingest/islam-museum.ts`, line 41. Take it over as it is. A kind that is in no table stops the run.

The chosen records cite 773 (Turkey), 506 (Iraq), 494 (Syria) and 311 (Indonesia) different sources. Every one has a record at islam.museum.

### 3.1 Dates

1. `YYYY`, `YYYY-MM`, `YYYY-MM-DD`: year, month, day. Three digits are a year too.
2. `~` or `?` anywhere: `p: "circa"`.
3. `A/B`: the first year, "circa", and the note "between A and B". `A/..`: A, and the note "or later".
4. `12XX`: 1200, century. `127X`: 1270, decade.
5. A negative year is the year before the common era, as it stands: `-0384` is 384 BCE and becomes `y: -384` (Aristotle's birth, and the note of his death says "322 BCE" for `-0322`). The EDTF standard counts otherwise, with a year 0. islam.museum does not follow it here, so take nothing off.
6. `calendar` is copied. `hijri` goes into the note: "AH 604". Without `edtf`, `hijri` alone gives **no** year. The note keeps it, and the record counts as undated.
7. `status` "legend", "tradition" or "debated" goes into the note in plain words: "by tradition".
8. Anything else: no date, listed.

### 3.2 Relations

A relation is written when the predicate is in the table and the target is known. A target is found in this order: a record copied in
this run; else the record with the same Wikidata number, of any step. Never by its name.

**Relations to later records are not lost.** The engine resolves relations after all steps of a run. `im` runs before `wikidata`, and a relation to a record that `wikidata` makes waits for it. Only a relation whose
target has no record after the last step is left out and counted.

| There | Here | There | Here |
|---|---|---|---|
| `born_in`, `died_in`, `buried_in`, `lived_in`, `located_in`, `part_of`, `occurred_at`, `child_of`, `spouse_of`, `sibling_of`, `successor_of`, `student_of`, `teacher_of`, `member_of`, `founder_of`, `founded_by`, `patron_of`, `built`, `commissioned_by`, `participated_in`, `had_participant`, `about`, `depicts`, `capital_of` | the same | `ruled_over`, `ruler_of` | `ruler_of` |
| `authored` | `author_of` | `during_reign` | `in_reign_of` |
| `authored_by` | `written_by` | `traveled_to` | `travelled_to` |
| `parent_of` | `child_of` on the other record | `influenced` | `influenced_by` on the other record |
| `site_of` | `occurred_at` on the other record | `built_by` | `built` on the other record |
| `had_capital` | the same (new, order E-03) | all others | dropped, counted |

Egypt's importer turned `influenced` and `site_of` into the opposite predicate on the **same** record, which says the reverse. Do not copy that.
If the other record is not copied in this run, a relation "on the other record" is dropped and counted: a record of another step cannot be written here.

- `confidence: medium` or `low` gives `cert: "medium"` or `"low"`. `start` and `end` give `from` and `to`.
- `role` and `note` are often Arabic or notes to a worker ("pending a second source"). They are not copied.
- The same relation twice stands once.

Of the relations of the chosen records only few lead to another chosen record: 242 of 1,917 in Turkey, 458 of 4,173 in Iraq, 437 of 3,005 in Syria, 17 of
175 in Indonesia. (These four pairs were counted before records without an English label were taken out.) The places of the museum and the records of later steps add many more.

## 4. Which records are copied

islam.museum has **no field for a country**. `regions` is too wide: "levant-iraq" is Iraq, Syria, Lebanon, Jordan and Palestine in one. Only 18 groups have `countries`. So the rule goes through places.

**Step 1. The places of the country.** A record of the class `place` or `building` belongs to the country when one of these is true:

- its Wikidata number is an item whose P17 (country) is the country of `museum.json`;
- its point lies in the country's outline. For the kinds region, river and sea the point alone is not enough;
- it has no point, and its `located_in` or `part_of` leads to such a place.

**Step 2. What hangs on them.**

| Class | Belongs to the country when |
|---|---|
| polity | its Wikidata number is in `schema/states.json` of the museum; or its capital lies in the country; or it ruled a place there |
| person | `born_in`, `died_in`, `buried_in`, `lived_in`, `built`, `patron_of`, `ruler_of` or `ruled_over` leads to a place, building or polity of the country |
| event | `occurred_at` or `located_in` leads there |
| group | `located_in` or `lived_in` leads there |
| object | it was made or found there, or is kept there |
| work | it is `about` a place there |

`traveled_to`, `participated_in` and `related_to` are not enough: a pilgrim is not a person of every country on the way.

**Step 3. What may be copied of these.**

- `status.review` is `published`. islam.museum uses this word when a record cites defined sources. A draft has no such promise.
- It has an English label.
- Not the kinds `fatwa`, `lecture-series` and `website` of the class work.
- Not the classes concept, practice, question, passage, quote, media, period, job and the like. They belong to no country.
- Not a place that the museum has already (same Wikidata number). The museum's own record gets `ext.im` and keeps everything else.

| | Turkey | Iraq | Syria | Indonesia |
|---|---|---|---|---|
| after steps 1 and 2, drafts too | 3,390 | 2,976 | 1,554 | 323 |
| published | 485 | 1,169 | 746 | 98 |
| **after step 3** (places that join are still in) | **472** | **1,085** | **709** | **98** |
| of these, persons who only `lived_in`: **they are copied** | 87 | 573 | 217 | 30 |
| drafts with a Wikidata number | 2,753 | 882 | 550 | 216 |

The polities were found with the lists `states` and `also_states` of the ground work's settings, because no museum has a `schema/states.json` yet. A run that gives more than 15 percent more or less stops and says so.

**Drafts are not used**, neither copied nor linked. When a record of the museum has the Wikidata number of a draft, nothing is written. A link to a page that says
"draft" helps nobody. Example: Samarra (`place/samarra`) is a draft on this commit.

## 5. Flags, persons who are never shown, and the living

1. The importer hands the whole YAML record to the gate as `im`. The gate gives `no-depiction` (`imMarks`: a prophet, a Companion, the household of the Prophet Muhammad).
2. `imFlags` asks for the key `image_withheld`. **No record of this commit has that key**, and it is not the source. The engine's source for pictures that are never shown is its frozen list `schema/never-shown-names.json`, taken from islam.museum at one commit (point 5). The gate asks that list. Order E-02 corrects the engine's documents where they name the key.
3. `sensitivity`: "contested" and "polemical" → the flag `contested`; "human-remains" → `human-remains`; "figurative-prophet" → `no-depiction`; "violence" and "mature" → only into `x.im`. Among the chosen records: contested 3, 18, 10, 0; polemical 2, 5, 1, 0; mature 0, 1, 0, 0.
4. A record with `perspectives` (2, 19, 11, 0) is about a dispute. Its first sentence can give one side. So its `desc` is left out, and a writer is asked, with the link.
5. `schema/never-shown-names.json` was made from the same commit (702 persons, 2,153 names). When `ingest/im.json` names a newer commit, that file is made again first, with `tools/safety/never-shown/build.ts`. The importer stops when the two commits differ.
6. A flag is never taken away by this importer.

**The living.** A person without a death and born in or after `born_from` of `schema/living.json`, or without any date, may be living. That is about 72 (Turkey), 64 (Iraq), 45 (Syria) and 48 (Indonesia) of the chosen.
The engine's guard `mayBeLiving` looks only at records of `ingest/wikidata`. So this importer does it itself: such a record keeps the label, the names, the year of birth, the occupations, the
works and public offices. It loses the day and month of birth, kin, `lived_in`, and `desc`. In its place stands `lineOfWork`, when there is one.

## 6. A biography that islam.museum removed is never brought back

The founder removed some biographies from islam.museum for good. **Never write in this repository who they are, how many museums they concern, or anything that tells a reader who is meant.**

Copying is safe by itself: what is not in the commit is not copied. The danger is the other door. The same person can come from Wikidata, from a museum's object, or from a book. The hard-block reader does not stop them, because it knows organisations and not persons.

So the gate reads a private list (`docs/engineering/03-data-and-ingest.md`, section 6a; decision E27): `removed-biographies.json` in the folder of `MUSEUM_PRIVATE`.

```json
{ "v": 1, "commit": "dd36d89…", "wikidata": ["Q…"], "names": ["<nameKey>"] }
```

- **Built** (decision E31): `node tools/safety/private/removed.ts <clone> --to <folder>` makes it from a full clone, and writes it **only** into that folder. It refuses a target inside a git repository. It lists every file `data/person/*.yaml` that was ever deleted (`git log --diff-filter=D --name-only`), and reads each as it was before that commit (`git show <commit>^:<path>`).
- It passes over a record that only moved: its Wikidata number, or its old id in `aliases`, stands on a record of today.
- For the rest it writes the Wikidata number and `nameKey` of each name, as they are. **No hash of them goes into a repository, with a salt or without:** a Wikidata number is short, so every number can be tried, and the names of removed pages can be guessed.
- The gate asks the list for **every** record of the class person, of every importer: `ext.wikidata`, or a name together with no contradiction in the years. By the number: the record is held back. By the name alone: it is held and listed for a person, because a name is not a person.
- The report outside the repository says "a removed biography", the step and the Q number. The report inside gives one number for all the private lists together, never one for this list alone.
- The tool prints counts, never a name.
- An empty list is refused by the gate, and so is one without its commit.
- If a record comes back at islam.museum by the founder's decision, the list is made again and forgets it.

When a **copied** record is gone from a newer commit, the importer (`whole: true`) does not give it, and the gate takes it away with its relations. Its address then gives a page
"taken back" and no redirect.

**The hard block.** Every kept label, name and first sentence passes `findBlocked` before `gate.add`. A caught name in a record that ended before 1900 is left out alone. Any other record is
held back whole. This is the rule of `contracts/places.md`, section 3.2. islam.museum has a list of exceptions that its founder approved. **They do not hold here**: no museum of a country has an exception.

## 7. A worked example

`data/person/jalal-al-din-rumi.yaml` (shortened):

```yaml
id: person/jalal-al-din-rumi
class: person
label: { ar: "جلال الدين الرومي", en: "Jalal al-Din Rumi", ur: "جلال الدین رومی", es: "Jalal al-Din Rumi", fr: "Jalal al-Din Rumi" }
names:
  - { kind: full, lang: ar, value: "جلال الدين محمد بن محمد البلخي الرومي" }
  - { kind: laqab, lang: ar, value: "مولانا" }
born: { edtf: "1207-09-30~", hijri: "0604", calendar: gregorian, precision: day, status: historical, sources: [source/britannica-rumi, source/wikidata] }
died: { edtf: "1273-12-17", hijri: "0672", calendar: gregorian, precision: day, status: historical, sources: [source/britannica-rumi, source/wikidata] }
roles: [poet-scholar, sufi]
summary:
  en: "Jalal al-Din Muhammad al-Balkhi al-Rumi, known as Mawlana: a Persian poet and founder of the Mawlawiyya order, born at Balkh in 604/1207, whose family moved west with his father Baha al-Din Walad until settling at Konya. The Encyclopaedia of Islam says … {cite:britannica-rumi} …"
relations:
  - { type: born_in, target: place/balkh, sources: [source/britannica-rumi] }
  - { type: buried_in, target: building/turbat-mawlana-konya, sources: [source/wikidata, source/archnet-turbat-mawlana-konya] }
  - { type: died_in, target: place/konya, sources: [source/britannica-rumi] }
  - { type: participated_in, target: event/rumi-family-settles-konya-625, sources: [source/britannica-rumi] }
external_ids: { wikidata: "Q43347", biblissima: "Q5179", viaf: "98930150" }
sources: [source/britannica-rumi, source/wikidata, source/archnet-turbat-mawlana-konya, …]
importance: 1
status: { review: published, completeness: 2 }
```

There is no manifest line for it. The commit stands in its place.

Why he is chosen: `place/konya` has the Wikidata number Q79857. That item has P17 = Q43 (Turkey), and its label in the harvest is "Konya". So Konya is a place of the country, and `died_in` leads there.
The number Q43347 has the label "Rumi" in Turkey's harvest, and the same day of death.

The record:

```json
{"id":"person/jalal-al-din-rumi","kind":"person","label":"Jalal al-Din Rumi","names":[{"t":"جلال الدين الرومي","lang":"ar","s":0},{"t":"جلال الدين محمد بن محمد البلخي الرومي","lang":"ar","type":"variant","s":0},{"t":"مولانا","lang":"ar","type":"variant","s":0}],"desc":"Jalal al-Din Muhammad al-Balkhi al-Rumi, known as Mawlana: a Persian poet and founder of the Mawlawiyya order, born at Balkh in 604/1207, whose family moved west with his father Baha al-Din Walad until settling at Konya.","start":{"y":1207,"m":9,"d":30,"p":"circa","cal":"gregorian","note":"AH 604"},"end":{"y":1273,"m":12,"d":17,"p":"day","cal":"gregorian","note":"AH 672"},"rel":[["born_in","place/balkh",{"s":1}],["died_in","place/konya",{"s":1}],["participated_in","event/rumi-family-settles-konya-625",{"s":1}]],"ext":{"im":"person/jalal-al-din-rumi","wikidata":"Q43347","viaf":"98930150"},"src":[{"id":"source/islam-museum","loc":"person/jalal-al-din-rumi","url":"https://islam.museum/en/person/jalal-al-din-rumi/","at":"dd36d8908e1"},{"id":"source/britannica-rumi"},{"id":"source/wikidata"},{"id":"source/archnet-turbat-mawlana-konya"}],"prov":{"by":"ingest/im","v":1},"own":"im","imp":1}
```

What the example shows:

- `place/konya` and `building/turbat-mawlana-konya`: Konya is published there, but this museum has its own Konya from `places`. So it is not copied, and gets `ext.im`.
- The tomb is a draft, so it is not copied. The importer `wikidata` makes a record of it from its Wikidata number (Q902957 "Mevlâna Museum"). The relation `buried_in` is resolved after all steps, and then stands on this record. The example shows the record before `wikidata` has run.
- `born_in` stands only if `places` made Balkh (Q182159), a place abroad that a record names.
- `source/wikidata` is the museum's own source record. It is not copied.

The other countries: Samarra, Palmyra and Aceh have no published record at islam.museum on this commit. `place/samarra` is a draft; `place/tadmur` is a draft with the Pleiades number 668331; there is none for Aceh.

## 8. Settings: `ingest/im.json`

```json
{ "v": 1, "commit": "dd36d8908e15967c3c6641aad2968990a322bd81", "review": ["published"], "lived_in": true,
  "expect": { "records": 472, "within": 0.15 }, "max_records": 5000, "keep": [], "leave_out": [] }
```

- `keep`, `leave_out`: rows `["<id at islam.museum>", "<its English label>", "reason"]`. A wrong label stops the run. `keep` can bring in a record that the rule misses, but not a draft.
- `lived_in: true` is the default: persons known only by `lived_in` are copied. A museum that sets `false` needs a decision in its `decisions.md`.
- `expect.records`: Turkey 472, Iraq 1085, Syria 709, Indonesia 98.

## 9. Its report

`ingest/reports/im.md`: the commit and its day; records by class and by the relation that brought them in; records left out, by reason (draft, no English label, kind, joined to a place of
the museum); relations dropped, by predicate and by reason; dates that could not be read, with the text; flags given; persons who may be living; records held back by the private lists (one number for all lists together).
Outside every repository: hard-block cases by entry number and id.

`ingest/reports/im-suggestions.md`: what we would tell islam.museum. **A copied record is never corrected here.** A mistake that somebody finds, for example a record with the years of another person, goes into this file: the record, what is wrong, and the
source that shows it. This importer writes the finds that it can see itself: an end before a start, and a year of birth or death that differs from the item with the same Wikidata number by more than two years. The importer `wikidata` adds what a copy lacks (`contracts/wikidata.md`, section 9).
Each importer writes a part with its own heading. The founder can pass the file to islam.museum. No name of the list and no removed biography ever stands in it.

## 10. What differs from country to country

| | Turkey | Iraq | Syria | Indonesia |
|---|---|---|---|---|
| what fills it | persons, buildings | persons of early Islam, many with only `lived_in` | persons, battles | persons of today |
| persons with a role of prophet, Companion or household | 1 | 35 | 18 | 0 |
| records with a Wikidata number that is in the country's harvest too | 274 | 316 | 190 | 66 |
| published places | 14 | 2 | 2 | 1 |

(The last three rows were counted on the 485, 1,169, 746 and 98 published records.)

## 11. Open points

Everything else was decided by the lead on 26 December 2026 and stands in the sections above.

1. **Waits for the founder: removed biographies.** The private list holds them back (section 6), and it must exist before `wikidata` runs for any museum. Only the founder can say whether a removed person may be named at all in a country's museum.
2. **Waits for the founder: one record with another person's years.** The engine's port note names it. It is on the founder's list. If the record belongs to a country, it is copied as it is until islam.museum corrects it, and the find stands in `im-suggestions.md`.
3. **Waits for the ground work: the manifest line of Turkey's shapes**, from which E-09 makes the outline. Without it the step `im` cannot run for Turkey (section 1).

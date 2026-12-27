# Contract: Wikidata

Importer: `tools/ingest/wikidata.ts`. In `ingest/order.json`: `{ "name": "wikidata", "run": "wikidata", "stage": "wikidata" }`.

It makes the records of states, rulers, people, buildings, events, works, groups, offices and museums from Wikidata, with their
dates and with the relations between them. It makes no places: `contracts/places.md` does. It runs after `places` and `im`.

All counts were measured on 26 December 2026. Indonesia's and Turkey's harvests were still growing on that day.

**Words.** An *item* is one entry of Wikidata, named by a Q number. A *statement* is one line of an item: a property (a P number), a
value, and sometimes *qualifiers*, which say more about the statement (from when, until when). A statement has a *rank*:
preferred, normal or deprecated.

## 0. What our engine builds of it (order R-08)

Sections 1 to the end are the contract of the country museums. Our importer is smaller: it makes the persons, buildings and events that a list of the museum names, and nothing else.
Where this section and a later one differ, this one counts.

**The files of the museum.**

| File | What it holds |
|---|---|
| `ingest/wikidata.json` | the settings: languages of names, communities, orders, general types, the religion itself, the kinds that say the religion, what "saint" is, honours before a name, occupations and offices with their word |
| `ingest/wikidata-rows.json` | what the chooser asks for each row of the must-have list, how many of each class, the regions, and items that somebody read and left out with the reason |
| `ingest/selected/wikidata-ids.json` | the list: number, label, class, and the row or the record that asks for it. The chooser writes it; the importer reads nothing else |
| `schema/wikidata-types.json`, `schema/values.json` | what the museum adds to the tables of the engine |
| `schema/record-fixes.json` | single names and statements of an item that somebody read and left out, with the reason |
| `ingest/reports/wikidata.md` | what was left out, in numbers and by reason. No item is named |

Each number in a settings file stands beside its name. The name must be the one of the harvest: a wrong number stops the run.

**How to choose.** `museum`'s two tools, in this order: `tools/ingest/wikidata-compact.ts` (the harvest in one small file in the work folder), then `tools/ingest/wikidata-choose.ts --write`.
The rows take turns. First all that the rows name themselves (`take`) comes in; then each gives the item that most other items name (kinship does not count). A country or a century that was served waits, and every third person of a row is a
woman where it has one. The number of Wikipedias is never asked. Nobody whom the private lists, the hard block or the caution rule holds back gets into the list; the tool says how many.

**What an item must prove.** An item that names another religion, and no community or order of the settings, is left out. A building or an event whose type says no religion needs a statement that names a
community, an order or the religion. A building with the name of a whole church is left out: Wikidata types some churches of many congregations as a "church building".

**Settings that are easy to miss** (`ingest/wikidata.json`). `wide`: communities that are not printed where the item also names a narrower one. `faith`: the religion itself; it proves that an item belongs
here, and is not printed as a church. `plain_work`: the works that an occupation with the name of a church is printed as. `own_kinds`: the kinds that say the religion by themselves. `records`: items of which
the museum has a record from another step; relations lead there, and the chooser does not take them.

**Where a thing stands.** A building has the point of its item. An event has none: Wikidata's point is often that of a town of today.

**Names and dates that are skipped.** An alias with a comma, a bracket or an honour inside; a date that is known only to a thousand years; a rough beginning that would lie after an exact end.

**A record without a page.** Most records have no picture, account or place yet, so the floor gives them no page. They have a row, without a link, in the lists (`site/design/layout.ts`).

**What is printed, and what is not.**

| | |
|---|---|
| label | the English name, without "Saint" and its like |
| church or tradition | of a person only from P140 with a source on the statement (`r:1` in the compact form; "imported from" a Wikipedia is no source). Where the museum has a record of the tradition, a relation |
| religious order | P611, of a person only with a source |
| "kept as a saint by", "feast day kept by" | P411 and P841, only with the church that a qualifier names (P140, P1027) |
| occupation, office | only a word that the settings or the harvest name. An occupation that names a church is printed as the plain work |
| dates | with precision and calendar; "about" for P1480 "circa", P1319 and P1326; a rough date that would stand after the exact one is left out |
| relations | only to a record that the museum has |
| never | the description, a Q number as a text, the country of a building (no places yet), other names of a building or an event, a person who may be living unless the row has `"named": true` |

## 1. The manifest lines that it reads

Source `wikidata`, kind `entities`, licence "CC0 1.0 (Wikidata)", class `cc0`. One line is one part file with 500 items.

| | Turkey | Iraq | Syria | Indonesia |
|---|---|---|---|---|
| part files | 617 | 90 | 75 | 1,443 |
| items | 307,989 | 44,490 | 36,888 | 716,099 |
| items without an English label | 35,340 | 14,458 | 13,053 | 65,630 |

The importer also asks for the lists of `index/must-not-miss/` with `want`. The ground work was asked on 26 December 2026 for manifest lines (kind `index`) for `index/must-not-miss/`,
`index/wikidata/` and `index/gazetteer/`. Without a line the importer stops, with a message that names the file and that request. A museum never writes such a line itself. The lists have
two uses: the test of what is missing (section 9), and the choice of living persons (section 5):

| File | Turkey | Iraq | Syria | Indonesia |
|---|---|---|---|---|
| `states-and-dynasties.json` | 228 | 93 | 70 | 233 |
| `rulers-by-state.json`: states with rulers, rows | 86, 10,350 | 41, 1,687 | 31, 1,110 | 20, 11,333 |
| `people-top-1500.json` | 1,499 | 1,489 | 1,483 | 1,500 |
| `buildings-and-sites-top-800.json` | 800 | 784 | 767 | 800 |
| `events-top-800.json` | 798 | 653 | 647 | 434 |
| `works-top-500.json` | 500 | 84 | 67 | 500 |

## 2. The shape of the file

The importer reads `$MUSEUM_WORK/wd/compact.jsonl`, which `tools/ingest/wikidata-compact.ts` makes from the part files
(`contracts/places.md`, section 2.2). It does not read the ground work's `index/wikidata/compact.jsonl.gz`: that file has lost the
mark for "about" (P1480), the ranks, burial places and siblings. It does hold P18 and P373 (section 3.7).

It calls `needQualifiers(["P580","P582","P585","P1545","P1365","P1366","P1480","P5102","P518","P1001"])` first.

| Key | Example | When missing, or a list |
|---|---|---|
| `q`, `f` | "Q220789", `wikidata/entities/part-00000.jsonl.gz` | always there |
| `en` | "Al-Mutawakkil" | then "mul", then the title of the English article. Without all three: no record, counted |
| `l`, `al` | `{"ar":"جعفر المتوكل على الله"}`, `{"ar":["المتوكل على الله", …]}` | only the museum's languages are there |
| `den` | "10th Abbasid caliph (822–861, r. 847–861)" | never copied. Handed to the gate as `raw` |
| `sl`, `nsl` | the titles of the English and Arabic articles; the number of Wikipedias | missing: no article |
| `c.P569[0]` | `{"t":"+0822-03-00","p":10,"j":1}` | a list: `best()` and the note of `dateOf` |
| `c.P39[0]` | `{"v":"Q28541943","q":{"P580":{…847…},"P582":{…861…},"P1545":"10"}}` | a list is usual |
| `c.P20` | `[{"v":"Q170047","n":1},"Q20717633"]` | `n: 1` marks a normal statement beside a preferred one. Only the preferred one counts |

A statement whose value is "unknown" or "none" (Wikidata's `somevalue`, `novalue`) is no value. In a sample of 4,000 items a country there
were 8 to 206 of the first and 25 to 58 of the second. They are counted, and never become a date or a relation.

## 3. From field to record

| Record key | Comes from | Missing |
|---|---|---|
| `label` | `en`, as section 2 says | no record |
| `names[]` | section 3.1 | none |
| `desc` | section 3.2 | none, counted for a writer |
| `start`, `end` | section 3.3 | none, counted |
| `rel`, `facts` | section 3.4 and 3.5 | none |
| `geo`, `geop` | P625 of a monument, by the rules of `contracts/places.md`, section 3.3 | none |
| `ext` | `wikidata`; and `viaf` P214, `gnd` P227, `loc` P244, `ulan` P245, `nomisma` P2950, `geonames` P1566, `pleiades` P1584 | none |
| `src` | one row: `{ "id": "source/wikidata", "loc": "Q…", "url": "https://www.wikidata.org/wiki/Q…", "at": "<day of the part file's line>" }`; `lines: [[f]]` | – |
| `imp` | 40 or more Wikipedias: 1; 10 to 39: 2; else 3. The writer may change it by the museum's list | 3 |
| `flags` | from the gate alone. The importer hands `words` to it: the label, the types' labels, the occupations | none |
| `x.p18` | P18: the name of the Commons file, without `File:` (section 3.7) | no key |
| `x.commonscat` | P373: the name of the Commons category, without `Category:` (section 3.7) | no key |
| `img` | nothing. The importer `commons` attaches pictures, with their licences | – |

A record whose item stands under `contested` in `ingest/wikidata.json` (section 8) gets the flag `contested`. No other sign gives it: the importer does not guess what is contested.

### 3.1 Names, languages and the hard block

The hard block is the content-safety list of the family. Its reader is `findBlocked` in `tools/safety/blocked.ts`. A name of the list
is never written into a record, a report, a log, a test or this contract. We say "an entry of the list".

1. **Languages.** The importer keeps names and aliases only in the languages and scripts of `name_languages` in `ingest/places.json`: the museum's languages, and the languages of the country that are written in a script the museum sets (`contracts/places.md`, section 3.2). A language outside a set script is not imported at all.
2. **Every kept label and alias passes the hard-block reader**, one by one, before `gate.add`.
3. **Caught, and the record's dates end before 1900 (or it is a place):** the caught alias alone is left out, and the record stays. The case goes on the list for a person, in the report outside the repository, with the number of the entry and the Q number, never with the name.
4. **Caught, and the record has no date before 1900** (an organisation, a person, an event of the present, or no date at all): the whole record is held back at the door and counted.
5. The date that counts is the last one that the item gives: death, end or dissolution; else the only date of an event. A birth or a founding alone does not prove an end. So a record with only a start is held back.
6. When rule 3 catches the **English label**, the record is held back too: a record has no other name to stand under. It goes on the same list.

The gate refuses a whole record when any name in it is caught. So the importer takes the caught alias out **before** `gate.add`. The
rule comes from a fault in the museum of Morocco: a battle of the year 1086 was dropped, because an alias in a language that the
museum does not show met a pattern of the list.

Measured: Iraq 42 items caught by a name in any language, 33 in the kept languages; of the 33, 1 ended before 1900. Syria 45, 31
and 1. So with this contract about 32 and 30 records stay out, and 9 and 14 are no longer looked at for a language nobody sees.

An item that has a statement about a member of the list (`SENSITIVE_PROPS` in `lib/leftout.ts`) is left out as well: `verdict` does this. P945 (allegiance) and P1416 (affiliation) are among them.
The link can also stand on the other side alone: the organisation names its head, and the item of the head says nothing. So `keepRules(labels, entities)` reads
`HEAD_PROPS` on every item whose label names an entry of the list: P488 chairperson, P3975 general secretary, P169 chief executive officer, P1037 director or
manager, P35 head of state, P6 head of government. Whoever stands there, today or before, is left out. `wikidata-compact.ts` keeps these six properties.

**A tie that no name shows.** A person can be tied to a listed organisation although no label and no description says so. The ground work reads the links, the descriptions and the openings of the Wikipedia articles, and keeps the numbers of such items in a private list. The gate refuses them (`docs/engineering/03-data-and-ingest.md`, section 6a). The list finds only what its sources state, so a second reader still reads every modern person, group and event before it is published.

| Source | Row in `names[]` |
|---|---|
| labels in the kept languages except `en` | `{ t, lang }`; in a dead language with `type: "ancient"` for a state, a building or a group |
| P1559 (a person's name in their language), P1705, P1448 | `{ t, lang, type: "native" }`, when the text is not there yet and the language is kept |
| aliases | `{ t, lang, type: "variant" }`: at most 8 in English and 4 in each other language |

An alias is kept when it shares one word of three letters or more with a label of the item in the same script (`related` in
`lib/names-guard.ts`), has no `|`, and does not end with a full stop. The others are counted. The guard `guardNames` then runs in the gate.

### 3.2 The description

Wikidata's description is never copied. "3rd-century Queen of the Palmyrene Empire" is nobody's checked sentence. The importer writes
`desc` only by these patterns, and only when every part stands in the record:

| Class | Pattern | Example |
|---|---|---|
| person who ruled | `<Label>, <office> from <year> to <year>` | "Al-Mutawakkil, Abbasid caliph from 847 to 861" |
| person who may be living | `lineOfWork(occupations)` | "Actor, singer and poet" |
| monument | `<Kind> in <place>` and, when a year is known, `, built in <year>` | "Mosque in Samarra, built in 848" |
| event | `<Kind> at <place> in <year>` | "Battle at Ankara in 1402" (the form only) |

Every other record has no `desc`. `x.desc_by` is `"pattern"` where a pattern made it, so that a writer finds and replaces it.
`missing.json` counts the rest. A year with the mark "about" is written "about 848".

### 3.3 Dates

`dateOf` in `lib/rule.ts` reads them. There are no text dates in this source.

| Class | `start` | `end` |
|---|---|---|
| person | P569 | P570 |
| work | P577, else P571 | none |
| all others | P571, else P580, else P585 | P576, else P582 |

- Precision: 11 day, 10 month, 9 year, 8 decade, 7 century, 6 or less millennium.
- The qualifier P1480 with a value of `about_dates` in `schema/rulers.json` makes the date "circa". Zenobia's birth in 240 has the value Q5727902. Its label is not in the harvest: read it before it goes into that list.
- `j: 1` (Julian calendar) stands as `cal: "julian"` only after 1582. Before that year no calendar is written: a page explains it once.
- A year before `first_dated_year` becomes "circa" in the writer.
- A second value of the same rank stands in the note: "the source also gives March 1969".
- The end lies before the start: both dates are left out, and the record is listed.
- No P569 and no P570: P2031, P2032 or P1317 give the fact `active`, never `start` or `end`.
- Missing stays missing. It is counted by class. Nothing is guessed from a century word in the description.

### 3.4 Relations

A relation is written only to a record. The target is found by the key `wikidata:Q…`, never by its name. The engine resolves relations after all steps of a run, so a target that a later step makes is found too.

| Property | Predicate | Property | Predicate |
|---|---|---|---|
| P19 | `born_in` | P112 | `founded_by` |
| P20 | `died_in` | P84 | `designed_by` |
| P119 | `buried_in` | P88 | `commissioned_by` |
| P22, P25 | `child_of`, `role` "father", "mother" | P138 | `named_after` |
| P26 | `spouse_of` | P361 | `part_of` |
| P3373 | `sibling_of` | P155 | `follows` |
| P1038 | `relative_of` | P1365 | `successor_of` |
| P53, P463 | `member_of` | P50, P58 | `written_by` |
| P1066 | `student_of` | P57 | `directed_by` |
| P737 | `influenced_by` | P86 | `composed_by` |
| P69 | `educated_at` | P921 | `about` |
| P937 | `worked_in` | P180 | `depicts` |
| P551 | `lived_in` | P195 | `held_by` |
| P131, P276, P159 | `located_in` (for an event: `occurred_at`) | P189 | `found_at` |
| P710 | `had_participant` | P740 | `founded_in` |
| P1344, P607 | `participated_in` | P800 | `author_of` |

- P40 (child) is not read: the child's own P22 or P25 gives the same relation. A child without a record is counted.
- Qualifiers become `from`, `to`, `at` (years) and `ordinal`. The mark of a parent (`cert`) comes from `parentMark` in `lib/kinship.ts`: "by adoption", "disputed", "possibly" and so on. The statement of a child that carries P5102 = Q18912752 is "disputed" there.
- **Relations between two records stand once**, on the record that the table names. `spouse_of` and `sibling_of` stand on the record whose id comes first in the alphabet.
- **P36, the capital of a state**, becomes `had_capital` on the state, with `from` and `to`. This predicate is new in the engine. Its row in `schema/predicates.json` names the inverse: `{ "out": "Capital", "in": "Capital of" }`. The place page shows the inverse, "Capital of". The place itself has no `capital_of`: the relation stands once. Only P36 is read. Wikidata's P1376 on the place says 1096 for Konya, where P36 on the state says 1098.
- **Offices** (P39, P97): section 3.6.
- **Periods**: `in_period` with `by: "date"`, from `chapterForDate`. For a person the year is the death less ten years, else the birth plus thirty.

### 3.5 Facts

`occupation` P106, `language` P1412 (a work: P407, P364), `genre` P136, `material` P186, `style` P149, `heritage status` P1435, `award`
P166, `citizenship` P27, `height` P2048. The value is the English label of the item that the statement names. Occupations, offices and
titles pass `valueReader` (`schema/values.json`): a word that nobody has read yet stops the run, and `--plan` prints the list.

**The labels are missing today.** A statement names an item by its Q number. The label of that item must be in the harvest. For most
occupations it is not:

| | Turkey | Iraq | Syria | Indonesia |
|---|---|---|---|---|
| different occupations of the persons kept | 1,776 | 844 | 922 | 927 |
| with a label in the harvest | 126 | 53 | 52 | 51 |
| statements of occupation | 58,271 | 17,533 | 14,111 | 20,270 |
| with a label in the harvest | 4,002 | 1,286 | 1,239 | 3,212 |

Without a label no fact is written. The importer reports the number and how often it is named, and does not guess. A number is never printed as a word. The labels were asked of the
ground work (`wikidata/labels/`, in Egypt's shape).

### 3.6 Offices and reigns

`officeStatements` and `ruleReader` in `lib/rule.ts` read them, with the museum's `schema/rulers.json`.

1. **A statement of rule** (`isRule`): the office stands in `offices` of `schema/rulers.json`, and, where the office names no state ("Emir"), the statement's P1001 names one. It becomes `["ruler_of", "state/…", { from, to, ordinal, s }]`.
2. **Every other office** becomes `["held_office", "topic/<office>", { from, to, ordinal, s }]`, when the office has a record; else the fact `office`.
3. An office without dates, beside the same office with dates, is left out (`withoutBareRepeats`).
4. A reign without dates stays, without years. The museum can add the years with a source, in `reigns` of `schema/rulers.json`.
5. Dates are years here. A decade or a century stays as it is, in `fromd` and `tod`.
6. The gate takes away an office outside the years of a life.
7. "Reign of" is never inferred from a description, a title or a list.

| | Turkey | Iraq | Syria | Indonesia |
|---|---|---|---|---|
| statements of office of the persons kept | 23,935 | 3,651 | 2,844 | 13,906 |
| with a start or an end | 11,276 | 2,879 | 2,072 | 11,808 |
| statements of the four or five highest offices in the settings of the ground work | 382 | 165 | 100 | 98 |
| of these with dates | 374 | 150 | 93 | 60 |

**An office gets a record** (`topic/…`, kind `office`) only when a kept person held it. Indonesia has 16,016 items of an office, and 4,567 of them have a holder.

### 3.7 The Commons file and the Commons category

Two values are kept as identifiers only, under `x`: `x.p18` and `x.commonscat`. The importer `commons` needs them: it attaches a picture to a record when the name of the file equals `x.p18`
(`contracts/commons.md`). **This importer downloads nothing and shows nothing from them**, and no page prints them.

- The value is the text of the statement, as it stands. `best()` chooses. Where several of the same rank are left, the first in the item is taken.
- P18 without a value, or with "unknown": no key.
- They are never in `ext`. Every value of `ext` is a key that joins two records, and two items can name the same file: in Iraq 84 files are named by two or more items, in Syria 98, in Turkey 343.
- A flag stays stronger than the identifier: a record with `no-depiction` keeps `x.p18`, so that `commons` knows which file it must **not** show.
- A person who may be living has both keys too. Whether a picture is shown is decided in `commons`.

The ground work's compact index holds both today (`ids.image` and `ids.commons_category`), so nothing more is asked of the ground work. It keeps one value for each. The engine's own
compact file keeps all, with their ranks:

| Items | Turkey | Iraq | Syria | Indonesia |
|---|---|---|---|---|
| in the index | 307,989 | 44,490 | 36,888 | 720,684 |
| with P18 | 36,931 | 5,517 | 5,873 | 29,740 |
| with P373 | 33,580 | 4,212 | 4,550 | 17,533 |
| that rules 1 to 4 of section 4 keep | 56,437 | 12,054 | 10,348 | 41,835 |
| of these with P18 | 18,863 | 3,548 | 3,291 | 9,212 |
| of these with P373 | 16,517 | 2,543 | 2,464 | 6,849 |

## 4. Which items become records

`verdict` in `lib/leftout.ts` decides, with `keepRules`. The importer adds nothing to it but rows 5 to 8:

1. The class and the kind come from the first type of the item in the order of `schema/wikidata-types.json` (engine, then museum). A type under `skip` leaves the item out.
2. No English label: out.
3. A person needs an English or Arabic article, or an office or a title (P39, P97).
4. A kind of `THIN` (mosque, street, coin, …) needs one more sign: an article, a picture, a date, an architect, a protection or a collection.
5. A person who may be living is kept only when a must-not-miss list names them, or their importance is 1 or 2 (section 5).
6. An office needs a holder (section 3.6).
7. An item that a record of `im` has already (same Wikidata number) gives no record, and nothing is added to the copied record. Relations of others lead to it. What Wikidata has more goes into a report (section 9).
8. An item on one of the private lists gives no record, and no relation leads to it (`docs/engineering/03-data-and-ingest.md`, section 6a). The gate asks them; the importer adds nothing. An item on `office-only-ids.json` may still be a holder of an office in a list of rulers: the row then gives the office and the dates, and no name, no number and no link.
9. An item with a type of `hold_types` in `ingest/places.json` gives no record. For Syria that is Q582706: such items come in only with Syria's frame page on that land (its work order of kind B), in the words of that frame.

Records that rules 1 to 4 give, with the engine's table alone (rule 5 is not in these numbers; section 5 says what it takes away):

| Class | Turkey | Iraq | Syria | Indonesia |
|---|---|---|---|---|
| person | 34,362 | 8,441 | 6,406 | 11,384 |
| monument | 9,425 | 594 | 1,385 | 4,951 |
| work | 4,956 | 215 | 493 | 5,618 |
| event | 2,799 | 1,132 | 925 | 507 |
| group | 1,561 | 793 | 388 | 3,007 |
| topic | 1,379 | 608 | 501 | 14,069 |
| object | 799 | 103 | 106 | 1,088 |
| holder | 791 | 37 | 28 | 1,081 |
| state | 365 | 131 | 116 | 130 |
| **all** | **56,437** | **12,054** | **10,348** | **41,835** |

Left out: no type in the table, Turkey 102,335, Iraq 8,214, Syria 8,982, Indonesia 428,158; persons without an article or an office,
83,796, 3,534, 2,231, 105,027; persons without an English label, 5,837, 2,098, 1,926, 6,980.

**The budget.** The graph holds 200,000 records and 400,000 relations, and the museum plans with 85 percent of that: 170,000 and
340,000. With places (`contracts/places.md`, rule A) the largest is Turkey with about 63,000. So this source fits, and leaves room for the
objects. What the graph itself takes is decided by `schema/graph.json`, not here. The run stops above `max_records`.

**Types that the museum's own file must add.** Read from the data: Turkey Q838159 "türbe" (1,646) → monument, `tomb`; Q522124 "konak" (1,008) →
monument, `house`; Q2142647 "yalı" (330) → monument, `house`; the four Ottoman types of section 4.1. Elections (Turkey 1,738, Iraq 16) and cabinets (Syria 80) → `skip`.
In Indonesia the largest unmapped types are schools (about 163,000 items): `skip`.

**The slug.** `person`: the name; then name-birth year; then name-d-death year; then name-q number. Others: the name; name-kind; name-q
number. Slugs are given in the order of `imp`, then the number of Wikipedias, then the lowest Q number. `registry.mint` keeps each one for good, by the key `wikidata:Q…`.

### 4.1 Former divisions: the Ottoman units

The kind `former-division` of the class `place` is new (order E-03 adds it to `schema/kinds.json`, printed "former division", "former divisions"). This importer makes these records,
because they are places with years. It makes no other place.

| Type | Label in the data | Turkey | Syria | Iraq |
|---|---|---|---|---|
| Q330425 | sanjak | 467 | 3 | 0 |
| Q935921 | kaza | 198 | 0 | 3 |
| Q44565 | eyalet | 61 | 3 | 0 |
| Q1462047 | vilayet | 40 | 1 | 1 |
| items with one of them | | 766 | 7 | 4 |
| with a year of their own | | 186 | 7 | 1 |
| that this section makes | | 61 | 6 | 1 |

- **Which.** Rule A of `contracts/places.md`, section 4.2, with an English label: letter **c**, **d** or **e**. Letter **a** means the units of today, so it does not let them all in. A sanjak that nothing names is a page with a name alone. It is counted. (No item of this table has a Pleiades number, so the counts rest on d and e.)
- **Years.** `start` from P571, else P580; `end` from P576, else P582. Also the years on the statement of the type (P31 with P580, P582). Without them: no date, counted.
- **`located_in`** goes to the unit above in P131, with `from` and `to`.
- **`in_area` uses the unit of their own time.** The chain of `contracts/places.md`, section 3.4, with one change in step 2: a statement is kept when its years overlap the years of the former unit, and a statement with an end is not dropped for that. The chain counts only when it reaches a unit that stands in `schema/areas.json`. A chain through other former units that ends nowhere gives no `in_area`. It is counted. Today's borders are never used to guess it.
- The slug: the English label. "Konya vilayet" and Konya the city are two records.

## 5. Joins, and the privacy of the living

**A name is not a person.** Two records are joined by an identifier. A name proposes a join only with the years **and** the
description: `gate.join` compares them and writes what it compared into `joins.md`.

- With places and with the records of islam.museum: by `ext.wikidata`. Nothing else.
- Refused: same name, and no years on one side; same name and years, and descriptions that share no word; two records that answer to one name.
- Two items for one person in Wikidata: both stay. The pair (same name, same year of death) is listed for a person.

**The test for "may be living".** A person may be living when the item gives no death (P570), and the first of these lines that fits says so:

1. P569 gives a year. In `born_from` of `schema/living.json` or later: may be living. Before it: not living.
2. No year of birth, but a year of work (P2031, P2032, P1317) or of an office (P39 with P580 or P582). The latest of these years is before 1900: not living.
3. A word of `long_ago` in `schema/living.json`, or a year before 1900, stands in the labels of the occupations and offices, or in Wikidata's description: not living. The description is read for this test alone and is never copied.
4. Nothing of this: may be living.

A death that is "unknown" is a death that nobody has dated. It counts as no death here, because that is the safe side. The guard of the engine (`mayBeLiving` in `lib/living.ts`) runs in the gate as well.
It does not see the description, so it can count more people as living. That only takes more away.

**Who of them is kept.** A person who may be living is kept only when at least one is true:

- `people-top-1500.json` or `rulers-by-state.json` names their Q number;
- their importance is 1 or 2, which is ten or more Wikipedias (the museum's own list can raise it).

An article or an office alone is not enough. Measured with `born_from` 1916, among the persons that rules 1 to 4 keep, without line 2 and 3 of the test:

| | Turkey | Iraq | Syria | Indonesia |
|---|---|---|---|---|
| no death, born in 1916 or later | 11,068 | 2,310 | 2,026 | 6,515 |
| no death and no year of birth | 2,357 | 707 | 506 | 807 |
| **kept of both** | **4,642** | **694** | **673** | **3,309** |
| not kept | 8,783 | 2,323 | 1,859 | 4,013 |

**What the record of a living person holds**, and nothing else:

| Kept | Never kept |
|---|---|
| the label and the names | the day and the month of birth |
| the year of birth | parents, spouses, children, siblings, relatives |
| the public role: occupations, public offices with their years, works | religion (P140), people (P172), party and movements (P102, P463), orientation |
| the sources, and the identifiers | the home (P551), the place of birth, health |
| | education, awards, citizenship; arrests, trials, accusations (any P793 or P1344) |

**The dead.** Their religion and their people are left out as well: Wikidata gives them without a source too often. A writer adds them by hand, with a source.

**The odd-facts pass** runs in the gate (`lib/odd-facts.ts`): a fact that cannot be of that life is left out and listed.

## 6. What is left out, and why

- **Persons on the private lists** (`docs/engineering/03-data-and-ingest.md`, section 6a): people tied to a listed organisation by a link that no name shows, and biographies that islam.museum removed. The gate refuses them. Without the lists the import stops.
- Items that the hard block catches (section 3.1), and items tied to an entry of the list.
- Persons whose words match `schema/caution.json` of the museum, unless it keeps them by name. The file must give all three patterns: `person_desc`, `person_occupation`, `event_desc`. A pattern that is missing or empty would match every item, so the run stops and names the key. A museum that wants no such caution writes `"(?!)"`, which matches nothing.
- Lines of the class `withdrawn`: the gate gives none. What rested on them alone is taken back.
- Every picture. P18 and P373 are kept as identifiers alone (section 3.7). When the importer `commons` brings pictures: a figurative picture of a religious subject is flagged; human remains are flagged; a picture of a person from 1900 or later is not taken without a review.
- Words about how a thing came to a museum (P1028 donated by, P127 owned by, P793 with a sale or a find). Never "gift", "purchase" or "find" unless the holder's own record says so.
- Values that nobody can check: number of followers, net worth, scores.
- Classes `media`, `source`, `period`, `area`; and `place`, but for the kind `former-division` (section 4.1).

A prophet, a Companion of the Prophet Muhammad, or one of his household gets the flag `no-depiction` from the gate (`personMark`). The importer hands over the types and occupations and never takes a flag away.

## 7. A worked example

### 7.1 Al-Mutawakkil (Iraq)

The manifest line, in `manifests/harvest_manifest-wikidata.jsonl`:

```json
{"source":"wikidata","source_id":"Q361..Q293490","local_path":"wikidata/entities/part-00000.jsonl.gz","source_url":"https://www.wikidata.org/w/api.php?action=wbgetentities","license":"CC0 1.0 (Wikidata)","license_class":"cc0","sha256":"bf8a552951c9533201d278b762b5815a9f9cf5df4897d9bc2e29f042a50e2e2b","file_size_bytes":4958694,"timestamp_utc":"2026-12-26T07:00:58Z","kind":"entities","count":500}
```

The item (the fields that the importer reads):

```json
{"q":"Q220789","f":"wikidata/entities/part-00000.jsonl.gz","en":"Al-Mutawakkil","den":"10th Abbasid caliph (822–861, r. 847–861)",
 "l":{"ar":"جعفر المتوكل على الله","he":"אל-מתוכל הראשון"},"al":{"ar":["المتوكل","المتوكل على الله","أبو الفضل جعفر المتوكل على الله"]},
 "c":{"P31":["Q5"],"P569":[{"t":"+0822-03-00","p":10,"j":1}],"P570":[{"t":"+0861-12-11","p":11,"j":1}],
  "P18":["Al-Mutawakkil.png"],"P373":["Al-Mutawakkil"],
  "P19":["Q170047"],"P20":[{"v":"Q170047","n":1},{"v":"Q20717633"}],"P22":["Q284550"],"P25":["Q107284326"],"P53":["Q4437641"],"P106":["Q65997"],"P140":["Q432"],
  "P39":[{"v":"Q28541943","q":{"P580":{"t":"+0847-08-10","p":11,"j":1},"P582":{"t":"+0861-12-10","p":11,"j":1},"P1365":"Q284550","P1366":"Q284012","P1545":"10"}}]}}
```

Labels checked in the data: Q170047 "Samarra", Q20717633 "Abbasid Samarra" (an archaeological site), Q284550 "Al-Mu'tasim", Q107284326 "Shuja
al-Khwarazmi", Q4437641 "Abbasids", Q28541943 "Abbasid caliph", Q284012 "Al-Muntasir", Q12536 "Abbasid Caliphate". Q65997 has no label in the harvest.

`schema/rulers.json` of the museum of Iraq says that the office Q28541943 is the rule of `state/abbasid-caliphate`. The record:

```json
{"id":"person/al-mutawakkil","kind":"person","label":"Al-Mutawakkil","names":[{"t":"جعفر المتوكل على الله","lang":"ar","s":0},{"t":"אל-מתוכל הראשון","lang":"he","s":0},{"t":"المتوكل","lang":"ar","type":"variant","s":0},{"t":"المتوكل على الله","lang":"ar","type":"variant","s":0},{"t":"أبو الفضل جعفر المتوكل على الله","lang":"ar","type":"variant","s":0}],"desc":"Al-Mutawakkil, Abbasid caliph from 847 to 861","start":{"y":822,"m":3,"p":"month","s":0},"end":{"y":861,"m":12,"d":11,"p":"day","s":0},"rel":[["ruler_of","state/abbasid-caliphate",{"from":847,"to":861,"ordinal":10,"s":0}],["child_of","person/al-mutasim",{"role":"father","s":0}],["child_of","person/shuja-al-khwarazmi",{"role":"mother","s":0}],["born_in","place/samarra",{"s":0}],["died_in","monument/abbasid-samarra",{"s":0}],["member_of","group/abbasids",{"s":0}]],"ext":{"wikidata":"Q220789"},"x":{"desc_by":"pattern","p18":"Al-Mutawakkil.png","commonscat":"Al-Mutawakkil"},"src":[{"id":"source/wikidata","loc":"Q220789","url":"https://www.wikidata.org/wiki/Q220789","at":"2026-12-26"}],"prov":{"by":"ingest/wikidata","v":1},"imp":1}
```

What the example shows: `x.p18` and `x.commonscat` are names, and no picture was taken. The place of death is the preferred statement, the archaeological site, and not the city. The occupation has no
label, so there is no fact. The religion is not imported. The relations to the mother and to the group stands only if they have records.
islam.museum has a record of this caliph too, but it is a draft, so it was not copied (`contracts/im.md`).

### 7.2 The Sultanate of Rum (Turkey)

In `wikidata/entities/part-00018.jsonl.gz` of Turkey: Q975405, P571 1077, P576 1307, P36 Q79857 "Konya" (1098 to 1307) and Q739037 "Nicaea" (1077 to 1098); a
third capital has the rank "deprecated" and is dropped. P1365 is Q3708094 "Seljuk Empire" with the year 1194.

```json
{"id":"state/sultanate-of-rum","kind":"state","label":"Sultanate of Rum","names":[{"t":"Anadolu Selçuklu Devleti","lang":"tr","s":0},{"t":"دولة سلاجقة الروم","lang":"ar","s":0},{"t":"سلطنة سلاجقة الروم","lang":"ar","type":"variant","s":0}],"start":{"y":1077,"p":"year","s":0},"end":{"y":1307,"p":"year","s":0},"rel":[["had_capital","place/nicaea",{"from":1077,"to":1098,"s":0}],["had_capital","place/konya",{"from":1098,"to":1307,"s":0}],["successor_of","state/seljuk-empire",{"at":1194,"s":0}]],"ext":{"wikidata":"Q975405"},"x":{"commonscat":"Sultanate of Rûm"},"src":[{"id":"source/wikidata","loc":"Q975405","url":"https://www.wikidata.org/wiki/Q975405","at":"2026-12-26"}],"prov":{"by":"ingest/wikidata","v":1},"imp":1}
```

### 7.3 Zenobia (Syria): an uncertain birth and a disputed child

Q189705: P569 is 240 with P1480 = Q5727902, so `"start":{"y":240,"p":"circa","s":0}`. P570 is 274. P19 is Q5747 "Palmyra", so `["born_in","place/palmyra",{"s":0}]`. P26 is
Q348583 "Odaenathus". Of three P18 statements the preferred one gives `"x":{"p18":"Sir Edward Poynter, Zenobia Captive 1878.jpg","commonscat":"Zenobia"}`: a picture of 1878, so `commons` must say so. P39 is Q130605610 "Palmyrene emperor" and Q15264045 "empress regnant", both without years: they stand without years.

### 7.4 Aceh (Indonesia)

Q1061057 "Aceh Sultanate": P571 is 1496, and one type, "historical country", begins in 1904. That is no P576. So the record has a `start` and no
`end`. A type's date is never read as the end of a state. The museum gives the end with a source, in `schema/record-fixes.json`.

## 8. Settings: `ingest/wikidata.json`

```json
{ "v": 1, "max_records": 80000, "aliases": { "en": 8, "other": 4 }, "imp": [40, 10],
  "person_needs": ["enwiki", "arwiki", "office"], "living_needs": ["must-not-miss", "imp-1", "imp-2"],
  "patterns": true, "contested": [], "keep": [], "leave_out": [] }
```

`contested`, `keep` and `leave_out` hold rows `["Q…", "label as it stands in the data", "reason"]`; a row whose label is not the item's label stops the run.
`contested` names persons, events, states and other items whose record gets the flag `contested`: whoever is told in accounts that differ (`docs/engineering/08-editorial-method.md`). It is the same
key, with the same rows, as in `ingest/places.json`; places stand there and everything else here. An item of the list that gives no record is listed in the report. The flag is a protective one:
`museum flags:lock` keeps it.
The museum's schema files that it needs: `rulers`, `states`, `periods`, `living`, `caution`, `names-guard`, and the rows for `wikidata-types` and `values`. A missing file stops the run with its name.
`name_languages` and `hold_types` are read from `ingest/places.json`.

## 9. Its report

`ingest/reports/wikidata.md`:

- records by class and kind; items left out, by reason; types in no table, the largest 100;
- by class: without a date, a place, a description, a second source;
- offices without a rule, reigns without years, dates that contradict, "unknown" values;
- persons who may be living: kept, and not kept, by line of the test; former divisions made, and left out; records with `x.p18` and with `x.commonscat`; held types, by number and count;
- Q numbers whose label is missing, with how often each is named, the most often first: this is the list to give to `ground-work`;
- **the test of must-not-miss**: for each list, how many rows have a record, and the first 50 that have none, with the reason.

`ingest/reports/im-suggestions.md` is a report of its own. A copied record of islam.museum is read-only here: nothing is added to it, and no second record is made beside it. What Wikidata has and
the copy lacks (reigns, parents, offices) goes into this report, one row for each statement. The founder can pass it to islam.museum:

| Record | Statement that the copy lacks | Item and property |
|---|---|---|
| `person/…` | "child of Q… (its label)", or "held the office … from … to …" | Q…, P22 |

A statement about a person who may be living is not written there. The statement must pass the hard-block reader. The importer `im` writes into the same file (`contracts/im.md`, section 9). Each importer writes a part with its own heading, and replaces only that part.
Records that are concerned: 274 in Turkey, 316 in Iraq, 190 in Syria, 66 in Indonesia. A museum's own record may point to a copied record with a relation of its own: a building of the museum can be `commissioned_by` a copied person.

Outside every repository, in the file of `--blocked-report`: the cases of section 3.1 and 6, by entry number and Q number, never by name.

## 10. What differs from country to country

| | Turkey | Iraq | Syria | Indonesia |
|---|---|---|---|---|
| items without a type in the table | 102,335 | 8,214 | 8,982 | 428,158 |
| persons without an English label | 5,837 | 2,098 | 1,926 | 6,980 |
| persons without a date among those kept | 2,360 | 705 | 507 | 797 |
| monuments without a date | 8,251 of 9,425 | 433 of 594 | 685 of 1,385 | 4,292 of 4,951 |
| the main trouble | many living persons | ancient dates, tablets as items | inscriptions as works (270) | offices of the present (over 12,000 items) |

## 11. Open points

Everything else was decided by the lead on 26 December 2026 and stands in the sections above.

1. **Waits for the founder: removed biographies.** The private list holds them back (`contracts/im.md`, section 6). The founder decides whether a country's museum may ever name such a person.
2. **Waits for the ground work: labels.** Asked for as `wikidata/labels/`, in Egypt's shape, for every item that a kept statement names. Of 58,271 statements of occupation in Turkey, 4,002 have a label in the harvest; Indonesia 3,212 of 20,270. Until then most people have no occupation, and the living have no line under their name.
3. **Waits for the ground work: lines for `index/`.** Asked on 26 December 2026. Until they are there the importer stops (section 1).

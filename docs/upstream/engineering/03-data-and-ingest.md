# Data and ingest: the contract between the ground work and the builder

26 December 2026. This document says how harvested material becomes records. It binds every importer in the engine
and in the eight museums. The record itself is described in `02-architecture.md`, section 5; the checks that hold
these rules are named there in section 11.

## 1. Who does what

- **The ground-work session harvests and reads scans (OCR)** for all eight countries, into
  `/Volumes/LaCie/<country>-museum-raw/`. The builder reads that folder and never writes to it. A SQLite file there
  is opened with `?mode=ro`.
- **The builder imports.** It downloads nothing that a manifest, the catalogue or a queue of the ground work
  already names, and it runs no OCR. What the builder needs and the ground work does not have is asked for with a
  message to `ground-work` in the shared mailbox.
- **`/Volumes/LaCie/country-museums/HARVEST-STATUS.md` is the only signal.** Its states are GROWING, FINAL, NOT
  STARTED and HANDED OVER. The builder imports from a GROWING collection as often as it likes, and once more when
  the state is FINAL. It never edits that file.

## 2. The manifest line

Every finished file of the harvest has one line in a file `manifests/harvest_manifest-<harvester>.jsonl`.
`manifests/harvest_manifest.classified.jsonl` holds the lines of all harvesters together, so the same line can stand
in two files.

| Field | Always | Meaning |
|---|---|---|
| `source` | yes | The harvester's family: `commons`, `aco`, `cleveland`, … |
| `source_id` | yes | The holder's own identifier of the thing |
| `local_path` | yes | The file, relative to the raw folder. **This is the key of a line.** |
| `source_url` | yes | Where the file came from |
| `license` | yes | The licence statement in the holder's words, with where it stands |
| `license_class` | yes | The ground work's class (section 5), or `withdrawn` |
| `sha256`, `file_size_bytes` | yes | Of the file as stored |
| `timestamp_utc` | yes | When the line was written |
| `kind` | nearly always | `image`, `metadata`, `pdf`, `book-pdf`, `ocr-text`, `epidoc-xml`, `dataset-file`, … |
| `title`, `lang`, `match`, `label`, `accession_number`, `iiif`, … | by harvester | Described in that family's contract |
| `withdrawn`, `status`, `why`, `reason` | on a withdrawn line | That the file is withdrawn, and why (section 3, rule 3) |

Measured on 26 December 2026: Turkey's manifests hold 96,364 lines, of which 6,644 are withdrawn and 54,903 are
left to import after the rules of section 3; Iraq's hold 44,343, 1,736 and 25,200.

## 3. Reading the manifests

One reader, `tools/ingest/lib/manifest.ts`, is used by every importer. No importer reads a manifest by itself.

1. It reads every file `manifests/harvest_manifest*.jsonl`. A line that is not valid JSON, or that lacks a field
   marked "always", is counted and reported, and stops nothing.
2. **For each `local_path` one line wins: the one with the latest `timestamp_utc`.** Where two lines have the same
   time, the one that is withdrawn wins; otherwise the later line of the later file by name. Two equal lines are
   one line.
3. **A withdrawn path is never imported.** The ground work marks a withdrawn file in three ways, and the reader takes
   all three: a line with `license_class: "withdrawn"`; a line with a key `withdrawn` or with `"status": "withdrawn"` (in
   small or large letters, with or without spaces around it);
   and a line for the path in `manifests/withdrawn.jsonl`, where a country has that file (its lines carry `date`, a
   day, in place of `timestamp_utc`; the reader takes the end of that day, or the time where it is later). An older live line never brings a
   withdrawn path back; only a live line with a strictly later time does. (Turkey holds 2,943 older live lines for
   withdrawn paths, Iraq 859.)
4. A file on the disk that no line names is not finished: it is skipped and counted.
5. A line whose file is missing, or whose size differs from `file_size_bytes`, is not finished: skipped and
   counted. The importer checks `sha256` when it reads the bytes of a file that it imports.
6. The reader's result is the same for the same manifests on every machine, in the order of `local_path`.
7. A path has one spelling: Unicode form NFC, without `./`. A withdrawal counts against every path that differs from its own
   only in this or in upper and lower case. A withdrawal that names no path is reported.
8. A line of the museum's own manifest (section 9) never names a path that the harvest withdrew: that stops the run.
9. A file that a symbolic link leads out of the raw folder is refused.
10. Every run writes `ingest/reports/manifest.md`: the lines, those that cannot be read by their reason, what waits, what is
   not copied by its class, and what a person must decide, each with its count and at most ten examples.

## 3a. What an import remembers of a slow disk

Rule 5 of section 3 asks the disk for the size of every harvested file: 100,047 for Turkey, in 2,215 folders. The disk of the harvest
answers one question in about 15 thousandths of a second while others use it, so one plan took more than 13 minutes with 7 seconds of
work, and an order makes three. `tools/ingest/lib/states-memory.ts` remembers the answers. **It is off unless `MUSEUM_STATES` names a
folder**; without the variable an import does what it always did.

- **Only "finished" is remembered**, with the path, the size that was seen and the time of the question. A file that is missing, has
  another size or leads out of the raw folder is asked again in every run. So is a link, and what lies behind a linked folder.
- **An answer is used** when the line gives the size that was seen, the raw folder is the same one (its true path and the time when it
  was made), and the answer is younger than 24 hours. `MUSEUM_STATES_HOURS` sets another limit. A use does not make an answer younger.
  The folder of the file is still asked, once in a run: a folder that went, or became a link, is found out at once.
- **What this can miss:** a file that vanished or changed its size within the limit counts as finished until the limit has passed. Its
  bytes cannot slip through: `readChecked` hashes every file that is read, as before, and refuses a wrong one. A step that needs the
  line alone and never opens the file does not notice. For a true look now, leave the variable out;
  `node tools/ingest/manifest.ts` never uses the memory.
- **The file:** one for each raw folder, named by a hash. It holds paths of the harvest, so it stays on this machine, readable by its
  owner alone, and nobody prints or quotes it. A folder in a repository, in the raw folder or below `/Volumes/` is refused: the build
  images lie on the slow disk too. A broken file counts as none.
- **Two runs at once** do no harm: a run reads the file again before it writes, keeps the later answer for each path, writes under a
  name of its own and renames. At worst some answers are lost and asked again. During a long look the file is written every minute.
- **The screen says it:** one line gives how many sizes were remembered and how many were asked. The report
  `ingest/reports/manifest.md` does not, because it is a file of the museum and a second import must change none.

**Measured** on one real folder of Turkey, 2,467 files, one reader: the first look took 18.2 seconds, the second 0.07. A whole import with the memory was not measured.

**One listing in place of single questions is no gain** (measured 27 December 2026, one folder of 2,467 pictures and as many side
files of macOS, on the busy disk): the names alone came in 0.3 seconds, single questions for all sizes took 37.6 seconds, and `ls -ln`
of the folder had not ended after 45 seconds. So the first look asks file by file, 32 at a time, as before.

## 4. The ledger

Each museum keeps, in its own repository, what it has imported: `ingest/ledger/<source>.jsonl`, one line for each
manifest line that an importer used, sorted by `local_path`.

```json
{"path":"images/cleveland/1915.534/1915.534_web.jpg","sha256":"…","at":"2026-12-26T01:55:07Z","class":"cc0",
 "statement":"…","by":"ingest/objects","v":1,"made":["object/…","media/…"],"cites":{"object/…":["source/… | 1915.534 | https://…"]},"on":"2026-12-27"}
```

`statement` is the SHA-256 of the licence statement in `license`, which is all that the gate reads of a licence. `cites` gives,
for each record, the rows of `src` that stand for the line: without them nobody can say what "cited only that line". A line that
gave nothing has no ledger line, and the next run looks at it again.

An import run compares the reader's result with the ledger:

| Case | The importer |
|---|---|
| The path is not in the ledger | imports the line and writes a ledger line |
| The path is in the ledger with another `sha256`, another licence class, another licence statement or another importer version | imports again; the records keep their ids, and what the line gave before and does not give now is removed (below) |
| The path is in the ledger and all of these are the same | does nothing |
| The path is in the ledger and its file is not there today | does nothing, and takes nothing back |
| The path is in the ledger and is now withdrawn, or has no line any more | removes what the line gave (below) and removes the ledger line |

**Removing what a line gave.** A media record made from the line is removed, and every `img` that names it. A fact,
a name or an edge that cited only that line is removed. A record that then has no source left is removed. If its
page was published, its address gets a row in the redirect table to the page of its place, its holder or its class
list, so that no published address is lost; the address check holds this. The run writes
`ingest/reports/withdrawn-<date>.md` with every removed id, for the second reader.

A run is repeatable: the same manifests and the same ledger give the same records, byte for byte. A run never
changes the slug of a record that exists.

## 5. Licence classes

The ground work's class says how the ground work read the holder's statement. The engine reads the statement in
`license` again with its own reader, and the two must agree; where they differ, the file is not copied and is listed
for a person.

| Manifest class | Engine class | Copied into the museum | Note |
|---|---|---|---|
| `cc0` | `cc0` | yes | |
| `pd`, `pdm` | `pd` | yes | The statement must name the reason or the holder's mark |
| `cc-by` | `cc-by` | yes | The credit line is kept word for word |
| `cc-by-sa` | `cc-by-sa` | yes | The same licence is stated on the museum's page of that file |
| `us-gov` | `us-gov` | yes | A work of the United States government; the statement must name that government |
| `official` | `official` | yes, when the museum's schema names the law | A free work of another government |
| `official`, with the statement "Official text of a law" (a law, a decree, a constitution, a treaty) | `law-text` | yes, when the museum's schema names the law | Only the text as a state published it, and only when the statement is this phrase and nothing else: with the language, the number, the state, the subject and the day of the law, and the gazette. "English version of", "by <a name>", "with commentary", "edition" or "not" make it `unknown`. An official translation, which the state made, has the class too; the translation of a private person is read and cited, and never copied |
| `odbl` | `odbl` | data only | Map data, with share-alike kept; never a picture or a text |
| `copernicus` | `copernicus` | data only | Terrain; the exact credit line stands on every map made from it |
| `ofl` | `ofl` | fonts only | |
| `unknown`, `read-only` | `link-only` | no | Cited by link; a tool may read it to check a fact, never copy from it. It gives facts and the address of the holder's page, and no text and no picture; the gate refuses a record that has either from such a line alone |
| "CC BY-IGO" without a version, in the classes `cc-by`, `cc-by-sa` or `unknown` | `link-only` | no | As the class `unknown`: facts and a link. Some bodies of the United Nations use non-commercial licences (the founder, 26 December 2026). Counted in the report as "IGO licence without a version". "CC BY 3.0 IGO" in full, or the address of that licence, is open |
| `nkcr`, `ogl`, `unicode` and every other class | none | no | Not in the table (`schema/manifest-classes.json`): listed for a person |
| "no known restrictions" in any class | `no-known-restrictions` | no | Listed for a person; never decided by a tool |
| `withdrawn` | none | no | Section 4 |

A statement with "non-commercial", "no derivatives", "all rights reserved" or "in copyright" in any language is
never an open class, whatever the class of the line says. The same holds for a statement that denies what would make the work
free ("not in the public domain"). A statement that speaks of the metadata, the data or the record never lets a picture
through: it is listed for a person. An address or a number alone is no reason for the public domain.

## 6. The order of the tools

The first run decides which record gets the plain slug, so the order is fixed, in `ingest/order.json` of the
museum, and `museum ingest` runs it. A step runs only when the steps before it have run on the same inputs.

1. Base lists: the periods, the areas and the holders that the museum writes by hand, each with its sources.
2. Places: the gazetteer.
3. islam.museum's records, copied read-only (`own: "im"`), with their flags (`imFlags`).
4. Wikidata: persons, states, events, works; through the name guard.
5. Objects: the open collections of museums.
6. Media: Wikimedia Commons and the holders' pictures; through the licence gate.
7. Routes.
8. The library: books, articles and inscriptions, with their OCR text.
9. Flags for every record (`flagsFor`, `flagsOf`): never shown, human remains, the modern dead, contested.
10. The odd-facts pass (section 7) and the report of what is missing.
11. `museum check`. An import is not finished until it passes.

## 6a. The private lists: who is left out without being named

The hard-block reader reads words. It cannot see a person who is tied to a listed organisation by a link only, nor
a person whose biography the founder removed. Three lists hold them. They stay on the drive, in the folder of the
environment variable `MUSEUM_PRIVATE` (without it: `/Volumes/LaCie/country-museums/private`).

| File | Who writes it | What the gate does |
|---|---|---|
| `hard-block-ids.json` | the ground work, and it says when it ran again | refuses the record, of every class |
| `office-only-ids.json` | the ground work | refuses the record; a list of rulers may give the office and the dates, with no name, number or link |
| `removed-biographies.json` | `tools/safety/private/removed.ts`, never a hand | refuses the person by the number; by a name alone it holds the record for a person |

The exact forms. Another form is refused, and so is a folder that lies inside a git repository.

| File | Form | Empty |
|---|---|---|
| `hard-block-ids.json` | `["Q…", "Q…"]` | never: an empty one is a file that broke, and it stops the import |
| `office-only-ids.json` | `["Q…"]` | `[]`, when there is nobody |
| `removed-biographies.json` | `{ "v": 1, "commit": "<40 letters>", "commit_day": "2026-12-26", "made": "2026-12-26", "wikidata": ["Q…"], "names": ["…"] }`; `commit` is that of islam.museum from which it was made, `commit_day` its day, and `made` the day on which the tool ran | never: without a number and without a name it is refused. It would switch the protection off without a word |

The lists of the tests carry `"made_up": true` in the third file. Only the test museum takes them.

**To make the third list, and to make it again** when islam.museum removes another page or brings one back:

```sh
git clone https://github.com/amado2k5/islam-museum.git <clone>      # the whole history; or: git -C <clone> pull
node tools/safety/private/removed.ts <clone> --to <folder outside every repository>
```

It prints four counts (files ever deleted, moved or joined, removed, rows written) and no name, slug, number or path. Whoever keeps the folder of `MUSEUM_PRIVATE` puts the file there. The next import of every museum runs every step again.
Every import says from which commit the list was made, and on which day. It warns when the list is older than 28 days, or does not say its day (a list of the first form): then somebody makes it again.

- **Nothing made from a list enters a repository:** no number, no name, no part of a list, no hash of a single entry,
  with a salt or without. A Wikidata number is short: every number can be hashed and compared.
- The gate asks the lists for every record of every step, in `gate.add`. A relation to a refused record is dropped,
  as for every record that is not there.
- **It fails closed.** When a file is not there, or has not its form, the import stops before it writes anything.
  The test museum and the tests set `MUSEUM_PRIVATE` to a folder of made-up numbers.
- A new list, or a changed one, makes every step run again: its hash is part of the stamp of a step.
- The report in the repository gives one number for all lists and all steps together. The report outside gives the
  step and the number of the item.
- **No report of the repository tells who it was, and no gap does.** A row that holds a listed number, or the id, the label or a name of a refused record, is not written.
  A record that was public and leaves for a private list gets no row in `schema/former.json`: the file counts it under `closed`, `withdrawn-<day>.md` has one row with the number, and a plan prints
  the number. Its address then leads to the page that says that nothing stands there, without a reason. The check `addresses` compares the count with what the published version had: `closed` has grown by exactly the addresses that are lost and have no row. An older address that led to the record adds nothing, and a record that comes back before the next publication takes its own away.
  It does so only while the two numbers agree as the import begins. When somebody deleted another record by hand beside it, nobody can say which address is which: the number stays, and the check fails until the
  others are back. The lock of the protective flags (`schema/flags.lock.json`) counts in the same way: the pairs of such a record leave it, and its own `closed` grows by them, for each flag.
- **What is left out of a report is not lost.** A name of the third list can be one common word, and then rows on other people go too. Every such row stands in the report outside the repository under `quiet`, by the
  report that it was meant for, and the import says how many there are. A person reads them.
- **A row of the museum that names what is not there is counted and not named:** in `ingest/frames.json`, `ingest/alt.json`, `ingest/unit-lines.json`, `schema/admin.json`, `schema/perspectives.json` and `schema/gaps.json`. Beside
  the number of the refused records it would say who one of them is. The import and the checks `frames` and `gaps` write such rows into `lost-rows.json` of the work folder (`MUSEUM_WORK`).
- **No check, no build and no tool names a record that the museum does not hold.** A check runs without the lists and cannot know why a record is missing. So every line passes `tools/check/lost.ts` on its way to the
  screen: a line with the id, the address or the file of a missing record is counted by its file, and stands whole in `lost-rows.json`. In a log of CI you find the count; run the same command on your machine and read
  the file there. The check fails as before. The shared subjects of `registry/subjects.json` are named, because that list is public and the same for every museum.
- **`tools/ingest/former.ts` asks the lists**, and stops without them: a lost address that a list holds back gets no row. Never write such a row by hand.
- **A connection that was cut is looked at.** A picture or a book can hold the name in its title. Every record that lost a connection to a refused one is listed by its step under `look` in the report
  outside the repository, and the import says how many there are. A person reads their titles and texts.
- **The mark.** CI has no private list. So `museum private:check` runs on the machine that has them, before every pull
  request that changes `data/`. It reads every Wikidata number in the text files of `data/`, `content/`, `schema/`, `ingest/`, `site/`, `docs/`,
  `registry/`, `derived/` and the root, also one behind a percent sign (`wd%3AQ…`) and one that stands without its letter under the key `wikidata`. `manifests/` and `catalogue/` belong to the
  ground work, which has a check of its own. It prints how many stand in a list, with the file and the line of each place and never the number, and stops when that is not 0. When it is 0, it writes
  `ingest/reports/private-lists.json`: the day (`--on`), one hash over the three lists joined together, and one hash over the
  numbers that it asked. The check `private-lists` in CI fails when the mark is missing or when the museum has other numbers since. CI itself reads no list.
- `museum ingest` ends with the same question and writes the mark itself. Run `museum private:check --on <day>` after any other
  change that brings or takes a Wikidata number.
- When the ground work says that a list has changed, `museum private:check` runs again in every museum.

## 7. Rules that every importer keeps

Each rule names the engine module that holds it. An importer that does not call the module does not pass review.

- **A name is not a person.** Two records are joined only when an identifier joins them, or when the name, the
  years and the description agree. The module `resolve` compares names; the importer compares the years and the
  description and writes what it compared to `ingest/reports/joins.md`. A join that rests on a name alone is not
  made.
- **Every identifier comes from a tool, and its label is checked.** The importer fetches or reads the identifier
  and compares the label that comes back with the record's name. No identifier is typed: one joins two records only when a
  file that the step asked for holds it beside the name that is meant.
- **Names from Wikidata pass the name guard** (`names-guard`): labels and aliases that are insults, obscenities or
  slurs in any of the museum's languages are dropped and counted.
- **Offices and occupations are checked against the years of the life** (`odd-facts`): an office that began after
  the death, or an occupation that did not exist in the person's time, is dropped and listed.
- **The description is the museum's own sentence.** A raw Wikidata description is never copied into `desc`.
- **An object is harvested and filed by the place it comes from**, not by the place of the museum that holds it. A
  colonial provenance is told as the holder states it; a tool never calls an object a gift, a purchase or a find
  unless the holder's record does.
- **A scan carries its title page.** A book or an article has the picture or the text of its title page in the
  record of the source, and a citation names the printed page number, not the number of the picture.
- **What is missing is counted.** Each import writes `ingest/reports/missing.json`: for each class, how many
  records have no date, no place, no picture, no licence, no second source.
- **Honorifics are not typed** into names; the engine sets them from the flags. **Qur'an text is never typed:**
  it comes from the frozen source with its reference.
- **The hard block is applied at the door.** A manifest line whose title, address or publisher matches the list is
  not imported; it is counted by the number of the list's entry, in a report that stays out of the repository.
  Every row of a report inside the repository passes the same reading; a row that it catches is written without its words.
- **The gate asks the rule of the pictures** (`tools/safety/pictures/rule.ts`, section 5f of `02-architecture.md`), the
  same function as the checks, the build and the upload. What it does with a picture:
  - **A picture of a record that is never shown is not written with a file**, whatever the class of that record: a
    person, and an object, an event, a topic or a work that carries `no-depiction`, `prophet-depiction` or
    `modern-dead`. A person is never shown by the flag, by a list of the engine (name or identifier), by a statement of
    the source, or by `member_of` the group of the Companions; such a person gets `no-depiction` at the gate, and a
    museum's `cleared` line frees nobody of the engine's lists. A picture also shows what its object or work shows: where
    that `depicts` or `features` a record that is never shown, to the end of the chain, the picture is not written with a
    file; `part_of`, `same_as` and `example_of` lead on in the same way from an object or a work to another. A painting,
    a print, a leaf, a textile, or a thing whose kind the engine does not know, that shows an event in which such a
    person took part shows that person. Where a cup or a book shows such an event, where an object shows a monument that
    shows such a record, and where it is only `about` one, the picture waits for one reader (`no-figure`).
  - **The narrow net: never shown.** The words of a picture (title, names, description, categories) are read in every
    script that the lists serve, and in Persian: the name of a prophet, of a Companion or of the household; the forms of
    honour by which Turkish, Urdu, Persian, Indonesian and Arabic titles name the Prophet without his name; the named
    scenes of the sira that are painted ("The Farewell Sermon", "Splitting of the Moon", the battles, the pledges); and
    "<a Companion of the engine's list> at, in or before <a place or a battle>"; and the whole names of the list in the
    spellings of Turkish, Indonesian, Urdu, Persian and older books (`tools/safety/never-shown/spellings.ts`). The names
    of everything that the object or the work of the picture shows are read too. A building that bears such a name shows
    nobody. The gate refuses the picture; two readers may clear it with a line.
  - **The wide net: waits for a look.** A picture of a work of art (a painting, a miniature, a drawing, a print, a
    manuscript illustration, a relief, a sculpture, a film still; not a photograph of a building or a landscape) whose
    title, description or categories hold the name of any prophet or of any person of the engine's lists, in any script and
    in any spelling ("Zubair", "Sümeyye"; "الخضر" alone, which is a market too, stands here)
    (and a picture of the kind `image` of before 1900 with such a name, which needs no word of art),
    is written and **waits**: no file of it is made, shown or uploaded until a reader who is not the importer has looked
    and answered `no-figure` (or `refuse`) in `content/reviews/media.json`. Common given names make this net catch much
    that is harmless. That is accepted: waiting costs a look, a miss costs the rule. A museum cannot make the net smaller.
  - **Photographs since 1900 wait for a look.** A photograph (the kind `photograph`; or any other kind that can hold one,
    `image`, `film`, `plate` and no kind among them, with a year of 1900 or later or with no year at all) that is dated 1900 or later, or has no date, waits until a reader who is not the importer
    answers `no-people`, `people-alive-and-free` or `refuse`. `refuse` sets `modern-dead`. A photograph of a building or
    a landscape gets `no-people` in one look. **One kind of picture is exempt from this wait: a holder's picture of its
    own object.** Its record was made by the objects importer (`prov.by` is `ingest/objects-<source>`); every record
    that it depicts is an `object/` of the museum, and there is one; the medium or the classification of each has a word
    of the closed list of things that are never photographs (`tools/safety/pictures/own-object.ts`); no word of the
    object nor the title of the picture says photograph; an object of 1840 or later, or without a date, is not of paper,
    no print, no book, no newspaper and no part of an album; no record that is no object names the picture; and neither the picture nor an object carries or owes `human-remains`,
    `prophet-depiction`, `no-depiction`, `modern-dead` or `image-withheld`. The nets, the word list of the modern dead and
    every flag apply to it as to any picture. A Commons photograph of an object in a hall is not exempt: it waits.
  - **The modern dead.** A word of `schema/modern-dead.json` (English, French, Turkish, Indonesian, Arabic, Urdu,
    Persian) in the words of a picture of 1900 or later, or without a date, refuses it at once. The flag `modern-dead` hides for good.
  - **Human remains** are flagged from the holder's words and wait for the review mark of two readers; then they stand
    behind the notice, or nowhere where the museum's `pictures.human_remains` is `"none"`. **They are judged by the date
    of the remains, not of the photograph**, in this order. (a) The picture depicts, or is the `img` of, an object or a
    person whose own year is 1900 or later: it gets `modern-dead` and no file, with no veil. (b) Else it depicts an
    object or a person dated before 1900: the remains are old, and the picture goes the way above, also when it is a
    photograph of 2015; the word list of the modern dead is asked of it too, unless the object or person carries
    `human-remains` itself or the picture depicts a person who died before 1900. A place, a building, an event, a story or a
    topic proves nothing. (c) Else a photograph of 1900 or later, or without a date, waits until two readers have answered
    `remains-before-1900` with a reason that names the source of the date; without that line it is withheld on every
    path. So the importer gives a picture of human remains its `depicts` edge to the dated object: that edge is what
    lets it stand behind the notice.
  The two nets stand in one place, `tools/safety/pictures/nets.ts`, with their table of cases in
  `tests/picture-nets.test.ts`. The count `looked` of `schema/media-review/` stays as the record of a look over a whole
  set; the rule does not rest on it.
- **A protective flag stays.** After an import run `museum flags:lock` and commit `schema/flags.lock.json`; a flag of the
  lock leaves a record, or goes with the id of its record, only with a line of two readers in `content/reviews/flags.json`
  (the check `flags`).
- **Permanent addresses.** Before a pull request with an import is merged, the address check compares every
  address of the last published build with the new one. An address that would change needs a redirect row.

## 7a. The museum's own words on a record

An importer writes what a source says. Four things on a record are the words or the choice of a person, and stand in files of the
museum. The gate puts them on the records at the end of every run, whichever step wrote the record (`tools/ingest/lib/own-words.ts`):

| File | Holds | On the record |
|---|---|---|
| `ingest/alt.json` | rows `["media/<id>", "<title of the file>", "<text, 20 to 160 signs>"]`: what the picture shows, for people who do not see it | `x.alt`; the page says it in the place of the holder's title |
| `ingest/unit-lines.json` | a line for each age of an administrative unit, with its source, or `{"none": true}` | `x.chapter_lines`, `x.chapter_none`, and rows of `src` (`contracts/places.md`, section 3.6) |
| `ingest/frames.json` | `{ "<id of the record>": "<slug of the frame>" }`: the editorial frame of a record that an importer makes | `x.frame`, and the flag `below-floor` until the page has its line of two readers |
| `schema/admin.json`, `record` of a unit | the place record that stands for the unit | `x[<unit_key>]` |

- **The title in a row of `alt.json` is the label of the media record.** When they differ, the run stops: the id may have gone to another file.
- **The files decide.** A row that is taken out goes from the record with the next import. An importer that writes `x.alt`, `x.chapter_none` or `x.frame` itself is refused.
- **A frame.** `schema/perspectives.json` holds the frame, and `ingest/frames.json` puts it on the record: both name the same slug for the same id, or the run stops. A list by hand (`ingest/selected/`) says the frame
  of its records itself, as before, and a row for such a record is refused. A story needs no row. Until `content/reviews/pages.json` has a sound line for the page, the record has the flag `below-floor`, so it has no page and
  no link, whatever else a build asks. When the line is there, run the import again. The flag is not in the text that the readers read, so their line stays true.
  A record of every class that has a page can stand there: a place, a state, an area, a chapter and a source too. While it waits, the site and the graph do not have it: no page, no link, no row of a list or of the search, no point
  on a map, no line in the sitemap or in the open data. **A place that waits is still the place of other records:** their pages say its name without a link, and they keep the area that it gives them.
- `own-voice` and the hard block read every text; a text that they refuse stops the run before anything is written, and an entry of the block is named by its number alone.
- A row whose record is not there after the last step makes the run fail at its end, when it has said what it held back. Repair the file and run again.
  So when the content-safety rule or a withdrawal takes a picture away, its row in `alt.json` goes too.
- The hashes of the first three files are part of the stamps, so a changed row makes the import run.

## 8. Contracts for each family of source

For each family one file `contracts/<family>.md` gives the manifest sources it reads, the input paths, the fields
it uses, the records it makes with a worked example from a thin slice, its rules, and its report. Phase B writes
each importer from its contract without a decision of its own.

| Family | Lives in | Manifest sources (examples) |
|---|---|---|
| `base` | each museum | none: hand-written lists with sources |
| `places` | engine | the gazetteer extracts, `osm`, `pleiades` |
| `im` | engine | islam.museum's records |
| `wikidata` | engine | the Wikidata extracts of the country |
| `objects` | engine | `met`, `cleveland`, `aic`, and other open collections |
| `commons` | engine | `commons` |
| `library` | engine | `books`, `aco`, `articles`, with OCR text |
| `inscriptions` | engine | EpiDoc collections (`epidoc-xml`) |
| `coins` | engine | cited by link where the holder forbids harvest |
| `maps` | engine | `osm/extracts/<country>.osm.pbf`, Copernicus terrain |
| one museum's own | that museum | Oracc for Iraq, the texts of Ugarit for Syria, and the like |

Phase A writes the contracts that the thin slices use. The others are work orders.

## 9. The two import orders of each museum

1. **The first import** takes what is there on the day phase B starts, whatever the state of the collection.
2. **The FINAL import** runs once more when `HARVEST-STATUS.md` gives the country as FINAL. It is the same command.
   The ledger makes it take only what is new or changed, and remove what was withdrawn.

For the four museums whose harvest has not started (Pakistan, Yemen, Sudan, Algeria), phase A imports nothing but
the single cited pages of the thin slice, each fetched after reading the host's `robots.txt`, and each with its own
line in a manifest of the museum's own (`ingest/own-manifest.jsonl`) in the same shape as section 2.

## 10. What an importer never does

- It never downloads or reads scans that the ground work has or has queued.
- It never writes into a raw folder, and never stops, starts or edits a job of the ground work.
- It never copies a file whose class is not copied, and never keeps an original in git.
- It never invents a date, a quotation, a page number, an identifier or a citation. A missing value stays missing
  and is counted.

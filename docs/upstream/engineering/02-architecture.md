# 02 · Architecture of the shared engine

Written 26 December 2026, before the code. It follows `01-pitfalls.md` (what went wrong before). The short form of
every decision, with its reasons and how to reverse it, is in `docs/decisions.md` (E1, E2, …).

## 1. The shape in one paragraph

A museum is a **graph of records kept in git** and a **site built from it ahead of time**. Ingest tools on the Mac
read a country's harvested material on the LaCie and write records into the museum's `data/` as JSON Lines. The
generator turns the records and the prose of `content/` into static pages, **through the museum's own templates**.
A deploy workflow, started by the founder, uploads only the files that changed to the museum's folder in
islam.museum's R2 bucket. One Worker answers `<country>.islam.museum` by reading that folder. A second Worker
answers fixed graph questions from the museum's own Neo4j AuraDB instance, which a sync tool fills from git.
Nothing a visitor does runs a model or per-visitor code.

There are **nine repositories**. `amado2k5/museum-engine` (this one) holds everything that is the same for every
museum. Each `amado2k5/<country>-museum` holds what is its own: its records, its prose, its schema lists, its
design (templates, styles, scripts, typefaces, strings) and its engineering notes. **The engine starts from
Morocco's engine at `f00275f`**, which is Egypt's engine at `a4127757` (pull request 42, "fix-edge-copy": the
site Worker writes the time into each edge copy and judges its age itself) with the country made a parameter. It
brings back from Egypt's repository at the same commit the modules that Morocco set aside (the atlas, the map
tools). Section 15 lists what a copied engine carries without the old country's name, and where each now lives.

## 2. What lives where

| Thing | Engine | Museum |
|---|---|---|
| Record model, base classes, predicates, flags, licence classes, value lists | `schema/` | may add to them in its own `schema/` (section 6) |
| Chapters of time, areas of the land, sources, holders, rulers, gaps, guides | | `schema/periods.json`, `schema/areas.json`, … |
| Records, prose, derived data | | `data/`, `content/en/`, `derived/` |
| Generator core, kit, client scripts for search and theme | `site/lib/`, `site/kit/`, `site/scripts/` | |
| Every page a visitor sees: templates, styles, scripts, typefaces, strings | a plain reference theme for the test museum only (`site/reference/`) | `site/museum.ts`, `site/templates/`, `site/styles/`, `site/scripts/`, `site/fonts/`, `site/strings/en.json` |
| Checks | `tools/check/` | may add checks of its own in `tools/check/` |
| Ingest library and the ingesters of shared source families | `tools/ingest/` | `ingest/*.json` (settings) and `tools/ingest/` (ingesters of sources that only it has) |
| Publisher, smoke test, IndexNow, Workers, graph projection and sync, media, maps, fonts, citation tools | `tools/`, `workers/` | |
| Workflows | reusable, in `.github/workflows/` | thin callers with `secrets: inherit` |
| Ingest contracts, cross-country registry, runbook, hand-off | `contracts/`, `registry/`, `docs/` | |
| Concept, design system, editorial frames, decisions, work orders | | `docs/engineering/`, `docs/work-orders/` |

The ground-work paths of a museum repository (`scripts/`, `sources-raw/`, `catalogue/`, `manifests/`, `logs/`,
`docs/kickoff/`, `existing-museum/`, `START-HERE.md`, `GROUNDWORK.md`, `groundwork-summary.json`,
`docs/groundwork-log.md`) belong to the ground-work session. No engine tool writes there.

## 3. How a museum gets the engine

**The engine is a checkout beside the museum's files, in the folder `.engine/`. It is not an npm dependency.**
Node runs TypeScript directly by stripping the types, and it refuses to do so for a file under `node_modules`
(decision E1). So:

- `museum.json` names the version: `"engine": { "ref": "v0.1.0", "sha": "<commit>" }`. A version is a git tag of
  this repository; a tag is never moved.
- `tools/engine.mjs` of the museum (40 lines, the same file in every museum) fetches that tag, or the commit that `ref` names, into `.engine/`,
  compares the commit with `sha`, and runs `npm ci` there. `.engine/` is in the museum's `.gitignore`.
- In the build image, `.engine` may be a symbolic link to the working clone of the engine
  (`ln -s ../museum-engine .engine`), for work on both at once. `MUSEUM_ENGINE_DEV=1` tells the pin check that
  this is intended.
- In CI, the reusable workflows check the museum out, read the pin from `museum.json`, and check the engine out
  into `.engine/` at that commit.
- A museum's `package.json` has no dependency. It maps `#engine/*` to `./.engine/*`, so a template writes
  `import { h } from '#engine/site/lib/html.ts'`. Its scripts are one line each:
  `"build": "node .engine/bin/museum.ts build"`.
- `tools/roll/roll.mjs` of the engine moves the pin of every museum in one run: one branch and one pull request
  per museum, with the pin, the `uses:` lines of the caller workflows and the changelog entry. A fix lands once.

The check `engine-pin` (in `museum check`) fails when the pin and the `uses: …@<ref>` lines of the museum's
workflows differ, or when `.engine/` is not at the pinned commit.

## 4. `museum.json`

The one file that names the museum. `tools/lib/config.mjs` is the only reader; its types are in
`tools/lib/config.d.mts`.

```json
{
  "country": { "slug": "turkey", "name": "Turkey", "wikidata": "Q43", "iso": "TR" },
  "engine": { "ref": "v0.1.0", "sha": "…" },
  "lang": "en",
  "title": "…", "short_title": "…", "tagline": "…",
  "themes": { "dark": "…", "light": "…" },
  "scripts": [ { "id": "arab", "lang": "ar" }, { "id": "grek", "lang": "grc" } ],
  "map": { "frame": [25.0, 35.5, 45.0, 42.5],
           "known": { "north_of": ["place/sinop", "place/antakya"], "east_of": ["place/van", "place/izmir"] } },
  "budgets": { "scripts": 60000, "fonts": 200000 },
  "pictures": { "human_remains": "behind-notice" }
}
```

**Everything about hosting is computed from the slug** by `hosting(slug)`: the hosts `<slug>.islam.museum` and
`uat-<slug>.islam.museum`, the folder `<slug>/` in the buckets `islam-museum-search` and `islam-museum-uat`, the
Worker names `<slug>-museum`, `<slug>-museum-uat`, `<slug>-museum-graph`, `<slug>-museum-graph-uat`, the repository
`amado2k5/<slug>-museum`, the secret name `<SLUG>_INDEXNOW_KEY`, the rate-limit namespace of the graph Worker
(7300 + 10 × the museum's order in the family + 1 for production or 2 for UAT; Egypt and Morocco hold 7311, 7312,
7321 and 7322) and the minute of its daily heartbeat. The slug must be in `registry/countries.json`, with the same
Wikidata id and ISO code. `egypt/` and `morocco/` are closed: a tool that is asked for them stops (decision E4).
`ownsKey(key, slug)` is the one guard that every writing tool asks; `tests/config.test.js` compares all of these
values for the eight museums and against the two sisters.

Which graph database belongs to the museum stands in no file, because a part of its address is a part of a secret
(decision E14). The database says it itself: the sync writes the museum's stamp (`<slug>-museum`) into it, and the
deploy (`tools/deploy/graph-stamp.mjs`) and the graph Worker refuse a database that carries another stamp.

`budgets.scripts` is the number of bytes of all scripts that one page may load, with the ones they import.
`budgets.fonts` is the number of bytes of all typeface files that one page may load: those that its head asks for, and
every file whose `unicode-range` holds a character of the page, in every weight and style.

`pictures.human_remains` says how the museum shows human remains: `"behind-notice"` (the default: a notice, a blurred
preview, and the picture only after the visitor opens the notice) or `"none"`. With `"none"` no picture that carries
`human-remains` is shown, linked, uploaded or put on a preview card, whatever review lines exist; the record keeps its
text, and its page says that this museum shows no such pictures. There is no third value, and `pictures` has no other key.

A museum may keep keys of its own in `museum.json` for its templates (its name in its scripts, the names of its
navigation). `raw`, the whole path of the folder of the harvest, is needed only where it is not on the drive of the harvest. The engine reads only the keys of `MuseumConfig`.

## 5. The data model

The record is Egypt's and Morocco's, unchanged, so their ingest library reads and writes it.

```json
{"id":"place/…","kind":"ancient-city","label":"…",
 "names":[{"t":"…","lang":"ar","s":0},{"t":"…","lang":"grc","type":"ancient","tr":"…","s":1}],
 "desc":"One plain sentence written by the museum.",
 "start":{"y":-1650,"p":"circa"},"geo":[40.02,34.62],"geop":"exact",
 "rel":[["located_in","place/…",{"s":0}]],
 "facts":[{"k":"area","v":"…","u":"ha","s":1}],
 "ext":{"wikidata":"Q…","pleiades":"…"},"img":["media/…"],
 "src":[{"id":"source/wikidata","loc":"Q…","at":"2026-12-26"},{"id":"source/…","loc":"p. …"}],
 "prov":{"by":"ingest/places","v":1},"imp":1}
```

| Key | Meaning |
|---|---|
| `id` | `<class>/<slug>`, permanent. `aliases` lists former ids |
| `kind` | A kind of the class, from `schema/kinds.json` |
| `label` | The English name shown as the title |
| `names[]` | Other forms: `t` text; `lang` a BCP 47 tag; `type` (official, ancient, old, variant, romanised, throne, kunya, nisba, regnal); `tr` the Latin form where a source gives one; `by` who used it; `s` source index |
| `desc` | One plain sentence written or edited by the museum. Never a raw Wikidata description |
| `tie` | For a person or thing from elsewhere: the line that says what ties it to the country |
| `start`, `end` | Dates: `y` (negative is BCE, no year 0), optional `m`, `d`; `p` precision (`day`, `month`, `year`, `circa`, `decade`, `century`, `millennium`, `ka`); `cal` (`julian`, `gregorian`, `hijri`, `regnal`); `note`. Stored as the source gives them; conversions are computed and labelled |
| `geo`, `geop` | `[latitude, longitude]`, and `exact`, `approx` or `centroid` |
| `rel[]` | Edges `[predicate, target id, qualifiers]`, written once; inverses are computed at build |
| `facts[]` | Literal facts that are not edges: key, value, unit, date, source index |
| `stops[]` | For a route: ordered stops, each a record id or a named point, with its source |
| `ext` | Identifiers in other systems (`wikidata`, `pleiades`, `geonames`, `viaf`, `im` for islam.museum, …) |
| `img[]` | Media record ids; the first is the lead picture |
| `src[]` | The sources of the record. Every fact, name, edge, stop and date points to one by index, and so do the fields in `x.s`; only a record with one source may leave the index out. At least one is required |
| `prov` | Which tool or model wrote the record, and its version |
| `own` | `"im"` when islam.museum owns the record; `"<slug>"` when a sister museum is its home (section 5d). Such a record is never edited here |
| `imp` | Importance: 1 cornerstone, 2 major, 3 the rest |
| `flags[]` | Handling flags from `schema/flags.json` |
| `x` | Values of the ingest that only tools read (the administrative unit key of a place, for example), and texts that pages print: `summary`; `chapter_lines`, with `chapter_none` for the ages of which the page says that the museum holds nothing yet; `alt`, the museum's own text for a picture (`03-data-and-ingest.md`, section 7a); `text`, the texts of an inscription, each with its source `s`. `facts_only` lists the sources under CC BY-SA from which a record takes facts alone (`contracts/inscriptions.md`, section 1a). `x.s` holds the source index of the fields without a place for one: `desc`, `tie`, `geo`, `ext`, `summary`, `chapter_lines` |

**JSON Lines in shards**: `data/<class>/<source>-<nn>.jsonl`, about 8 MB at most, sorted by id; a record's shard
is fixed by a hash of its id.

### 5a. Classes

Base classes, the same in every museum, so that a record means the same thing in each and in the cross-country
registry: `period`, `state`, `event`, `area`, `place`, `route`, `monument`, `person`, `group`, `object`, `holder`,
`media` (no page of its own), `work`, `source`, `topic`, `story`. They keep the meaning of islam.museum's classes
(`monument` is its `building`, `state` its `polity`, `topic` its `concept`, `story` its `exhibit`).

`area` is one part of the country in the museum's own division of the land (Morocco's `land`): a river reach, an
island group, a historical region. Each museum names its areas in `schema/areas.json` and gives the class the
word it wants on its pages (`label`, `plural`).

**The class word in an address is the same in every museum**: `area/java` has the address `/area/java/`, so a link to
a shared subject's home museum (`https://<home>.islam.museum/<class>/<slug>/`) always holds
(`07-eight-designs.md`, section 4). The check `class-paths` fails when a museum gives a class of the engine another
path. A museum's own structures keep their own words (section 5 of the same file).

### 5b. Predicates

`schema/predicates.json` keeps islam.museum's, Egypt's and Morocco's names where the meaning is the same
(`located_in`, `part_of`, `ruler_of`, `held_office`, `successor_of`, `capital_of`, `built`, `commissioned`,
`held_by`, `made_in`, `found_at`, `depicts`, `occurred_at`, `author_of`, `member_of`, `parent_of`, `spouse_of`,
`teacher_of`, `born_in`, `died_in`, `buried_in`, `in_period`, `under_state`, `about`, `same_as`, `example_of`,
`made_of`, `in_area` (Morocco's `in_land`), `on_route`, `minted_at`, `of_people`, `of_order`, `signed_at`,
`party_to`, `rose_in`, `seat_at`, `reached`). A museum adds a predicate only through a decision (hand-off
question: "a new class of record").

### 5c. Time and place

- **Chapters**: `schema/periods.json` of the museum; each a `period` record. The open chapter has `end: null`, or no
  `end` at all: both mean the same. A record's chapter is the one it
  names (`in_period`), else the one of its dates, else the one of its kin (the state of a ruler, the findspot of
  an object).
- **Deep time** is stored in thousands of years ago (`p: "ka"`), not on one line with the centuries.
- **Calendars**: a date keeps the calendar of its source. A Hijri year is shown beside every date from 622 CE on,
  by the tabular Islamic calendar, labelled as computed. Regnal years, eponym years and Seleucid years are kept
  as the source gives them in `note`, with the computed year beside (`site/lib/calendar.ts`).
- **Areas**: `schema/areas.json` lists the areas and, for each, the administrative units it holds. A place's
  area is the one it names (`in_area`), else the one of its unit, else the one of the place that holds it.
- **The administrative tree** of a country is data: `schema/admin.json` names the levels and their rank, and in
  `units` every unit with the place record that stands for it (`record`; `contracts/places.md`, section 3.6). The
  unit that a source states comes before point-in-polygon.
- **Positions**: `geo` is `[latitude, longitude]`; GeoJSON is longitude, latitude. `map.known` in `museum.json`
  names two pairs of places; a test asks them in each direction.

### 5d. Records that another museum owns

- **islam.museum's records** are copied read-only at a recorded commit, keep their ids, carry `own: "im"` and
  link back. They are never forked.
- **A shared subject has one home museum** (`registry/subjects.json`). The home museum writes the record and its
  account. Every other museum keeps a short record of the same id with `own: "<home slug>"`: the label, the
  dates, one sentence, and its own edges to its own places, people and objects. Its page says what the subject did
  in this country and, once the subject is `live` in the registry, leads to the home museum for the whole account.

### 5e. Contested and painful history

A record or a story stands under an editorial frame when the museum's `schema/perspectives.json` names its id
(`08-editorial-method.md`). A record carries the slug of the frame in `x.frame`, which also keeps a picture off its
preview card; a story has no such field and takes it from the list. No other field is new: the perspectives are text.

- **A record**: `content/en/<class>/<slug>.md`. The text before the first `:: view <label>` is the agreed core. Each
  `:: view <label>` starts one account. After `:: end` stands how the event is remembered.
- **A story**: the same in each part that has accounts, as stories already have them.

The core and every account name their sources with `{cite:…}`, but for one account of a page that says that the museum found no text to cite (`08-editorial-method.md`, section 3, "A stated gap"). A record without a frame may not use `:: view`.
A massacre, an expulsion, a famine, a persecution or a record with the flag `contested` needs a frame as soon as the museum has a text of
its own on it.

### 5f. The rule of the pictures

**One function decides whether a picture is shown**: `pictureRule` in `tools/safety/pictures/rule.ts`. Its head names the
five points of the founder that it enforces. The gate of the import, the linker of the pictures, the checks `depiction`, `licences`, `reviewed` and
`images`, the build (pages, lists, search, texts, open data, preview cards), `derive.ts` for the pictures of the records,
`pack.ts`, `share.ts`, `hidden-files.ts` and the upload ask this function. `derive.ts --all` and `av.ts` do not: they make
looking copies, which a reader needs before anybody can answer for a picture, and `pack.ts` leaves out every file that
the rule does not let go. `tools/safety/pictures/read.ts` reads what it needs from the files of a
museum. A picture has one of five states:

| State | What it means | Where the picture stands |
|---|---|---|
| `shown` | nothing holds it back | pages, lists, search, open data, cards, the bucket |
| `veiled` | human remains with the review mark of two readers | behind its notice and a blurred preview only; never in a list, never on a card. Its line in the open data keeps the words and the sources, holds no base and no address of a file, and says in `notice` that the picture stands behind a notice |
| `none` | human remains in a museum whose `pictures.human_remains` is `"none"` | nowhere |
| `waiting` | nobody has looked yet | nowhere; no check fails, and the check `reviewed` counts them |
| `never` | never shown | nowhere. Where the record does not carry the flag that says so, the check `depiction` fails and `museum build` ends with an error after it has written the pages without the picture |

What makes a picture `never`:

- it carries `prophet-depiction` or `modern-dead`;
- it `depicts`, is the `img` of, or is named by a record that is never shown: **a record of any class** that carries
  `no-depiction`, `prophet-depiction` or `modern-dead`, and a person whom a list of the engine, a statement of the source
  or membership in the group of the Companions closes, with or without the flag, and the groups of the Companions and of
  the household themselves (`closed.ts`);
- it shows such a record through what it illustrates: the object or the work behind the picture `depicts` or `features` a
  record that is never shown, or an object or a work that does, to the end of the chain. The chain also follows
  `part_of`, `same_as` and `example_of` from an object or a work to another, and `had_participant` and `same_as` from an
  object or a work to a person who is never shown count like `depicts`. The picture owes `prophet-depiction`, and the
  record in between keeps its page and has no preview card. Two readers may open the picture (`no-figure`). The records
  that a story names are no such chain;
- it shows, by the same chain, an object or a work that shows an **event** in which a person took part who is never shown
  (`had_participant`, `participated_in`), or which `depicts` or `features` such a record, and that object or work is a
  picture itself (`PICTURE_KINDS` of `closed.ts`: a painting, a print, a miniature, a leaf, a textile, …) or of a kind that
  the engine does not know. The painting of a battle shows who fought in it. Two readers may open it (`no-figure`);
- the narrow net catches its words, or the names of what it illustrates, or of anything that an object or a work behind
  it shows, at every step of the chain (`nets.ts`, section 7 of `03-data-and-ingest.md`);
- a word of `schema/modern-dead.json` stands in its words, and it is dated 1900 or later or not at all (the two exceptions are in case b below);
- it shows human remains (it carries or owes `human-remains`) and it `depicts`, or is the `img` of, an object or a
  person whose own year (`end`, else `start`) is 1900 or later: no veil, and it owes `modern-dead`. One such record is
  enough, whatever else the picture depicts;
- a reader refused it (`"answer": "refuse"`; every answer that begins with "refus" refuses, in any case and with any sign
  behind it).

What makes it `waiting`: the wide net (a work of art with a name of the engine's lists, and a picture of the kind `image`
of before 1900 with such a name, which needs no word of art); a record behind it that is only `about` a record which is
never shown, an event of such a person that the picture shows itself or that an object of another kind shows (a cup, a
coin, a book), and a monument that shows such a record behind an object or a work (each: one reader, `no-figure`); a
photograph of 1900 or later, or without a date; `human-remains` or `image-withheld` without the review mark; human remains that nothing dates. A photograph is a media record of the kind
`photograph`, or one of any other kind that can hold a photograph (`image` and no kind, a film, a plate, a slide, a
poster, …) whose latest year is 1900 or later **or that states no year at all**; the year is the record's own date, or a fact that holds a date (a fact can make a picture modern, never old). A
record of such a kind whose only years are before 1900 is no photograph, and neither is one of a kind that never holds
one (`NEVER_A_PHOTOGRAPH`: `drawing`, `engraving`, `map`, `plan`, …). A kind that a museum adds counts as one that can.

**Human remains are judged by the date of the remains, not of the photograph**, in this order. (a) The remains of an
object or a person of 1900 or later: `never`, as above. (b) Else the picture depicts an object or a person dated before
1900: the remains are old, and the picture goes the way of old human remains (the review mark of two readers, then
`veiled`, or `none` by the museum's setting), also when it is a photograph of 2015. The word list of the modern dead is
asked of it too, unless the old object or person carries `human-remains` itself or the picture `depicts` a person who
died before 1900: a photograph of 1948 with "massacre" beside a coin of 1200 is `never`. A place, a building, an event, a story or a topic never proves that remains are old, and a person
without a year of death proves it only when born more than 120 years before 1900. (c) Else a photograph of 1900 or later,
or without a date, waits, and opens to the veil only by a look of two readers with the answer `remains-before-1900` and
a reason that names the source of the date; that look stands where the review mark stands in case b. A picture that is
no photograph (a drawing, an engraving; a record of the kind `image` whose only years are before 1900) and a photograph of 1890 go the
way of case b.

**One exemption from the wait of the photographs: a holder's picture of its own object.** A picture does not wait for
the look for people when all of these hold: its record was made by the objects importer (`prov.by` is
`ingest/objects-<source>`: the constant `OBJECTS_IMPORTER`); it has a `depicts` edge, and every such edge goes to an
`object/` record of the museum; the `medium` or the `classification` of each object has a word of a closed list of
materials and things that are never photographs (`own-object.ts`: ceramic, stone, bronze, wood, wool, coins, …, in
English, Dutch, German and French; silver, platinum and glass only where the kind or a word says which thing it is); no
word for a photograph stands in its medium, classification, object name, technique, label, names or description, nor in
the title of the picture, and it is of no photographic kind (`PHOTOGRAPHIC_OBJECT_KINDS`); unless the object is dated
before 1840, no word for paper, a print, a book or a newspaper stands in those facts, its kind is none of these, and it
is no `part_of` an album. For an object dated before 1840, which is older than photography, a word for paper opens the
exemption as a material does. A word that is missing in the list costs a look, and never opens a picture; "Unknown" and
an empty fact open nothing; no record that is no object names the picture; and
neither the picture nor an object carries or owes `human-remains`, `prophet-depiction`, `no-depiction`, `modern-dead` or
`image-withheld`. Nothing else is exempt, and the exemption is from this one wait: the nets, the word list of the modern
dead and every flag apply to such a picture as to any other. A Commons photograph of an object in the hall of its
museum is made by another importer and waits.

**A look opens a picture** (`content/reviews/media.json`, `lines.ts`): the id, the reader, the day, the answer
(`no-figure`, `no-people`, `people-alive-and-free`, `remains-before-1900` or `refuse`) and `saw`, the SHA-256 of a file of that picture as
`derived/media/` holds it today. The reader is never the importer of the record (`prov.by`). One reader is enough for
what waits, but for `remains-before-1900`, which asks for two and a reason; what is `never` by a net, a word or a record opens only to two readers who are two (after folding case,
spaces and punctuation neither name with its role holds the other) with a reason. No line opens a flag. A line for a picture that
does not exist, or with the hash of another file, is a fault. **A fault takes away the power of a line to open, never its
power to refuse**: a line with `refuse` closes its picture whatever its fault is, and the fault is reported. A list that
is no JSON, and a line that names no picture or has no readable answer, may hold a refusal that nobody can see: it never
counts as "no looks". `mustRead` of `read.ts` stops the build, `derive.ts`, `pack.ts`, `hidden-files.ts`, the gate of the import and the
upload with a message, and the check `depiction` names the line. A record that does not say who wrote it (`prov`)
accepts no single reader for any answer, and no tool as a reader: two are asked, with a reason.

**A word that means something else.** A word for human remains is read as a whole word with a closed list of endings
(`word-flags.ts`, `short-words.ts`). Where it is caught wrongly, the check `depiction` prints the line that clears it, to
be completed by two readers under `clear` of `schema/media-review/<source>.json`.

**No link to a picture that is not shown.** The page of the record keeps its words, the name of its holder and the
holder's home page as plain facts; the notice of a `never`, `waiting` or `none` picture holds no address of the picture
or of its page at the holder. For human remains behind their notice the link stays inside the notice.

**The lock of the protective flags.** `prophet-depiction`, `no-depiction`, `human-remains`, `contested`, `modern-dead`
and `image-withheld` are protective. `museum flags:lock` writes `schema/flags.lock.json`: every record id with each protective flag that it
carries. The file only grows. The check `flags` fails when a flag of the lock is gone, from its record or together
with it, unless `content/reviews/flags.json` holds a line for that id and that flag (`{ "v": 1, "removed": [{ "id", "flag",
"readers": [two], "date", "reason" }] }`): two readers who are two and of whom neither is the author or the importer of
the record, a day, and a reason of 40 characters or more. For a record that got a new id or left the museum the line
names the old id. Where no record says who wrote it (`prov`), no reader may bear the name of a tool. The check also
fails when a record carries a protective flag that the lock does not have, and when the lock has lost a pair that the
lock of the published version holds; where that lock cannot be read it says so, and fails in CI (a repository that never
published a lock has nothing to compare). One loss is counted and not named: a record that a private list holds back
(`03-data-and-ingest.md`, section 6a). `museum check:launch` fails without a lock.

**Nobody of the engine's lists is cleared by a museum.** A line under `cleared` of a museum's `schema/no-depiction.json`
is sound only for a person record that exists, that no list of the engine names (by name or by identifier), with the hash
of the record as it stands (`saw`), by two readers of whom neither wrote the record. A line for anything else is a fault.

## 6. The base schema, and how a museum adds to it

`schema/*.json` of the engine: `classes`, `kinds`, `predicates`, `flags`, `licences`, `values`, `wikidata-types`,
`no-depiction`, `own-voice`, `graph`, `perspectives`, `quran-suras`, `quran-grams`. A museum's file of the same name adds keys; it cannot change the meaning of a base
key (the check `schema` compares). The loader (`tools/lib/schema.ts`) merges the two, one level deep.

Files that only a museum has: `periods.json`, `areas.json`, `admin.json`, `sources.json`, `holders.json`,
`rulers.json`, `gaps.json`, `search-guides.json`, `search.json`, `closed-sites.json`, `living.json`, and any list its own
templates read.

**Files that a check or the build asks for**, besides the records, the lists above and `site/museum.ts`:

| File | Holds | Read by |
|---|---|---|
| `site/design.json` | the design as values: the surfaces, each ground with the colours of the text and the controls on it, in both themes (E22); the header and move words, the addresses of its own, the typeface of each role (`faces`), the numbers of the type, the corners and the movements | `contrast`, `fingerprint`, `painted`, `fonts`, `museum fonts:subset` |
| `registry/designs/<slug>.json` (engine) | a copy of each museum's `site/design.json`; `museum design:copy` writes it into a working copy of the engine. `egypt.json` and `morocco.json` were read from those repositories; each names the commit and the files | `fingerprint` |
| `registry/designs/rulings.json` (engine) | the values that two or more museums may share, each with its reason (`09-eight-designs-compared.md`, section 7) | `fingerprint` |
| `site/fonts/sources.json`, `site/fonts/src/` | the full typefaces with their licences, and what to cut from each (`tools/fonts/subset-text.py` explains the keys) | `museum fonts:subset`, `fonts` |
| `site/fonts/fonts.json`, `site/fonts/text/`, `site/styles/fonts.css` | written by `museum fonts:subset`: the manifest (for each file its characters, the scripts that its family sets and the mark of its source), the files, and their `@font-face` rules | the build, `scripts`, `fonts`, `weight` |
| `schema/closed-sites.json` | `sites`: rows of host, reason and day; a fourth word `"programs"` where only `robots.txt` closes the site. A source from such a site says in `schema/sources.json` `"read": "chrome"` and `"read_on": "<day>"` (E33) | `closed` |
| `site/check-pages.json` | `families`: one address of every page family, and under `method` the page that says how the museum was made; `scripted`: the parts that a script fills, each with the name of the part in `fills` (the value of `data-fills`) | `fills`, `fonts`, `method`, the browser check |
| `site/addresses.lock` | the address of every page that is not at the address of a class; `museum addresses:lock` writes it | `addresses` |
| `museum.json`, `budgets.scripts` | the bytes of scripts that one page may load | `weight` |
| `museum.json`, `budgets.fonts` | the bytes of typefaces that one page may load; asked of a museum that serves any | `weight` |
| `schema/search.json` | the spellings that are one in the museum's names, and its article (section 9) | the build, `search` |
| `schema/graph.json` | `steps`: the order in which the records are loaded into the graph, most important first (`05-graph.md`, section 3) | `graph`, `museum graph:plan`, the sync |
| `schema/own-voice.json` | only where a settled name holds a word that the museum's own voice does not use: the name and the reason | `own-voice` |
| `site/strings/en.json` | the museum's own words. It must give neutral names to the kinds `conquest`, `massacre`, `occupation` and `revolution` of an event (`kind.event.<kind>` and `kind.event.<kind>.plural`) | `own-voice`, the build |
| `schema/perspectives.json` | the closed list of the museum's labels, and the frame of each page of contested or painful history (section 5e) | `frames`, `second-reader`, the build |
| `content/tensions/<slug>.json` | a tension card: one fact that is read in two ways or more | `frames`, the kit |
| `content/reviews/pages.json` | the framed pages that a second reader has read: who, on which day, the hash of the text, the five answers from the closed list, a note on the sources, and the second reader; the same for each tension card | `second-reader`, the build |
| `reports/own-voice-labels.md` | written by `node tools/check/own-voice.ts` of the engine: the labels that hold a word which the museum's own voice does not use, until each is decided | `own-voice` at the launch |
| `content/reviews/media.json` | the looks at the pictures (section 5f): who looked, on which day, at which file, the answer; for what is never shown also why, and the second reader | `depiction`, `reviewed`, the build |
| `schema/flags.lock.json` | written by `museum flags:lock`: every record with each protective flag that it carries (section 5f) | `flags`, `flags-lock` at the launch |
| `content/reviews/flags.json` | the protective flags that two readers let go, each with the reason | `flags` |

## 7. The generator

`museum build` runs in stages, each timed in the build report:

1. **Load** every shard into maps (by id, class, kind, external id) and compute the inverse edges.
2. **Derive** what every museum needs: the year that orders a record in time, its chapter, its area, the chain
   of places that hold it, its neighbours in time, the floor. Then the museum's own `derive(store)`.
3. **Assets**: the museum's styles, scripts, typefaces and static files, with stable names.
4. **Pages**: the museum's `pages(ctx)` writes every page.
5. **Emit**, the same for every museum: the search indexes, the text index, the redirect table of former ids,
   the sitemaps, `robots.txt`, `llms.txt`, the bulk downloads of the open data, `_meta/build.json`. Records under the
   ODbL and records with texts under CC BY-SA have files of their own, one for each exact licence, which stands in the name (`place.odbl-1.0.jsonl.gz`,
   `object.cc-by-sa-4.0.jsonl.gz`); `data/index.json` gives the licence and the credit of each file, and `data/LICENCES.txt` says it once more in words.
6. **Manifest**: the SHA-256 and the size of every file.

A build is a function of the commit: no clock, no random number, sorted output. Nothing that changes often stands
inside a page: styles and scripts are separate files with stable names, and the shared parts of a page carry no
version, date, commit or count.

### 7a. The museum module

`site/museum.ts` of a museum is the whole surface between the engine and a design:

```ts
import type { Museum } from '#engine/site/kit/museum.ts';

export default {
  styles: { sheet: ['tokens.css', 'base.css', '…'], own: ['atlas.css'] },   // joined into /assets/site.css; served alone
  firstFonts: ['…', '…'],             // families of site/fonts/fonts.json that every page asks for in its head
  engineScripts: ['search-keys.js', 'search-text.js', 'theme.js'],          // engine client scripts the museum serves
  derive(store) { … },                // optional: values the museum adds to its records
  pages(ctx) { … },                   // every page: ctx.page('/…/', html, { text })
} satisfies Museum;
```

`ctx` gives the store, the output, the strings, the schema and the counters. The engine decides nothing about
which pages exist, what they are called, how they are ordered or what they look like. Two things are asked of
every museum, because a check or the Worker needs them: a page at `/` and a file `404.html`.

### 7b. The kit

`site/kit/` holds what a template needs and should not write twice. It has two kinds of function.

- **View models** return plain data and no markup: `recordView(store, r)` (title, names by script, opening line,
  dates with their calendars, facts, the groups of connections, pictures, sources, notes, chapter, area, the
  places that hold it, neighbours in time, what is near, the books that name it), `listView`, `azView`,
  `timelineView`, `areaView`, `chapterView`, `frameView` (the agreed core and the labelled accounts in their order), `tensionView` (a
  tension card), `quietNotice` (the notice of a framed page and its way out). A museum's template turns them into its own markup.
- **Rule-bound parts** return markup, because a rule of the museum family lives in them and must not be
  rewritten eight times: `figure()` (room kept for the picture, alt text, credit and licence; a withheld
  depiction has no image; human remains stand behind a notice and a blurred preview that the visitor opens),
  `name()` (a string in another script inside `<bdi lang dir>`, with its parentheses isolated), `cites()` (the
  numbered notes of a text, each with the link to the scanned page), `credit()`, `sourceLine()`, `honorific()`,
  `hijri()`, `head()`. Their markup carries class names that begin with `m-`; each museum styles them in its own
  way.

**The page head is final before a museum's first deploy** (Egypt's handover, mistake 8: a change of the head
rewrites every page; one such deploy wrote 146,803 files). `head()` writes, in a fixed order: the character set
and the viewport; the title and the description; the canonical address; the preview card (`og:image` and
`twitter:image`: a JPEG of 1200 × 630, never AVIF, at `/media/cards/<class>/<slug>.jpg` for a record that has one
and the museum's own `/share.jpg` for every other page; a record under a caution, by a protective flag, by the flag
`contested` or by an editorial frame in `x.frame`, has no card of its own and no `image` in its JSON-LD), with its width, height and alt text; the JSON-LD of the
page; the preloads of the museum's first typefaces (`crossorigin`); the one stylesheet; the theme colour for each
theme; the icons. It writes no version, date, commit or count. The zone adds one script tag
(`/.webmcp/bridge.js`) to every HTML page at the edge and removes its ETag: the smoke test removes exactly that tag
before it compares, and every museum's privacy page names the script. A museum settles its typefaces, its share
picture and the look of its preview cards in its thin slice, not after launch.

### 7c. The reference theme and the test museum

`site/reference/` is a plain theme with a template for every page type of the kit. `fixture/` is a test museum
of an invented country that uses it; the engine's own CI builds it and runs every check on it. **No museum
imports from `site/reference/` and no museum ships a file of it**: the check `own-design` fails if it does. The
reference theme shows how the kit is used; it is not a starting look.

## 8. Scripts and text

`site/lib/scripts.ts` holds one table of scripts: the ISO 15924 code, the Unicode ranges, the direction, and the
default language tag. `museum.json` lists the scripts a museum shows and the language that an unlabelled run of
each script is given (`und-Arab` when the museum does not say). From the table:

- `h` (the HTML builder) puts every run of another script into `<bdi lang dir="rtl">` or `<span lang>`; a
  parenthesis that touches a right-to-left run is isolated with U+2066 and U+2069.
- `museum fonts:subset` (`tools/fonts/`) lists every character that the built pages show, per script, with those of the texts that wait for their second reader, and cuts the
  museum's typeface for that script to them, one file for each range of `tools/fonts/ranges.ts`; a combining mark goes into every file that holds a letter it follows. The engine downloads nothing at build time: a museum's typefaces are files in its
  repository, each with its licence beside it. A face whose licence reserves its name is served under another name (section 8a). The check `scripts` fails if a character has no typeface, or a string has no `lang`.
- The search folds each script to its plain form (section 9).

### 8a. Reserved font names

The SIL Open Font License 1.1 calls a cut file a "Modified Version". Its **condition 3** lets no Modified Version use a reserved font name
without the written permission of the copyright holder; the rule is about the primary font name as the users see it. Condition 2 asks that the
copyright notice and the licence go with every copy. The packages under `node_modules` hold no copy of the licence text, so the rule was read from the licence
files that stand beside the typefaces of the museums. The engine acts by it so:

- `tools/fonts/licence.ts` reads the reserved names from the head of each licence file. A statement that it cannot read stops the cut.
- A face whose family name holds a reserved name is cut under the name of its role: `<Museum word> Text`, `<Museum word> Interface`,
  `<Museum word> Arabic`, `<Museum word> <Script>` or `<Museum word> Sign`. The name stands in the name table of the file, in `site/styles/fonts.css` and in the manifest,
  which also keeps the first name (`cutFrom`), the licence and the copyright lines. The museum's styles and `firstFonts` use the served name.
- `site/design.json`, `07-eight-designs.md` and the colophon go on naming the face, with its licence and copyright: `typefaceCredits()` gives the lines.
- The check `fonts` refuses a reserved name in the name table of a cut file and in the styles.
- A sign or a script in `faces` of `design.json` with `"used": "when a record needs it"` may be on no page yet; any other face that no page uses is still a fault.

Every script is text, never a picture of text. A script that Unicode does not encode (the Indus signs) is shown
as a described figure with its source, never as invented characters.

## 9. Search

1. **Names index** of every record: small JSON shards keyed by the first letters of each normalised name.
   The engine (`site/scripts/search-keys.js`) folds case, the accents of Latin, Greek and Cyrillic letters, the vowel
   marks of Arabic and the forms of alef, ya and ta marbuta. Every other fold is a pair or a group of spellings in the
   museum's `schema/search.json` (`ou`/`u`/`w`; `dj`/`j`; `oe`/`u` of older Indonesian spelling; and so on). Every fold
   has a test with a real pair of names.
2. **Texts**: an index of the passages of every page with prose.
3. **Without scripts**: A to Z lists for every class, and the tree of places.
4. **The words of a visitor stay in the browser.** The address of a search is `/search/#q=…`: a browser sends the part
   behind the `#` to no server. The field of a search form has no `name`, so that the form sends no words without scripts either:
   it opens the search page, which says that the search needs scripts and leads to the lists.

## 10. Maps

- **Locator** on every record with a position: an inline SVG drawn once per museum in the frame of `museum.json`,
  with one point. No script, no political line.
- **The moving map** (decision E30; `contracts/maps.md`, section 6a; order E-15): Leaflet over a raster basemap drawn for the
  museum in both themes and stored as PMTiles (Copernicus 30 m relief, ESA WorldCover, rivers and coast from Natural Earth
  and OpenStreetMap). It lies over the museum's still map, and only when the land, the index and the first points are there.
  Points load by files that the museum cuts, none above 100 KB, and only records with a sure position are points.
- **No border is drawn.** Boundaries are overlays, off by default, each with its source and date, and never from
  OpenStreetMap. The museum's sentence on borders and the whole credit stand under the map.
- **Without scripts**, without the archives, or in a museum that has no land yet, the page is the still map and the lists of the places.
- The colours are in `site/map-styles.json` of each museum; the check `map-styles` (order E-09) compares them with `site/design.json`.
- The archives are not in git. `derived/tiles/tiles.json` lists them; the founder brings them to the visitor (`docs/runbook.md`, step 4).
- The page has a budget of its own: 75,000 bytes of compressed script.

A museum decides what its maps look like and where they stand; the tile tools and the reader are the engine's.

## 11. Checks

All run by `museum check` (records and sources), `museum check:built` (the built site), `museum check:browser`
and `museum check:launch`. None is ever weakened to pass. `museum check:records` runs the checks of `museum check` that
read the records and need no package: the workflow `neo4j-sync` waits for it before it writes.

Records and sources: `hygiene`, `encoding`, `engine-pin`, `own-design`, `safety`, `honorifics`, `quran`, `ids`,
`private-lists`, `addresses`, `gaps`, `closed`, `schema`, `sources`, `values`, `rawtext`, `lives`, `licences`, `originals`, `depiction`,
`flags` (no protective flag has left a record without a line of two readers, and the lock is up to date), `reviewed`, `cites`, `accounts`, `written` (a text whose record gets no page is named, with what the record lacks; a text that waits for its second reader is no fault), `textlinks`, `doclinks`, `contrast`, `fingerprint` (the design shares no value with
another museum's copy in `registry/designs/`, Egypt and Morocco included, except by a ruling; on a release of the engine the museum's own copy must be
its design), `scripts`, `positions`, `floor`, `ledes`,
`claims`, `class-paths`, `registry` (a shared subject is written only by its home museum), `own-voice` (no word that
carries a judgment and no adjective of feeling in any text of the museum itself), `frames` (a framed page
has its core and its labels, in order and with sources), `second-reader` (the reading of a framed page is of its text of today; its note names the letters of each waiting page that no cut typeface holds, because the check `fonts` sees only built pages. `cites` and `textlinks` read a waiting text like every other), `graph` (the records fit
into the graph database, and its fixed questions name only what the sync writes).

Built site: `html`, `head` (the elements of the kit's head in their order, and preview cards of the right size),
`links`, `empty`, `images`, `weight`, `shell`, `sitemaps`, `manifest`, `fills` (every part that a script fills is tested in
its three states), `method` (one page says that AI agents built the museum), `addresses` (every locked address is a page
or a redirect), `class-paths` (every record answers at `/<class>/<slug>/`), `claims` (a figure stands in an element with `data-claim`; beside the counts of the classes and kinds it can name
the total of one age, area, crossing or holder: `all:chapter:<slug>`, `all:holder:<slug>`, or of one class there: `records:object:holder:<slug>`; a year in a name, "1923 Document", is no count), `written` (the page of a unit prints a line for every age that its record has), `painted` (the colours of the
design are the custom properties and the paint of the built styles), `fonts` (every character is in the face of the museum that sets it,
the first family of the stack that reaches it, by the character maps of the files, and the manifest is true), `search`, `texts`.

`images` looks at addresses and not at class names, because each museum lays out its figures itself: the page of a record
that is never shown, wherever it stands, holds no file of that record and no picture of which nobody can say whose it is;
and no page holds a file of a picture that the rule of the pictures holds back (section 5f), whoever wrote the page.
Marks of the museum on such a page are SVG.

Browser: axe on one page of every family in both themes; 14 sizes or more from 320 × 568 to 3840 × 2160, with the
low wide phones 740 × 360 and 844 × 390 among them; scripts on and off; layout shift on a slow network with late
pictures (150 ms a request, pictures half a second late), failing above 0.1. A museum lists its page families and
one address of each in `site/check-pages.json`; the check fails if a family that the build made is missing from
the list. **Every page that a script fills is tested in three states**: an answer, an empty answer, and the
service away (the search with a result, with none, and with its index unreachable; the graph explorer with a
neighbourhood, with none, and with the service down). The museum names these pages and their service under
`scripted` in the same file; in each state the page must stay readable and must not move.
`PLAYWRIGHT_SKIP_BROWSER_GC=1` is set wherever a browser is installed: the installer otherwise removes the browsers
of other projects on the Mac.

Launch: `flags-lock` (the museum has the lock of its protective flags), `verified` (no `verify-at-launch` note left), `coverage`, `places-complete`, `ready`, `registry` (every shared subject that the museum
owes has its record), `second-reader` (every framed page and tension card is read and built), `own-voice` (no label waits for a decision), `protected-folder`. The production deploy runs it.

`safety` is the hard block of islam.museum (`tools/safety/blocked.ts`), with the names and acronyms of the listed
groups in Arabic, Urdu, Persian, Turkish, Indonesian and French. `depiction` works from both sides: the marks
that make a subject `no-depiction`, and the marks that make a picture `prophet-depiction` or `modern-dead`. It reports
what the rule of the pictures finds (section 5f): a flag that is missing, and a line that opens nothing.

## 12. Hosting

```
<slug>/site/…                      the built pages, styles, scripts, typefaces and data (keys mirror dist/)
<slug>/media/…                     image derivatives, preview cards, sound (immutable names)
<slug>/tiles/…                     map tile archives (PMTiles)
<slug>/_meta/manifest.json         what is live: key → SHA-256 (written last in a deploy)
<slug>/_meta/media-manifest.json   the same for media
<slug>/_meta/deploys/<id>.json     the record of each deploy
```

- **The site Worker** (`workers/site/`): one code base. `tools/deploy/wrangler-config.mjs` writes the Wrangler
  file of a museum and an environment from `hosting(slug)`: the name, the Custom Domain, the bucket, and the
  variables `PREFIX`, `HOST` and `ROBOTS`. `workers_dev = false`, `preview_urls = false`, no logs, no cookies. The
  Worker stamps each edge copy with the time it was made and judges its age itself.
- **The publisher** (`tools/deploy/publish.mjs`): reads the live manifest, compares, prints the plan, stops on a
  guard (`max_writes`, `min_pages`, the 2% delete limit) or in plan-only mode, uploads assets → data → pages,
  saves progress, writes the manifest last. `tools/deploy/lib/guard.mjs` refuses every key outside `<slug>/`.
- **The smoke test** (`tools/deploy/smoke.mjs`) lists everything the site promises a visitor and tests each item
  with the request a browser makes: **every** stylesheet and script against the build (not one of them), the home
  page, one page of each family, the 404 page, the search index, the text index, a picture, the land under the
  atlas, the graph service, `robots.txt`, the sitemap, `llms.txt` and the `X-Robots-Tag`. A museum names its
  promises in `site/promises.json` (which parts it has and the address of each); a part that is named and does not
  answer makes the run red, with no "if it exists" around it. `HEAD` beside `GET` tells an old bucket from an old
  edge copy.
- **A first deploy proves nothing about "after a deploy".** Every museum gets a small second deploy before its
  deploy path counts as proved (`docs/runbook.md`). The order of a first launch is media, then the graph sync, then
  the site. If a deploy fails at the smoke test, its pages are live and IndexNow was not told: the next deploy is
  started with `announce_all`.
- **Media** travel as packs attached to a GitHub release of the museum's repository; the `media` workflow
  uploads them. The publisher never deletes media: a picture hidden after its upload must be removed by hand and
  purged, so every picture of people, of human remains and of holy figures is reviewed before the first upload and
  before the preview cards are made.
- **R2 writes are shared.** Every museum of the family writes to one account with one allowance of about one
  million free Class A operations a month; one full rewrite of a museum of Egypt's size costs about 147,000. The
  publisher prints the number before it uploads; the runbook gives the cost of each deploy and the order and
  spacing of the eight first deploys.
- **The graph**: one AuraDB Free instance per museum (200,000 nodes, 400,000 relationships). The projection
  (`tools/graph/project.ts`) loads in ranked tiers, counts relationships first, stops at 85% of each limit, and
  prints what it left out (`docs/engineering/05-graph.md`). Every page is complete without the service.

## 13. Workflows

Reusable workflows (`on: workflow_call`) in this repository; a museum's workflow of the same name is a caller of
about fifteen lines with `secrets: inherit`.

| Workflow | Started | Does |
|---|---|---|
| `validate.yml` | every pull request and push to main of a museum | type check, checks of the records, tests of the museum, the full build, checks of the built site, two builds compared; a second job runs the browser check |
| `deploy.yml` | by hand, owner or admin, from main | build, publish the difference (plan-only mode, write budget), deploy the graph Worker then the site Worker, smoke test, deploy record, IndexNow |
| `deploy-uat.yml` | by hand, owner or admin | the same against the UAT bucket and host; never indexed, never announced |
| `media.yml` | by hand, owner or admin | upload missing media packs and tile archives |
| `neo4j-sync.yml` | by hand, owner or admin | load the graph from git into AuraDB |
| `neo4j-awake.yml` | by hand, owner or admin | write the heartbeat |
| `neo4j-check.yml`, `cloudflare-check.yml` | by hand | the two read-only checks of the secrets |
| `deploy-countries.yml` (engine only) | by hand, owner or admin | one run for a chosen list of museums: a matrix that calls `deploy.yml` or `deploy-uat.yml` once per country; with the input `graph`, a production run then starts each museum's own `neo4j-sync.yml` |
| `engine-ci.yml` (engine only) | every pull request and push to main of the engine | type check, the engine's tests, the checks and the build of the test museum |

Every reusable workflow takes `country` (default: read from the caller's `museum.json`) and `repository` (default:
the caller). Actions are pinned to full commit hashes, each workflow asks only for the permissions it uses, and no
step prints a secret. Production does not depend on UAT. Only the founder starts a deploy, a media upload or a
graph sync, plan-only runs included.

## 14. Ingest

The contract is `03-data-and-ingest.md`. What exists:

| Part | Where |
|---|---|
| The command | `museum ingest [step …] --on <day>`, `--plan`, `--quick`, `--raw <folder>`, `--blocked-report <file>`; `tools/ingest/run.ts`. It runs the steps of the museum's `ingest/order.json`, keeps a stamp of the inputs of each in `ingest/stamps.json`, and ends with `museum check`. A step that refused a file for its hash or its size gets no stamp, so the next run looks again |
| The harvest | the folder of `--raw` or `MUSEUM_RAW`, else `"raw"` in `museum.json`, else `/Volumes/LaCie/<slug>-museum-raw` (`tools/lib/paths.ts`). `tools/media/derive.ts` reads the originals of the imported pictures there |
| The one reader of the manifests | `tools/ingest/lib/manifest.ts`; `node tools/ingest/manifest.ts --raw <folder>` prints its counts. Every import writes `ingest/reports/manifest.md` from it |
| The ledger | `tools/ingest/lib/ledger.ts`; `ingest/ledger/<source>.jsonl` of the museum. A line holds the path, its `sha256`, `class` and `statement` (the hash of the licence statement), the importer, `made` (the records that it gave something to) and `cites` (the rows of `src` that stand for it in each) |
| What waits | `ingest/state.json`: edges and pictures that name a record which is not there yet (`tools/ingest/lib/shards.ts`), so that one run and two give the same bytes |
| The licence classes of the manifests | `schema/manifest-classes.json`, `tools/ingest/lib/licence-class.ts`. A museum cannot change them. `us-gov` keeps a class of its own in `schema/licences.json`; it is not `official` |
| The gate | `tools/ingest/lib/gate.ts`: the only way for an import to write a record. It has the key of the shard writer, keeps the records and the ledger private, and applies the rules of section 7 of the contract. From a line of a link-only class it takes facts and a link, never a text, a credit line or a picture. `tools/ingest/lib/ways.ts` refuses an importer of a museum that has another way to a file |
| The reports | `tools/ingest/lib/reports.ts`: every row passes the hard block before it is written into the repository |
| Importers | `tools/ingest/base.ts` (the lists that the museum writes by hand), `tools/ingest/selected.ts` (chosen records) |
| Contracts | `contracts/README.md`, `contracts/selected.md` |

The rest of `tools/ingest/lib/` is the library that the importers use: the id registry (a re-run never changes a slug), the
tie rule, the date readers, the depiction marks, the picture checks. An importer is deterministic and names itself in `prov`.

**The importers of whole families are not written yet.** Each gets its contract first (`contracts/<family>.md`): the exact input
paths, the exact shape of the records, the rules, and a worked example from a thin slice. Importers of families that several
museums share (Wikidata, the gazetteer, islam.museum's records, open collections, Commons, the library) live in the engine and
read their settings from the museum's `ingest/*.json`. Importers of sources that one museum has (Oracc for Iraq, the Ugarit
texts for Syria) live in `tools/ingest/` of that museum and use the same gate.

The order of the first run decides who gets the plain slug: base lists → places → islam.museum's records →
Wikidata → objects → media → routes → library. `ingest/order.json` names the stage of each step, and another order is refused.

## 15. What a copied engine carries without the old country's name

A search for "Egypt" or "Morocco" does not find these. Each kind was looked for by name when the engine was
ported; the port reports (`docs/engineering/notes/`) list every instance.

| Kind | Where it was | Where it lives now |
|---|---|---|
| Workflow timers | the cron lines of the graph Workers (`23 4 * * *`, `53 4 * * *`) | computed by `hosting(slug)`, a different minute for each museum |
| Rate-limit namespaces | `namespace_id` in the Wrangler files (7311 to 7322) | computed by `hosting(slug)` |
| Minimum counts | `MIN_NODES` of the graph sync (15,000), `min_pages` and `max_writes` of the publisher | no default in the engine: a museum states its numbers in `museum.json` (`floors`), measured from its own build; a tool without the number stops |
| Start lists and example queries | the start records of the explorer, the search guides, the "surprise" list | the museum's `schema/search-guides.json`; an empty list is said on the page in a sentence |
| Search rules tuned for another romanisation | `skeleton()` in `site/scripts/search-keys.js` | a list of folds; the groups of spellings in the museum's `schema/search.json`, each with a test of a real pair of names |
| Decision numbers in comments (Egypt's `D…`, `H…`) | throughout the code | kept where they name the origin of a rule, with the museum named ("Egypt D358"); the engine's own decisions are `E…` in `docs/decisions.md` |
| The administrative ranks of one country | a constant in the store | the museum's `schema/admin.json` |
| The frame of the maps, the two known pairs of places | constants and tests | `museum.json` (`map.frame`, `map.known`) |
| The first typefaces and the order of the style files | constants in `site/lib/assets.ts` | the museum's `site/museum.ts` |

Before a choice of the engine is reversed, the document that gives its reason is read first (Morocco's lesson
`read-the-reason-before-you-reverse-a-proved-choice`). Example: file names carry no fingerprint, because a changed
name rewrites every page that names it.

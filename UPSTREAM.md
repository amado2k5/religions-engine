# Where this engine comes from

Copied once from `amado2k5/museum-engine`, tag `v0.1.3`, commit `778cf94`, on 27 December 2026 (PLAN.md, decision 26: "Use a copy").
After the copy nothing here reads or calls that repository, and we change nothing in it.

**What the copying commit holds:** every file of the tag, byte for byte, in its own place, except these:

| What | Where it went | Why |
|---|---|---|
| `docs/`, `README.md` | `docs/upstream/` | we have documents of our own under the same names. A comment in the code that names `docs/decisions.md, E…` means `docs/upstream/decisions.md` |
| `.github/workflows/` | `docs/upstream/workflows/`, where GitHub does not run them | they deploy the countries' museums |
| one line each of `docs/upstream/decisions.md` and `docs/upstream/engineering/08-editorial-method.md` | reworded | they name a banned group, or words like one |

**Names of banned groups.** The founder decided on 27 December 2026: "Allow in filter only". They stand in `tools/safety/blocked.ts` and `tests/safety.test.ts`
and nowhere else. `tests/flags.test.ts` holds an Egyptian goddess, a false alarm. `tests/religions/names-in-filter.test.ts` holds this rule.

## What we changed after the copy

| Part | Change |
|---|---|
| `registry/countries.json`, `tools/lib/config.mjs` | our four museums and our own two buckets; no country code; the ten countries' folders closed; a museum is open to search engines only when the founder says so |
| `workers/site/` | `common.js`, `common-index.js` and `wrangler.common.template.toml` are ours: one Worker for four hosts. `handler.js` keeps what it remembers for each museum apart |
| `tools/deploy/wrangler-config.mjs` | `--worker common`; the site Worker of one museum alone is refused |
| `tools/lib/paths.ts`, `tools/lib/museum.py`, `tools/roll/roll.mjs` | work files and clones on our own drive image, never on a country's |
| `tools/safety/private/lists.ts` | our own hold list is read beside the three shared private lists; without it nothing is imported |
| `registry/subjects.json` | empty, with the reason in the file; the countries' list is in `docs/upstream/registry/` |
| `tools/check/fingerprint.ts`, `registry/designs/` | the ten country designs stay, so that ours are compared with them too; a design of ours that is not there yet is named in the note |
| `tools/check/own-voice.ts` | the two sentences decided for Turkey and Syria are out |
| `schema/`, `tools/ingest/lib/{types,pictures}.ts`, `tools/check/records.ts` | classes from the schema; four classes, six relations, `calendars.json`, `dated` and `basis` are new |
| `workers/graph/`, `tools/graph/project.ts`, `tests/graph/` | the relations of ours, and `basis` on a relation |
| `site/kit/views.ts`, `site/reference/` | dates in the source's calendar, the basis of a connection, no Hijri year unless a museum asks |
| `site/faith/museum.ts`, `site/reference/shell.ts` | the plain page structure in the look of each of our museums, for the first pieces; own scripts folder by `sharedScripts` |
| `site/lib/scripts.ts`, `tools/check/fonts.ts`, `tools/lib/config.mjs` | 17 more scripts; `"device": true` leaves a script to the reader's own typefaces |
| `tools/ingest/lib/chronology.ts`, `site/reference/{pages,axes,lists}.ts` | a museum without chapters or areas; no link to an empty list |
| `tools/fonts/licence.ts` | a reserved name between angle brackets (a repair that upstream could use too) |
| `tools/ingest/base.ts` | `inside` of a source in `schema/sources.json` reaches the record |
| `tools/ingest/lib/{names-guard,gaps,gate}.ts`, `tools/check/gaps.ts`, `site/scripts/search-keys.js` | names that opponents gave to a community (`hostile`), a name approved for one record, the must-have list (`wanted`) with a launch check, Coptic strokes in the search |
| `tools/ingest/{selected,passages,run}.ts`, `tools/ingest/lib/{harvest,licence-class,gate}.ts`, `tools/lib/paths.ts` | `file` on a record and on a passage, a licence for one part of a file, the shared folder of the harvest (`raw_shared`) |
| `tools/check/browser.ts` | pages that ask search engines to wait are looked at too: the list came from the sitemap, which leaves them out (a repair that upstream could use too) |
| `site/design/`, `site/reference/{shell,lists,pages}.ts`, `site/kit/views.ts` | the layouts of our museums: a record in parts, the pages, the map; `theLook().frame` lets a museum's own shell take the place of the plain one |
| `tools/check/contrast.ts` | `decor`: colours of lines without a meaning |
| `tools/fonts/{ranges,subset}.ts`, `tools/check/fonts.ts` | a sign that is drawn on both sides of its letter brings its parts into the cut font (a repair that upstream could use too: it breaks Bengali, Malayalam and Tamil names) |
| `.github/workflows/museum-validate.yml` | their `validate.yml` for one museum, under a name of its own, because `validate.yml` here checks the engine itself. `museum-template/` calls it |
| `docs/upstream/workflows/workflows.test.js.txt` | the test of the parked deploy workflows is parked with them. It comes back, adapted, with the workflows that publish to the buckets |
| `tools/ingest/lib/{compact,names-in,wd}.ts`, `tools/ingest/wikidata-compact.ts`, `tests/wikidata-compact.test.ts` | carried over from `665d1b6` with their tests, order R-08. Ours: folders `entities-low`, `entities-low2`; the properties of saints, feasts, orders and dioceses, the qualifiers that name a church, and a mark for a statement with a source; `name_languages` also in `ingest/wikidata.json` |
| `tools/ingest/{wikidata,wikidata-choose}.ts`, `tools/ingest/lib/wikidata-{build,pick}.ts`, `tests/wikidata.test.ts` | ours: the importer of chosen items (`contracts/wikidata.md`, section 0) |
| `tools/ingest/lib/fixes.ts` | a name that is left out goes from every language of an item |
| `tools/ingest/lib/gate.ts` | no search in the files for a number that leads to the record itself (a repair that upstream could use too: it made an import of 800 records from 111 files endless) |

A repair that we carry over goes into the same file there and here, by hand.

## Later changes there, and what we did

Looked at before each release of ours, and at least once a month (`framework.md`, section 5). An open change to the hard block, the picture rules, the licences, the
deploy guard or the Worker stops our next deploy. If we find a fault that the countries have too, we tell `ground-work` by mail.

| Version there | Looked at | Change | Answer |
|---|---|---|---|
| v0.1.3 | 27 Dec 2026 | the copy itself | taken |

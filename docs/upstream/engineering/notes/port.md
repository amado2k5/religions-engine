# The port of the engine

Sets 2 and 3, 26 December 2026. The source is `morocco-museum` at `f00275f`, whose engine came from the museum of Egypt.
Two helpers ported it in two branches: the core (`set-02-engine-core`: schema, ingest library, site kit, checks, test
museum) and the deploy side (`set-03-engine-deploy`: publisher, Workers, workflows, smoke test, runbook). The branch
`set-02-03-engine` joins them. This note replaces the two notes of the branches. "Morocco D21" and "Egypt D358" name
decisions of those museums.

## 1. How to run it

| Command | What it does |
|---|---|
| `npm run typecheck` | TypeScript, no output files |
| `npm test` | every test, against `fixture/` (a few against `tests/fixtures/many/`) |
| `npm run fixture:build` | builds the test museum into `fixture/dist/` |
| `npm run fixture:check` | the 35 checks of records and sources |
| `MUSEUM_ROOT=<museum> node bin/museum.ts build` | `--out --only --limit --sample --with --assets` |
| `… museum.ts check [name …]` | all checks of records and sources, or the named ones |
| `… museum.ts check:built` | 11 checks of `dist/` |
| `… museum.ts check:browser` | the pages of `site/check-pages.json` in Chromium. Install it with `PLAYWRIGHT_SKIP_BROWSER_GC=1 npx playwright install chromium` |
| `… museum.ts check:launch` | the 7 checks before a public opening; writes `derived/coverage.json` |
| `… museum.ts serve` | shows `dist/` on 127.0.0.1 through the code of the site Worker (`--port --media --tiles`) |
| `npm run ci` | typecheck, tests, `fixture:check`, `fixture:build`, `check:built`: what Engine CI runs |
| `MUSEUM_ROOT=fixture node tools/ingest/base.ts && MUSEUM_ROOT=fixture node tests/lib/fixture.ts` | writes the records of Testland again |

`MUSEUM_ROOT` may be left out inside a museum. A build needs a git commit or `MUSEUM_EDITION_DAY` for its edition day.

## 2. Results

Read from the runs of 26 December 2026 on the joined branch, on the Mac, Node 25.4.0.

| Run | Result |
|---|---|
| typecheck | passes |
| `npm test` | 1,292 tests: 1,289 pass, 0 fail, 3 skipped |
| `fixture:check` | 31 of 31 pass |
| `fixture:build` | 118 pages, 260 files; two builds are the same byte for byte (`diff -r`) |
| `check:built` | 11 of 11 pass |
| `check:launch` | 4 of 4 pass; the graph is not counted, because `tools/graph/` is not here yet |
| `check:browser` | no problem: Chromium 161, 20 pages × 14 sizes, 2 scripted pages × 3 states |
| `actionlint` 1.7.12 | nothing, in 15 workflow files (the engine's and the callers of `museum-template/`) |
| both Workers in the local Workers runtime | `tests/workers/workerd.test.js` starts all four generated configurations; `wrangler dev --local` answered with the pages of Testland |

The 3 skipped tests need material that is not in the repository: a clone of islam.museum, the harvested labels of
Wikidata, and the list of honorific names (`derived/names/honorifics.json`).

## 3. What a museum exports

`site/museum.ts` has one default export of the type `Museum` (`site/kit/museum.ts`).

| Field | Needed | Meaning |
|---|---|---|
| `styles` | yes | `sheet`: files joined into `/assets/site.css`; `own`: files served alone for one page family |
| `firstFonts` | yes | families that every page preloads; empty for system typefaces |
| `engineScripts` | yes | client scripts of the engine to serve |
| `themeColour` | yes | the browser frame in the dark and the light theme |
| `pages(ctx)` | yes | writes every page. `/` and `404.html` must exist |
| `vendor`, `site`, `classIndex`, `sharedNames`, `longView`, `llms`, `derive` | no | see the comments in the file |

`Ctx` has `store, museum, config, out, page(), notFound(), count(), records(), partial`.

Files a museum must have, with no fallback: `museum.json`, and in `schema/`: `sources`, `periods`, `areas`, `names-guard`,
`gaps`, `caution`, `closed-sites`, `living`, `contrast`; for an import from Commons also `belong`, `commons-places`,
`commons-us-grounds`. `site/check-pages.json` names one page of each family and the pages that a script fills.

Floors that `museum.json` states. A tool that needs a missing one stops and names it, and `tools/lib/config.mjs` refuses a name that no tool reads (`FLOORS`): `connections, same_point,
chapter_words, chapter_citations, chapter_pages, cornerstone_accounts, major_accounts, stories, guides, start_people,
typed_queries, min_nodes, min_pages, max_writes`.

## 4. The kit

`site/kit/views.ts` returns plain data and no HTML:

- `recordView`: everything that the page of one record has to say.
- `listView`: a list of records cut into pages. `azView`: the A–Z index of a list.
- `chapterView`, `areaView`, `crossingView`: a chapter, an area, one area in one chapter.
- `timelineView`: records under their chapters in the order of time.
- `rowOf`: one record as a row. `connections`: its related records in groups. `sourceRows`: its numbered sources.
- `chapterYears`, `hijriOf`: years in words. `distance`, `nearOf`: kilometres, and the nearest places and monuments.
- `homeOf`: the museum that owns a record. `letterOf`: the letter of a record. `repositoryUrl`: the link to the source code.
- `GROUP_CAP` 12, `GALLERY_CAP` 11, `PER_PAGE` 100: sizes of a page, which a caller can override.

`site/kit/parts.ts` returns HTML with classes that begin with `m-`:

- `figure`: a picture with alt text, caption, credit and licence. Holds the rules of section 6.
- `thumb`: the small picture of a list. `withheld`: the notice in the place of a picture.
- `credit`, `captionLicence`, `originalFile`: maker, exact licence, address of the original.
- `name`: a string of another script, marked and isolated. `honorific`, `hijri`: honorifics and Hijri years.
- `cites`: the note numbers. `sourceLine`: one row of the list of sources.

`site/kit/head.ts`, `head`: the whole head in a fixed order (`tests/head.test.ts` holds it).

## 5. Inputs and secrets of the reusable workflows

All take `country`, `repository` and `ref`, empty by default. Every secret is declared with `required: false`; the second
step stops the run and names what is missing.

| Workflow | Inputs | Secrets |
|---|---|---|
| `validate.yml` | — | none |
| `deploy.yml` | `plan_only`, `max_writes`, `allow_deletes`, `announce_all` | the four shared, `INDEXNOW_KEY` or `<COUNTRY>_INDEXNOW_KEY`, the four `NEO4J_*` (not in a run of the engine) |
| `deploy-uat.yml` | `plan_only`, `max_writes`, `allow_deletes` | the four shared, the four `NEO4J_*` (the same) |
| `media.yml` | `environment`, `plan_only`, `max_writes` | `CLOUDFLARE_ACCOUNT_ID`, the two `R2_*` |
| `neo4j-sync.yml` | `dry_run`, `allow_large_delete`, `min_nodes` | the four `NEO4J_*` |

The four shared ones: `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`.

## 6. The two picture rules

- A picture flagged `prophet-depiction`, or a record flagged `no-depiction`, never shows an image. No review mark opens it.
- `human-remains` and `image-withheld` wait. No file is made, packed or shown until the list `seen` of
  `schema/media-review/*.json` says who looked and when. Then human remains stand behind `<details>` with a blurred preview,
  and the sharp picture is a link, so it works without JavaScript.
- No record with one of these flags gets a preview card.

Tests from both sides: `figure`, `no-depiction`, `media-review`, `check-media-review`, `check-media`, `pack-plan`, `checks`.

## 7. File maps

### 7a. The core

249 files have the same path as in Morocco. These moved:

| Morocco | Engine |
|---|---|
| `tools/ingest/lib/paths.ts` | `tools/lib/paths.ts` (`ENGINE`, `ROOT`, `DATA`, `RAW`, `WORK`); Python: `tools/lib/museum.py` |
| `tools/ingest/lib/country.ts`, `site/config/site.json` | `config()`, `country()`, `hosting()`, `family()` of `tools/lib/config.mjs` |
| direct reads of `schema/*.json` | `tools/lib/schema.ts` (`schema`, `museumSchema`, `mergeSchema`) |
| script ranges in `html.ts` and the font tools | `site/lib/scripts.ts` |
| `/${cls}/${slug}/` in many files | `site/lib/address.ts` |
| `site/templates/record.ts, lists.ts, axes.ts, shell.ts` | data: `site/kit/views.ts`; head: `site/kit/head.ts`; plain pages: `site/reference/` |
| `site/templates/parts.ts` | `site/kit/parts.ts`, `site/lib/labels.ts` |
| rulers of `site/templates/calendar.ts` | `site/lib/rulers.ts` |
| cards by picture, `tools/media/share.ts` | cards by record, `site/lib/cards.ts`: `/media/cards/<class>/<slug>.jpg` |
| `site/config/openings.json`, halls, doors, lands | `store.chapters`, `store.areas`, `inChapter`, `inArea`, `inCrossing` |
| `unflaggedProphet` in `tools/check/records.ts` | `tools/ingest/lib/no-depiction.ts` |

New: `bin/museum.ts`, `site/lib/{floor,search-rules}.ts`, `site/reference/`, `tools/lib/floors.ts`, `tools/fonts/ranges.ts`,
`tests/serve.test.js`, the checks `claims, scripts, positions, floor, ledes, engine-pin, own-design, registry, depiction, coverage,
places-complete, focus-ring`, `fixture/`, `tests/fixtures/many/`.

### 7b. The deploy side

| Source | Here |
|---|---|
| `tools/deploy/{publish,publish-media,publish-tiles,manifest,smoke,smoke-parts,indexnow}.mjs`, `lib/*` | the same paths |
| `workers/site/wrangler.{production,uat}.toml` | `workers/site/wrangler.template.toml` + `tools/deploy/wrangler-config.mjs` |
| `workers/graph/wrangler.{production,uat}.toml` | `workers/graph/wrangler.template.toml` + the same tool |
| `workers/{site,graph}/src/*` | the same paths |
| `.github/workflows/{validate,deploy,deploy-uat,media,neo4j-sync}.yml` | the same names, now `workflow_call`; callers in `museum-template/` |
| `.github/workflows/{neo4j-awake,neo4j-check,cloudflare-check}.yml` | not in this set: the lead wrote them (`neo4j-check`, `keep-awake`, `cloudflare-check`, `tools/workflows/callers.mjs`) |
| `tests/deploy/serve-smoke.test.js` | `tests/deploy/smoke.test.js` |
| `tests/workers/site-workerd.test.js` | `tests/workers/workerd.test.js` |
| `tests/graph-worker.test.js`, `tests/graph-fake.ts`, `tests/graph-fixture.ts` | `tests/workers/graph-worker.test.js`, `graph-fake.js`, `graph-fixture.js` |
| `docs/engineering/06-hosting-and-deploy.md` | `docs/engineering/04-hosting-and-deploy.md`, `docs/runbook.md` |
| — | new: `tools/deploy/{facts,countries,hidden-media,wrangler-config}.mjs`, `tools/roll/roll.mjs`, `museum-template/`, `deploy-countries.yml`, `engine-ci.yml` |
| — | new tests: `wrangler-config`, `run-tools`, `roll`; `local-host.js` (a stand-in for the local server) |

## 8. What did not come over

| Removed | Why |
|---|---|
| `tools/ingest/lib/tifinagh.ts` and its test | a transcription for one country |
| `tools/check/territory.ts`, `site/templates/territory.ts`, the Western Sahara points of the launch check | one country's question |
| `tools/check/residue.ts` | looked for words of the museum before Morocco |
| `site/lib/turns.ts`, `site/lib/openings.ts`; templates `doors, halls, home` | Morocco's own design ideas |
| templates and scripts `connections, model, room, show, surprise, today, av, calendar, exhibit, library, about, arabic, story`; all styles | page modules and look. The libraries below them stayed (`calendar.ts`, `succession.ts`, `story.ts`) |
| `tools/library/` (`ocr-queue.py, ocr-vision.py, two_readings.py, modern-documents.json`), `tools/cite/fetch-cited.py` | the engine downloads no source and runs no OCR (founder, 26 December 2026; decision E12) |
| `tools/dev/share-card.ts`, `tools/making-of/board.mjs` | drew Morocco's card; made Morocco's journal page |
| `tools/fonts/fetch-text.py`, `tools/media/transcribe.py` | ported at first and then removed: one downloaded typefaces, the other two speech models. The engine downloads nothing at build time |
| tests `arabic, check-residue, check-territory, connections, faces, model-viewer, name-plate, ocr-queue, openings, room, states-page, tifinagh`, `tests/library/` | their subject is not here |
| browser check: Room mode, story shows, remote control, the line "where and when" | the same |
| base schema: classes `hall, door, land`; licence `morocco-pd`; 13 Wikidata types; kinds such as `taifa, caidat, douar, ksar, medina, mellah, zawiya, riad, dahir` | words of one country. A museum adds its own |

From the tests of the deploy side:

- `tests/graph-instance.test.js`, and the parts of the graph tests that compare the Worker with `tools/graph/` (the stamp
  of the sync, `NOT_THIS_MUSEUM`, `namesInstance`): they need `tools/graph/`. **They must come back with that set**: the
  Worker and the tools must read the instance of an address in the same way.
- "The list names exactly the archives that the pages ask for", and the tile archives in the Workers runtime: they need a
  museum's atlas.
- The test over a real `derived/media/`.

## 9. Every place where one country was a constant

### 9a. The core: the founder's rules, and where they are

**A copied engine carries what no search for the old country's name finds.** The instances, with the old value:

| Morocco, file and line | Old value | Now |
|---|---|---|
| `tools/check/launch.ts:22` | stories 20, guides 50, people 40, typed queries 12 | `floors.stories, guides, start_people, typed_queries` |
| `tools/ingest/lib/chronology.ts:23` | first sure year 40 | `first_sure_year` in `schema/periods.json` |
| `tools/ingest/lib/chronology.ts:32` | first dated year −264 | `first_dated_year`, the same file |
| `tools/ingest/lib/chronology.ts:59` | first days of chapters | `first_days`, the same file |
| `tools/ingest/lib/odd-facts.ts:20–21` | Arabic not before 600 | `later_languages`, the same file |
| `tools/ingest/lib/odd-facts.ts:31–34` | politicians only after the chapter of the conquest | `public_life_from`, the same file |
| `site/scripts/search-keys.js:101–111` | `skeleton()`: one fixed rule for Arabic names in French spelling | the groups of spellings in the museum's `schema/search.json` |
| `site/scripts/search-keys.js:272` | titles such as "moulay", "lalla" | `own.titles`, the same file |
| `site/lib/search.ts`, `provincesOf` | provinces and prefectures | `unitsOf` with the `levels` of `schema/admin.json` |
| `site/config/site.json`, `long_view` | shares of a long view | `longView` of `site/museum.ts` |
| `schema/{start-objects,first-rank,to-see,search-guides}.json` | start lists, guides, typed queries | files of the museum; the engine has none |
| `site/lib/calendar.ts:598` | "surprise" list, 8 for each chapter | a parameter, `most`, without a default |
| `site/scripts/show.js:153` | a slide every 20 seconds | not ported |
| `tools/check/browser.ts` | a list of Morocco's pages | `site/check-pages.json` of the museum |
| `tools/ingest/lib/flags.ts:71` | "Egyptian mummy" was known, "Nubian mummy" was not | any word for a people |
| `tools/ingest/lib/commons-media.ts:148` | public-domain templates of a list of countries | list with Indonesia, Pakistan and Yemen added, and always the home country |

Limits that stayed because they hold for any museum: page weight (`tools/check/built.ts:16`), search result ranks 200, 10 and
20 (`tools/check/search.ts`), 12 pictures for a record, 200 pixels as the least side, 60 names in a search file, 180 ms before
a search starts. No workflow timer was in the files of this set. Decision numbers in comments name their museum.

**Page head.** `site/kit/head.ts`, `tests/head.test.ts`. **Browser.** 14 sizes with 740 × 360 and 844 × 390, the slow network,
three states for each scripted page: `tools/check/browser.ts`, `tests/browser.test.ts`.

**Focus ring (Egypt, pull request 43).** `tools/check/focus-ring.ts` takes four pictures of a control, alone and in company,
with and without the focus, and compares the pixels of the ring. `tests/fixtures/focus/covered.html` must fail and
`clear.html` must pass. The rule itself is in `site/reference/styles/base.css`.

**A flag needs a check with other eyes.** (a) The review mark: section 6. (b) `flagBeforeRules` runs first in `recordLine`
(`tools/ingest/lib/jsonl.ts`), and `wdEntities` keeps the marks of a statement that a rule leaves out (`never`).
(c) `candidates` in `tools/check/depiction.ts` reads titles, tags, descriptions and subject terms with a word list of its own.
Each hit is flagged, or cleared by name with a reason: `clear` in `schema/media-review/`, `cleared` in `schema/no-depiction.json`.

**One importer (E12).** `tools/ingest/lib/manifest.ts` reads the manifests line by line and knows a withdrawn line (section 11).
Removed ids: `lib/formerids.ts`, `tools/ingest/former.ts`, `schema/former.json`. There is no ledger yet: the lead designs it.
The word "frozen" is gone.

**Workflow versions (E13).** `engine-pin` asks for the pinned version, and for `main` in the three callers of E13.

### 9b. The deploy side

Line numbers are those of the source.

#### Hosts, folders, names

| File and line | Old value | Now |
|---|---|---|
| `tools/deploy/lib/environments.mjs` 16 | repository `amado2k5/morocco-museum` | `hosting(slug).repository` |
| the same, 24–28, 35–39 | hosts, origins, 4 Worker names, configuration paths, buckets | `hosting(slug).environments`; paths are `--out` |
| `workers/site/src/route.js` 16 | `PREFIX = 'morocco/'` and 6 constants made from it | `env.PREFIX` through `layout(prefix)` |
| `workers/graph/src/service.js` 18 | licence address `https://morocco.islam.museum/about/licences/` | `env.HOST` |
| `workers/site/wrangler.*.toml` 7–13, 30, 41 | names, routes, service | the template |
| `workers/graph/wrangler.*.toml` 10–12, 25, 34, 29, 43 | names, `MUSEUM`, `ALLOWED_ORIGINS` | the template |
| `deploy.yml` 192, 196, 217, 247 | `MOROCCO_INDEXNOW_KEY` | `secrets[format('{0}_INDEXNOW_KEY', upper)]` or `INDEXNOW_KEY` |
| `deploy.yml` 220, 236–237; `deploy-uat.yml` 199, 215–216 | hosts and `morocco/_meta/deploys/` | `--environment`; the outputs of `facts.mjs` |
| the `concurrency` groups `deploy-production`, `deploy-uat`, `media-<env>`, `neo4j-sync` | one name for one museum | the museum is in the name |

#### Values that no search for the old name finds

| Kind | File and line | Old value | Now |
|---|---|---|---|
| Timer | `workers/graph/wrangler.production.toml` 28, `.uat.toml` 22 | `23 4 * * *`, `53 4 * * *` | `heartbeatCron` |
| Rate-limit counter | the same, 54 and 35 | `7321`, `7322` | `rateLimitNamespace` |
| Database id | the same, 40 and 28 | a part of the address of a database | in no file (E14): the stamp in the database |
| Budget of writes | `publish.mjs` 56, 200, 282 (and the media tool) | `20_000` | `floors.max_writes` or `--max-writes`; none: the tool stops |
| the same | `deploy.yml` 22, `deploy-uat.yml` 21, `media.yml` 30 | `"20000"` | empty |
| Least pages | `publish.mjs` 200, 282, 427 | `1` | `floors.min_pages`; none: the tool stops |
| Least nodes | `neo4j-sync.yml` 93 | `'15000'` | `floors.min_nodes` or `min_nodes`; none: the run stops |
| Example queries | `workers/graph/src/handlers.js` 53, 65, 83, 126, 153 | sijilmasa, fez, almohad-caliphate, almoravid-dinar | URI templates, no record |
| the same | `params.js` 26 | `place/sijilmasa` in an error | a neutral form |
| Fixed question | `smoke-parts.mjs` 35 | `period/almoravids` | `graph.record` of `site/promises.json` |
| Search word | `smoke-parts.mjs` 28 | `Atlas` | `texts.word` |
| Page of the atlas | `smoke-parts.mjs` 20 | `/land/atlas/` | `atlas.page` |
| Kinds of media | `smoke-parts.mjs` `MEDIA_KINDS` | all four asked of everybody | `media` of the promises |
| Predicate | `statements.js` `IN_LAND` | `in_land` | `in_area` |
| Decision numbers | `route.js`, `handler.js`, `smoke.mjs` | D14 | Egypt D358 |

Kept, because they are no museum's number: 20 pages in a sample, 300 seconds for an edge copy, 48 hours before an old
heartbeat is a warning, 600 seconds of waiting, 2% deletes, the compatibility date.

No call that purges a cache, writes a DNS record, creates or lists a bucket, or sets a rule of one was in the source, and
none is here. Nothing here downloads a source or runs text recognition.

## 10. Faults that were found, and repaired

In the port of the core, by its tests:

- The lines "written by an AI model", "changed by an AI model" and "built by AI agents", and the note in the open data, had lost those words.
- "Old Arabic" counted as the Arabic of today.
- A museum without rulers, first ranks, English titles or `content/` stopped the build.

At the joint of the two sets:

- The local server gave the Worker no `HOST`. `tools/dev/serve.mjs` now takes `PREFIX` and `HOST` from `hosting(slug)`, for
  production or, with `--robots noindex`, for UAT.
- `museum serve` started the server as a second process, which went on running when the command was stopped. It now runs in
  the process of the command.
- The tests of the deploy tools used a copy of the local server (`tests/deploy/local-host.js`). They now use the server itself.
- Tests in four files were skipped when a file of the other set was missing, and the build went on without a manifest. Both sets are
  here, so a missing file is a fault.
- Four tests over a museum's records were skipped on a museum without records, and a fifth passed on nothing. They run on
  Testland (`tests/museum-records.test.ts`), which got a person who may be living, an early event from Wikidata, a list
  of states and the word lists of Commons places.
- `tests/testland-host.test.js` is new: the generator builds Testland, the local server answers, and the smoke test of a
  deploy asks for everything in `fixture/site/promises.json`.
- `museum.json` could hold a wrong `map.outside`, `letters` or name of a floor and nothing said so. `tools/lib/config.mjs`
  checks them. The list `FLOORS` is compared with what the tools ask for.
- `cloudflare-check.yml` had the API token on curl's command line. The header now comes on standard input, and
  `tests/deploy/workflows.test.js` holds this for every workflow.
- `validate.yml` and `deploy-uat.yml` called `tools/check/launch.ts --list`, which is no command in the port: it printed
  nothing and ended green, so the list of open points in the summary was always empty. The command is now
  `museum check:launch --list`. A test asks for every tool that a workflow calls.
- Engine CI did not fetch the published version, which the check `addresses` compares with. GitHub's first run found it.
- The 8 tests of the browser check were skipped in Engine CI, whose test job has no browser. The browser job runs them now.
- `tools/dev/graph-local.mjs` named the old place of the stand-in database.
- A museum could rename the class word of an address, and links from other museums would break. The check `class-paths`
  fails on it. A class that a museum adds keeps its own word.

`tools/maps/tile-list.mjs` was in neither set. It writes `derived/tiles/tiles.json`: the name, the size and the SHA-256 of
every PMTiles archive in a folder, after it looked at the first bytes of each. It names no country, so it is ported, with
`tests/tile-list.test.js`.

## 11. How the harvest marks a withdrawn line

Read on 26 December 2026 in `harvest_manifest*.jsonl` of Turkey (6,644 withdrawn lines) and Iraq (1,736). The manifests
of Syria and Indonesia had none. There is no key `_withdrawn`. An example, from Turkey:

```json
{"source": "mia", "source_id": "23496", "local_path": "museums/mia/metadata/23496.json", "source_url": "", "license": "", "license_class": "withdrawn", "sha256": null, "file_size_bytes": 0, "withdrawn": true, "reason": "failed the Morocco or content screen on re-check; file deleted", "timestamp_utc": "2026-12-26T02:35:08Z"}
```

- `license_class` is `"withdrawn"` on every withdrawn line. The key `withdrawn` is on all but four: `true` with the reason
  in `reason`, or the reason itself as a sentence. The four (vHMML, Iraq) give the reason in `license`.
- `local_path` stays. Where the file was moved and not deleted, `local_path_withdrawn` says where it lies. The pictures of the
  Smithsonian are such lines; the reason says that the record itself stays.
- A withdrawal is written over the old line, with its old `timestamp_utc`, or added as a new line with a new time.
- **`harvest_manifest.classified.jsonl` joins the other manifests and can be older than they are**: it still held lines
  without the mark for files that their own manifest withdraws. 2,943 withdrawn paths of Turkey and 859 of Iraq had a line without the mark somewhere.
- Two files of the Rijksmuseum (Iraq) were withdrawn and taken again eight minutes later.

So `manifestFor` leaves a path out when any line withdraws it, unless another line of the path is **later** than the
withdrawal. The branches `withdraw-ans-smithsonian` (Turkey) and `withdraw-ans` (Iraq) are merged into `main` there.

## 12. Settled readings

- A date with the precision `ka` holds the year itself (`-300000`).
- `registry/subjects.json` is `{ "subjects": [{ "id", "home" }] }` for now. It gets more fields later, and the check
  `registry` ignores what it does not know. The file is not in the repository yet.
- The review mark lives in `schema/media-review/`, list `seen`.

## 13. Open points

1. Settled by E16: the class word of an address is the same in every museum.
2. Settled by E16 and `standsFor` (section 15b): the areas of Indonesia can stand at `/island/<island>/`.
3. Settled: `docs/engineering/06-registry.md`, section 3, gives the form that the check reads.
4. Settled by set 4: `tools/graph/` is here (the last section of this file).
5. GitHub's own behaviour could not be tried: `secrets: inherit` between repositories of a personal account, the dynamic
   `secrets[format(…)]`, the matrix of called workflows, the skipped `media` job, the names in the queue. If `inherit`
   does not pass, a run stops in its second step with the name of the missing secret, and the callers then name each one.
6. The first deploy of a museum cannot start in the engine: the site Worker binds the graph Worker by name, and a run of the
   engine leaves the graph Worker alone.
7. Two repositories have two queues (04, section 7), and nothing on GitHub stops a run in both at once. A queue holds one
   waiting run; a third replaces the second.
8. `hidden-media.mjs` keeps a file off its list when its path appears anywhere in the build. A script that builds an
   address of a picture from parts would get that picture listed: write whole paths in the data. It also lists sizes that no page uses.
9. The media manifest keeps the entry of a file that was deleted by hand, so the same name is not uploaded again.
10. The `uses:` lines of `museum-template/` name `v0.1.0`, a tag that must exist before a museum calls them.
11. A museum repository whose `.gitignore` begins with `/*` ignores `museum.json` until it is listed. The same holds for the
    typefaces in `site/fonts/src/`: they must be in git, with their licences.
12. `neo4j-check.yml` does not print the id of the database. The founder reads it in the Aura console and it is written in
    `museum.json` by hand.
13. There is no ledger of imported lines yet (E12). The lead designs it.
14. A record below the floor has no page; its address leads to its row in the A–Z list.
15. `ledes` finds raw descriptions by their form only. `depiction` sees a Wikidata statement only when it is a fact on the record.
16. `flagsFor`, `flagsOf` and `imFlags` are library functions. No entry point in the engine calls them: the importer must.
17. `tools/ingest/quran-*` and `honorifics.ts` read a local clone of islam.museum (`IM_REPO`).
18. `LONG_AGO` in `living.ts` and `properNames` in `house-style.ts` hold historical words of the wider region.
19. Films, sounds and models are shown with the browser's own player or a link; there is no 3D viewer. The engine has no
    tool that drafts captions.
20. In CI, `actionlint` reads the engine's own workflows only. The callers in `museum-template/` are read on a machine that
    has `actionlint` (`tests/deploy/workflows.test.js`).

## 14. Repairs after the review (checks)

This section is newer than the ones above. Where they differ, this one is right. `check:built` now has 16 checks: `head`,
`fills`, `method`, `addresses` and `class-paths` are new.

**What a museum must now have**, besides its records:

| File | What |
|---|---|
| `site/design.json` | the surfaces of the design, each with its ground and the colours of its text in both themes. It takes the place of `schema/contrast.json`, which nothing reads any more. A decorative colour is a ground with an empty `text` list |
| `site/check-pages.json` | `families.method`, the page that says how the museum was made; `scripted[].fills`, the name of the part that an entry tests |
| `site/addresses.lock` | written by `museum addresses:lock` from a whole build |
| `museum.json` | `budgets.scripts`: the bytes of all scripts that one page may load, with the ones they import |
| `schema/licences.json` | only when it copies official texts: `classes.official.law` and `classes.official.law_source` |

**Records.** A name, a fact, an edge, a stop or a date may leave out its source only on a record with one source. A date names
a calendar that the engine knows (`gregorian`, `julian`), or the check `schema` stops it.

**Two licence classes.** `odbl` is the Open Database License: data such as OpenStreetMap's. It asks for credit, and a database made
from it is shared under the same licence, so those records are in data files of their own. `open-attribution` is an open licence that a
provider wrote itself and that allows reuse with credit, such as the one of the Copernicus data. It is a class and no single
licence, so the source names the real one.

**Shared subjects.** `registry/subjects.json` has the form of `06-registry.md`, section 3. The second reading of section 12 and
open point 3 of section 13 are settled. The rules of home and of `also` ask nothing of a museum that has no record of the class
yet; the note of the check names what waits.

**The method page.** One sentence of its `<main>` must say that AI agents, or AI models, built or wrote the museum. The check reads
words and cannot judge the rest of the page.

**Addresses.** The lock holds every page that does not stand at the address of a class: the museum's own structures (with the records
that `standsFor` places), landing pages, the first page of every list, the pages about the museum. `museum check` runs before a build
exists, so it reads the form of the file only; `museum check:built` compares the file with the build. The later pages of a list
(`/all/place/t/2/`) are not locked, because they come and go with the number of records. They are known by three signs: a number of 2 or
more, a page before them, and a link with `rel="prev"`. A structure of a museum that has all three would be left out too.

"Published" still means `origin/main`, for the records and for the lock: a pull request shows an address that is taken out of the lock, and
no check stops a reviewer who accepts that. A comparison with what visitors can really open needs the manifest of the release that is
live. For that the deploy would have to keep the manifest and the redirect table of the live release at a fixed address, the
check would need the network and the right to read them, and a rule for the first deploy and for a rollback. Then every file `…/index.html` of the live
manifest must be in the new build or in its redirect table.

**Class addresses (E16).** Every record answers at `/<class>/<slug>/`, with a page or with a row of `_meta/redirects.json` that leads
to a built page. The format of the table did not change.

**Claims.** The words that make a number a figure of the museum come from its classes, its kinds of pictures and sources, and its strings
with `count` or `pages` in the key. On pages outside `/about/`, a figure that the records or the accounts state themselves ("300
objects") is no finding. So a typed figure that equals such a phrase by chance is not found there. A list marks its number
as `records:<class>:kind:<kind>`, `:letter:<letter>`, `:chapter:<slug>` or `:area:<slug>`; the lists of Testland that have no such name show no number.

**The head.** The kit itself is asked for the order of the elements, so a change of `site/kit/head.ts` needs no change of the check.
The preview cards of records are in the bucket and not in the build. The check asks that the media index names each one, and reads its
size only where the file is on the machine; the note counts the ones that it did not read.

**The browser.** axe measures the contrast of rendered text in both themes (`look` in `tools/check/browser.ts`). It does not measure the
3 : 1 of controls and marks; `site/design.json` is the only place where that is checked.

## 15. Repairs after the review (kit, search and ingest)

### 15a. Words

Every word that the kit prints is a string of `site/strings/en.json`, and the museum's own `site/strings/en.json` can replace each:
eras, month names, "c.", centuries, bounds (`date.*`), chapters without a first or a last year (`chapter.*`), positions (`geo.*`),
notes (`src.*`), offices, holdings, the terms of the data, the formula after a Companion (`hon.companion.*`), and the signs in numbers
(`number.group`, `number.decimal`). Four families of keys are optional and have no row in the engine's file:

| Key | Says | Without it |
|---|---|---|
| `kind.<class>.<kind>`, `kind.<class>.<kind>.plural` | the name of a kind | `schema/kinds.json` |
| `relation.<predicate>`, `relation.<predicate>.in` | the name of a connection, from both ends | `schema/predicates.json` |
| `licence.<class>` | the name of a licence | `schema/licences.json` |
| `rec.fact.<key>`, `family.<slug>` | the name of a fact; of a sister museum | the word of the record; the registry |

The names of the classes come from the museum's `schema/classes.json`. `tests/own-words.test.ts` proves it: a museum with a mark for every
string, whose pages hold no Latin word. What stays English: `llms.txt`, `robots.txt` and `data/index.json`, which programs read; the error
messages of the build; the reference theme's own page texts, which no museum may use. The joining signs (", ", ": ", " · ") are the kit's.

### 15b. Order, figures, own addresses

- `connections(store, r, { cap, order })`, and `groupOrder` for `recordView`, `chapterView`, `areaView` and `crossingView`. An entry is the key of
  a group (`o-born_in`), `units`, or the id of a class. Without an order: the units of government, the places in them, then the classes as the
  museum's `schema/classes.json` names them, then the others as the engine names them.
- `figureParts()` gives a figure as parts in one of three states. `withheld` holds the notice alone. `veiled` holds the notice, the preview and
  the way to the picture as one piece, and no address of the file beside it. `figure()` is made of these parts, with the markup that it had.
- `standsFor` in `site/museum.ts` (decision E16) gives a class addresses of the museum's own. The museum writes the page at `r.url`; links, the search, the sitemap
  and `llms.txt` use that address, and `/<class>/<slug>/` gets a row in `_meta/redirects.json`. Where the function gives `null` or nothing, the record keeps its page under the class and gets no row.
  Testland shows all its areas at `/shire/<slug>/`, and of its topics only the kind `script` at `/script/<slug>/`. This answers open point 2.
  `loadMuseum()` puts the rule in force, so a tool that calls `load()` without it sees the addresses of the classes.
- A record that is never shown can stand at an own address like any other: the check `images` takes the address that the kit gives (section "Final integration").
- An own address must come from what does not change. When a slug changes, `/<class>/<old>/` leads on by itself; the old own address does not.

### 15c. Search

`schema/search.json` takes the place of `schema/search-folds.json` (the build stops at the old name). The engine folds only case, the accents of Latin, Greek and Cyrillic letters,
the vowel marks of Arabic and the tatweel, and the forms of alef, yeh and teh marbuta. Every other fold is a pair or a group of the museum:

- a group of plain Latin letters (`["ş","sh"]`, `["oe","u"]`) joins similar spellings, which are asked when few names answer the query as typed;
- a group with a letter of another kind (`["ک","ك"]`) makes the letters one in every name;
- `""` in a group says that its letters can be left out; `^` and `$` hold a spelling to the start or the end of a word; a group of one (`["gh"]`) keeps letters together;
- `article` is the article that is joined to a word (`{"word": "ال", "after": "وبك"}`).

Groups that share a spelling are one group. The earlier Arabic, French, Hebrew, Syriac and Egyptological folds stand in `fixture/schema/search.json`; a museum copies the rows that its names need.
A mark after a letter of Javanese, Balinese, Devanagari or another such script stays.

### 15d. What became data of the museum

| File of the museum | Holds | Without it |
|---|---|---|
| `schema/values.json` | occupations, offices and titles of its own harvest | the engine's list alone; an unread value stops the ingest |
| `schema/name-spellings.json` | `particles` and `same`: words of names that say nothing, and spellings that are one | only "the" and "Saint"/"St" |
| `schema/house-style.json` | `proper`: peoples and lands with a capital | Arab, Arabic, Roman, Byzantine, Islamic, Christian, Jewish |
| `schema/living.json`, `long_ago` | offices and dynasties that no living person has ("satrap", "Ptolem*") | more people count as living, which is the safe side |
| `schema/commons-grounds.json`, `local` | more names of states in "PD <country>" ("Dutch East Indies") | every country of the world, from the platform's table of regions |

The last row is no empty default: the list is a rule of care, so it grew from 30 names to every country. This answers open point 18.

Removed from the engine's `schema/values.json` (commit 7cac32a shows each value; a museum that meets one reads it and adds it to its own file):

- 16 occupations: Aliyah Bet activist, Almeh, communard, Fan-bearer on the Right Side of the King, French resistance fighter, garibaldino, hakawati, High Priest of Israel, matenagir,
  meddah, Meshulach, Officer of the French Navy, parliamentary assistant (UK), scholar of al-Azhar, seren, Zionist activist;
- 520 offices of one state, town, church, house or body, such as "Mayor of Châteauneuf-le-Rouge", the ambassadors of one country to another, the members of the numbered British parliaments,
  "Beylerbey of Damascus", "Governor of Gezira", "Minister of Culture of Syria". Offices of the United Nations and of bodies of many states stay;
- 43 titles of one place or family, such as "Earl of Cromer" and "Count of Edessa";
- the ten rows of `as` that led to one of these, or that named a mayor in France. No row of `out` was removed.

### 15e. The ingest libraries that nothing calls yet

No entry point of the engine reaches these modules on 26 December 2026. "Yes": the importer must call it, or a rule of care is lost.

| Module | What it does | Rule of care | Importer must call it |
|---|---|---|---|
| `commons-media` | record, caption and licence of a Commons picture | no copy on the law of one country alone, without a version, or made by an AI tool; flags for remains and prophets | yes |
| `commons-places` | whether a Commons picture was made in the country | a picture from abroad is not shown as one of the country | yes |
| `documents` | records for reports, laws and treaties | each document with its licence and the ground for it | yes, for documents |
| `example-of` | links an object to the page of its kind of thing | a word with a doubt makes no link. Its one subject (tiraz) is still in the code | no |
| `formerids` | turns an id that left into an alias | an address never dies | yes |
| `geo` | province and region of a point | whole degrees are no position; a moved point says so; no statement about a border | yes, for places |
| `hijri-text` | writes "AH" after a bare Hijri year | a Hijri year is not read as a common one; a doubtful one stays | yes, for texts of islam.museum |
| `holders` | kind of a collection; key of an inventory number | none | yes, for objects |
| `kinship` | adoption and doubt of a parent | "possibly the father" is not printed as the father | yes |
| `labelonly` | records known by their label alone | a listed organisation makes no record; no date is read out of a description | yes, if the museum has `schema/label-records.json` |
| `later-date` | dates of later objects, in words | a part of a century is never worked out | yes, for objects |
| `library` | titles, volumes and licence of scans | of two licence statements the stricter counts | yes, for books |
| `licence` | licence string to licence class | an unknown licence is never copied | yes |
| `manifest` | lines of the harvest | a file without a line, or withdrawn, is not taken | yes |
| `measures` | sizes with their units | an unknown unit or an impossible size gives nothing | yes |
| `notable` | what "notable work" means | an actor is not called the author | yes |
| `object-date` | dates of objects | a source's year 0 is no year; the words count before the numbers | yes, for objects |
| `object-importance` | importance given by hand | each choice has its reason | yes, for objects |
| `object-kind` | kind of an object from its words | none; what fits nothing is "artefact" | yes, for objects |
| `odd-facts` | statements that say nothing or something wrong | each office is checked against the years of the life; anachronistic occupations are dropped | yes |
| `picture-targets` | the image statements of each record | for a person who is never shown every statement is known, so that each is kept away | yes, before `pictures` |
| `placenames` | compares Arabic and Latin names of places; romaniser | a spelling is taken from a gazetteer, never made by rule. `districtType`, `tidyOad` and the words of units are Egypt's | not before those parts are data |
| `plain-caption` | caption from a file name | adds nothing that the source does not say | yes, for pictures |
| `registry` | one permanent id for each entity | an id is never given twice | yes |
| `resolve` | finds the record that a name means | a name is not a person: several answers link nothing, and only a person who ruled answers for a reign. Years and descriptions are not compared here: the importer must do that before a link | yes |
| `sentence` | first sentence of a text | none | yes |
| `states` | the list of states made by hand | a type of Wikidata alone makes no state | yes |
| `tar` | reads an archive entry by entry | none | only for a harvest in archives |
| `tellapart` | a word more for records of one label | the label of the source stays among the names | yes |
| `textids` | the records that the texts name | no rule takes such a record away | yes |
| `ties` | says why a person from elsewhere is here | each line is tied to the words of its source and to the years of an office | yes |
| `townfigures` | figures of a town and not of its district | a district's inhabitants are not printed as the town's | yes, for places |

`names-guard`, `house-style` and `living` (insults and obscenity in names; the style; people who may be living) run inside `recordLine` of `jsonl.ts`: the importer has them when it writes each line through that function.

Of the modules without a test, `geo`, `labelonly`, `object-importance` and `picture-targets` are needed and have tests in `tests/ingest-modules.test.ts`, with
`tar` and `ties`, which had none either. `rawcache` is deleted: it kept a copy of the earlier museum's catalogue files because its disk was slow, and it served a changed file from the old copy.

## Repairs after the review (safety and deploy)

26 December 2026, on pull request 7.

- **The hard block.** `tools/safety/normalise.ts` brings a text to one form (percent-encoding, accents, Turkish i, vowel marks
  and letter forms of Arabic script, separators, line breaks); `blocked.ts` matches on it. The one large pattern is now one
  numbered entry for each organisation, with its names in English, Arabic, Turkish, Indonesian, French, Urdu and Persian.
  `tools/check/hard-block.ts` reads every string of every record, all prose, page sources, Workers, `museum.json` and the
  names of the files, paragraph by paragraph. It prints the file, the line and `blocked entry N`. New entries go to the end.
- **Known catches of the block.** A history of Indonesia names a militia of 1944 to 1949 whose name is that of a listed
  organisation; it is caught. An exception is the founder's decision.
- **The depiction rule.** `tools/check/depiction-words.ts` holds words in seven languages and the names of the 25 prophets.
  It does not read `schema/no-depiction.json`, except for the persons that are cleared there with a reason. A prophet's name
  is a common given name, so for a person it counts when it is the whole name, stands alone in a text, or has a title of
  honour; in the words of a picture it always counts, only Muhammad alone is read as for a person. The review list of
  a museum is `content/reviews/media.json`; the check `reviewed` takes it too.
- **No `graph.instance`.** The variable `GRAPH_INSTANCE`, `namesInstance` and the two options of `wrangler-config.mjs` are
  gone. The Worker reads the stamp with the revision and with the health, and refuses a database with another one. When
  `tools/graph/` comes back it must not bring `NOT_THIS_MUSEUM` and `tests/graph-instance.test.js` with it (section on the
  parts left out): its sync compares the stamp only, and reads it with the same text as `STAMP`.
- **The deploy** asks for the protected folder and for the stamp, and bundles both Workers, before it publishes. The graph
  Worker gets its secrets before its deploy, as the site Worker does.
- **A changed media file** under an old name is refused; the tiles have the write budget of the media.
- **The Cloudflare check** takes only a slug of the registry with that museum's own IndexNow secret, and puts no secret on a
  command line. The Neo4j driver is pinned with hashes in `tools/deploy/neo4j-requirements.txt`.

## Final integration

26 December 2026, on pull request 7, after the three sets of repairs. Where this section differs from the ones above, it is right.

- **Preview cards.** `underCaution` in `tools/media/lib/published.ts` is the one rule: the four protective flags, the flag `contested`, and an
  editorial frame (`x.frame`, the slug of the frame). Such a record shows its pictures on its page as before; its card is `/share.jpg`, and its JSON-LD has no
  `image`. The checks `head` and `licences` ask the same function. A story has no field for a frame yet: it is no record of `data/`, and its
  front part cannot name one.
- **A record that is never shown** (`tools/check/never-shown.ts`, a part of the check `images`). The check compares addresses, at the page's
  final address. Whose a file is, it learns from `img`, the picture links, the parts of the stories and `depicts` of the media records. A file of the record itself
  is a fault anywhere in the page. A picture in `<main>` of which no record says whose it is, is a fault too; SVG files of the site and inline SVG are the
  museum's own marks. A small picture of another record may stand in a list, unless its media record says that it depicts this person. "Never
  shown" means `no-depiction`, and `image-withheld` without a review mark: a mark opens a withheld picture, as before.
- **`standsFor`** takes a record with those flags now.
- **Search.** `/search/#q=…` in the place of `/search/?q=…`, with `&in=place` in the same part. The old form is not read. `scripted` in
  `site/check-pages.json` uses the new form. The page still asks the host for its index files, and the name of such a file is the first letters of a word, or the
  last two digits of a number; the privacy page of the reference theme says so.
- **`own-voice`.** A new check of `museum check`, with `schema/own-voice.json`. Four values of the engine's `schema/kinds.json` print a word of the list, so
  every museum gives them a neutral name in its `site/strings/en.json`, singular and plural: `kind.event.conquest`, `kind.event.massacre`,
  `kind.event.occupation` and `kind.event.revolution`. The check fails until it does, also when no record has the kind. It finds the plain plural
  of a word too ("coups"). `schema/values.json` prints none of the words. The word "occupation" for the work of a person counts as well: a string says "work" or "profession".
- **Graph.** No type, tool or document asks for a part of the address of a database. `assertNoInstance` in `tools/deploy/wrangler-config.mjs` and two lines of
  `docs/runbook.md` still name the field: they refuse it. Section 9b of this file held a part of such an address, and it is taken out.
- **Comments that name a document of a sister museum** (`docs/engineering/10-library-and-citations.md`, `13-media.md`) came with the port; the engine has no such file.

## Second review: pictures

26 December 2026, on pull request 7. Where this section differs from the ones above, it is right.

- **Who is never shown.** `schema/never-shown-names.json` holds 702 persons and 2,153 names, made by `tools/safety/never-shown/build.ts` from
  commit `dd36d8908e15967c3c6641aad2968990a322bd81` of islam.museum. It is made again with a newer checkout; nobody edits it. The tool reads YAML with
  Python and PyYAML, which only the machine that makes the list needs. The check `depiction` compares the Wikidata id, the id at islam.museum and whole
  names. A birth after 800, or lives a century apart, make two persons of one name; an id is never ruled out by a year.
- **To correct in islam.museum:** `person/al-qasim-ibn-muhammad` is the eldest son of the Prophet and carries the years 1559 to 1620, which are those of
  a namesake. The tool leaves out years after which nobody of the list can have lived, because they would rule out the right person.
- **Words.** `depiction-words.ts` reads the first caliphs, the ten, the Ansar, the scribes, the apostles and the names of the household in the seven languages.
  "Ansari", "Muhajir", "apostle", "rasul" and "patriarch" count unless the years are after 800; an office of a church is free. The name of a prophet is a
  ruler's own only with years after 800 and an office. "Author of a life of the Prophet" is free; "poet of the Prophet" and "student of the
  Prophet" are Companions. In Turkish and Urdu the grammar is not read, so such an author is caught and a reader clears the record.
- **Pictures.** The names of the objects, works, events, subjects and groups that a picture illustrates count as its own words. A building or a place
  may bear a holy name; an icon, a miniature, a fresco, a wall painting, a mosaic, a devotional print or a wayang figure needs a review line always. The media
  kinds of `schema/kinds.json` have no such kind, so it is read from the words and from the kind of the object.
- **Review lines.** `tools/safety/never-shown/review-line.ts` is the one form: two readers, a day each, a reason, the hash of the file. It holds for
  `content/reviews/media.json` (`reader` in the place of `reviewer`), for `cleared`, and for `clear` and `seen` of `schema/media-review/`. A media record has no hash of its
  own: the hash is compared with the files of the picture in `derived/media/`, without the blurred preview. A check cannot know that
  a reader is real or really looked.
- **The modern dead.** `schema/modern-dead.json` belongs to the engine; a museum clears a picture, never a word. An undated picture is asked too.
- **Nothing leaves.** `tools/media/lib/withheld.ts` says which pictures are withheld. The open data has no line for them, and no other line names them; the
  check `images` reads every text file of the build, the packed data included.
- **The upload.** `media.yml` runs `museum check` first. `publish-media.mjs` asks the records again and lists each file that it leaves out; a
  file that is in the bucket already stays there until a person takes it away.

## Second review: hard block, licences, sources

26 December 2026, on pull request 7. Where this section differs from the ones above, it is right. Entries of the hard block are named by their
number in `tools/safety/blocked.ts`.

### The hard block

- **What is read.** Every file that git tracks and whose bytes are text, in the engine and in a museum, whatever its folder or extension; `derived/`,
  captions and scripts too. JSON is known by its content. Two files of the engine are left out, by name: `tools/safety/blocked.ts` and `tests/safety.test.ts`.
  A museum has no exemption.
- **Non-matches.** Each removes one exact, complete phrase. The two open ones are gone. `tests/safety.test.ts` tries each both ways and counts them.
- **How it reads.** Percent-encoding, entities and escapes are decoded and the text is normalised before any pattern sees it. Every joined Arabic particle is read,
  also lam with the article; so are endings without an apostrophe, Cyrillic and Greek letters that look like Latin ones, and names that a tag, an entity or a
  line end cuts. An acronym in small letters counts as a whole part of an id, a slug or an address, and stays free in prose. For
  entries 3, 18, 20 and 23 the bare Arabic word is free in prose; as a whole part of an address or as the whole title of a source it is caught.
- **What is printed.** `tools/safety/guard.ts` stands before stdout and stderr of every tool, check and build, `redact` before the step summaries, and
  `guarded` in `tools/lib/museum.py` before the Python tools. A name becomes `[blocked entry N]`.
- **Set free,** each with a test: the goddess in capitals in a label, in the listed phrases (1); the medieval personal name (18); the town, when the words say that it is one or name
  its neighbour (72); the mosque and the bank (66); the emperor in capitals (9).
- **Stays caught, because freeing it opens a hole:** the goddess in small letters alone as an id or a part of an address, and "head of" or "cult of" before the capitals (1);
  the town's bare name in Latin letters, which is also a Turkish calendar word and a personal name (72); the surname with a final -i in its common spelling (23);
  the legal maxim in Latin letters (3); the bare capitals outside the emperor's name (9). Write other words.
- **Free, though it could be the organisation:** two acronyms that are common words in small letters (1, 9) stand free in a slug without a second word that tells.
- **To do in the museums.** The harvest scripts of Iraq, Syria and Turkey hold lists of these names as filters, and a few research notes name them. Their `safety` check
  fails until the scripts call `findBlocked` and the notes are rewritten.

### Licences

- `normaliseLicence` reads what restricts first (non-commercial, no derivatives, reserved, in copyright, fair use, unknown, "may be", not public domain), in
  English and French, and only then what is open. What it cannot read is `unknown`. It knows the wordings of Flickr, Wikimedia Commons, Europeana and rightsstatements.org.
- "No known copyright restrictions" is a class of its own that no tool copies, also when Commons shortens it to "No restrictions". `toDecide` in
  `tools/ingest/lib/commons-media.ts` lists the files for a person.
- The check `schema` compares every statement that a record keeps (the facts on the licence, the rights and the terms; `x.licence_url`, `x.terms`, `x.basis`, `x.rights`) with its class, and the versions
  of two Creative Commons statements with each other.
- Only the engine names classes with `copy: true`. A museum's own `schema/licences.json` adds classes with `copy: false`, and `law` and `law_source` for `official`; the load stops at anything else.
- `odbl` is for data (`data: true`, `copy: false`). A media record under it fails.
- `open-attribution` covered two data files of Unicode in the earlier museum (Egypt), under the "Unicode License V3"; its note named the Copernicus data as an example.
  It is kept for the two licences that `schema/licences.json` names, the Unicode one and the legal notice on Copernicus Sentinel data: both allow any use and changes, with a
  notice or a credit. Other Copernicus licences, such as the one of the elevation model, have duties of their own and read as `unknown`.

### Sources

- A source record needs a title that is no placeholder, in any language it has, and one of: an address; a holder with a shelf mark (the facts `holder` and `shelf mark`, or the edge
  `held_by`); an author or issuing body with a year. The rules are in `tools/check/source-records.ts`. In Egypt's data 23 books have no address: each needs one of the other two.
- With two sources or more, `desc`, `geo`, `ext` and `tie` name theirs in `x.s`, for example `"s": {"desc": 0, "geo": 1, "ext": {"wikidata": 0}}`. A field may have a
  list of numbers, and `ext` and `chapter_lines` one for each part.
- `tie` is the printed line that says what ties a person or thing from elsewhere to the country. It states a fact, so the rule holds for it.
- `x` holds what tools need (keys, distances, sizes), which states nothing on a page, with two exceptions that a page prints: `summary` and `chapter_lines`. The rule holds for
  both. A summary with `{cite:…}` markers names its sources there.
- `x.ds` and `x.gs` of the older records still count for `desc` and `geo`. `x.ds` says more than a number: the description is the source's own text, and the page credits it. A
  description that the museum wrote uses `x.s.desc`.
- `tools/ingest/base.ts` writes these numbers for chapters whose years come from sources; it did not before, and the check would have failed them.

## Set 5: the importer

26 December 2026. It builds `docs/engineering/03-data-and-ingest.md`. Where this section differs from the ones above, it is right.

- **Open points 13 and 16 of section 13 are closed.** There is a ledger, and the gate calls `flagsFor`, `flagsOf` and `imFlags`.
- **Section 11 is older than the contract.** A withdrawal has three marks now: `license_class`, a key `withdrawn` or `"status": "withdrawn"`,
  and a line in `manifests/withdrawn.jsonl`, which counts from the end of its day. `manifestFor` is gone; `readManifest` is the one reader.
  A withdrawal without a time is never undone. A time without a zone is no time: it would be another one on another machine.
- **Section 15e.** The gate calls `registry`, `resolve`, `odd-facts`, `names-guard`, `living`, `no-depiction`, `media-review`, `flags` and `licence`, for every importer.
  The other modules that say "yes" there are for the importers of their families, and each contract must name them.
- **The shard writer has a key.** `writeShards` refuses every caller without it, and `gate.ts` takes it; the maker of the test museum (`tests/lib/fixture.ts`) is the one other taker. `base.ts` writes through the gate too, with the same bytes as before.
- **A line of the ledger** holds `cites` and `statement` (contract, section 4). The gate reads no sidecar of a licence, only the line, so the hash is that of the line's statement.
- **Cases that the table of the contract does not name.** A line whose licence class changed is imported again, also with the same bytes. A file that is not
  finished takes nothing back. A harvest without any manifest stops the run when the ledger names its files: the disk is away.
- **`us-gov` stays a class of its own** (`schema/licences.json`), and is not `official`: the check `schema` asks a museum with an `official` record for the law of its own country.
- **The reader of licences has no word for the Copernicus terrain and for the typeface licence.** The table gives their names (`own_name`): the statement must begin with
  one, and the reader must find no doubt and no restriction in the rest. A bare "Public domain" names no reason, so it is not copied and is listed for a person.
- **`x.s`** goes with its source like every other number (`numbers` in `ledger.ts`).
- **A review line** counts at the gate when its form is right; its hash is compared by the check `depiction`, because a new picture is derived after the import.
- **A redirect to the list of a class** is a row of `schema/former.json` whose target is the name of the class (`"object/x": "object"`). `site/lib/meta.ts` and the check `addresses` read it.
- **`trackedFiles`** leaves out a file that is deleted and not yet committed: an import can empty a shard, and the checks that read files would stop.
- **The hard block at the door** is `entriesOf` of `tools/check/hard-block.ts`, the same reading as the check `safety`.
- **Pictures are derived from a manifest path.** `x.original` names the path, the ledger its hash (`tools/media/lib/ledger-originals.ts`). `tools/media/lib/originals.ts`
  still knows the folders of the earlier harvest, for the pictures that no ledger names. The check `originals` compares the originals where the harvest is mounted, and
  says how many it could not compare where it is not.
- **The hash of a picture.** The gate writes the hash of the original into `x.sha256` of the media record, and the second reader's line of a framed page rests on it.
  The derive tool, the packs and the check `originals` leave out a picture that only an unread framed page uses (`tools/media/lib/unread.ts`).
- **Edges wait.** An edge to a record that a later step brings is kept in `ingest/state.json`. A step joins by name only to the records of the steps before it,
  also when a later step has run already: otherwise a second run would give other records than the first.
- **A line that a person must decide is not used.** A line of a link-only class (`read-only`, `unknown`) gives facts and a link, and no words (`copiedWords` in `gate.ts`).

## Set 4: graph tools

26 December 2026. `docs/engineering/05-graph.md`, section 9, says where the code differs from the design.

- **Written new, not ported.** Morocco's `tools/graph/` gave every node a relationship to its chapter and its area, and its list
  of tiers was one country's. The files here: `project.ts`, `plan.ts`, `sync.ts`, `statements.ts` (every Cypher text),
  `neo4j.ts` (the door to the database, after Egypt's client: the Query API over HTTPS, no package), `questions.ts` (what the Worker's questions name).
- **Not brought back**, as the section above asks: `NOT_THIS_MUSEUM` and `tests/graph-instance.test.js`. The sync reads the text
  `STAMP` of the Worker itself, so the two cannot differ.
- **Four relationship types left the Worker** (`IN_PERIOD`, `IN_AREA`, `MADE_OF`, `EXAMPLE_OF`); `HUB_TYPES` is now
  `NAMESAKE_TYPES`. The tests of the Worker that went through a chapter now say that no way leads through one.
- **The stand-in database** (`tests/workers/graph-fake.js`) lays records out with the real projection, and has a second door,
  `client()`, for the statements of the sync. It knows them by their text and reads no Cypher.
- **`tools/dev/graph-local.mjs`** runs the Worker in workerd and no longer in Node, asks each question once, and stops there with `--once`.
- **The options of the sync** are `--plan-only` (the default) and `--write`; the older `--dry-run`, which read the database, is gone.
- `site/lib/place-in-time.ts` was a part of `site/lib/store.ts`. The graph needs it without `markdown-it`: the job of the sync installs nothing.
- **`museum check:records`** (`tools/check/records-only.ts`) is new: the checks of the records that need no package, for the job of the sync.
- **Two redactors.** The names of the hard block leave every line through `tools/safety/guard.ts`, and the summaries through `redact`. The guard prints
  the text of an error that nothing caught; the sync takes that listener away (`staySilent` in `sync.ts`), because such a text can name the host (E14).

## Set 6b: fingerprint and fonts

26 December 2026. Work orders E-07 and E-08 of `07-eight-designs.md`.

- **`fingerprint`** began with the measure of the comparison script (`fingerprint-draft.mjs`, CIE76). It now uses CIEDE2000
  (`tools/lib/colour.ts`), because CIE76 is weak for saturated blues: `#1430B4` is 13.5 from Indonesia's link by the old measure and 2.9 by the new. The eight copies
  share 32 values that seven rulings allow, all from section 7 of `09-eight-designs-compared.md`.
- **Egypt and Morocco are read from their style sheets and strings**, not from the digest. They have several search fields and two second grounds (raised and
  sunken), so their files hold a list for the one and `ground3` for the other. Both are compared.
- **What is shared without a ruling** stands in `tests/fingerprint.test.ts` (`OPEN`). The list allows nothing: the check fails in the museum.
- **The rulings on the footer words and on the faces of the ancient scripts** have no row: among the eight the check compares neither. The footer words are compared with Egypt and Morocco.
- **A stale copy** fails when `engine.ref` is a version such as `v1.2.3`, also with `MUSEUM_ENGINE_DEV=1`: `museum design:copy` then mends it.
- **`fonts:subset` reads the built pages**, not the records: only a page shows the language of a text and the words of the templates.
  The first cut has no pages, so `--whole` cuts the whole ranges once.
- **`subset-text.py`** was run by hand and cut whole ranges. It now takes its characters from the command, and it refuses other versions of
  fonttools and brotli than `tools/fonts/requirements.txt` names, because they may write other bytes. The CI of the engine installs both, with their
  hashes (`tools/fonts/ci-requirements.txt`), and names them in `MUSEUM_PYTHON`; where that is not set, the tests that really cut a font are skipped.
- **No fontkit.** `tools/fonts/cmap.ts` reads the character map of TrueType, OpenType and WOFF2 with Node alone.
- **`budgets.fonts` is new.** Typefaces counted in no budget before. The number is the most that a page can load: every weight and style.
- **`site/fonts/src/` is not served any more**: a source that is a WOFF2 file was copied into the build.
- **`fonts` judges text by the stack that reaches it**: the root stack, or the rule for its language (`tools/fonts/selectors.ts` reads that much of CSS and no more).
  A run of a script inside the text of a class is judged by its language, never by the class. The first lines of `tools/check/fonts.ts` list what stays unseen.
- **A mark goes where its letter is.** U+0331 alone is in `latin-ext`, h in `latin`; ẖ then came from two files. CI tests the sorting and the check on made-up files; the
  test with fonttools runs only where the packages are.

## Set 6a: editorial tools and the registry

- `site/lib/frames.ts` reads the frames, the texts, the review lines and the tension cards; `site/kit/frames.ts` gives them to a template; `tools/check/frames.ts` and
  `tools/check/second-reader.ts` hold them to the method. The test museum has one framed record (`event/test-expulsion`) and one card.
- **An unread framed page leaves the museum in `load()`**, before anything is derived: lists, sitemap, search, open data and texts never know of it (`store.unread` names it).
  An edge to it goes, a link to it in a text becomes plain words (`site/lib/open-links.ts`, after Markdown has read the text), and a stop on a road is not printed. The graph database reads `data/` itself and
  leaves the same records out: both call `leaveOutUnread` of `site/lib/frames.ts`, which needs no package. A check that reads `data/` asks `waitingPages()` of
  `tools/check/second-reader.ts`.
- `saw` covers what the page prints from the record, its pictures and its account, and not `prov` or the day on which a source was read: an import that changes nothing on the
  page makes no line stale. The labels of connected records and the words of the interface are not part of it.
- **An address that only waits** is found by counting the pages a second time as if all were read (`tools/check/waiting.ts`), in a process that writes no file, and only when a locked address is missing.
- `reviewed` was the name of the picture check already, so the check of the pages is `second-reader`, with one file for all pages.
- Section 4 of the method puts Sunni sources first for the Islamic era and section 3 has no label for them. The order `islamic` takes a label of the forms "…'s own account" or
  "As … tells it" whose holder is named with the word Sunni.
- The kind D (a community's own strand) has the community's account first, as section 2 says, and so has an order of its own.
- `registry` asked for a missing record as soon as a museum had one of the class. With 142 subjects that would have asked for dozens at the first state, so `museum check` lists
  what waits and `museum check:launch` asks for it.

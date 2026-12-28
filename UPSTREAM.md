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
| `tools/safety/figures.ts`, `schema/shown-figures.json`, `tools/safety/pictures/{nets,word-flags,rule}.ts`, `tools/safety/never-shown/names.ts`, `tools/ingest/lib/{flags,no-depiction}.ts`, `tools/check/depiction-words.ts` | the narrow rule of the pictures (S64); without the setting everything reads as before |
| `.github/workflows/museum-validate.yml` | their `validate.yml` for one museum, under a name of its own, because `validate.yml` here checks the engine itself. `museum-template/` calls it |
| `docs/upstream/workflows/workflows.test.js.txt` | the test of the parked deploy workflows is parked with them. It comes back, adapted, with the workflows that publish to the buckets |
| `site/lib/{api-address,api,openapi,meta}.ts`, `site/build.ts`, `site/kit/head.ts`, `tools/check/api.ts`, `workers/site/src/{handler,common}.js`, `tools/deploy/{smoke,wrangler-config}.mjs` | the open API only where the registry says `"api": true` (S71); no `opening` in it |
| `workers/graph/src/{statements,handlers,records,mcp}.js`, `site/lib/openapi.ts` | `basis` stands beside the other doubts of a tie (S72) |
| `tools/ingest/lib/words-of.ts` | `said` and `dated` are read too (S72) |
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
| `7b32046` | 27 Dec 2026 | the state of two orders of theirs | not needed: their order book |
| `dc7b74b` | 27 Dec 2026 | the moving map in the browser | not needed: the moving map is left out |
| `88af096` | 27 Dec 2026 | the copy of Syria's dark theme | taken: `registry/designs/syria.json`, which our designs are compared with |
| `03c4d5e` | 27 Dec 2026 | a museum may open while it is being filled; UAT is closed | taken: `closed_environments` and every tool that asks it (S70), the smoke test of `Content-Signal`. Not needed: `opening`, its line on the pages and the launch checks that may wait (S73) |
| `51c0550`, v0.1.5 | 27 Dec 2026 | an outline map of a museum's own, a museum without its list of provinces | not needed: maps, and the state of filling |
| `e42c88a` | 27 Dec 2026 | the hand-off of their phase A | not needed: their documents |
| `166aa0d` | 27 Dec 2026 | the browser check opens what a visitor can open, and measures again | taken, with its test |
| `7c152b5`, v0.1.6 | 27 Dec 2026 | where the line of a museum that is being filled stands on low screens | not needed: we have no such line |
| `e2148c9` | 27 Dec 2026 | every order documents its work | not needed: a rule of their order book |
| `fd9967d` | 27 Dec 2026 | repairs of the moving map | not needed: the moving map |
| `e990c3a` | 27 Dec 2026 | links to a view of the moving map | not needed: the moving map |
| `4d0d00e`, v0.1.7 | 27 Dec 2026 | all ten museums are live | not needed: their registry |
| `e55c848` | 27 Dec 2026 | the test of a closed sister museum brings its own list | not needed: our four are still closed in the registry, so our test has its example. Look again when the last one opens |
| `551bff6` | 27 Dec 2026 | the importer of museum objects | taken: `not_the_picture` (a licence line that clears the text and not the photograph clears no picture), repairs of `object-date.ts` and `object-kind.ts`, with tests. Not needed: the importer. **Open for R-07:** `schema/no-pictures-from.json`, the hosts whose pictures may not be copied, has no reader without the importer: it must be carried over before the first picture is copied from a collection |
| `df422fc` | 27 Dec 2026 | an unclear licence is a closed one; `x.facts_only` is proved | taken in full, with its tests |
| `d0d1207` | 27 Dec 2026 | an open API and an MCP server for every museum | taken, and switched off (S71). **Open:** what a museum needs before it is switched on, below. In use at once: `cert` and `note` of a tie in the graph and in its answers |
| `836e436` | 27 Dec 2026 | an import may remember which files were finished (`MUSEUM_STATES`) | taken with order R-08, with its test; the shared folder of our harvest has a memory of its own |
| `add8358`, v0.1.8 | 27 Dec 2026 | the number of the version | not needed |
| `665d1b6` | 27 Dec 2026 | the importer of places | not taken here: `names-in.ts`, `compact.ts` and the Wikidata readers came with order R-08; the importer itself is left out. The words `caught` of `gate.ts` (names that the hard block left out, in a report) have no caller without it; what the hard block refuses is unchanged |
| `6ee46ff` | 27 Dec 2026 | repairs of the open API, the terms and the graph | taken: a record on a source of unknown licence stops the build, credit for the words of islam.museum, the precision and the note of a date on a tie; the parts of the API with the API |
| `51af532` | 27 Dec 2026 | the land, the locator and the shapes of maps; the notice of Copernicus and the maps of the Perry-Castañeda Library in the licence reader | not needed: maps. The two additions to the licence reader only open something more; without them such a file stays closed |

| `48c71db` | 27 Dec 2026 | Notes and approximate years on both sides of a relation | Open. The religion layouts need a separate rendering check before taking the changes in `site/kit/views.ts`. |
| `fb94b2a` | 27 Dec 2026 | Commons importer, picture queue, public-domain evidence, media tools and output paths | The Commons importer, its sidecars, picture matching and review queue are outside the selected catalogue workflow. No automatic Commons linking. The refactor of the image encoder and the new inspection tool are open. |
| `fd670a9` | 27 Dec 2026 | Identifier of the record itself | Already filtered before the file lookup in our gate. |
| `03550be` | 27 Dec 2026 | Maps, overlay notices, licences and output paths | Took the output and work directory guards in TypeScript and Python. Open for map releases. The four museums use their own fixed geography, without the printed map or Copernicus importers. |
| `16a4d76` | 27 Dec 2026 | Import from islam.museum, linked dates and sources, values, reconciliation and held numbers | The specific importers, source credits and place cross-links are outside this build. Open for any future import of those records. The upstream pending Wikidata edge format has no producer here. |
| `2c48f94` | 27 Dec 2026 | Object origins, duplicate accessions, metadata-only licences | Took the tighter picture licence test and its cases. The selected records name their origins directly. Automatic duplicate reconciliation remains open. |
| `d3932db` | 27 Dec 2026 | Identify a map by the source address and cache by path | No library maps in the four catalogues. Open before any such import. |
| `e5c380b` | 27 Dec 2026 | Dates and relations in the islam.museum importer, map tests | No such importer or country maps in this build. |
| `1391947` | 27 Dec 2026 | Hyphenated country slugs in deployment, configuration and routing | The four fixed slugs have no hyphen. The common Worker has its own host table. |

| `0a3eb8c` | 28 Dec 2026 | Exclude draft notes from copied descriptions | The four museums have no islam.museum description importer. Apply the exclusion before any such import. |
| `6b7851c` | 28 Dec 2026 | Sources reserved for future scripts | Took the check and its test. A script reserved for future use still needs a cut font as soon as a page shows it. Retained the explicit device setting. |

| `3cc51fd` | 28 Dec 2026 | Life dates and archives of citations | No islam.museum importer in these museums. The selected importer has its own date and source rules. |
| `8e78ecc` | 28 Dec 2026 | Map notices and API orders | The country maps and the country work orders are outside this build. |
| `61da678` | 28 Dec 2026 | Source numbers on imported notes | Our source check already rejects those keys in x.s. Apply the new check if the importer is added. |
| `1d25102` | 28 Dec 2026 | Linked catalogue titles | Took the exact title and address test, with the check of holdings counts. |
| `36dddb4` | 28 Dec 2026 | Public catalogue address | Our selected records already carry both addresses. The country importer is absent. |
| `e248c66` | 28 Dec 2026 | Links to packed API records | Took the check and its test. The API switches stay off. |
| `d350209` | 28 Dec 2026 | Restricted place names in copied descriptions | The import that writes those descriptions is absent. The hard block applies to our records and prose. |
| `33b5653` | 28 Dec 2026 | Closing brackets in right-to-left text | Took the script change and its test. |

Reviewed through `33b5653` on 28 December 2026. The selected importer already checks `schema/no-pictures-from.json` through `picture-barred.ts`. No new picture source is enabled by this review. Recheck open picture and licence changes before release.

**Before the open API is switched on for a museum:**

1. its graph Worker is deployed and bound to the common Worker (`<MUSEUM>_GRAPH`), and its database is synced;
2. its layout places the page `/about/api/` (`apiPage` of `site/kit/api-page.ts`) and has a list in its footer for the two links; `site/addresses.lock` and `site/check-pages.json` name the page;
3. it is served by `workers/site/` from the bucket. The Worker that is live today (`common-worker/`) has no `Link` header, no open origin for `/api/v1/`, no type for `/.well-known/api-catalog` and no way for a POST to the MCP server;
4. `"api": true` in `registry/countries.json`, and a deploy.

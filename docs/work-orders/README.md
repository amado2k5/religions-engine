# Work orders

What is left between the four first pieces of 27 December 2026 and four museums that are ready for the founder's launch. One file is one order. Who has which, and what
is done, stands in [STATE.md](STATE.md). An order that says "each museum" is done four times, one pull request for each museum.

## The rules of every order

1. **Never:** start a deploy, an upload, a media run or a graph sync; read, print or set a secret; create an account, bucket, instance or token; change DNS or billing;
   merge into islam.museum; open `/Users/ahmedabdelaal/Secrets/`. The founder does these.
2. **No text from memory.** A sacred text comes from a file of the harvest by `museum texts:import`. A date, a number, a quotation or a name comes from a source that was opened. No source: the page says what is missing.
3. **Every sentence of belief has an owner** (`said`), every relation a basis (`told` or `evidence`) and a source. The museum takes no side.
4. **No picture of Muhammad or a Companion, ever.** Holy figures of any tradition: rule S52 in `docs/decisions.md`. No picture stands in git.
5. **A listed armed organisation is never named,** in any language or file: write "an armed group". The private lists are never printed, quoted or committed. Before every commit:
   `python3 /Volumes/LaCie/religion-museums/scripts/hard_block.py <folder>`, and the commit message through the same script with `-`. No hit, 0 not read. Only the three files that `UPSTREAM.md` names may hit.
6. **The drive is slow and shared.** Copy what you need to the Mac's own disk. No search over whole folders, four heavy processes at most, and look at the load first. A file without a finished manifest line does not exist; the last line for a path wins.
7. **Not our paths** in the museum repositories: `scripts/`, `sources-raw/`, `catalogue/`, `manifests/`, `logs/`, `docs/kickoff/`, `existing-museum/`, `START-HERE.md`, `GROUNDWORK.md`, `groundwork-summary.json`, `docs/groundwork-log.md`. Never write to another session's repository.
8. **Say what is so.** Every page prints that AI models built it and that no person has checked it. Never write "verified" or "reviewed" of something a model did.
9. **One branch for one order,** `wo/<number>-<museum>`. The founder said on 27 December 2026: merge your own pull requests at once, read the checks on `main` afterwards, repair what they find. This is for your own only.
10. **No question to a person outside.** A doubt goes to Gemini or ChatGPT in the founder's Chrome (their answer is a lead, never a source) or, if it is the founder's to decide, into [QUESTIONS.md](QUESTIONS.md). Go on with the next order meanwhile.

## The commands

In a museum, with `.engine` linked to a clone of the engine (`npm run` calls the same). `node .engine/bin/museum.ts <command>`:

| When | Command |
|---|---|
| after a change of `ingest/` or `schema/` | `ingest --on <today>`, then `private:check --on <today>` |
| after a change of `ingest/texts.json` | `texts:import --raw <folder>`, then `texts:compare --raw <folder>`: no line may differ |
| always | `graph:plan`, `build`, `fonts:subset`, `build`, `addresses:lock`, `check`, `check:built`, `check:browser` |
| to see what is missing for the launch | `check:launch --list` |

All must pass before the pull request. In the engine: `npm run typecheck`, the tests with `MUSEUM_ROOT=fixture`, and `check` and `check:built` of the test museum.

**An engine change comes first,** in its own pull request. Then the museum takes the new commit in three places at once: `engine.ref` and `engine.sha` in `museum.json`, and both `uses:` lines of `.github/workflows/validate.yml`.
Importers run again only when their input or their version changes: raise `v` in `PROV` when the output changes.

## The example

The first piece of each museum went through every layer. Copy its form: `ingest/selected/first.json` (records), `ingest/texts.json` (texts), `calendars/` (feast days), `schema/sources.json` (sources; `inside` names the traditions whose own voice it is), `site/museum.ts` (pages).

## The orders, and what each waits for

| Order | What | Where | Waits for |
|---|---|---|---|
| [R-01](R-01-settings.md) | Settings: insults, caution, living people, must-have list, spellings | each museum | |
| [R-02](R-02-manifest.md) | Records name the harvest file they came from | engine | |
| [R-03](R-03-places.md) | Places | engine, each museum | R-01, R-02 |
| [R-04](R-04-communities.md) | Traditions and communities, own voices first | each museum | R-01, R-03 |
| [R-05](R-05-texts.md) | Sacred texts | each museum | R-02 |
| [R-06](R-06-days.md) | Feasts and calendars | each museum | R-04 |
| [R-07](R-07-objects.md) | Objects and pictures | engine, each museum | R-01, R-02 |
| [R-08](R-08-wikidata-christianity.md) | People, events and buildings of Christianity from Wikidata | engine, Christianity | R-01, R-03 |
| [R-09](R-09-layouts.md) | The layouts of the four designs | each museum | nothing; fills as records arrive |
| [R-10](R-10-hard-pages.md) | Painful histories | each museum | R-04, R-09 |
| [R-11](R-11-search.md) | Search in the words of the texts | engine | R-05 |
| [R-12](R-12-robots-and-pages.md) | Robots header, emblem, About, Volunteer, Shop, Donate | engine, each museum | answers in QUESTIONS.md |
| [R-13](R-13-going-live.md) | From prototype to museum in the deploy; graph; launch numbers | engine, each museum | R-09 |
| [R-14](R-14-doors.md) | Four banners on islam.museum | a pull request there | all four sites live |
| [R-15](R-15-upstream.md) | Repairs of `museum-engine` | engine | before each release, and once a month |

Three orders can run side by side at most, and never two in one repository's same files.

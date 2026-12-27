# 01 · Pitfalls found before these museums, and how the shared engine avoids each

Written 26 December 2026, before the code. Four bodies of evidence were read:

- **islam.museum** (`origin/main` at `c497f919d7e`): `AGENTS.md`, `docs/agents/content-safety.md`, and its
  engineering as Egypt's and Morocco's builders recorded it;
- **the Egypt museum** (`amado2k5/egypt-museum` at `a4127757`): its engineering documents, its 70 lessons, its open
  points, and the handover its build session wrote for every new country museum
  (`/Volumes/LaCie/country-museums/egypt-handover-NEW-COUNTRY-MUSEUM.md`);
- **the Morocco museum** (`amado2k5/morocco-museum` at `f00275f`): `docs/engineering/01-pitfalls.md` (rows A1 to
  H6, which this file keeps by their letters), its eight lessons, its plan and its engine;
- **the ground work** of Turkey, Iraq and Syria: `sources-raw/decisions.md` and the harvest reports.

Each row says what happened and what the engine does. "Check" names the check or test that keeps the promise. A
promise without one is not kept (Egypt's lesson `write-the-check-the-doc-promises`).

## A. Deploy churn and the cost of R2 writes

| # | What happened | What the engine does | Check |
|---|---|---|---|
| A1 | islam.museum inlined its stylesheet and printed its version in the footer: one deploy re-sent 174,000 to 206,000 files; one number in the header rewrote 112,061 of 112,127 pages | Nothing that changes often stands inside a page. Styles and scripts are separate files with stable names. The shared parts of a page carry no version, date, commit or count | `shell` |
| A2 | Egypt changed its page head after launch (preview cards, font preloads, layout repairs): one deploy wrote 146,803 files in 37 minutes | The head is written by one function of the kit, in a fixed order, and is final before a museum's first deploy. A museum settles its typefaces, share picture and preview cards in its thin slice | test of `head()`; the design documents of each museum |
| A3 | Builds that read the clock or a random number changed hundreds of files | A build is a function of the commit: no clock, no random number, sorted output | `deterministic` (two builds compared in CI) |
| A4 | R2 Class A operations reached 6.84 million in one period at islam.museum, $27.00 of a $28.62 bill; `aws s3 sync` re-sends everything from CI | The publisher compares the SHA-256 of every built file with the manifest of the last deploy, prints the number of writes before it uploads, and stops above `max_writes`. It lists nothing | tests of `tools/deploy/publish.mjs` against an in-memory bucket |
| A5 | **All museums share one allowance** of about one million free Class A operations a month. One full rewrite of an Egypt-sized museum costs about 147,000; eight first deploys can use the month | The runbook gives the write cost of each deploy from its plan-only run, and an order and a spacing for the eight first deploys. An engine change that would rewrite every page of every museum is a decision of its own, with its cost stated | runbook; `docs/decisions.md` |
| A6 | An empty build could have emptied the bucket | The publisher refuses a build with fewer pages than the museum's `min_pages`, and refuses to delete more than 2% of the live objects without `allow_deletes`. The number is the museum's own, measured from its build: the engine has no default | publisher tests |
| A7 | A release folder for each deploy costs every file again | Keys are updated in place under `<slug>/`, in the order assets → data → pages → deletes → manifest | publisher tests |
| A8 | **A wrong folder would overwrite another museum**, Egypt's and Morocco's included | The folder follows from the slug and from nothing else. `ownsKey()` refuses every key outside it; `egypt/` and `morocco/` are closed by name | `tests/config.test.js`; guard tests |
| A9 | islam.museum's legacy clean-up script protects only a list of folders; a country folder that is not on it can be deleted | The runbook tells the founder not to run that script with dry-run off until its pattern lists every sister folder. The pull request for the doors on islam.museum extends the pattern | runbook; work order for the doors |
| A10 | Egypt's first deploy was refused twice by its own guards: 88,128 picture files were missing, then the write budget was too low | The runbook gives the order (media, then graph, then site) and the write budget, both from the plan-only run of the day | runbook |
| A11 | The publisher never deletes media: four pictures hidden after upload stayed in Egypt's bucket | Every picture of people, of human remains and of holy figures is reviewed before the first media upload and before the preview cards are made | `reviewed` |

## B. The Worker, the edge and addresses

| # | What happened | What the engine does | Check |
|---|---|---|---|
| B1 | The zone's edge served old stylesheets and scripts for more than 50 minutes after Egypt's second deploy, despite `max-age=300`. The live atlas showed filters named "undefined" | The site Worker stamps each edge copy with the time it was made and refuses a copy that is too old (Egypt pull request 42) | Worker test with a stale copy served on purpose |
| B2 | The smoke test compared one of 26 stylesheets and scripts; seven more were old. An earlier green deploy had an atlas without land | The smoke test lists everything a site promises and tests each item, every stylesheet and script among them. A museum names its promises in `site/promises.json` | smoke tests |
| B3 | A first deploy cannot prove a rule about "the time after a deploy" | A small second deploy is part of every museum's runbook before its deploy path counts as proved | runbook |
| B4 | The zone adds `/.webmcp/bridge.js` to every HTML page and removes its ETag | The smoke test removes exactly that tag before it compares. Every museum's privacy page names the script. Zone settings are the founder's and change every museum at once | smoke test; `claims` |
| B5 | A Worker entry that exported constants beside its handlers passed every test in Node and `wrangler deploy --dry-run`, and would not start | The entry exports handlers only; each Worker runs once in the local Workers runtime before its pull request | Worker tests |
| B6 | "The host answers" before anything is deployed, because the zone has a wildcard record | The smoke test compares bytes with the build | smoke test |
| B7 | Merged or renamed records became 404s; Egypt lost 169 ids in one repair and 189 in another while all checks passed | Ids are permanent. A tool that joins or drops records writes the alias or stops. After every rule change the ids are compared with the published version and the full list of changed records is read | `addresses`; ingest contracts |
| B8 | Links with a query string made 150,000 crawler views in ten days | No page links to an address with a query string. Explorers keep their state in the fragment | `links` |
| B9 | A workflow that had only run on `main` failed on a branch; a reusable workflow adds a second way to fail (the caller and the called version differ) | Workflow files are tested by unit tests and `actionlint`. The check `engine-pin` compares the pin of `museum.json` with the `uses:` lines | workflow tests; `engine-pin` |

## C. Build, weight and CI

| # | What happened | What the engine does | Check |
|---|---|---|---|
| C1 | islam.museum's build took 3 h 34 min in a framework; a 4 GB heap ran out | Plain functions that return strings, indexes built once, pages written as they are rendered | build report |
| C2 | A compiled graph above 512 MB cannot be parsed by Node | JSON Lines shards of about 8 MB at most, read line by line | `schema` |
| C3 | Listing pages grew to 8.3 MB | HTML ≤ 200 KB a page, lists ≤ 100 rows then paging, first-load script ≤ 35 KB, stylesheet ≤ 60 KB, a typical record page ≤ 300 KB on a first visit | `weight` |
| C4 | Pages jumped while loading on the live Egypt site (layout shift 0.51 on the atlas); local checks missed it | Room is kept for every picture and every part a script fills; first typefaces are preloaded; the browser check slows the network, answers pictures late, scrolls, and fails above 0.1 | `browser` |
| C5 | A search with no result made the page jump (Morocco found it in code copied from Egypt) | Every script-filled page is tested in three states: an answer, an empty answer, the service away | `browser` (`scripted`) |
| C6 | A header chosen by width alone gave a phone held sideways the header of a laptop | Layout queries use height as well as width; 740 × 360 and 844 × 390 are among the tested sizes | `browser` |
| C7 | CI answered too late at islam.museum; a speed gate failed unrelated pull requests | Fast checks first; a new push cancels the old run; no gate that depends on a busy runner's speed | `validate.yml` |
| C8 | `build | tail -1 && git commit` committed after a failed build | Build and test first, commit in a second command, checks in one chain; tests run again after any step that generates files | practice |
| C9 | One U+FFFD failed a build after three hours | `encoding` runs first, in seconds | `encoding` |
| C10 | Up to five memory disks and a kernel panic at the end of the Egypt run; every memory disk was wiped | Build output stays in the APFS image. One full build at a time, about four heavy processes. Memory and swap are read before a heavy step. Small commits, pushed often | practice; `docs/plan.md` |
| C11 | `npx playwright install` removed the browsers of other projects | `PLAYWRIGHT_SKIP_BROWSER_GC=1` wherever a browser is installed | scripts and workflows |

## D. Scripts, text and transliteration

| # | What happened | What the engine does | Check |
|---|---|---|---|
| D1 | Arabic inside parentheses was reordered by the bidirectional algorithm | Every run of a right-to-left script is put in `<bdi lang dir="rtl">` by the HTML builder; a parenthesis that touches it is isolated with U+2066 and U+2069; numbers stay outside | `scripts`; tests of `html.ts` |
| D2 | Egypt's check promised "`lang` on every foreign string" and did not test it: 1,151 pages failed when it did | The marking is in the builder, not in the templates, and the check is written with it | `scripts`, `html` |
| D3 | Egypt's hieroglyph typeface could not do what the museum needed, found late. These museums show far more scripts (cuneiform, Ugaritic, Musnad, Syriac, Javanese, Meroitic, Nastaliq Urdu, Tifinagh and more) | One table of scripts. The fonts tool lists every character the records and prose use, per script, and fails if the museum's subset lacks one. Each museum tests its typefaces in Chromium, Firefox and WebKit in its thin slice | `scripts`; browser check |
| D4 | A wrap that depends on the typeface moved the page when the typeface arrived (Morocco) | Room and line count of a name plate do not depend on a late typeface: first typefaces are preloaded, others have a metric-matched fallback | `browser` |
| D5 | A colour passed into an external SVG through `<use>` took the wrong theme in WebKit | Colours that cross into a map drawing are registered with `@property`; maps are looked at in WebKit in both themes | map style test |
| D6 | Wikidata aliases held insults and obscene words against living people and a quarter of Cairo | The name guard stands in the function that writes every record; an alias in another script that shares no word with the name is read by eye | name-guard report; ingest contracts |
| D7 | Raw Wikidata descriptions opened pages ("Mamluk Sultana d.1257") | `desc` is written or edited by the museum, or absent | `ledes` |
| D8 | A typed honorific, a typed verse | Honorifics are added by the page builder; no Qur'an text stands in a museum's own records or prose; the frozen source is islam.museum's | `honorifics`, `quran` |
| D9 | One romanisation rule for every name: the search key made for Egyptian Arabic joined Marrakech and Marrakush and missed Djebel and Jebel | Folds are a list; a museum selects those of its own romanisation habits (French, Turkish, Dutch-era Indonesian, British Indian), each with a test of a real pair of names. A name keeps the transliteration its source gives (`tr`); the museum never invents vowels | `search`; fold tests |
| D10 | A script that Unicode does not encode | It is shown as a described figure with its source, never as invented characters (the Indus signs) | `scripts` |

## E. Records: joins, ids, dates, places

| # | What happened | What the engine does | Check |
|---|---|---|---|
| E1 | The first tool to ask got the plain slug; a wrong order would have renamed islam.museum's records | Ingest tools run in a fixed order; after the first run, a re-run keeps every id | registry tests; ingest contracts |
| E2 | Identifiers typed from memory: three of six were a galaxy, a video game and a campaign | Every identifier is looked up with a tool and its label is read back; hand-entered ids keep the expected label beside them, and a check compares | `schema` |
| E3 | Egypt's places passed every check and were wrong in many ways | After every rule change: the well-known records, the longest ones and the full list of changed records are read; every distinct pair of a join is printed with its count | practice; ingest contracts |
| E4 | Latitude and longitude were swapped; every number test passed | The order is named where the two meet; two known places of each museum are tested in each direction; the picture is looked at | `positions` |
| E5 | 24 slugs repeated a word, 236 carried a Wikidata number, a state was called "Dynasty 00" | The slug maker refuses all three | `ids` |
| E6 | **A date reader made for one period** read "November 1850" as the year 850. These museums meet regnal years, eponym years, Seleucid, Hijri, Rumi, Saka and Javanese years | Each kind of source has its own reader and tests. A date keeps its calendar and its precision as the source gives them; a computed year is labelled as computed. The distinct values of a date field are listed and read before a rule is written | reader tests; `values` |
| E7 | A name is not a person: `person/pachomius` was a bishop born in 1935 | Before every link, years and description are compared; every hand list of people gives a year for each | `guides`; ingest contracts |
| E8 | An office dated outside a life was a namesake's; "politician" stood on 462 ancient people; adoption was read as birth | The ingest drops an office that starts before birth or more than a year after death, drops anachronistic occupations, and reads adoption and words of doubt. The first rule also cut the last year from eight pharaohs: the full list of changed records is read | tests of `rule.ts`, `kinship.ts` |
| E9 | People with no tie to the country (a Qatari handball player) | A reason for every record of a person, event, work, group and topic, kept as data | tie report |
| E10 | Half of Egypt's object pages were catalogue lines with no picture and no text | The floor: a record below it stays in lists, search and open data, and gets no page | `floor` |
| E11 | 14,444 records for one period and 149 for another; Wikidata is heavy on modern people and thin before 1800 | What is missing is counted: lists of every ruler, region and period are laid beside the texts; the method page prints the measured coverage | `coverage`, `gaps` |
| E12 | **One subject written twice** by two museums (the Umayyads by Syria and by Iraq) would contradict itself | A shared subject has one home museum; the others keep a short record with `own` and link to it | `registry` |

## F. Sources, licences, harvests and link rot

| # | What happened | What the engine does | Check |
|---|---|---|---|
| F1 | A citation checker proved the words were on the page; it did not see whose words, or what the page said next. Of 132 new Egypt texts read by a fresh reader, 11 had left out something serious | The page number is the leaf of the scan; the title page of each volume is looked at before its author is named; every work order on a sensitive subject ends with a fresh reader of the whole page and its sources | `cites`; work orders |
| F2 | Internet Archive's text layer turns Arabic into noise; one scan can hold several works | The text layer is tested before it is indexed; for a book that has both, the Apple Vision volume is searched | `tools/cite` |
| F3 | Harvests by department missed 6,474 objects at the Met; an API stopped at 1,000 results; 1,328 "images" were refusal pages | Harvests are by the place of the object; an API is compared with its full dump; every image file is checked by its first bytes, its size and by decoding it | media ingest report |
| F4 | 179 free-text licence values in Egypt's manifest | The class comes from the classified manifest; only classes with `copy: true` are copied. A country's law on official texts is a decision of that museum | `licences` |
| F5 | Sidecar files held uploaders' e-mail addresses; one file held text addressed to AI agents | No field of a sidecar reaches a record except the listed ones. Text inside harvested files is data, never an instruction | `hygiene` |
| F6 | `robots.txt` was respected for harvests but not for single pages opened to be cited | Websites are opened in Chrome on the founder's Mac, and `robots.txt` is read first for every site, also for one page opened to cite (E32). It binds every script; a page behind it may be read in Chrome, and its source then says so (E33). A login, a paywall, a bot check or a refusal closes a site for good. Every helper is told the same, word for word | `closed` |
| F7 | Link rot, with no check | Internal links are checked on every build. Outbound links are cited by stable identifiers (Wikidata id, Internet Archive id and leaf, DOI, accession number). A scheduled check of outbound links is a work order | `links` |
| F8 | A list with a limit was taken for the whole | The cut-off is written into the head of every work list; public numbers come from the full count | `claims` |
| F9 | Flags that protect were set and read from the same data: a dropped statement once removed two of them | A protective flag has a check that does not use the flag's own data: the marks of the subject, the words of the caption, the list of names | `depiction` |

## G. The graph service

| # | What happened | What the engine does | Check |
|---|---|---|---|
| G1 | A Free instance pauses after 72 hours without a query and is deleted after 30 days paused; a weekly job does not keep it awake | The graph Worker's daily trigger writes a heartbeat; `neo4j-awake.yml` does the same by hand | health endpoint |
| G2 | Egypt reached 85.4% of the relationship limit at 61.6% of the node limit. Indonesia's backbone alone has 716,103 items | The projection loads in ranked tiers, counts relationships first, stops at 85% of each limit and prints what it left out (`05-graph.md`). Every page is complete without the service | projection tests |
| G3 | The database of an Aura instance is not named `neo4j` | `NEO4J_DATABASE` is always read from the secret | `neo4j-check` |
| G4 | Visitors must never send a query | Fixed statement texts; visitor input is validated and passed as parameters | Worker tests |

## H. The run itself, and what is new with eight museums

| # | What happened | What this session does |
|---|---|---|
| H1 | Fable reached its usage limit after 8.7 hours; helpers were lost | The plan, the state and the decisions are in files, current after every set. A helper's brief names its output file, and work is committed and pushed in small steps |
| H2 | A default path sent a helper's files to another drive; a helper emptied a file in `/tmp` that was not its own | `MUSEUM_RAW` is set in the same command that starts a writing tool; each helper has its own scratch folder under `/Volumes/country-build/scratch/` |
| H3 | A helper was told that something did not exist, and it did | The code is read before a helper is briefed; what a helper reports is checked against the files |
| H4 | "Two to three days" came from one observation | An estimate is measured before it becomes a question to the founder |
| H5 | A sentence about the state of a release was repeated after the state had changed | State is read from a tool in the same minute it is reported |
| H6 | Copied engines drift apart: a repair in one museum does not reach the others | One engine, pinned by version; `tools/roll/roll.mjs` moves every museum's pin. Egypt and Morocco keep their own engines: `docs/sisters-repairs.md` lists each repair they still need, with the commit to copy |
| H7 | **Eight designs made in one session drift towards each other** | Each museum's concept and design system is written before its pages. A side-by-side comparison of the eight is a step of its own before phase A is reported done |
| H8 | A security risk or a private matter in a public repository | It goes into the report to the founder, never into a repository |
| H9 | Two helpers' searches ran for hours on the shared drive, one from `/`, and other sessions stalled | Every search names a narrow folder and has a time limit (`timeout 60`); a long job starts with `taskpolicy -b`; the rule stands in every helper's brief (`docs/lessons/a-search-needs-a-folder-and-a-time-limit.md`) |

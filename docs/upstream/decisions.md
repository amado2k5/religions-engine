# Decisions of the shared engine

One entry per decision: what was decided, why, what was set aside, and how to reverse it. Decisions of one museum
are in that museum's `docs/engineering/decisions.md`. Egypt's decisions are cited as "Egypt D…", Morocco's as
"Morocco D…". Times are UTC.

## E1 · The engine is a checkout in `.engine/`, not an npm dependency (26 December 2026)

**Decided.** A museum repository gets the engine as a git checkout in the folder `.engine/`, at the tag that
`museum.json` names. The engine's dependencies are installed inside it.

**Why.** The engine is TypeScript that Node runs directly by stripping the types. Node refuses to strip types for
a file under `node_modules`. A package would need a compile step and a published build, which adds a place where
the source and the running code can differ.

**Set aside.** An npm package installed from GitHub (needs a `prepare` build on every install); git submodules
(a second pin that moves apart from `museum.json`, and a checkout that helpers get wrong); a monorepo of all
museums (the founder decided one repository per country).

**To reverse.** Add a build step that emits JavaScript, publish the package, and change `tools/engine.mjs` and the
reusable workflows to install it. No museum file other than `package.json` and `museum.json` changes.

## E2 · The engine starts from Morocco's engine at `f00275f` (26 December 2026)

**Decided.** The code is ported from `amado2k5/morocco-museum` at `f00275f`, and the modules that Morocco set aside
(the atlas, the map tools) from `amado2k5/egypt-museum` at `a4127757`.

**Why.** Morocco's engine is Egypt's at `a4127757` (pull request 42, with the edge-copy stamp that Egypt's handover
requires) with the country already made a parameter, Egypt's words removed, and 1,249 tests. Starting from Egypt's
would repeat that work.

**Set aside.** Egypt's repository as the base. A new engine written from the architecture.

**To reverse.** Not needed: both ancestors are the same code line.

## E3 · The engine decides nothing that a visitor sees (26 December 2026)

**Decided.** Every page, style, script and typeface of a museum is in that museum's repository. The engine gives
the store, the kit (view models that return data, and a few rule-bound parts), the emitters and the checks. A
museum's `site/museum.ts` is the whole surface between the two. The engine's plain reference theme is for the test
museum only; the check `own-design` fails if a museum imports from it or ships a file of it.

**Why.** The founder asked for eight museums, not one site in eight colours, and for one engine that never limits a
museum's look or flow. A shared set of templates with tokens would produce exactly the one site in eight colours.

**Set aside.** One template set with per-country tokens and slots. A component library with a shared look.

**To reverse.** A museum may always copy a kit view model into its own code; nothing forces it through the kit
except the rule-bound parts.

## E4 · Hosting follows from the slug and from nothing else (26 December 2026)

**Decided.** `hosting(slug)` computes the bucket folder, the hosts, the Worker names, the repository, the name of
the IndexNow secret, the rate-limit namespace and the heartbeat minute. No option, environment variable or museum
file can change them. The slug must be in `registry/countries.json`. `egypt/` and `morocco/` are closed.
`ownsKey()` is the one guard for bucket keys.

**Why.** All museums share two buckets and one Cloudflare account. A wrong folder would overwrite another museum
(Egypt's handover, section 7). A value that is written in two places differs one day.

**Set aside.** Wrangler files in each museum repository (eight copies of four files, each a place for a wrong
name). A per-museum `environments.mjs`.

**To reverse.** A museum that must leave the pattern (a different zone, for example) needs a field in the registry
and a change of `hosting()`, with its test.

## E5 · Rate-limit namespaces and heartbeat minutes (26 December 2026)

**Decided.** The namespace of a museum's graph Worker is 7300 + 10 × its order in the family + 1 (production) or
2 (UAT): Turkey 7331 and 7332, … Algeria 7401 and 7402. The heartbeat runs at 04:(23 + order) UTC in production
and 04:(53 + order, modulo 60) on UAT.

**Why.** Egypt holds 7311 and 7312, Morocco 7321 and 7322 (their Wrangler files, read on 26 December 2026): the
pattern continues theirs, so a namespace is never shared. The copied timers would have made ten museums ask their
databases in the same minute.

**To reverse.** Change the formula in `hosting()`; the test fixes the values.

## E6 · A class has an id and a path (26 December 2026)

**Decided.** The class of a record id is the same in every museum (`area/java`). The first part of the page
address is the museum's own word, from its `schema/classes.json` (`/island/java/`).

**Why.** The cross-country registry, the graph and the open data need one meaning for one id. A museum's own words
in its addresses are part of its design.

**Set aside.** Free class names per museum (the registry and the shared ingesters would need a mapping for every
museum). One fixed address scheme for all (eight sites with the same addresses read as one site).

**To reverse.** Remove the `path` of a class: its addresses return to the id. The redirect table covers the change.

## E7 · A shared subject has one home museum (26 December 2026)

**Decided.** `registry/subjects.json` names, for every subject that several museums tell, the museum where its
centre lay. Only the home museum writes the record and its account. The others keep a short record of the same id
with `own: "<home>"` and their own edges, and link to the home museum. islam.museum's records keep `own: "im"`
and are never forked.

**Why.** Two accounts of the Umayyads in two museums would contradict each other within a week (Egypt's handover,
section 4: writers who do not see each other's pages contradict each other).

**To reverse.** Change the home of a subject in the registry; the check `registry` then asks the old home to add
`own` and the new home to write the account.

## E8 · No default number tuned for one museum stays in the engine (26 December 2026)

**Decided.** `min_pages`, `min_nodes`, the floors of coverage and the write budget are a museum's own numbers, in
its `museum.json` (`floors`) or a workflow input, measured from its own build. A tool without its number stops and
names it.

**Why.** Morocco found Egypt's `MIN_NODES` of 15,000 in its copied workflow while its museum had 43 nodes
(Morocco's lesson `a-copied-engine-brings-its-timers-and-its-examples`).

**To reverse.** Not advised.

## E9 · The blocked list is islam.museum's, and the stricter reading holds until the founder answers (26 December 2026)

**Decided.** `tools/safety/blocked.ts` is islam.museum's list (`scripts/lib/extremism.ts` on `origin/main`), with
the same non-matches, extended with the names and acronyms of the same groups in Arabic, Urdu, Persian, Turkish,
Indonesian and French. Two open questions were put to the founder on 26 December 2026 (`docs/plan.md`, section 6).
Until he answers, the museums name neither the group that led Syria's change of government in December 2024 nor
its leader, and the Turkey museum does not name one listed armed group.

**Why.** A name that is left out can be added in one line when the founder allows it. A name that is published
cannot be taken back from caches and indexes.

**To reverse.** The founder's answer; then one change in the frames of the museum concerned.

## E10 · Graph work runs from the museum's own repository (26 December 2026)

**Decided.** The graph sync, the graph Worker's secrets and the keep-awake job run only from workflows of the
museum's own repository (thin callers of the engine's reusable workflows). The engine's workflow for a chosen
list of museums deploys the site Worker, the site files and the media, and nothing of the graph.

**Why.** The founder set the four `NEO4J_*` secrets only in each museum's repository, because their names are the
same everywhere. A workflow in the engine repository cannot read them, and its own token cannot start a workflow
in another repository.

**Set aside.** Secrets named `<COUNTRY>_NEO4J_…` in the engine repository (the founder decided against it). A
cross-repository start, which needs a fine-grained token with `actions: write` on the eight repositories: only the
founder can create it, and the runbook says so.

**To reverse.** With such a token as a secret of the engine repository, add one job that starts each museum's
`neo4j-sync` workflow.

## E11 · Nothing in the engine needs a cache purge or a DNS call (26 December 2026)

**Decided.** No tool, Worker or workflow of the engine calls Cloudflare's cache purge or its DNS records. A stale
copy at the edge is handled by the time stamp that the site Worker writes into each copy. A subdomain is made by
the Worker's Custom Domain in its Wrangler file. Taking a hidden picture off the edge is a step of the founder in
the runbook, from a list that a tool prints.

**Why.** The founder's token has the "Edit Cloudflare Workers" permissions with its zone limited to islam.museum.
It cannot purge and cannot edit DNS. The R2 keys read and write objects in the two buckets only.

**To reverse.** Not without a wider token, which is the founder's decision.

## E12 · One importer for all eight, driven by the manifests; the engine never harvests (26 December 2026)

**Decided.** The engine holds no tool that downloads a source or runs OCR. One importer reads
`<MUSEUM_RAW>/manifests/harvest_manifest*.jsonl` line by line. It keeps a ledger of the lines it has imported in
the museum repository, takes only new or changed lines on the next run, skips a file that has no finished line,
and removes the record of a line that was withdrawn (with a redirect or a gap entry). Each museum's phase B starts
with one import and has a second import order for the day `HARVEST-STATUS.md` says FINAL. A source that is missing
becomes a line in `/Volumes/LaCie/country-museums/harvest-requests/<country>.md`.

**Why.** The founder, 26 December 2026: another session owns every download and all OCR, so that no work is done
twice. The material grows while the museums are built, so every import must be repeatable.

**To reverse.** The steps of "Taking over the harvest" in `HARVEST-STATUS.md`: the founder decides.

## E13 · The check and keep-awake callers follow the engine's `main` (26 December 2026)

**Decided.** A museum's `cloudflare-check.yml`, `neo4j-check.yml` and `keep-awake.yml` call the engine's reusable
workflows at `@main`. The keep-awake job asks once a day at 16:(23 + order) UTC, twelve hours from the heartbeat
of the museum's graph Worker. `tools/workflows/callers.mjs` writes the three files; a test compares them for all
eight museums. The build and deploy callers are pinned to the engine tag of `museum.json`.

**Why.** These three hold no build logic, they write nothing, and a repair of a check must reach every museum at
once. The free database pauses after 72 hours without a query and no graph Worker is live yet.

**To reverse.** Change `@main` to a tag in `callers.mjs` and write the files again.

## E14 · No part of a secret is printed, the graph instance included (26 December 2026)

**Decided.** A workflow prints no secret and no part of one. The plan to print the first label of `NEO4J_URI`, to
write a `graph.instance` into `museum.json`, is dropped. Where a Worker must prove which database it talks to, it
compares inside the Worker and answers yes or no.

**Why.** The founder's rule: never print, log or commit a secret value. A part of an address is still a part.

## E15 · The four museums whose harvest has not started (26 December 2026)

**Decided.** Pakistan, Yemen, Sudan and Algeria get their concept, design system, editorial frames and page types
in phase A from general knowledge and single pages opened to cite a fact (after reading `robots.txt`). Their thin
slices hold real records with sources, and no harvested picture. Every choice that depends on their material
(which objects, how many places, which typeface a script's real texts need) stays open and is named in the
museum's `docs/engineering/decisions.md` and in a work order that settles it when the material arrives.

**Why.** The founder, 26 December 2026: do not start their harvest yourself.

## E16 · Class words are fixed in addresses, and a museum's own structure may stand for a class (26 December 2026)

**Decided.** This changes E6. A record's address is `/<class>/<slug>/`, with the class word of the engine's
`schema/classes.json`, the same in all eight museums. A museum may label a class with its own word on the page, but
it does not change the address. Where a museum shows a class through a structure of its own (its periods as
`/level/<slug>/`, its areas as `/island/<slug>/`), the record has one page, at the museum's own address, and the
class address answers with a permanent redirect to it. The museum states this in `site/museum.ts` (`standsFor`).
The check `class-paths` holds it.

**Why.** The registry links a shared subject to its home museum by one address form; with free class words every
link would need a table for every museum. A museum's own words in the addresses of its own structures stay part of
its design (the charter, section 5). One page for one thing: two pages for the same period would drift apart.

**To reverse.** Remove `standsFor` for a class: its records get their pages back at the class address, and the
redirect table covers the own addresses.

## E17 · When the build image stalls, commit through the GitHub API (26 December 2026)

**Decided.** Documents and small sets of files are committed through the git data API (blobs, a tree, a commit, a
reference), as one commit on a branch, and merged through a pull request as always. Helpers that need a working
tree clone to the Mac's internal disk and push often. The APFS image on the LaCie stays the place for full builds.

**Why.** While several sessions write to the LaCie, `git checkout` on the image ran for eleven minutes and a fetch
for more than four. A stalled command also leaves a lock that the next command meets.

**To reverse.** Nothing to undo; use the image again when the drive is quiet.

## E18 · Typefaces are chosen from measured coverage and are repository files (26 December 2026)

**Decided.** Each museum's reading face, interface face and Arabic-script face are those of the charter, section 6.
The choice rests on `docs/engineering/notes/font-lab.md`. Font files are files of the museum's repository, split by
Unicode range and cut to the characters its records use. The reading face sets every name. `check fonts` compares
the characters of every built page with the character map of the face that sets them: the first family of the font stack
that reaches the text, which must be a face of the museum. Later faces of the museum in that stack may hold what it lacks; a
face of the device may not.

**Why.** A face chosen from memory fails on the first name with an unusual letter, and the fallback face then shows
as a patch in the line. Files in the repository make a build the same on every machine, and no visitor's page waits
for another host.

**Set aside.** One superfamily for all eight (Noto): it would make eight museums one site, and Noto Sans is Egypt's
interface face.

**To reverse.** Change a face in the museum's `site/design.json` and run the lab's script for the new face.

## E19 · The naming test for armed organisations of modern history (26 December 2026)

**Decided.** As `docs/engineering/08-editorial-method.md`, section 6. islam.museum's hard block is unchanged. For an
armed organisation that is not on that list and not a state's own force: it is named only if it became a
government, an army or a legal party, or a state signed a published agreement with it, and no official list holds
it. Otherwise it is described. A name that a museum's frames put to the founder stays out until he answers.

**Why.** The first wording (no organisation but a state's army is named) left the front of Algeria's war of
independence and the signatories of peace agreements without a name, and a page without them cannot be understood.
The founder's list holds organisations linked to Islam; he has not ruled on the others.

**To reverse.** The founder's ruling on a name; then one line in that museum's frames.

## E20 · A statement may omit its source number only in a record with one source (26 December 2026)

**Decided.** In a record with two or more sources, every name, fact, edge, stop and date carries the number of its
source. In a record with exactly one source, the number may be omitted. The check `sources` holds this.

**Why.** The review of the engine found that a statement without a number passed, and the page then credited the
record's first source for it. A page must not cite a source that does not say the thing.

**To reverse.** Not to be reversed; it is the founder's rule that every fact cites a source.

## E21 · The header and the footer of a museum are the same on every page (26 December 2026)

**Decided.** The built check stays: within one museum, `<header class="site-head">` and `<footer class="site-foot">`
are the same on every page (the mark of the current page aside). A museum draws them as it likes.

**Why.** The review read this check as the engine deciding a visible thing. It is kept for cost: a header that
differs by page, or that holds a count, changes on every page when one record changes, and each changed page is a
paid write to the shared bucket. The same navigation in the same order on every page is also a rule of WCAG.

**To reverse.** Only together with a publisher that does not count those writes.

## E22 · A museum declares its surfaces, and contrast is measured on each (26 December 2026)

**Decided.** `site/design.json` lists, for each theme, the surfaces of the museum: a ground, the text colours and
the control colours that stand on it. The contrast check measures each colour on its own surface, and fails for a
colour in a style sheet that is in no surface.

**Why.** The ported check measured every colour on every background. Syria has two grounds in each theme, Sudan a
black band and Yemen brick blocks: each would have failed, or would have hidden its second ground from the check.

**To reverse.** A museum with one ground lists one surface; nothing else changes.

## E23 · The hard-block check never prints what it found (26 December 2026)

**Decided.** The check reports the file, the line and the number of the entry in the list. It prints no label and
no matched text. It reads text after normalising it (hyphens, underscores, percent-encoding, Arabic vowel marks,
line breaks), and it reads every text a museum publishes or keeps, `museum.json` included.

**Why.** The review found that the ported check printed the label of the entry, which is the name itself, into
logs that are public, and that it missed a name written with a hyphen, with an underscore in an address, with
Arabic vowel marks or across two lines.

**To reverse.** Not to be reversed.

## E24 · Indonesia's first commit was made by this session (26 December 2026)

**Decided.** The first commit in `amado2k5/indonesia-museum` holds only `.github/workflows/keep-awake.yml` and was
made by this session, at the written request of the ground-work session through the shared mailbox, so that the
free graph database would not pause before the ground work lands. The ground work's own first pull request merges
on top of it.

**Why.** A free database pauses after 72 hours without a query, and a scheduled workflow runs only from the default
branch.

## E25 · The founder's decisions of 26 December 2026 on the open questions (26 December 2026)

**Decided.** The founder answered the questions that phase A had collected. Each answer is written where it
applies; this entry is the list.

| Subject | Decision | Where it is written |
|---|---|---|
| A false match of the hard block | A narrow exception for each case, with its own test, decided by the founder. No agent adds one, and a museum cannot add one in its own files | `08-editorial-method.md`, section 6; `tools/safety/blocked.ts` |
| The name of the Ottoman fiscal calendar (entry 72) | Free directly after a year, or two years, from 1200 to 1345. Caught everywhere else | `tools/safety/blocked.ts`, `tests/safety.test.ts` |
| The code of one journal of Indonesia's research agency (entry 33) | Free on that one host: in its address, in the name of its harvested file, and in the identifier of its manifest line. Caught everywhere else, and in capitals | the same two files |
| The blocked list | It stays a file of this public repository. No copy of hashes replaces it | `tools/safety/blocked.ts` |
| Turkey: the Kurdish armed group | Not named: "an armed Kurdish group" | Turkey's `05-editorial-frames.md` |
| Syria: the movement of Hama, 1982 | Not named: "an Islamist movement" | Syria's frames |
| Fifteen officials whom the harvest's test by connections had held back | Named normally, on the founder's word of 27 December 2026, given to the ground-work session. The list is private; Syria's head of state is not on it | none: the names left the private list |
| Syria: the head of state since 2025 | By office only, for as long as the list holds the group that led the offensive of 2024 | Syria's frames |
| Sudan: the paramilitary force of the war since 2023 | Named, as the army is | Sudan's frames |
| Sudan: the Islamist movement of 1989 | Not named; a person who cannot be told without it has no record | Sudan's frames |
| Indonesia: the armed Papuan independence movement | Not named | Indonesia's frames |
| Algeria: the Islamist party that was legal from 1989 to 1992 | Named. The armed groups that followed are not | Algeria's frames |
| Yemen since 2014 | "An armed movement from the northern highlands" and "the authorities in Sana'a". The attacks on ships in the Red Sea are told in one neutral sentence with UN sources | Yemen's frames |
| The form of the sentences on modern violence | Kept. The closing sentence states the naming rule | each museum's frames, section 4 |
| The order of voices for the Ahmadiyya and the Ibadis | Kept: the community's own account first on its own page, the Sunni account first on shared questions, a label on every page | Pakistan's, Indonesia's and Algeria's frames |
| "CC BY-IGO" without a version | Not open. A line is open only when its own statement names CC BY 3.0 IGO (or 4.0) in full or links to that deed | `contracts/`, `tools/ingest/lib/licence-class.ts` |
| "No restrictions" on Wikimedia Commons | Accepted for a named public institution's statement about its own collection, for a work dated before 1930. Others stay out | `contracts/commons.md` |
| "Public domain" without an accepted reason | Held. Phase B reads each file's Commons template by program | `contracts/commons.md`, work order E-14 |
| The scanned maps of a university library | The series made by agencies of the United States government are accepted. The rest are held for a look at each sheet | `contracts/maps.md`, work order E-09 |
| Arabic books printed in 1931 or later | A record and citations by page. No quotation over 40 words, no picture of a page | `contracts/library.md` |
| Transcriptions of three early journals made by a third party | A record and citations by the printed page. No text of the transcription is quoted | `contracts/library.md` |
| The Berlin coin cabinet | On, with a cap for each mint and period | `contracts/objects.md`, work order E-13 |
| R2 writes of the eight full first deploys | Paid once: they may run in one month, for about US$6 to US$10 | `docs/runbook.md` |
| One token so that a run in this repository can start a museum's graph workflows | The founder creates it. Until it exists, the graph workflows are started in each museum | `docs/runbook.md` |
| Registry subjects without an identifier | Phase B reads the identifiers from the downloaded data dump | work order E-03 |

**Why.** A museum cannot be written while a name, a licence or a price is open, and none of these was an agent's
to decide. The founder took a second opinion on a brief of all the questions and then decided.

**To reverse.** Each line is the founder's. A change is a new decision of the founder, written here with its date
and in the file that the third column names.

## E26 · The list deploy can start a museum's own graph sync, with a token that reaches only the eight museums (26 December 2026)

**Decided.** The founder decided on 26 December 2026 to create a fine-grained token with Actions: read and write
on the eight museum repositories only, and to store it as the secret `MUSEUMS_ACTIONS_TOKEN` of the engine's
repository (E25). `deploy-countries.yml` has an input `graph`, off by default, and a job `graph`. With the input, a
production run starts `neo4j-sync.yml` on `main` of each museum of the list when every deploy of the list has
succeeded, waits for its end, and fails when the sync does not end as a success. A plan-only run starts a dry run.
A UAT run starts no sync. Without the secret the job says so and fails, and no sync is started. E10 stands for the
rest: the sync runs in the museum's repository with the museum's own secrets, the engine holds no connection to a
graph database, and the graph Worker and its connection are deployed from the museum's repository. So the first
deploy of a museum is still started there.

**Why.** One run for a list of museums that are live already, their graphs included (E10, "To reverse"). The token
reaches the Actions of eight repositories and nothing else: it reads no code and no secret. It can start every
workflow of a museum that a person can start by hand, not only the sync. So the job is small, and
`tests/deploy/workflows.test.js` holds each of its rules: the token is in the environment of two steps and of no
other place in any workflow, no script prints it or holds an expression, the repository is made from a slug of the
registry, and the workflow file, the branch and the one field `dry_run` are fixed.

**Set aside.** A sync for each museum whose own deploy succeeded. The deploys are one matrix job, and a later job
reads only the result of the whole matrix; to read the result of one museum, the job would need a permission
beyond `contents: read`. So one museum that fails keeps every sync of the list from starting. Also set aside: a sync
after a UAT run. A museum has one graph database, not one for each environment, and the deploy design names no
environment as its owner.

**To reverse.** Remove the input and the job, and delete the secret and the token. Without the secret nothing in
the engine can start a workflow of a museum.

## E27 · Lists of people who are left out stay private, and no code of them enters a repository (26 December 2026)

**Decided.** The gate refuses a record whose Wikidata number stands in one of three private lists on the drive
(`docs/engineering/03-data-and-ingest.md`, section 6a). An import without the lists stops. A repository holds only a
mark that the check ran. The earlier design of `contracts/im.md`, a list of salted hashes in `schema/`, was never
built and is withdrawn.

**Why.** The ground work found that the reader of words lets a person through who is tied to a listed organisation
only by a link. And a hash does not hide a Wikidata number: there are about 130 million numbers, a computer tries
them all in minutes, and a salt in the same repository is known to whoever reads it. A public list of such people,
some of them living, would do the harm that the rule is there to prevent.

**Set aside.** A keyed hash with the key as a secret of the repository. It would let CI ask the list itself. But every
workflow of a repository can read its secrets, and nine repositories would hold the key.

**To reverse.** Nothing is lost by going back to an open list; what was public once cannot be made private again.

This decision was made by Claude Opus 5.6, after the session's model had changed. It is one of the points that the
founder's report lists for a look by the stronger model.

## E28. The order of the accounts follows the commission on every kind of page (26 December 2026)

**Decided.** The eight frames documents had other orders than `schema/perspectives.json` for the kinds D, E, F and G. The
file holds the commission's rule, so the documents were corrected and the file was not: section 4 of
`docs/engineering/08-editorial-method.md` says which order each kind of page has.

**Why.** The commission makes the academic view the default for the time before Islam, and asks for Sunni sources, then the
academic view, then any other view in the Islamic era. The founder's answer on two communities (E25) says that the Sunni
account comes before the community's own on a shared question; it does not say where the academic view stands. The
builder of Algeria's slice found the contradiction, because the check refused the page.

**Set aside.** New orders in the engine for these kinds. They would have made the check pass for documents that differ from
the commission.

**To reverse.** One entry of `orders` or `kinds` in `schema/perspectives.json`, and the rows of the eight documents. The
founder's report names the three points. This decision was made by Claude Opus 5.6.

## E29. What the first slices and the readers of the orders asked of the engine (26 December 2026)

**Decided.** The engine gets the points of this table. They come from the builders of the first slices and from readers who knew nothing of the
work; where the specification does not say which of the two asked, the table says so. Each point that is code has a test; C, F and R are documents.

| Point | What | Why | Who asked |
|---|---|---|---|
| A | The gate asks three private lists of every record and stops without them; `museum private:check` writes the mark that CI reads | E27 was decided and not built | not recorded |
| B | `schema/caution.json` must have its three patterns; whoever stands on the side of an organisation alone is left out too | a missing pattern matched every person; a link can stand on the other item only | not recorded |
| C | `contested` in `ingest/wikidata.json`: contract and order E-03 | places had the key, persons and events had none | not recorded |
| D | `ingest/alt.json`: the museum's own text for a picture | the title of a file is no text for people who do not see it | not recorded |
| E | A chapter without `end` is the open one; the note of the areas says whose choice they are | a list without the key meant the same and was read otherwise; the note spoke of an administrative division, which not every museum follows | not recorded |
| F | "Files that several orders write" in the orders' README | several orders change the same files, and no rule said how | not recorded |
| G | The founder's sentence on armed groups passes `own-voice`, whole and unchanged, and nothing else does | the founder approved it word for word (E25) | not recorded |
| H, I, P | The cutting of the typefaces: the characters that a file really holds, one fallback for each weight, large tables, licences in subfolders, a face that waits for its first record | `fonts` called right files stale, and `--whole` failed on Harmattan's table | not recorded |
| J | `museum publish:plan`: a first publish against an empty folder, without a key and without a network | a slice must show its plan, and only the founder starts a workflow | not recorded |
| K | `pack.ts --family cards` plans the cards of the records | it looked for them among the pictures and planned 0 | the builder of Syria's slice, who worked round it |
| L | `aria-current="true"` in the header, for a page below a header page | `shell` allowed `"page"` alone | not recorded |
| M | Data files of their own for records with texts under CC BY-SA; `x.facts_only` | the build stops on a data source under that licence, for example Heidelberg's inscriptions | not recorded |
| N | A face whose licence reserves its name is served under the name of its role | condition 3 of the SIL Open Font License | not recorded |
| O | `ingest/unit-lines.json`, `record` of a unit, `museum unit-lines`; the runbook says what writes what `check:launch` reads | nothing wrote what `places-complete` reads | a cold reader, and the writer of Pakistan's orders |
| Q | The check `written` names a text whose record gets no page | such a text passed every check in silence | a cold reader |
| R | The runbook says that a museum's numbers come from its own order of the first publish | the table was read as if it had them | a cold reader |
| S | `second-reader` says of each page and card that waits what will fail once it is read: letters that no cut typeface holds, and links to addresses that the site does not have; `fonts:subset` cuts the letters | `fonts` and `links` see built pages alone, and would fail on the day on which the page is read | not recorded |
| T | When `gap-stated` and `nothing-serious` are both true, the line of a second reader says `gap-stated` | two readers of Iraq gave one each | not recorded |
| – | `tools/cite/verify.py` leaves a file alone that holds the same results in another order or form | one changed sentence rewrote 21 files of Algeria | the coordinator, from Algeria's slice |

**Set aside.** `museum proof <order>`: Pakistan's `docs/work-orders/proof.py` has 506 lines and 14 commands, and most of them read files that only that museum has (its table of accounts, its list of stories, its
base lists, the form of its orders). What is general in it (words and citations of a text, distances of a road, names that must have a page) is not small, and is worth an order of its own. An
automatic flag `contested` from Wikidata: a tool does not decide what is contested. A sentence for each combination of licences: the line of the terms is built from parts.

**To reverse.** Each point is one module or one key, named in the documents of its part. Point N cannot be reversed without the permission of the holders of the names. This decision was made by Claude Opus 5.6
after the coordinator's specification; the founder has not looked at it.

## E30. The look and the behaviour of the eight maps (27 December 2026)

What was missing: the contract of the maps said how a museum builds its land, and nobody had said in which colours. The page
that a visitor moves had no order at all: E-09 ends with two archives that no script reads. The eight museums' own documents
each describe a map page, and each in its own words.

**Decided.**

1. **The colours of the eight maps are final.** Each museum has one file, `site/map-styles.json`, copied letter by letter
   from the lead's design. Its `background` is the ground of the page, and its `point` is a colour that the museum has
   already. The keys and the check `map-styles` are in `contracts/maps.md`, section 4.1. The idea of each:

   | Museum | The land is |
   |---|---|
   | Turkey | a surveyor's sheet: cool grey, clear relief, turquoise water |
   | Iraq | a clay tablet: almost no relief, rivers in lapis |
   | Syria | limestone by day and basalt by night: olive farmland, grey-green water |
   | Indonesia | the sea first: an indigo sea, pale islands, strong relief |
   | Pakistan | a page of a manuscript: flat, thin blue rivers, farmland in a faint green |
   | Yemen | relief first: the strongest shading of the eight, terraces in a clear green |
   | Sudan | the Niles: sand without relief, dark broad rivers, a green strip, the wetland of the south |
   | Algeria | shares of land: a white north, a tan desert, a firm line of the coast |

2. **The engine gives the behaviour of the moving map and no look.** One reader for eight museums, order E-15: Leaflet and
   PMTiles in exact versions, served by the museum itself. Nothing is asked of another host, ever.
3. **The page is whole without it.** The museum's still map and its lists stand first. The moving map is laid over the still
   one only when the land, the index and the first points are there. When one of them is not, the still map stays, and the
   museum's own sentence says so.
4. **A point has a sure position, or it is no point.** Every other place stands in the lists.
5. **The address of a view stands behind the `#`**, as zoom, latitude and longitude. A museum may read a form of its own there.
   So no server learns where a visitor looks.
6. **The visitor's hands come first.** The wheel zooms only when the map has the focus. One finger scrolls the page, two move
   the map. The keys work, and the same places stand as a list under the map. With reduced motion nothing glides.
7. **No border is drawn.** The colours have no key for one, and the tools stop at such a key. Borders of a year are overlays, off at first, each
   with its source and its date. OpenStreetMap draws a border by who controls the ground: it is no source for a border line
   in any museum. The museum's sentence on borders and the whole credit stand under the map, always.
8. **The map page has a budget of its own:** 75,000 bytes of compressed script, loaded on that page alone.

**Why.** Eight maps of one colour would make eight museums look like one, and the ground of the map must be the ground of its
page, or a box appears around the land. One reader is better than eight: Egypt's atlas taught its lessons on a live site (the
page that jumped, filters named "undefined", an atlas without land), and they should be learned once. The land needs 57 KB of
script, so it cannot stay inside a budget that is made for a page of text.

**Set aside.** Tiles of a map service: another host would see each visitor, and it draws borders. A vector map in the browser: it needs a
worker or far more script, and the page policy allows no worker. Colours that the engine works out from a museum's
design: the lead looked at each of the eight. A question mark in the address (`?place=`), which the documents of Turkey and Pakistan have: it
reaches the server. An open ring for a place whose position is rough, which Pakistan and Algeria ask for: a ring on a
sharp map still says "here".

**To reverse.** The colours: one file for each museum, and a new build of its two archives under new names. The reader: it is one module of the kit
and two scripts, and without the call of the kit the page shows the still map. The lead made the choice of the colours; Claude Opus 5.6 wrote it down.

## E31. The second half of what the first slices asked, and the last repairs before the first version (26 December 2026)

**Decided.** The engine gets the points of this table. The coordinator's specification gave the points; the last column says what the builder of the pull request, Claude Opus 5.6, decided where it left something open. A museum's duties
with the new pin stand in the runbook ("When a museum takes a new version of the engine").

| Point | What | Decided by the builder |
|---|---|---|
| Private lists | The third list is made by `tools/safety/private/removed.ts` and by nobody's hand; an empty one is refused. Real lists lie in no repository | the lists of the tests say `made_up`, and only the test museum takes them |
| Who is hidden | No report, plan or table tells which record left for a private list, also not by a gap: a count stands in both files. Records that lost a connection are listed outside the repository | the count in `schema/former.json` is called `closed`, and the check `addresses` wants it to have grown by exactly the lost addresses; it goes down when a record comes back. A row of the museum that names a missing record is counted and not named, and every row left out of a report is kept outside the repository. No line of any check, build or tool names a missing record: `tools/check/lost.ts` counts it. The lock of the flags has a `closed` of its own. An import says of what day the third list is, and warns after 28 days |
| The mark | `museum private:check` reads `docs/`, `registry/`, `derived/` and the root too | the mark holds a hash of the numbers that were asked, and no longer of all bytes: a changed sentence asks for nothing, a new number does |
| Readers | A reader is a model and its role: "Claude Opus 5.6, reader A". A name alone in an older text is its writer. The role parts two readers only for a model with its version; a person is one reader under every role | "writer", "author" and "reviser" are no roles of a reader. "J. Doe", "Doe Jane" and "Jane M. Doe" are Jane Doe. The hash of what a reader read did not change |
| Names | The names of the Rasulids of Yemen are a closed list of whole names, and every other "son of Rasul" is held; the name guard knows Persian letters, and years in names. A year that ends a block and a word that begins the next are two things | – |
| The founder's sentences | One sentence of Turkey and one of Syria pass `own-voice`, whole, each in its museum alone (E25, number 24) | – |
| Share-alike data | The licence stands in the name of the file, in `data/index.json` and in `data/LICENCES.txt` | one file for each exact licence, so CC BY-SA 3.0 and 4.0 are two files; the ODbL file has the same form; `texts.jsonl.gz` keeps its name |
| Text of a law | The class `law-text`: the text as a state published it, never a private translation, and only when the statement is that phrase and nothing beside it | a translation by the state has the class |
| Records with another home | A list by hand may say `own`, checked against the registry; `museum shared` prints what a museum owes | an `own` that the registry does not have is refused too; such a record is written by the museum, so the rules for its own voice hold |
| A frame on an imported record | `ingest/frames.json` puts it there, and the record has no page until two readers have read | a record of a list by hand keeps its frame in the list; the flag `below-floor` may stand on every class that has a page, and is not in the text that readers read; a place that waits is named on the pages of other records, without a link, and still gives them its area |
| A stated gap | One account of a page may be the sentence "The museum has found no published text of <the group of its label>." without a source; then the second reader answers `gap-stated` | "one page" is one part in a story; a citation or one word more than the name of the group is refused; the words left to others are not in it |
| The source of a holder | Its id is read from the museum (`schema/holders.json`, else the host in `schema/sources.json`); no tool has one in its code | where a row of the holder is there, it alone counts |
| Heights | Wikidata's sourced number, else the height model of Copernicus, rounded to 10 m | only for the exact point of a settlement or a site, by the middle of nine cells; the tool is built with order E-01, step 18 |
| Looking copies | `derive.ts --waiting` makes them and prints the hash that the line of a reader needs | asked by nobody: the walk of the duties on Syria could not be finished without it |
| The first version | A museum can be pinned to a version or to a full commit, and `tests/deploy/from-a-tag.mjs` proves both in CI | a branch is never taken for a version |

**Why.** A stop without a way out, a duty that names no command, and a report that hides a name but shows its place all cost a museum more than the repair costs the engine.

**To reverse.** Each point is one module or one key, named in the documents of its part. The founder has not looked at this decision.

## E32. The founder's decisions of 27 December 2026 (UTC)

1. **The first deploys go to the preview addresses only** ("Preview addresses only"). The eight previews went live on this day.
   The public addresses wait for the founder's own word, and the launch check stays as strict as it is.
2. **The graph of each museum is loaded** ("Yes, load it"). Eight dry runs came first, then Yemen alone, then the other seven.
   This was a yes to that load. A later load is again the founder's to start or to allow.
3. **Every website is visited in Chrome on the Mac** ("Yes, everything"), and downloads go through Chrome too. No script, API or
   curl against a website. The ground work's own large downloads are the exception ("Keep downloads running").
4. **A scan is read with Apple Vision on the Mac**, one job at a time, agreed with the ground work first.
5. **ChatGPT and Gemini give leads, never sources.** Each lead is opened and read before anything rests on it.
6. **Sites whose `robots.txt` turns AI readers away may be used in Chrome on the founder's Mac**, under their authority ("Yes, use them").
   Scripts still obey `robots.txt`. No login, paywall, CAPTCHA or bot check is passed, and a page that is refused stays closed. The
   licence of each file still decides whether it is published or only cited.
7. **A museum opens at its public address when it is full** ("Fill them first"). The founder first asked for all eight on the public addresses;
   eight plan runs showed that `check:launch` stops each of them by its fullness alone (coverage, places, ways in, shared subjects), and
   its safety checks pass. The founder chose to fill first over an early opening with an exception. The check stays as it is.
   The pictures of Turkey, Iraq, Syria and Indonesia lie in the production bucket already; no page shows them yet.

## E33. A closed site binds programs, and Chrome may read what only `robots.txt` closes (27 December 2026)

**Decided.** This carries out point 6 of E32 in the check `closed`.

- A row of a museum's `schema/closed-sites.json` has three words: host, reason, day. Such a site is closed to the museum in every way: a bot
  check, a refusal, a holder's terms, a decision of the museum. No page of it is a source.
- A fourth word, `"programs"`, says that only the `robots.txt` of the site turns programs away. No script opens it. A page of it is a source when
  its own row in `schema/sources.json` says that it was read in Chrome, and on which day: `"read": "chrome", "read_on": "2026-12-27"`.
- Where two rows fit one address, a site and its subsite for example, the strictest speaks.
- Without the fourth word nothing opens. So every row of today stays as strict as it was, until somebody has read its reason and added the word.

Beside it: no check names a missing record by its preview card (`cards/<class>/<name>.jpg`) any more, and the advice of the check `addresses` takes the
lock of the flags and the stamps of the import back too, because with today's stamps the next import says "nothing new".

**Why.** The founder allowed the reading, and the check could not tell a page that a person may open from a site that shuts its door on everybody.

**To reverse.** Take the word `"programs"` out of the rows; the check then refuses their pages again.

<!-- Copied on 27 December 2026 with the changes of R-15 (UPSTREAM.md). Of E34 we took the closed test addresses alone (S70, S73); E36 is switched off (S71). E35 and E38 belong to parts that we do not have. -->

## E34. A museum may open while it is still being filled, and UAT is closed (27 December 2026)

**The founder's words.** "please deploy to production and stop deploying to uat ... all uploads must be done only to R2 production bucket and production url",
and later: "then start media for all 8 then start actual production prod url deployment". This replaces point 7 of E32 ("Fill them first") and, for every
new deploy, point 1 of E32 (preview addresses only).

**Decided.**

- A museum that opens before it is full says so in `museum.json`: `"opening": { "state": "filling", "since": "2026-12-27", "decided_by": "the founder", "robots": "open" }`.
  All four words are needed, and there is no other state. Without the field everything is as before.
- **The launch check** asks everything as before. In this state four checks, named one by one in `tools/check/launch.ts` (`MAY_WAIT`), may have open points of
  fullness: `coverage`, `places-complete`, `ready` (stories, guides, people to start with, typed queries) and `registry` (a subject without its record here).
  The points are printed and counted. What is broken in the same checks fails (no home page, no media index, a graph that does not fit, a faulty registry),
  and so does every other check. A check that is added later never waits by itself.
- **Every page says it** in one sentence above its content, with a link to `/about/`. The engine puts it in; no template changes. A museum may give its own words
  (`filling.line` and `filling.about` in its `site/strings/en.json`). No search text, quotation or preview card has it, and the text that a second reader signs is the same.
- **Crawlers may read from the first day.** The founder: "allow robots, crawlers, ai agents, open the door for anyone, like islam.museum, in the header also allow
  ai", and asked about museums that are still being filled: "Open to all now. All robots may read from day one; each page says it is still being filled". So all eight say `"robots": "open"`: `X-Robots-Tag: all`, an open `robots.txt`, the
  sitemap and IndexNow, as in a full museum. The switch stays: with `"closed"` the site Worker answers `noindex, nofollow`, `robots.txt` closes the site, and IndexNow is told nothing, with `announce_all` neither.
- **Every open museum says it to AI crawlers too**, as islam.museum does: `Content-Signal: ai-train=yes, search=yes, ai-input=yes`, as a line of `robots.txt` and as a
  header of the site Worker's answers. A closed host sends neither. The smoke test asks for all of this in both cases.
- **UAT is closed for good.** Every run for it stops before anything is built or uploaded. The one place is `closed_environments` in `registry/countries.json`:
  a later decision takes the line `uat` out, and nothing else has to change. Production is the default of the Media workflow and of the list deploy.

**Why.** The founder wants the museums at their public addresses now. A visitor, and whoever reads with a program, is told on every page that it is not full yet.

**To reverse.** For one museum: take `opening` out of its `museum.json`. The next deploy needs a launch check without an open point, and announces every page.
To keep crawlers away until then: `"robots": "closed"`. For UAT: the line in `registry/countries.json`.

## E36. Every museum has an open API and an MCP server (27 December 2026)

**The founder's words.** "is there an open API for each of the museums being created, if not please create api and make sure the ai knows it exists for the website and make it accessible for the AI, the api should be like the islam museum api one."
And later: "mention the API and mcp on the landing page bottom navigation and in any headers for AI to let the AI and crawlers know about them."

**Decided.**

- The engine builds the API for every museum, at the addresses and in the shapes of islam.museum. Where Egypt has another name for the same thing, a record has both names if they do not contradict. The differences are listed in
  `docs/engineering/02-architecture.md`, section 7d.
- It publishes what the open data publishes and nothing else. Read-only, no key, no account, any origin.
- **A doubt of the source goes with the fact**, in every answer: the precision of a year, `cert` and `note` of a tie. So the graph database holds `cert` and `note` too. The second reader found that the first draft lost both.
  The third reader found four more places: the note of a date ("before"), the way upward in a provenance, answers of more than 25 records, and the terms of borrowed words. An answer that leaves something out now names what, and how to ask for it.
- **Unknown is closed.** A record that rests on a source whose licence nobody knows stops the build; it never comes out as CC0. Words of islam.museum are CC BY-SA 4.0 with credit until the founder answers.
- It is named in the head, the footer and the `Link` header of every page, in `llms.txt`, in `robots.txt` and in `/.well-known/api-catalog`. The engine puts the two links into the footer; no template changes.
- **One file for each record up to 4,096 records, then 4,096 packs.** A museum changes from one form to the other by itself.

**Why this form of the records.** The numbers are for 50,000 records of 4.3 KB, the average of Turkey today:

| | One file each | Packs of Egypt's form |
|---|---|---|
| Writes when the form of all answers changes | 50,000 | 4,096 |
| Writes for one changed record with ten ties | about 11 and the lists | about 11 and the lists |
| What the Worker reads for one record | 1 object of 4 KB | 2 reads, the second of 53 KB (112 KB at most) |
| Time to find it there | none | 0.01 ms, far below the 10 ms of the free plan |
| Proof after a deploy | the live file against the build | the live pack against the build, and the record inside it |

Below 4,096 records the packs would be more files than the records: 4,096 instead of 120 in Turkey, and over the `max_writes` of 2,000 that seven museums have. So the limit is the number of the packs. A museum that comes near it needs a higher `max_writes`
in any case: its pages alone are more. That is a line in its `museum.json`.

**To reverse.** The packs: raise `PACK_FROM` in `workers/site/src/route.js`. The API: take `apiFiles` out of `site/lib/meta.ts` and the links out of `site/kit/head.ts`, `site/build.ts` and the site Worker. Programs that use it then break: a public address is a promise.

## E37. An unclear licence is a closed one, and `x.facts_only` is proved (27 December 2026)

**Decided.** After the second reader of order E-11, step 1:

- The reader of licences gives the strictest licence of a line, never the first one; share-alike in any words is never CC0, CC BY or the ODbL; the version is the one beside the name. What nobody can sort is `unknown`.
  This may close a line that a person would open ("CC BY 4.0, Museum of Commercial History"): a person then looks.
- `x.facts_only` holds a closed list of what a bare fact is. A field that nobody thought of counts as words.
- Words that a tool copied from a book under CC BY-SA take the record into the file of that licence. The sentences of a record that names its writer are the museum's own; without this line some 80 records that rest on Wikipedia or another source under CC BY-SA could have changed their file.
- The descriptions of islam.museum are treated as CC BY-SA 4.0, the stricter of two readings, until the founder answers (`docs/work-orders/QUESTIONS.md`).

**Proof on real data.** The 340,298 lines of the manifests and catalogues of the eight museums have 1,711 different statements. The new reader answers 4 of them otherwise: 26 lines of the OpenSyria data set (`cc0` before, `cc-by` now, and
no longer copied until the class of the harvest is right), 2 withdrawn lines, and 2 notes of a catalogue. All 618 records keep their class, their terms and their data file.

**To reverse.** The rules stand in `tools/ingest/lib/licence.ts`, `tools/ingest/lib/words-of.ts` and `site/lib/licence.ts`. This decision was made by Claude Opus 5.6; the founder has not looked at it.

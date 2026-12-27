# Runbook: taking a museum live

The steps of the founder, once, in order, for any museum of the engine. `<slug>` is the museum (`turkey`), `<COUNTRY>`
the same word in capitals (`TURKEY`). How each part works is in
[04-hosting-and-deploy.md](engineering/04-hosting-and-deploy.md).

**Only the founder starts the deploy, media and graph-sync workflows. Plan-only runs and dry runs are included.**
Everybody else prepares a run, says which workflow and which value for each field, and asks. That the secrets work is
no permission to start anything.

**Where to click**: the repository `amado2k5/<slug>-museum` on GitHub → *Actions* → the workflow by its name → *Run
workflow* → branch `main` → the fields → the green button. A run is good when every step has a green mark and the
summary says what is written below.

## Before anything: the protected folders

The clean-up script of the main site, `scripts/r2-cleanup.mjs` in `amado2k5/islam-museum`, works on the same bucket. It
keeps the folders on its list and can delete files older than 30 days in any other folder.

1. **Before the first deploy of any museum, read that script on `main` and confirm that the folder of the museum is on
   its list.** If it is missing, stop and tell the founder. Nothing is uploaded until it is there.
2. **Never run that script with its dry run switched off until its list has every sister folder**: `egypt`, `morocco`,
   `turkey`, `iraq`, `syria`, `indonesia`, `pakistan`, `yemen`, `sudan`, `algeria`.

The deploy and media workflows ask this by themselves, plan-only runs included: they read the list of that script on
`main` before any write, and stop when the folder of the museum is not on it, or when the list cannot be read. So does
`museum check:launch`. All eight folders were on the list on 26 December 2026. No pull request is opened from here.

## The order of a first launch

Media, then the graph, then the site; UAT before production. Each step needs the one before it.

### 1. The museum is ready in git

- `museum.json` names the museum, the pin of the engine and the `floors`: `min_pages`, `max_writes`, `min_nodes`.
- `site/promises.json` says what the museum promises its visitors.
- `.gitignore` lets `museum.json` in and keeps `/.engine` out (`museum-template/gitignore-additions`).
- The caller workflows are on `main`, and **Validate** is green there: five from `museum-template/.github/workflows/`, and
  three that `node tools/workflows/callers.mjs <slug> <folder>` of the engine writes.

### 2. The secrets

| Secret | In `amado2k5/<slug>-museum` | In `amado2k5/museum-engine` |
|---|---|---|
| `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | yes | yes |
| `<COUNTRY>_INDEXNOW_KEY` (one value for the family) | its own | all eight |
| `NEO4J_URI`, `NEO4J_USERNAME`, `NEO4J_PASSWORD`, `NEO4J_DATABASE` | yes, its own database | never |

Start **Cloudflare secrets check**, then **Neo4j connection check**, both without fields. Green means that each secret
is set and works for reading. Neither prints a secret or a part of an address.

No part of the connection is ever written down: not in `museum.json`, not in a file of the repository, not in a summary. A
`museum.json` with `graph.instance` stops the deploy: remove the field. Whether the four secrets are those of this museum,
the deploy asks the database itself, before it publishes anything. It prints only `the graph belongs to this museum: yes`
or `no`. A database that no sync has loaded yet, or that is paused, cannot say, and the deploy goes on with a notice.

**Keep the graph database awake** runs once a day by its timer, and may be started by hand. AuraDB Free pauses a database
after 72 hours without a query and deletes it after 30 days paused.

If a run says `<repository>: the secret X is not set`, although the secret is there, the caller could not pass it on.
Tell the engineer: the callers must then name each secret instead of `secrets: inherit`.

### 3. Review the pictures

**Before the first media upload, look at every picture that will go up**: depiction rules, licences, wrong subjects. No
tool of the engine deletes a file of the bucket, so a picture that should not be there is much more work afterwards
(see "A picture must go").

One function of the engine says of every picture whether it is shown (`tools/safety/pictures/rule.ts`; `docs/engineering/02-architecture.md`,
section 5f). Four kinds of picture need a line of a reader in `content/reviews/media.json` of the museum before any file of them is made,
shown or uploaded. The reader is never the importer of the record (`prov.by`).

| The picture | What it does without a line | The line |
|---|---|---|
| A photograph of 1900 or later, or without a date (the kind `photograph`; or any other kind that can hold one, such as `image`, `film` or `plate`, with a year of 1900 or later, or with no year at all). **Not** a holder's picture of its own object: see below the table | it waits: no check fails, and `museum build` and the check `reviewed` say how many wait | one reader: `"answer": "no-people"` or `"people-alive-and-free"`; or `"refuse"`, and then the record must carry `modern-dead` |
| A photograph of human remains of 1900 or later, or without a date, that depicts no object and no person with a year | it waits, and the review mark does not open it | two readers, with `"reason"` and `"second"`: `"answer": "remains-before-1900"`. The reason names the source of the date (the report of the dig, the page of the holder). Then it stands behind its notice |
| A work of art, or a picture of the kind `image` of before 1900, whose words hold a name of the engine's lists (the wide net); a picture of an object or a work that is `about` a record that is never shown, or that shows a monument which shows one; a picture of an event in which a person took part who is never shown, or of a cup, a coin or a book that shows such an event | it waits | one reader: `"answer": "no-figure"`; or `"refuse"`, and then the record must carry `prophet-depiction` |
| A picture whose words name a prophet, a Companion, the household or a scene of the sira; an icon, a miniature, a wall painting, a mosaic, a wayang figure; a picture of a record that is never shown, or of an object or a work that `depicts` or `features` one, or that is `part_of`, `same_as` or `example_of` such an object; a picture of a painting, a print, a leaf, a textile or a thing of an unknown kind that shows an event in which such a person took part; a picture of 1900 or later whose words speak of the dead, the wounded or the detained | the check `depiction` fails and the build ends with an error: withhold it (the flag `prophet-depiction` or `modern-dead`) | two readers, with `"reason"` and `"second"`: `"answer": "no-figure"`, or `"no-people"` / `"people-alive-and-free"` for the words of the modern dead |

```json
{ "v": 1, "reviewed": [
  { "id": "media/…", "reader": "Claude Opus 5.6, reader A", "date": "2026-12-26", "answer": "no-people",
    "saw": "the SHA-256 of the file that the reader looked at, as derived/media/ gives it" },
  { "id": "media/…", "reader": "Claude Opus 5.6, reader A", "date": "2026-12-26", "answer": "no-figure",
    "reason": "The door of the mosque with a line of calligraphy; no person is in the picture.",
    "saw": "…", "second": { "reader": "Claude Opus 5.6, reader B", "date": "2026-12-26" } }] }
```

`reader` is a name and its role behind a comma: a model with its version, or a person (`docs/engineering/08-editorial-method.md`, section 9).

`saw` is the hash of a derived file of that picture. `node .engine/tools/media/derive.ts --waiting` makes looking copies on your own machine of every picture that a line could open, and prints for each the file and its hash. Look at the file, and copy the hash. A line whose file is not in the pack index yet lets the file be made and packed; the
picture opens when the index holds the file and the hash is the same. When the file changes, the line no longer holds. A line for a picture
that does not exist is a fault. A fault takes away the power of a line to open a picture, never its power to refuse it: a line with `refuse` closes
the picture whatever its fault is, and every answer that begins with "refus" counts as `refuse`. **A list that cannot be read stops the build, the
pack and the upload** ("content/reviews/media.json cannot be read: …"): the file is no JSON (a comma too many), a line has no `"answer"` or one that is
none of the five, or a line names no picture. Repair the line that the message names; `museum check depiction` shows every fault. A picture whose
record does not say who wrote it (`prov`) needs two readers and a reason for any answer. A line without `"answer"` is the older form: it needs two readers and a reason, and says `no-figure`.
The reason has 30 characters and five words or more. Two lines may have the same reason only when both show one building or one object.
Two readers are two only when, after folding case, spaces and punctuation, neither name with its role holds the other: "reader A" and "reader B" of one model are two. A role parts two readers only behind the name of a model with its version: a person is one reader under every role, also as one of two writers.

**A holder's picture of its own object needs no look for people.** The rule exempts a picture from the first row of the table when all of
these hold: the objects importer made its record (`prov.by` is `ingest/objects-<source>`); every record that it depicts is an `object/` of the
museum, and there is one; no record that is no object names it; none of the objects is of the kind `photograph`, `postcard`, `negative`,
`film` or `album`; the holder's `medium` or `classification` of each one has a word for a material or a thing that is never a
photograph (`tools/safety/pictures/own-object.ts`: clay, stone, bronze, wood, wool, a coin, a seal, …); no word of the object (medium,
classification, object name, technique, label, description) and no title of the picture says photograph; an object of 1840 or later, or without
a date, is not of paper, no print, poster, book or newspaper and no part of an album; and neither the picture nor an object carries or owes `human-remains`, `prophet-depiction`, `no-depiction`, `modern-dead` or `image-withheld`. Every other row of the
table applies to it. A Commons photograph of an object in a hall is not exempt: it can show visitors, so it waits for its look.

**A word that means something else.** The check `depiction` asks for the flag `human-remains` or `prophet-depiction` when a word of the lists
stands in a record. Where the word means something else there, the message ends with the line that clears it. Copy it under `"clear"` of
`schema/media-review/<source>.json`; two readers complete it (`why`, `reader`, `date`, `saw`, `second`). No word list is changed for it.

**Human remains are judged by the date of the remains, not of the photograph.** A picture of human remains that depicts, or is the `img` of,
an object or a person whose own year is 1900 or later is never shown, also not behind the notice: it must carry `modern-dead`. One that
depicts an object or a person dated before 1900 stands behind its notice after its review mark, whatever the year of the photograph. A
place, a building, an event, a story or a topic dates nothing: such a picture is the second row of the table. The word list of the modern
dead is asked of the picture of old remains too, unless the old object or person carries `human-remains` itself or the picture depicts a person
who died before 1900.
A museum that shows no human remains at all sets `"pictures": { "human_remains": "none" }` in `museum.json`.

A person whose name, Wikidata id or words are those of somebody who is never shown, or who is `member_of` the group of the Companions,
needs the flag `no-depiction`. Only where no list of the engine names the person may two readers clear the record with a line under
`cleared` of the museum's `schema/no-depiction.json`: the same form, with `saw` as the SHA-256 of the record's line as it stands. The entries
`clear` and `seen` of `schema/media-review/` need `saw` and `second` too, and a `clear` also `reader` and `date`.

**The lock of the protective flags.** After every import, and once before the first check with this engine, run `museum flags:lock` and
commit `schema/flags.lock.json`. From then on a protective flag (`prophet-depiction`, `no-depiction`, `human-remains`, `contested`,
`modern-dead`, `image-withheld`) that leaves a record, or that is gone together with the id of its record, makes the check `flags` fail, unless `content/reviews/flags.json` holds
`{ "v": 1, "removed": [{ "id", "flag", "readers": ["one", "another"], "date", "reason" }] }` with two readers who did not write the record
and a reason of 40 characters or more; for a record that got a new id or left the museum the line names the old id. `museum check:launch`
fails without the lock. The check compares the lock with the one of `origin/main` (or of `MUSEUM_BASE_REF`). Where that one cannot be read, the
check says so, and in CI it fails: run `git fetch origin main:refs/remotes/origin/main`.

**Pack again after the upgrade.** A picture that waits or is never shown has no file in the pack index: the check `licences` names each file
that must go ("it must not be in a pack: run tools/media/pack.ts"). `node .engine/tools/media/hidden-files.ts` lists the files on your disk of every
picture that is never shown (`--remove` removes them), and apart from them the files of the pictures that wait. The publisher never deletes, so
look for the keys of both lists in the media bucket and delete them there by hand.

### 4. The media release is public

The packs and the tile archives are files of the release `media-packs` of the museum's repository. Publish the release:
GitHub answers 404 for every file of a draft.

**The two archives of the map** (`contracts/maps.md`, section 6b). The builder of the museum's map order hands over a folder, and
the list `derived/tiles/tiles.json` is on `main`. The founder attaches the two files; nobody else does, because a file of a
public release is public at once. For Syria, with the names that the hand-back gives:

```sh
gh release view media-packs --repo amado2k5/syria-museum --json isDraft,assets --jq '.isDraft, .assets[].name'
gh release upload media-packs --repo amado2k5/syria-museum <folder>/light-<day>.pmtiles <folder>/dark-<day>.pmtiles
gh release edit media-packs --repo amado2k5/syria-museum --draft=false      # only when the first line said true
```

When the first command says "release not found", make it first: `gh release create media-packs --repo amado2k5/syria-museum --draft
--target main --title "Media packs" --notes "Pictures and map archives of the museum."` Never use `--clobber`: other bytes need another name.

### 5. Media

Workflow **Media**, branch `main`, four runs:

| Run | `environment` | `plan_only` | `max_writes` |
|---|---|---|---|
| a | `uat` | on | empty |
| b | `uat` | off | the number of Class A operations that run a printed, or a little more |
| c | `production` | on | empty |
| d | `production` | off | the number that run c printed |

A plan prints the files, the bytes and the operations and writes nothing. A real run is green when both uploads end with
a saved manifest. For scale: 88,259 files (8.3 GB) of the Egypt museum took 24 minutes.

**A picture that only an unread framed page uses is not uploaded**, and is in no pack, no index and no open data file. A
picture that a public record also shows goes up as usual. When the second reader's line is in `content/reviews/pages.json`,
make and pack the picture (`tools/media/derive.ts`, `tools/media/pack.ts`) and add the pack to the release; the picture is
uploaded with the first deploy after its page is read. If the page is changed later and waits again, the picture is not
taken from the bucket by itself: see "A picture must go".

### 6. The graph

Workflow **Neo4j sync**, branch `main`: first `dry_run` on, `allow_large_delete` off, `min_nodes` empty. Read the plan in
the summary: how many records are loaded, how much of each limit they use, and what each step leaves out. A dry run asks no
database; `museum graph:plan` prints the same plan on any machine. Then the same with `dry_run` off. The run says first
`the graph belongs to this museum: yes`, then what it will write and remove. A second real run on the same commit writes
nothing, which proves the first.

**The first real sync of a museum is a dry run, then a write into an empty database.** The statements of the sync have not met
a real Neo4j: the tests use a stand-in. So look in the Aura console first that the database holds no node, compare the counts
that the run prints with the plan, and open `/api/graph/health` once the site is there. Do not go on to the next museum before the first is right.

A dry run holds no secret and may start on any branch. Each run checks the records first (`museum check:records`), and a failure stops
it before the write. While a run writes, the graph service answers that the graph is being loaded; every page is complete without it.
The site can be deployed while the database is empty; the smoke test then prints a warning.

### What writes what the launch check reads

`museum check:launch --list` prints what is open. Nothing in the list below is written by the check itself, but for `derived/coverage.json`.

| Check | It reads | What writes it |
|---|---|---|
| `flags-lock` | `schema/flags.lock.json` | `museum flags:lock`, after every import |
| `verified` | notes `verify-at-launch` in `content/` | a person verifies the sentence and takes the note out. No command does |
| `coverage` | the texts, the pictures and the records; `floors` of `museum.json` | the writers' orders and `museum ingest`; the floors are measured from the museum's own build and written by hand |
| `places-complete` | `units` and `unit_key` in `schema/admin.json`; the key and the lines on the place records | `record` of each unit by hand, after the proposals of `museum unit-lines`; the lines by hand in `ingest/unit-lines.json`; `museum unit-lines --fill` for the ages of which the museum holds nothing; then `museum ingest` puts both on the records |
| `ready` | the stories, `schema/search-guides.json`, `derived/media/packs.json`, the graph, `dist/index.html` | the writers; by hand; `node .engine/tools/media/pack.ts`; `museum ingest`; `museum build` |
| `registry` | `registry/subjects.json` of the engine and the records | the museum's orders write the record of each subject that it owes, through `museum ingest` |
| `second-reader` | `content/reviews/pages.json` | the second reader writes a line for each page; `node .engine/tools/check/second-reader.ts <id>` prints the text and the hash `saw`. When `gap-stated` and `nothing-serious` are both true, the line says `gap-stated` |
| `own-voice` | the labels of the museum's own records, `schema/own-voice.json` | a person gives another label or a settled name with its reason; `node .engine/tools/check/own-voice.ts` writes the list of those that wait |
| `protected-folder` | the clean-up script of islam.museum on `main` | the founder; nothing in the museum |

### 7. UAT

Workflow **Deploy UAT**: first `plan_only` on, the other fields empty or off. Take the exact values from its summary, then
`plan_only` off and `max_writes` as the plan says.

- The deploy creates the subdomain and its certificate as a Custom Domain. **Nobody adds a DNS record.** The configuration
  has `workers_dev = false` and `preview_urls = false`: the museum answers at its own name only.
- The first smoke test may wait up to 600 seconds for the certificate. One first certificate took less than 13 seconds.
- Green: the summary has a deploy record with "Smoke test: passed". Look at `https://uat-<slug>.islam.museum` on a phone and
  on a wide screen. Search engines are kept out: `X-Robots-Tag: noindex, nofollow`.

### 8. Production

Workflow **Deploy production**, branch `main`. First `plan_only` on. Its launch check lists every point that still stands
between the museum and its opening; a real run stops while one is open. Then `plan_only` off, `max_writes` as the plan
says, `allow_deletes` off, `announce_all` off (a first deploy tells IndexNow of every page by itself).

For scale: the first deploy of Egypt needed 150,628 operations and 1,145 seconds.

### 9. What to look at after the first production deploy

The smoke test has asked for all of this. Look once with your own eyes:

- `https://<slug>.islam.museum/` and one page of each kind;
- `/robots.txt`: `User-agent: *`, nothing disallowed, and the address of the sitemap;
- `/sitemap.xml`, and one sitemap that it names; give the address to the search consoles;
- `/llms.txt`;
- the header `X-Robots-Tag: all` on a page (developer tools → network);
- the last step, **Tell IndexNow which pages changed**. A new host may be answered with 403 first; the tool asks again. A
  warning there does not matter to the visitor: start a later deploy with `announce_all`.

### 10. The second, small deploy

**The deploy path of a museum counts as proved only after a second deploy.** Change one sentence on one page, merge it, and
start **Deploy production** with `plan_only` on, then off. Compare:

| | It must be |
|---|---|
| Files written | the pages that changed, the sitemap or search files that name them, nothing more |
| Files deleted | 0 |
| Class A operations | the files written and a few saves of the manifests |
| The page in a browser | the new sentence, at the latest 300 seconds after the deploy |
| A stylesheet and a script | "every … of this build" green in the smoke test |

A second deploy that writes thousands of files means that the build is not the same twice. Do not deploy again; find the
cause.

## The fields of each workflow

To be filled for each museum **from a plan-only run on `main`**, never from another museum. Write the filled table into the
museum's own repository. **A museum's numbers come from its own order of the first publish**, which took them from that run; the
table here has none, and says only which fields there are. Before anybody has started a run, `museum publish:plan` gives the
files, the bytes and the writes of a first publish on the machine that holds the build: no key, no network, nothing uploaded.

| Workflow | Branch | Field | Value |
|---|---|---|---|
| Media | `main` | `environment` | `uat`, then `production` |
| | | `plan_only` | on, then off |
| | | `max_writes` | *to be read from the plan-only run* |
| Neo4j sync | `main` | `dry_run` | on, then off |
| | | `allow_large_delete` | off |
| | | `min_nodes` | empty (`floors.min_nodes`) |
| Deploy UAT | `main` | `plan_only` | on, then off |
| | | `max_writes` | *to be read from the plan-only run* |
| | | `allow_deletes` | off |
| Deploy production | `main` | `plan_only` | on, then off |
| | | `max_writes` | *to be read from the plan-only run* |
| | | `allow_deletes` | off |
| | | `announce_all` | off; on after a deploy whose smoke test failed |
| Deploy countries (in the engine) | `main` | `countries` | `<slug>,<slug>` |
| | | `environment` | `uat` or `production` |
| | | `media` | off |
| | | `plan_only` | on, then off |
| | | `max_writes` | empty (`floors.max_writes` of each museum) |
| | | `graph` | off; on for a production run that also starts the graph sync of each museum |

## R2 writes are shared

About one million Class A operations a month are free **for the whole family** (Egypt, Morocco and the eight), not for
each museum. A write that the bucket refuses because a condition failed still counts. Deletes are free. One full rewrite
of a museum the size of Egypt is about 147,000 writes (Egypt wrote 146,803 files in one deploy). Media uploads and UAT
count too: UAT and production together write a museum twice.

Prices, read from Cloudflare's price page on 26 December 2026: the first million Class A operations of a month are free;
after that, US$4.50 for each million. Storage: 10 GB-month free, then US$0.015 for each GB-month (US$0.0185 from 2027).

### Rules of spacing

- No more than one first deploy, or one full rewrite, a day.
- Before each, add up the operations of the month so far (Cloudflare dashboard → R2 → metrics) and the number of the plan.
  Keep a fifth of the million free for repairs. The founder accepted the price of the eight first full deploys on
  26 December 2026 (the table below). For any other full rewrite that does not fit, wait for the next month or ask the
  founder.
- A change of the frame of every page (header, footer) is a full rewrite. Collect such changes.
- The plan-only run of a deploy prints the number of writes. Read it before you start the real run.

### The first deploy of each museum: its thin slice

The thin slice is small. The number is the count of files of its build, written once to UAT and once to production,
plus its pictures and map tiles. All eight fit into one month many times over.

| Order | Museum | Files of the build | Pictures and tiles | Writes, UAT and production | Proposed day |
|---|---|---|---|---|---|
| 1 | turkey | <slice> | <slice> | <slice> | day 1 |
| 2 | iraq | <slice> | <slice> | <slice> | day 2 |
| 3 | syria | <slice> | <slice> | <slice> | day 3 |
| 4 | indonesia | <slice> | <slice> | <slice> | day 4 |
| 5 | pakistan | <slice> | <slice> | <slice> | day 5 |
| 6 | yemen | <slice> | <slice> | <slice> | day 6 |
| 7 | sudan | <slice> | <slice> | <slice> | day 7 |
| 8 | algeria | <slice> | <slice> | <slice> | day 8 |

The order follows the harvest (the first three have the most material) and puts the three scripts that are hardest to
set, and the right-to-left pages, in front of the founder first. One a day leaves a day to look at each museum on a
phone before the next. The small second deploy of each museum (go-live step 9) is a few writes.

### The first full deploy of each museum, after phase B

Until a museum's own plan-only run gives its number, count it as Egypt: 147,000 writes for each environment, 294,000 for
UAT and production together, pictures not counted.

| Way | What it means |
|---|---|
| **Paid in one month (decided)** | Eight museums are about 2,350,000 writes. The first million is free; the rest is about 1,350,000, about **US$6**, once. Pictures and repairs can bring it to about US$10. **The founder decided this on 26 December 2026:** the eight full first deploys may run in one month, one a day |
| Free tier only (not chosen) | 800,000 writes a month can be used (a fifth stays free). That is two full first deploys a month: the eight would take four months |
| UAT smaller (not chosen) | A UAT that holds one in ten pages of a museum halves the writes. The engine does not have this |

The table of each museum's real numbers is kept here, filled from its plan-only runs:

| Museum | Full first deploy: writes from the plan-only run | Month |
|---|---|---|
| turkey | to be read from the plan-only run | |
| iraq | to be read from the plan-only run | |
| syria | to be read from the plan-only run | |
| indonesia | to be read from the plan-only run | |
| pakistan | to be read from the plan-only run | |
| yemen | to be read from the plan-only run | |
| sudan | to be read from the plan-only run | |
| algeria | to be read from the plan-only run | |

## When a run fails

| What the run says | What to do |
|---|---|
| `… may not start this workflow` / `only from main` | start it as the owner, from `main` |
| `<repository>: the secret X is not set` | set it in that repository |
| `museum.json names the museum …, whose repository is …` | `museum.json` was copied from a sister: correct it |
| the checks, the tests or the build | nothing was written; correct the cause on a branch |
| `the number … is not known` | write it under `floors` in `museum.json`, or fill in the field |
| a file of the smoke test is not in the commit | run the tool that the message names, commit, start again |
| the launch check | close the points it lists |
| media or tiles are missing in the bucket | start **Media** for that environment, then the deploy again |
| `refused` by the publisher | nothing was written; if the number is expected, start again with the field that it names |
| `is not a manifest of version 1` | stop; an object under `<slug>/_meta/` is not what the tool wrote |
| stopped while uploading | start the same workflow again: it goes on where it stopped |
| Wrangler | the files are published; read the message, start the deploy again |
| **the smoke test** | the files are published and IndexNow was told nothing. Correct the cause and **start the next deploy with `announce_all` on** |
| `the edge still gives an old copy` after 600 seconds | the clock of the Worker must prevent this: treat it as a defect |
| `the graph belongs to this museum: no`, `carries the stamp of another museum` | the four `NEO4J_` secrets are those of another museum: set this museum's own in its repository |
| `the database has no stamp and is not empty` | somebody loaded it by another way: look at it in the Aura console before anything else. Nothing was written |
| `the run would remove … stored nodes` or `stored relationships` | records left the museum, or the checkout is not whole. If it is meant, start again with `allow_large_delete` on |
| `The graph is being loaded`, and no run is at work | a run broke off: start **Neo4j sync** again with `dry_run` off; it ends the load |
| `with what no sync writes, and its limits are …` | somebody put other nodes into this database: look at them in the Aura console. Nothing was written |
| `the projection has … nodes; the least is …` | records are missing, or `floors.min_nodes` is too high |
| `the database could not be reached`, `did not answer in time`, `after 4 tries` | it may be paused: resume it in the Aura console, then start the same workflow again; it goes on where it stopped |
| `The graph database could not be asked` | a `NEO4J_` secret is missing or misspelled, or the user name or the password is wrong |
| `museum.json holds graph.instance` | remove the field from `museum.json` |
| `The secret MUSEUMS_ACTIONS_TOKEN is not set. The graph sync of … was not started` | the deploys are done. The founder sets the secret ("The token for the graph step"); until then, start **Neo4j sync** in the museum's repository |
| `did not answer about neo4j-sync.yml`, `refused the start of neo4j-sync.yml` | the token has expired, or it does not reach that museum. The founder makes a new one; until then, start **Neo4j sync** in the museum's repository |
| `graph` was on in a production run, and the jobs **Graph sync** were skipped | one deploy of the list failed, and then no sync is started. Start **Neo4j sync** in the repositories of the other museums, or start the list again without that museum |
| `is not on the list SEPARATE` | stop: the clean-up of the main site would delete this museum. The founder adds the folder there first |
| `it is not known whether the folder … is safe` | GitHub did not give the script, or its form has changed: start again later, then tell the engineer |
| `are in the bucket with other bytes` | a picture or a tile archive changed under an old name: give it a new name in its list and where it is used |
| `blocked entry N` | the text names a listed organisation. The number is the place in the list of `tools/safety/blocked.ts`; take the name out of the file and line that are given |
| `row(s) name what the museum does not hold` | a file names a record that is not there, and the screen never says which. Run the same command on your own machine and read `lost-rows.json`, whose path it prints. Copy nothing of it into a repository |
| `needs the flag no-depiction`, `Withhold it`, `should carry the flag`, `it must not be in a pack`, `carried the protective flag`, `run "museum flags:lock"` | see "Review the pictures" |

## Roll back

There is no button. Revert the change on `main` through a pull request and start **Deploy production**. If the earlier
build lacks more than 2% of the live files, the run asks for `allow_deletes`. Media are never deleted, so an earlier build
finds its pictures. For a fault of the engine, revert the commit that moved the pin.

## A picture must go

Hiding a picture on the pages does not delete it: the publisher never deletes media, and its address still answers.

1. Take the picture off the pages and out of the media index, merge, and deploy.
2. Open the summary of that run, "Media that no page names". It lists the objects of the picture (every size) and their
   addresses. The step runs in a plan-only run too. The list also has sizes that no page happens to use: delete what
   belongs to the picture.
3. In the Cloudflare dashboard → R2 → the bucket, delete those objects under `<slug>/media/`. Do it in
   `islam-museum-search` **and** in `islam-museum-uat`. This cannot be undone; the pack still has the file.
4. In the dashboard → the zone → Caching → *Custom purge*, purge the listed addresses. The edge keeps a picture for a year
   otherwise. No workflow can do this: their token may not purge.
5. Open an address: it must be a 404. A browser that saw the picture may keep its own copy.
6. Take the picture out of the release `media-packs` too if it must not be public at all: the release is public.

The media manifest still says that the bucket holds the deleted files. To bring a picture back later, give it a **new name**.

## Several museums at once

Workflow **Deploy countries** in `amado2k5/museum-engine`: `countries` = `turkey,iraq`, `environment`, `plan_only` first.
Two run at a time, and one that fails does not stop the others. It is for museums that are live already:

- **The first deploy of a museum is started in its own repository.** The engine has no Neo4j secret, so this workflow
  leaves the graph Worker as it is, and a site Worker cannot be bound to a graph Worker that does not exist yet.
- Do not start it while a deploy runs in the repository of one of the museums: the two runs would not wait for each other.
- `media` uploads the missing media of each museum first. If one upload fails, no museum is deployed; start again without
  that museum.

**The graph workflows of a museum run in the museum's repository.** With the field `graph` on, a production run of
**Deploy countries** starts **Neo4j sync** on `main` of each museum of the list when every deploy of the list has
succeeded, and waits for its end (decision E26). It needs the secret `MUSEUMS_ACTIONS_TOKEN`, below. Without the
secret the job says that it is not set, starts no sync and fails. A plan-only run starts a dry run of the sync, and a
UAT run starts no sync. The first deploy of a museum is still started in the museum's own repository.

### The token for the graph step (the founder's own steps)

1. GitHub → Settings → Developer settings → Fine-grained tokens → Generate new token.
2. Resource owner: `amado2k5`. Repository access: "Only select repositories", and choose the eight museum
   repositories (`turkey-museum`, `iraq-museum`, `syria-museum`, `indonesia-museum`, `pakistan-museum`,
   `yemen-museum`, `sudan-museum`, `algeria-museum`). Not the engine, not islam.museum, not Egypt, not Morocco.
3. Repository permissions: **Actions: Read and write**. Metadata: Read-only (GitHub adds it). Nothing else.
4. Expiry: 90 days. Put the day into the calendar; an expired token makes the graph step say so and stop.
5. In `amado2k5/museum-engine` → Settings → Secrets and variables → Actions → New repository secret: the name is
   `MUSEUMS_ACTIONS_TOKEN`, the value is the token. No agent sees, prints or asks for the value.

What the token can do: start, cancel and read workflow runs in those eight repositories, and nothing else. That means
every workflow of a museum that a person can start by hand, a deploy included. It cannot
read or change code, secrets or settings. The step that uses it is the job `graph` of `deploy-countries.yml`.

## One zone for all

DNS, cache rules and script settings of `islam.museum` hold for every museum at once. They are the founder's. No tool
changes them, and a change made for one museum is a change for all.

## Phase B: from the ground work to a launch

Another session owns all downloading and all text recognition. The engine has no tool for either.

1. **Import what the manifests hold.** Read the state of the country in
   `/Volumes/LaCie/country-museums/HARVEST-STATUS.md`: NOT STARTED, GROWING, FINAL or HANDED OVER.
2. Build, check and review with what is there. A country that is GROWING may be built, and is not finished.
3. **When the file says FINAL, import a second time**, and check again.
4. Pack the media, review the pictures (step 3 above), and go through the launch.

## When a museum takes a new version of the engine

For the builder of a museum, from top to bottom. It is no part of the launch: the steps of the founder stand above. Nothing here starts a deploy, and nothing is uploaded.
`museum <x>` is `node .engine/bin/museum.ts <x>` in the folder of the museum. `<day>` is the day of today. Set `MUSEUM_WORK`, and mount the harvest: duties 4 and 5 read it. `MUSEUM_OWN_RAW` is the folder of the museum's own files (`ingest/own-manifest.jsonl` lists them): without it,
the import says of each that "its file is not there".
**Before duty 1**, compare the design: `diff site/design.json <engine>/registry/designs/<slug>.json`. When they differ, the check `fingerprint` fails under every version, and CI stops there: first
run `museum design:copy` with a working copy of the engine, merge that in the engine, and take the version that holds it.
A duty that a museum does not have says so in its first words; then go on with the next one.

**No duty is met by silencing a check.** When `second-reader`, `depiction` or `private-lists` stops you, do not set a flag, take away a flag or change a list to get past it. When you think that the check is
wrong, write the case to the engineer of the engine and stop there.

1. **The pin.** In the engine: `node tools/roll/roll.mjs --ref <version> --sha <commit> --countries <slug> --repos <folder of the clones> --write`. For a commit that has no version: `--ref <commit>` alone.
   - Last line: `<slug>: committed (branch engine-<version>)`. The tool leaves your clone on the branch that it had, so go on with `git switch engine-<version>`, then `npm run engine`.
     It commits under the name that git has on your machine: when the museum's commits have another author or a closing line, amend that one commit.
     Last line: `.engine is <version> (<commit>).`
   - It differs: "left (no clone here)": the folder of the clone is called `<slug>-museum`. "left (its working folder has changes of its own)": commit your own work first. A `uses:` line that it names: point that line at the engine by a
     version or a full commit, and run it again. "museum.json: engine.ref must be a version" from `npm run engine`: you are still on the old branch, whose `tools/engine.mjs` is older.
2. **The museum's own code.** `.engine/node_modules/.bin/tsc --noEmit -p .`
   - No line at all. A build would say less: it stops with the bare message of the first mistake.
   - A museum without a `tsconfig.json` (Turkey and Indonesia) cannot run it: tsc prints its help, or that it cannot find a project. Take the file of another museum, or look for the two calls below by
     hand. When the build stops with `text.split is not a function`, it is the second of them: a `plain()` around a finished text. Syria's `tsconfig.json` fits as it is.
   - It differs: each line names a file and a place. Two calls changed. `picturesOf(r)` is `picturesOf(store, r)`. The texts that `tensionView` gives (`agreed.text`, `open.text`, `says`) are finished HTML
     with their citations: print them as they are, and take a call of `plain()` around them away.
     `tensionView` takes the `Notes` of the page, so that the citations count on; behind each `says` print `cites(...x.notes)`.
3. **The private lists.** `ls "$MUSEUM_PRIVATE"` (without the variable: `/Volumes/LaCie/country-museums/private`).
   - `hard-block-ids.json`, `office-only-ids.json` and `removed-biographies.json`. Their forms are in `engineering/03-data-and-ingest.md`, section 6a. Do not open them, and never write one by hand.
   - One is missing, or a command says that one "is empty" or "is made up for the tests": stop, and tell the founder's session. The first two come from the ground work, the third from
     `tools/safety/private/removed.ts` (order E-02, step 3). No import runs without all three, and that is right.
4. **The import.** Only when the museum imports from Wikidata: `schema/caution.json` is there with its three patterns (`"(?!)"` matches nothing). Then `museum ingest --on <day>`.
   - For Turkey it took about nine minutes. `museum ingest --quick` leaves out the comparison of the files, for a second run; `museum ingest --plan` after it completes the report of the manifest.
   - A row of `schema/closed-sites.json` whose reason is `robots.txt` alone gets the word `"programs"` (E33). A source from such a site then has `"read": "chrome"` and `"read_on": "<day>"`. Bot checks and
     refusals never get it.
   - `0 Wikidata numbers of this museum stand in a private list. Written: ingest/reports/private-lists.json`, and as the last line `All <n> checks passed.` The checks may still name what duties 5 and 6 repair.
   - "WARNING: that list is … days old" or "does not say on which day it was made": the import is right, and somebody makes the third list again (duty 3).
   - "row(s) name what the museum does not hold": a row of the named file has lost its record. The rows stand in the file outside the repository that the line names; take them out of the museum's file or repair the id.
   - "the disk" or "no manifest": the harvest is not mounted. A number other than 0 in a private list: the records leave the museum with the next import; when the number stands in a text of the museum's own, take it
     out there. "x.frame is the museum's own word": the row goes into `ingest/frames.json`. "must carry `own`": `museum shared` prints the home of each shared subject.
   - Then `museum flags:lock`. Last line: `schema/flags.lock.json: <n> flags (…)`.
   - Then `museum graph:plan`, and commit `derived/graph-plan.json`: pages print its count, and the check `graph` fails with "the stored plan is older than the records" until it is renewed. An import renews a plan that is
     there. A museum whose pages print no count, and that has no such file, needs none.
5. **The pictures.** `museum check licences reviewed`.
   - `All 2 checks passed.` Go on with duty 6.
   - "it waits for a look": `node .engine/tools/media/derive.ts --waiting` makes copies on your own machine, and prints for each the file and its hash for `saw`. Somebody who did not write the record looks at each one and
     writes the line into `content/reviews/media.json` (step 3 of the launch above has the form and the answers). Do this before duty 4, or the import runs twice. A viewer that
     cannot open AVIF needs a copy as PNG.
   - Then, or when nobody can look now: `node .engine/tools/media/derive.ts`, `node .engine/tools/media/pack.ts`. A picture without its line leaves the pack, and comes back with it.
   - "is a preview card of a record that has none": a card whose picture waits must leave the pack too. `node .engine/tools/media/share.ts <folder with the packs>`, then `node .engine/tools/media/pack.ts --family cards`.
     The folder is `$MUSEUM_WORK/media-packs`; on another machine it holds the packs of the release `media-packs` of the museum; download them first. A tool of the museum's own that packed the cards goes (Syria: `tools/pack-cards.ts`).
6. **The readers.** `museum check second-reader depiction`.
   - `All 2 checks passed.`
   - "wrote the text or a part of it": a reader is named by the model **and its role**, as in "Claude Opus 5, reader A" (`engineering/08-editorial-method.md`, section 9). When the line names the same person or
     the same role as the text, somebody else reads the page. When it only lacks the role, whoever keeps the record of that reading adds it; nobody invents one.
     The text that a reader reads: `node .engine/tools/check/second-reader.ts <id>`.
7. **The page of a record.** Only a museum with templates of its own. `museum build`, then `museum check:built written`.
   - `All 1 checks passed.`
   - "does not print the line": in the template of a **place** print the ages, `${agesOfPlace(store, view.lines)}`. A template of an **object** with texts prints `${textsOfStone(view.texts)}`. Both come from
     `#engine/site/kit/parts.ts`.
   - The build stops with "cannot stand on the home page": the record has no open picture any more. Finish duty 5, or choose another one in `content/home-pairs.json`.
8. **The typefaces.** Once for each machine: `python3 -m venv .venv && .venv/bin/pip install -r .engine/tools/fonts/requirements.txt` (`fonttools` and `brotli` in exact versions; `MUSEUM_PYTHON` names another
   Python). Then `museum build`, `museum fonts:subset`, `museum build`, `museum check:built fonts weight`.
   - `All 2 checks passed.`
   - The museum's sources move into `site/fonts/src/`: run `museum fonts:subset --whole` once before the first build. The command writes `site/styles/fonts.css` anew, so rules of your own in that file (fallback faces) go into a sheet of
     their own first. A tool of the museum's own that cut the faces goes, with its test.
   - "must list the faces", or `sources.json` is missing: write `site/fonts/sources.json` with one entry for each face (`family`, `file`, `weight`, `style`, `subsets`, `fallback`, `licence`), put the **uncut** files and
     their licence texts into `site/fonts/src/`, and say in its `README.md` from which package and version each came. A file that was cut before is no source.
   - "its licence reserves": put the served name that the message gives into the styles and into `firstFonts` of `site/museum.ts`, and the lines of `typefaceCredits()` into the colophon. The build serves each licence that these lines link.
     The served name also stands in the museum's own scripts and tools that draw letters (a map, a card).
   - "does not name: delete …": old files that lie directly in `site/fonts/` are still served. Delete them.
   - "states no budget": `"budgets": { "fonts": <bytes> }` in `museum.json`, a little above what the heaviest page needs. A face that no page shows yet: `"used": "when a record needs it"` at that face in `site/design.json`.
   - "holds no built site": before the first build of a museum, `museum fonts:subset --whole` cuts the faces without pages. Cut again after the build. A build of some pages alone (`--only`) does not know all letters.
   - Another open branch that cut the typefaces conflicts in `site/fonts/` and `site/styles/fonts.css`. Merge `main`, take its files, and cut again; do not mend the files by hand.
9. **The checks.** `museum addresses:lock`, `museum check`, `museum build`, `museum check:built`, `museum check:browser`, `museum publish:plan`. A new family of pages needs its row in `site/check-pages.json`, and `publish:plan` asks for
   `floors.max_writes` in `museum.json` (2000 in the museums of phase A).
   - `All <n> checks passed.` twice, and `Plan only: nothing was written.`
   - `painted`: the page paints another ground than `site/design.json` names. Change the style or the file, so that the two agree; nobody takes the check away. `"page": "ground2"` in the design is only for a museum whose design document says that the reading surface lies on the second ground.
   - Repair what a check names, and begin this duty again. After any change of `data/`, `content/`, `schema/` or `ingest/`, duty 4 comes first.
10. **The pull request.** Commit, push the branch, open it, and let CI run. Nobody merges it but the one who may.

**What does not stop you, and waits.** `museum check:launch --list` names more, and none of it belongs to the new pin:

- *The units.* `record` for each unit of `schema/admin.json` waits for the order that makes the places: before it, `museum unit-lines` says "no place has this name". Only `check:launch` asks for it. Leave `museum unit-lines
  --fill` until the records are there; each `none` for a unit without a record prints a line with every import.
- *The shared subjects.* `museum shared` prints them: the id, the home, whether the record is there, and what is missing.

This list was walked from top to bottom on copies of Syria and of Pakistan on 26 December 2026. Their harvest was a copy, their private lists and the looks were made up, and duty 8 was walked only to the point where Python
is needed: the cutting itself runs in the tests of the engine in CI. On 27 December 2026 Turkey walked the whole list with its real harvest, lists and looks, and its findings stand above.

## The machine

- One full build at a time. The Mac is shared.
- `PLAYWRIGHT_SKIP_BROWSER_GC=1` wherever a browser is installed. Without it the installer removes the browsers of other
  projects.
- Each session writes only into its own scratch folder.
- **Look inside a disk or a folder in one command, and eject or delete it in a later one**, after reading what the first
  one showed. Another session may be using it.
- Commit and push small pieces often.

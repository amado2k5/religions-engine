# 04 · Hosting and deploy

How a museum is hosted, and how a build becomes the live site. This document says what the code does. Each statement
names the file that does it. The steps that the founder takes are in [the runbook](../runbook.md).

`<slug>` stands for the museum everywhere: `<slug>.islam.museum`, `<slug>/` in the bucket. Nothing in this document
is different for one museum; section 13 lists what a museum gives.

## 1. The way in short

- A museum is a set of static files. `node .engine/bin/museum.ts build` writes them to `dist/`, and then the manifest
  `dist/_meta/manifest.json`.
- A Cloudflare Worker serves the files from an R2 bucket. A path becomes one key by pure rules
  ([`route.js`](../../workers/site/src/route.js)).
- The publisher compares the build with the manifest in the bucket and sends only the files that differ
  ([`publish.mjs`](../../tools/deploy/publish.mjs)).
- Media and map tiles are not in git. They travel as files of a GitHub release and have their own publishers.
- Every deploy is a workflow that the founder starts by hand.

## 2. The two hosts of a museum

| | Production | UAT (the test host) |
|---|---|---|
| Host | `<slug>.islam.museum` | `uat-<slug>.islam.museum` |
| Bucket | `islam-museum-search` | `islam-museum-uat` |
| Site Worker | `<slug>-museum` | `<slug>-museum-uat` |
| Graph Worker | `<slug>-museum-graph` | `<slug>-museum-graph-uat` |
| Variable `ROBOTS` | `allow` | `noindex` |
| Rate-limit namespace of the graph Worker | 7300 + 10 × order + 1 | 7300 + 10 × order + 2 |
| Daily heartbeat of the graph Worker | 04 h, minute 23 + order (UTC) | 04 h, minute (53 + order) mod 60 (UTC) |
| Told to IndexNow | yes | never |

**One place computes all of it**: `hosting(slug)` in [`tools/lib/config.mjs`](../../tools/lib/config.mjs), from the
slug and the order of the museum in [`registry/countries.json`](../../registry/countries.json). No tool, Worker or
workflow holds a host, a bucket, a Worker name or a folder of its own.
[`lib/environments.mjs`](../../tools/deploy/lib/environments.mjs) is a thin layer over it.

**Which museum.** A tool works on the museum of `museum.json` (from the folder that it stands in upward, or the
folder that `MUSEUM_ROOT` names), or on the one of `--country <slug>`. When both are there they must agree, or the
tool stops (`museumOf()`).

**The configuration of Wrangler is written, not kept.**
[`wrangler-config.mjs`](../../tools/deploy/wrangler-config.mjs) writes the file of one Worker in one environment from
a template beside the Worker. A copied configuration file carries the old museum's timers and counters, which no
search for the old museum's name finds. The test `wrangler-config.test.js` writes the files of all eight museums and
fails when a value appears twice. Each file has:

- one route with `custom_domain = true`. The first deploy creates the DNS record and the certificate. Nobody adds a
  record by hand, and no tool calls the DNS service: the token of the workflows could not;
- `workers_dev = false` and `preview_urls = false`: other addresses would be second hosts with the same pages;
- no log of requests;
- for the site Worker: the bucket `SITE_BUCKET`, the binding `GRAPH`, and `PREFIX`, `HOST`, `ROBOTS`;
- for the graph Worker: `MUSEUM`, `ENVIRONMENT`, `HOST`, `ALLOWED_ORIGINS`, the rate limit and the heartbeat. It has no
  address of its own. No file names its database: the four values are secrets, and no part of one is written (E14).

UAT has a file of its own, not a Wrangler environment in the same file: nothing is inherited by mistake.

## 3. The buckets are shared

All museums of islam.museum share the two buckets and are kept apart by their folders.

| Key | What it holds | Served |
|---|---|---|
| `<slug>/site/…` | the built pages, styles, scripts, fonts and data; the keys mirror `dist/` | yes |
| `<slug>/media/…` | image derivatives, sound, film, 3D models | yes, at `/media/…` |
| `<slug>/tiles/…` | map tile archives (PMTiles) | yes, at `/tiles/…`, in parts |
| `<slug>/_meta/manifest.json` | what is live: path, SHA-256 and size of every file | no |
| `<slug>/_meta/manifest.progress.json` | what an unfinished publish left | no |
| `<slug>/_meta/deploys/<id>.json` | the record of one deploy | no |
| `<slug>/_meta/redirects.json` | the table of former addresses; the Worker reads it | no |
| `<slug>/_meta/media-manifest.json` | the media files that the bucket holds | no |
| `<slug>/_meta/tiles-manifest.json` | the tile archives that the bucket holds | no |

### What keeps a museum in its folder

1. **The guard.** Every call of a tool goes through `createStore()` ([`lib/store.mjs`](../../tools/deploy/lib/store.mjs)),
   which asks `assertKey(key, slug)` ([`lib/guard.mjs`](../../tools/deploy/lib/guard.mjs)) before every read, write and
   delete. It asks `ownsKey()` first, then the shape of the key: at most 1000 characters, in `site/`, `media/`,
   `tiles/` or `_meta/`, and a name that the Worker could serve. `assertBucket()` accepts the two buckets by name.
2. **The closed folders.** `egypt/` and `morocco/` belong to museums with an engine of their own. They are refused by
   name, also when somebody asks for them as the museum.
3. **The test museum** (`testland`) has no place in a real bucket: a store refuses it unless the S3 client says that it
   is held in memory.
4. **The tools cannot list.** The S3 client ([`lib/s3.mjs`](../../tools/deploy/lib/s3.mjs)) can get, put and delete one
   object and upload in parts. What the bucket holds is known from the manifests, so no tool sees another folder. No
   tool creates a bucket or changes a rule of one.
5. **The Worker makes keys only from `PREFIX`**, and only reads. A test reads its source and fails on any other call.
6. **The publisher refuses a build file with a reserved name**: under `_meta/` (but the redirect table), `media/`,
   `tiles/` or `api/graph/`.
7. **A workflow compares** `museum.json`, the repository and the input `country`
   ([`facts.mjs`](../../tools/deploy/facts.mjs)): a `museum.json` copied from a sister stops the run.
8. **The smoke test asks only the two hosts of the museum**, or a server on the same machine.

`guard.test.js` tries every museum against the folder of every other, the closed folders and the root of the bucket.

## 4. The site Worker

The entry [`index.js`](../../workers/site/src/index.js) exports the fetch handler and nothing else. The rules are pure
functions in `route.js`; [`handler.js`](../../workers/site/src/handler.js) reads the bucket and the edge cache. The
local server and the deploy tools import the same functions.

**It does not serve without knowing its museum.** `PREFIX` must match `/^[a-z]+\/$/`, must not be a closed folder, and
must name the same museum as `HOST`. Otherwise every answer is a 500 with one plain sentence, `no-store` and
`noindex`, and the bucket is not read.

### 4a. From a path to a key

| The path | The answer |
|---|---|
| ends with `/` | the object `<slug>/site/<path>index.html` |
| ends with `index.html` | 301 to the folder: a page has one address |
| last part has no dot, no final `/` | 301 to the path with `/`, if that page is in the bucket; else a former address or a 404 |
| `/media/<file>`, `/tiles/<file>` | the object `<slug>/media/<file>` or `<slug>/tiles/<file>` |
| `/api/graph…` | the graph Worker, through the binding `GRAPH`; without it 503 and `retry-after: 300` |
| any other file name | the object `<slug>/site/<path>` |
| `/_meta/…`, `/404.html`, `/media/`, a path with `..`, `//` or a hidden name | a 404 |

- A method other than GET or HEAD: 405; the bucket is not read.
- A missing address: the built page `404.html` with status 404 and `no-store`.
- A former address is looked up in the redirect table. Every 301 keeps the query and never leads to another host.
- `/robots.txt`: in production the file of the build, which lets every crawler in. On a closed host the Worker's own
  `Disallow: /`, whatever the bucket holds.
- `/<key>.txt`: the IndexNow key, when the Worker secret `INDEXNOW_KEY` is set.
- A bucket that cannot be read: 503 and `retry-after: 30`. `answer()` never throws.
- The content type comes from the file name, never from the upload.

### 4b. Headers

Five on every answer: `content-security-policy` (`PAGE_CSP` for HTML, `FILE_CSP` for the rest: no inline script, no
other host), `referrer-policy`, `x-content-type-options: nosniff`, `permissions-policy` (features that nobody needs,
off) and `x-robots-tag`. The last is `all` only when `ROBOTS` is exactly `allow`; an empty value or a typing mistake
closes the host and never opens it.

### 4c. Caching, and the clock of an edge copy

| Kind | `cache-control` | Edge copy | Ranges |
|---|---|---|---|
| page, asset, data | `no-cache` | 300 s | no |
| feed (sitemaps, `robots.txt`, `llms.txt`) | `no-cache` | none | no |
| font | one year, immutable | 1 year | no |
| media, tiles | one year, immutable | 1 year | yes |

Stylesheets and scripts keep stable names, so a change of a style rewrites one object and not every page. A browser
asks on every view whether its copy changed; the answer is a short 304.

**The Worker judges the age of an edge copy itself** (Egypt D358). The edge was measured to keep a copy past its
`max-age`: it gave old styles and scripts for more than 50 minutes after a deploy, not for five. So the Worker stamps each copy with `x-museum-object` (the key)
and `x-museum-kept` (the time in milliseconds), and uses it only when the key is the one that the path asks for and
the copy is younger than its time. A copy without a time counts as made in 1970. A copy without the key is never used:
the zone has a wildcard record, and its cache can hold an answer of another origin from before the first deploy.
`site-worker.test.js` serves an old copy on purpose and expects the new file.

Only a GET of a whole file uses the edge cache. The key of a copy has no query string. A file above 32 MiB gets no
copy. So after a deploy a page, style, script or data file can be up to 300 seconds old, and not more.

**No tool purges the cache.** The token of the workflows cannot, and the stamp makes it needless for a deploy. A
picture that must go is the one case for a purge, and the founder does it by hand (runbook).

### 4d. Parts of a file

Media and tiles accept one range: 206, or 416 outside the file. `If-Range` gives the part only while the ETag is the
same. Size and ETag are remembered for 60 seconds, so a map view costs one read for each part.

### 4e. What the Worker never does

It writes nothing to a log; it sets and reads no cookie; of a request it looks at the method, the address,
`If-None-Match`, `Range` and `If-Range`, never at an IP address, a browser name or a referring page. A test reads the
source and fails if one of these is broken.

## 5. What the zone does to a page

The zone `islam.museum` is one for all museums. Its DNS, cache and script settings are the founder's.

1. **The edge adds one script tag to every page** (`/.webmcp/bridge.js`), and such a page loses its ETag. The smoke test
   accepts a page when it is the built file, or the built file plus exactly that one tag (`withoutEdgeScript()`).
2. **The edge keeps a copy longer than its `max-age`** (section 4c).
3. **The zone's cache can hold an answer of another origin** for a host that is new (section 4c).

## 6. The tools

### 6a. The publisher

[`publish.mjs`](../../tools/deploy/publish.mjs), in order:

1. **Read** the build manifest, the live manifest and the progress manifest.
2. **Plan.** A file is written when its SHA-256 differs from the live entry; a live file that the build lacks is deleted.
3. **Guards.** The run stops before the first write when the build has fewer pages than `min_pages`, when it needs more
   Class A operations than `max_writes`, or when it deletes more than 2% of the live files without `--allow-deletes`.
4. **Plan only**: `--plan-only` stops here, and says whether a real run would be refused.
5. **Marks first.** The progress manifest is saved with every path of the run marked "in doubt".
6. **Upload in order**: assets, data, pages, sitemaps, feeds, the redirect table. No page is live before the files it
   needs. Each file is checked against its SHA-256. Progress is saved after every 10,000 writes.
7. **Delete** the files that left the build.
8. **Manifest last**: its presence says that the deploy is complete. Then the deploy record is written.

**A number has no default.** `min_pages` and `max_writes` come from the command line or from `floors` in `museum.json`.
A tool without its number stops and names it: a number that was right for one museum is wrong for the next.

**Cost.** A file up to 64 MiB is one Class A operation; a larger one is `ceil(size / 32 MiB) + 2`.

**A run that is killed** is taken up by the next one: it reads the progress manifest and settles every path in doubt.
`publish.test.js` kills a run at every request.

### 6b. Media and tiles

The packs are plain tar files of the release `media-packs` of the museum's own repository. In git are
`derived/media/packs.json`, `derived/media/files-<nn>.jsonl` (`{"k","h","n","p"}`) and `derived/tiles/tiles.json`.
[`publish-media.mjs`](../../tools/deploy/publish-media.mjs) uploads what the bucket does not hold, one pack at a time;
[`publish-tiles.mjs`](../../tools/deploy/publish-tiles.mjs) does the same for the archives of the atlas.

- **They never delete.** A picture that was hidden after its upload stays in the bucket and its address still answers.
- [`hidden-media.mjs`](../../tools/deploy/hidden-media.mjs) names it: it compares the media manifest of the bucket with
  every text file of the build, and prints the objects that nothing names and their public addresses. It changes
  nothing. Every deploy run prints the list, plan-only runs too. A person deletes and purges (runbook).
- **A name never means other bytes.** Browsers and the edge keep a media file for a year. A changed file or
  archive under an old name is refused, and the run uploads nothing: it needs a new name.
- **Both have a write budget**: `--max-writes`, else `floors.max_writes`. In `media.yml` each of the two uploads is held to it.
- `--require-complete` writes nothing and fails when a file of the index is not in the bucket.
- **The release must be public.** GitHub answers 404 for every file of a draft.
- **Only the founder attaches a file to the release or publishes it.** For the archives of the map: `contracts/maps.md`, section 6b.
- **`derived/tiles/tiles.json` must be there** for Media and for both deploys, unless `site/promises.json` says `"atlas": false`: then the
  museum has no land, and the publisher says so and ends well. Without the list and without that promise it stops. (Built with the second
  pull request on the slices; order E-15, step 2, only looks that its four tests are there.)

### 6c. The smoke test

[`smoke.mjs`](../../tools/deploy/smoke.mjs) asks what a browser asks, and writes nothing. It repeats all checks every 15
seconds until they pass or `--wait-seconds` is over. The deploy waits up to 600 seconds: a new host needs some minutes
for its certificate.

What it asks of every museum: the home page and its headers, no cookie; 304, HEAD and 405; `robots.txt`, every sitemap,
`llms.txt`, `X-Robots-Tag`; a sample of pages, one page of each family and up to 5 changed pages, compared with the
build byte for byte; the 404 page; redirects; a font; media, whole and in a part; the IndexNow key file, without
printing the key or its address.

**Every stylesheet and every script of the build is compared, not a sample.** The list is every `.css`, `.js` and `.mjs`
file of `dist/_meta/manifest.json`. Seven of them were once old at the edge, and a test that read one stylesheet saw
nothing (Egypt D358). When a file differs, the test asks again with HEAD, which the Worker answers from the bucket, and
says which is old: the file in the bucket, or the copy at the edge.

**What the museum promises** is in its `site/promises.json`. Each named part is asked for, and one that does not answer
makes the run red. There is no "if it exists": a museum without a part writes `false`.

```json
{ "v": 1,
  "families": { "place": "/place/", "person": "/person/" },
  "search": ["/search/index.json"],
  "atlas": { "page": "/map/", "index": "/map/index.json" },
  "media": ["picture", "model", "film", "sound"],
  "texts": { "index": "/search/text/index.json", "word": "river" },
  "graph": { "record": "period/some-period" } }
```

| Part | What is asked |
|---|---|
| `families` | one page under each address; a family without a page is a failure |
| `search` | each file of the search, compared with the build |
| `atlas` | the page, its index, files of points, the first and last part of each tile archive |
| `media` | one picture of each pack family, and one file of each other kind that is named |
| `texts` | the index, a search for the word, the passage that it finds and its page |
| `graph` | `/api/graph/health` and the neighbours of the record |

One state is a warning: the graph Worker answers and its database is empty or rests. Every page is complete without it.
A Worker without its connection, or with the connection of another museum, is a failure.

The word of `texts` must stand in a text: `museum check:built` looks it up in the built index and names it when it is not there. The smoke test then does not wait either, because no later answer can bring it.

`--files-only` asks no host. It looks whether the promises and the lists that the test will read are in the commit. A
deploy runs it before it publishes anything.

### 6d. IndexNow

[`indexnow.mjs`](../../tools/deploy/indexnow.mjs) is the last step of a production deploy. It sends the changed addresses,
at most 10,000 in a request, for the production host of the museum only. The key has one value for the whole family,
and each host proves it with its own `/<key>.txt`, which the site Worker answers from its secret. A refusal is a
warning. A new host is answered with 403 until IndexNow has read the key file; the tool asks again, and on a first
deploy 200 came twenty seconds later.

## 7. The workflows

The workflows of `.github/workflows/` are called by thin files in each museum (`museum-template/`). A run checks out the
museum, reads the pin of `museum.json`, checks that version of the engine out into `.engine/`, and runs its tools.

| Workflow | Who and where | Inputs besides `country`, `repository`, `ref` |
|---|---|---|
| `validate.yml` | every pull request, every push to `main`; no secret | none |
| `deploy.yml` | owner or admin, from `main` | `plan_only`, `max_writes`, `allow_deletes`, `announce_all` |
| `deploy-uat.yml` | owner or admin, any branch | `plan_only`, `max_writes`, `allow_deletes` |
| `media.yml` | owner or admin; production from `main` | `environment`, `plan_only`, `max_writes` |
| `neo4j-sync.yml` | owner or admin; a run that writes from `main` of the museum's own repository | `dry_run` (true: the plan alone, no database is asked), `allow_large_delete`, `min_nodes` (empty: `floors.min_nodes`) |
| `deploy-countries.yml` | owner or admin, from `main` of the engine | `countries`, `environment`, `media`, `graph`, and those of a deploy |
| `engine-ci.yml` | every pull request and push to `main` of the engine | none |

`cloudflare-check.yml`, `neo4j-check.yml` and `keep-awake.yml` only read. Their callers are written by
[`callers.mjs`](../../tools/workflows/callers.mjs) and follow `main` of the engine, not a tag.

**The rules, held by [`workflows.test.js`](../../tests/deploy/workflows.test.js)**: actions pinned to a commit;
`contents: read` only; the first step lets only the owner or an admin go on, and asks about both who started the run and
who started this attempt; the second names each missing secret and the repository that lacks it; a secret stands only in
the environment of one step and is never printed; a value goes to Wrangler as JSON on standard input;
no secret, and nothing made from one, is an argument of a command in any workflow (curl reads its address and header with
`--config -`); a Python package has an exact version and a hash; no timer
starts one of the workflows in the table; a queue
for each museum and environment, and a run that writes is never cancelled.

**The steps of a deploy**: guard; secrets; museum, engine, Node; facts; the clean-up of islam.museum spares the folder
(`protected-folder.mjs`); the graph belongs to this museum (`graph-stamp.mjs`); files of the smoke test; checks, tests of the
museum, build, checks of the build; launch check (UAT only lists the open points); media and tiles complete; media that
no page names; both Workers configured and bundled (`wrangler deploy --dry-run`); publish. A plan-only run ends here, so it
makes every check of a real run. Then the connection of the graph Worker, and the Worker; the IndexNow key, and the site
Worker; the smoke test; the record; IndexNow.

**Secrets before the Worker.** Each Worker gets its secrets before its deploy, so no version runs without them. This works
for a Worker that does not exist yet: `wrangler secret bulk` (4.177.0) then asks whether to make it, answers itself with
yes outside a terminal, puts up an empty Worker of that name and sets the secrets; a deploy keeps them.

**From the engine's repository** (`deploy-countries.yml`) a deploy sends the files and the site Worker only. The
connection of a graph database is a secret of the museum's own repository and of no other. So the graph Worker is left
as it is, and the first deploy of a museum is started in its own repository: a site Worker cannot be bound to a graph
Worker that does not exist.

**The graph sync, started from the list** (decision E26). The sync runs in the museum's repository, with the museum's
own secrets. With the input `graph`, a production run of `deploy-countries.yml` starts `neo4j-sync.yml` on `main` of
each museum of the list, and waits for its end; a plan-only run starts a dry run. The job `graph` runs when every
deploy of the list has succeeded: the deploys are one matrix job, and a later job reads only the result of the whole
matrix. A UAT run starts no sync: a museum has one graph database, not one for each environment. The start needs the
secret `MUSEUMS_ACTIONS_TOKEN`, a token of the founder for the Actions of the eight museum repositories and for
nothing else. Without the secret the job says so and fails. The rules of the job, held by the same tests: the token
is in the environment of the two steps that need it and is never printed, written to a file or given as an argument;
no expression stands inside a script; the repository is `amado2k5/<slug>-museum`, made from a slug of the registry
after a check of its form; the workflow file, the branch and the one field `dry_run` are fixed.

**Two queues.** A queue of GitHub is one repository wide. A run in the museum's repository and one in the engine's do
not wait for each other. Never start both for one museum.

## 8. The guards in one table

| Guard | What it stops |
|---|---|
| Who may start; only from `main` | a run by a stranger; production from a branch |
| The list of the clean-up script | files that the clean-up of islam.museum would delete |
| The stamp, asked before the publish | a graph Worker with the connection of another museum |
| Both Workers bundled before the publish | files that are live beside a Worker that cannot be deployed |
| Facts of the museum | a copied `museum.json` that would publish over a sister |
| Checks, tests, build; launch check | a broken build; a public host with an empty hall |
| Files of the smoke test | a deploy that publishes and then fails |
| Media and tiles complete | pages without their pictures or their map |
| Bucket and key | any write outside the folder of the museum |
| `min_pages`, `max_writes`, 2% deletes | an empty build, an unexpected bill, a build that lost files |
| Marks first, manifest last | a killed run that leaves an unknown state or looks complete |
| Graph Worker first | a binding to a Worker that does not exist |
| Smoke test | a deploy that ends green and does not serve the build |
| The stamp, compared in the graph Worker | an answer from, or a write to, the database of another museum |

## 9. Roll back

A roll back is a deploy of an earlier state. Bring `main` of the museum to that state with a revert, through a pull
request, and deploy. The publisher writes what differs and deletes what the earlier build lacks; above 2% it asks for
`allow_deletes`. Media and tiles are never deleted, so an earlier build finds its files. If the fault is in the engine,
the revert is that of the pin in `museum.json` and the `uses:` lines.

## 10. A new version of the engine

[`roll.mjs`](../../tools/roll/roll.mjs) moves the pin of every museum: `museum.json`, the `uses:` lines that name a version, and a
changelog entry, on one branch for each museum. A line that follows `@main` is left alone. Without an option it only prints the difference; `--write` commits, `--push` also
opens a pull request. It never merges.

## 11. The local preview

`node .engine/bin/museum.ts serve` runs the Worker's own code over folders on disk, so headers, redirects, the 404 page
and range requests are those of the live host. There is no edge cache.

## 12. Tests

`node --test tests/deploy/*.test.js tests/workers/*.test.js`. They need no network and no account: the publishers run
against an S3 held in memory, both Workers run in the local Workers runtime from configurations written for the test
museum (`workerd.test.js`), and the smoke test runs against the Worker's own code on this machine.
`tests/testland-host.test.js` joins the two halves: it builds the test museum, serves it and runs the smoke test on it.

## 13. What a museum gives

| What | Where |
|---|---|
| The slug, the pin of the engine, the id of the graph database | `museum.json` |
| `floors.min_pages`, `floors.max_writes`, `floors.min_nodes` | `museum.json` |
| What the smoke test asks for | `site/promises.json` |
| The lists of media and tiles | `derived/media/`, `derived/tiles/tiles.json` |
| The packs and archives | the public release `media-packs` of its repository |
| The secrets | its repository (runbook, step 2) |

# Runbook: putting the four museums online

One common Worker serves all four. Its files travel inside each version, so one version is one whole: code, pages, pictures.
The founder starts every deploy. No agent does.

On 28 December 2026 all four layouts passed the layout check. The production workflow now builds the four museums from their records. Before starting a release, run `museum check:launch --list` in each museum, check its open subjects and media index, and confirm that the picture files named by the pages are in the bucket. The local Worker test uses the built files. It does not prove that a media file is present in production.

## The first time only

1. The keys. Run on the founder's Mac: `zsh /Volumes/LaCie/religion-museums/key.sh again engine`. It copies the saved keys into this repository and prints no value.

## Every time

Three parts, in this order. Each is started by hand and stops at its first fault.

**1. The pictures** (only when a museum has new ones). They go from the release `media-packs` of the museum into our own bucket `religion-museums`, folder `<museum>/media/`.
First a plan that writes nothing, then the real run:

```bash
gh workflow run media.yml -R amado2k5/christianity-museum -f plan_only=true
```

```bash
gh workflow run media.yml -R amado2k5/christianity-museum -f plan_only=false
```

The same for `judaism-museum`, `hinduism-museum`, `buddhism-museum`. A run uploads only what the bucket does not hold, and never deletes.

**2. The pages.** Merge what should go live into `main` of the museums. Then GitHub, `religions-engine`, Actions, "Deploy the four museums", Run workflow, `production`, or:

```bash
gh workflow run deploy-museums.yml -R amado2k5/religions-engine -f target=production
```

`common-worker/sites.json` says for each museum what is shown: `"dist"`, the site built from its records in this run, or `"prototype"`, the first hand-made pages.
The run builds, serves the build inside the run and asks every file there, and only then puts it on the real addresses and asks again, the pictures too. There are no test
addresses. A new address needs some minutes for its certificate; the run waits up to 15.

**3. The graph** (Neo4j), for each museum. First a dry run, then the real one:

```bash
gh workflow run neo4j-sync.yml -R amado2k5/christianity-museum -f dry_run=true
```

```bash
gh workflow run neo4j-sync.yml -R amado2k5/christianity-museum -f dry_run=false
```

It writes only what changed, and refuses a database that carries the stamp of another museum. The pages work without it.

## Going back

If the last check fails, the run takes production back to the version before by itself. By hand: Cloudflare, Workers, `religion-museums`, Deployments, choose the older version, Rollback.

## What it touches

| Thing | Name |
|---|---|
| Worker | `religion-museums` |
| Addresses | the four of `common-worker/wrangler.toml`, and no other |
| Bucket | `religion-museums`: the pages are not in it; `media.yml` writes pictures, the Worker only reads them |
| Databases | one for each museum, written by `neo4j-sync.yml` alone |
| Robots | all let in, AI agents too, by header and `robots.txt`: the founder's decision of 27 December 2026 |

## The pictures of the first pages

Pictures never stand in git. Those of the prototypes are one archive in the release `pictures-1` of this repository, with a credit line for each; `common-worker/pictures.json` holds
their fingerprints, and the build refuses any picture that is not listed or has other bytes. New pictures need a new release with a new number.

## Try it on this Mac, without a key

In `common-worker/`: `npm ci`, put the pictures into `pictures/`, `npm run build`, `npm test`, `npm run try`, then
`node tools/check-live.mjs --stage production --local http://127.0.0.1:8787`.

For the built museums, run `museum build` in each first, and give `tools/build.mjs --sites <file>` a list that says `"dist"`.

# Runbook: putting the four museums online

One common Worker serves all four. Its files travel inside each version, so one version is one whole: code, pages, pictures.
The founder starts every deploy. No agent does.

## The first time only

1. The keys. Run on the founder's Mac: `zsh /Volumes/LaCie/religion-museums/key.sh again engine`. It copies the saved keys into this repository and prints no value.

## Every time

1. Merge what should go live into `main` of the museums.
2. GitHub, `religions-engine`, Actions, "Deploy the four museums", Run workflow, `production`. Or: `gh workflow run deploy-museums.yml -R amado2k5/religions-engine -f target=production`.
3. The run builds, serves the build inside the run and asks every file there, and only then puts it on the real addresses and asks again. There are no test addresses. A new address needs some
   minutes for its certificate; the run waits up to 15.

If the last check fails, the run takes production back to the version before by itself. By hand: Cloudflare, Workers, `religion-museums`, Deployments, choose the older version, Rollback.

## What it touches

| Thing | Name |
|---|---|
| Worker | `religion-museums` |
| Addresses | the four of `common-worker/wrangler.toml`, and no other |
| Buckets, databases | none |
| Robots | all let in, AI agents too, by header and `robots.txt`: the founder's decision of 27 December 2026 |

## Pictures

They never stand in git. They are one archive in the release `pictures-1` of this repository, with a credit line for each; `common-worker/pictures.json` holds
their fingerprints, and the build refuses any picture that is not listed or has other bytes. New pictures need a new release with a new number.

## Try it on this Mac, without a key

In `common-worker/`: `npm ci`, put the pictures into `pictures/`, `npm run build`, `npm test`, `npm run try`, then
`node tools/check-live.mjs --stage production --local http://127.0.0.1:8787`.

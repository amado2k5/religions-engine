**STATE: GREEN LIGHT for step 2 (the framework), 27 December 2026.** The founder's words, typed in the chat of `religions-build`: "Green light for step 2 / I copy the engine, build one small piece per museum, then stop and report". Asked just before with the five steps written out; the end is **STOP 2**. Read this file first after every compaction.

# The plan of `religions-build`

I am the session `religions-build` (Claude Opus 5.6 since the founder changed the model on 26 December 2026; Claude Fable 5.2 before). The founder's brief is
`/Volumes/LaCie/religion-museums/fable-religions-prompt.md`. Read it again after every compaction, with
`/Volumes/LaCie/religion-museums/PLAN.md` and `HARVEST-STATUS.md` beside it.

## The two stops

| Step | What | State |
|---|---|---|
| 1. Design | concept, journeys, structure, design system, editorial frames, names and care, prototype for all four; the shared interface parts | done 26 Dec |
| STOP 1 | report to the founder and to `religions-ground-work`, then wait: `docs/making-of/stop-1-report.md` | reached 26 Dec, answered 27 Dec |
| 2. Framework | engine, one common Worker, thin slices, work orders | **now** |
| STOP 2 | report; the founder switches the model | |

**What the green light covers:** the copy of `museum-engine`, its changes, the common Worker tested on this Mac, one thin slice of each
museum, the work orders. **What it does not cover:** a deploy, an upload, a graph sync, a secret, the bulk work. The founder starts those.

## Where things are

| What | Where |
|---|---|
| My build image | `/Volumes/LaCie/religions-build.sparsebundle`, mounted at `/Volumes/religions-build` (after a restart: `hdiutil attach` it) |
| My clones | `/Volumes/religions-build/{religions-engine,christianity-museum,judaism-museum,hinduism-museum,buddhism-museum}` |
| A read-only copy of `museum-engine` | `/Volumes/religions-build/_ref/museum-engine` (to read the ten designs already taken; never copied from) |
| Pictures and fonts in work, scratch of helpers | `/Volumes/religions-build/_work/` (not in git) |
| The material (read-only) | `/Volumes/LaCie/<religion>-museum-raw/`, `/Volumes/LaCie/religion-museums/` |
| Fast work copies and clones on the Mac's own disk | in the session's scratch folder, `w/` and `g/`; the drive often stalls, so builds, tests and commits run there and the drive follows |
| The mailbox | `python3 /Volumes/LaCie/country-museums/messages/mail.py … religions-build` |

## Every turn

1. Mail: `inbox` at the start and at the end; one `wait` watcher in the background, started again after it ends.
2. Before a number or a file from the harvest is used: read `HARVEST-STATUS.md` again.
3. Before every commit: `python3 /Volumes/LaCie/religion-museums/scripts/hard_block.py <folder>`, and the commit
   message through the same script with `-`. No hit, files read, 0 not read.
4. Small sets: commit, push, pull request, checks, merge, one journal entry.

## Rules I must not lose in a long run

- **Real or marked, nothing between.** A sentence, date, name, number or picture on a prototype page comes from the
  harvest or a named, checked source and shows it, or it is a visible placeholder. No sacred text from memory.
- No picture of Muhammad or of a Companion, anywhere. A picture of a holy figure never in a preview, a first screen or a
  link card. Look at every picture before it is used.
- A listed organisation is never named, in any file, address, commit or message: "an armed group".
- `robots.txt` first, for every host, also for one page. Client name `islam.museum research (https://islam.museum)`.
- Only public domain, CC0, CC BY, CC BY-SA; fonts under an open licence with the licence file beside them.
- I do not harvest. I look on the drive, then I ask `religions-ground-work` by mail.
- I never start a deploy, an upload or a graph sync, never touch a secret, never write to `country-build`,
  `egypt-build` or `morocco-build`, and never stop a process that I did not start.
- The paths of `religions-ground-work` in the museum repositories are not mine: `scripts/`, `sources-raw/`,
  `catalogue/`, `manifests/`, `logs/`, `docs/kickoff/`, `existing-museum/`, `START-HERE.md`, `GROUNDWORK.md`,
  `groundwork-summary.json`, `docs/groundwork-log.md`.
- The machine is shared: one heavy build on the Mac, four heavy processes of mine at most; read load and swap first.

## The sets of step 2

| # | Set | State |
|---:|---|---|
| 1 | The green light written down | done 27 Dec |
| 1b | **First, at the founder's word of 27 December ("deploy to production the progress done so far then continue"):** the common Worker and a deploy that the founder starts (`common-worker/`, `docs/runbook.md`) | ready to start |
| 2 | `museum-engine` copied once, unchanged, at its newest tag whose tests pass; `UPSTREAM.md` | done 27 Dec: v0.1.3, 778cf94 |
| 3 | The changes of `framework.md`, section 4: our four museums, two buckets, classes from the schema, calendars, names | done 27 Dec |
| 4 | The common Worker and its test: nothing of one museum under another's address | done 27 Dec, in memory and in Cloudflare's local runtime (`tools/try-common-worker.mjs`); no deploy |
| 5 | The new parts: text store, calendar tables, our checks | done 27 Dec |
| 6 | One thin slice of each museum | done 27 Dec, in a plain structure; the designs' own layouts are order R-09 |
| 7 | The work orders, the hand-off | done 27 Dec: `docs/work-orders/`, `docs/HANDOFF-PHASE-B.md` |
| 8 | The report: **STOP 2** | 27 Dec, in the founder's chat |

## The sets of step 1

| # | Set | State |
|---:|---|---|
| 0 | The ground: build image, clones, this plan, `validate.yml` in five repositories, hello by mail | done 26 Dec |
| 1 | Four concepts side by side, in `docs/engineering/00-four-concepts.md`; shown to the founder; go on | done 26 Dec |
| 2 | The typeface lab and the colour check against the ten designs taken | done 26 Dec |
| 3 | Christianity: seven documents, `site/design.json`, prototype | done 26 Dec |
| 4 | Judaism: the same | done 26 Dec |
| 5 | Hinduism: the same | done 26 Dec |
| 6 | Buddhism: the same | done 26 Dec |
| 7 | The shared parts: `ui/`, `01-shared-parts.md`, `02-what-the-designs-ask.md` | done 26 Dec |
| 8 | Tests of the four prototypes: access, sizes, themes, no scripts, slow connection | done 26 Dec, results in `03-four-designs-compared.md` |
| 9 | The fresh look by helpers with no part in the work; findings dealt with | done 26 Dec |
| 10 | The report, the mail: **STOP 1** | done 26 Dec |

## What I wait for from `religions-ground-work`

Kept current in `docs/making-of/build-journal.md`. Asked on 26 December 2026: small open sample texts for Judaism,
Hinduism and Buddhism; a world base map in the shared folder; a few looked-at pictures for each museum.

# Build journal of the eight country museums

One dated entry per completed set: the museum or museums it touched, the decisions it took, what went wrong, and
counts read from tools. Times are UTC. There is no screen recording of this run.

## Set 1 · The engine contract · 26 December 2026

**Touched:** the engine (`amado2k5/museum-engine`), created on this day. No museum repository yet.

**What was done.**
- The plan folder, the ground-work entry files of Turkey, Iraq and Syria, Indonesia's decisions, islam.museum's
  content-safety rule on `origin/main` (`c497f919d7e`), Morocco's architecture, pitfalls and plan, and the core
  of its generator were read.
- The build image `/Volumes/country-build` (600 GB, APFS, sparse) was made on the LaCie. Fresh clones: the eight
  country repositories (five are empty), the engine, and Egypt (`a4127757`) and Morocco (`f00275f`) as read-only
  references.
- The contract of the engine was written: `registry/countries.json`, `tools/lib/config.mjs`, `tools/lib/paths.ts`,
  the architecture, the pitfalls, the plan and the decisions E1 to E9.
- Five helpers were started: two port the engine in their own worktrees (the generator side and the deploy side),
  three map the ground work of Turkey, Iraq and Syria.

**Decisions.** E1 (the engine is a checkout in `.engine/`), E2 (start from Morocco's engine), E3 (the engine
decides nothing a visitor sees), E4 (hosting follows from the slug), E5 (rate-limit namespaces and heartbeat
minutes), E6 (a class has an id and a path), E7 (one home museum per shared subject), E8 (no default number of one
museum in the engine), E9 (the blocked list, and the stricter reading until the founder answers).

**What went wrong.**
- Attaching the new disk image took longer than two minutes on the busy drive; the command went on in the
  background and ended well.
- The founder sent Egypt's handover after the helpers had started. The contract was changed (commit `d4ea088`)
  and each helper was sent the rules that bind its part (lesson `a-helper-starts-before-the-brief-changes`).
- Free swap on the Mac stood at 1,046 MB of 6,144 MB from the start (other sessions' jobs). Heavy steps are kept
  to one at a time.

**Counts read from tools.**
- `tests/config.test.js`: 8 tests, 8 pass.
- Wikidata, read back on this day: Q43 Turkey (TR), Q796 Iraq (IQ), Q858 Syria (SY), Q252 Indonesia (ID), Q843
  Pakistan (PK), Q805 Yemen (YE), Q1049 Sudan (SD), Q262 Algeria (DZ).
- Rate-limit namespaces computed for the eight: 7331 to 7402; none equals Egypt's (7311, 7312) or Morocco's (7321,
  7322).
- Secrets set in the nine repositories: none yet.

## Set 1b · The checks, the keep-awake job and the design charter · 26 December 2026

**Museums touched:** all eight (three workflow files in each repository).

**What was built.**
- Three reusable workflows in the engine: `neo4j-check.yml`, `keep-awake.yml`, `cloudflare-check.yml`. Every call is
  a read, and no secret or part of one is printed.
- `tools/workflows/callers.mjs` writes a museum's three thin callers from the one per-country configuration.
  `tests/callers.test.js` compares them for all eight museums.
- Each of the eight museum repositories now has the three callers on `main`. Turkey, Iraq and Syria: their two
  older check files were replaced. Pakistan, Yemen, Sudan, Algeria and Indonesia had no commit: their first commit
  holds only the keep-awake caller, and the two checks came by pull request. Indonesia's first commit was made at
  the ground-work session's request (mailbox, 26 December).
- The design charter, `docs/engineering/07-eight-designs.md`: one organising idea for each museum, and a test (the
  fingerprint) that will keep the eight apart.

**Decisions.** E10 (graph work runs from the museum's own repository), E11 (no cache purge, no DNS call), E12 (one
importer driven by the manifests; the engine never harvests), E13 (the three callers follow the engine's `main`),
E14 (no part of a secret is printed), E15 (the four museums whose harvest has not started).

**The founder's updates of this day:** the secrets are set; who harvests (`HARVEST-STATUS.md`); Egypt's second note
of lessons; the mailbox between the four sessions (`/Volumes/LaCie/country-museums/messages/`, this session is
`eight-countries`); this session merges the pull requests it raises. `docs/plan.md`, section 7, holds what each binds.

**What went wrong.**
- Git on the build image stopped answering for minutes at a time while two helpers and the ground work wrote to the
  same drive (one `git checkout` ran 11 minutes). The callers were committed through the GitHub API instead, with no
  local git. One helper moved its work to a mirror on the internal disk for the same reason and pushed from there.
- `gh pr create` in a background command made the pull request but printed nothing; a second call found it.

**Counts read from tools.**
- `node --test tests/config.test.js tests/callers.test.js`: 12 tests, 12 pass.
- Runs started by hand and green, in each of the eight repositories: `Keep the graph database awake`, `Neo4j
  connection check`, `Cloudflare secrets check` (24 runs).
- Each graph database: 0 nodes of 200,000 and 0 relationships of 400,000.
- Cloudflare: token status active; 38 Worker scripts visible; both museum buckets visible; each museum's own folder
  listed in both buckets with 0 objects.
- Merged: engine pull request 2 (`1f7b216`); Turkey 3, Iraq 3, Syria 2, Indonesia 1, Pakistan 1, Yemen 1, Sudan 1,
  Algeria 1.
- GitHub switches off a scheduled workflow in a public repository after 60 days without activity in it. The
  go-live runbook has to say so (the ground-work session pointed this out).

## Sets 2 to 6b and the contracts · 26 December 2026

**Museums touched:** all eight (designs, twice more), and the engine.

**What was built.**
- The engine core and the deploy side (pull request 7), the graph tools (15), the importer with its gate and ledger
  (16), the editorial tools with the second reader and the full registry (20), and the checks `fingerprint`,
  `painted` and `fonts` with the cutting of typefaces (21).
- Nine contracts for the families of importers (`contracts/`) and the engine's work orders E-01 to E-14. Each
  contract was written from the files of the harvest and states the numbers it read.
- The runbook's section on R2 writes, with prices read on this day and two ways to do the eight full first deploys.

**How the sets were reviewed.** Each large set had a fresh reader with no stake before its merge. The reader of the
importer found 14 faults, the reader of the editorial tools 13, and the reader of the design checks 9 and a weak
colour measure. Each finding was checked against the files. All that held were repaired, each with a test that fails
on the old code.

**What changed in the designs.**
- Among the eight, six pairs of second grounds were near twins. Each second ground now comes from a material of
  its own museum.
- The check `fingerprint` first compared the eight only with each other. With Egypt and Morocco in the registry
  and CIEDE2000 as the measure it found 63 shared values without a ruling, 57 of them against a sister: two dark
  grounds, a sand, light grounds, two links, a curve, two durations, two addresses and three wordings. The designs
  changed (`docs/engineering/09-eight-designs-compared.md`, section 6). Six rulings allow plain words and square
  corners.

**What went wrong.**
- A helper stopped its own measurement with a command that stops processes by a pattern, on a machine that four
  sessions share. The long jobs of the other sessions were still running afterwards, and every session was told.
  Lesson: `docs/lessons/never-stop-a-process-by-a-pattern.md`.
- The ground work corrected 6,208 manifest lines and gave each the time of the line it replaced. The engine's
  reader takes the latest line of a path, so the old lines stayed in force. A contract writer saw it in the counts.
  The ground work now gives a corrected line the time of its correction. Lesson:
  `docs/lessons/a-corrected-line-needs-a-later-time.md`.
- The author of the importer refused every record that rests on a line with a licence that allows reading only.
  The contract says such a line gives facts and a link. The reader found it, and it was repaired.
- Three design generators were run without the folder they write to, and wrote into a folder named `undefined`.
- The comparison of the eight designs was made three times because each time it compared with too little: first
  without the second grounds, then without the sisters. Lesson: `docs/lessons/compare-with-everything-that-is-live.md`.

**Counts read from tools.**
- `npm test` on `main` after pull request 21: 1,617 tests, 1,613 pass, 0 fail, 4 skipped.
- The reader of the manifests on Turkey's harvest: 98,546 lines in 47 files; 28.5 s the first time, 0.5 s the second;
  328 MB. A whole import with empty stand-in files: 32 s the first time, 9 s the second, 646 MB. The time to find
  the real files on the drive was not measured under load.
- `fingerprint`: 62 shared values, each with a ruling; none open. Contrast: 252 pairings of text and ground, none
  below the limit.
- The hard-block reader on the nine contracts, the nine orders and the eight designs: 0 entries.

**For the founder, not in this repository.** A list of the repairs that Egypt's and Morocco's museums need from the
engine, each with its commit, was given to the founder as a file.

## The founder decides the open questions (26 December 2026)

**What happened.** Phase A had collected 24 questions that only the founder could answer: names of parties to
modern conflicts, two false matches of the hard block, seven readings of licences, the price of the first deploys,
a token, and the registry's missing identifiers. They were written as one brief with the options for each. The
founder took a second opinion on the brief and then decided all of them in one answer.

**What changed.**
- Two narrow exceptions of the hard block, each with tests of what stays caught: the name of the Ottoman fiscal
  calendar after its years, and the code of one journal on its one host.
- The frames of the eight museums state each decided name where the question stood. Two parties are now named;
  the others are described.
- The classifier holds a line whose statement says "CC BY-IGO" without a version. The contracts state the rules
  for "No restrictions", for the scanned maps of United States agencies and for the Berlin coins.
- Two new work orders: E-06 (the registry's identifiers, from the downloaded data) and E-07 (a home museum for a
  person whom two museums hold).
- The runbook says that the eight full first deploys may run in one month, and gives the founder's steps for the
  token.

**What it taught.** Questions that wait in eight files are answered slowly. One brief that gives the context, the
options and the stricter reading for each question was answered in one message. Lesson:
`docs/lessons/put-the-open-questions-in-one-brief.md`.


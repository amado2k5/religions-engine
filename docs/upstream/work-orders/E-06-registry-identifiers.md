# E-06 · The registry's missing identifiers

| | |
|---|---|
| Museum | engine |
| Needs | E-01 (the compact file of each museum, made by `tools/ingest/wikidata-compact.ts`) |
| May run beside | any order that does not touch `registry/` |
| Model | Sonnet |
| Size | 110 of the 142 subjects of `registry/subjects.json` have no Wikidata identifier (counted on 26 December 2026): 96 were not found under their name, and for 14 the only match was another thing of the same name. None of the 142 has an `im` id. By class: 104 states, 25 topics, 8 routes, 3 events, 1 group, 1 person |
| Second reader | yes: every proposed identifier, against the label, the description and the years of its item |

## Goal

Every shared subject that Wikidata knows has its identifier in `registry/subjects.json`, read by a tool from the
downloaded data and never typed from memory. Two museums that tell the same subject can then be joined by a number
and not by a name. The founder decided on 26 December 2026 that phase B does this from the downloaded data. The
order also fills the `im` ids, and writes the list of files that lie in more than one country folder.

## Read

- `docs/engineering/06-registry.md`: rule 8 ("Every identifier comes from a tool") and the tables of section 2,
  which give each subject's name and, for many, its years.
- `registry/subjects.json` and `registry/subjects.check.tsv`: the list, and what came back for the 31 that have a
  number. The test "the registry" in `tests/checks.test.ts` holds the two files together.
- `contracts/places.md`, section 2.2: the shape of a line of the compact file. `contracts/wikidata.md`, section 3:
  which Wikidata types make which class of record. `tools/ingest/lib/rule.ts`: the function that gives the class.
- `contracts/im.md`, section 1 (where the records of islam.museum lie) and the row `external_ids` of its table.
- `docs/engineering/06-registry.md`, section 4: what `registry/shared-material.json` is for.

## Inputs

- The compact files: `/Volumes/country-build/work/<museum>/wd/compact.jsonl`, one for each museum whose harvest has
  a Wikidata part. On 26 December 2026 these are Turkey, Iraq, Syria and Indonesia. Read `HARVEST-STATUS.md` in
  `/Volumes/LaCie/country-museums/` first; use the file of every museum that has one, and say which you used.
- Must not be touched: every museum repository; `/Volumes/LaCie`; the ground work's own
  `index/wikidata/compact.jsonl.gz` (it lacks the aliases); the 31 identifiers that the file has already.
- No web request. Wikidata's `robots.txt` disallows `/w/`, so its API is not used.

## Steps

1. Branch `wo/E-06-registry-identifiers` from `main`.
2. Write `tools/registry/identify.ts`. It takes the paths of the compact files as arguments. For each subject
   without a `wikidata` value it collects candidates: the items whose English label, or one English alias, is the
   subject's `label` after folding. Folding: small letters, no accents, no punctuation, one space for every gap,
   and a leading "the" removed. For an id that begins with `state/`, `event/`, `group/` or `person/` it keeps a candidate
   only when the item's class (by `rule.ts`) is that class word. A `topic/` or a `route/` has no class in Wikidata:
   every item of that name is a candidate.
3. The tool writes `registry/subjects.proposed.tsv`, one line for each open subject, sorted by id: the id; the label;
   the state (`one`, `several` or `none`); and for each candidate its number, its label, its description, its years
   (birth and death, or start and end) and the museum whose file held it. It changes no other file.
4. The tool is pure but for reading and writing these files. Tests in `tests/registry-identify.test.ts`, on a
   made-up compact file of six items: a match by label; a match by alias; the same name with another class is no
   candidate; two candidates give `several`; no candidate gives `none`; an item without an English label is never
   printed; a second run writes the same bytes.
5. Run it. A fresh agent that did not write the tool is the second reader. For each line with the state `one` or
   `several` it accepts **one** candidate only when all three hold: the class fits; the description says the same
   thing as the subject's line in `06-registry.md`; and where that line gives years, the candidate's years are the
   same, or differ by one year at most. When two candidates pass, none is accepted. It writes its decision and one
   sentence of reason into a sixth column.
6. For each accepted line, write the number into `registry/subjects.json` and the line into
   `registry/subjects.check.tsv`, with the label and the description that came back and the state
   `ok: label and description read from the compact file of <museum>`. Every other subject stays `null`, and its
   line in the check file says why: `open: not in the downloaded data under this name`, or
   `open: <n> items of this name, none certain`. Delete `registry/subjects.proposed.tsv` before the commit; its
   content goes into the pull request's description.
7. **The `im` ids.** For each subject that now has a Wikidata number, look in the records of islam.museum
   (`contracts/im.md`, section 1) for the published record whose `external_ids.wikidata` is that number. One
   record: write its id into `im`. None, or two: `im` stays `null`, and two are listed in the pull request. Join by
   the number only, never by a name. The tool for this is `tools/registry/im-ids.ts`, with three tests: one
   record, none, two.
8. **Shared material.** Write `tools/registry/shared-material.ts`. It reads every manifest of every country folder
   (`/Volumes/LaCie/<country>-museum-raw/manifests/*.jsonl`, read-only, with the engine's own reader of manifests,
   so that a withdrawn or corrected line counts as the reader says) and writes `registry/shared-material.json`:
   `{ "v": 1, "files": { "<sha256>": ["<museum>:<local_path>", …] } }`, only for a checksum that lies in more than
   one folder, checksums and paths sorted. Two tests on made-up manifests: a file in two folders is listed once
   with both paths; a file in one folder is not listed. It prints the count of checksums and nothing else.
9. Do not change `live`. A subject is live only when its home museum's page is public (`06-registry.md`, rule 7).
10. When the harvest of Pakistan, Yemen, Sudan or Algeria gets its Wikidata part, run steps 5 to 8 again with the
    new compact file and the new manifests, in a new pull request. `HARVEST-STATUS.md` says when.

## Rules of this order

- A name is not a subject. No identifier is taken from memory, from a search engine or from a web page, and none
  is accepted on the name alone.
- A subject that stays open is no fault. It is joined by its id in the registry, as today.
- The hard block applies to what the tool prints: a label or a description that the reader in
  `tools/safety/blocked.ts` catches is not written; the line says `held: an entry of the list` and its number.

## Done when

| Command | Result |
|---|---|
| `npm run ci` | passes |
| `MUSEUM_ROOT=fixture node --test tests/registry-identify.test.ts` | at least 12 tests (7 for the identifiers, 3 for the `im` ids, 2 for the shared material), all pass |
| `MUSEUM_ROOT=fixture node --test tests/checks.test.ts` | passes: every identifier of `subjects.json` has its line in `subjects.check.tsv` |
| `git status --short registry/` after a second run of the three tools and of step 6 | nothing changed |
| `node -e` over `registry/shared-material.json` | every checksum has two paths at least, in two museums at least |
| the pull request | the count of subjects filled and of subjects still open, by reason; the second reader's column for every line it read |

## Hand back

The pull request in `amado2k5/museum-engine` holds the changed files of `registry/`, the three tools and their
tests, and the table of the second reader. Write the counts (identifiers filled and open, `im` ids filled,
checksums in more than one folder) into `docs/work-orders/STATE.md`.

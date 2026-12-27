# E-02 · Importer: records of islam.museum

| | |
|---|---|
| Museum | engine |
| Needs | E-01 (places, `lib/names-in.ts`, the cases in the blocked report) |
| May run beside | any order that does not touch `tools/ingest/run.ts`, `tools/ingest/lib/gate.ts`, `lib/im-version.ts`, `lib/no-depiction.ts` |
| Model | Opus |
| Size | 1 tool (the other is built), about 25 tests. Records chosen on 26 December 2026: Turkey 472, Iraq 1,085, Syria 709, Indonesia 98; they cite 773, 506, 494 and 311 sources |
| Second reader | yes: every flag of the plan for Iraq, all records of persons who may be living, and the tool for removed biographies |

## Goal

`museum ingest` can copy the records of islam.museum that belong to a country, with their flags and a link back. A biography that islam.museum removed can no longer come back from any source. A visitor sees one family of museums that agree with each other.

## Read

- `contracts/im.md`: **the whole file. It decides everything.**
- `contracts/places.md`, section 3.2: names, languages and the hard block.
- `tools/ingest/lib/no-depiction.ts`, `lib/im-version.ts`, `lib/names-guard.ts`, `lib/living.ts`, `lib/sentence.ts`, `lib/gate.ts`.
- `tools/safety/never-shown/build.ts`: the pattern for a tool that reads a clone of islam.museum.
- `/Volumes/egypt-build/egypt-museum/tools/ingest/islam-museum.ts`: the tables `PRED`, `KIND` and the date reader. Its rule for choosing records is Egypt's alone. Its predicates `influenced` and `site_of` are wrong (contract, section 3.2).
- In islam.museum: `AGENTS.md`, `LICENSE-CONTENT.md`, `docs/agents/content-safety.md`. The last one holds names. Read it, and write none of them down.

## Inputs

- Your own clone, with its whole history: `git clone https://github.com/amado2k5/islam-museum.git /Volumes/country-build/work/e-02/islam-museum`. Set `IM_REPO` to it. The commit is `dd36d8908e15967c3c6641aad2968990a322bd81`.
- `/Volumes/LaCie/iraq-museum-raw/`, read-only, and the trial folder of E-01.
- Must not be touched: `/Users/ahmedabdelaal/islam-museum` (it belongs to other sessions), `amado2k5/islam-museum` on GitHub, every museum repository.

## Steps

1. Branch `wo/E-02-im` from `main`.
2. Add the row `dd36d8908e1: '2026-12-26'` to `IM_VERSIONS`. Then correct the engine where it names the key `image_withheld` as the source of pictures that are never shown. The source is the frozen list `schema/never-shown-names.json`. The places: `docs/engineering/03-data-and-ingest.md` (section 6, point 3), `docs/engineering/notes/port.md` (points 16 and the note on it), the flag `image-withheld` in `schema/flags.json` (its `about`), and the comment on `imFlags` in `lib/no-depiction.ts`. Change words only. No flag and no guard is taken away: if `imFlags` sees the key one day, it still gives the flag.
3. **Built already** (decision E31): `tools/safety/private/removed.ts` makes `removed-biographies.json` as section 6 of the contract says. When islam.museum removes another page, or brings one back, make the list again: bring the clone up to date, then `node tools/safety/private/removed.ts <clone> --to <folder outside every repository>`. It prints four counts: files ever deleted, moved or joined, removed, rows written; and no name, no slug and no path. The folder of `MUSEUM_PRIVATE` belongs to the ground work: its session puts the file there.
4. **Built already**: the list was proved on 26 December 2026 without a name ("found" twice). Prove it again after each new run of step 3: `docs/agents/content-safety.md` of islam.museum, section 4, says which biographies were removed by the founder's decision. A small tool in your scratch folder reads the names from that file, and prints only "found" or "not found" for each. All must be found. Do not commit this tool.
5. **Built already** (decision E29, point A): the gate asks all three private lists, `removed-biographies.json` among them (`tools/safety/private/lists.ts`). By the Wikidata number: held back, counted, a case in the blocked report. By a name alone: held, and listed there for a person. If a file is missing or has not its form, the import stops, and an empty third list counts as missing. So **no museum can import before the file of step 3 is in the folder**. The forms: `docs/engineering/03-data-and-ingest.md`, section 6a.
6. Write `tools/ingest/im.ts` in this order, with a commit after each part: a. read the commit and the YAML; b. the places of the country; c. what hangs on them; d. what may be copied; e. names, dates, first sentence; f. relations (a target of a later step waits: the engine resolves relations after all steps of a run); g. sources; h. flags and the living; i. the report, and this importer's part of `ingest/reports/im-suggestions.md`.
   It exports `importer: { v: 1, inputs, run }`, the step is `whole: true`, `prov.by` is `ingest/im`, `own` is `im`. It hands the YAML record to `gate.add` as `im`. The YAML reader is the one that the engine uses already for this work (Python with PyYAML, as in `never-shown/build.ts`); add no new package.
7. When a place joins one of the museum's own places, the place gets `ext.im`. A record belongs to the step that made it, so `im` cannot write it. Give the numbers to `places` instead: `places` reads the same commit when `ingest/im.json` is there, and adds `ext.im` for a **published** record with the same Wikidata number.
8. Register `im: 'im.ts'` in `ENGINE_IMPORTERS`.
9. Tests in `tests/ingest-im.test.ts` and `tests/private-removed.test.ts`, on a small made-up repository that the test makes in a temporary folder with `git init`. Cover at least:
   - each way to belong (number, point, `located_in`; each class of step 2) and `traveled_to`, which is not enough;
   - a draft (neither copied nor linked); a record without an English label; a fatwa; a region by its point alone;
   - each form of `edtf` in section 2, a year before the common era (`-0384` gives -384), `hijri` alone;
   - `influenced`, `site_of` and `parent_of` in the right direction; a target that was not copied; a target that a later step makes (the relation stands at the end of the run);
   - a Companion gets `no-depiction`; `contested`; a record with `perspectives` has no `desc`;
   - a person known only by `lived_in` is copied;
   - a copied record with an end before its start is copied as it is, and stands in `im-suggestions.md`;
   - no outline in `schema/geo/`: the step stops and names it;
   - a person who may be living loses kin, day of birth and `desc`;
   - a deleted file whose number stands on a record of today is **not** removed; one that is gone is; a person of another importer with that number is held back;
   - a record that is gone in a newer commit is taken back;
   - a caught name (a made-up entry): left out before 1900, the whole record held after.
10. Add the step `im` to the fixture museum.
11. Trial on Iraq, in the folder of E-01, with `im` after `places` in `ingest/order.json`. The step needs an outline. For the trial, make `schema/geo/` of the trial folder from `places/admin-divisions/geoBoundaries-IRQ-ADM1-all.zip`, in the form that `loadDivisions` (`lib/geo.ts`) reads. The final one comes from E-09.

   ```sh
   export IM_REPO=/Volumes/country-build/work/e-02/islam-museum
   node bin/museum.ts ingest --plan --plan-out /Volumes/country-build/work/e-02/out --blocked-report /Volumes/country-build/work/e-02/blocked.json
   ```
12. The same for Turkey, with a trial folder of its own. The manifest line of Turkey's shapes waits for the ground work. If it is still open, use the shapes in the trial folder only, as a test of "inside or outside", and say so. Look up `person/jalal-al-din-rumi`: it must be the record of section 7 of the contract. `imp` may differ when the museum's own list says so.
13. Second reader. Then copy `contracts/im.md` into the repository, with what the build taught.

## Rules of this order

- Nothing is written to islam.museum. A mistake that you find there goes into the report, by record id. If the id is a name of the list or of a removed biography, write only "one record".
- A removed biography is never named: not in code, tests, logs, commits, the pull request or a message.
- A copied record is never corrected here. A find goes into `im-suggestions.md`.
- A protective flag is only added here, never taken away.
- Nothing is copied from `content/`, and no media.

## Done when

| Command | Result |
|---|---|
| `npm run ci` | passes |
| `MUSEUM_ROOT=fixture node --test tests/ingest-im.test.ts tests/private-removed.test.ts` | at least 25 tests, all pass |
| the check of step 4 | "found" twice |
| the plan for Iraq | 920 to 1,250 records of islam.museum, before places that join are taken out |
| the plan for Turkey | 400 to 545 records; Rumi as in the contract |
| `git -C "$IM_REPO" status --short` and `git -C "$IM_REPO" log origin/main..HEAD --oneline` | both empty |
| the report `im.md` in the folder of `--plan-out` | says how many records the private lists held back, as one number for all lists together |
| `grep -rn image_withheld docs schema` in the engine | no line that calls the key the source |

## Hand back

The pull request in `amado2k5/museum-engine` holds: records by class for Iraq and Turkey beside the contract's counts; relations dropped, by reason; flags given, by flag; persons who may be living; the four counts of the tool for removed biographies; what the second reader found. The report repeats the open points of the contract with the counts of the trial, and says how many rows `im-suggestions.md` has.
Write the numbers into `docs/work-orders/STATE.md`.

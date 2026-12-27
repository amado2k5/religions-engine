# E-03 · Importer: Wikidata

| | |
|---|---|
| Museum | engine |
| Needs | E-01 (the compact file, `lib/names-in.ts`), E-02 (`removed-biographies.json` in the private folder, and its rule in the gate); manifest lines for `index/` (`manifests/harvest_manifest-index.jsonl`; the ground work wrote them for Turkey, Iraq, Syria and Indonesia on 26 December 2026) |
| May run beside | any order that does not touch `tools/ingest/run.ts`, `lib/leftout.ts`, `lib/picture-targets.ts`, `schema/predicates.json`, `schema/kinds.json` |
| Model | Opus |
| Size | 1 importer, 1 new predicate, 1 new kind, about 42 tests. Records by the engine's own rules on 26 December 2026: Turkey 56,437, Iraq 12,054, Syria 10,348, Indonesia 41,835. The rule for the living takes away 8,783, 2,323, 1,859 and 4,013 of these |
| Second reader | yes: 50 persons who may be living, 50 reigns, 50 family relations and 50 dates of Iraq, each against its item; and every case of the blocked report |

## Goal

`museum ingest` can make states, rulers, people, buildings, events, works, groups, offices and museums from Wikidata, with their dates and relations. A visitor can walk from a ruler to a city, a father, a battle or a building, and sees how sure each date is.

## Read

- `contracts/wikidata.md`: **the whole file. It decides everything.**
- `contracts/places.md`, sections 2.2 and 3.2; `contracts/im.md`, sections 5 and 6.
- `tools/ingest/lib/`: `wd.ts`, `leftout.ts`, `rule.ts`, `chronology.ts`, `kinship.ts`, `living.ts`, `names-guard.ts`, `odd-facts.ts`, `values.ts`, `states.ts`, `gate.ts`. Most rules of the contract are there already. Call them.
- `docs/engineering/05-graph.md`: the budget.
- `/Volumes/egypt-build/egypt-museum/tools/ingest/wikidata.ts`: the older tool. Take the order of the work from it, and not its tables where the contract says otherwise.

## Inputs

- `/Volumes/LaCie/iraq-museum-raw/`, read-only; the compact file of E-01 in `/Volumes/country-build/work/iraq/wd/`.
- `index/must-not-miss/` of the raw folder: for the test in the report, and for the choice of living persons. The importer asks for them with `want`; without a manifest line it stops, with a message that names the request. Skip files that begin with `._`.
- Must not be touched: every museum repository, `/Volumes/LaCie`, the checks in `tools/check/`.

## Steps

1. Branch `wo/E-03-wikidata` from `main`.
2. Add `had_capital` to `schema/predicates.json`: `{ "out": "Capital", "in": "Capital of" }`. Look for every list of predicates in the engine (`grep -rn capital_of schema site tools workers`) and add it where a list must be complete. A test: the state shows "Capital", the place page shows the inverse, "Capital of", and the relation stands once in the data.
   Add `"former-division": ["former division", "former divisions"]` to `place` in `schema/kinds.json` (contract, section 4.1).
3. In `lib/leftout.ts`, add to `verdict`: a person who may be living is kept only when a must-not-miss list names them or their importance is 1 or 2 (the test stands in section 5 of the contract, word for word); an office needs a holder. The holder is found in a first pass over the compact file. `places` uses the same function, so run its tests again.
4. Write `tools/ingest/wikidata.ts` in this order, with a commit after each part:
   a. settings (`contested` among them: contract, section 8; use the reader of the rows of `keep`), the schema files that must be there, `needQualifiers`; b. the first pass: which items, which class and kind, in the order of slugs; c. numbers that a record has already (`places`, `im`, the lists): no new record; d. names, through `lib/names-in.ts`; e. dates; f. relations; g. offices and reigns; h. facts; i. the living; j. former divisions; k. `x.p18` and `x.commonscat` (section 3.7: names only, nothing is downloaded or shown); l. the pattern sentences; m. the report, with this importer's part of `ingest/reports/im-suggestions.md`.
   It exports `importer: { v: 1, inputs, run }`. The step is `whole: true`, `prov.by` is `ingest/wikidata`. Every record hands `lines: [[f]]` and `raw: [den, dar]` to `gate.add`.
5. A value of an occupation, an office or a title that `schema/values.json` does not know: `--plan` collects all of them into the report and goes on. A real run stops with the list. Nothing unknown is ever written.
6. Register `wikidata: 'wikidata.ts'` in `ENGINE_IMPORTERS`.
7. Tests in `tests/ingest-wikidata.test.ts`, on made-up items in `tests/fixtures/wikidata/`. Cover at least:
   - `contested`: a person and an event of the list get the flag, others do not; a row whose label is not the item's label stops the run;
   - each class once; a type under `skip`; no English label; a thin kind with and without a sign;
   - precisions 11, 10, 9, 8, 7 and 6; "about" (P1480); two dates of one rank; a date of lower rank; end before start; "unknown" and "none";
   - a preferred and a normal place of death: only the preferred one;
   - father, mother, adoption, a disputed parent; `spouse_of` once for a pair;
   - a reign with dates, without dates, twice; an "Emir" with and without a state; an office outside the life;
   - capitals with years; a deprecated capital; no `capital_of`; the inverse on the place page;
   - the four points of the hard block (made-up entry): an alias in a language that is not kept is not even read; a battle of 1086 with a caught alias stays, without the alias, and is a case in the blocked report; the same with a caught English label is held; an organisation without a date is held whole;
   - a person who may be living: no kin, no home, no religion, no place of birth, only the year of birth; kept by a list, kept by importance 2, not kept with an article and importance 3; each of the four lines of the test for "may be living";
   - an item that `im` has: no record, nothing added to the copied one, and relations lead to it; what the copy lacks stands in `im-suggestions.md`;
   - a former division: made when a record names it, not made when nothing does; its area by the unit of its own time; no area when the chain ends nowhere;
   - `x.p18`: the preferred of two; none for "unknown"; two records with one file name stay two; `x.commonscat`; `loadTargets` in `lib/picture-targets.ts` reads both; no page prints them;
   - an item of a type in `hold_types`: no record;
   - a list under `index/` without a manifest line: the step stops;
   - an item on a made-up list of removed biographies: held;
   - a Q number without a label is never printed;
   - two persons of one name and other years stay two;
   - Wikidata's description never stands in `desc`;
   - a second run changes nothing; a withdrawn part file takes its records back.
8. Add the step to the fixture museum.
9. Trial on Iraq in the folder of E-01, after `places` and `im`. Give it `schema/rulers.json` with one office, Q28541943 "Abbasid caliph" → `state/abbasid-caliphate`, `schema/states.json`, `schema/living.json`, `schema/caution.json`. Take `born_from` and the lists of words from the Egypt museum's `schema/`, as a trial. Each museum's own order writes the final ones.

   ```sh
   node bin/museum.ts ingest --plan --plan-out /Volumes/country-build/work/e-03/out --blocked-report /Volumes/country-build/work/e-03/blocked.json
   ```
10. Look up Al-Mutawakkil (Q220789): the record of section 7.1. His mother, his father and the group stand only if they have records: say which do.
11. Run the plan for Syria too, in a trial folder of its own. The private lists must hold back more than 0 records in the step `wikidata`. If the report says 0, stop: the guard does not work. Write the number only into the report outside the repository.
12. Second reader. Then copy `contracts/wikidata.md` into the repository, with what the build taught.

## Rules of this order

- A name is not a person. A join needs an identifier, or the name with the years and the description.
- A reign, a parent, a religion or a people is never inferred. Religion and people are not imported at all.
- A copied record of islam.museum is never changed.
- No label, no word: a Q number is never printed.
- No name of the hard-block list and no removed biography in code, tests, logs, commits or the pull request.
- Nothing about a living person beyond section 5 of the contract, also when it is easy to have.

## Done when

| Command | Result |
|---|---|
| `npm run ci` | passes |
| `MUSEUM_ROOT=fixture node --test tests/ingest-wikidata.test.ts` | at least 42 tests, all pass |
| the plan for Iraq | 8,300 to 11,200 records of this step, with the counts by class beside those of the contract. A class that differs by more than 15 percent is explained |
| the plan for Syria | ends; the private lists hold back more than 0 records |
| the test of must-not-miss in the report `wikidata.md` of `--plan-out` | names every row without a record, with a reason; no row has the reason "unknown" |
| `node -e` over the planned records of Iraq that may be living | 0 with `child_of`, `spouse_of`, `sibling_of`, `relative_of`, `lived_in`, `born_in`; 0 with a day or month of birth; each stands on a list or has `imp` 1 or 2 |
| `x.p18` and `x.commonscat` in the planned records of Iraq | the counts beside 3,548 and 2,543 of the contract, less the persons that the rule for the living takes away; no file was downloaded; no record has a new `img` |
| search of the planned records for `Q[0-9]+` in `label`, `names`, `desc` and the values of `facts` | 0 |
| the largest museum | the number of records from `places`, `im` and `wikidata` for Iraq, and an estimate for Turkey, against the 170,000 of the graph |

The planned records stand in the folder of `--plan-out` (`records/<class>.jsonl`), which E-01 made.

## Hand back

The pull request in `amado2k5/museum-engine` holds: records by class for Iraq and Syria beside the contract's counts; what was left out, by reason; reigns with and without years; former divisions made and left out; living persons kept and not kept; the number of rows in `im-suggestions.md`; the number of Q numbers without a label and the 100 that are named most often, for `ground-work`; the coverage of each must-not-miss list; cases of the blocked report, as numbers; what the second reader found.
The report repeats the open points of the contract with the counts of the trial. Write the numbers into `docs/work-orders/STATE.md`.

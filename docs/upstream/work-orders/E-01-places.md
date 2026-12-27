# E-01 · Importer: places

| | |
|---|---|
| Museum | engine |
| Needs | manifest lines for `index/` (`manifests/harvest_manifest-index.jsonl`; the ground work wrote them for Turkey, Iraq, Syria and Indonesia on 26 December 2026). Steps 1 to 11 can be built without them; the trial cannot run for a museum that has none |
| Step 18 needs | E-09, step 5 (the reader of the tiles of heights), and the squares of the country in the harvest. It is a pull request of its own after that step; steps 1 to 17 do not wait for it |
| May run beside | any order that does not touch `tools/ingest/run.ts`, `tools/ingest/lib/wd.ts`, `schema/kinds.json`. E-02 and E-03 start after it is merged |
| Model | Opus |
| Size | 2 tools, 1 new option of the runner, 2 changes in the shared library, 4 new kinds, about 45 tests. Input: 617 part files (Turkey), 90 (Iraq), 75 (Syria), 1,443 (Indonesia), measured on 26 December 2026. Output under rule A: 4,901, 1,706, 1,433 and 10,018 records, without places abroad and without places that only Pleiades has |
| Second reader | yes: 60 records of Iraq chosen by chance, each against its item, and the whole list of refused joins |

## Goal

`museum ingest` can make the places of a country: units, towns, ancient cities, and the villages that a record names. Every other
importer points to places, so this one comes first. A visitor needs it to find a thing on the map and to walk from a town to what was made there.

## Read

- `contracts/places.md`: **the whole file. It decides everything.** This order only says in which sequence to build it.
- `contracts/README.md` and `contracts/selected.md`: the form of a contract, and how an importer that exists works.
- `docs/engineering/03-data-and-ingest.md`, sections 5 to 7: licences, the order of the steps, the rules of the gate.
- `tools/ingest/base.ts` and `tools/ingest/selected.ts`: how a step uses the gate.
- `tools/ingest/lib/wd.ts`, `geo.ts`, `placenames.ts`, `leftout.ts`, `gate.ts`: use what is there. Write no second version of it.
- `/Volumes/egypt-build/egypt-museum/tools/ingest/wikidata-compact.ts`: the tool to port. `places.ts` beside it holds 2,239 lines of Egypt's own cases: do not port it.

## Inputs

- `/Volumes/LaCie/iraq-museum-raw/` for the trial, read-only. Set `MUSEUM_RAW` to it.
- `MUSEUM_WORK=/Volumes/country-build/work/iraq`: the compact file goes there. It is never in git.
- Must not be touched: every museum repository; `/Volumes/LaCie`; the Egypt museum; the checks in `tools/check/`.

## Steps

1. Branch `wo/E-01-places` from `main`.
2. Add `governorate`, `district`, `subdistrict` and `regency` to `place` in `schema/kinds.json`, each with its plural ("governorate", "governorates").
3. Write `tools/ingest/wikidata-compact.ts` as section 2.2 of the contract says. It reads `$MUSEUM_RAW/wikidata/entities/` and `entities-extra/`, checks each part against the hash of its manifest line, passes over withdrawn and unfinished parts, and writes `compact.jsonl` and `compact.meta.json` (`quals`, `name_languages`, the list of parts with their hashes, the count of items). Two runs give the same bytes.
4. In `lib/wd.ts`: add `l`, `al` and `f` to `WdEntity`. Make `wdLabels()` return the labels of the compact file, with the labels of `wikidata/labels/` on top **when that folder is there**. Today it stops without the folder. Repair `classify` for the type Q473972 (section 4.1). A test for each.
5. Write `tools/ingest/lib/names-in.ts`: one function that takes labels, aliases, the languages with their scripts (`name_languages`), the class and the last year, and returns the kept names, the caught ones as entry numbers, and "hold the record" or not. It holds the four points of section 3.2 of the contract. `wikidata` and `im` will use it too.
6. In `lib/gate.ts`, add `run.caught(step, what, entries)`: it writes one row for each case into the file of `--blocked-report`, under the key `cases`: `{ "step", "item", "entries" }`. `item` is a Q number or a record id. If the id holds a caught name, only the Q number is written. Never a name.
7. **Change nothing in `lib/licence.ts`.** The founder decided on 26 December 2026 that "CC BY-IGO" without a version is no open licence, and the engine reads it so already: class `unknown`, facts and a link ("IGO licence without a version"). Take from OCHA the numbers of a position and the link, and nothing else (section 2.6 of the contract). Test: a record with a position from such a line is written, with the address of OCHA's page in `src`; one with a description that rests on such a line alone is refused by the gate; the importer takes no name from it.
8. Give `museum ingest --plan` the option `--plan-out <folder>`. Today a plan writes no report and no blocked report. With the option it writes the reports, the file of `--blocked-report` and the planned records (`<folder>/records/<class>.jsonl`), and still nothing into the museum. It refuses a folder inside a repository, as `--blocked-report` does (`outsideRepository` in `lib/gate.ts`). A test for each.
9. Write `tools/ingest/places.ts` in this order, with a commit after each part:
   a. settings and stops; b. candidates and the floor; c. names; d. position; e. `located_in`, `part_of`, and `in_area` by the chain of P131 (section 3.4: no shape; the table of the units from `areas[].units` of `schema/areas.json` and `item` in `units` of `schema/admin.json`; the rows of `rels` for `in_area` in `schema/record-fixes.json`, read with `fixesFile()` of `lib/fixes.ts`, which has the type and no reader of these rows yet; the table, the ways up and the rows of `rels` are built and tested in `tools/lib/units.ts`: `areaByItem`, `areasAbove`, `ownAreas`; the importer gives `areasAbove` the statements that are left after steps 2 and 3 of the chain); f. Pleiades; g. al-Thurayya; h. the units of Iraq; i. the positions of OCHA (section 2.6); j. `x.p18` and `x.commonscat`; k. the report.
   It exports `importer: { v: 1, inputs, run }`. The step is `whole: true`. `prov.by` is `ingest/places`. `inputs` returns the hashes of the part files, the settings and the lists under `index/`. The step asks for those lists with `want`. A list without a manifest line stops the step, with a message that names the file and the request to the ground work. Write no manifest line yourself.
10. Register it in `ENGINE_IMPORTERS` of `tools/ingest/run.ts`: `places: 'places.ts'`.
11. Tests in `tests/ingest-places.test.ts` and `tests/wikidata-compact.test.ts`, on small made-up files in `tests/fixtures/places/`. Testland only: no real person or place. Cover at least:
   - a label that stands only under "mul"; an item without a label;
   - two positions, one for a part (P518), one of whole degrees, one outside the country;
   - each letter of the floor, a to f, and a village that has none of them;
   - P131 with an end; a unit without a record, whose parent has one;
   - `in_area`: a chain of three steps; an ended statement beside a present one; two ways to one area; two ways to two areas (none written, listed); a circle; only ended statements;
   - the units of an area: a Q number; a key that leads to its item; both in one list; a key without a row, a key without `item`, a key of two rows, an item in two areas (each stops, and the message names the value and the area);
   - the nearest unit: a province in one area and one of its districts in another, with a town in each, and a town two levels below the district;
   - a row of `rels` with `alone` against the chain; one that says the same as the chain (listed); a row without `alone`, with another label, with an unknown area, with an unknown place, and a second row for one place (each stops);
   - a list under `index/` without a manifest line: the step stops, and the message names the request;
   - an OCHA pair that passes, one with two candidates, one by "consonant skeleton", one from OpenStreetMap: only the first gives a position;
   - an item of a type in `hold_types`: no record, and the report has the number and the count alone;
   - `x.p18` and `x.commonscat`: two items with one file name stay two records, and nothing is downloaded;
   - a founding year before `first_dated_year`; P576 on a city;
   - a Pleiades join; a join refused because the points lie 40 km apart; a pair of the same name within 3 km;
   - an alias that is a sentence; an alias in a language that is not kept; a kept language in letters of another script;
   - the hard block, with a **made-up entry** that the test puts in the reader's place. Never use a real entry, and never print one: a caught alias of a place, a caught English label, a record that stays;
   - a second run on the same input: no change, the same slugs. A run after one item is gone: the record is taken back.
12. Extend the test museum: a step `places` in `fixture/ingest/order.json`, `fixture/ingest/places.json`, and the rows that they need.
13. Trial on Iraq. Make a folder `/Volumes/country-build/work/e-01/iraq/` with the least that a museum needs: `museum.json` (country Iraq, Q796, `lang` en), `ingest/order.json` with `base` and `places`, `ingest/places.json` (with `name_languages` of section 3.2), `schema/areas.json` with the governorates that the trial needs (`areas[]`, each with `id`, `order`, `label` and `units`: one area gives its governorates as Q numbers, one as keys), `schema/admin.json` (`unit_key` "unit", `levels`, and `units` with `unit`, `kind`, `name` and `item`), `schema/wikidata-types.json` with Iraq's rows of section 4.1, and `schema/periods.json` with `first_dated_year`. This is **not** a museum repository. Then:

   ```sh
   export MUSEUM_ROOT=/Volumes/country-build/work/e-01/iraq MUSEUM_RAW=/Volumes/LaCie/iraq-museum-raw MUSEUM_WORK=/Volumes/country-build/work/iraq
   node tools/ingest/wikidata-compact.ts
   node bin/museum.ts ingest --plan --plan-out /Volumes/country-build/work/e-01/out --blocked-report /Volumes/country-build/work/e-01/blocked.json
   ```
14. Compare with the contract. Look up Samarra (Q170047) in `out/records/place.jsonl`: the record must be the one of section 7.2, but for `in_area`. Explain every other difference in the pull request.
15. Give the 60 records and the refused joins to the second reader. Repair what they find.
16. **The units.** The trial's `schema/admin.json` has `item` in every row since step 13. Now it names the record of each of its units under `record` too (contract, section 3.6): `museum unit-lines` proposes, and you compare each proposal with the label, the kind and the position before you write it. The gate then puts the unit's key on the record. The importer itself does not write that key and has no table of units of its own.
17. Copy `contracts/places.md` into the repository's `contracts/`, with what the build taught. Update the table in `contracts/README.md`.
18. **The heights** (contract, section 3.7), when E-09, step 5, is merged: `--layers heights` of `tools/maps/inputs.ts`, `tools/maps/heights.py` on top of `tools/maps/geodata.py` (no second reader of tiles), `ingest/heights.json` as an input of the importer `places`, the check `heights`, and `source/copernicus-dem-glo30` with its credit. In steps 3 and 9 the mark `r` of P2044 is there from the start, so that Wikidata's sourced number wins.
    Tests, on made-up squares of 50 × 50 cells in Testland: a sourced number at Wikidata stays; one without a source gives way to the model; a unit, a mountain and a rough point get no height of the model; a point on the edge of two squares, and one south of the equator; four cells with a value are too few; 1,004 gives 1,000 and 1,005 gives 1,010; a place that moved after the reading fails the check; a museum without squares stops with the name of the folder; two runs give the same bytes.
    Trial: a country whose squares are there. Compare the model with every place that has a sourced number at Wikidata, and give the differences as counts (under 20 m, under 100 m, more) in the pull request.

## Rules of this order

- No name of the hard-block list in code, test, log, commit or pull request. Say "an entry of the list".
- No name joins two places alone.
- No count is made to fit. If the plan gives fewer than 1,450 or more than 1,960 records in Iraq (rule A, without places abroad and Pleiades-only places), find out why before anything else.
- The open points of the contract (section 11) wait for the founder or the ground work. They are not decided here.
- The floor is rule A. Only a museum's own `decisions.md` can change it.
- No position from OpenStreetMap goes into a record.
- One heavy process at a time. The compact file of Indonesia is not made in this order.

## Done when

| Command | Result |
|---|---|
| `npm run ci` | passes; no test is skipped that was not skipped before |
| `node --test tests/ingest-places.test.ts tests/wikidata-compact.test.ts` with `MUSEUM_ROOT=fixture` | at least 45 tests, all pass |
| the compact tool, run twice on Iraq | the same SHA-256 both times; 44,490 items, or the number of that day's parts with the reason |
| `museum ingest --plan` on the trial folder | ends without an error, writes nothing into `data/`, and gives 1,450 to 1,960 records under rule A |
| the same plan again | the same counts |
| the trial with a key in `schema/areas.json` whose row has no `item` | stops, names the key and the area, writes nothing |
| the places with an `in_area` in `out/records/place.jsonl` | more than 0 in each area of the trial, also in the one that gives its governorates as keys; the report counts those without one and those whose chain leads to two |
| `grep -c '"cases"' /Volumes/country-build/work/e-01/blocked.json` | 1. The file holds numbers and Q numbers, and no name |
| `grep -c '"p18"' /Volumes/country-build/work/e-01/out/records/place.jsonl` | more than 0. No file was downloaded |
| `node --test tests/licence.test.ts tests/licence-class.test.ts` with `MUSEUM_ROOT=fixture` | pass, with the new form and its refusals |
| `git -C <each museum repository> status --short` | empty: nothing was written there |

## Hand back

The pull request in `amado2k5/museum-engine` holds: the counts of the plan by kind and by rule (a to f); the counts of the contract beside
them; the ten largest types that are in no table; the number of refused joins; positions from OCHA; places without an area, and places whose chain leads to two; what the second reader found. The report says which requests to the ground work were still open, with the counts that the trial gave.
Write the numbers into `docs/work-orders/STATE.md`.

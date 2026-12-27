# E-12 · Importer: routes

| | |
|---|---|
| Museum | engine |
| Needs | E-01 (places with their Pleiades numbers; the option `--plan-out`) |
| May run beside | any order that does not touch `tools/ingest/run.ts` |
| Model | Sonnet |
| Size | 1 importer, 1 small map tool, about 20 tests. Input measured on 26 December 2026: 2,565 segments (Turkey), 604 (Syria), 23 (Iraq). Output: 204, 47 and 0 main roads as records; 1,137, 121 and 0 secondary segments as a layer of the map |
| Second reader | yes: 20 roads of Syria chosen by chance, each against its segments: the order of the stops, the date, the certainty |

## Goal

`museum ingest` makes the Roman roads of a country, each with its stops in order. A visitor can walk from Palmyra to the Euphrates, stop by stop, and
sees which part of the line is certain and which is a guess.

## Read

- `contracts/routes.md`: **the whole file. It decides everything.** This order only says in which sequence to build it.
- `contracts/README.md` and `contracts/selected.md`: the form of a contract, and how routes by hand enter a museum.
- `docs/engineering/03-data-and-ingest.md`, sections 5 to 7; `docs/engineering/02-architecture.md`, section 5 (`stops`) and section 10 (maps).
- `tools/ingest/selected.ts` (how a step uses the gate), `lib/geo.ts` (distances), `lib/tar.ts`, `lib/resolve.ts` (`normName`).

## Inputs

- `/Volumes/LaCie/syria-museum-raw/datasets/itiner-e/route-segments-syria.ndjson` (2.8 MB) and the same file of Turkey, read-only.
- Must not be touched: every museum repository; `/Volumes/LaCie`; the checks; the record format.

## Steps

1. Branch `wo/E-12-routes` from `main`.
2. Write `tools/ingest/lib/road.ts`, pure: segments in, one line and its ordered stops out (section 3.1 of the contract). Right result: tests with segments in the wrong order, one turned round, a gap of 3 km, a road with 49% and one with 50% of its length in the country, a stop 2.5 km away, two stops 1 km apart, and a line that begins at the wrong end.
3. Write the reader of `constructionPeriod` (section 3.3). Right result: a test for each row of the table. 0 in `lowerDate` gives no date.
4. Write `tools/ingest/routes.ts`: settings; roads; stops with `gate.join`; the report. It exports `importer: { v: 1, inputs, run }`; the step is `whole: true`; `prov.by` is `ingest/routes`. The file of segments is read once.
5. Mark conjecture: the fact `certainty` and `x.conjectured` (section 3.2), and the sentence on the page of the road. Right result: a test for a road that is all certain, one that is all conjectured, and one of both. al-Thurayya is not read: a test proves that the step never asks the gate for it.
6. Register it in `ENGINE_IMPORTERS` of `tools/ingest/run.ts`: `routes: 'routes.ts'`.
7. Write `tools/maps/route-lines.ts` (section 3.5): it reads the records and the harvest and writes `derived/geo/routes.geojson`. It holds the records' segments and the layer `secondary`, which has no `route`. Right result: two runs give the same bytes; the head of the file holds source, licence and credit; a conjectured segment carries `certainty` and is drawn broken in the test museum.
8. Tests in `tests/ingest-routes.test.ts`, on made-up segments under `tests/fixtures/routes/`. Testland only. Cover also: a road mostly abroad, which is listed with its share; the setting `to`; a secondary road, which makes no record and stands in the layer; a stop that joins, one whose number stands beside another name, one that the museum does not have; "Untitled"; a name with "/"; several building periods; the hard block with a **made-up entry**; a second run without a change; a run after a segment is gone.
9. Extend the test museum with a step `routes` and two roads.
10. Trial on Syria. Make the folder `/Volumes/country-build/work/e-12/syria/` with `museum.json` (Syria, Q858), `ingest/order.json` with `base`, `places`, `routes`, their settings, and `schema/sources.json` with `source/itiner-e`. This is **not** a museum repository. Then:

   ```sh
   export MUSEUM_ROOT=/Volumes/country-build/work/e-12/syria MUSEUM_RAW=/Volumes/LaCie/syria-museum-raw MUSEUM_WORK=/Volumes/country-build/work/syria
   node bin/museum.ts ingest --plan --plan-out /Volumes/country-build/work/e-12/out --blocked-report /Volumes/country-build/work/e-12/blocked.json
   ```
   Right result: `out/records/route.jsonl` holds `route/palmyra-soura` with the eight stops of section 8.1. More of them may be joined to places than the contract shows.
11. Give the 20 roads to the second reader. Repair what they find.
12. Copy `contracts/routes.md` into the repository's `contracts/`, with what the build taught. Update the table in `contracts/README.md`.

## Rules of this order

- No stop is added that the data does not have, also when the name of the road ends there.
- No line is drawn between two stops that have none in the data.
- No Sea Lane and no River becomes a route.
- No name joins a place alone.
- No route by hand is written in this order. That is a museum's work. So are the sentences that tie the ancient names to the towns of today: 204 and 47.
- No road and no name comes from al-Thurayya. No secondary road becomes a record.
- No name of the hard-block list in code, test, log, commit or pull request. Say "an entry of the list".
- What waits (section 12 of the contract) is not decided here.
- Never print, log, commit or ask for a secret, and never open the founder's key folder.

## Done when

| Command | Result |
|---|---|
| `npm run ci` | passes; no test is skipped that was not skipped before |
| `MUSEUM_ROOT=fixture node --test tests/ingest-routes.test.ts` | at least 20 tests, all pass |
| the plan of step 10 | no error; nothing in `data/`; 47 roads, or a few less, because two stops that lie close count as one. Explain more than 3 of difference |
| the same plan on Turkey | about 204 roads, by the same rule |
| the same plan on Iraq | 0 roads, and no error |
| the same plan again | the same counts, ids and stops |
| `git -C <each museum repository> status --short` | empty |

## Hand back

The pull request in `amado2k5/museum-engine` holds: roads made; roads left out, by reason; roads of another museum, with their share; roads with a conjectured part; roads that wait for a sentence; how many have a date; stops joined and not joined; the twenty places that
most roads name and the museum does not have; what the second reader found. Write the numbers into `docs/work-orders/STATE.md`.

# E-11 · Importer: inscriptions

| | |
|---|---|
| Museum | engine |
| Needs | nothing for step 1. For the rest: E-01 (places: they carry the Pleiades numbers that a find-spot joins to; and the option `--plan-out`) |
| Needed by | E-09 and E-10 need **step 1**. So step 1 is a pull request of its own, and comes first |
| May run beside | any order that does not touch `tools/ingest/run.ts`, `tools/ingest/lib/identifiers.ts` or `site/lib/licence.ts` |
| Model | Opus |
| Size | 1 change of the engine (step 1), 1 importer, 3 small readers (zip, table, Excel sheet), about 45 tests. Measured on 26 December 2026: 1,505 inscriptions of IAph in Turkey, 1,110 of Palmyra in Syria; EDH 1,323, 4 and 294 rows; DHARMA 311; eCUT 816. Oracc is measured in step 2 |
| Second reader | yes: step 1 as a whole, because it is about licences; then 40 records of Syria, 40 of Turkey and 20 of Indonesia chosen by chance, each against its row or file: date, language, find-spot, text |

## Goal

`museum ingest` makes one `object` for each inscription of the open editions, with its text in its own script, its date and its place. A visitor of Palmyra
or Aphrodisias can read what is written on the stones, and see from which edition it comes.

## Read

- `contracts/inscriptions.md`: **the whole file. It decides everything.** This order only says in which sequence to build it.
- `contracts/README.md` and `contracts/selected.md`: the form of a contract, and how an importer that exists works.
- `docs/engineering/03-data-and-ingest.md`, sections 5 to 7.
- `tools/ingest/lib/gate.ts` (`join`, `add`, `hold`), `lib/identifiers.ts` (`jsonOf`, `identifierFits`), `lib/object-date.ts` (`ordinalSpan`), `lib/tar.ts` (how an archive is read).
- `site/lib/licence.ts` (`termsOf`, `dataFiles`), `site/lib/meta.ts` (`data/index.json`), `site/strings/`, `site/reference/pages.ts` (the licences), `tests/data-terms.test.ts`: how ODbL is kept apart today.

## Inputs

- `/Volumes/LaCie/syria-museum-raw/datasets/zenodo/palmyra-public-inscriptions/` and `datasets/edh/`; `/Volumes/LaCie/turkey-museum-raw/datasets/inscriptions/iaph2007/`; `/Volumes/LaCie/indonesia-museum-raw/texts/dharma/nusantara-epigraphy/`; `texts/oracc/` of Iraq and Syria (each archive is one file). All read-only.
- For EDH read the one file `edh_data_text.csv`. **Do not open the 1,323 small XML files**: the drive needs very long for them.
- Must not be touched: every museum repository; `/Volumes/LaCie`; the licence reader. `site/lib/licence.ts` is changed in step 1 and not after.

## Steps

1. **Built** (decision E29, point M; the tests stand in `tests/data-terms.test.ts` and `tests/written.test.ts`). **What is left of this step: its second reader**, who reads section 1a of the contract against the code. What the step asked for:
   **The rule for CC BY-SA** (section 1a of the contract), on the branch `wo/E-11-share-alike`, as a pull request of its own. Each row of the table of that section is built and has a test in `tests/data-terms.test.ts`:
   - a record with a text from a `cc-by-sa` source stands in `<class>.cc-by-sa-4.0.jsonl.gz` (the exact licence stands in the name) and **not** in `<class>.jsonl.gz`;
   - the same source in `x.facts_only`: the record stays in the main file, and the licence of that file does not change;
   - `x.facts_only` on a record whose text points to that source: `museum check` fails;
   - a record with a text under CC BY-SA and a source under ODbL: the build stops and names both;
   - each combination of terms gives a true sentence in the foot, on the page of the licences and in `data/index.json`;
   - the page of a record shows the credit and the licence beside the text.
   The test that expects an error for every other share-alike licence stays, with a licence that has no rule. Extend the test museum by one inscription under CC BY-SA. Right result: `npm run ci` passes, and the test museum has an `object.cc-by-sa-4.0.jsonl.gz` with one line. Give it to the second reader, and merge it before E-09 and E-10 go past their first steps.
2. **Measure Oracc**, on the branch `wo/E-11-inscriptions` from `main`. A small script reads `metadata.json` and `catalogue.json` of each archive in `texts/oracc/` of Iraq and Syria, one archive at a time, straight from the drive, and unpacks nothing to the disk. It counts: projects with an open statement; different P numbers; P numbers with words in `provenience`, by these words; those whose words name a place of the country; P numbers in several projects; and whether an archive holds the words of a translation. Right result: a table in `docs/work-orders/STATE.md`. **More than 20,000 P numbers with a find-spot in one country: stop here and report to the lead.** An earlier try to read all catalogues at once did not finish: use a limit of time for each archive.
3. Write `tools/ingest/lib/zip.ts`: list the entries of a zip archive and read one, with `node:zlib` alone. It refuses an entry that unpacks to more than a limit, and never writes an entry to the disk. Right result: tests on a made-up archive, a damaged one, and a name with `../`.
4. Write `tools/ingest/lib/table.ts`: a reader for tables with commas (quotes, line breaks inside quotes, a mark at the start of the file) and one for the first sheet of an Excel file, by column letter. Right result: a test with an empty cell in the middle of an Excel row.
5. In `lib/identifiers.ts`: `jsonOf` returns the rows of a `.csv` file as objects. Right result: `identifierFits` finds "668331" beside "Palmyra" in a made-up table and refuses it beside another name. All tests that exist still pass.
6. **The stage.** Add `inscriptions` after `library` to `STAGES` in `tools/ingest/run.ts`. Amend `docs/engineering/03-data-and-ingest.md`, section 6: step 8 becomes "The library: books, articles and works with their text", a new step 9 is "Inscriptions", and the steps after it move by one; and the line on the order in `02-architecture.md`. Right result: the test on the order of the stages refuses `inscriptions` before `library`.
7. **The Śaka year.** Write `dateFromSakaYear` in `lib/chronology.ts` (section 3.4). Right result: tests for 829 (907 or 908), 1, 0, 1901, a year that is no whole number, and a title that also gives the full day.
8. If E-10 is merged, use its `lib/xml-lite.ts`. If not, write it as that order says.
9. Write `tools/ingest/inscriptions.ts`, with a commit after each part: a. settings and stops; b. the Palmyra table; c. IAph; d. the text rules of section 3.5; e. EDH; f. DHARMA; g. Oracc and eCUT (section 3.6); h. the country test and the joins; i. the report. It exports `importer: { v: 1, inputs, run }`; the step is `whole: true`; `prov.by` is `ingest/inscriptions`. The word tables of section 3.3 stand in `schema/inscriptions.json` of the engine.
10. Register it in `ENGINE_IMPORTERS` of `tools/ingest/run.ts`: `inscriptions: 'inscriptions.ts'`.
11. Tests in `tests/ingest-inscriptions.test.ts`, on made-up files under `tests/fixtures/inscriptions/`. Testland only. Cover at least:
   - Palmyra: equal years; two years; a year 0; BCE; no number; "unknown" as a building; "Graffitti" as a material;
   - EDH: only a start; a century; a minus sign before a height; "bei"; "?"; a word that is in no table; two fields in two scripts; the same `tm_nr` twice;
   - IAph: `<supplied>`, `<ex>`, `<gap>`; no edition; each of the five sentences that mean "no translation"; two equal titles;
   - DHARMA: a full date, a century, only a Śaka year; an empty edition; a title that `readSpan` would read wrongly;
   - Oracc: no `members`; a project with a closed statement, and one without any; `epsd2-literary`; one P number in three projects, in each order of section 3.6; a Q number; words of a place that are in the table, that say "out", and that are missing;
   - a find-spot that joins by its number; one whose number stands beside another name; a row outside the country, counted and not written; `keep`;
   - a data set without an entry in `sites`; a missing source record; the terms of a record of EDH (`by-sa`) and of Palmyra (`by`);
   - the hard block with a **made-up entry**; a second run without a change; a run after a row is gone.
12. Extend the test museum: a step `inscriptions` after `library`, and the rows it needs.
13. Trial on Syria. Make the folder `/Volumes/country-build/work/e-11/syria/` with `museum.json` (Syria, Q858), `ingest/order.json` with `base`, `places`, `inscriptions`, their settings, and `schema/sources.json` with the five sources. This is **not** a museum repository. Then:

   ```sh
   export MUSEUM_ROOT=/Volumes/country-build/work/e-11/syria MUSEUM_RAW=/Volumes/LaCie/syria-museum-raw MUSEUM_WORK=/Volumes/country-build/work/syria
   node bin/museum.ts ingest --plan --plan-out /Volumes/country-build/work/e-11/out --blocked-report /Volumes/country-build/work/e-11/blocked.json
   ```
   Right result: `out/records/object.jsonl` holds `object/palmyra-pat-9` and `object/edh-hd044000` as section 7 of the contract shows them. Berytus stands in the list of rows outside the country with 43.
14. The same plan on Turkey, Iraq and Indonesia, each in a trial folder made in the same way.
15. Give the 100 records to the second reader. Repair what they find.
16. Copy `contracts/inscriptions.md` into the repository's `contracts/`, with what the build taught. Update the table in `contracts/README.md`.

## Rules of this order

- No text is translated, corrected or completed, by you or by a model.
- No source changes its kind or its licence in order to pass a check. `x.facts_only` is never written on a record that holds a text, a title or a description of that source.
- No year of another calendar is converted by hand.
- No inscription of the Islamic era is written in this order: that is each museum's library order.
- No German word is translated by you: a word outside the tables is listed.
- No name joins a person or a place alone.
- Say "found at" only for a place of finding that the edition gives. Never write "gift" or "purchase".
- No name of the hard-block list in code, test, log, commit or pull request. Say "an entry of the list".
- What waits (section 11 of the contract) is not decided here.
- Never print, log, commit or ask for a secret, and never open the founder's key folder.

## Done when

| Command | Result |
|---|---|
| `npm run ci` | passes; no test is skipped that was not skipped before |
| `MUSEUM_ROOT=fixture node --test tests/ingest-inscriptions.test.ts` | at least 35 tests, all pass |
| `MUSEUM_ROOT=fixture node --test tests/data-terms.test.ts` | the six cases of step 1 pass |
| the plan of step 13 | no error; nothing in `data/`; 1,110 inscriptions of the Palmyra table, 25 rows listed without a number, 275 rows without a date in the source (some of them may be among the 25); EDH: 213 inside, and those of the other 81 that lie within 5 km or whose place is joined |
| the same plan on Turkey | IAph 1,505; EDH at least 1,179 and at most 1,323 |
| the same plan on Indonesia | 311, all with the terms `by-sa` |
| the same plan again | the same counts and ids |
| `git -C <each museum repository> status --short` | empty |

## Hand back

The pull request in `amado2k5/museum-engine` holds: inscriptions by source, language, century; how many have no date, no place, no text; words in no table;
rows outside the country by place; records under CC BY-SA, by source; the table of Oracc of step 2;
what the second reader found; and what still waits (section 11 of the contract).
Write the numbers into `docs/work-orders/STATE.md`.

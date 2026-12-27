# E-10 · Importer: library

| | |
|---|---|
| Museum | engine |
| Needs | E-01 (it gives `museum ingest --plan` the option `--plan-out`); **E-11, step 1** (the rule for CC BY-SA, a pull request of its own) |
| May run beside | any order that does not touch `tools/ingest/run.ts`, `tools/ingest/lib/library.ts`, `tools/ingest/lib/licence-class.ts` or `site/lib/prose.ts`. So not beside E-09, step 2 |
| Model | Opus |
| Size | 1 importer, 2 small tools, 5 small changes of the engine, about 40 tests. Input that passes the licence reader, measured on 26 December 2026: Internet Archive 547 items (Turkey) and 87 (Iraq); ACO 402, 400 and 400 volumes, which are 332, 347 and 334 books; FRUS 129, 42, 31 and 17 volumes; Gutenberg 1 book in Indonesia and 11 in Iraq; one catalogue in Syria. Works with a text: 632 Syriac and 7,262 cuneiform (Iraq), 102 Old Javanese and other (Indonesia) |
| Second reader | yes: 40 records of Iraq chosen by chance, each against its `_meta.json`, MARC or TEI file, and the whole list "perhaps the same book"; 30 of the 104 articles whose title came from the file, each against its PDF; 20 works against their files |

## Goal

`museum ingest` makes a `source` record for each book, volume and article of the harvest that the museum may cite. A page can then
name its source with author, title, year, holder and address, and a visitor can open the scan at its holder.
The Syriac, cuneiform and Old Javanese texts of three open collections become works that a visitor can read.

## Read

- `contracts/library.md`: **the whole file. It decides everything.** This order only says in which sequence to build it.
- `contracts/README.md` and `contracts/selected.md`: the form of a contract, and how an importer that exists works.
- `docs/engineering/03-data-and-ingest.md`, sections 5 to 7: licence classes, the order of the steps, the rules.
- `tools/ingest/selected.ts`: how a step uses the gate (`want`, `usable`, `line`, `look`, `licence`, `add`, `hold`, `finish`).
- `tools/ingest/lib/library.ts` and `lib/documents.ts`: the functions for titles, authors, volumes and languages. Use them. Write no second version.
- `tools/check/source-records.ts`: what every source record must say.
- `site/lib/prose.ts` (`locWords`), `site/lib/scan.ts`, `tools/cite/`, `tools/check/launch.ts`: how a citation is worded and checked today.

## Inputs

- `/Volumes/LaCie/iraq-museum-raw/`, read-only, for the trial. Folders `books-public-domain/`, `modern/frus/volumes/`, `texts/gutenberg/`, `texts/syriac-corpus/`, `texts/ebl/`, `articles/`, `texts/articles/`. The drive is slow with many small files: 140 Syriac files took 70 seconds.
- `/Volumes/LaCie/indonesia-museum-raw/texts/dharma/nusantara-philology/`, read-only, for the works of Indonesia.
- `/Volumes/LaCie/turkey-museum-raw/index/books.sqlite`, opened with `?mode=ro`, for one test of the page index by hand.
- Must not be touched: every museum repository; `/Volumes/LaCie`; the patterns of the licence reader (step 3 changes only where it finds the law). A line that the licence reader holds stays held.

## Steps

1. Branch `wo/E-10-library` from `main`. Right result: `git status` is clean on the new branch.
2. **Amend the law**, `docs/engineering/03-data-and-ingest.md`, section 7, the point "A scan carries its title page". The new words: "A book or an article has the picture or the text of its title page in the record of the source. The marker of a citation counts the leaf, because the leaf opens the scan. The reader sees the printed page where the page data gives it, and otherwise the words 'leaf n of the scan'; a printed page is never guessed. A citation of a scan whose title page is not confirmed, or that no page index can check, waits: `museum check` counts it, `museum check:launch` fails on it." Right result: the document says what the code of step 4 does.
3. **The law of official texts.** `classOfLine` takes the law from the museum's `schema/official-law.json` (section 3.9 of the contract), and no longer from `classes.official.law`. All six keys must be there, and `source` must be a record. Move the test museum's law. Right result: tests for no file, a file with an empty key, a source that does not exist, and a complete file.
4. **Citations.** `tools/cite/leaves.ts` and `derived/leaves.json` (section 3.4). The strings `src.page` and `src.volumePage` become "leaf {0} of the scan" and "volume {0}, leaf {1} of the scan", in every language that has them; two new ones say "page {0}" and "volume {0}, page {1}". A new launch check `title-pages`, whose note `museum check` prints. The limit `x.limits` in the check of quotations, in the index and in the search. First compare one item of Turkey with hidden pictures (`amasyatrhi01yasauoft`: 434 pictures, 6 hidden) with the number of pages of its PDF: 428 is right. If it differs, stop and report. Right result: tests for hidden pictures before the leaf (our leaf is not `leafNum`), for a number with a confidence of 89, 90 and none, for an item without page data, for a leaf with and without a printed number; a citation that waits is green in `check` and red in `check:launch`; a quotation of 40 words passes and one of 41 fails; a `media` record that shows a page of a source with `"page_pictures": false` fails.
5. Add the predicate `edition_of` to `schema/predicates.json`: "Edition of", "Editions". Right result: a source with the edge shows it, and the work shows its editions.
6. Write `tools/ingest/lib/imprint.ts`: one pure function for the dates of section 3.2. Right result: a test for each row of that table, with its example text.
7. Write `tools/ingest/lib/xml-lite.ts` if the engine has no reader for XML: a small pure reader for elements, attributes and text, with no network and no outside entities. Right result: tests on a made-up MARC file, a TEI head and a file with a `DOCTYPE`, which it refuses.
8. Write `tools/library/first-pages.py` (run with `uv`, with the version of its package at the top): it proposes `ingest/article-titles.jsonl` (section 3.10). Read each proposal, and copy the title from the first page where the file's own data do not hold it.
9. Write `tools/ingest/library.ts`, with a commit after each part: a. settings; b. Internet Archive; c. ACO; d. FRUS; e. articles; f. Gutenberg and Sefaria; g. Sbath; h. title pages; i. the page index; j. works with a text (section 3.8); k. the report. It exports `importer: { v: 1, inputs, run }`; the step is `whole: true`; `prov.by` is `ingest/library`.
   - Ask the gate for the metadata lines first. `look` reads only `_meta.json`, `_record.json`, MARC, the TEI volumes, the JSON and XML of articles, the head of a Gutenberg text, and the files of section 3.8. **The importer never reads a PDF, an image or an OCR file.** `fragments.json` has 73.9 MB: read it once.
   - The TEI volumes are large. Read one at a time and keep only its head and its `<pb>` marks.
   - Read `index/books.sqlite` with `node:sqlite` in read-only mode, only for counts. When it is missing, `indexed` is false.
   - OpenArabicPE and Wikisource: write the readers of section 2.7 and 2.8 only as far as the journal record and the page record. Their lines are held today. A test on made-up lines of the class `cc-by-sa` proves that they work once the class is repaired.
10. Give the gate the author, the publisher, the place and the address **from the file** with the record, so that the hard block reads them. Right result: a test with a made-up entry of the list in the publisher field makes no record and reports only a number.
11. Register it in `ENGINE_IMPORTERS` of `tools/ingest/run.ts`: `library: 'library.ts'`.
12. Tests in `tests/ingest-library.test.ts`, on small made-up files under `tests/fixtures/library/`. Testland only: no real book and no real person. Cover at least:
   - `creator` missing, a string, a list; `date` missing; a title in two scripts;
   - an ACO book in two volumes; a last author that is a library; no MARC file;
   - an item with two PDFs; two scans of one volume; two editions of one title;
   - the same DOI in two sources; an article with a title from its data, one from its first page, one whose title does not stand on the first page, one without a line;
   - a title page that fits, one that does not fit, none;
   - a scan with some printed pages, with none, and without an index;
   - an ACO book of 1930, one of 1931 and one without a year: `x.limits`, a quotation of 40 words and one of 41, a picture of a page (refused); an article of OpenArabicPE: a record with its printed page, and no text; a pair of `works` with both records and with one; a title of the Qur'an; a held licence, grouped in the report;
   - a second run: no change and the same slugs. A run after one line was withdrawn: the record or the volume goes.
   - a work with an author's number that a person has, with a number that nobody has, with a name only; two files with one work number; a fragment with an uncertain genre, without a genre, from a site abroad, and one that stands twice; a text file without a credit, which stops the step.
13. Extend the test museum: a step `library` in `fixture/ingest/order.json`, and the rows that it needs.
14. Trial on Iraq. Make the folder `/Volumes/country-build/work/e-10/iraq/`: `museum.json` (Iraq, Q796, `lang` en), `ingest/order.json` with `base` and `library`, the schema files that `base` asks for, and `schema/sources.json` with `source/syriac-corpus` and `source/ebl-fragments`. This is **not** a museum repository. Then:

   ```sh
   export MUSEUM_ROOT=/Volumes/country-build/work/e-10/iraq MUSEUM_RAW=/Volumes/LaCie/iraq-museum-raw MUSEUM_WORK=/Volumes/country-build/work/iraq
   node bin/museum.ts ingest --plan --plan-out /Volumes/country-build/work/e-10/out --blocked-report /Volumes/country-build/work/e-10/blocked.json
   ```
   Right result: it ends without an error, and `out/records/source.jsonl` holds the two records of sections 7.1 and 7.2 of the contract, and `out/records/work.jsonl` that of section 7.3.
15. The same on Indonesia, in `/Volumes/country-build/work/e-10/indonesia/`, for the 102 editions.
16. Give the 40 records, the lists, the 30 articles and the 20 works to the second reader. Repair what they find.
17. Copy `contracts/library.md` into the repository's `contracts/`, with what the build taught. Update the table in `contracts/README.md`.

## Rules of this order

- No title is made from a file name. No printed page is computed from a leaf. No leaf is guessed to be the title page.
- No fact, name or date comes from OCR text.
- An author is a fact. No name joins a person: only the number of an author does.
- No article of a law is written from memory, and none in this order: that is each museum's first work order.
- No text of OpenArabicPE is quoted. No text under CC BY-SA enters a file under another licence.
- No name of the hard-block list in code, test, log, commit or pull request. Say "an entry of the list".
- What waits (section 11 of the contract) is not decided here.
- Never print, log, commit or ask for a secret, and never open the founder's key folder.

## Done when

| Command | Result |
|---|---|
| `npm run ci` | passes; no test is skipped that was not skipped before |
| `MUSEUM_ROOT=fixture node --test tests/ingest-library.test.ts` | at least 40 tests, all pass |
| the plan of step 14 | no error; nothing written into `data/`. ACO gives about 347 records, FRUS 42, Gutenberg 11, the Internet Archive at most 87; works 632 and 7,262 (the 15 articles only with their lines in `article-titles.jsonl`). Explain a difference of more than 5% |
| the plan of step 15 | 102 works, 102 text files or a list of the empty ones |
| the same plan again | the same counts and the same ids |
| the held list of the plan | of `openarabicpe`, `wikisource`, `gutenberg` and `pmc`: only the 4 `read-only` lines of `gutenberg` (2 books) |
| `node -e` over `out/records/source.jsonl` with `sourceRecordFaults` | no fault |
| `git -C <each museum repository> status --short` | empty |

## Hand back

The pull request in `amado2k5/museum-engine` holds: records by source; how many have no author, no year, no title page, no printed page; ACO books from 1931 or later, as a count (their limits are decided); works by collection, with the authors joined; the articles whose title came from the file; the
groups of held lines; what the second reader found. It names what still waits (section 11 of the contract).
Write the numbers into `docs/work-orders/STATE.md`.

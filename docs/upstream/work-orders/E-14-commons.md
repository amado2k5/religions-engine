# E-14 · The importer of Wikimedia Commons and other pictures

| | |
|---|---|
| Museum | engine |
| Needs | E-13 merged (it brings `tools/ingest/lib/picture.ts`); the repair of the derive tool on `main` (step 2). For a real import of Commons, not for the code: manifest lines for the Commons sidecars (`manifests/harvest_manifest-commons-sidecars.jsonl`; on 26 December 2026 Turkey has them but for 1,758 pictures; Iraq, Syria and Indonesia have no Commons pictures yet) |
| May run beside | orders that do not change `tools/ingest/`. The orders of the family `wikidata` may run at the same time in their own files |
| Model | Sonnet |
| Size | Turkey 15,379 lines of Commons (13,605 files). Others: Turkey 162 pictures, Iraq 319 and one web page, Syria 111, Indonesia 1. 1,598 files for the queue of the first run. New code: about 7 files |
| Second reader | yes: the word lists of the queue; 100 pictures that the queue did **not** catch, looked at one by one; the changed lines of `gate.ts` and `licence-class.ts`; the reason of the public domain of 50 files against their pages on Commons |

## Goal

`museum ingest` can turn free pictures into media records with the right author, licence and credit line, and a second tool gives each picture to the record it shows. A visitor sees a page of Konya with pictures, and under each picture who made it and what may be done with it.
No picture with a doubt gets through: a doubt goes into a list for a person.

## Read

- **`contracts/commons.md`: the contract. It decides everything.** Its source is `/Volumes/country-build/work/engine-docs/contracts/commons.md`.
- `contracts/objects.md`, section 7, and `tools/ingest/lib/picture.ts`: the shared code for pictures.
- `tools/ingest/lib/commons-media.ts`: the record of a Commons picture is written there already. Use it.
- `tools/ingest/lib/pictures.ts` and `tools/ingest/lib/picture-targets.ts`: the linker. The contract, section 6, says which of its rules are used and which are not.
- `tools/ingest/lib/licence-class.ts` and `gate.licence` in `tools/ingest/lib/gate.ts`: the reader that gets the list of reasons.
- `tools/check/depiction-modern.ts`, `tools/check/depiction-words.ts`, `tools/safety/never-shown/review-line.ts`: what the checks ask of a review.
- `tools/media/derive.ts` and `tools/media/lib/`: how the small files are made.

## Inputs

- The repository `amado2k5/museum-engine`, branch `main`.
- The work folder `/Volumes/country-build/work/e-14/`.
- For the trial, to read only: `/Volumes/LaCie/turkey-museum-raw/` and `/Volumes/LaCie/iraq-museum-raw/`. The drive is slow and shared: run one trial at a time.

New files:

1. `contracts/commons.md` (copied)
2. `tools/ingest/commons.ts`
3. `tools/ingest/lib/picture-queue.ts` (the groups, the word lists)
4. `tools/ingest/pictures.ts` (the linker)
5. `tools/media/look.ts` (the looking copies)
6. `schema/pd-reasons.json` and `tools/ingest/lib/pd-reason.ts` (the reasons of the public domain)
7. `schema/commons-institutions.json` (the list of rule 4)
8. `tests/commons.test.ts`, `tests/pd-reason.test.ts` and made-up files under `tests/fixtures/commons/`

Changed files: `tools/ingest/run.ts` (one row), `tools/ingest/lib/licence-class.ts` (the argument `reason`), `tools/ingest/lib/gate.ts` (the method `reason`), `tools/ingest/lib/commons-media.ts` (the name of the institution, as a last argument), `tools/ingest/lib/pictures.ts` (the rule `depicts`), `tools/ingest/lib/picture-targets.ts` (the item number of a record, if the target lacks it), `contracts/README.md` (one row), `docs/engineering/notes/port.md` (one paragraph).

Must not be touched: every other line of `gate.ts` and `licence-class.ts`; `schema/manifest-classes.json` and every check; every museum repository; everything on `/Volumes/LaCie`.

## Steps

1. **Make a clone and a branch.**
   ```sh
   mkdir -p /Volumes/country-build/work/e-14
   git clone https://github.com/amado2k5/museum-engine.git /Volumes/country-build/work/e-14/museum-engine
   cd /Volumes/country-build/work/e-14/museum-engine
   git checkout -b wo/e-14-commons origin/main
   npm ci && npm run typecheck && npm test
   ```
   Right result: no failure.
2. **Prove that the derive tool finds an original by its manifest path.**
   ```sh
   ls tools/media/lib/ledger-originals.ts tools/ingest/lib/picture.ts
   grep -n "ledgerOriginals" tools/media/derive.ts
   ```
   Right result: both files are there, and `derive.ts` uses `ledgerOriginals`. If one is missing, stop: contract, section 7. Do not write the repair yourself.
3. **Copy the contract** to `contracts/commons.md` and add its row to `contracts/README.md`.
4. **Teach the engine's reader the reasons of the public domain**: contract, section 4, rule 2. Copy the list letter for letter into `schema/pd-reasons.json`; write `pdReason`; add the argument `reason` to `classOfLine` and the method `reason` to the gate, as the contract gives them.
   Right result, by at least one test for each row of the table:

   | Categories of the sidecar | Result |
   |---|---|
   | `PD-old-100-expired`; also `Author died more than 100 years ago public domain images` | copied, `died_100` |
   | `PD-old-70-expired` | copied, `age_and_us` |
   | `PD-old-70` and `PD US expired` | copied, `age_and_us`, both words kept |
   | `PD-self`; also `CC-Zero` | copied, `released` |
   | `PD US Marines` | copied, `government` |
   | `Author died more than 70 years ago public domain images` alone | not copied, `age` |
   | `PD US expired` alone | not copied, `us` |
   | `PD-Art (PD-old)` alone; `PD Old` alone | not copied, `old` |
   | `PD France` alone; `PD-Ottoman` alone | not copied, `one-law` |
   | none | not copied, `none` |
   | `pd-old-100-expired` (small letters) | not copied: letter for letter |

   **The field `templates`.** `pdReason` also reads the names in the field `templates` of the sidecar, when it is there, against the same list. The ground work writes it since 26 December 2026 (contract, section 4, rule 2): a JSON list of every template of the file page, helpers and sub-pages included. Read it as the contract says: drop a name with a `/`, compare the others whole. On that day 129 lines of Turkey had the field; use them for the trial. **The importer never fetches it.**
   **The template step starts only when the field is there.** The importer looks at two things: the row of the country in `/Volumes/LaCie/country-museums/HARVEST-STATUS.md` (any state but NOT STARTED), and the key `templates` on the file's line in force: its line of `manifests/harvest_manifest-commons-sidecars.jsonl` (Turkey, Morocco), or the picture's own line of `manifests/harvest_manifest-commons.jsonl` (Iraq, Syria, Indonesia). When one of the two things is missing, the step does not start; the lines stay held and are counted, and the report says "the templates are not there yet". When only some lines have the key, the files of the other lines stay held.
   Right result, by tests: `PD Old` in `categories` and `PD-old-100-expired` in `templates` is copied; the same without the field is held; the same with the field in the sidecar and no key on the line is held; a museum without that manifest file is no error; the key on the picture's own line counts as the key on the sidecar's line does; a list that also holds `Box-shadow`, `PD-Layout` and `PD-old-100-expired/en` gives the same result as the reason alone; a field written as one string with `|` gives the same result as the list; an unknown name that begins with `PD-` opens nothing and is counted by its name; an unknown helper is not counted.

   **"No restrictions".** Copy the list of rule 4 into `schema/commons-institutions.json` and write `institutionReason`. This is the founder's decision of 26 December 2026. Right result, by at least one test for each row (all with `license` "No restrictions"):

   | Sidecar | Result |
   |---|---|
   | Flickr's "The Commons", `artist` "The Library of Congress", date `1890-01-01 00:00` | copied; the credit line has `by the statement of the Library of Congress` |
   | the same, date `1930` | out: date |
   | the same, date `between 1925 and 1935` | out: date |
   | the same, date `between circa 1860 and circa 1880date QS:P,+1860` | copied |
   | the same, no date; also `Taken in 1915` | out: date |
   | the same, without the category `Files from Flickr's 'The Commons'` | out: institution |
   | `credit` on the account `internetarchivebookimages`, date `1885` | out: institution |
   | `credit` on the account `statelibraryofnsw`, `artist` a photographer, date `1915` | copied, the State Library of New South Wales |
   | the same, date `2014-02-25 10:00:54`, with the category "1915 in Turkey" | out: date |
   | `credit` on the account `saltonline`, date `1921` | out: private |
   | the category and the credit of the Brooklyn Museum, no `license_url`, date `1903` | out: private |

   And: a sidecar with another `pageid` stops the step; the tests that were there before still pass, unchanged.
5. **Write `picture-queue.ts`**: pure functions that give the groups A to E of section 8, and the group (`age`, `us`, `old`, `one-law`, `none`) of a file of the public domain that is not copied. Copy the word lists exactly.
   Right result, by tests: "Dead soldiers", 1915, is A; the same words with the year 1780 are not. A picture without a year and with "portrait" is E. And one test of the rule on the records that step 6 writes: by `pictureRule`, a record made from a sidecar without `date` is `waiting`, like one dated "2019-03-24", and one dated "1220s" is `shown`.
6. **Write `commons.ts`.** For each source one gate with its own `by`. For Commons, in this order:
   1. group the lines by `source_id`, and take the first path in the alphabet;
   2. leave out what is no picture;
   3. ask `want` for the picture and for the path of its sidecar;
   4. when a sidecar is in `nowhere` of the answer: stop the run with the message of section 4 of the contract, which names the request to the ground work. **Never read the sidecar with `readFileSync`;**
   5. `pictureBarred(line)`; then `gate.reason(picture, sidecar)`; then `gate.licence(path, 'picture')`; then `commonsLicence(sidecar)`; then `aiMade(sidecar)`;
   6. the groups of the queue; a picture in a group without a decision gets no record and one line in `ingest/reports/commons-queue.jsonl`, and its set one held row;
   7. `picture.ts` for the size, `commonsMediaRecord` for the record, the reason word for word in the fact `licence`, `x.original`, `x.depicts`, `prov`, `gate.add` with `lines: [[picture path, sidecar path]]`.

   Then `otherMediaRecord` for the other five sources. Right result: `npm run typecheck` is clean.
7. **Write `tools/ingest/pictures.ts`** by section 6 of the contract: read the media records and the targets, take `commonscat` out of every target, add the rule `depicts`, call `linkPictures` without plates, write `derived/pictures/<class>.jsonl` with `linkLine`, in the order of the ids, and print the counts. A picture found only through a category goes into `ingest/reports/commons-category.jsonl`. A flag `--plan` prints and writes nothing.
   Right result, by tests: a file name equal to `x.p18` links, also when one has `_` and the other a space; `x.depicts` with the item number of the record links; a category links nothing, for a place as for a person, and gives one line of the list; a file name that only looks like the subject links nothing; a `hand` row links; a flagged picture is not linked. (The records of the tests carry `x.p18` and `x.commonscat`. In a real museum the importer `wikidata` writes them.)
8. **Write `tools/media/look.ts`**: for each line of the queue make the derived files with **the same function, widths and format** as `derive.ts`, into `$MUSEUM_WORK/look/`, and add the SHA-256 of the widest one to the line as `saw`. Nothing goes into the repository or to a server.
   Right result, by a test: for one made-up picture the hash of the looking copy equals the hash of the file that `derive.ts` makes. If it does not, stop and ask.
9. **Test the whole step** on a scratch copy of `fixture/`. The made-up harvest has: one CC BY-SA picture in two sets; one "Public domain" with only `PD Old` in its sidecar; one "Public domain" with `PD-old-100-expired` in its sidecar; one "No restrictions" of an institution of the group `public`, dated 1890, one dated 2014, and one of the group `private`, dated 1903; one "Licence Ouverte"; one made by artificial intelligence; one `svg`; one for each group of the queue; one of ESA with its record file.
   Right result: records only for the first, the third, the "No restrictions" of 1890 and the ESA picture; the fact `licence` of the third holds its reason word for word; the second stands in `commons-licence.jsonl`; each one of the queue has one line in `commons-queue.jsonl` and no record; every other one is refused with its reason; a second run writes nothing.
   Then take the line of one sidecar out: the run stops, the message names the request, and nothing is written.
10. **Prove the whole way in the test museum:** in that scratch copy run a real import (`--on 2026-12-27`) and then `derive.ts`. Right result: the small files of the CC BY-SA picture are there, and the tool names no failure.
11. **Try it on Turkey, outside every museum repository.** Copy `fixture/` to `/Volumes/country-build/work/e-14/trial-turkey`, put in the settings of section 11 and the step `commons`, add the sources to `schema/sources.json`, and take the step `first-objects` out. Then:
    ```sh
    MUSEUM_ROOT=/Volumes/country-build/work/e-14/trial-turkey MUSEUM_WORK=/Volumes/country-build/work/e-14/work node bin/museum.ts ingest --plan --quick --raw /Volumes/LaCie/turkey-museum-raw base commons > /Volumes/country-build/work/e-14/plan-turkey.txt
    ```
    Right result **while a sidecar has no manifest line** (1,758 pictures on 26 December 2026): the run stops with the message of section 4 of the contract, and the number is in it. That is correct. Write it so. Then take `wikimedia-commons` out of `sources` and run again: the plan ends in the usual way.
    When all the lines are there: `media/commons-77538353` equals section 10.1 of the contract, `media/commons-166204942` equals 10.2, and `94494585` is in `commons-licence.jsonl` (10.3). The counts are near those of sections 4 and 8: 8,472 files pass rules 1 and 2, with 1,598 of them in the queue; 101 more files pass rule 4, and some of these are in the queue too.
12. **Try it on Iraq** in the same way (`trial-iraq`), for `esa`, `nasa` and `gertrude-bell`. Right result: ESA has four pictures, each a record or a row of the queue; the web page of the War Memorial gives nothing.
13. **Commit, push, open the pull request** in `amado2k5/museum-engine`. Do not merge it.

## Rules of this order

- The importer never writes `x.alt`: a text of a person for a picture stands in `ingest/alt.json`, and the gate puts it on the record (`docs/engineering/03-data-and-ingest.md`, section 7a). The row holds the label that this importer gives, so a label does not change without need: a changed one stops the run until a person has looked at the row.
- **No tool decides a doubt about a licence.** Not "No restrictions" outside the two conditions of rule 4 (the founder, 26 December 2026), not "more than 70 years ago" alone, not "PD-Art" alone, not the law of one country. The lists of reasons and of institutions are closed: add no word to them.
- The "Public domain" files without an accepted reason stay held (the founder, 26 December 2026). Their templates come from `ground-work`, never from a fetch of the importer.
- Never change a statement, a class or a line, and never give the gate other words than those of the manifest and of the sidecar.
- The credit line stands word for word.
- A picture is given to a record only by P18, by "depicts" or by a person's hand. Never by a category, and never because its file name looks like the subject.
- The queue is looked at under each museum's own picture review order, not under this one.
- **The rule of the pictures decides what is shown** (`tools/safety/pictures/rule.ts`; section 8 of the contract, "What the rule of the pictures asks after an import"). The importer writes the kind, the fact `date`, the flags, `x.depicts` and `prov`, and decides nothing. What the museum's picture review order then owes:
  - **A look for every photograph of 1900 or later, or without a year**, whatever the queue caught or missed (every Commons record is of the kind `image`, and it counts as a photograph unless its only years are before 1900): a line in `content/reviews/media.json` with `no-people`, `people-alive-and-free` or `refuse`, by one reader who is not the importer (`prov.by`, here `ingest/commons-<source>`). No Commons picture is exempt: the exemption of a holder's picture of its own object is for the objects importer alone, and a Commons photograph of an object in a hall can show visitors.
  - **Two readers** (two only when neither name with its role holds the other; a person is one reader under every role), with a reason: for what the narrow net, the word list of the modern dead or a record that is never shown holds back, and for human remains that no object and no person dates (`remains-before-1900`, with the source of the date). Human remains are judged by the date of the remains, not of the photograph.
  - **`museum flags:lock` after each import**, and `schema/flags.lock.json` in the same commit.
- Pictures of modern dead, wounded or detained people are never imported. Do not open such pictures to test: the words are enough.
- No picture from the harvest goes into the repository, into the pull request or to a server.
- If the lines for the sidecars are missing: they have been asked for already. Do not write them yourself.
- Never write the name of an entry of the hard-block list: say "an entry of the list".

## Done when

- `npm run ci` ends without an error.
- `MUSEUM_ROOT=fixture node --test tests/commons.test.ts tests/pd-reason.test.ts` shows at least 60 tests and no failure.
- `grep -n "readFileSync" tools/ingest/commons.ts` shows no line that reads a file of the harvest.
- The plans of steps 11 (the second run) and 12 end with `This was a plan: nothing was written but ingest/reports/manifest.md.`
- `git status --short` shows only the files of this order.

## Hand back

The pull request holds: what was built; for Turkey and Iraq the counts of section 12 of the contract; the size of each group of the queue; the number of files in each group of `commons-licence.jsonl`; the number of sidecars without a line; every question.
The counts go into `docs/engineering/notes/port.md`, in one paragraph with the date. The state line goes into `docs/work-orders/STATE.md`. The second reader writes their name and what they read into the pull request.

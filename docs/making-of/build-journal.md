# Build journal of the four museums of religions

One dated entry for each set of work. Newest last.

## 26 December 2026: set 0, the ground

- Read the founder's brief, `PLAN.md`, `HARVEST-STATUS.md`, `shared-subjects.md`, the four scopes, the mailbox rules,
  Egypt's handover, the eight designs and their comparison, the pitfalls, the editorial method and islam.museum's rules.
- Made the build image and cloned the five repositories.
- Four messages were in the inbox, all older than this session; none asked for anything.
- Added `guard.yml` and `validate.yml` to `religions-engine`, and a thin `validate.yml` to each museum.
- Nothing of step 2 was begun.

## 26 December 2026: set 1, the four concepts

- `docs/engineering/00-four-concepts.md`: the four ideas side by side (Side by Side, Judaism in Time, Crossings, Handed
  On), why they do not lean on each other, the likenesses I looked for, and three open points for the founder.
- The guard pull requests were merged in all five repositories after their checks passed.
- Hello sent to `religions-ground-work` with seven needs (sample texts, a base map, looked-at pictures, sound, calendars).
- Three helpers started on mechanical work: a typeface lab and two scouts of the material on the drive.

## 26 December 2026: sets 2 to 6, the four prototypes

- Typefaces were measured for every letter that the harvested names and texts use. Colours were computed against the ten designs that exist.
- 114 pages in four prototypes, plain HTML, readable without scripts, no request to another host. Helpers built the record pages from a written brief; the first
  screens, looks, readers and the hard frames were made by the session itself.
- A helper opened the sources behind the concepts. Eight claims were wrong and were corrected (`00-four-concepts.md`, section 6). The gravest: the first screen of the
  Buddhism museum drew one line from Pali to Chinese. The Chinese was made from another original, so the thread now forks.
- Two translations under a licence that forbids commercial use stood on the page about the divine name. They were removed, and the build now stops if that happens again.

## 26 December 2026: sets 7 and 8, shared parts and tests

- `ui/`: ten modules, 26,179 bytes. New on this day: when a search finds nothing, it offers names that are close.
- `prototype-kit/try.mjs` opens every page at eight sizes, in both themes, by keyboard, without scripts and with wider text; `weigh.mjs` weighs them and tries a slow line.
- The outside drive stalled for minutes at a time. Work, tests and commits moved to copies on the Mac. A test run of a museum went from minutes to about ten seconds.

## 26 December 2026: set 9, three fresh readings and a second look for all four

- Three helpers that had no part in the designs read everything: one compared the looks, one read as a member of smaller branches, one read for names and care.
- The first said what the session had not seen: the first screens were four, but the inner pages were one template in four tints. So each museum got its own skeleton.
  Buddhism: leaves tied by cords in place of a line with circles. Hinduism: a band as a threshold, heavy titles, a map of dots; the drawn kolam is gone. Judaism: the
  name on the axis, the week only where time is the subject. Christianity: search and all six parts open on a phone, English as the second column.
- Three judgments had been built into layouts, not into words. A trunk made Pali look like the source. "One view" stood over people who had been harmed. Record text was larger than a
  community's own place. All three are gone; "Witness" is a kind of its own.
- 611 gaps now say only what is missing. The reasons stand once at the end of a page, and in `docs/engineering/07-placeholders.md` of each museum.
- Colours have one home, the stylesheet; `colours.py` carries them into `design.json` and measures.
- 33 points on facts, names and care were looked up one by one, each in an opened source, or became a marked gap.

## After STOP 1: the questions go to Gemini (26 December 2026)

- The founder decided that the four names stay, and that no human reads the museums before launch. Questions go to Gemini: `questions-to-gemini.md`.
- The first question about a recording was asked with a wrong fact. Asked again with the true one, Gemini gave the opposite advice. **A model's advice is only as good as the facts in the question.**
- Myanmar was an empty page because two sites refuse our programs. A search found that the court had given its judgment on 19 November 2026, and that a news site publishes the document openly.
- A second agent then compared the new Myanmar page with the judgment. It found two wrong sentences and nine that were too weak, too strong or incomplete, although the writer had read the paragraphs. This is the third check of S24, and it earned its place on the first day.

## 27 December 2026: the green light, and a first deploy made ready

- The founder gave the green light for step 2, and then asked for the designs online first. So the common Worker came before the copy of the engine.
- `museum-engine` v0.1.3 was tried first: 1,851 tests, 1,844 pass, 7 skipped, 0 fail; all checks pass.
- The Worker was run in Cloudflare's own runtime on this Mac for both stages: 980 answers each, no fault, nothing of one museum under another's address. 110 pages were
  opened in Chromium under the live security rules: no fault.

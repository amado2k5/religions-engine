# R-01 · Settings

**Goal.** The checks that pass today because their lists are empty begin to test something. Do this before any import.

**Read.** `docs/upstream/engineering/03-data-and-ingest.md`; the museum's `docs/engineering/05-editorial-frames.md` and `06-names-and-care.md`; `/Volumes/LaCie/<museum>-museum-raw/docs/kickoff/{scope.md,must-not-miss.json}`.

**Output, in `schema/` of each museum** (the test museum's files in `fixture/schema/` show the shape):

| File | What goes in | Rule |
|---|---|---|
| `names-guard.json` | hashes of insults for the communities of this museum, and of names that opponents gave | insults in `insults`, names that opponents gave in `hostile`. The words never stand in clear in git: `tools/ingest/names-guard.ts` writes the hashes. A former or hostile name that a page must explain goes into `reviewed` with the page |
| `caution.json` | words in a description or occupation that send a record to a second look: founder of a movement, convicted, victim, armed, abuse | a caught record waits; it is not deleted |
| `living.json` | who may be living: born 1916 or later without a date of death | of them the museum shows public work only: no home, family, health, or belief that they did not state themselves in public |
| `gaps.json` | each item of `must-not-miss.json`, every family and every axis, as one row of `wanted`; later orders put their records into `has` | `left` takes an item only with its reason. The file says "subjects to look for, not facts": copy no claim out of it |
| `search.json` | folds for the scripts of the museum | Christianity: Greek accents, Syriac points, Ge'ez, Armenian, Georgian, Coptic. Judaism: points and accents of Hebrew, final letters. Hinduism: IAST without its signs; Devanagari and Tamil as they are. Buddhism: Pali and Sanskrit without signs, Wylie, pinyin without tones |

**Checks.** `names-guard`, `gaps`, `lives`, `search`. One made-up record for each list, in a test or a dry run, shows that the list catches something. Remove it afterwards.

**Stop and ask.** Never: a doubtful word goes in. A word too many costs a look, a word too few costs a harm.

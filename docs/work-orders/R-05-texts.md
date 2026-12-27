# R-05 · Sacred texts

**Input, exact.**

| Museum | Ready | Next |
|---|---|---|
| Christianity | `datasets/git/Faithlife__SBLGNT`, `srophe__syriac-corpus`, `datasets/ebible/usfm/` (each translation has its own licence) | `slavonic__cu-md-sandbox`: only editions before 1931. `armantark__arm-bible-translations`: only the new translation. `brianglass__orthocal-python`: its Bible text is not to be used |
| Judaism | `texts/samples/haazinu-deuteronomy-32.json`; `texts/hebrew-bible/Tanach.{xml,txt}.zip`; `texts/opensiddur/` (licence in each file) | the verses for the festivals of R-06 |
| Hinduism | `texts/samples/tevaram-1-1.json`; Rigveda 10.129 stands | Bengali, Kannada and Marathi poems named in the harvest status |
| Buddhism | SN 56.11 stands; SA 379 in English (J. Pierquet, CC0) is confirmed, not fetched | verses of the nuns. The machine-made English of Toh 31 is never used |

**Output.** One harvest file for a passage in the form of `texts/samples/*.json` (`title, reference_system, versions[]: lang, dir, edition, translator, licence, source_url, lines[[ref, words]]`), made by a script that is committed in the museum's `tools/ingest/`; then `ingest/texts.json`, `texts/<slug>/`, a `passage` and a `work` record.

**Rules.**
- No letter is typed, normalised or mended by hand. `texts:compare` must say that every line agrees.
- `aligned` only for versions whose references are the same by their own editions. A parallel from another canon is a parallel, never aligned.
- `lang` names the letters where they are unusual ("sa-Latn"). A script new to the engine: add it to `site/lib/scripts.ts` with a test, and a typeface with an open licence to `site/fonts/src/`.
- Old scripts read by a machine are never quoted.
- The divine name is shown as the edition writes it. The rule for sound and print is in Judaism's `docs/engineering/06-names-and-care.md`.
- A long text goes in parts of about one screen, so that no page passes 100 KB.

**Size.** Ten passages for each museum, from at least four communities, chosen from the axis "Texts" of `must-not-miss.json`.

**Checks.** `texts`, `fonts`, `check:browser`; look at one passage in each script on a phone.

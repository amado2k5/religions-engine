# R-04 · Traditions and communities

**Goal.** Each family of `must-not-miss.json` has its communities, and each page opens with the community's own words.

**Input.** `docs/leads-2026-12-27/`, `docs/church-statements/` (Christianity), `articles/`, `texts/` of the raw folder; the verdicts in `/Volumes/LaCie/religion-museums/sources/{ai-leads-2026-12-27-round2,chrome-visits}.jsonl`; the communities' own public pages. `texts/samples/prototype-records.json` holds leads only.

**Output.** `ingest/selected/communities.json`. Example: `tradition/ethiopian-orthodox-tewahedo-church`. Each record: `kind`, `label`, own `names[]` with `lang`, `src[]`, and `said[]`: the words, who says them, the source and its place.

**Rules.**
1. **Inside first.** The source of the self-description has `inside: ["tradition/…"]` in `schema/sources.json`. Without one, the page says that it has no source from inside. That is right: do not work around it.
2. A source without an open licence may be quoted in one short sentence with its address, and never copied.
3. **No trunk and no rank.** Lists are alphabetical. Belonging that is disputed is said on both pages, in the words of both sides. No community is called a sect, a heresy or a cult in the museum's voice.
4. `received_from` needs a `basis`: `told` (by whom) or `evidence` (which). A told line is never drawn like a proved one.
5. Numbers of members: only with year, place and who counted. ARDA's are estimates: say so and give its credit line.
6. No private telephone number, address or email, even where a source prints them.

**Size.** Every family of the list with at least one page, or its reason in `gaps.json`. Small communities before second pages of large ones.

**Checks.** `said`, `inside`, `own-voice`, `gaps`. A second model reads each page against its sources and lists every sentence that they do not carry; mend, then write its name and date into the record's `prov`.

**Stop and ask.** A community that asks in public not to be shown, or not to be shown in some way: do what it asks and write it into `QUESTIONS.md`.

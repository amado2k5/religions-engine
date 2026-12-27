# R-02 · Records name the harvest file they came from

**Why.** The first pieces name a source and a place in it (`src[].loc`), but not the line of the manifest. So a file that is withdrawn later does not take its records back.

**Input.** `/Volumes/LaCie/<museum>-museum-raw/manifests/harvest_manifest-*.jsonl`. One line: `local_path, source, source_id, source_url, license, license_class, sha256, kind, license_note, care_flags`. The last line for a `local_path` wins. Shared files: the manifests in `/Volumes/LaCie/religion-museums/manifests/` and `datasets/texts/harvest_manifest-*.jsonl`.

**Steps.**
1. In the engine: `tools/ingest/lib/` already reads manifests and keeps a ledger; the test museum's step `first-objects` uses it. Let the step `selected` accept `file` on a record (a `local_path`), and hand it to `gate.add` as the line of that record. `texts:import` does the same for the file of a passage.
2. A `file` without a finished line stops the step and names the file. A withdrawn line takes its records back. A class `mixed` stops until the record states its own `lic` and the words of the note.
3. Tests in `tests/religions/`: found, missing, withdrawn, mixed, changed checksum.
4. In each museum: add `raw` to `museum.json` and `file` to every record of `ingest/selected/first.json` that came from the harvest.

**Checks.** `ingest --plan` in each museum says 0 records without a file, except the museum's own choices.

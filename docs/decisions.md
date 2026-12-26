# Decisions of `religions-build` that concern all four museums

One line for each decision, with its reason. The decisions of one museum are in that museum's `decisions.md`.

| # | Date | Decision | Reason |
|---:|---|---|---|
| S1 | 2026-12-26 | My work runs in an APFS image of its own, `/Volumes/LaCie/religions-build.sparsebundle` | The LaCie is exFAT; the other images belong to other sessions (brief, section 5) |
| S2 | 2026-12-26 | The guard against books, scans, pictures, OCR text, leftovers and large files is one reusable workflow, `guard.yml`, here; each museum's `validate.yml` calls it at `@main` | Written once, as the two checks of the secrets are; it needs no secret |
| S3 | 2026-12-26 | The guard refuses every raster picture and allows SVG | Pictures stay on the drive with a list in the repository (brief, 7.4); a drawing of our own is text |
| S4 | 2026-12-26 | The hard block is not checked on GitHub | Its lists are private and stay on the build machine; the scan runs before every commit |

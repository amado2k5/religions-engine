# E-09 · Maps: the land under the atlas, the locator, the shapes

| | |
|---|---|
| Museum | engine |
| Needs | **E-11, step 1** (the rule for CC BY-SA) for step 7: it is built (E29). Nothing else: the extract of Syria is there, with its manifest line |
| May run beside | any order that does not touch `tools/maps/` or `tools/ingest/lib/licence-class.ts`. So not beside E-10, step 3; and `tools/maps/route-lines.ts` belongs to E-12. **E-15 may run beside it**: that order makes archives of its own for its tests, and writes no file of `tools/maps/` but `release-tiles.mjs` |
| Model | Opus |
| Size | 3 tools and 1 shared library, ported from 2,314 lines of Egypt's Python (`build_basemap.py` 1,195, `build_geo.py` 809, `geodata.py` 160, `build_placemap.py` 150); 2 rules in the licence reader and 1 check; about 48 tests. Trial: Syria, 79 squares of heights and 8 of land cover, 1,352 tiles of zooms 4 to 10 |
| Second reader | yes: the two rules in the licence reader, before they are merged; every credit against section 3 of the contract, every overlay against the editorial frames of its museum, and the still maps of Syria |

## Goal

Every museum can draw its own land from open data, in its own two themes, with the exact credits and no political line. The colours are decided (E30). A visitor sees relief, rivers and coast
under the atlas, and a small map on every page of a place, with scripts and without.

## Read

- `contracts/maps.md`: **the whole file. It decides everything.** This order only says in which sequence to build it.
- `docs/engineering/02-architecture.md`, section 10 (maps); `docs/engineering/04-hosting-and-deploy.md`, section 6b (tiles are never deleted; a name never means other bytes); `docs/runbook.md`, "R2 writes are shared".
- `/Volumes/country-build/reference/egypt-museum/tools/maps/` and `docs/engineering/07-maps.md` there: the pattern. Read-only.
- `docs/engineering/05-editorial-frames.md` of Syria's museum repository: what a map may show.
- `tools/ingest/lib/licence-class.ts` (`classOfLine`), `tools/maps/tile-list.mjs`, `tools/deploy/publish-tiles.mjs`.

## Inputs

- `/Volumes/LaCie/syria-museum-raw/land/`, `places/natural-earth/`, `places/admin-divisions/`, read-only; `/Volumes/LaCie/country-museums/osm/extracts/syria.osm.pbf` (233,893,940 bytes) with `SHA256SUMS` beside it.
- `/Volumes/country-build/work/design/map-styles/syria.json`: the colours of the trial, and the seven other files for the test of the check. Read-only.
- Work folder: `/Volumes/country-build/work/e-09/`. The archives and the rasters go there, never into git.
- Must not be touched: every museum repository; `/Volumes/LaCie`, above all the running jobs in `country-museums/osm/`; the Egypt museum; the licence reader but for the rules of steps 2 and 12.

## Steps

1. Branch `wo/E-09-maps` from `main`.
2. **The Copernicus notice**, section 3.0 of the contract: `schema/copernicus-notice.json` and the rule in `classOfLine`, as a commit of its own. Copy the notice from the contract, and compare it with article 6(a) of the licence (`/Volumes/LaCie/morocco-museum-raw/datasets/elevation/licence/`, read-only). Right result: the four tests of section 3.0 pass, every older test passes unchanged, and a line of Iraq passes as data and never as a picture.
3. Write `tools/maps/inputs.ts`: it reads the settings and the manifests, asks `classOfLine` for each file, checks the hash of each file that it will use, and writes `<work>/inputs.json` with the usable paths and the credits. It stops when something is held or missing, or when `mapStyleFaults` finds something, names each group with its count and one example, and writes nothing else. The key `osm` names the copy of the extract on the Mac's own disk; its hash is compared with the manifest line (section 2.5). It tells 30 m and 90 m squares apart by the name. Right result: on Syria it prints the plan of section 8 of the contract, and nothing is held, because step 2 opened the heights. For Sudan and Algeria it stops, and names the manifest line of the extract that is not there yet.
4. Write the credit as one function: layers in, line out (section 3.2). Right result: a test compares it with the sentences of the contract, letter by letter; a map without heights has no Copernicus line; one with heights has both sentences; one with a 90 m square has the two sentences of that set too. No short form exists.
5. Port `geodata.py` and `build_basemap.py` as `tools/maps/geodata.py` and `tools/maps/build-basemap.py`. Take out: the Nile, the canals by name, the 27 governorates, the border. Put into settings: frame, zooms, `detail_tiles`. The colours come from `site/map-styles.json` and from nowhere else: the tool has no default colour. Keep: the seven stages, `--stages`, `--zooms`, `--bbox`, at most four processes, versions of the packages at the top of the file. It reads only `<work>/inputs.json`. New against Egypt: the 90 m squares, by the six rules of section 2.1.
   **The check `map-styles`** goes with it, as a commit of its own: `tools/check/map-styles.ts` exports `mapStyleFaults(styles, design)` and `mapStylesCheck`, and `tools/check/run.ts` has it in `sources`, after `contrastCheck`. Section 4.1 of the contract gives the keys, the six rules and the numbers. Write `fixture/site/map-styles.json` from that section, if E-15 has not. Right result: the test museum passes; the eight files pass with their museums' designs (`registry/designs/<country>.json`); each fault of rules 1 to 6 on made-up colours fails with a message that names the theme, the key, the values and the number.
6. The rule for zooms 11 and 12 is that of section 4.2 (crops and built land; the most built first). Names of files with S and W work, and a frame over the equator.
7. Write `tools/maps/build-geo.py`: shapes as one coverage, `schema/geo/units-<level>.json`, `water.json`, overlays. An overlay without `date`, `frame`, `asked_in` or `source` stops it, and so does one whose shapes come from OpenStreetMap (section 5 of the contract). The lines of an overlay stand under `lines`, in the form of section 6. A file made from OpenStreetMap carries `"licence": "ODbL 1.0"`, one from a CC BY-SA source that licence; neither is mixed with another. The atlas prints the year of the shapes beside the name of the overlay.
8. Write `tools/maps/build-locator.py`: the small drawing, at most 40,000 bytes, with no border and no shape of the country.
9. The archives are named `light-<yyyymmdd>.pmtiles` and `dark-<yyyymmdd>.pmtiles`. The metadata of each holds the whole credit under `attribution`. `tools/maps/tile-list.mjs` writes the list to `derived/tiles/tiles.json`: that path and no other. Add `credit` to it, by section 6 of the contract: it reads the header and the metadata of each archive with `node:zlib`, and stops when an archive has no credit, when two have two, and when there is not one `light-` and one `dark-`. `tests/tile-list.test.js` gets the new cases. A new line in the output of the build gives the Class A operations of an upload, by the formula of the contract.
10. Tests: `tests/maps.test.ts` for the parts in TypeScript, `tests/maps/test_maps.py` for Python, on made-up squares of 50 × 50 pixels under `tests/fixtures/maps/`. Testland only. Cover at least: the wrong hash; a held licence; a square that is missing over the sea and one over land; a 90 m square beside 30 m squares, without a seam in the shading; a 90 m and a 30 m square of the same corner; a name that does not fit its raster; a frame over the equator; a tile without crops; more tiles than `detail_tiles`; an overlay without a date; an overlay from OpenStreetMap; two licences in one file; an archive without a credit; a border key in the colours; each other rule of the check `map-styles`; a point with a flag of `no_points`; an unknown key; two builds with the same bytes. Files that E-15 makes (`tests/fixtures/atlas/`, `fixture/derived/tiles/tiles.json`) stay as they are.
11. **The trial on Syria.** First copy the extract to the Mac's own disk and check its hash, with the three commands of section 2.5 of the contract. Right result: `syria.osm.pbf: OK`.
    Then make the folder `/Volumes/country-build/work/e-09/syria/` with `museum.json` (Syria, Q858, `map.frame` `[35.5, 32.2, 42.5, 37.4]`), `ingest/maps.json` (`osm` with the path of the copy; `notes` with the sentence on the Golan), `schema/sources.json`, `site/map-styles.json` (the file of Syria under Inputs, letter by letter) and `site/design.json` (`registry/designs/syria.json`). This is **not** a museum repository. Then, from the clone of the engine:

    ```sh
    export MUSEUM_ROOT=/Volumes/country-build/work/e-09/syria MUSEUM_RAW=/Volumes/LaCie/syria-museum-raw
    node bin/museum.ts check map-styles
    node tools/maps/inputs.ts --work /Volumes/country-build/work/e-09/maps
    uv run tools/maps/build-basemap.py --work /Volumes/country-build/work/e-09/maps --out /Volumes/country-build/work/e-09/tiles
    uv run tools/maps/build-geo.py --work /Volumes/country-build/work/e-09/maps
    uv run tools/maps/build-locator.py --work /Volumes/country-build/work/e-09/maps
    node tools/maps/tile-list.mjs --from /Volumes/country-build/work/e-09/tiles --out /Volumes/country-build/work/e-09/syria/derived/tiles/tiles.json
    ```
    Look at the tiles over Palmyra, the Euphrates, the coast and the Golan at zooms 6, 9 and 12, in both themes. Right result: no line of a border, no name, no edge of a square to be seen. Then try the 90 m squares on Turkey, N39 to N41 and E042 to E045, relief alone.
    The archives of the trial are uploaded nowhere. Syria's own come from the museum's map order.
12. **The printed maps of the University of Texas** (section 7a), from the manifest lines alone. No scan is opened. The founder decided this on 26 December 2026.
    a. Write the ten agencies and the three closed folders into `schema/pcl-maps.json`, and the guard of section 7a into `tools/ingest/lib/licence-class.ts`, as a commit of its own. It applies to the source `pcl-maps` alone. A line that passes all five tests gives `us-gov`, copied `yes`; a line of the class `us-gov` or `pd` that fails one is held, with that test as the reason; the class `read-only` stays as it is. `classOfLine` then needs `source` and `local_path` of the line, so the store of verdicts in `manifest-report.ts` must have both in its key: today the key is the class and the statement.
    b. Tests with made-up lines: an agency as the maker passes; the same line in `historical`, in each of the three closed folders, without "Producer:", with "reproduced by", and with an agency that is not in the list is held; the same statement under another `source` is held as today.
    c. Right result, over the lines of the four museums: accepted 62, 145, 75 and 763; held 120, 23, 26 and 13; `read-only` 0, 6, 0 and 0. Another count means that lines are new: explain it.
    d. Write `docs/work-orders/notes/pcl-maps-by-series.md` for the **held** scans only. A person looks at each sheet.
13. Give the result to the second reader. Repair what they find.
14. Write `docs/engineering/10-maps.md` of the engine: how a museum builds its map, the measured sizes and times, the credits. Write what the build taught into `contracts/maps.md`. Update the table in `contracts/README.md`.

## Rules of this order

- No upload. The archives reach the visitor by the six steps of section 6b of the contract: the founder attaches them to the release `media-packs`, publishes it and starts Media. A builder hands over a folder. No download either: a missing square is asked for from `ground-work`.
- No tile, picture or line comes from a map service or a printed map.
- No colour is chosen or changed here. No border in the land. No name of a disputed place is written by you: the sentences are those of the museum's frames.
- Two rules of the licence reader change, those of steps 2 and 12, and no other. Every other held file stays held.
- No overlay is built because it would be nice: the museum's document must ask for it.
- One build at a time, with at most four processes. Look first whether another heavy job runs on the machine.
- Never stop, start or edit a job in `/Volumes/LaCie/country-museums/`.
- No name of the hard-block list in code, test, log, commit or pull request. Say "an entry of the list".
- Never print, log, commit or ask for a secret, and never open the founder's key folder.

## Done when

| Command | Result |
|---|---|
| `npm run ci` | passes; no test is skipped that was not skipped before |
| `MUSEUM_ROOT=fixture node --test tests/maps.test.ts` and `uv run tests/maps/test_maps.py` | at least 48 tests together, all pass |
| `MUSEUM_ROOT=fixture node --test tests/licence-class.test.ts` | the four tests of the notice and those of step 12 pass, and all the older ones |
| `node bin/museum.ts check map-styles`, with `MUSEUM_ROOT=fixture` and on the trial folder | passes both times |
| `node tools/maps/inputs.ts` on the trial folder | the plan of section 8 of the contract, nothing held, nothing missing |
| the same with the path of another file under `osm` | stops, names the hash, writes no tile |
| the trial of step 11 | two archives, each below 64 MiB; "2 Class A operations"; the metadata of each holds the full credit, and `credit` of `tiles.json` is the same line |
| the same build again | the same tiles; `tiles.json` with the same hashes |
| `grep -ri "egypt\|nile" tools/maps` | nothing but the comment that names the pattern |
| `git -C <each museum repository> status --short` | empty |

## Hand back

The pull request in `amado2k5/museum-engine` holds: tiles and bytes by zoom; seconds of each stage; the credit line; the Class A operations; pictures of the test museum's land in both themes, and of Syria's at the four places of step 11; the counts of step 12 by museum, and the list of the held maps by series.
The report says whether Sudan and Algeria have the manifest line of their extract by now (section 12 of the contract): without it these two cannot build. Write the numbers into `docs/work-orders/STATE.md`.

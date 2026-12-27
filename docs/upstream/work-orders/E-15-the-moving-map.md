# E-15 · The moving map in the browser

| | |
|---|---|
| Museum | engine |
| Needs | nothing that is not merged. The shape of `derived/tiles/tiles.json` is fixed in `contracts/maps.md`, section 6; E-09 writes it, and this order uses a small list of its own |
| May run beside | E-09 (the only file of both is `fixture/site/map-styles.json`: its text stands in the contract, and the first one to come writes it). Not beside an order that changes `tools/check/browser.ts`, `tools/check/built.ts` or `tools/deploy/publish-tiles.mjs` |
| Model | Opus |
| Size | 2 modules for the build, 2 scripts and 1 style sheet for the browser, 1 check, 2 small tools, 4 changed tools; about 45 tests. Pattern: 421 lines of Egypt. Script on the page: about 57,000 bytes compressed, of 75,000 |
| Second reader | yes: the page of the test museum by keyboard alone, with a screen reader, with two fingers on a phone or its simulator, without scripts and without the archives; the words of the three states; the licence texts against the packages |

## Goal

Every museum can show its land as a map that moves, with its places on it, in its own colours and words. A visitor finds a place, sees what lies beside it, and walks into
its page. Whoever has no script, no mouse, no sight of the screen or a bad line has the same places in a list and the still map.

## Read

- `docs/decisions.md`, E30: what is decided, and why.
- `contracts/maps.md`, sections 3.2, 4.1, 5, 6, **6a** and **6b**: the shapes of all files, the function of the kit, the address, the words, the way of the archives. This order does not repeat them.
- `docs/engineering/02-architecture.md`: the kit, the budgets, section 10. `docs/engineering/04-hosting-and-deploy.md`, sections 6b and 6c.
- `docs/engineering/01-pitfalls.md`, B1, B2 and C4.
- The pattern, read-only: `/Volumes/country-build/reference/egypt-museum/`, the files `site/scripts/atlas.js`, `tools/maps/basemap-layer.js`, `site/lib/atlas.ts`, and `docs/engineering/07-maps.md`, section 8.
- `site/kit/museum.ts`, `site/lib/assets.ts` (`buildAssets`), `site/kit/head.ts` (`styles`), `tools/check/check-pages.ts`, `tools/check/browser.ts` (`serveSite`, `lookAtStates`), `tools/check/built.ts` (`scriptsOf`, `weight`), `tools/deploy/smoke-parts.mjs`, `tools/deploy/publish-tiles.mjs`.

## Inputs

**The two packages** are in the engine's `package.json` and lock already, as exact versions. Install nothing else. Looked up in the registry on 26 December 2026; both are the latest:

| Package | Version | Licence | Copyright line | Served file (below `node_modules/`) | Compressed (gzip, level 9) |
|---|---|---|---|---|---|
| `leaflet` | 1.9.4 | BSD-2-Clause | of `leaflet/LICENSE` | `leaflet/dist/leaflet.js`, `leaflet/dist/leaflet.css` | 42,445 and 3,534 |
| `pmtiles` | 4.5.0 | BSD-3-Clause | "Copyright 2021 Protomaps LLC" | `pmtiles/dist/pmtiles.js` | 7,956 |
| `fflate`, inside `pmtiles.js` | 0.8.4 | MIT | of `fflate/LICENSE` | in the file above | in the line above |

**New files**

| File | What it is |
|---|---|
| `site/kit/atlas.ts` | `mapPart(ctx, o)` and its types, as in the contract, section 6a |
| `site/lib/map-points.ts` | the pure part: `pointOf`, `cutPoints`, `mapIndex` |
| `site/scripts/atlas.js`, `site/scripts/basemap.js` | the scripts of the page |
| `site/kit/atlas.css` | the structure of the part, without a colour |
| `site/kit/map-licences.txt` | the three licence texts, whole |
| `tools/check/map.ts` | the check `map` of the built site |
| `tools/maps/release-tiles.mjs` | the hand-over of the archives (contract, section 6b) |
| `tests/fixtures/atlas/make-archives.mjs`, `tests/fixtures/atlas/tiles/light-20261227.pmtiles`, `…/dark-20261227.pmtiles` | a made-up land, each file below 100,000 bytes |
| `fixture/derived/tiles/tiles.json`, `fixture/ingest/maps.json`, `fixture/derived/geo/overlays/test-shires.json`, `fixture/site/map-styles.json` | what a museum has |
| `site/reference/scripts/map-address.js` | the example of a museum's own form of an address |
| `tests/map-points.test.ts`, `tests/map-page.test.ts`, `tests/map-scripts.test.js`, `tests/check-map.test.ts`, `tests/release-tiles.test.js` | the tests |

**Changed files:** `site/lib/assets.ts` (one exported function), `site/strings/en.json`, `site/reference/pages.ts` and its style sheet, `fixture/site/promises.json`, `fixture/site/check-pages.json`, `fixture/data/` (three records), `tools/check/check-pages.ts`, `tools/check/browser.ts`, `tools/check/built.ts`, `tools/deploy/smoke-parts.mjs`, `tools/deploy/publish-tiles.mjs`, the tests of these, and the documents of step 14.

**Must not be touched:** every museum repository; the Egypt museum; `/Volumes/LaCie`; the three older tools and all Python of `tools/maps/`; the page policy (`PAGE_CSP`); the workflows.

## Steps

1. Branch `wo/E-15-moving-map` from `main`. `npm ci`, then `npm run ci`. Right result: no failure. A failure now was there before you: stop, and write it into `docs/work-orders/QUESTIONS.md`.
2. **A museum without a land can upload its pictures and deploy.** Built with the second pull request on the slices; only look that the four tests are there, at the end of `tests/deploy/publish-tiles.test.js`
   (`node --test tests/deploy/publish-tiles.test.js`). Without the list, a museum that says `"atlas": false` in `site/promises.json` passes with one line; every other one stops, with the reason. With the list, all goes on as before, and the check of step 11
   finds a promise that is still `false`.
3. **The made-up land.** `make-archives.mjs` writes both archives of PMTiles version 3 with `sharp` and `node:zlib`: the header of 127 bytes, one root directory, the metadata `{ "attribution": "<the credit of fixture/derived/tiles/tiles.json>" }`, WebP tiles of 512 px. Zooms 4 to 7 for the frame 0, 0, 10, 10, without one tile of zoom 7 that you choose, and `max_zoom` 7. One colour for the land and one for the water, from `fixture/site/map-styles.json`, no name. Tiles with the same bytes are stored once. Right result: `new PMTiles(…)` of the package reads the header and a tile of each zoom; two runs give the same bytes; `sha256` and `bytes` of `fixture/derived/tiles/tiles.json` are theirs.
4. **`site/scripts/basemap.js`**: port `basemap-layer.js`. Keep `ancestor`, `zoomsToTry`, `basemapLayer`, the canvas tiles, the two sizes for dense and other screens, the abort of a tile that leaves. Change: `minZoom` and `maxZoom` come from the header of the archive and not from numbers in the script; `fullZoom` is the smaller of 10 and that `maxZoom`. A tile that is not there and has no ancestor stays empty: that is the ground.
5. **`site/lib/map-points.ts`**, pure:
   - `pointOf(r, { noPoints, cut })` gives `{ point, file }` or `{ left: 'no-position' | 'no-points' | 'not-sure' | 'cut' }`, the first that is true, by the rules of section 6a. `not-sure` is every `geop` but `exact`, no `geop`, and the three flags.
   - `cutPoints(records, o)` gives the files with their boxes and the counts of what is left out. Step 1 goes to `first.json` whatever `cut` names as the file. It throws for: a group that is not in `groups`; two groups in one file; a step or a rank outside its range; a file name that is taken or has another form; a file above 100,000 bytes, with its name and size.
   - `mapIndex(…)` gives the index. It throws when there are archives and no note, no credit, or not exactly one `light-` and one `dark-`.
6. **`site/kit/atlas.ts`**. `mapPart` reads `derived/tiles/tiles.json`, `ingest/maps.json` (`notes`, `no_points`, `overlays` alone), `site/map-styles.json` and `derived/geo/overlays/` of the museum. Without the first file: the still map, the notes that are there, the lists, and nothing else (section 6a). With it, the part has this order and these names:

   ```html
   <div class="map-part" id="map-part" data-fills="map" data-v="1" data-index="/map/index.json"
        data-tiles-light="/tiles/light-20261227.pmtiles" data-tiles-dark="/tiles/dark-20261227.pmtiles"
        data-point-light="#1a1a1a" data-point-dark="#ececec" data-ground-light="#ffffff" data-ground-dark="#16181c"
        data-words="{…}" data-address="/assets/map-address.js">
     <a class="map-to-list" href="#map-list">…map.to-list…</a>
     <div class="map-room">
       <div class="map-still">…the option still…</div>
       <div class="map-moving" id="map-moving" tabindex="0" role="group" aria-label="…map.label…" hidden></div>
       <div class="map-keys" hidden><button type="button" data-act="in">…map.in…</button> … </div>
       <div class="map-card" id="map-card" hidden></div>
     </div>
     <p class="map-status" id="map-status" role="status"></p>
     <fieldset class="map-switches" id="map-groups" hidden><legend>…map.groups…</legend>
       <label><input type="checkbox" autocomplete="off" checked data-group="coast"> The coast</label> …</fieldset>
     <fieldset class="map-switches" id="map-lines" hidden><legend>…map.lines…</legend>
       <label><input type="checkbox" autocomplete="off" data-lines="/map/lines/test-shires.json"> Shires of Testland, 2020</label> <span>…its source and licence…</span> …</fieldset>
     <div class="map-notes"><p>…each note…</p></div>
     <p class="map-credit">…map.credit… the whole credit</p>
     <div class="map-lists">…the option lists…</div>
     <div class="map-list" id="map-list" tabindex="-1" role="group" aria-label="…map.list…"></div>
   </div>
   ```

   - The seven keys are `in`, `out`, `north`, `south`, `west`, `east`, `whole`. A fieldset without a row is not printed. `data-address` stands there only with the option `address`.
   - Everything that a visitor may need stands in the page: no switch, note or credit is made by a script. In the credit, "© OpenStreetMap contributors" is a link to `https://www.openstreetmap.org/copyright`.
   - `scripts` is, in this order: `<script defer src="/assets/vendor/leaflet.js">`, the same for `/assets/vendor/pmtiles.js`, and `<script type="module" src="…">` for the file of `address` when there is one and for `/assets/atlas.js`. `styles` is `/assets/vendor/leaflet.css` and `/assets/atlas.css`. All scripts are named in the page, so that they can be measured.
   - It writes, through `ctx.out`: `/map/index.json`, `/map/first.json`, each file of points, `/map/lines/<name>.json` for each overlay, the three vendor files, `atlas.js`, `basemap.js`, `atlas.css` and `/assets/vendor/licences.txt`. For the vendor files export `vendorFile(from)` from `site/lib/assets.ts`: today's lines of `buildAssets` that read the file and take out the name of the source map.
   - It calls `ctx.count()` for the points, the files, and each reason of `left`.
   - An overlay that names OpenStreetMap as its source, or has no `date`, `source`, `licence` or `lines`, stops the build.
7. **`site/kit/atlas.css`** holds structure alone: no colour value, no typeface name, no shadow but the halo. A museum's own sheet styles the same classes.
   - `.map-room` has the height `var(--map-room, clamp(20rem, 70vh, 44rem))` from the first paint, and the still map fills it with `object-fit: contain`. `.map-moving` lies over it with `position: absolute`.
   - With scripts on (`:root[data-js]`), `.map-status` keeps two lines, and the fieldsets and `.map-list` (20 rem, scrolling inside itself) keep their room by `visibility: hidden` while they are `hidden`. Without scripts they take no room.
   - `.map-keys button` and `.map-card a` are at least 44 × 44 px. The switches are at least 44 px high.
   - `.map-name` has `font: var(--map-size, 0.8125rem) var(--map-face)`, `color: var(--map-text)` and a halo by eight `text-shadow`s of `var(--map-ground)`. `--map-size` below 12 px is found by the browser check.
   - `#map-moving.leaflet-container { touch-action: pan-x pan-y; background: var(--map-ground); }`. Leaflet's own sheet forbids the page to scroll there with a rule of three classes, so this rule needs the id.
8. **`site/scripts/atlas.js`.** One module without a dependency but `basemap.js` and the two globals.
   - **Start.** Read the element. When `data-v` is not `1`, a word of `data-words` is missing, `window.L` or `window.pmtiles` is not there, or the index has another `v`: end in the state *away*. An old copy of the script at the edge must never show a page of today with holes in it (Egypt's filters named "undefined").
   - **Only when all three are there** (the index, `first`, and the header of the archive of the theme) the map is shown: `hidden` goes from `.map-moving`, the keys and the switches, and the still map gets `hidden`. Until then the status says `map.wait`. After 15 seconds without all three the state is *away*.
   - **Away:** the still map stays, the status says `map.off`, keys and switches stay hidden, `.map-list` is taken away. No error reaches the console.
   - In each state the element gets `data-answered` with `answer`, `empty` or `away`. `empty` is a view without a point: the status says `map.none`.
   - **The map:** `L.map` with `center` and `zoom` from the address, else the whole frame of the index; `attributionControl: false`, `zoomControl: false`, `scrollWheelZoom: false`, `renderer: L.canvas({ padding: 0.3, tolerance: 8 })`, `maxBounds` from the header of the archive, `maxBoundsViscosity: 0.8`. No number of a country is in the script.
   - **Reduced motion:** `zoomAnimation`, `fadeAnimation`, `markerZoomAnimation` and `inertia` are off, and every `setView` and `panBy` has `animate: false`. Without it, `fadeAnimation` alone is off.
   - **The wheel** zooms while `.map-moving` or something in it has the focus: on at `focusin`, off at `focusout`. A click into the map gives it the focus.
   - **Fingers:** a listener for `pointerdown` in the capture phase turns `map.dragging` off for `touch` and on for every other pointer. Leaflet's `touchZoom` stays on: it moves and zooms with two fingers.
   - **Keys:** Leaflet's own keys work (arrows, + and −) while the map has the focus. Escape closes the card. The seven buttons do the same without the focus.
   - **Points:** the steps by zoom and the rule for one group alone stand in section 6a. Files are loaded when the zoom is 8 or more, their box touches the view and their group is on; each once. When one fails, its places are missing, the status adds `map.part-off`, and the next move tries again. At most 1,200 points are drawn, by rank. A point is `L.circleMarker` with the radius 6 from rank 75 and 4.5 below it, `fillColor` the point, `fillOpacity` 1, `color` the ground, `weight` 2.
   - **Names:** port `nameSides` without its two numbers for seats: every drawn point may have a name, by rank; one name for 12,000 square pixels, at least 10 and at most 60; right, left, above, below; none over another name or the edge; a name may cover a point of lower rank only. Each is a `<span class="map-name" aria-hidden="true">` in a pane of its own. Only `name`; the name in its own script stands in the card and the list.
   - **The card:** a click on a point writes the name as a link to `/<id>/`, the own name with `lang` and `dir="auto"`, the group, and a button `map.close`. The focus stays where it is.
   - **The list:** the same places as on the map, the first 40 by rank, as `<ul>` with links, each with the own name and the group. It is the way in for a screen reader. The status says `map.count`, or `map.count-most` when more places are in the view than are drawn.
   - **The theme:** the script sets `--map-ground` and the colours of the points from the `data-` attributes, and takes the archive of the theme: `data-theme` of the root, else `prefers-color-scheme`. When it changes, the other archive comes. When that one fails, the state becomes *away*.
   - **The address:** by section 6a. `history.replaceState`, only after a move of the visitor. A hash that is neither form is left alone: it can be an anchor of the page. A `hashchange` moves the map.
   - **Text goes into the page as text**, never as HTML: `textContent` and `append` only.
9. **The licences.** `site/kit/map-licences.txt` holds the whole texts of Leaflet (`node_modules/leaflet/LICENSE`), of fflate (`node_modules/fflate/LICENSE`) and of PMTiles, each under its name and version. **The package of PMTiles holds no licence file, and its script has no notice**, though BSD-3-Clause asks for both with every copy. Take the text once from `gh api repos/protomaps/PMTiles/contents/LICENSE`: the second of its parts, which begins with "Copyright 2021 Protomaps LLC". The page of the reference theme on licences links to `/assets/vendor/licences.txt` when the museum has a map, and so must a museum's.
10. **The test museum.** `fixture/ingest/maps.json` has one note, `"no_points": ["kind:village"]` and one overlay. `fixture/site/promises.json`: `"atlas": { "page": "/map/", "index": "/map/index.json" }`, and its `about` no longer says that there is no atlas. In `fixture/data/` add `"geop": "exact"` to `place/test-ruin-delta` and `monument/test-temple`, and `"geop": "approx"` with the flag `rough-position` to `monument/test-church`; then `MUSEUM_ROOT=fixture node bin/museum.ts flags:lock` if the check `flags` asks for it. `site/reference/pages.ts` writes the page `/map/`, family `map`, with an inline drawing as the still map, two groups (towns, old places) and the example address `#towns`. Right result: 4 points, and the report counts the others by their reasons.
11. **The check `map`** (`tools/check/map.ts`, in `BUILT` of `tools/check/built.ts`). `mapFaults(html, o)` is pure. With or without a map it fails when a file that `search` in `site/promises.json` names is not in the build: a museum that stops writing `/search/map.json` must take that line out, and `smoke.mjs --files-only` does not see it, because it looks at the lists in the commit alone. Without `derived/tiles/tiles.json` it passes with the note "the museum has no map yet", and fails when `atlas` in the promises is not `false`. With it, it fails when:
    - `atlas` in `site/promises.json` is not `{ "page", "index" }` (contract, section 6a), or its page or its index is not in the build;
    - the page has no `data-fills="map"`, no `.map-still` with an `<img>` or an `<svg>`, no first note of `ingest/maps.json`, or not the whole `credit` of the list, in the text of the page;
    - the page or the index does not name both archives, or a file of the index is missing, above 100,000 bytes, outside its box, with two groups, or with a point whose page is not in the build;
    - the page has no link to one place at least in `.map-lists`;
    - a script of the map stands on another page;
    - **the scripts of this page are above 75,000 bytes compressed**: the sum of `gzipSync(file, { level: 9 }).length` over `scriptsOf(html)`. For this one page the rule replaces `budgets.scripts`, which counts plain bytes; `weight` passes over it, and over no other. The page `/map/` is known by `data-fills="map"`.
12. **The browser check.** `SERVICES` gets `map: /^\/map\/.*\.json$|^\/tiles\//`. `serveSite` answers `/tiles/<name>` for each name of `derived/tiles/tiles.json` with the made-up archive of that theme from `tests/fixtures/atlas/tiles/`, with 206 and `Content-Range` for a range, and 416 outside the file. So a museum's CI looks at its page without its real archives, which are not in git; the real ones are read by the smoke test of a deploy and by the second reader of its map order.
    `lookAtStates` gets, for the service `map` alone, a fourth state `no-land`: `/tiles/` answers 404 and `/map/` answers. It must end as *away*. `fixture/site/check-pages.json` gets the family `map` and one entry in `scripted`: `{ "fills": "map", "page": "/map/#7/7.1/4.1", "service": "map", "ready": "#map-part[data-answered]", "region": "#map-part", "empty": "/map/#9/9.5/9.5" }`.
13. **The smoke test of a deploy.** Most of it is there: `smoke.mjs` reads `"atlas": { "page": "/map/", "index": "/map/index.json" }` through `smoke-parts.mjs`, and asks for the page, the index, two files of points, and the first and the last part of every archive of `derived/tiles/tiles.json` by range requests that must answer 206. Keep all of that, and the two keys as they are. One thing does not fit: it reads Egypt's index. So change this: in `smoke-parts.mjs` the index lists places when `first` is a string and `files` is a list, which may be empty. `first` and the first of `files` are asked for. The keys `top` and `points` go: they were Egypt's. `tests/testland-host.test.js` gives `tiles` to `listen`, so that the whole way is tested on Testland. Then **`release-tiles.mjs`**, by section 6b:
    - `--from <folder>`: each archive of the list is in the folder, with its bytes and hash; no other `.pmtiles` is there; each is below 2 GB. It prints the hash of the list and, for the founder, the commands of `docs/runbook.md`, step 4, with the repository of `hosting(slug)` and the full paths filled in. It asks no network;
    - `--check`: asks `https://api.github.com/repos/<repository>/releases/tags/media-packs` once, without a token, and compares `name`, `size` and `digest` of each file. 404 means "there is no public release". Exit 1 when something differs;
    - it never uploads, publishes or changes a release, and has no option for it.
14. **The documents.** `docs/engineering/02-architecture.md`, sections 4 (the budget), 10 and 11 (the check `map`); `docs/engineering/04-hosting-and-deploy.md`, sections 6b (a museum without a land; the hand-over) and 6c (the example `"/map/"`); `docs/engineering/notes/port.md`; `docs/engineering/01-pitfalls.md`, the row C4; `contracts/maps.md` where the build taught something; `museum-template/` where it lists the files of a museum. `docs/work-orders/STATE.md` gets the numbers.
15. **The tests.** At least: each reason of `left`; each stop of `cutPoints`, `mapIndex` and `mapPart`; two builds with the same bytes; a museum without the list (no script, no style, no file of the map, `check:built` green); a name with `<` and `"` in it, in the page, the card and the list; the address, both forms, a wrong one, a zoom outside the archive, an anchor; the ancestor of a missing tile; `nameSides` with two names in one place; an old `data-v`; each fault of `mapFaults`, also `/search/map.json` promised and not built; the budget one byte above; the ranges of `serveSite`; the four states in the browser at the four sizes; the wheel without and with the focus; one finger and two (`hasTouch`, events through the debugging protocol of Chromium); reduced motion; a change of the theme; `release-tiles.mjs` with a wrong byte, a missing file, one file too many, a draft, another digest.
16. `npm run ci`, then `PLAYWRIGHT_SKIP_BROWSER_GC=1 MUSEUM_ROOT=fixture node bin/museum.ts check:browser`. Look at `/map/` yourself with `museum serve --tiles tests/fixtures/atlas/tiles`, in both themes, at 390 and 1440 px.
17. Give the result to the second reader. Repair what they find.

## Rules of this order

- **No look.** No colour, typeface, shape or word of a museum in the engine. The reference theme shows the kit and is no pattern for a museum.
- **Nothing is asked of another host**, by the page or by a test of the page. No tile, script, style or typeface from elsewhere.
- **The page policy stays as it is.** `img-src blob:` is there. No inline script, no inline style in HTML, no worker, no WebAssembly. A script may set a property through `element.style`.
- **No border is drawn.** An overlay is off when the page opens.
- **Leaflet's own controls, popups, tooltips and markers are not used.** Their pictures (`images/layers.png`, `images/marker-icon.png`) are not served.
- **The room is there from the first paint.** Egypt's live atlas moved by 0.51 where 0.1 is the limit; the local checks had not seen it, because every file came at once.
- Canvas points take no focus. Never hide the list, and never say that the map can be used without sight.
- No upload, no release, no workflow, no deploy. The founder starts each (contract, section 6b).
- **Stop, and write into `docs/work-orders/QUESTIONS.md`,** when: the scripts of the page do not fit into 75,000 bytes; the page policy would have to change; a third package seems needed; one finger cannot scroll the page over the map in one of the browsers; a check or test that is not named under "Changed files" would have to change.

## Done when

| Command | Result |
|---|---|
| `npm run ci` | passes; no test is skipped that was not skipped before |
| `MUSEUM_ROOT=fixture node --test tests/map-points.test.ts tests/map-page.test.ts tests/map-scripts.test.js tests/check-map.test.ts tests/release-tiles.test.js` | at least 40 tests, all pass |
| `node --test tests/deploy/publish-tiles.test.js tests/deploy/smoke-parts.test.js tests/deploy/workflows.test.js`, with `MUSEUM_ROOT=fixture` | pass, with the four new cases of step 2; no line of a workflow changed |
| `MUSEUM_ROOT=fixture node bin/museum.ts check:built map weight fills` | passes, and `map` prints the compressed bytes of the scripts: at most 75,000 |
| the same after `derived/tiles/tiles.json` was taken out of a copy of the test museum and its promise set to `false` | passes; no file below `dist/map/` but `index.html`; no `leaflet` in `dist/` |
| `MUSEUM_ROOT=fixture node bin/museum.ts check:browser` | passes at every size, in both themes, without scripts, and in the four states of the map |
| `node --test tests/testland-host.test.js`, with `MUSEUM_ROOT=fixture` | passes; the smoke test names the land under the atlas and its points |
| `node tools/maps/release-tiles.mjs --from tests/fixtures/atlas/tiles`, with `MUSEUM_ROOT=fixture` | prints the commands and changes nothing |
| `grep -rnE "https?://" site/scripts/atlas.js site/scripts/basemap.js site/kit/atlas.css` | nothing |
| `grep -nE -e "#[0-9a-fA-F]{3,8}\b" -e "rgb" -e "hsl" site/kit/atlas.css` | nothing |
| `git -C <each museum repository> status --short` | empty |

## Hand back

The pull request in `amado2k5/museum-engine` holds: pictures of `/map/` of the test museum in both themes at 390 and 1440 px, moving, away and without scripts; the compressed bytes of each script and their sum; the layout shift that the browser check measured; the counts of the points and of what was left out; what the second reader tried with keys, a screen reader and two fingers, and what they found.
The report names what a museum must write for its map page (the options of `mapPart`, the four custom properties, the strings, the family `map` in `site/check-pages.json`, `atlas` in `site/promises.json` and the line `/search/map.json` that goes out of `search`), so that the eight map orders can be compared with it.
Write the numbers into `docs/work-orders/STATE.md`.

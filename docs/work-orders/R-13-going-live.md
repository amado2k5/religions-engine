# R-13 · From the prototype to the museum

**State.** The founder's deploy (`docs/runbook.md`) puts the four **prototypes** online: `common-worker/` packs `prototype/site/` into the Worker. The first pieces stand on `main`, and no deploy shows them. The engine's own common Worker (`workers/site/src/common.js`, files from the bucket) passed a test in Cloudflare's local runtime on 27 December 2026: 625 files of the four pieces asked; the only difference was `robots.txt`, which the Worker writes itself; 359 pages asked under another museum's address, all answered 404.

**Steps.**
1. Now: `tools/try-common-worker.mjs` in the engine is that test. Run it after each change of the Worker.
2. When a museum's `own-layout` passes: `common-worker/tools/build.mjs` takes `dist/` of that museum in place of `prototype/site/`, by a line for each museum in a settings file. The checks of the workflow stay. Its pictures come from the media packs.
3. When one museum passes 15,000 files or the four together 60 MB: change to the bucket. Adapt `docs/upstream/workflows/deploy.yml` and `workflows.test.js.txt`: publish the files of one museum to its folder, then the common Worker only when its code changed. `publish:plan` names what a real run would refuse. There are no test addresses: a new version is tried in the local runtime first, and the way back is written down before the first run. Write each step for the founder into `docs/runbook.md`.
4. `floors` in each `museum.json`: `min_pages`, `max_writes` and the launch numbers. Measure them from the museum's own build, take 90% of what stands, and write the day beside it. `chapter_*` and `schema/admin.json` are points for a country: in the engine, leave them out for a museum without chapters or a state, with a test.
5. `launch.ts` asks for our folders on a list of islam.museum's cleanup. Our buckets are our own, so the point does not apply: let the check know our two buckets.
6. Graph: adapt `docs/upstream/workflows/neo4j-sync.yml`. A sync is worth it from about 100 records. The founder starts it.

**Launch.** The founder starts it. Robots are let in from the first day. `check:launch` says what is still thin: never weaken it.

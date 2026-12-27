# museum-engine

The shared engine, build and deploy of the country museums of [islam.museum](https://islam.museum/):
Turkey, Iraq, Syria, Indonesia, Pakistan, Yemen, Sudan and Algeria.

Each museum has its own repository (`amado2k5/<country>-museum`), its own design, its own subdomain
(`<country>.islam.museum`), its own Worker, its own folder in the shared R2 buckets and its own graph database.
This repository holds what they share, once:

- the record model and the base schema;
- the generator core, the search, the maps, the timelines and the media pipeline;
- every check (links, accessibility, contrast, page weight, layout shift, licences, sources, the depiction rule,
  the hard block, script rendering);
- the publisher, the smoke test, IndexNow and the two Workers (the graph sync comes in a later set);
- the reusable workflows that every museum calls, and one workflow that deploys a chosen list of museums;
- the cross-country registry and the runbook, and in later sets the ingest contracts and the hand-off to the bulk work.

A visitor never sees the engine. It never decides how a museum looks or how a visitor moves through it: every
page, style and interaction of a museum is in that museum's own repository.

## Commands

Node 24 or later. Install once: `npm ci`. The engine is tried on its own test museum, Testland (`fixture/`).

| Command | What it does |
|---|---|
| `npm run typecheck` | checks the types |
| `npm test` | runs every test |
| `npm run fixture:check` | checks the records, the sources and the texts of Testland |
| `npm run fixture:build` | builds Testland into `fixture/dist/` |
| `MUSEUM_ROOT=fixture node bin/museum.ts check:built` | checks the built site (needs a build) |
| `MUSEUM_ROOT=fixture node bin/museum.ts check:launch` | checks that the museum is full enough to open (needs a build) |
| `MUSEUM_ROOT=fixture node bin/museum.ts check:browser` | opens one page of every family in Chromium (needs a build) |
| `MUSEUM_ROOT=fixture node bin/museum.ts serve` | shows the build at <http://127.0.0.1:4321/> |
| `npm run ci` | typecheck, tests, `fixture:check`, `fixture:build`, `check:built` |

The browser of `check:browser` is installed with `PLAYWRIGHT_SKIP_BROWSER_GC=1 npx playwright install chromium`. Without the
variable the installer removes the browsers of other projects on the same machine.

`MUSEUM_ROOT` names the folder of a museum. Inside a museum's own repository it is not needed, and the engine stands in
`.engine/`: `npm run engine` fetches it, then `npm run build`, `npm run check`, `npm run check:built` and `npm run serve`.

## For museum authors

- `<header class="site-head">`, `<footer class="site-foot">`, `main#main` and `a.skip` are hooks that the checks need; the header and the footer are the same on every page because a change of them writes every page of the museum again.
- A search page reads the words from the part of the address behind the `#` (`askedIn` and `searchAddress` of `site/scripts/search-keys.js`), and the field of a search form has no `name`: what a visitor types reaches no server.
- The files that a museum must have, and the check that reads each, are in `docs/engineering/02-architecture.md`, section 6.

## Where to start

| You want to | Read |
|---|---|
| Continue the work after a break, or take it over | `docs/plan.md` |
| Understand how the engine and a museum fit together | `docs/engineering/02-architecture.md` |
| Know why something is the way it is | `docs/decisions.md` |
| Avoid a mistake that was made before | `docs/engineering/01-pitfalls.md`, `docs/lessons/` |
| Know what was ported, from where, and what is open | `docs/engineering/notes/port.md` |
| Put a museum live | `docs/runbook.md` |
| Do the bulk work (phase B) | `docs/HANDOFF-PHASE-B.md`, `docs/work-orders/` (both come in a later set) |

AI agents built this engine and the museums that use it, under the direction of the founder of islam.museum.
`docs/making-of/build-journal.md` records how.

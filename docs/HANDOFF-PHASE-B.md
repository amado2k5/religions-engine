# Hand-off to phase B

Phase A (this session, `religions-build`) made the four designs, the engine, one small real piece of each museum and the work orders. Phase B does the work orders.

## Read first, in this order

1. This file, then [work-orders/README.md](work-orders/README.md) (rules, commands, order of work), [STATE.md](work-orders/STATE.md), [QUESTIONS.md](work-orders/QUESTIONS.md).
2. [plan.md](plan.md): where things are on the machine. [runbook.md](runbook.md): the founder's deploy.
3. [decisions.md](decisions.md) from S37, and `UPSTREAM.md`.
4. [upstream/engineering/01-pitfalls.md](upstream/engineering/01-pitfalls.md), `02-architecture.md`, `03-data-and-ingest.md`, `08-editorial-method.md`: the copied engine explains itself there.
5. In the museum: `docs/engineering/01` to `07` and `decisions.md`; then `ingest/`, `schema/`, `site/museum.ts` as the example.
6. `/Volumes/LaCie/religion-museums/HARVEST-STATUS.md`: what is on the drive and what may be used.

After every compaction of the context read number 1 again.

## What stands

| Thing | State on 27 December 2026 |
|---|---|
| Engine | on `main`; checks for records, texts, feast days, owners of beliefs |
| First pieces | on `main` of each museum: one text, a few communities, places and one or no object; Judaism and Christianity also have dates of a feast. Every check of the engine passes in each |
| Design | `prototype/`, `site/design.json`, `docs/engineering/`. **The first pieces do not have it yet:** they stand in one plain structure in the museum's colours |
| Live | nothing. The founder's deploy would show the prototypes |
| Search | finds names, not the words of the texts |
| Pictures | none in the first pieces |

## What nobody has checked

- No person has read any page. No community has been asked.
- The names of traditions rest on Wikidata alone.
- The calendar tables agree with other computations, not with a printed calendar.
- A deploy of the first pieces, and whether the founder's token may make the subdomains.
- `check:launch --list` names 14 open points in each museum.

## Start

Order R-01 in all four museums, then R-02 in the engine. R-09 (layouts) can run beside them from the first day.

The founder starts phase B with this line:

> You are `religions-build`, phase B. Read `/Volumes/religions-build/religions-engine/docs/HANDOFF-PHASE-B.md` and do the work orders in their order. Start no deploy.

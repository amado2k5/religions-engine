# Hand-off to phase B

**This is a draft. Phase A is not finished: do not start phase B from it yet.** Sections 9 and 10 are still empty, the version
`v0.1.0` is not tagged, and the work orders of Turkey are written in part.

Phase A built the shared engine, the design of each of the eight museums, their editorial frames, one thin slice
of each, and a work order for everything else. Phase B does the work orders. This file tells the model that does
phase B where to start, in which order to go, and what it must never do.

The line that the founder pastes to start phase B is the last line of this file.

## 1. Read these first, in this order

1. This file.
2. `docs/plan.md`: where everything is on the machine, and the rules of the ground.
3. `docs/work-orders/README.md`: the ten rules of every order and the form of an order.
4. `docs/engineering/01-pitfalls.md` and `docs/lessons/`: the mistakes that were made before, each with its cure.
5. `docs/engineering/02-architecture.md`: how the engine and a museum fit together.
6. `docs/engineering/03-data-and-ingest.md`: how harvested material becomes records.
7. `docs/engineering/08-editorial-method.md`: how hard history is told.
8. In the museum you work on: `docs/engineering/01-concept.md` to `05-editorial-frames.md`, `decisions.md`, and
   `docs/work-orders/README.md`.

After every compaction of your context, read 1, 2 and 3 again.

## 2. What exists

| Thing | Where | State |
|---|---|---|
| The engine, version `v0.1.0` | `amado2k5/museum-engine` | Checks, generator, search, maps, media, publisher, smoke test, two Workers, graph tools, importer with ledger and gate, editorial tools, registry |
| The design of each museum | `docs/engineering/` and `site/design.json` of each museum | Finished. Change it only through a decision in the museum's `decisions.md` |
| The thin slice of each museum | `main` of each museum | A handful of real records through every layer; every check passes |
| The frames for hard history | `docs/engineering/05-editorial-frames.md` of each museum | Finished. Section 4 holds the sentences that the founder decided on 26 December 2026 (E25) |
| Work orders | `docs/work-orders/` of the engine and of each museum | One file for each order; `STATE.md` says who has which |
| The runbook for going live | `docs/runbook.md` | The founder's steps. You prepare; the founder starts |

**Preview and public addresses.** Since 27 December 2026 each slice stands at `https://uat-<slug>.islam.museum`, hidden from search
engines, with its graph loaded. The public addresses are closed. The founder decided "Fill them first": a museum goes to its public
address only when `check:launch` passes as it stands. Never weaken it, and never offer an early opening again.

## 3. The order of the work

1. **The engine's orders first**, because every museum needs them: `docs/work-orders/` of the engine, in the order
   of the table in its `README.md` (five steps; orders of one step may run beside each other). They build the
   importers of the families of sources from the contracts in `contracts/`, the registry's identifiers and the
   doors on islam.museum. A change of the engine is released as a new tag, and a museum moves to it by changing
   the pin in its `museum.json` in a pull request of its own.
2. **Then one museum at a time through its foundation** (orders `X-01` to `X-09` of that museum, in order). Two
   museums may be in their foundation at the same time only when the machine has room (rule 8 of the orders).
3. **Then that museum's content** (`X-10` and after). These orders may run beside each other; each says which.
4. **Then "ready to open"** (`X-70`, `X-71`), which ends with a message for the founder. You start no deploy.
5. **The order of the museums:** Turkey, Iraq, Syria, then Indonesia, then Pakistan, Yemen, Sudan, Algeria. It
   follows the harvest: read `/Volumes/LaCie/country-museums/HARVEST-STATUS.md` before you start a museum. A museum
   whose state is NOT STARTED gets only its order `X-01` until the state changes.

## 4. Who does what

| Work | Who |
|---|---|
| Large collections of a source | The ground-work session, by its own scripts. Ask it through the mailbox |
| A single page, article or book that an account needs | You, in Chrome on the founder's Mac only, as the README of the museum's orders says ("How a website is opened"). No script against a website |
| Reading a scan (OCR) | You may, with Apple Vision, one book at a time, after the ground-work session has given you the slot |
| Importing, writing, building, checking, pull requests, merges in the engine and the eight museums | You |
| Starting a deploy, a media upload, a graph sync (dry runs included); secrets; accounts; DNS; billing | The founder only |
| Merging into `amado2k5/islam-museum`; anything of Egypt's or Morocco's | The founder only |
| A question that an order leaves open | Nobody decides it for the founder: `docs/work-orders/QUESTIONS.md` |

## 5. What you must never do

- Never weaken, skip or delete a check or a test.
- Never name an organisation of the blocked list, in any language, in any file, commit, test or message. The check
  prints entry numbers only; do not try names against it to learn the list.
- Never show a figurative picture of a prophet or a Companion, a photograph of the dead, the wounded or the
  detained of the modern period, or human remains outside the museum's own rule. Never make an AI picture of a
  real person.
- Never invent a date, a quotation, a page number, an identifier or a citation.
- Never copy a file whose licence is not open, and never keep an original in git.
- Never print, log, commit or ask for a secret. Never open the founder's key folder.
- Never write to a `*-museum-raw` folder, to a ground-work path of a repository, or to Egypt's or Morocco's disks.
- Never run more than one full build at a time, nor more than one Apple Vision job on the whole Mac.
- Never pass a login, a paywall, a CAPTCHA or a bot check, and never let a script open a site that its `robots.txt` closes.
- Never treat an answer of ChatGPT or Gemini as a source. It is a lead: open the document and read it.

## 6. How to land work

1. One order, one branch, one pull request. The title of the pull request starts with the number of the order.
2. Before every push: fetch and merge `main`. The ground-work session commits to the same repositories.
3. Run the commands of the order's "Done when" and put their last lines into the description of the pull request.
4. CI must pass. A red check is repaired at its cause. If you think the check is wrong, stop: that is a question
   for Fable (section 8).
5. An order that its table marks "Second reader: yes" is read by a fresh helper that had no part in it, before
   the merge. Every finding is checked against the files; what holds is repaired.
6. Merge your own pull requests in the engine and the eight museums. Write the order's line in `STATE.md` in the
   same pull request.
7. Never commit a file that starts with `._`, an original scan or picture, or anything from the mailbox folder.

## 7. When you are unsure

Stop that order. Write the question, with the file and the line, into `QUESTIONS.md`. Take the next order that
does not depend on it. Tell the founder at the end of the day's work, in one list.

## 8. Questions that must come back to Fable

Phase B decides nothing of these. Write the question into `docs/work-orders/QUESTIONS.md` of the repository, with
the order, the file and the line, and go on with another order. The founder switches the model back for them.

| Kind | Examples |
|---|---|
| A change of a design | a new page type, a new header word, a colour, a typeface, a signature interaction; anything that changes `site/design.json` or documents `01` to `04` of a museum |
| A new class or kind of record | something that fits none of the classes and kinds of `schema/`; a new predicate; a new flag |
| A contested page that fits no frame | a subject of painful or disputed history that `05-editorial-frames.md` does not name, or names without the sentences you need; any page that would have to name a party that the frames leave unnamed |
| A failed check that needs a decision | a check that fails on correct work; a hard-block match that you think is false (give the entry number, never the name); a licence that no class covers; a picture that the review rules do not settle |
| A source that the harvest does not have | ask the ground-work session through the mailbox; if it says no, look for it in Chrome; if that fails too, the question is the founder's |

## 9. The state of every museum at the end of phase A

<table to be filled at the end of phase A: for each museum the pin of the engine, the harvest state, the records of
the thin slice, the page types with a real example, the number of work orders, and what waits for the founder>

## 10. What phase A did not do

<to be filled at the end of phase A: every known gap, with the order that closes it>

---

**The line to paste after the model is switched:**

> Read `docs/HANDOFF-PHASE-B.md` in `amado2k5/museum-engine` and do the work orders in the order it gives. Start with
> the engine's orders, then the museum that I name.

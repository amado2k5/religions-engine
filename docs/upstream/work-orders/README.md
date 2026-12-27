# Work orders

A work order is one piece of phase B, written so that a model that knows nothing of phase A can do it and prove
that it is done. The engine's orders are in this folder (`E-…`). Each museum's orders are in its own
`docs/work-orders/` (`T-…` Turkey, `I-…` Iraq, `S-…` Syria, `N-…` Indonesia, `P-…` Pakistan, `Y-…` Yemen,
`D-…` Sudan, `A-…` Algeria). `docs/HANDOFF-PHASE-B.md` says in which order to take them.

## The engine's orders

Take them in this order. Orders in one row of "Step" may run beside each other; each order's own head says which
files it touches.

| Step | Id | Order | Needs | Model | Second reader |
|---|---|---|---|---|---|
| 1 | E-11, step 1 only | [The rule for CC BY-SA in the licence reader](E-11-inscriptions.md): **built** (decision E29); its second reader is still owed | nothing | Opus | yes |
| 1 | E-13 | [The importer of museum objects](E-13-objects.md) | nothing | Sonnet | yes |
| 1 | E-20 | [Doors to the eight country museums on islam.museum](E-20-doors-on-islam-museum.md) | nothing. Its pull request is in `amado2k5/islam-museum`, and the founder merges it | Sonnet | yes |
| 2 | E-01 | [Importer: places](E-01-places.md) | the manifest lines for `index/` | Opus | yes |
| 2 | E-14 | [The importer of Wikimedia Commons and other pictures](E-14-commons.md) | E-13 | Sonnet | yes |
| 3 | E-02 | [Importer: records of islam.museum](E-02-im.md) | E-01 | Opus | yes |
| 3 | E-10 | [Importer: library](E-10-library.md) | E-01; E-11, step 1 | Opus | yes |
| 3 | E-11, the rest | [Importer: inscriptions](E-11-inscriptions.md) | E-01 | Opus | yes |
| 3 | E-12 | [Importer: routes](E-12-routes.md) | E-01 | Sonnet | yes |
| 3 | E-09 | [Maps: the land under the atlas, the locator, the shapes](E-09-maps.md). **Every museum's map order needs it** | E-11, step 1 (built) | Opus | yes |
| 3 | E-15 | [The moving map in the browser](E-15-the-moving-map.md). **Every museum's map order needs it too.** Its step 2, a museum without a land, is built already | the shape of `derived/tiles/tiles.json`, which `contracts/maps.md` fixes; it may run beside E-09 | Opus | yes |
| 3 | E-06 | [The registry's missing identifiers](E-06-registry-identifiers.md) | E-01 | Sonnet | yes |
| 4 | E-03 | [Importer: Wikidata](E-03-wikidata.md) | E-01, E-02 | Opus | yes |
| 5 | E-07 | [People who appear in more than one museum](E-07-people-in-two-museums.md) | E-03, E-06, and the persons of two museums (each museum's own order 04) | Sonnet | yes |

The numbers that are missing (E-04, E-05, E-08, E-16 to E-19) are no orders. `STATE.md` has one line for each
order; `QUESTIONS.md` takes what an order cannot decide.

## Open for the founder

Nothing here stops an order. Each line is something that only the founder can do or decide.

- **Every deploy, media upload and graph sync.** The founder starts each by hand; plan-only runs and dry runs too.
- **The token `MUSEUMS_ACTIONS_TOKEN`.** The founder decided to create it; the steps are in `docs/runbook.md`.
  Until it is a secret of this repository, a museum's graph sync is started in the museum's own repository.
- **The pull request of E-20** in `amado2k5/islam-museum`: the founder merges it.
- **A new look-alike of the hard block.** Each false match is a narrow exception that the founder decides
  (`docs/engineering/08-editorial-method.md`, section 6). An order that meets one writes it into `QUESTIONS.md` by
  the number of the entry, never by the name.
- **Which country's law governs the hosting** (defamation, privacy, copyright, a take-down notice). It is written
  nowhere. `docs/runbook.md` says what to do when a picture or a page must go; it does not say whose law decides.

## The rules of every order

1. **Read before you start:** `docs/plan.md` and `docs/HANDOFF-PHASE-B.md` of the engine, the order itself, and the
   files it names under "Read". Nothing else is needed. If the order seems to need a decision, it is a fault of the
   order: stop that order, write the question into `docs/work-orders/QUESTIONS.md` of the same repository, and take
   the next order that does not depend on it. Do not decide for the founder, and do not guess.
2. **One order, one branch, one pull request.** Branch `wo/<id>-<short-name>` from `main`. Fetch and merge `main`
   before every push. The pull request names the order, shows the proof the order asks for, and is merged when its
   checks pass. Never merge into `amado2k5/islam-museum`: the founder merges there.
3. **Never weaken, skip or delete a check or a test.** A check that fails is right until a person says otherwise.
   If you think a check is wrong, write the case into `QUESTIONS.md` with the file and the line.
4. **No deploy.** Only the founder starts a deploy, a media upload or a graph sync, plan-only runs and dry runs
   included. An order that ends in a deploy ends for you with the table of fields the founder needs.
5. **No harvest.** The ground-work session downloads and reads scans (OCR). If an order needs material that is
   not in `/Volumes/LaCie/<country>-museum-raw/`, send a message to `ground-work` through the mailbox
   (`/Volumes/LaCie/country-museums/messages/README.md`) and take another order. A single page opened to cite a fact
   needs no request; it is opened in Chrome, as the section "How a website is opened" below says.
6. **The rules of content bind every order.** They are in `docs/engineering/08-editorial-method.md`,
   `docs/engineering/03-data-and-ingest.md` (section 7) and the museum's `docs/engineering/05-editorial-frames.md`.
   The shortest form: every fact has a source; nothing is invented; only open licences are copied; no figurative
   picture of a prophet or a Companion; no picture of the modern dead, wounded or detained; human remains only as
   the museum's design says; no name, text or material of an organisation on the blocked list, in any language;
   painful history as labelled perspectives without a verdict; the privacy of the living.
7. **Sensitive orders end with a second reader.** Where an order says "second reader", a fresh agent that did not
   write the work, and has no stake in it, reads the result against the sources and the rules, and its findings
   are checked against the files and repaired before the merge. The pull request names what it found. A
   protective flag (never shown, human remains, contested, the modern dead) is never removed by the agent that would
   gain from its removal: an independent check does it. The engine holds the flags in a lock (`museum flags:lock`, the
   check `flags`): a flag leaves a record only with a line of two readers in `content/reviews/flags.json`, and neither
   reader is the author or the importer of the record. The same holds for a look at a picture
   (`content/reviews/media.json`): the importer does not answer for its own picture.
8. **This machine is shared.** One full build at a time; at most four heavy processes; never Apple Vision OCR; set
   `PLAYWRIGHT_SKIP_BROWSER_GC=1`; a scratch folder for each helper; no only-copy of anything on a memory disk; look
   inside a disk in one command and eject or delete in a later one. Measure before you say how long something
   takes.
9. **Say what a tool showed.** A report gives numbers from commands that ran. "Should work" is not a result.
10. **Secrets.** Never print, log, commit or ask for a secret, and never open the founder's key folder. Workflows
    read secrets from GitHub.

## Files that several orders write

| File | Who writes it | How |
|---|---|---|
| `ingest/order.json` | each order that adds a step | by hand: its own row, in the place of its stage |
| `ingest/alt.json`, `ingest/unit-lines.json`, `ingest/frames.json` | each order that shows a picture, writes on a unit or frames an imported record | by hand: its own rows. `museum unit-lines --fill` writes the entries `none` |
| `content/reviews/pages.json` | each second reader | by hand: one line for each page that they read |
| `site/data/pages.json` | each order that adds a page of its own | by hand: its own rows |
| `ingest/stamps.json`, `ingest/state.json`, `ingest/reports/private-lists.json` | every import | `museum ingest --on <day>`; the last one also `museum private:check --on <day>` |
| `schema/flags.lock.json` | every order whose import gives a protective flag | `museum flags:lock` |
| `site/addresses.lock` | every order that adds a page which is not at the address of a class | `museum addresses:lock` |

1. **An order adds and changes its own rows only.** It does not sort, tidy or reformat the rows of others.
2. **Merge `main` before the push.** When two branches changed a file by hand, keep the rows of both.
3. **A generated file is never repaired by hand.** After a merge, take the version of `main` and run its command again.
4. **Imports never run side by side**, not in two working copies of one museum either: each writes the same shards and the same stamps.
5. **The second of two pull requests runs the checks again** after the first is merged: what was right alone can be wrong together.

## The form of an order

```markdown
# <ID> · <Title>

| | |
|---|---|
| Museum | <engine, or the museum> |
| Needs | <ids of orders that must be merged first, or "nothing"> |
| May run beside | <ids of orders that touch other files, or "any"> |
| Model | <the lowest model that can do it well> |
| Size | <measured or estimated count: records, pages, files> |
| Second reader | <yes: what it reads | no> |

## Goal
<Two or three sentences: what exists when the order is done, and why a visitor needs it.>

## Read
<The files to read, each with what to take from it.>

## Inputs
<Exact paths, manifests sources, record classes. What must not be touched.>

## Steps
<Numbered. Each step is a command or an act with one right result.>

## Rules of this order
<Only what is special here. The rules above always apply.>

## Done when
<A list of proofs: commands and the result each must give, counts, pages that must exist.>

## Hand back
<What the pull request and the report must hold, and which file gets the numbers.>
```

## States

`docs/work-orders/STATE.md` in each repository has one line for each order: open, taken (by whom, since when),
in review, merged (pull request), blocked (the question). The agent that takes an order writes its line first, in
a commit of its own on `main` through a pull request, so that two agents never take the same order.

## How a website is opened

The founder decided on 27 December 2026 that every website is opened in Chrome on their Mac, single pages and large collections alike.

- **In Chrome, with the browser tools.** No API of a website, no `curl`, no `wget`, no script that asks a website for pages, and no header of our own: Chrome sends its own.
- **`https://<host>/robots.txt` first,** in Chrome too, and written down with its day. **It no longer closes a site to a visit in Chrome:** the founder decided on 27 December 2026, in this project's own chat, that sites whose `robots.txt` turns AI readers or programs away may be visited in Chrome on their Mac, and files downloaded from them, under their authority. It still binds every script and program, without exception. Where an order says that a host is "closed to us" because of its `robots.txt` or names `schema/closed-sites.json`, this line goes before it. Go gently there: one page at a time, only the pages that a named account needs, never a whole collection.
- **No login, no paywall, no bot check, no CAPTCHA.** Where one appears, or the site refuses the page (403), the page is closed to us, and no other way in is tried: write it down and go on. The licence of a file still decides whether it is published or only cited.
- **An AI is never denied.** If a site or a person asks whether an AI is at work, the answer is yes.
- **Tabs of your own,** closed when you are done. One session at a time works in the browser: ask for it by the mailbox. Never sign out, never change an account.
- **A download goes through Chrome too,** books included: the founder agreed to it on 27 December 2026. Only a work that is free to download and that its licence or its age lets us keep; no pirate copy; nothing that the manifests, the catalogue or the queues of the ground work already hold. The file goes from the download folder to `MUSEUM_OWN_RAW`, with its line in the manifest.
- **A scan without a text layer is read with Apple Vision** on the Mac, with `country-museums/tools/ocr_book.py`, one book at a time. The ground work reads its books on the same Mac: ask it by the mailbox before you start.
- **A large collection is the ground work's.** Its own downloads go on by script (the founder, 27 December 2026: "Keep downloads running"). Ask it by the mailbox for what is missing, write the request into `QUESTIONS.md`, and go on with what the harvest already holds.

This passage stands above every other line of these orders that speaks of opening a page.

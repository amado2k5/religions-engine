# E-07 · People who appear in more than one museum

| | |
|---|---|
| Museum | engine |
| Needs | E-03 and E-06; and the persons of two museums at least, which each museum's own order 04 brings (states, rulers, persons, events and works from Wikidata) |
| May run beside | any order that does not touch `registry/` |
| Model | Sonnet |
| Size | Not known before two museums have their persons. Run it again each time a further museum has merged its order 04 |
| Second reader | yes: 40 of the assigned persons, against their records in both museums |

## Goal

A person whom two museums hold has one home museum, which writes the full page; the other museum has a short
record and a link (`docs/engineering/06-registry.md`, rules 3 and 6). After this order the registry names that
home for every such person, by a rule and not by taste.

## Read

- `docs/engineering/06-registry.md`: rules 3, 6 and 7, and the part "People" of section 2.
- `registry/subjects.json`: the shape of a subject.
- `contracts/im.md`, section 6: removed biographies. A removed person is never listed here.

## Inputs

- The records of each museum that has merged its order 04: `content/records/person.*.jsonl*` in its repository,
  read from a fresh clone of `main`. Read only.
- Must not be touched: every museum repository; `/Volumes/LaCie`.

## Steps

1. Branch `wo/E-07-people-in-two-museums` from `main`.
2. Write `tools/registry/shared-people.ts`. It takes the paths of the museum clones. It finds every person who
   stands in two museums at least, by `ext.wikidata` first and by `ext.im` second. It never joins by a name.
3. For each such person it gives the home by these rules, the first that fits:
   a. The person has `ext.im` in any museum: the home is `im`.
   b. Count, for each museum, the relations of the person's record that lead to a place, a building or a state
      of that museum, whatever the predicate. One museum has more than every other, and has three at least: that
      museum is the home.
   c. Otherwise the person is **doubtful**: no home is written.
4. It adds each assigned person to `registry/subjects.json` (`id`, `label`, `home`, `also`, `why` with the rule and
   the counts, `wikidata`, `im`, `live: false`) and its line to `registry/subjects.check.tsv`. It writes the
   doubtful ones, with the counts for each museum, to `docs/work-orders/QUESTIONS.md` under the heading "A home
   for a person", for Fable. A second run changes nothing.
5. Tests in `tests/registry-shared-people.test.ts`, on made-up records: rule a; rule b with a clear lead; a tie; a
   lead with two relations only; a person joined by `ext.im` alone; two persons of one name and other numbers
   stay two; a person of the list of removed biographies is not listed.
6. Update the count in the test "the registry" of `tests/checks.test.ts` to the new number of subjects. That
   number is data; no other line of the test changes.
7. Second reader: 40 of the assigned persons, chosen by every n-th line. For each it reads both records and says
   whether the home fits rule a or b. A line that does not fit is a fault of the tool: repair the tool, not the
   line.

## Rules of this order

- A museum keeps its own record of a doubtful person, with no link, until Fable answers.
- The tool prints numbers and ids, and no name of a living person beyond the label that the record has.
- The hard block applies as in every order.

## Done when

| Command | Result |
|---|---|
| `npm run ci` | passes |
| `MUSEUM_ROOT=fixture node --test tests/registry-shared-people.test.ts` | at least 7 tests, all pass |
| `MUSEUM_ROOT=fixture node --test tests/checks.test.ts` | passes |
| a second run of the tool | `git status --short` shows nothing |
| the pull request | persons found, assigned by rule a, assigned by rule b, doubtful; the second reader's 40 lines |

## Hand back

The pull request in `amado2k5/museum-engine`, with the counts above. Write them into `docs/work-orders/STATE.md`,
and the doubtful persons into `docs/work-orders/QUESTIONS.md`.

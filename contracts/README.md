# Contracts of the importers

A contract says how one family of sources becomes records. Whoever writes the importer takes no decision of their own: what
the contract does not say is asked first. The rules that hold for every importer stand in
[docs/engineering/03-data-and-ingest.md](../docs/engineering/03-data-and-ingest.md); a contract does not repeat them.

## What a contract holds

1. **The manifest sources it reads**: the values of `source`, and the kinds of line.
2. **The input paths**, as the harvest names them, and the shape of each file.
3. **The fields it uses**, each with the key of the record that it becomes, and what happens when it is missing.
4. **The records it makes**, with a worked example: the lines, the files, and the records that come out of them.
5. **Its rules**: what is left out and why, how a slug is made, which identifier names an entity.
6. **Its settings** in the museum (`ingest/<name>.json`), when it has any.
7. **Its report**: what it counts, and what it lists for a person.

## What an importer is

A file with an export `importer` (`tools/ingest/run.ts`, type `Importer`): a version `v`, a function `inputs` that names all
that it reads, and a function `run`. It lives in `tools/ingest/` of the engine, or of the museum when no other museum has the
source. It becomes a step in the museum's `ingest/order.json`, and `museum ingest` runs it.

It writes records in one way: it opens a `Gate` (`tools/ingest/lib/gate.ts`), asks for its manifest lines with `want`, and
hands each record over with `add`, together with the lines that each row of `src` stands for. `finish` applies the rules, writes
the records and the ledger, and takes back what the harvest withdrew and what a changed line does not give any more.

There is no second way. The records in memory, the ledger and the reports are private to the run and the gate: `run.record(id)` gives
a copy. The shard writer needs a key that the gate alone holds in an import. `add` stops the step for a line that it did not ask
for with `want`, or that is withdrawn, blocked or not finished, and takes no record that rests on a line that may not be copied.
A line of a link-only class (`unknown`, `read-only`) may be asked for, and gives facts and a link: identifiers, dates, numbers, names of
places and persons, the holder's number, and the address of the holder's page in `src`. It never gives copied content: `licence` refuses its
file for every use, and `add` refuses a record with a description, a summary, a text, a caption or a credit line that rests on such a line
alone, or that does not say on which source it rests. The words of the holder (`words`) are read for the flags and never stored. Before
the importer of a museum runs, `tools/ingest/lib/ways.ts` reads it, and refuses it when it names the shard writer, its key, a function
that writes files, or another program.

A step with `whole: true` gives all its records in each run. One with `whole: false` gives those of the new and the changed lines;
the gate then keeps in the ledger what the untouched lines gave before.

| The importer does | The gate does |
|---|---|
| reads the fields of its files, checked against the hash (`look`) | reads the manifests, compares them with the ledger |
| asks before it copies a file (`licence`) | reads the licence statement again; refuses a picture without one |
| gives the name, the years and the description of what it wants to join (`join`), and each identifier with the file in which it stands | compares them, reads the identifier beside the name in that file, and writes `reports/joins.md` |
| may name a record that a later step brings | keeps the edge open in `ingest/state.json`, and writes it when the record stands |
| takes the id of a new entity from `registry.mint` | refuses an id that belongs to another record |
| gives the words of the holder (`words`), the record of islam.museum (`im`), the descriptions of the sources (`raw`) | sets the flags, applies the hard block, the name guard and the odd facts, and refuses a raw description |

## The contracts

| Contract | Importer | State |
|---|---|---|
| [selected.md](selected.md) | `tools/ingest/selected.ts` | written, with its importer |
| [places.md](places.md) | `tools/ingest/places.ts` | written; the importer is work order E-01 (`docs/work-orders/`) |
| [im.md](im.md) | `tools/ingest/im.ts` | written; the importer is work order E-02 (`docs/work-orders/`) |
| [wikidata.md](wikidata.md) | `tools/ingest/wikidata.ts` | written; the importer is work order E-03 (`docs/work-orders/`) |
| [objects.md](objects.md) | `tools/ingest/objects.ts` | written; the importer is work order E-13 (`docs/work-orders/`) |
| [commons.md](commons.md) | `tools/ingest/commons.ts` | written; the importer is work order E-14 (`docs/work-orders/`) |
| [library.md](library.md) | `tools/ingest/library.ts` | written; the importer is work order E-10 (`docs/work-orders/`) |
| [inscriptions.md](inscriptions.md) | `tools/ingest/inscriptions.ts` | written; the importer is work order E-11 (`docs/work-orders/`) |
| [routes.md](routes.md) | `tools/ingest/routes.ts` | written; the importer is work order E-12 (`docs/work-orders/`) |
| [maps.md](maps.md) | the map tools of `tools/maps/`, and the moving map of the kit | written; the tools are work order E-09, the moving map E-15 (`docs/work-orders/`) |

A contract was written from the files of the harvest as they stood on 26 December 2026, and it says which numbers it read. The work order
of each builds the importer, with a trial on real data, and corrects the contract in the same pull request where the files prove it wrong.

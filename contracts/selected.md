# Contract: chosen records

Importer: `tools/ingest/selected.ts`. In `ingest/order.json`: `{ "name": "first-objects", "run": "selected", "stage": "objects", "list": "first" }`.

It makes a museum's first records. A person or a model chooses a small number of lines of the harvest and writes the fields
of each record. The importer checks what was written against the files, and passes it through the gate.

## 1. What it reads

- `ingest/selected/<list>.json` of the museum.
- The manifest lines that the list names, of any source and any kind: of the museum's own harvest (`raw` in `museum.json`), and of the folder that several
  museums share (`raw_shared`: its `manifests/` and `datasets/texts/harvest_manifest*.jsonl`; paths count from that folder). A path that both have is the museum's own. For a museum whose harvest has not started, the lines
  stand in `ingest/own-manifest.jsonl`, in the same shape. The files of these lines lie in the folder that `MUSEUM_OWN_RAW`
  names, else in `$MUSEUM_WORK/own`; they are never in git. One file has one line, in one of the two places.

## 2. The list

```json
{ "v": 1, "about": "what the list is", "by": "who chose and wrote it", "model": "the model, when one wrote it", "records": [] }
```

| Key of a record | Holds |
|---|---|
| `id` | `<class>/<slug>`, for good. It never changes, also when the label does |
| `kind`, `label`, `names`, `desc`, `tie`, `start`, `end`, `geo`, `geop`, `facts`, `stops`, `img`, `imp`, `flags`, `x` | as in `docs/engineering/02-architecture.md`, section 5. `x.frame` is the slug of the editorial frame. `desc` is the museum's own sentence |
| `own` | only for a shared subject whose home is another museum: the slug of that home, as `registry/subjects.json` says it (`"im"` for islam.museum). Then `tie` is required, because the page says why the subject stands here too. A list is refused when such a record lacks the key, when the key names another home, and when a subject of this museum's own, one without a home or one that the registry does not know has it. The words are the museum's own, so every rule for its voice holds for them. `museum shared` prints which records a museum owes |
| `file` | the `local_path` of the harvest file that the record came from. It is the line of the first source, and stricter than `line`: a file without a finished line stops the step, and a withdrawn one takes the whole record back. `loc` and `url` are those of the list: the address of a whole data file is no page of the record |
| `lic`, `note` | only when the line of `file` does not settle the licence (class `mixed`, or "public domain" without its reason): the class of this record's part, and the words of the line's `license_note` that say so, letter for letter. The two must agree by the rule for a whole line |
| `unfiled` | why a record names no file: it is the museum's own choice. Each run says how many records have neither a file nor a reason |
| `src` | the sources. A row with `line` (a path, or a list of paths) stands for these manifest lines; `loc` and `url` come from the line when the list gives none, `at` always does. A row without `line` names a place in a source that the museum has: `{ "id": "source/…", "loc": "p. 30" }` |
| `rel` | an edge `[predicate, id, { "s": 0 }]`, or a target that is known by name: `{ "rel", "name", "class", "start", "end", "desc", "ext": { "wikidata": { "id": "Q…", "line": "<path>" } }, "q": { "s": 0 } }` |
| `ext` | `{ "wikidata": { "id": "Q…", "line": "<path>" } }`: the file in which the identifier stands beside a name of the record |
| `credit`, `page` | of a picture, when its line has no `credit`, and when the page of the original is not `source_url` |

With two sources or more, every name, fact, edge, stop and date says which one it rests on (`s`), and the description, the
position, the identifiers and the tie have theirs in `x.s`: `{ "desc": 0, "ext": 0 }`. A list with a mistake is
refused as a whole, with every mistake named.

A record of the class `media` is a picture. The first row of its `src` names one line, that of its file. The list gives no
licence and no size: the class comes from the line, the size from the file. Its base is its id with the first hyphen as a
stroke (`media/met-546454` is `met/546454`), and `x.original` names the harvested file. The gate writes the hash of that file into `x.sha256`. The set is `selected-<list>`:
`schema/media-review/` must say that somebody looked at its pictures.

## 3. Rules

1. A row of `src` whose lines are all withdrawn, blocked or not finished is left out, with every statement that rests on it alone. A
   record without a row left is not made. A picture needs all its lines.
2. A target that is known by name is joined when an identifier joins it, which stands in a file of the harvest beside that name, or when the name, the years and the description
   agree. A place or a holder that has no years is therefore named by its id.
3. A new record that is one that the museum has already, by the same rule, is not written; the edges to it lead to that one.
4. An identifier that its file does not hold, or holds beside another name, is left out. A description in any of the identifier files is a raw one: it is
   never `desc`.
5. A picture is copied only when the class of its line and the engine's reading of the statement agree, and the statement does not speak of the metadata.
   Its longer side has 200 pixels or more.
6. The list is given as a whole in each run: a record that is taken out of it is removed, and its published address gets a row
   in the redirect table.

## 4. A worked example

The test museum has it: `fixture/ingest/`, with the files in `tests/fixtures/ingest/own/`. Everything in it is made up.

The manifest names a record of the holder (class `cc0`) and its picture:

```json
{"source":"test-collection","source_id":"T.7","local_path":"objects/cup.json","source_url":"https://collection.example/7","license_class":"cc0", …}
{"source":"test-collection","source_id":"T.7","local_path":"pictures/cup.png","license_class":"cc-by","credit":"Test Maker, Test Holder One", …}
```

The list (shortened):

```json
{"id":"object/test-cup","kind":"vessel","label":"Test Cup","desc":"A made-up clay cup that was found at a made-up ruin.",
 "start":{"y":240,"p":"circa","s":0},
 "rel":[["found_at","place/test-ruin-delta",{"s":0}],
        {"rel":"in_reign_of","name":"Test Ruler One","class":"person","start":{"y":200,"p":"circa"},"end":{"y":260},"desc":"A ruler of the first dynasty of the test museum","q":{"s":1}}],
 "facts":[{"k":"accession number","v":"T.7","s":0}],
 "ext":{"wikidata":{"id":"Q90000020","line":"wikidata/Q90000020.json"}},"img":["media/test-cup"],"x":{"s":{"desc":0,"ext":0}},
 "src":[{"id":"source/test-collection","line":"objects/cup.json"},{"id":"source/test-book","loc":"p. 30"}]}
```

The record that comes out has the source rows of the line, and the ruler is joined:

```json
{"id":"object/test-cup", …,"rel":[["found_at","place/test-ruin-delta",{"s":0}],["in_reign_of","person/test-ruler-one",{"s":1}]],
 "ext":{"wikidata":"Q90000020"},"img":["media/test-cup"],"x":{"s":{"desc":0,"ext":0}},
 "src":[{"id":"source/test-collection","loc":"T.7","url":"https://collection.example/7","at":"2026-12-26"},{"id":"source/test-book","loc":"p. 30"}],
 "prov":{"by":"ingest/selected-first","v":2}}
```

`ingest/reports/joins.md` says why:

> `object/test-cup`, in_reign_of: "Test Ruler One" is joined to `person/test-ruler-one`: years 200 to 260 and 200 to 260: they agree; descriptions: they share "dynasty", "first": they agree

When the harvest withdraws `objects/cup.json`, the cup keeps its Arabic name and its ruler, which the book gives, and loses the rest.

## 5. How to run it

```
museum ingest --plan
museum ingest --on 2026-12-27 --blocked-report ~/blocked.json
```

After an import with pictures, `museum check` fails until the pictures are derived and packed: the check `licences` asks for
every file in the index of the media. `node tools/media/derive.ts` finds the original by its manifest path, below the same raw folder, and
compares its hash with the ledger; `--raw <folder>` names another one. Then `tools/media/pack.ts`, `share.ts`, and `pack.ts --family cards`.

## 6. Its report

- `ingest/ledger/<source>.jsonl`: each line that was used, with the records that it gave something to.
- `ingest/reports/joins.md`: each name that was looked for, and what was compared.
- `ingest/reports/held.md`: what was left out, for a person: licences that disagree, files that are not finished, identifiers, refused descriptions, offices outside a life.
- `ingest/reports/missing.json`: for each class, how many records have no date, place, picture, licence or second source.
- `ingest/reports/withdrawn-<date>.md`: what was taken back.
- `ingest/reports/manifest.md`: what the manifests say, and what of it a person must decide. A plan writes it too.
- The file of `--blocked-report`: how many lines the content-safety rule held back, by the number of the entry. It names nothing and stays out of every repository.
  Without the option the counts are kept in `$MUSEUM_WORK/ingest/blocked.json`; the next run that names a file gives them all.

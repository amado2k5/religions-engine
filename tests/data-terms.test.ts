// The terms of the open data follow from the data sources of the records (site/lib/licence.ts).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dataFiles, dataSources, dataTermsLine, licenceOf, termsOf } from '../site/lib/licence.ts';
import { factsOnlyFaults, sourceFaults } from '../tools/check/records.ts';
import { withoutRows } from '../tools/ingest/lib/ledger.ts';
import type { Rec } from '../tools/ingest/lib/types.ts';
import type { R, Store } from '../site/lib/store.ts';

const licences = {
  cc0: { label: 'CC0 1.0', copy: true },
  'cc-by': { label: 'CC BY', copy: true, attribution: true },
  odbl: { label: 'ODbL 1.0', copy: true, attribution: true, share_alike: true },
  'cc-by-sa': { label: 'CC BY-SA', copy: true, attribution: true, share_alike: true },
  // A share-alike licence for which the data files have no rule.
  'other-share-alike': { label: 'Other share-alike', copy: true, attribution: true, share_alike: true },
  'link-only': { label: 'Link only', copy: false },
};

function store(records: Partial<R>[]): Store {
  const byId = new Map<string, R>();
  const byClass = new Map<string, R[]>();
  for (const r of records) {
    const full = { names: [], rel: [], facts: [], src: [], prov: { by: 'test', v: 1 }, label: r.id, url: `/${r.id}/`, ...r } as unknown as R;
    byId.set(full.id, full);
    const cls = full.id.split('/')[0];
    byClass.set(cls, [...(byClass.get(cls) ?? []), full]);
  }
  return { byId, byClass, schema: { licences } } as unknown as Store;
}

const src = (...ids: string[]) => ids.map((id) => ({ id, loc: '', url: '', at: '2026-12-24' }));
const SOURCES: Partial<R>[] = [
  { id: 'source/open-list', kind: 'dataset', lic: 'cc0' },
  // The exact licence that the museum has read wins over the name of the class.
  { id: 'source/credit-list', kind: 'dataset', lic: 'cc-by', x: { terms: 'CC BY 3.0' }, src: src('source/credit-list') },
  { id: 'source/street-map', kind: 'dataset', lic: 'odbl' },
  { id: 'source/a-book', kind: 'book', lic: 'link-only' },
];

test('a record has the terms of the strictest data source that it names', () => {
  const s = store([...SOURCES,
    { id: 'place/a', kind: 'village', src: src('source/open-list') },
    { id: 'place/b', kind: 'village', src: src('source/open-list', 'source/credit-list') },
    { id: 'place/c', kind: 'village', src: src('source/street-map') },
    { id: 'place/d', kind: 'village', src: src('source/credit-list', 'source/street-map') },
    { id: 'person/e', kind: 'person', src: src('source/a-book') },
  ]);
  const terms = (id: string) => termsOf(s, s.byId.get(id)!);
  assert.equal(terms('place/a'), 'cc0');
  assert.equal(terms('place/b'), 'by');
  assert.equal(terms('place/c'), 'odbl');
  assert.equal(terms('place/d'), 'odbl');
  // A book that a record cites is not a data source: the record of the museum stays CC0.
  assert.equal(terms('person/e'), 'cc0');
  assert.deepEqual(dataSources(s, s.byId.get('person/e')!), []);
  // The record that describes a source names itself as its source. It is the museum's own text.
  assert.equal(terms('source/credit-list'), 'cc0');
});

test('records under the ODbL are in a file of their own, and a file names the sources to credit', () => {
  const s = store([...SOURCES,
    { id: 'place/a', kind: 'village', src: src('source/open-list') },
    { id: 'place/b', kind: 'village', src: src('source/open-list', 'source/credit-list') },
    { id: 'place/c', kind: 'village', src: src('source/street-map') },
    { id: 'person/e', kind: 'person', src: src('source/a-book') },
  ]);
  const files = dataFiles(s);
  const of = (name: string) => files.find((f) => f.name === name)!;
  assert.deepEqual(files.map((f) => f.name), ['person.jsonl.gz', 'place.jsonl.gz', 'place.odbl-1.0.jsonl.gz', 'source.jsonl.gz']);
  assert.equal(of('person.jsonl.gz').licence, 'CC0 1.0');
  assert.deepEqual(of('person.jsonl.gz').credit, []);
  assert.equal(of('place.jsonl.gz').licence, 'CC BY 3.0');
  assert.deepEqual([...of('place.jsonl.gz').ids], ['place/a', 'place/b']);
  assert.deepEqual(of('place.jsonl.gz').credit.map((c) => [c.source.id, c.records]), [['source/credit-list', 1]]);
  assert.equal(of('place.odbl-1.0.jsonl.gz').licence, 'ODbL 1.0');
  assert.deepEqual([...of('place.odbl-1.0.jsonl.gz').ids], ['place/c']);
  assert.deepEqual(of('place.odbl-1.0.jsonl.gz').credit.map((c) => [c.source.id, c.records]), [['source/street-map', 1]]);
  // Every record is in exactly one file.
  const all = files.flatMap((f) => [...f.ids]);
  assert.equal(all.length, new Set(all).size);
  assert.equal(all.length, s.byId.size);
  assert.equal(dataTermsLine(s), 'Data: CC0; records from sources that ask for credit are CC BY; records from OpenStreetMap are ODbL.');
});

test('with open sources only, the line says CC0 and nothing more', () => {
  const s = store([SOURCES[0], { id: 'place/a', kind: 'village', src: src('source/open-list') }]);
  assert.equal(dataTermsLine(s), 'Data: CC0.');
  assert.deepEqual(dataFiles(s).map((f) => [f.name, f.licence]), [['place.jsonl.gz', 'CC0 1.0'], ['source.jsonl.gz', 'CC0 1.0']]);
});

test('a data source under a share-alike licence other than the ODbL and CC BY-SA stops the build', () => {
  const s = store([...SOURCES,
    { id: 'source/share-list', kind: 'dataset', lic: 'other-share-alike' },
    { id: 'place/f', kind: 'village', src: src('source/share-list') },
  ]);
  assert.throws(() => termsOf(s, s.byId.get('place/f')!), /share-alike licence/);
});

const EDITIONS: Partial<R>[] = [
  { id: 'source/edition-four', kind: 'dataset', lic: 'cc-by-sa', x: { terms: 'CC BY-SA 4.0' } },
  { id: 'source/edition-three', kind: 'dataset', lic: 'cc-by-sa', x: { terms: 'CC BY-SA 3.0' } },
];
const stone = (id: string, sources: string[], x: object = {}): Partial<R> => ({ id, kind: 'inscription', src: src(...sources), x: { text: [{ role: 'edition', lang: 'la', t: 'A', s: 0 }], ...x } });

test('a record with a text under CC BY-SA stands in a file of its own, and never in the file of the museum', () => {
  const s = store([...SOURCES, ...EDITIONS, { id: 'object/plain', kind: 'coin', src: src('source/open-list') },
    stone('object/a', ['source/edition-four', 'source/credit-list']), stone('object/b', ['source/edition-three'])]);
  assert.equal(termsOf(s, s.byId.get('object/a')!), 'by-sa');
  const files = dataFiles(s).filter((f) => f.cls === 'object');
  assert.deepEqual(files.map((f) => [f.name, f.terms, f.licence, [...f.ids]]), [
    ['object.jsonl.gz', 'cc0', 'CC0 1.0', ['object/plain']], ['object.cc-by-sa-3.0.jsonl.gz', 'by-sa', 'CC BY-SA 3.0', ['object/b']], ['object.cc-by-sa-4.0.jsonl.gz', 'by-sa', 'CC BY-SA 4.0', ['object/a']]]);
  // Every source that asks for credit is named, with its own licence.
  assert.deepEqual(files.slice(1).map((f) => f.credit.map((c) => c.source.id)), [['source/edition-three'], ['source/credit-list', 'source/edition-four']]);
  assert.equal(licenceOf(s, s.byId.get('source/edition-three')!)!.url, 'https://creativecommons.org/licenses/by-sa/3.0/');
});

test('the source of a text counts for the terms whatever its kind; a book that is cited for a fact does not', () => {
  const book = (id: string, lic: string, terms: string): Partial<R> => ({ id, kind: 'book', lic, x: { terms } });
  const s = store([...SOURCES, book('source/shared-book', 'cc-by-sa', 'CC BY-SA 4.0'), book('source/credit-book', 'cc-by', 'CC BY 4.0'),
    stone('object/a', ['source/open-list', 'source/shared-book'], { text: [{ role: 'edition', lang: 'la', t: 'A', s: 1 }] }),
    stone('object/b', ['source/open-list', 'source/shared-book'], { text: undefined, texts: [{ t: 'A', s: [0, 1] }] }),
    stone('object/c', ['source/open-list', 'source/credit-book'], { text: undefined, ds: 1 }),
    stone('object/d', ['source/open-list', 'source/shared-book'], { text: [{ role: 'edition', lang: 'la', t: 'A', s: 0 }] })]);
  assert.deepEqual(['a', 'b', 'c', 'd'].map((x) => termsOf(s, s.byId.get(`object/${x}`)!)), ['by-sa', 'by-sa', 'by', 'cc0']);
  const files = dataFiles(s).filter((f) => f.cls === 'object');
  assert.deepEqual(files.map((f) => [f.name, [...f.ids], f.credit.map((c) => c.source.id)]), [['object.jsonl.gz', ['object/c', 'object/d'], ['source/credit-book']], ['object.cc-by-sa-4.0.jsonl.gz', ['object/a', 'object/b'], ['source/shared-book']]]);
});

test('a record that takes facts alone from such a source stays in the file of the museum, whose licence does not change', () => {
  const s = store([...SOURCES, ...EDITIONS, { id: 'place/a', kind: 'village', src: src('source/open-list', 'source/edition-four'), x: { facts_only: ['source/edition-four'] } },
    { id: 'place/b', kind: 'village', src: src('source/street-map', 'source/edition-four'), x: { facts_only: ['source/edition-four'] } }]);
  assert.deepEqual(dataFiles(s).filter((f) => f.cls === 'place').map((f) => [f.name, f.licence, [...f.ids]]), [['place.jsonl.gz', 'CC0 1.0', ['place/a']], ['place.odbl-1.0.jsonl.gz', 'ODbL 1.0', ['place/b']]]);
  // The key frees no other licence: a source under the ODbL counts as before.
  const other = store([...SOURCES, { id: 'place/c', kind: 'village', src: src('source/street-map'), x: { facts_only: ['source/street-map'] } }]);
  assert.equal(termsOf(other, other.byId.get('place/c')!), 'odbl');
});

test('a text under CC BY-SA and data under the ODbL in one record stop the build, and both sources are named', () => {
  const s = store([...SOURCES, ...EDITIONS, stone('object/a', ['source/edition-four', 'source/street-map'])]);
  assert.throws(() => termsOf(s, s.byId.get('object/a')!), /source\/edition-four is under CC BY-SA and source\/street-map under the ODbL/);
});

test('x.facts_only is false when a text of the record rests on that source', () => {
  const lic = (id: string) => ({ 'source/e': 'cc-by-sa', 'source/o': 'cc0' })[id];
  const rec = (x: object, more: object = {}) => ({ id: 'object/a', kind: 'inscription', label: 'A', src: [{ id: 'source/o' }, { id: 'source/e' }], prov: { by: 't', v: 1 }, x, ...more }) as Rec;
  const only = { facts_only: ['source/e'] };
  assert.deepEqual(factsOnlyFaults(rec({}), lic), []);
  assert.deepEqual(factsOnlyFaults(rec({ ...only, text: [{ t: 'A', s: 0 }], s: { desc: 0 } }, { desc: 'A' }), lic), []);
  for (const [r, says] of [
    [rec({ ...only, text: [{ t: 'A', s: 0 }, { t: 'B', s: 1 }] }), /x\.text\[1\] rests on source\/e/], [rec({ ...only, texts: [{ t: 'B', s: 1 }] }), /x\.texts\[0\]/],
    [rec({ ...only, ds: 1 }, { desc: 'A' }), /x\.ds/], [rec({ ...only, s: { desc: [0, 1] } }, { desc: 'A' }), /the description rests on/],
    [rec({ facts_only: ['source/o'] }), /not under CC BY-SA/], [rec({ facts_only: ['source/x'] }), /no source of the record/], [rec({ facts_only: 'source/e' }), /a list of ids/],
  ] as const) assert.match(factsOnlyFaults(r, lic).join('\n'), says);
  // Every text of a stone says its own source, and goes with it.
  const two = rec({ text: [{ t: 'A', s: 0 }, { t: 'B' }] });
  assert.match(sourceFaults(two, new Set(['source/o', 'source/e'])).join(), /the text x\.text\[1\] names no source/);
  assert.deepEqual(withoutRows(rec({ text: [{ t: 'A', s: 0 }, { t: 'B', s: 1 }] }), new Set([0]))!.x, { text: [{ t: 'B', s: 0 }] });
});

test('the line of the terms is true for every combination, and is built from parts', () => {
  const kinds = { by: { id: 'place/by', kind: 'village', src: src('source/credit-list') }, 'by-sa': stone('object/sa', ['source/edition-four']), odbl: { id: 'place/od', kind: 'village', src: src('source/street-map') } } as Record<string, Partial<R>>;
  const says = { by: 'records from sources that ask for credit are CC BY', 'by-sa': 'records with texts from sources under CC BY-SA are CC BY-SA', odbl: 'records from OpenStreetMap are ODbL' } as Record<string, string>;
  const all = Object.keys(kinds);
  for (let n = 0; n < 8; n++) {
    const on = all.filter((_, i) => n & (1 << i));
    assert.equal(dataTermsLine(store([...SOURCES, ...EDITIONS, ...on.map((k) => kinds[k]!)])), `${['Data: CC0', ...on.map((k) => says[k])].join('; ')}.`);
  }
});

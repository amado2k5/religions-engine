// The terms of the open data follow from the data sources of the records (site/lib/licence.ts).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { wordsOf } from '../tools/ingest/lib/words-of.ts';
import { creditedText, dataFiles, dataSources, dataTermsLine, licenceOf, termsOf } from '../site/lib/licence.ts';
import { factsOnlyFaults, sourceFaults, versionFaults } from '../tools/check/records.ts';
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

test('ours: a sentence of `said` and a long date of `dated` are words of their source (docs/decisions.md, S38 and S46)', () => {
  const rec = (more: object) => ({ id: 'feast/a', src: [{ id: 'source/o' }, { id: 'source/e' }], ...more }) as Parameters<typeof wordsOf>[0];
  assert.deepEqual(wordsOf(rec({ said: [{ k: 'told', t: 'The sea opened.', s: 1 }] })), [{ what: 'the sentence in "said" (told)', sources: ['source/e'] }]);
  assert.deepEqual(wordsOf(rec({ dated: [{ k: 'on', cal: 'hebrew', t: '3 Tishri 5787', s: 1 }] })), []);
  assert.equal(wordsOf(rec({ dated: [{ k: 'on', cal: 'hebrew', t: 'on the third day after the new moon that follows the harvest in the year of the king', s: 1 }] })).length, 1);
});

test('x.facts_only is proved for every field and every fact', () => {
  const lic = (id: string) => ({ 'source/e': 'cc-by-sa', 'source/o': 'cc0' })[id];
  const rec = (x: object, more: object = {}, note?: string) => ({ id: 'object/a', kind: 'inscription', label: 'A', src: [{ id: 'source/o' }, { id: 'source/e', ...(note ? { note } : {}) }], prov: { by: 't', v: 1 }, x: { facts_only: ['source/e'], ...x }, ...more }) as Rec;
  const fact = (k: string, v: string | number, s = 1) => ({ facts: [{ k, v, s }] });
  const long = 'the stone was found in two pieces beside the gate of the lower town and was brought to the museum';
  for (const [r, words] of [
    [rec({}, fact('translation', 'To the god')), /the fact "translation" rests on source\/e/], [rec({ summary: 'A stone.', s: { summary: 1 } }), /x\.summary/], [rec({ summary: 'A stone {cite:e p.3}.' }), /x\.summary/],
    [rec({ chapter_lines: { rome: 'A line.' }, s: { chapter_lines: { rome: 1 } } }), /the line of rome/], [rec({ s: { tie: 1 } }, { tie: 'Found here.' }), /the line "tie"/], [rec({}, {}, 'The stone was reused.'), /the note of the source/],
    // A field that nobody thought of, a fact with a long text, and a text without a number are closed too.
    [rec({}, fact('remark', 'Reused')), /the fact "remark"/], [rec({}, fact('material', long)), /the fact "material"/], [rec({ commentary: long }), /x\.commentary/], [rec({ summary: 'A stone.' }), /x\.summary/],
    [rec({}, { rel: [['found_at', 'place/a', { s: 1, note: 'Near the gate.' }]] }), /"note" of the edge/], [rec({}, { start: { y: 200, note: 'Dated by the letters.', s: 1 } }), /the note of the date/],
    [rec({}, { names: [{ t: 'Epitaph of Zoilos', lang: 'en', type: 'title', s: 1 }] }), /the name/],
  ] as const) assert.match(factsOnlyFaults(r, lic).join('\n'), words);
  // Bare facts pass, and so do words of the other source.
  for (const r of [rec({}, fact('height', 28)), rec({}, fact('height', 'about 28 m')), rec({}, fact('place of finding', 'Palmyra, near the theatre')), rec({}, fact('translation', 'To the god', 0)),
    rec({}, { names: [{ t: 'Tadmur', lang: 'ar', s: 1 }], geo: [34.5, 38.2], ext: { edh: 'HD044000' }, start: { y: 907, p: 'circa', note: '829 Śaka, which is 907 or 908', s: 1 }, rel: [['found_at', 'place/a', { s: 1 }]] })]) assert.deepEqual(factsOnlyFaults(r, lic), []);
});

test('words that a tool copied from a book under CC BY-SA take the record out of the file of the museum', () => {
  const book: Partial<R> = { id: 'source/shared-book', kind: 'book', lic: 'cc-by-sa', x: { terms: 'CC BY-SA 4.0' } };
  const rec = (id: string, more: object, model?: string): Partial<R> => ({ id, kind: 'village', src: src('source/open-list', 'source/shared-book'), prov: { by: 'ingest/test', v: 1, ...(model ? { model } : {}) }, ...more });
  const s = store([...SOURCES, book, rec('place/desc', { desc: 'A village.', x: { s: { desc: 1 } } }), rec('place/fact', { facts: [{ k: 'translation', v: 'To the god', s: 1 }] }),
    rec('place/bare', { facts: [{ k: 'population', v: 900, s: 1 }] }), rec('place/only', { facts: [{ k: 'remark', v: 'Old', s: 1 }], x: { facts_only: ['source/shared-book'] } }),
    // The museum's own sentence, which rests on the book: x.ds would say that it is copied.
    rec('place/own', { desc: 'A village.', x: { s: { desc: 1 } } }, 'A model'), rec('place/copied', { desc: 'A village.', x: { ds: 1 } }, 'A model')]);
  assert.deepEqual(['desc', 'fact', 'bare', 'own', 'copied'].map((x) => termsOf(s, s.byId.get(`place/${x}`)!)), ['by-sa', 'by-sa', 'cc0', 'cc0', 'by-sa']);
});

test('a source under CC BY-SA without its version is a fault as soon as a record stands under it, and no page of a version is shown', () => {
  const sources = new Map([['source/bare', { id: 'source/bare', kind: 'dataset', lic: 'cc-by-sa' }], ['source/four', { id: 'source/four', kind: 'dataset', lic: 'cc-by-sa', x: { terms: 'CC BY-SA 4.0' } }]]) as unknown as Map<string, Rec>;
  const rec = (id: string, x: object = {}) => ({ id: 'object/a', kind: 'coin', label: 'A', src: [{ id }], prov: { by: 't', v: 1 }, x }) as Rec;
  assert.match(versionFaults(rec('source/bare'), sources).join(), /source\/bare, CC BY-SA, and x\.terms of that source does not say which version/);
  assert.deepEqual(versionFaults(rec('source/bare', { facts_only: ['source/bare'] }), sources), []);
  assert.deepEqual(versionFaults(rec('source/four'), sources), []);
  const s = store([{ id: 'source/bare', kind: 'dataset', lic: 'cc-by-sa' }, { id: 'source/de', kind: 'dataset', lic: 'cc-by-sa', x: { terms: 'CC BY-SA 3.0 DE' } }, { id: 'source/xx', kind: 'dataset', lic: 'cc-by-sa', x: { terms: 'CC BY-SA 3.0 XX' } }]);
  assert.deepEqual(['bare', 'de', 'xx'].map((x) => licenceOf(s, s.byId.get(`source/${x}`)!)), [{ label: 'CC BY-SA' }, { label: 'CC BY-SA 3.0 DE', url: 'https://creativecommons.org/licenses/by-sa/3.0/de/' }, { label: 'CC BY-SA 3.0 XX', url: undefined }]);
});

test('a file with descriptions of islam.museum says their licence, and a record that the museum wrote itself does not count', () => {
  const im = (id: string, by: string): Partial<R> => ({ id, kind: 'person', own: 'im', desc: 'A poet.', src: src('source/open-list'), prov: { by, v: 1 } });
  const s = store([SOURCES[0], im('person/a', 'ingest/im'), im('work/b', 'ingest/selected-first')]);
  assert.deepEqual(dataFiles(s).map((f) => [f.name, f.licence]), [['person.jsonl.gz', 'CC0 1.0; the descriptions and summaries of islam.museum in it: CC BY-SA 4.0'], ['source.jsonl.gz', 'CC0 1.0'], ['work.jsonl.gz', 'CC0 1.0']]);
  assert.equal(dataTermsLine(s), 'Data: CC0; descriptions and summaries copied from islam.museum are CC BY-SA 4.0.');
});

test('a copied description that asks for credit is known, so that rows and data for search engines leave it out', () => {
  const s = store([...SOURCES, ...EDITIONS, { id: 'object/a', kind: 'coin', src: src('source/open-list', 'source/edition-four'), x: { ds: 1 } }, { id: 'object/b', kind: 'coin', src: src('source/open-list'), x: { ds: 0 } }, { id: 'object/c', kind: 'coin', src: src('source/edition-four') }]);
  assert.deepEqual(['a', 'b', 'c'].map((x) => creditedText(s, s.byId.get(`object/${x}`)!)), [true, false, false]);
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

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test, type TestContext } from 'node:test';
import { Harvest } from '../tools/ingest/lib/harvest.ts';
import { classify, wdLabels, type WdEntity } from '../tools/ingest/lib/wd.ts';
import { gzipSync } from 'node:zlib';
import { compactItem, QUALIFIERS, writeCompact, type RawItem } from '../tools/ingest/wikidata-compact.ts';
import { item, LANGUAGES, PART, packed, place, T } from './lib/wikidata.ts';

/** A harvest of part files in a folder of its own. */
function harvest(t: TestContext, parts: Record<string, readonly RawItem[]>, change: (line: Record<string, unknown>) => object = (l) => l) {
  const dir = mkdtempSync(join(tmpdir(), 'compact-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const raw = join(dir, 'raw');
  mkdirSync(join(raw, 'manifests'), { recursive: true });
  const lines = Object.entries(parts).map(([path, items]) => {
    const bytes = packed(items);
    mkdirSync(dirname(join(raw, path)), { recursive: true });
    writeFileSync(join(raw, path), bytes);
    return JSON.stringify(change({ source: 'wikidata', source_id: path, local_path: path, source_url: 'https://www.wikidata.org/', license: 'CC0 1.0 (Wikidata)', license_class: 'cc0', sha256: createHash('sha256').update(bytes).digest('hex'), file_size_bytes: bytes.length, timestamp_utc: '2026-12-26T10:00:00Z', kind: 'entities' }));
  });
  writeFileSync(join(raw, 'manifests', 'harvest_manifest-wikidata.jsonl'), lines.join('\n') + '\n');
  const work = join(dir, 'work'), said: string[] = [];
  const run = () => writeCompact({ harvest: new Harvest(raw, join(dir, 'none')), work, languages: LANGUAGES, say: (s) => said.push(s) });
  const rows = () => readFileSync(join(work, 'wd', 'compact.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as WdEntity);
  return { raw, work, said, run, rows, bytes: () => ['compact.jsonl', 'compact.meta.json'].map((f) => createHash('sha256').update(readFileSync(join(work, 'wd', f))).digest('hex')) };
}
const EXTRA = 'wikidata/entities-extra/part-00000.jsonl.gz';

test('two runs on the same parts give the same bytes, and the meta file says what they were made of', (t) => {
  const h = harvest(t, { [PART]: [place(1, T.town, 'Test Port')] });
  const meta = h.run(), first = h.bytes();
  h.run();
  assert.deepEqual(h.bytes(), first);
  assert.deepEqual([meta.items, meta.quals, meta.name_languages, meta.parts.map((p) => p.path)], [1, [...QUALIFIERS], LANGUAGES, [PART]]);
  assert.match(meta.parts[0]!.sha256, /^[0-9a-f]{64}$/);
});

test('an item in two files is taken from the one that is newer, whichever comes first', (t) => {
  const old = { modified: '2026-01-01T00:00:00Z' }, now = { modified: '2026-06-01T00:00:00Z' };
  const h = harvest(t, { [PART]: [place(1, T.town, 'Old', old), place(2, T.town, 'New', now), place(3, T.town, 'Alone')], [EXTRA]: [place(1, T.town, 'New', now), place(2, T.town, 'Old', old)] });
  assert.equal(h.run().items, 3);
  assert.deepEqual(h.rows().map((e) => [e.q, e.en, e.f]).sort(), [['Q90000001', 'New', EXTRA], ['Q90000002', 'New', PART], ['Q90000003', 'Alone', PART]]);
});

test('a part that is withdrawn, not finished or not that of its line is passed over', (t) => {
  const parts = { [PART]: [place(1, T.town, 'One')], [EXTRA]: [place(2, T.town, 'Two')] };
  const wrong = harvest(t, parts, (l) => (l.local_path === EXTRA ? { ...l, sha256: '0'.repeat(64) } : l));
  assert.deepEqual([wrong.run().parts.map((p) => p.path), wrong.rows().map((e) => e.en)], [[PART], ['One']]);
  assert.match(wrong.said.join(), /passed over/);
  const short = harvest(t, parts, (l) => (l.local_path === EXTRA ? { ...l, file_size_bytes: 1 } : l));
  assert.equal(short.run().parts.length, 1);
  assert.match(short.said.join(), /not finished/);
  const gone = harvest(t, parts, (l) => (l.local_path === EXTRA ? { ...l, license_class: 'withdrawn', withdrawn: true, reason: 'closed' } : l));
  assert.equal(gone.run().parts.length, 1);
});

test('only the languages of the museum are written down, and "mul" beside them', () => {
  const e = compactItem(place(1, T.town, 'Test', { l: { mul: 'Test', ar: 'اختبار', zz: 'Tost' }, al: { zz: ['Tist'], mul: ['Tast'], fr: ['Teste'] } }), PART, LANGUAGES);
  assert.deepEqual([e.l, e.al], [{ mul: 'Test', en: 'Test', ar: 'اختبار' }, { mul: ['Tast'], fr: ['Teste'] }]);
  assert.ok(!JSON.stringify(e).includes('Tost') && !JSON.stringify(e).includes('Tist'));
});

test('a statement of the rank deprecated is dropped, and a normal one beside a preferred one is marked and comes after it', () => {
  const e = compactItem(place(1, T.town, 'Test', { c: { P131: ['Q90000002', ['Q90000003', { rank: 'preferred' }], ['Q90000004', { rank: 'deprecated' }]] } }), PART, LANGUAGES);
  assert.deepEqual(e.c.P131, ['Q90000003', { v: 'Q90000002', n: 1 }]);
});

test('positions: five decimals, none off the Earth, and the mark of a coarse one', () => {
  const e = compactItem(place(1, T.town, 'Test', { c: { P625: [[1.1234567, 2.5], [[3.5, 4.5], { precision: 0.1 }], [[5.5, 6.5], { globe: 'http://www.wikidata.org/entity/Q405' }]] } }), PART, LANGUAGES);
  assert.deepEqual(e.c.P625, [[1.12346, 2.5], { v: [3.5, 4.5], pr: 0.1 }]);
});

test('a height has its unit, and the mark of a source that is more than a Wikipedia', () => {
  const e = compactItem(place(1, T.town, 'Test', { c: { P2044: [[10, { unit: 'Q11573', refs: ['P143'] }], [20, { unit: 'Q11573', refs: ['P248'] }], [30, { refs: ['P143', 'P813'] }]] } }), PART, LANGUAGES);
  assert.deepEqual(e.c.P2044, [{ v: 10, u: 'Q11573' }, { v: 20, u: 'Q11573', r: 1 }, 30]);
});

test('the qualifiers of the list are kept, others not, and an end that nobody knows is an end', () => {
  const e = compactItem(place(1, T.town, 'Test', { c: { P131: [['Q90000002', { q: { P582: 'unknown', P1234: 'Q90000005' } }], ['Q90000003', { q: { P580: { t: '+1990-00-00' } } }]] } }), PART, LANGUAGES);
  assert.deepEqual(e.c.P131, [{ v: 'Q90000002', q: { P582: { some: 1 } } }, { v: 'Q90000003', q: { P580: { t: '+1990-00-00', p: 9 } } }]);
});

test('only Wikipedias are counted, and a property that nobody reads is not kept', () => {
  const raw = place(1, T.town, 'Test', { wikis: 3, en: 'Test', c: { P9999: ['Q90000002'] } });
  raw.sitelinks!.commonswiki = { title: 'Category:Test' }; raw.sitelinks!.enwikiquote = { title: 'Test' }; raw.sitelinks!.wikidatawiki = { title: 'Test' };
  const e = compactItem(raw, PART, LANGUAGES);
  assert.deepEqual([e.nsl, e.sl.commons, e.c.P9999], [4, 'Category:Test', undefined]);
});

test('the labels are those of the compact file, with the fetched ones on top where the folder is there', (t) => {
  const h = harvest(t, { [PART]: [place(1, T.town, 'Test One'), place(2, T.town, 'Test Two')] });
  h.run();
  const plain = wdLabels(h.raw, h.work);
  assert.deepEqual([plain.size, plain.get('Q90000001')?.en, plain.get('Q90000001')?.P31], [2, 'Test One', [T.town]]);
  mkdirSync(join(h.raw, 'wikidata', 'labels'), { recursive: true });
  writeFileSync(join(h.raw, 'wikidata', 'labels', 'part-00000.jsonl.gz'), gzipSync('{"q":"Q90000003","en":"Test Three"}\n{"q":"Q90000002","en":"Test Second"}\n'));
  const more = wdLabels(h.raw, h.work);
  assert.deepEqual([more.get('Q90000003')?.en, more.get('Q90000002')?.en, more.get('Q90000001')?.en], ['Test Three', 'Test Second', 'Test One']);
});

test('"protected area" gives the class only when the table knows no other type of the item', () => {
  const of = (...types: string[]) => classify(compactItem(item('Q90000001', { l: { en: 'Test' }, c: { P31: types } }), PART, LANGUAGES));
  assert.deepEqual(of(T.guarded, T.mosque), { cls: 'monument', kind: 'mosque' });
  assert.deepEqual(of(T.guarded, 'Q90000999'), { cls: 'place', kind: 'protected-area' });
});

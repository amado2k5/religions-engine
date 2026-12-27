// The words of a passage are the words of its edition, the days of a feast come from a table that was tested, and a sentence of belief has the one who says it.
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fromInside, recordView } from '../../site/kit/views.ts';
import { reader } from '../../site/reference/record.ts';
import { load } from '../../site/lib/store.ts';
import { feastFaults, saidFaults } from '../../tools/check/faith.ts';
import { compareTexts, importTexts, versionOf } from '../../tools/ingest/passages.ts';
import { ENGINE } from '../../tools/lib/config.mjs';
import { feastTables, isDay, tableFaults, type FeastTable } from '../../tools/lib/feast-days.ts';
import { hashOf, storedTexts, textFaults, together, type Stored } from '../../tools/lib/passages.ts';

const HARVEST = join(ENGINE, 'tests/fixtures/harvest');
const FIXTURE = join(ENGINE, 'fixture');
const raw = () => JSON.parse(readFileSync(join(HARVEST, 'verse.json'), 'utf8'));
const yes = () => true;
const store = load();
const view = (id: string) => recordView(store, store.byId.get(id)!, { classIndex: {} });
const stored = (): Stored => structuredClone(storedTexts(FIXTURE).find((s) => s.dir === 'test-verse')!);

test('the store holds the letters of the harvest: two spaces, vowel signs and their order stay as they are', () => {
  assert.deepEqual(compareTexts(HARVEST, FIXTURE), []);
  const s = stored();
  assert.equal(s.versions.find((v) => v.id === 'en-1900')!.lines[0]![1], 'First  made-up line, with two spaces.');
  const he = s.versions.find((v) => v.id === 'he-letters')!.lines[1]![1];
  assert.equal(he, raw().versions[0].lines[1][1]);
  assert.notEqual(he, he.normalize('NFC'), 'the sample has an order of signs that a normalising tool would change');
});

test('one changed letter is found twice: by the hash, and against the harvest', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'texts-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  cpSync(join(FIXTURE, 'ingest/texts.json'), join(root, 'ingest/texts.json'), { recursive: true });
  importTexts(HARVEST, root);
  assert.deepEqual(compareTexts(HARVEST, root), []);
  const f = join(root, 'texts/test-verse/en-1900.json');
  const v = JSON.parse(readFileSync(f, 'utf8'));
  v.lines[1][1] = 'Second made-up line!';
  writeFileSync(f, JSON.stringify(v));
  assert.match(compareTexts(HARVEST, root).join(), /en-1900: 1:2 differs from the harvest/);
  assert.match(textFaults(storedTexts(root)[0]!, yes, yes).join(), /not the ones that were imported/);
  // Somebody who also writes a new hash is still found by the harvest.
  v.hash = hashOf(v.lines);
  writeFileSync(f, JSON.stringify(v));
  assert.deepEqual(textFaults(storedTexts(root)[0]!, yes, yes), []);
  assert.equal(compareTexts(HARVEST, root).length, 1);
});

test('a part of a file is taken by its references, and a reference that is not there stops the import', () => {
  const pick = { id: 'x', version: 0, lic: 'pd', source: 'source/a' };
  assert.deepEqual(versionOf(raw(), 'f', { ...pick, from: '1:2', to: '1:2' }).lines.map((l) => l[0]), ['1:2']);
  assert.throws(() => versionOf(raw(), 'f', { ...pick, from: '9:9' }), /no passage 9:9/);
  assert.throws(() => versionOf(raw(), 'f', { ...pick, version: 7 }), /no version 7/);
});

test('a version without its edition, translator, licence, source or address is refused', () => {
  const of = (change: (s: Stored) => void, known = yes as (id: string) => boolean, copies = yes as (l: string) => boolean) => { const s = stored(); change(s); return textFaults(s, known, copies).join('; '); };
  assert.equal(of(() => {}), '');
  const v = (s: Stored) => s.versions[0]!;
  assert.match(of((s) => { v(s).edition = ' '; }), /no edition/);
  assert.match(of((s) => { v(s).translator = ''; }), /"translator" must be a name, or null/);
  assert.match(of((s) => { v(s).terms = ''; }), /"terms"/);
  assert.match(of((s) => { v(s).url = 'http://x'; }), /no address/);
  assert.match(of(() => {}, yes, () => false), /does not allow copying/);
  assert.match(of(() => {}, () => false), /no record passage\/test-verse.*must be a source record/);
  assert.match(of((s) => { v(s).lines.push(v(s).lines[0]!); }), /stands twice/);
  assert.match(of((s) => { s.text.versions.pop(); }), /must name each version file once/);
});

test('two versions are lit together only where the store says why, and who states it', () => {
  const s = stored();
  assert.ok(together(s.text, 'he-letters', 'en-1900'));
  assert.ok(!together(s.text, 'en-1900', 'en-parallel'));
  s.text.aligned = [{ versions: ['en-1900', 'en-parallel'], why: '', source: '' }];
  const said = textFaults(s, yes, yes).join('; ');
  for (const re of [/"why" must say/, /"source" must be/, /share no reference/]) assert.match(said, re);
  const html = (reader(view('passage/test-verse')) as { s: string }).s;
  assert.deepEqual([...html.matchAll(/data-version="([^"]+)" data-align="([^"]+)"/g)].map((m) => [m[1], m[2]]), [['he-letters', 'ref'], ['en-1900', 'ref'], ['en-parallel', 'none']]);
  assert.match(html, /lang="he" dir="rtl"/);
  assert.match(html, /Translated by A\. Tester\./);
});

test('a table of feast days says its rule, its source, its maker and its test', () => {
  const table = (): FeastTable => structuredClone(feastTables(FIXTURE)[0]!);
  const of = (change: (t: FeastTable) => void, known = yes as (id: string) => boolean) => { const t = table(); change(t); return tableFaults(t, known, { hebrew: 1 }).join('; '); };
  assert.equal(of(() => {}), '');
  assert.match(of((t) => { t.rule = ''; }), /"rule" is missing/);
  assert.match(of((t) => { t.tested = []; }), /an untested table is not shown/);
  assert.match(of((t) => { t.maker.name = ''; }), /who computed the days/);
  assert.match(of((t) => { t.calendar = 'lunar'; }), /not in schema\/calendars/);
  assert.match(of((t) => { t.days[0]!.on = '2027-02-30'; }), /is no day/);
  assert.match(of((t) => { delete t.days[1]!.for; }), /say for whom/);
  assert.match(of(() => {}, (id) => !id.startsWith('tradition/')), /no record tradition\/test-upper-house/);
  assert.ok(isDay('2028-02-29') && !isDay('2027-02-29') && !isDay('27-1-1'));
  const [shown] = view('feast/test-lantern-day').feastDays;
  assert.deepEqual(shown!.days.map((d) => [d.on, d.by?.id]), [['2027-03-01', undefined], ['2027-03-02', 'tradition/test-upper-house']]);
});

test('a record states no day of a feast itself', () => {
  assert.deepEqual(feastFaults({ id: 'feast/x', start: { y: 1200 } }), []);
  assert.match(feastFaults({ id: 'feast/x', start: { y: 2027, m: 4, d: 22, p: 'day' } }).join(), /come from a table/);
});

test('a sentence of belief has an owner and a source, and the museum does not say it itself', () => {
  const of = (said: unknown, desc?: string) => saidFaults({ id: 'feast/x', said, desc } as never, (id) => id === 'tradition/a').join('; ');
  assert.equal(of([{ k: 'told', by: 'tradition/a', t: 'x', s: 0 }, { k: 'found', t: 'y', s: 1 }]), '');
  assert.match(of([{ k: 'taught', t: 'x', s: 0 }]), /belongs to someone/);
  assert.match(of([{ k: 'told', by: 'tradition/b', t: 'x', s: 0 }]), /no record tradition\/b/);
  assert.match(of([{ k: 'found', t: 'x' }]), /name its source itself/);
  assert.match(of(undefined, 'A feast of the miraculous oil.'), /"miraculous" in the museum's own voice/);
  assert.equal(of(undefined, 'A fast in Holy Week.'), '');
});

test('a page without a source from inside its tradition is known, so that it can say so', () => {
  const r = (cls: string, id: string) => ({ cls, src: [{ id }] }) as never;
  const s = { byId: new Map([['source/in', { x: { inside: ['tradition/a'] } }], ['source/out', {}]]) } as never;
  assert.equal(fromInside(s, r('feast', 'source/in')), true);
  assert.equal(fromInside(s, r('feast', 'source/out')), false);
  assert.equal(fromInside(s, r('place', 'source/out')), true);
  assert.equal(view('tradition/test-lower-house').listed, true);
  assert.equal(view('practice/test-evening-walk').listed, false);
});

// The museum's own words that the gate puts on the records: the alt texts, the records of the units, and their lines for each age.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { sourceFaults } from '../tools/check/records.ts';
import { recordVoice, voiceFaults, type OwnVoice } from '../tools/check/own-voice.ts';
import { altFaults, dressed, frameFaults, LINE_NOTE, lineFaults, missingRows, openWords, undressed, type Around, type OwnWords } from '../tools/ingest/lib/own-words.ts';
import type { Rec } from '../tools/ingest/lib/types.ts';
import { schema } from '../tools/lib/schema.ts';
import { holdings, proposals, recordFaults, type AdminList } from '../tools/lib/units.ts';
import { applyFloor, hasPage } from '../site/lib/floor.ts';
import { altOf } from '../site/lib/labels.ts';
import type { R, Store } from '../site/lib/store.ts';
import { BLOCKED, findBlocked } from '../tools/safety/blocked.ts';
import { ENGINE, TestMuseum } from './lib/ingest-museum.ts';

const list = schema<OwnVoice>('own-voice');
const ONE = 'period/test-chapter-one';
const TWO = 'period/test-chapter-two';
const admin: AdminList = { unit_key: 'unit', units: [{ unit: 'tn', kind: 'province', name: 'North', record: 'place/north' }, { unit: 'ts', kind: 'province', name: 'South' }], levels: [{ kind: 'province', words: ['Province'] }] };
const place = (id: string, more: Partial<Rec> = {}): Rec => ({ id: `place/${id}`, kind: 'province', label: id, src: [{ id: 'source/a', loc: '1' }], prov: { by: 'test', v: 1 }, ...more });
const own = (more: Partial<OwnWords> = {}): OwnWords => ({ alt: new Map(), admin, lines: new Map(), frames: new Map(), read: new Set(), ...more });
const around: Around = { source: () => true, held: { of: () => [] } };
const saysOf = (words: OwnWords, get: (id: string) => Rec | undefined): string[] => missingRows(words, get).map((r) => `${r.file}: ${r.row}`);
const lines = (o: Record<string, Record<string, object>>) => new Map(Object.entries(o).map(([u, of]) => [u, new Map(Object.entries(of))])) as OwnWords['lines'];

test('a row of alt.json: an id, the title of the file, and 20 to 160 signs in the voice of the museum', () => {
  const text = 'A made-up cup on a grey table, seen from the side';
  assert.deepEqual(altFaults([['media/a', 'Title', text]], list), []);
  for (const [rows, says] of [
    [{}, /a list of rows/], [[['media/a', 'Title']], /row 1 is not/], [[['object/a', 'Title', text]], /no id of a picture/], [[['media/a', 'T', text], ['media/a', 'T', text]], /two rows/],
    [[['media/a', ' ', text]], /title of the file/], [[['media/a', 'T', 'x'.repeat(19)]], /19 signs/], [[['media/a', 'T', 'x'.repeat(161)]], /161 signs/], [[['media/a', 'T', `${text}\nmore`]], /one line/],
    [[['media/a', 'T', `${text}, ${list.feeling[0]}`]], /own voice/],
  ] as const) assert.match(altFaults(rows, list).join('\n'), says);
  for (const n of [20, 160]) assert.deepEqual(altFaults([['media/a', 'T', 'x'.repeat(n)]], list), [], String(n));
});

test('a text that names a listed organisation is refused by the number of the entry alone', () => {
  // Built from the list itself, so that no name stands in this file.
  const term = BLOCKED.map((b) => b.label).find((name) => findBlocked(name).length)!;
  const faults = altFaults([['media/a', 'T', `A made-up line that names ${term} in it`]], list).join('\n');
  assert.ok(/entry \d+/.test(faults));
  assert.ok(!faults.includes(term));
});

test('the alt text of the museum stands before the words of the holder, and goes when its row goes', () => {
  const m = { ...place('x'), id: 'media/a', kind: 'photograph', label: 'IMG 1234' };
  const words = own({ alt: new Map([['media/a', { title: 'IMG 1234', alt: 'A made-up cup on a grey table' }]]) });
  const now = dressed(m, words, around);
  assert.equal(now.x?.alt, 'A made-up cup on a grey table');
  assert.equal(now.label, 'IMG 1234');
  assert.equal(altOf(now), 'A made-up cup on a grey table');
  assert.equal(altOf(m), 'IMG 1234');
  assert.deepEqual(dressed(now, words, around), now);
  assert.deepEqual(dressed(now, own(), around), m);
  assert.throws(() => dressed({ ...m, label: 'IMG 1235' }, words, around), /is it the right picture/);
  assert.equal(saysOf(words, () => undefined)[0], 'ingest/alt.json: there is no picture media/a');
  // The check of the voice reads it on the record too.
  assert.equal(voiceFaults(recordVoice({ ...now, x: { alt: `A cup, ${list.feeling[0]}` } }, 'f'), list).length, 1);
});

test('the list of the units names the record of a unit: one record for one unit, a place, of the same kind', () => {
  assert.deepEqual(recordFaults(admin), []);
  const with_ = (record: string) => ({ ...admin, units: [admin.units![0]!, { ...admin.units![1]!, record }] });
  assert.match(recordFaults(with_('place/north')).join(), /name one record/);
  assert.match(recordFaults(with_('area/south')).join(), /id of a place record/);
  assert.equal(dressed(place('north'), own(), around).x?.unit, 'tn');
  assert.throws(() => dressed(place('north', { kind: 'town' }), own(), around), /is a province, and its record place\/north is a town/);
  assert.match(saysOf(own(), () => undefined).join(), /names the record place\/north, and there is no such record/);
  // Another record of the same kind that carries the key does not stand for the unit any more; a town in it keeps the key.
  assert.equal(dressed(place('old-north', { x: { unit: 'tn' } }), own(), around).x, undefined);
  assert.equal(dressed(place('town', { kind: 'town', x: { unit: 'tn' } }), own(), around).x?.unit, 'tn');
});

test('a line of a unit: a unit and a chapter that are there, a source with its place, at most 200 signs, in the voice of the museum', () => {
  const good = { line: 'The made-up road crossed the north.', src: 'source/b', at: 'p. 3' };
  const faults = (of: object) => lineFaults({ v: 1, lines: of }, admin, [ONE, TWO], list).join('\n');
  assert.equal(faults({ tn: { [ONE]: good, [TWO]: { none: true } } }), '');
  assert.match(lineFaults([], admin, [ONE], list).join(), /the file is/);
  assert.match(lineFaults({ v: 1, lines: { tn: {} } }, { units: [] }, [ONE], list).join(), /names no units/);
  for (const [of, says] of [
    [{ zz: { [ONE]: good } }, /"zz" is no unit/], [{ tn: { 'period/none': good } }, /no such chapter/], [{ tn: { [ONE]: { ...good, src: undefined } } }, /names no source/], [{ tn: { [ONE]: { ...good, at: ' ' } } }, /where in the source/],
    [{ tn: { [ONE]: { ...good, line: 'x'.repeat(201) } } }, /201 signs/], [{ tn: { [ONE]: { ...good, line: '' } } }, /no text/], [{ tn: { [ONE]: { ...good, line: `The ${list.feeling[0]} road` } } }, /own voice/],
    [{ tn: { [ONE]: { none: true, line: 'x' } } }, /"none" and more/], [{ tn: { [ONE]: { none: false } } }, /"none" and more/],
  ] as const) assert.match(faults(of), says);
});

test('a line stands on the record of its unit with the number of its source, and every other statement says its own', () => {
  const north = place('north', { desc: 'A made-up province', geo: [1, 2], names: [{ t: 'X', lang: 'en' }], facts: [{ k: 'population', v: 1 }], rel: [['located_in', 'place/land']], ext: { wikidata: 'Q90000001' } });
  const words = own({ lines: lines({ tn: { [ONE]: { line: 'One.', src: 'source/b', at: 'p. 3' }, [TWO]: { line: 'Two.', src: 'source/b', at: 'p. 3' } }, ts: { [ONE]: { line: 'South.', src: 'source/b', at: 'p. 9' } } }) });
  const now = dressed(north, words, around);
  assert.deepEqual(now.x?.chapter_lines, { [ONE]: 'One.', [TWO]: 'Two.' });
  assert.deepEqual(now.src, [{ id: 'source/a', loc: '1' }, { id: 'source/b', loc: 'p. 3', note: LINE_NOTE }]);
  assert.deepEqual((now.x!.s as { chapter_lines: unknown }).chapter_lines, { [ONE]: 1, [TWO]: 1 });
  assert.deepEqual(sourceFaults(now, new Set(['source/a', 'source/b'])), []);
  // The same again, and without the file: what it gave goes, and nothing else.
  assert.deepEqual(dressed(now, words, around), now);
  const without = dressed(now, own(), around);
  assert.deepEqual(without.src, north.src);
  assert.equal(without.x?.chapter_lines, undefined);
  assert.equal(without.desc, north.desc);
  assert.deepEqual(undressed(now).src, north.src);
  // A source that is not there: the line waits, and the end of the run says so.
  assert.equal(dressed(north, words, { ...around, source: () => false }).x?.chapter_lines, undefined);
  assert.match(saysOf(words, (id) => (id.startsWith('place/') ? north : undefined)).join(), /rests on source\/b, and there is no such source/);
  // An importer that has a line for the same age, and one for another age.
  const theirs = place('north', { x: { chapter_lines: { [ONE]: 'Theirs.' } } });
  assert.throws(() => dressed(theirs, words, around), /one of the two must go/);
  const both = dressed(theirs, own({ lines: lines({ tn: { [TWO]: { line: 'Two.', src: 'source/b', at: 'p. 3' } } }) }), around);
  assert.deepEqual(both.x?.chapter_lines, { [ONE]: 'Theirs.', [TWO]: 'Two.' });
  assert.deepEqual(sourceFaults(both, new Set(['source/a', 'source/b'])), []);
  // A unit without a record says so.
  assert.match(openWords(words, [now], around.held).join(), /South has lines and no record yet/);
});

test('"none" stands only where the museum holds no record of that age in that unit', () => {
  const words = own({ lines: lines({ tn: { [ONE]: { none: true }, [TWO]: { none: true } } }) });
  const held = { of: (u: string, c: string) => (u === 'tn' && c === TWO ? ['object/cup'] : []) };
  const now = dressed(place('north'), words, { ...around, held });
  assert.deepEqual(now.x?.chapter_none, [ONE]);
  assert.match(openWords(words, [now], held).join(), /says "none" for period\/test-chapter-two, and the museum holds 1 record/);
  assert.equal(dressed(now, own(), around).x?.chapter_none, undefined);
});

test('what the museum holds in a unit: by the place that holds a record, by an edge, by an area of one unit; by each age between its dates', () => {
  const recs: Rec[] = [
    ...['one', 'two'].map((n) => ({ ...place('x'), id: `period/test-chapter-${n}`, kind: 'chapter' })), place('north'), place('south', { x: { unit: 'ts' } }),
    place('town', { kind: 'town', rel: [['located_in', 'place/north']], start: { y: 100 }, end: { y: 900 } }),
    { ...place('x'), id: 'object/cup', kind: 'vessel', rel: [['found_at', 'place/town']], start: { y: 200 } },
    { ...place('x'), id: 'object/undated', kind: 'vessel', rel: [['found_at', 'place/south']] },
    { ...place('x'), id: 'event/far', kind: 'battle', rel: [['in_area', 'area/s']], start: { y: 700 } },
    { ...place('x'), id: 'event/wide', kind: 'battle', rel: [['in_area', 'area/n']], start: { y: 700 } },
  ];
  const held = holdings(recs, admin, [{ id: 'area/s', order: 1, label: 'S', units: ['ts'] } as never, { id: 'area/n', order: 2, label: 'N', units: ['tn', 'tx'] } as never]);
  assert.deepEqual(held.of('tn', ONE), ['object/cup', 'place/town']);
  assert.deepEqual(held.of('tn', TWO), ['place/town']);
  // An object from a findspot in the south has the area of it and no age; an event has the area alone, and that area has one unit. An area of two units says nothing of one of them.
  assert.deepEqual(held.of('ts', ONE), []);
  assert.deepEqual(held.of('ts', TWO), ['event/far']);
});

test('a unit without a record gets the places of its name as proposals, its own kind first', () => {
  const u = admin.units![1]!;
  const recs = [place('south-town', { kind: 'town', label: 'South' }), place('south-province', { label: 'South Province' }), place('southern', { label: 'Southern' })];
  assert.deepEqual(proposals(u, recs, admin).map((r) => r.id), ['place/south-province', 'place/south-town']);
});

test('a whole import: the lines, the record of a unit and an alt text reach the records, a second run changes nothing, and a mistake stops before the first byte', (t) => {
  const m = new TestMuseum(t);
  const first = m.ingest();
  assert.equal(first.code, 0, first.text);
  const cup = m.record('media/test-cup')!;
  const adminFile = m.json<AdminList>('schema/admin.json');
  adminFile.units![0]!.record = 'place/test-commune-one';
  m.write('schema/admin.json', adminFile);
  assert.match(m.ingest().text, /is a province, and its record place\/test-commune-one is a commune/);
  adminFile.units![0]!.record = 'place/test-nowhere';
  m.write('schema/admin.json', adminFile);
  assert.match(m.ingest().text, /schema\/admin\.json: 1 row\(s\) name what the museum does not hold/);
  adminFile.units![0]!.record = 'place/test-province-north';
  m.write('schema/admin.json', adminFile);
  // The lines of the test data make room for the lines of the file.
  const file = 'data/place/test-00.jsonl';
  m.write(file, m.read(file).split('\n').filter(Boolean).map((l) => { const r = JSON.parse(l) as Rec; if (r.id === 'place/test-province-north') { delete r.x!.chapter_lines; delete r.x!.unit; } return `${JSON.stringify(r)}\n`; }).join(''));
  m.write('ingest/unit-lines.json', { v: 1, lines: { tn: { [ONE]: { line: 'A made-up line on the north.', src: 'source/test-book', at: 'p. 5' }, [TWO]: { none: true } } } });
  m.write('ingest/alt.json', [['media/test-cup', cup.label, 'A made-up cup on a grey table, seen from the side']]);
  const second = m.ingest();
  assert.match(second.text, /the museum's own words: \d+ record\(s\) written/);
  const north = m.record('place/test-province-north')!;
  assert.equal(north.x!.unit, 'tn');
  assert.deepEqual(north.x!.chapter_lines, { [ONE]: 'A made-up line on the north.' });
  assert.deepEqual(north.src.at(-1), { id: 'source/test-book', loc: 'p. 5', note: LINE_NOTE });
  // The museum holds a record of the second age in the north, so the entry "none" is refused.
  assert.equal(north.x!.chapter_none, undefined);
  assert.match(second.text, /says "none" for period\/test-chapter-two, and the museum holds \d+ record/);
  assert.equal(m.record('media/test-cup')!.x!.alt, 'A made-up cup on a grey table, seen from the side');
  const before = m.snapshot();
  const third = m.ingest();
  assert.match(third.text, /base: nothing new/);
  assert.deepEqual(m.snapshot(), before);
  // Every kind of mistake stops the run, and no file changes.
  for (const [name, value, says] of [
    ['ingest/alt.json', [['media/test-cup', 'Another title', 'A made-up cup on a grey table, seen from the side']], /is it the right picture/],
    ['ingest/alt.json', [['media/test-no-such', 'X', 'A made-up cup on a grey table, seen from the side']], /ingest\/alt\.json: 1 row\(s\) name what the museum does not hold/],
    ['ingest/unit-lines.json', { v: 1, lines: { zz: {} } }, /"zz" is no unit/],
    ['ingest/unit-lines.json', { v: 1, lines: { tn: { [ONE]: { line: 'A made-up line.', src: 'source/no-such', at: 'p. 1' } } } }, /ingest\/unit-lines\.json: 1 row\(s\) name what the museum does not hold/],
  ] as const) {
    const was = m.read(name);
    m.write(name, value);
    const data = Object.entries(m.snapshot()).filter(([f]) => f.startsWith('data/'));
    const r = m.ingest();
    assert.notEqual(r.code, 0, name);
    assert.match(r.text, says);
    if (!/does not hold/.test(String(says))) assert.deepEqual(Object.entries(m.snapshot()).filter(([f]) => f.startsWith('data/')), data);
    m.write(name, was);
  }
});

test('a row whose picture is gone fails the run at its end: the reports and the mark are there, and the next run repairs it', (t) => {
  const m = new TestMuseum(t);
  const alt = m.json<string[][]>('ingest/alt.json');
  m.write('ingest/alt.json', [...alt, ['media/test-gone', 'Test Gone', 'A made-up picture that the museum does not hold']]);
  const got = m.ingest();
  assert.equal(got.code, 1);
  assert.match(got.text, /own words do not fit its records; repair the file and run again:\n {2}ingest\/alt\.json: 1 row\(s\) name what the museum does not hold; they stand in .*lost-rows\.json/);
  assert.doesNotMatch(got.text, /test-gone/, 'a private list can be why it is gone');
  assert.match(readFileSync(join(m.dir, 'work', 'ingest', 'lost-rows.json'), 'utf8'), /there is no picture media\/test-gone/);
  assert.match(got.text, /numbers of this museum stand in a private list/);
  m.write('ingest/alt.json', alt);
  assert.equal(m.ingest().code, 0);
  assert.equal(m.record('media/test-3')!.x!.alt, alt[0]![2]);
});

test('a row of frames.json: a record and the frame that schema/perspectives.json gives it', () => {
  const known = { 'person/a': { frame: 'one' }, 'person/b': { frame: 'two' } } as unknown as Parameters<typeof frameFaults>[1];
  assert.deepEqual(frameFaults({ 'person/a': 'one', 'person/b': 'two' }, known), []);
  for (const [file, says] of [[[], /the file is \{/], [{ 'person/a': 'three' }, /knows no frame "three"/], [{ 'person/a': 1 }, /knows no frame 1/], [{ 'person/a': 'two' }, /under the frame "one", and not under "two"/],
    [{ 'person/c': 'one' }, /and not for this record/], [{ A: 'one' }, /no id of a record/], [{ 'story/a': 'one' }, /is a story/]] as const) assert.match(frameFaults(file, known).join('\n'), says);
});

test('a framed record of an importer gets its frame, and the flag below-floor until two readers have read; the file decides on both', () => {
  const a = { ...place('a', { flags: ['rough-position'] }), id: 'place/a' };
  const waits = dressed(a, own({ frames: new Map([['place/a', 'one']]) }), around);
  assert.deepEqual([waits.x, waits.flags], [{ frame: 'one' }, ['rough-position', 'below-floor']]);
  const read = dressed(waits, own({ frames: new Map([['place/a', 'one']]), read: new Set(['place/a']) }), around);
  assert.deepEqual([read.x, read.flags], [{ frame: 'one' }, ['rough-position']]);
  assert.deepEqual(undressed(waits), a);
  assert.deepEqual(dressed(waits, own(), around), a);
  // A list by hand says the frame itself, and keeps it.
  const byHand = place('a', { x: { frame: 'one' }, prov: { by: 'ingest/selected-first', v: 1 } });
  assert.deepEqual(undressed(byHand), byHand);
  assert.throws(() => dressed(byHand, own({ frames: new Map([['place/a', 'one']]) }), around), /comes from a list by hand/);
  assert.match(saysOf(own({ frames: new Map([['person/x', 'one']]) }), () => undefined).join(), /frames\.json: there is no record person\/x/);
});

test('an imported record under a frame keeps the flag until its two readers have a line, and their line holds after the flag is gone', (t) => {
  const m = new TestMuseum(t);
  const order = m.json<{ steps: object[] }>('ingest/order.json');
  m.steps(...(order.steps.slice(1) as Parameters<TestMuseum['steps']>), m.partial('people', [{ rec: { id: 'person/test-framed', kind: 'ruler', label: 'Test Framed', tie: 'A made-up tie.', rel: [['related_to', 'place/test-village-gamma']], src: [{ id: 'source/test-dataset', loc: 'framed' }] } as unknown as Rec }], { all: true, whole: true }));
  const file = 'schema/perspectives.json';
  const p = m.json<{ frames: Record<string, object> }>(file);
  p.frames['person/test-framed'] = { ...p.frames['event/test-expulsion']!, frame: 'test-framed' };
  m.write(file, p);
  const words = m.read('content/en/event/test-expulsion.md');
  m.write('content/en/person/test-framed.md', words);
  m.write('ingest/frames.json', { 'event/test-expulsion': 'test-expulsion', 'person/test-framed': 'test-framed' });
  const first = m.ingest();
  const rec = () => m.record('person/test-framed')!;
  assert.deepEqual([rec().x, rec().flags], [{ frame: 'test-framed' }, ['below-floor']], first.text);
  assert.equal(m.record('event/test-expulsion')!.flags, undefined);
  assert.match(first.text, /person\/test-framed has no page before two readers have read it/);
  const before = m.snapshot();
  m.ingest();
  assert.deepEqual(m.snapshot(), before);
  const page = () => spawnSync(process.execPath, [join(ENGINE, 'tools/check/second-reader.ts'), 'person/test-framed'], { cwd: m.root, encoding: 'utf8', env: { ...process.env, MUSEUM_ROOT: m.root } }).stdout;
  const reads = (): string => /^saw: ([0-9a-f]{64})$/m.exec(page())![1]!;
  const saw = reads();
  const reviews = m.json<{ reviewed: { id: string }[] }>('content/reviews/pages.json');
  m.write('content/reviews/pages.json', { ...reviews, reviewed: [...reviews.reviewed, { ...reviews.reviewed[0]!, id: 'person/test-framed', saw }] });
  m.ingest();
  assert.deepEqual([rec().x, rec().flags], [{ frame: 'test-framed' }, undefined]);
  // The flag is not in the text that they read, so their line still holds.
  assert.equal(reads(), saw);
  assert.match(m.museum(['check', 'second-reader']).text, /ok +second-reader/);
});

test('a record of any class with the flag below-floor gets no page, a place too', () => {
  const r = { id: 'place/a', cls: 'place', flags: ['below-floor'] }, free = { id: 'place/b', cls: 'place' };
  const store = { byId: new Map([[r.id, r], [free.id, free]]), byClass: new Map(), schema: { classes: { place: { page: true } } } } as unknown as Store;
  applyFloor(store);
  assert.deepEqual([r, free].map((x) => hasPage(store, x as unknown as R)), [false, true]);
});

test('an importer that gives a frame itself is refused', (t) => {
  const m = new TestMuseum(t);
  m.steps({ name: 'first-objects', run: 'selected', stage: 'objects', list: 'first' }, m.partial('people', [{ rec: { id: 'person/test-framed', kind: 'ruler', label: 'Test Framed', x: { frame: 'test-expulsion' }, src: [{ id: 'source/test-dataset', loc: 'a' }] } as unknown as Rec }], { all: true, whole: true }));
  const got = m.ingest();
  assert.notEqual(got.code, 0);
  assert.match(got.text, /x\.frame is the museum's own word and comes from its file alone \(ingest\/frames\.json\)/);
});

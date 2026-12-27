// The modules of the ingest that the importer will call and that had no test: where a place lies, the records from the
// harvest of labels, the importance by hand, the pictures of a record, the tie to the country, and archives.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';

const FIXTURE = join(import.meta.dirname, '..', 'fixture');
const root = mkdtempSync(join(tmpdir(), 'ingest-modules-'));
after(() => rmSync(root, { recursive: true, force: true }));
cpSync(join(FIXTURE, 'schema'), join(root, 'schema'), { recursive: true });
cpSync(join(FIXTURE, 'museum.json'), join(root, 'museum.json'));
mkdirSync(join(root, 'data', 'person'), { recursive: true });
mkdirSync(join(root, 'work', 'wd'), { recursive: true });
const lines = (file: string, rows: object[]) => writeFileSync(join(root, file), rows.map((r) => `${JSON.stringify(r)}\n`).join(''));
lines('data/person/00.jsonl', [
  { id: 'person/shown', kind: 'person', label: 'Shown', ext: { wikidata: 'Q1' }, x: { p18: 'Own.jpg' }, src: [] },
  { id: 'person/never', kind: 'person', label: 'Never', ext: { wikidata: 'Q2' }, flags: ['no-depiction'], x: { p18: 'One.jpg' }, src: [] },
]);
lines('work/wd/compact.jsonl', [
  { q: 'Q1', sl: {}, nsl: 0, c: { P18: ['Other.jpg'] } },
  // The second statement is marked as of a lower rank.
  { q: 'Q2', sl: {}, nsl: 0, c: { P18: ['Two.jpg', { v: 'Three.jpg', n: 1 }] } },
]);
process.env.MUSEUM_ROOT = root;
process.env.MUSEUM_WORK = join(root, 'work');

const { kmToProvince, locate, parseDivisions, pointOf } = await import('../tools/ingest/lib/geo.ts');
const { entityFromLabel, labelOnly } = await import('../tools/ingest/lib/labelonly.ts');
const { Importance, importanceByRule } = await import('../tools/ingest/lib/object-importance.ts');
const { loadTargets } = await import('../tools/ingest/lib/picture-targets.ts');
const { tarEntries } = await import('../tools/ingest/lib/tar.ts');
const { addTies, TIE } = await import('../tools/ingest/lib/ties.ts');
const { BLOCKED, findBlocked } = await import('../tools/safety/blocked.ts');

test('geo: a place lies in its province, a harbour just outside gets the nearest one and says so, and a far place gets none', () => {
  const square = (west: number, south: number) => ({ type: 'Polygon', coordinates: [[[west, south], [west + 1, south], [west + 1, south + 1], [west, south + 1], [west, south]]] });
  const d = parseDivisions({ features: [{ properties: { id: 'r', name: 'Region' }, geometry: square(30, 10) }] },
    { features: [{ properties: { id: 'a', region: 'r', name: 'A' }, geometry: square(30, 10) }, { properties: { id: 'b', region: 'r', name: 'B' }, geometry: square(31, 10) }] });
  assert.deepEqual(locate(10.5, 30.5, d), { region: 'r', province: 'a', snapped: false, offsetKm: 0 });
  assert.equal(locate(10.5, 31.5, d)?.province, 'b');
  // Latitude first: the same two numbers the other way round are another place.
  assert.equal(locate(30.5, 10.5, d), null);
  const harbour = locate(10.5, 29.98, d)!;
  assert.ok(harbour.snapped && harbour.province === 'a' && harbour.offsetKm > 2 && harbour.offsetKm < 2.4);
  assert.equal(locate(10.5, 29.5, d), null);
  assert.equal(kmToProvince(10.5, 30.5, 'a', d), 0);
  assert.equal(kmToProvince(10.5, 30.5, 'none', d), Infinity);
});

test('geo: a pair of whole degrees is no position, and the mouth of a river comes after the river', () => {
  const inside = (la: number) => la < 20;
  assert.equal(pointOf([[30, 30]], inside), undefined);
  assert.deepEqual(pointOf([{ v: [10.1, 30.1], q: { P518: ['Q1'] } }, [40.5, 30.5]], inside), [40.5, 30.5]);
  assert.deepEqual(pointOf([[40.5, 30.5], [10.1, 30.1]], inside), [10.1, 30.1]);
});

test('labelonly: a row must have the label of the harvest, and a listed organisation makes no record', () => {
  const none = { rules: [], records: [], out: [], same: [] };
  const keep = { classify: () => ({ cls: 'group', kind: 'group' }), out: new Map(), keep: new Set(), personDesc: /x{9}/, eventDesc: /x{9}/ } as unknown as Parameters<typeof labelOnly>[4];
  const stored = new Set<string>();
  const labels = new Map([['Q1', { q: 'Q1', en: 'A guild', den: 'guild of weavers' }]]);
  const ask = (file: object, l: Map<string, { q: string; en?: string; den?: string }> = labels) => labelOnly({ ...none, ...file }, l, stored, new Map([...l.keys()].map((q) => [q, new Set(['P463'])])), keep);
  assert.deepEqual(ask({ records: [['Q1', 'A guild', 'group', 'guild', 'why']] }).map((x) => [x.e.q, x.cls, x.how]), [['Q1', 'group', 'row']]);
  assert.throws(() => ask({ records: [['Q1', 'Another name', 'group', 'guild', 'why']] }), /expects the label "Another name"/);
  const rules = [{ name: 'guilds', class: ['group'], words: 'guild|weavers' }];
  assert.deepEqual(ask({ rules }).map((x) => x.how), ['rule']);
  assert.deepEqual(ask({ rules, out: [['Q1', 'A guild', 'why']] }), []);
  // No name of the list stands here: the test takes one from the list itself.
  const listed = BLOCKED.map((b) => b.label).find((name) => findBlocked(name).length)!;
  const bad = new Map([['Q2', { q: 'Q2', en: listed, den: 'guild' }]]);
  assert.deepEqual(ask({ rules }, bad), []);
  assert.throws(() => ask({ records: [['Q2', listed, 'group', 'guild', 'why']] }, bad), (e: Error) => /Q2 names a listed organisation/.test(e.message) && !e.message.includes(listed));
  assert.equal(entityFromLabel({ q: 'Q3', en: 'X', den: 'Wikimedia list article' }).den, undefined);
});

test('object-importance: a choice by hand needs its reason, wins over the rule, and is reported when no object asks for it', () => {
  assert.throws(() => new Importance([{ id: 'object/a', imp: 1, why: '' }]), /must give the reason/);
  assert.throws(() => new Importance([{ id: 'object/a', imp: 1, why: 'x' }, { id: 'object/a', imp: 2, why: 'x' }]), /there twice/);
  const list = new Importance([{ id: 'object/met-1', imp: 1, why: 'The one signed piece' }, { id: 'object/met-2', imp: 2, why: 'A pair' }]);
  assert.equal(list.of('object/met-1'), 1);
  assert.equal(list.of('object/met-9'), undefined);
  assert.deepEqual(list.unused('met'), ['object/met-2']);
  assert.deepEqual([importanceByRule({ highlight: true, picture: false, spot: false }), importanceByRule({ picture: true, spot: true }), importanceByRule({ picture: true, spot: true, minor: true })], [1, 2, 3]);
});

test('picture-targets: for a person who is never shown every image statement is known, whatever its rank, so that each is kept away', () => {
  const by = new Map(loadTargets().map((t) => [t.id, t]));
  assert.deepEqual(by.get('person/shown')!.p18, ['Own.jpg']);
  assert.deepEqual(by.get('person/never')!.p18, ['One.jpg', 'Two.jpg', 'Three.jpg']);
  assert.ok(by.get('person/never')!.flags.includes('no-depiction'));
});

test('ties: a line needs the words of its source, and an office counts only in the years of the rule', () => {
  const src = { id: 'source/test-book' };
  const rec = (from: number, to: number) => ({ label: 'A', facts: [], rel: [['held_office', 'topic/governor', { from, to }]], src: [] }) as unknown as Parameters<typeof addTies>[0];
  const file = { about: '', offices: [{ offices: ['topic/governor'], years: [100, 200] as [number, number], tie: 'Governed it', src }], books: [], im: [{ im: 'person/a', label: 'A', tie: 'Studied here', says: 'studied in' }] };
  const inside = rec(150, 160);
  addTies(inside, { label: 'A' }, undefined, file);
  assert.deepEqual(inside.facts, [{ k: TIE, v: 'Governed it', s: 0 }]);
  const outside = rec(250, 260);
  addTies(outside, { label: 'A' }, undefined, file);
  assert.deepEqual(outside.facts, []);
  assert.throws(() => addTies(rec(250, 260), { im: 'person/a', label: 'A' }, { text: 'Never came' }, file), /does not hold the words/);
  assert.throws(() => addTies(rec(250, 260), { im: 'person/a', label: 'B' }, { text: 'studied in' }, file), /expects the label "A"/);
});

test('tar: the files that are asked for come out whole, one with a long name too', async () => {
  const long = `${'a-long-name-'.repeat(12)}.json`;
  mkdirSync(join(root, 'tar'));
  writeFileSync(join(root, 'tar', 'one.json'), '{"a":1}');
  writeFileSync(join(root, 'tar', 'two.txt'), 'x'.repeat(70000));
  writeFileSync(join(root, 'tar', long), 'long');
  execFileSync('tar', ['-czf', join(root, 'all.tar.gz'), '-C', join(root, 'tar'), 'one.json', 'two.txt', long], { env: { ...process.env, COPYFILE_DISABLE: '1' } });
  const got: [string, number][] = [];
  for await (const e of tarEntries(join(root, 'all.tar.gz'), (n) => !n.startsWith('one'))) got.push([e.name, e.data.length]);
  assert.deepEqual(got, [['two.txt', 70000], [long, 4]]);
});

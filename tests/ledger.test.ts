import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { compareDescriptions, compareYears, sameSubject } from '../tools/ingest/lib/joins.ts';
import { compare, heirOf, numbers, readLedger, redirects, rowKey, takeOut, withoutRows, writeLedger, type LedgerLine, type State } from '../tools/ingest/lib/ledger.ts';
import type { Rec } from '../tools/ingest/lib/types.ts';

const A = { id: 'source/a', loc: '1' }, B = { id: 'source/b', loc: '2' };
const rec = (id: string, more: Partial<Rec> = {}): Rec => ({ id, kind: 'vessel', label: id, src: [A], prov: { by: 'ingest/test', v: 1 }, ...more });
const led = (path: string, made: Record<string, string[]>, more: Partial<LedgerLine> = {}): LedgerLine => ({ path, sha256: 'x', at: '2026-12-26T00:00:00Z', class: 'cc0', statement: 's', by: 'ingest/test', v: 1, made: Object.keys(made), cites: made, on: '2026-12-27', ...more });
const map = (...recs: Rec[]) => new Map(recs.map((r) => [r.id, r]));

test('the four cases of the contract, and the two that keep a museum safe', () => {
  const states: Record<string, State> = {
    new: { state: 'live', sha256: 'x', class: 'cc0', statement: 's' }, same: { state: 'live', sha256: 'x', class: 'cc0', statement: 's' }, bytes: { state: 'live', sha256: 'y', class: 'cc0', statement: 's' }, class: { state: 'live', sha256: 'x', class: 'read-only', statement: 's' },
    withdrawn: { state: 'withdrawn' }, away: { state: 'waiting' }, late: { state: 'waiting' }, blocked: { state: 'blocked' }, words: { state: 'live', sha256: 'x', class: 'cc0', statement: 'other' }, dropped: { state: 'live', sha256: 'x', class: 'cc0', statement: 's' },
  };
  const at = (p: string): State => states[p] ?? { state: 'none' };
  const ledger = ['same', 'bytes', 'class', 'words', 'withdrawn', 'away', 'blocked', 'dropped', 'lost'].map((p) => led(p, {}));
  const got = compare(ledger, ['new', 'same', 'bytes', 'class', 'words', 'withdrawn', 'away', 'late', 'blocked', 'lost', 'unheard'], at, 1);
  assert.deepEqual([got.fresh, got.changed, got.same], [['new'], ['bytes', 'class', 'words'], ['away', 'same']]);
  assert.deepEqual(got.gone.map((g) => g.line.path), ['blocked', 'dropped', 'lost', 'withdrawn']);
  assert.deepEqual([got.waiting, got.nowhere], [['late'], ['unheard']]);
  assert.deepEqual(compare([led('same', {})], ['same'], at, 2).changed, ['same'], 'another version of the importer');
});

test('what cited only the line goes, and the numbers of the other sources close up', () => {
  const r = rec('object/x', { src: [A, B], names: [{ t: 'a', lang: 'en', s: 0 }, { t: 'b', lang: 'en', s: 1 }], facts: [{ k: 'k', v: 1, s: 0 }], rel: [['held_by', 'holder/h', { s: 1 }], ['found_at', 'place/p', { s: 0 }]], start: { y: 5, s: 0 }, end: { y: 9, s: 1 } });
  const { changed, removed } = takeOut(map(r), [led('1', { 'object/x': [rowKey(A)] })], [led('2', { 'object/x': [rowKey(B)] })]);
  assert.equal(removed.size, 0);
  assert.deepEqual(changed.get('object/x'), rec('object/x', { src: [B], names: [{ t: 'b', lang: 'en', s: 0 }], rel: [['held_by', 'holder/h', { s: 0 }]], end: { y: 9, s: 0 } }));
  assert.equal(takeOut(map(r), [led('1', { 'object/x': [rowKey(A)] })], [led('3', { 'object/x': [rowKey(A)] })]).changed.size, 0, 'another line stands behind the same row');
  assert.equal(withoutRows(r, new Set([0, 1])), undefined);
});

test('the fields whose source number stands in x.s go and are renumbered in the same way', () => {
  const r = rec('object/x', { src: [A, B], desc: 'One.', tie: 'Two.', geo: [1, 2], geop: 'exact', ext: { a: '1', b: '2' }, x: { n: 1, s: { desc: 0, tie: [0, 1], geo: 0, ext: { a: 0, b: 1 } } } } as Partial<Rec>);
  assert.deepEqual(withoutRows(r, new Set([0])), rec('object/x', { src: [B], tie: 'Two.', ext: { b: '2' }, x: { n: 1, s: { tie: [0], ext: { b: 0 } } } }));
  assert.deepEqual(withoutRows(rec('object/x', { src: [A, B], desc: 'One.', geo: [1, 2], x: { ds: 0, gs: 1 } } as Partial<Rec>), new Set([0])), rec('object/x', { src: [B], geo: [1, 2], x: { gs: 0 } } as Partial<Rec>));
  assert.deepEqual(numbers(rec('object/x', { x: { s: { desc: 0 } } })), rec('object/x'), 'a number of a field that is not there');
});

test('a record without a source goes, a picture goes with its line, and nothing names them any more', () => {
  const got = takeOut(map(rec('object/x', { img: ['media/a-1'] }), rec('object/y', { src: [B], img: ['media/a-1', 'media/a-2'], rel: [['near', 'object/x']] }), rec('media/a-1'), rec('media/a-2')),
    [led('1', { 'object/x': [rowKey(A)] }), led('2', { 'media/a-1': [rowKey(A)] })], []);
  assert.deepEqual([...got.removed].sort(), ['media/a-1', 'object/x']);
  assert.deepEqual(got.changed.get('object/y'), rec('object/y', { src: [B], img: ['media/a-2'] }));
});

test('the address of a removed record leads to its place, its holder, or the list of its class', () => {
  const all = () => true;
  const x = rec('object/x', { aliases: ['object/old'], rel: [['held_by', 'holder/h'], ['found_at', 'place/p']] });
  assert.equal(heirOf(x, all), 'place/p');
  assert.equal(heirOf(x, (id) => id !== 'place/p'), 'holder/h');
  assert.equal(heirOf(x, () => false), 'object');
  const table = { former: { 'object/older': 'object/x', 'object/back': 'place/q' }, gone: {} };
  const alive = (id: string) => /^(?:place|holder)\//.test(id);
  assert.deepEqual(redirects(table, [x], alive, () => true, ['object/back']).former, { 'object/old': 'place/p', 'object/older': 'place/p', 'object/x': 'place/p' });
  assert.deepEqual(redirects(table, [x], alive, () => false).former, { 'object/back': 'place/q', 'object/older': 'place/p' }, 'an address that was never published needs no row');
});

test('the ledger is one file for each source, sorted by path, and reads back as it was written', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'ledger-'));
  t.after(() => rmSync(dir, { recursive: true }));
  const entries = [{ source: 'b', line: led('z', { 'object/x': ['k2', 'k1'] }) }, { source: 'b', line: led('a', {}) }, { source: 'c', line: led('m', {}) }];
  writeLedger(dir, entries);
  assert.deepEqual(readdirSync(dir).sort(), ['b.jsonl', 'c.jsonl']);
  assert.deepEqual(readLedger(dir).map((e) => e.line.path), ['a', 'z', 'm']);
  const text = readFileSync(join(dir, 'b.jsonl'), 'utf8');
  writeLedger(dir, readLedger(dir).filter((e) => e.source === 'b'));
  assert.equal(readFileSync(join(dir, 'b.jsonl'), 'utf8'), text);
  assert.ok(!existsSync(join(dir, 'c.jsonl')));
  assert.throws(() => writeLedger(dir, [{ source: '../x', line: led('a', {}) }]), /no name of a source/);
});

test('a name joins nothing by itself: the years and the description must agree', () => {
  const king = { start: { y: 200, p: 'circa' as const }, end: { y: 260 }, desc: 'A made-up ruler of the first test dynasty' };
  assert.ok(sameSubject({ start: { y: 205 }, desc: 'Ruler of the first dynasty' }, king, 'Test King').agree);
  assert.ok(!sameSubject({}, king, 'Test King').agree);
  assert.ok(!sameSubject({ start: { y: 200 } }, king, 'Test King').agree, 'the years alone');
  assert.ok(!sameSubject({ desc: king.desc }, king, 'Test King').agree, 'the description alone');
  assert.ok(!compareYears({ start: { y: 200 }, end: { y: 300 } }, king).agree, 'one of the two pairs differs');
  assert.ok(!compareYears({ start: { y: 200 } }, { end: { y: 200 } }).agree, 'nothing to compare');
  assert.ok(!compareDescriptions({ desc: 'Test King' }, { desc: 'Test King' }, 'Test King').agree, 'the words of the name say nothing');
});

// What an import remembers of the files that it found finished (tools/ingest/lib/states-memory.ts): the check of the sizes stays as strict as without it.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileStates } from '../tools/ingest/lib/manifest.ts';
import { HOURS, StatesMemory } from '../tools/ingest/lib/states-memory.ts';
import { TestMuseum } from './lib/ingest-museum.ts';

type T = { after(f: () => void): void };
const HOUR = 3_600_000;
/** A raw folder with files of four bytes, a folder for the answers, and a clock. */
function place(t: T, files = ['a/1', 'a/2']) {
  const dir = mkdtempSync(join(tmpdir(), 'states-')), raw = join(dir, 'raw'), folder = join(dir, 'states');
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(raw, 'a'), { recursive: true });
  for (const f of files) writeFileSync(join(raw, f), 'four');
  const clock = { now: Date.now() };
  /** One run: asks for these lines, keeps the answers, and says what it got and how. */
  const run = (lines: [string, number][], keep = true) => {
    const memory = StatesMemory.of(raw, { folder, hours: '', now: () => clock.now })!;
    const state = fileStates(raw, memory);
    const got = lines.map(([local_path, file_size_bytes]) => state({ local_path, file_size_bytes }));
    if (keep) assert.equal(memory.save(), true);
    return { got, ...memory.counts, memory };
  };
  const kept = () => readFileSync(join(folder, readdirSync(folder)[0]!), 'utf8');
  return { dir, raw, folder, clock, run, kept };
}
const BOTH: [string, number][] = [['a/1', 4], ['a/2', 4]];

test('a finished file is asked once within the limit, and an old answer is asked again', (t) => {
  const p = place(t);
  const first = p.run(BOTH);
  assert.deepEqual([first.got, first.remembered, first.asked], [['finished', 'finished'], 0, 2]);
  p.clock.now += (HOURS - 1) * HOUR;
  const second = p.run(BOTH);
  assert.deepEqual([second.got, second.remembered, second.asked], [['finished', 'finished'], 2, 0]);
  p.clock.now += HOUR;
  const third = p.run(BOTH);
  assert.deepEqual([third.remembered, third.asked], [0, 2], 'a use does not make an answer younger');
  p.clock.now -= 2 * HOUR;
  assert.deepEqual([p.run(BOTH).remembered], [0], 'an answer of the future is none');
});

test('a file that vanished is found out after the limit, and at once where its folder went too', (t) => {
  const p = place(t);
  p.run(BOTH);
  rmSync(join(p.raw, 'a/1'));
  assert.deepEqual(p.run(BOTH).got, ['finished', 'finished'], 'within the limit the answer stands; whoever reads the file hashes it');
  p.clock.now += HOURS * HOUR;
  assert.deepEqual(p.run(BOTH).got, ['missing', 'finished']);
  rmSync(join(p.raw, 'a'), { recursive: true });
  assert.deepEqual(p.run(BOTH).got, ['missing', 'missing']);
});

test('another size in the line is asked again, and only "finished" is ever remembered', (t) => {
  const p = place(t);
  p.run(BOTH);
  const other = p.run([['a/1', 5], ['a/2', 4], ['a/none', 4]]);
  assert.deepEqual([other.got, other.remembered, other.asked], [['otherSize', 'finished', 'missing'], 1, 2]);
  assert.doesNotMatch(p.kept(), /a\/1|a\/none/, 'an answer that turned out wrong leaves the file');
  writeFileSync(join(p.raw, 'a/none'), 'four');
  writeFileSync(join(p.raw, 'a/1'), 'fives');
  assert.deepEqual(p.run([['a/1', 5], ['a/none', 4]]).got, ['finished', 'finished']);
});

test('a link is never remembered, nor what lies behind a linked folder', (t) => {
  const p = place(t);
  symlinkSync('1', join(p.raw, 'a/link'));
  symlinkSync('a', join(p.raw, 'b'));
  mkdirSync(join(p.dir, 'out'));
  writeFileSync(join(p.dir, 'out/1'), 'four');
  symlinkSync(join(p.dir, 'out/1'), join(p.raw, 'a/away'));
  const lines: [string, number][] = [['a/link', 4], ['b/1', 4], ['a/away', 4]];
  for (let i = 0; i < 2; i++) {
    const r = p.run([...lines, ['a/2', 4]]);
    assert.deepEqual([r.got, r.asked], [['finished', 'finished', 'outside', 'finished'], i ? 3 : 4]);
  }
  assert.equal((JSON.parse(p.kept()) as { seen: unknown[] }).seen.length, 1);
  // A folder that was remembered as plain and became a link out of the raw folder.
  renameSync(join(p.raw, 'a'), join(p.dir, 'was'));
  symlinkSync(join(p.dir, 'was'), join(p.raw, 'a'));
  assert.deepEqual(p.run([['a/2', 4]]).got, ['outside']);
});

test('a file of answers that is broken, half written or of another raw folder counts as none', (t) => {
  const p = place(t);
  p.run(BOTH);
  const file = join(p.folder, readdirSync(p.folder)[0]!), good = readFileSync(file, 'utf8');
  const kept = JSON.parse(good) as { raw: { made: number }; seen: unknown[] };
  for (const bad of ['', 'null', good.slice(0, -9), '{"v":2}', JSON.stringify({ ...kept, seen: [...kept.seen, ['a/3', '4', 1]] }), JSON.stringify({ ...kept, raw: { ...kept.raw, made: kept.raw.made - 1 } })]) {
    writeFileSync(file, bad);
    const r = p.run(BOTH, false);
    assert.deepEqual([r.got, r.remembered, r.asked], [['finished', 'finished'], 0, 2], bad.slice(0, 20));
  }
  p.run(BOTH);
  assert.equal(p.run(BOTH).remembered, 2, 'the next run writes a whole one');
});

test('two runs at once keep the answers of both, and an older answer does not come back', (t) => {
  const p = place(t);
  p.run([['a/1', 4]]);
  const options = { folder: p.folder, hours: '', now: () => p.clock.now };
  const one = StatesMemory.of(p.raw, options)!, two = StatesMemory.of(p.raw, options)!;
  p.clock.now += 1000;
  fileStates(p.raw, one)({ local_path: 'a/2', file_size_bytes: 4 });
  rmSync(join(p.raw, 'a/1'));
  fileStates(p.raw, two)({ local_path: 'a/1', file_size_bytes: 5 });
  assert.deepEqual([one.save(), two.save()], [true, true]);
  assert.deepEqual((JSON.parse(p.kept()) as { seen: [string][] }).seen.map(([path]) => path), ['a/2']);
  assert.equal(readdirSync(p.folder).length, 1, 'no half-written file is left');
});

test('without the variable nothing is remembered; a folder in a repository, in the raw folder or on an outer disk is refused', (t) => {
  const p = place(t);
  assert.equal(StatesMemory.of(p.raw, { folder: '' }), undefined);
  assert.equal(StatesMemory.of(join(p.dir, 'nowhere'), { folder: p.folder }), undefined);
  mkdirSync(join(p.dir, 'repo/.git'), { recursive: true });
  for (const [folder, why] of [[join(p.dir, 'repo/x/y'), /in a repository/], [join(p.raw, 'x'), /in the raw folder/], ['/Volumes/no-such-disk/x', /on an outer disk/]] as const) assert.throws(() => StatesMemory.of(p.raw, { folder }), why);
  for (const hours of ['0', '-1', 'x']) assert.throws(() => StatesMemory.of(p.raw, { folder: p.folder, hours }), /MUSEUM_STATES_HOURS/);
});

test('an import with the variable gives the museum that one without it gives, and says how often the disk was asked', (t) => {
  const off = new TestMuseum(t), on = new TestMuseum(t), states = join(on.dir, 'states');
  const plain = off.ingest(), first = on.ingest(undefined, { MUSEUM_STATES: states });
  assert.equal(plain.code, 0, plain.text);
  assert.equal(first.code, 0, first.text);
  const report = 'ingest/reports/manifest.md', a = off.snapshot(), b = on.snapshot();
  // The report is a file of the museum: a second import must change none, so the counts stand on the screen alone.
  assert.doesNotMatch(b[report]! + plain.text, /remembered/);
  assert.deepEqual(b, a);
  const asked = Number(/the sizes of the files: 0 remembered, (\d+) asked on the disk/.exec(first.text)?.[1]);
  assert.ok(asked > 0, first.text);
  const second = on.ingest(['--plan'], { MUSEUM_STATES: states });
  assert.match(second.text, new RegExp(`the sizes of the files: ${asked} remembered, 0 asked on the disk`));
  assert.equal(on.read(report), b[report]);
  // A remembered size is no proof: whoever reads the bytes still hashes them.
  const line = on.lineOf('objects/cup.json');
  on.harvest('harvest_manifest-two.jsonl', { ...line, sha256: '0'.repeat(64), timestamp_utc: '2026-12-27T10:00:00Z' });
  const third = on.ingest(['--on', '2026-12-28'], { MUSEUM_STATES: states });
  assert.match(third.text, /1 file\(s\) are not those of their lines/);
  assert.match(third.text, new RegExp(`${asked} remembered, 0 asked`));
});

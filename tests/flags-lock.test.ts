// The lock of the protective flags (tools/safety/pictures/flags-lock.ts): what the command writes, and what the check `flags` finds.
// tests/picture-museum.test.ts runs the command and the check on a museum.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CHECKS } from '../tools/check/run.ts';
import { LAUNCH } from '../tools/check/launch.ts';
import { PROTECTIVE_FLAGS } from '../tools/safety/pictures/closed.ts';
import { lockFaults, lockOf, lockText, parseFlagLines, parseLock, shrunk, type FlagsLock } from '../tools/safety/pictures/flags-lock.ts';
import type { FlagLine } from '../tools/safety/pictures/lines.ts';

const prov = { by: 'tools/ingest/wikidata.ts', v: 1 };
const RECS = [
  { id: 'person/a', flags: ['no-depiction'], prov }, { id: 'object/leaf', flags: ['prophet-depiction', 'rough-position'], prov }, { id: 'object/mummy', flags: ['human-remains'], prov },
  { id: 'event/war', flags: ['contested'], prov }, { id: 'media/photo', flags: ['modern-dead'], prov }, { id: 'monument/gate', flags: ['image-withheld'], prov }, { id: 'place/town', prov },
];
const messages = (lock: FlagsLock | undefined, recs: typeof RECS, lines: FlagLine[] = []): string[] => lockFaults(lock, recs, lines).map((p) => p.message);
const without = (id: string) => RECS.map((r) => (r.id === id ? { id: r.id, prov: r.prov } : r));
const line = (id: string, flag: string, readers: [string, string] = ['First Test Reader', 'Second Test Reader']): FlagLine => ({ id, flag, readers, date: '2026-12-26', reason: 'Made up: two readers found in the sources that the flag was set by mistake.' });

test('the command writes every record with each protective flag that it carries, `contested` and `modern-dead` among them, and no other flag', () => {
  const lock = lockOf(RECS);
  assert.deepEqual(lock.flags, { contested: ['event/war'], 'human-remains': ['object/mummy'], 'image-withheld': ['monument/gate'], 'modern-dead': ['media/photo'], 'no-depiction': ['person/a'], 'prophet-depiction': ['object/leaf'] });
  assert.deepEqual(Object.keys(lock.flags).sort(), [...PROTECTIVE_FLAGS].sort());
  assert.deepEqual(parseLock(lockText(lock)).lock, lock);
  assert.deepEqual(messages(lock, RECS), []);
});

test('the lock only grows: a flag that left a record stays in it, and so does a record that left the museum', () => {
  const before = lockOf(RECS);
  const after = lockOf([...without('event/war').filter((r) => r.id !== 'person/a'), { id: 'topic/new', flags: ['contested'], prov }], before);
  assert.deepEqual(after.flags.contested, ['event/war', 'topic/new']);
  assert.deepEqual(after.flags['no-depiction'], ['person/a']);
  // A pair that the published lock holds and this one has lost is a fault.
  const cut: FlagsLock = { ...before, flags: { ...before.flags, contested: [] } };
  assert.match(shrunk(before, cut).map((p) => p.message).join(), /event\/war with the flag contested stands in the lock of the published version and not in this one: the lock only grows/);
  assert.deepEqual(shrunk(before, after), []);
  assert.deepEqual(shrunk(undefined, after), []);
  assert.equal(shrunk(before, undefined).length, 6);
});

test('a flag of the lock that is gone from a record is a fault, whichever of the six it is; a record that left the museum needs a line with its old id', () => {
  const lock = lockOf(RECS);
  for (const [id, flag] of [['person/a', 'no-depiction'], ['object/leaf', 'prophet-depiction'], ['object/mummy', 'human-remains'], ['event/war', 'contested'], ['media/photo', 'modern-dead'], ['monument/gate', 'image-withheld']] as const) {
    assert.match(messages(lock, without(id)).join(), new RegExp(`^${id} carried the protective flag ${flag}, and the flag is gone\\.`), id);
    const left = RECS.filter((r) => r.id !== id);
    assert.match(messages(lock, left).join(), new RegExp(`^${id} carried the protective flag ${flag}, and no record has this id any more`), `${id} left the museum`);
    assert.deepEqual(messages(lock, left, [line(id, flag)]), [], `${id} left the museum with a line`);
  }
});

test('only a line of two readers who are two, and of whom neither wrote the record, lets a flag go', () => {
  const lock = lockOf(RECS);
  const gone = without('event/war');
  assert.deepEqual(messages(lock, gone, [line('event/war', 'contested')]), []);
  // The author or the importer of the record.
  const own = messages(lock, gone, [line('event/war', 'contested', ['First Test Reader', 'tools/ingest/wikidata.ts'])]);
  assert.match(own.join(' | '), /the reader "tools\/ingest\/wikidata\.ts" is the author or the importer of the record.*a protective flag is never removed by the side that would gain from it/);
  assert.match(own.join(' | '), /event\/war carried the protective flag contested, and the flag is gone/);
  // A line for another flag, or for a pair that the lock does not hold, lets nothing go.
  assert.match(messages(lock, gone, [line('event/war', 'no-depiction')]).join(' | '), /the lock does not hold the flag no-depiction for this record.*\| event\/war carried the protective flag contested/);
  // The shape of the lines.
  const parse = (lines: object[]) => parseFlagLines(JSON.stringify({ v: 1, removed: lines }));
  assert.deepEqual(parse([line('event/war', 'contested')]).problems, []);
  assert.match(parse([line('event/war', 'contested', ['Test Agent', 'Test Agent, second pass'])]).problems.join(), /the two readers are one: after folding case, spaces and punctuation, neither name may hold the other/);
  assert.match(parse([{ ...line('event/war', 'contested'), readers: ['First Test Reader'] }]).problems.join(), /"readers" must name two readers/);
  assert.match(parse([{ ...line('event/war', 'contested'), reason: 'It was a mistake.' }]).problems.join(), /"reason" must say in 40 characters or more why the flag may go/);
  assert.match(parse([{ ...line('event/war', 'contested'), date: 'yesterday' }]).problems.join(), /"date" must be a day/);
  assert.match(parse([line('event/war', 'contested'), line('event/war', 'contested')]).problems.join(), /the line is there twice/);
  assert.deepEqual(parse([{ ...line('event/war', 'contested'), reason: 'short' }]).lines, [], 'a line with a mistake lets nothing go');
  assert.match(parseFlagLines('{ "removed": [] }').problems.join(), /the file is not \{ "v": 1, "removed"/);
});

test('the lock cannot go stale: a protective flag that it does not hold asks for the command, and so does a museum without a lock', () => {
  const lock = lockOf(RECS);
  assert.match(messages(lock, [...RECS, { id: 'topic/new', flags: ['contested'], prov }]).join(), /^1 protective flags of the records are not in the lock \(the first: topic\/new \(contested\)\); run "museum flags:lock"$/);
  assert.match(messages(undefined, RECS).join(), /^6 protective flags of the records are not in the lock, and the museum has no lock \(the first: [a-z/]+ \([a-z-]+\)\); run "museum flags:lock"$/);
  assert.match(parseLock('{ "v": 1, "flags": { "looks-fine": [] } }').problems.join(), /"looks-fine" is no protective flag/);
  assert.match(parseLock('not json').problems.join(), /the file is not JSON; run "museum flags:lock"/);
});

test('`museum check` runs the check `flags`, and the launch asks for the lock first', () => {
  assert.ok(CHECKS.sources.some((c) => c.name === 'flags'));
  assert.equal(LAUNCH[0]!.name, 'flags-lock');
});

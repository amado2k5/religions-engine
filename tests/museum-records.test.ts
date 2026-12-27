// Five rules over the records of a museum, read on Testland (fixture/). The rules themselves are tested with made-up
// cases in belong, commons-places, early-years and living; those files run in the second test museum, which has many
// chapters and no records. Each test also says that Testland has a record on which the rule can fail.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadFormer } from '../tools/check/addresses.ts';
import { placesProblems } from '../tools/ingest/lib/commons-places.ts';
import { firstDatedYear } from '../tools/ingest/lib/chronology.ts';
import { guardEarlyYears } from '../tools/ingest/lib/early-years.ts';
import { allRecords, recordLine } from '../tools/ingest/lib/jsonl.ts';
import { typesFile } from '../tools/ingest/lib/leftout.ts';
import { mayBeLiving } from '../tools/ingest/lib/living.ts';
import { stateFile } from '../tools/ingest/lib/states.ts';
import { idsInTexts } from '../tools/ingest/lib/textids.ts';
import { museumSchema } from '../tools/lib/schema.ts';
import { waitFor } from './lib/records.ts';

test('each state of the list has a record, and each state of the museum is on the list', waitFor('state'), () => {
  const f = stateFile();
  const states = new Map([...allRecords(['state'])].map((r) => [r.id, r]));
  const listed = [...f.line, ...f.dynasties, ...f.eras, ...f.others];
  assert.ok(listed.length > 0);
  for (const [id, q, label] of listed) {
    const r = states.get(id!);
    assert.ok(r, `${id} has no record`);
    assert.equal(r.ext?.wikidata ?? '', q, id);
    assert.equal(r.label, label, id);
  }
  // Every state of the museum is on the list, and the joined ones are not records.
  const known = new Set(listed.map((r) => r[0]));
  assert.deepEqual([...states.keys()].filter((id) => !known.has(id)), []);
  for (const row of typesFile().same ?? []) if (row[2]!.startsWith('state/')) assert.ok(states.has(row[2]!), row[2]);
});

test('the word lists of the museum have no problem when the museum has pictures', waitFor('media'), () => {
  assert.deepEqual(placesProblems(museumSchema('commons-places')), []);
});

const DATED = ['person', 'event', 'monument', 'state', 'topic', 'group', 'work'];
test('no record says an exact early year on the word of Wikidata', waitFor(...DATED), () => {
  const left: string[] = [];
  let early = 0;
  for (const r of allRecords(DATED)) {
    if (guardEarlyYears(structuredClone(r) as unknown as Record<string, unknown>)) left.push(r.id);
    if (r.start && r.start.y! < firstDatedYear() && r.src.some((s) => s.id === 'source/wikidata')) early++;
  }
  assert.deepEqual(left, []);
  assert.ok(early > 0, 'Testland has an early year from Wikidata');
});

test('every record of a person in the museum went through the guard', waitFor('person'), () => {
  let living = 0;
  for (const r of allRecords(['person'])) {
    if (!mayBeLiving(r as never)) continue;
    living++;
    const line = JSON.stringify(r);
    assert.equal(recordLine(JSON.parse(line)), line, r.id);
  }
  assert.ok(living > 0, 'Testland has a person who may be living');
});

test('no record that an account, a page or a guide of the search names is gone, and none that is gone is here', () => {
  const { gone } = loadFormer();
  const ids = new Set([...allRecords()].map((r) => r.id));
  const texts = idsInTexts();
  assert.ok(Object.keys(gone).length > 0 && ids.size > 0 && texts.size > 0);
  assert.deepEqual(Object.keys(gone).filter((id) => texts.has(id)), []);
  assert.deepEqual(Object.keys(gone).filter((id) => ids.has(id)), []);
});

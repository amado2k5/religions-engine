// What a religion needs of a record: its classes come from the schema and not from a list in the code, a date stays in the calendar of its source, and a relation of
// teacher and pupil says whether it is told or rests on evidence.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { basisProblems, datedProblems } from '../../tools/check/records.ts';
import { CLASSES, classOf } from '../../tools/ingest/lib/types.ts';
import { LINK_CLASSES } from '../../tools/ingest/lib/pictures.ts';
import { ENGINE } from '../../tools/lib/config.mjs';
import { schema } from '../../tools/lib/schema.ts';
import { recordView } from '../../site/kit/views.ts';
import { load } from '../../site/lib/store.ts';

const base = JSON.parse(readFileSync(join(ENGINE, 'schema/classes.json'), 'utf8')).classes;
const store = load();
const view = (id: string) => recordView(store, store.byId.get(id)!, { classIndex: {} });

test('the classes are those of the schema, the four of a religion among them', () => {
  assert.deepEqual([...CLASSES], Object.keys(schema('classes').classes as object));
  for (const c of ['tradition', 'passage', 'feast', 'practice']) { assert.ok(base[c].page, c); assert.equal(classOf(`${c}/x`), c); }
  assert.throws(() => classOf('dynasty/x'), /Unknown class/);
  for (const c of ['tradition', 'feast', 'practice', 'person']) assert.ok(LINK_CLASSES.includes(c), c);
  for (const c of ['source', 'media', 'story', 'passage']) assert.ok(!LINK_CLASSES.includes(c), c);
});

test('a date is kept and shown in the words and the calendar of its source, and nothing converts it', () => {
  const v = view('feast/test-lantern-day');
  assert.deepEqual(v.dates.map(({ text, calendar, hijri }) => [text, calendar, hijri]), [['the first day of the third test month', 'Hebrew calendar', undefined]]);
  assert.equal(store.byId.get('feast/test-lantern-day')!.start, undefined);
  const cal = schema('calendars').calendars as Record<string, string>;
  const of = (dated: unknown) => datedProblems({ id: 'feast/x', dated } as never, cal).join('; ');
  assert.equal(of(undefined), '');
  assert.equal(of([{ k: 'on', cal: 'vikrama', t: 'the full moon of the first month' }]), '');
  assert.match(of([]), /is a list/);
  assert.match(of([{ k: 'on', cal: 'lunar', t: 'x' }]), /"lunar" is not in schema\/calendars\.json/);
  assert.match(of([{ k: 'on', cal: 'constructor', t: 'x' }]), /not in schema/);
  assert.match(of([{ k: 'when', cal: 'hebrew', t: 'x' }]), /start, end or on/);
  assert.match(of([{ k: 'on', cal: 'hebrew', t: ' ' }]), /words of the source/);
  assert.match(of([{ k: 'on', cal: 'hebrew', t: 'x', y: 2026 }]), /"y" is no key/);
});

test('a relation of teacher and pupil or of two communities states its basis and its own source', () => {
  const src = [{ id: 'source/a' }];
  const of = (q?: object) => basisProblems({ id: 'person/x', src, rel: [['received_from', 'person/y', q as never]] }).join('; ');
  assert.equal(of({ basis: 'told', s: 0 }), '');
  assert.match(of(), /"basis": told or evidence.*name its source/);
  assert.match(of({ basis: 'maybe', s: 0 }), /basis/);
  assert.equal(basisProblems({ id: 'person/x', src, rel: [['member_of', 'group/y']] }).length, 0);
});

test('the page says what is told and what is evidence, from both sides, and where both are stated it says both', () => {
  const words = (id: string, other: string) => view(id).groups.flatMap((g) => (g.basis.has(other) ? [g.basis.get(other)] : []));
  assert.deepEqual(words('tradition/test-lower-house', 'tradition/test-faith'), ['by evidence']);
  assert.deepEqual(words('tradition/test-faith', 'tradition/test-upper-house'), ['as the tradition tells it']);
  assert.deepEqual(words('tradition/test-lower-house', 'tradition/test-upper-house'), ['as the tradition tells it; by evidence']);
  assert.deepEqual(words('tradition/test-upper-house', 'tradition/test-lower-house'), ['as the tradition tells it; by evidence']);
});

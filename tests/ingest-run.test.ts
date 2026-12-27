import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { readOrder } from '../tools/ingest/run.ts';
import { listFaults, type Family, type SelectedList } from '../tools/ingest/selected.ts';
import { identifierFits } from '../tools/ingest/lib/identifiers.ts';
import { waysIn } from '../tools/ingest/lib/ways.ts';
import { BLOCKED, findBlocked } from '../tools/safety/blocked.ts';
import { schema } from '../tools/lib/schema.ts';
import { ENGINE, TestMuseum } from './lib/ingest-museum.ts';

const CUP = 'objects/cup.json', PICTURE = 'pictures/cup.png', NEXT = ['--on', '2026-12-28'];
const later = (more: object = {}) => ({ timestamp_utc: '2026-12-27T10:00:00Z', ...more });

test('the first import gives the committed records, byte for byte, and a second run does nothing', (t) => {
  const m = new TestMuseum(t);
  const plan = m.ingest(['--plan']);
  assert.equal(plan.code, 0, plan.text);
  assert.match(plan.text, /write {2}object\/test-cup/);
  assert.ok(!m.has('ingest/ledger') && !m.record('object/test-cup'), 'a plan writes nothing');
  const first = m.ingest();
  assert.equal(first.code, 0, first.text);
  for (const f of ['data/object/selected-first-00.jsonl', 'data/media/selected-first-00.jsonl', 'ingest/ledger/test-collection.jsonl', 'ingest/ledger/wikidata.jsonl', 'ingest/reports/joins.md', 'ingest/reports/missing.json']) assert.equal(m.read(f), readFileSync(join(ENGINE, 'fixture', f), 'utf8'), f);
  const before = m.snapshot();
  const second = m.ingest(NEXT);
  assert.equal(second.code, 0, second.text);
  assert.match(second.text, /base: nothing new\nfirst-objects: nothing new/);
  assert.deepEqual(m.snapshot(), before);
});

test('an import without a day, without its harvest or with a report inside the repository changes nothing', (t) => {
  const m = new TestMuseum(t);
  assert.equal(m.ingest().code, 0);
  const before = m.snapshot();
  assert.match(m.ingest([]).text, /--on/);
  assert.match(m.ingest(['--on', '2026-02-30']).text, /is no day/);
  assert.match(m.ingest([...NEXT, '--blocked-report', join(m.root, 'x.json')]).text, /stays out of/);
  assert.match(m.ingest([...NEXT, '--blocked-report', join(ENGINE, 'x.json')]).text, /stays out of/);
  renameSync(m.raw, `${m.raw}-away`);
  const away = m.ingest(NEXT);
  assert.equal(away.code, 1);
  assert.match(away.text, /is the disk there/);
  assert.deepEqual(m.snapshot(), before);
});

test('a file that is away for the moment takes nothing back', (t) => {
  const m = new TestMuseum(t);
  assert.equal(m.ingest().code, 0);
  const [record, picture, ledger] = [m.record('object/test-cup'), m.record('media/test-cup'), m.ledger()];
  for (const f of [CUP, PICTURE, 'wikidata/Q90000020.json']) renameSync(join(m.raw, f), join(m.raw, `${f}.away`));
  assert.equal(m.ingest(NEXT).code, 0);
  assert.deepEqual([m.record('object/test-cup'), m.record('media/test-cup'), m.ledger()], [record, picture, ledger]);
});

test('a changed file is imported again and its record keeps its id', (t) => {
  const m = new TestMuseum(t);
  assert.equal(m.ingest().code, 0);
  const old = m.ledger();
  m.harvest('harvest_manifest-two.jsonl', m.file(CUP, '{"id":"T.7","title":"Test Cup","note":"Changed."}', later({ source_url: 'https://collection.example/new/7' })));
  const got = m.ingest(NEXT);
  assert.equal(got.code, 0, got.text);
  assert.match(got.text, /0 new, 1 changed, 2 as before/);
  assert.equal(m.record('object/test-cup')!.src[0]!.url, 'https://collection.example/new/7');
  assert.equal(m.record('object/test-cup')!.src[0]!.at, '2026-12-27');
  const now = m.ledger();
  assert.deepEqual(now.map((l) => l.on), ['2026-12-28', '2026-12-27', '2026-12-27'], 'only the changed line has a new day');
  assert.notEqual(now[0]!.sha256, old[0]!.sha256);
});

test('a withdrawn line takes its statements with it, and the record that has another source stays', (t) => {
  const m = new TestMuseum(t);
  assert.equal(m.ingest().code, 0);
  m.publish();
  m.harvest('withdrawn.jsonl', { local_path: CUP, source: 'test-collection', source_id: 'T.7', source_url: '', status: 'withdrawn', reason: 'closed', date: '2026-12-27' });
  const got = m.ingest(NEXT);
  assert.equal(got.code, 0, got.text);
  const cup = m.record('object/test-cup')!;
  assert.deepEqual(cup.src, [{ id: 'source/test-book', loc: 'p. 30' }]);
  assert.deepEqual([cup.desc, cup.ext, cup.x], [undefined, undefined, undefined], 'what only the file said, by the numbers in x.s');
  assert.deepEqual([cup.facts, cup.start, cup.names?.[0]?.s, cup.rel], [undefined, undefined, 0, [['in_reign_of', 'person/test-ruler-one', { s: 0 }]]]);
  assert.ok(!m.ledger().some((l) => l.path === CUP));
  assert.match(m.read('ingest/reports/withdrawn-2026-12-28.md'), /`object\/test-cup` lost what only that file said \(1 source, 2 facts, 2 edges\)/);
});

test('a published record whose only line is withdrawn leaves a redirect, and comes back with its line', (t) => {
  const m = new TestMuseum(t);
  // The book is taken away, so the record rests on the file alone.
  m.list((l) => { const r = l.records[0]!; r.src.pop(); delete r.names; delete r.x; r.rel!.pop(); });
  assert.equal(m.ingest().code, 0);
  m.publish();
  m.harvest('harvest_manifest-two.jsonl', { ...m.lineOf(CUP), ...later({ license_class: 'withdrawn', withdrawn: true, reason: 'closed' }) });
  assert.match(m.ingest(['--plan']).text, /remove object\/test-cup/);
  assert.ok(m.record('object/test-cup'), 'a plan removes nothing');
  const got = m.ingest(NEXT);
  // The index of the media still holds the preview card of the record: the pack tool takes it out.
  assert.deepEqual(got.text.split('\n').filter((l) => l.startsWith('FAIL')).map((l) => l.split(/\s+/)[1]), ['licences']);
  assert.doesNotMatch(got.text, /FAIL {2}(?:addresses|schema|sources|ids)/);
  assert.equal(m.record('object/test-cup'), undefined);
  assert.equal(m.json<{ former: Record<string, string> }>('schema/former.json').former['object/test-cup'], 'place/test-ruin-delta');
  assert.equal(m.record('media/test-cup')!.rel, undefined, 'the picture does not name it any more');
  assert.match(m.read('ingest/reports/withdrawn-2026-12-28.md'), /`object\/test-cup` is removed; its address leads to `place\/test-ruin-delta`/);

  m.harvest('harvest_manifest-three.jsonl', { ...m.lineOf(CUP), timestamp_utc: '2026-12-28T10:00:00Z' });
  const back = m.ingest(['--on', '2026-12-29']);
  assert.equal(back.code, 0, back.text);
  assert.ok(m.record('object/test-cup'));
  assert.ok(!('object/test-cup' in m.json<{ former: Record<string, string> }>('schema/former.json').former), 'a living id has no redirect');
});

test('a withdrawn picture goes, with every img that names it', (t) => {
  const m = new TestMuseum(t);
  assert.equal(m.ingest().code, 0);
  m.harvest('harvest_manifest-two.jsonl', { ...m.lineOf(PICTURE), ...later({ status: 'withdrawn' }) });
  const got = m.ingest(NEXT);
  assert.doesNotMatch(got.text, /FAIL {2}(?:addresses|schema|sources|ids)/);
  assert.equal(m.record('media/test-cup'), undefined);
  assert.equal(m.record('object/test-cup')!.img, undefined);
  assert.equal(m.json<{ former: Record<string, string> }>('schema/former.json').former['media/test-cup'], undefined, 'a picture has no page');
});

test('a statement that disagrees with the class of its line is not copied, and is listed', (t) => {
  const m = new TestMuseum(t);
  m.harvest('harvest_manifest-two.jsonl', { ...m.lineOf(PICTURE), ...later({ license: 'CC BY-NC 4.0' }) });
  m.ingest();
  assert.equal(m.record('media/test-cup'), undefined);
  assert.ok(m.record('object/test-cup') && !m.record('object/test-cup')!.img);
  assert.match(m.read('ingest/reports/held.md'), /`pictures\/cup\.png`: not copied: the class is "cc-by", and the engine reads "nc".*CC BY-NC 4\.0/);
});

test('the bytes of a file that are not those of its line give nothing', (t) => {
  const m = new TestMuseum(t);
  m.harvest('harvest_manifest-two.jsonl', { ...m.lineOf(PICTURE), ...later({ sha256: '0'.repeat(64) }) });
  m.ingest();
  assert.equal(m.record('media/test-cup'), undefined);
  assert.match(m.read('ingest/reports/held.md'), /the file is not the one of its line/);
});

// The name comes from the list itself and is never written or printed here.
test('a blocked line stays at the door, and only the number of its entry is written, outside the repository', (t) => {
  const entry = BLOCKED.findIndex((b, i) => findBlocked(b.label).some((h) => h.entry === i + 1)) + 1;
  assert.ok(entry > 0);
  const name = BLOCKED[entry - 1]!.label;
  const m = new TestMuseum(t);
  m.harvest('harvest_manifest-two.jsonl', { ...m.lineOf(CUP), ...later({ title: name }) }, { ...m.lineOf(PICTURE), ...later({ publisher: name }) });
  const got = m.ingest(['--on', '2026-12-27', '--blocked-report', m.out]);
  assert.ok(!m.record('media/test-cup'));
  assert.ok(!m.ledger().some((l) => l.path === CUP || l.path === PICTURE));
  assert.equal((JSON.parse(readFileSync(m.out, 'utf8')) as { steps: Record<string, Record<string, number>> }).steps['first-objects']![String(entry)], 2);
  assert.match(got.text, /held back 2 line/);
  const said = [got.text, readFileSync(m.out, 'utf8'), ...Object.entries(m.snapshot()).filter(([f]) => f.startsWith('ingest/') || f.startsWith('data/')).map(([, v]) => v)];
  assert.ok(said.every((s) => !s.includes(name)), 'a text holds the name');
});

test('a join that rests on a name alone is refused, and the report says what was compared', (t) => {
  const m = new TestMuseum(t);
  m.list((l) => { l.records[0]!.rel![2] = { rel: 'in_reign_of', name: 'Test Ruler One', class: 'person', q: { s: 1 } }; });
  assert.equal(m.ingest().code, 0);
  assert.ok(!m.record('object/test-cup')!.rel!.some((e) => e[0] === 'in_reign_of'));
  assert.match(m.read('ingest/reports/joins.md'), /"Test Ruler One" is not joined to `person\/test-ruler-one`: years no years and 200 to 260: nothing to compare; descriptions: one of the two has none/);
  assert.match(m.read('ingest/reports/held.md'), /a name alone joins nothing/);
});

test('the rules of the gate hold for every record of a list', (t) => {
  const m = new TestMuseum(t);
  const src = [{ id: 'source/test-book', loc: 'p. 31' }];
  m.list((l) => {
    l.records[0]!.desc = 'made-up cup of a test museum';
    l.records[0]!.src.push({ id: 'source/wikidata', line: 'wikidata/Q90000020.json' });
    l.records[0]!.ext = { wikidata: { id: 'Q90000020', line: 'wikidata/Q90000020.json' }, other: { id: 'X1', line: CUP } };
    l.records.push(
      { id: 'person/test-new-ruler', kind: 'person', label: 'Test New Ruler', start: { y: 1100 }, end: { y: 1150 }, src, rel: [['held_office', 'topic/test-craft', { from: 1300 }], ['lived_in', 'place/test-town-alpha'], ['lived_in', 'place/nowhere']] },
      { id: 'person/test-ruler-again', kind: 'person', label: 'Test Ruler One', desc: 'Ruler of the first test dynasty', start: { y: 201 }, src },
      { id: 'object/test-skull', kind: 'artefact', label: 'Human skull from a test grave', start: { y: 300 }, src, rel: [['found_at', 'place/test-ruin-delta']] },
      { id: 'person/test-prophet', kind: 'person', label: 'Test Person', desc: 'Prophet of Israel', start: { y: 1100 }, src, img: ['media/test-1'], rel: [['lived_in', 'place/test-town-alpha']] },
    );
  });
  m.ingest();
  const held = m.read('ingest/reports/held.md');
  assert.equal(m.record('object/test-cup')!.desc, undefined);
  assert.match(held, /its description is refused/);
  assert.deepEqual(m.record('object/test-cup')!.ext, { wikidata: 'Q90000020' });
  assert.match(held, /the identifier other X1 is left out/);
  assert.deepEqual(m.record('person/test-new-ruler')!.rel, [['lived_in', 'place/test-town-alpha']]);
  assert.match(held, /held_office topic\/test-craft lies outside the years/);
  assert.match(held, /`place\/nowhere` is left out/);
  assert.equal(m.record('person/test-ruler-again'), undefined);
  assert.match(held, /the museum has it as `person\/test-ruler-one`/);
  assert.deepEqual(m.record('object/test-skull')!.flags, ['human-remains']);
  assert.deepEqual([m.record('person/test-prophet')!.flags, m.record('person/test-prophet')!.img], [['no-depiction'], undefined]);
});

test('no picture of a person who is never shown, and none with a holy word that nobody looked at', (t) => {
  const m = new TestMuseum(t);
  m.list((l) => { l.records[1]!.rel = [['depicts', 'person/test-figure-never-shown', { s: 0 }]]; });
  m.ingest();
  assert.equal(m.record('media/test-cup'), undefined);
  assert.match(m.read('ingest/reports/held.md'), /a picture of person\/test-figure-never-shown, who is never shown/);
  m.list((l) => { l.records[1]!.rel = [['depicts', 'object/test-cup', { s: 0 }]]; l.records[1]!.desc = 'A cup with the prophet Yunus'; });
  m.ingest(NEXT);
  const picture = m.record('media/test-cup');
  assert.ok(!picture || (picture.flags?.includes('prophet-depiction') && !picture.file));
  assert.equal(m.record('object/test-cup')!.img, undefined);
});

test('a step that is asked for by name waits for the steps before it', (t) => {
  const m = new TestMuseum(t);
  assert.match(m.ingest(['first-objects', '--on', '2026-12-27']).text, /"base" comes first/);
  assert.match(m.ingest(['base', '--on', '2026-12-27']).text, /base: lines/);
  assert.equal(m.ingest(['first-objects', '--on', '2026-12-27']).code, 0);
  assert.ok(m.record('object/test-cup'));
  assert.match(m.ingest(['no-step', '--on', '2026-12-27']).text, /no such step/);
});

test('the order of the stages is fixed', () => {
  const step = (name: string, stage: string, more: object = {}) => ({ name, run: 'base', stage, ...more });
  assert.equal(readOrder({ steps: [step('a', 'base'), step('b', 'objects'), step('c', 'objects')] }).length, 3);
  assert.throws(() => readOrder({ steps: [step('a', 'objects'), step('b', 'places')] }), /order of the stages is fixed/);
  assert.throws(() => readOrder({ steps: [step('a', 'flags')] }), /"stage" is one of/);
  assert.throws(() => readOrder({ steps: [step('a', 'base', { run: '../x.ts' })] }), /"run" is one of/);
  assert.throws(() => readOrder({ steps: [step('a', 'base', { run: 'selected' })] }), /"list" names a file/);
  assert.throws(() => readOrder({}), /steps/);
});

test('a list with a mistake is refused as a whole', () => {
  const faults = (records: object[]) => listFaults({ v: 1, about: 'x', by: 'y', records } as unknown as SelectedList, schema('predicates').predicates, schema('kinds').kinds);
  const good = { id: 'object/test-x', kind: 'vessel', label: 'X', src: [{ id: 'source/a', line: 'a/1' }, { id: 'source/b', loc: 'p. 1' }], facts: [{ k: 'a', v: 1, s: 1 }] };
  assert.deepEqual(faults([good]), []);
  for (const [change, says] of [
    [{ facts: [{ k: 'a', v: 1 }] }, /names no source/], [{ lic: 'cc0' }, /comes from the manifest line/], [{ kind: 'nothing' }, /no kind/], [{ src: [{ id: 'source/a' }], facts: undefined }, /neither a manifest line nor a place/],
    [{ ext: { wikidata: 'Q1' } }, /no identifier is typed/], [{ rel: [['no_such', 'place/x', { s: 0 }]] }, /no predicate/], [{ id: 'Object/X' }, /<class>\/<slug>/],
  ] as const) assert.match(faults([{ ...good, ...change }]).join('\n'), says);
  assert.match(faults([good, good]).join(), /twice/);
});

test('"own" in a list by hand is what the registry says of the subject, and nothing else', () => {
  const subjects = [{ id: 'state/a', home: 'christianity' }, { id: 'state/b', home: null }, { id: 'topic/c', home: 'im' }] as unknown as Family['subjects'];
  const faults = (change: object, slug = 'judaism') => listFaults({ v: 1, about: 'x', by: 'y', records: [{ id: 'state/a', kind: 'empire', label: 'A', src: [{ id: 'source/a', loc: 'p. 1' }], ...change }] } as unknown as SelectedList, schema('predicates').predicates, schema('kinds').kinds, { slug, subjects }).join('\n');
  const tie = 'It ruled Mosul from 1534.';
  assert.equal(faults({ own: 'christianity', tie }), '');
  assert.equal(faults({ id: 'topic/c', kind: 'script', own: 'im', tie }), '');
  assert.equal(faults({ id: 'state/b' }), '');
  assert.equal(faults({}, 'christianity'), '');
  assert.match(faults({ tie }), /must carry "own": "christianity"/);
  assert.match(faults({ own: 'hinduism', tie }), /"own" is "hinduism", and the home of the subject is "christianity"/);
  assert.match(faults({ own: 'christianity' }), /does not state its tie/);
  assert.match(faults({ own: 'christianity', tie }, 'christianity'), /this museum is the home/);
  assert.match(faults({ id: 'state/b', own: 'christianity', tie }), /has no home/);
  assert.match(faults({ id: 'state/other', own: 'im', tie }), /this id is none of them/);
});

test('a list by hand brings in the short record of a subject of another museum, with its key', (t) => {
  const m = new TestMuseum(t);
  const add = (more: object) => m.list((l) => { l.records = l.records.filter((r) => r.id !== 'topic/arabic-script'); l.records.push({ id: 'topic/arabic-script', kind: 'script', label: 'Arabic script', desc: 'A made-up line of the test museum on the script of its stones.', src: [{ id: 'source/test-book', loc: 'p. 1' }], ...more } as unknown as (typeof l.records)[number]); });
  add({ own: 'im', tie: 'The stones of Testland carry it.' });
  const run = m.ingest();
  assert.equal(run.code, 0, run.text);
  const rec = m.record('topic/arabic-script')!;
  assert.deepEqual([rec.own, rec.prov.by], ['im', 'ingest/selected-first']);
  add({ tie: 'x' });
  assert.match(m.ingest().text, /must carry "own": "im"/);
});

test('an identifier needs its own name beside it in the file', () => {
  const file = [{ entities: [{ id: 'Q1', labels: { en: { value: 'Test Cup' } } }, { id: 'Q2', labels: { en: 'Other' } }] }];
  assert.equal(identifierFits(file, 'Q1', ['test cup']), true);
  assert.equal(identifierFits(file, 'Q2', ['Test Cup']), false);
  assert.equal(identifierFits(file, 'Q3', ['Test Cup']), undefined);
});

test('no tool of the import has a way to the shard writer but the gate', async () => {
  const dir = join(ENGINE, 'tools', 'ingest');
  // The gate with its parts, the runner that keeps the stamps, and the tools that a person runs by hand on files that are no records of an import (passages.ts writes texts/, which the check `safety` reads like every file; the compact file of Wikidata goes into the work folder; the chooser writes the list that the importer reads). The memory of the file sizes has its one file outside every repository (states-memory.test.ts).
  const own = ['content-ids.ts', 'former.ts', 'honorifics.ts', 'lib/gate.ts', 'lib/jsonl.ts', 'lib/ledger.ts', 'lib/manifest.ts', 'lib/reports.ts', 'lib/shards.ts', 'lib/states-memory.ts', 'lib/ways.ts', 'passages.ts', 'quran-grams.ts', 'retidy.ts', 'run.ts', 'wikidata-choose.ts', 'wikidata-compact.ts'];
  const found = (readdirSync(dir, { recursive: true }) as string[]).filter((f) => f.endsWith('.ts') && waysIn(readFileSync(join(dir, f), 'utf8')).length).sort();
  assert.deepEqual(found, own);
  for (const text of ["import { writeShards } from 'x'", "const { takeShardKey: k } = m", "import * as fs from 'node:fs'", "import fs from 'fs'", "import { writeFileSync as w } from 'node:fs'", "import { rm } from 'node:fs/promises'", "await import('node:fs')", 'await import(name)', "await import('a' + b)",
    "import { execFileSync } from 'node:child_process'", "process.getBuiltinModule('fs')", 'new Function(t)', "import { Shards } from './x'", "import x from './lib/shards.ts'", 'writeLedger(a, b)', "export * from 'node:fs'"]) assert.ok(waysIn(text).length, text);
  for (const text of ["import { existsSync, readFileSync } from 'node:fs'", "import { Gate, type ImportRun } from './lib/gate.ts'", "await import('sharp')"]) assert.deepEqual(waysIn(text), [], text);
  await import('../tools/ingest/lib/gate.ts');
  const { takeShardKey, writeShards } = await import('../tools/ingest/lib/jsonl.ts');
  assert.throws(() => writeShards('object', 'test-none', []), /through the gate/);
  assert.throws(() => takeShardKey(), /taken/);
  assert.ok(!existsSync(join(ENGINE, 'fixture', 'data', 'object', 'test-none-00.jsonl')));
});

test('the address of a record without a place and a holder leads to the list of its class, on the site too', (t) => {
  const m = new TestMuseum(t);
  m.list((l) => { const r = l.records[0]!; r.src.pop(); delete r.names; delete r.rel; });
  assert.equal(m.ingest().code, 0);
  m.publish();
  m.harvest('withdrawn.jsonl', { ...m.lineOf(CUP), date: '2026-12-27' });
  assert.doesNotMatch(m.ingest(NEXT).text, /FAIL {2}(?:addresses|schema|sources|ids)/);
  assert.equal(m.json<{ former: Record<string, string> }>('schema/former.json').former['object/test-cup'], 'object');
  const out = join(m.dir, 'dist');
  const build = `const { build } = await import(${JSON.stringify(join(ENGINE, 'site', 'build.ts'))}); await build({ out: ${JSON.stringify(out)} });`;
  execFileSync(process.execPath, ['--input-type=module', '-e', build], { cwd: ENGINE, env: { ...process.env, MUSEUM_ROOT: m.root }, stdio: 'pipe' });
  const { map } = JSON.parse(readFileSync(join(out, '_meta', 'redirects.json'), 'utf8')) as { map: Record<string, string> };
  assert.equal(map['/object/test-cup/'], '/all/object/');
  assert.ok(existsSync(join(out, 'all', 'object', 'index.html')));
});

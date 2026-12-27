// Whole imports of a made-up museum, one test for each way in which an import could keep, lose or let through what it must not.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { safeRow, type HeldRow } from '../tools/ingest/lib/reports.ts';
import { BLOCKED, findBlocked } from '../tools/safety/blocked.ts';
import { ENGINE, TestMuseum } from './lib/ingest-museum.ts';

type T = { after(f: () => void): void };
const CUP = 'objects/cup.json', PICTURE = 'pictures/cup.png', QID = 'wikidata/Q90000020.json', NEXT = ['--on', '2026-12-28'], THIRD = ['--on', '2026-12-29'];
/** An entry of the list whose own label catches it. */
const FIRST = BLOCKED.findIndex((b, i) => findBlocked(b.label).some((h) => h.entry === i + 1));
const later = (more: object = {}) => ({ timestamp_utc: '2026-12-27T10:00:00Z', ...more });
const former = (m: TestMuseum) => m.json<{ former: Record<string, string> }>('schema/former.json').former;
const held = (m: TestMuseum) => m.read('ingest/reports/held.md');
const stamps = (m: TestMuseum) => m.json<{ steps: { name: string }[] }>('ingest/stamps.json').steps.map((s) => s.name);

const src = (n: string) => [{ id: 'source/test-collection', loc: n, url: `https://collection.example/${n}` }];
const jar = (more: object = {}) => ({ id: 'object/test-jar', kind: 'vessel', label: 'Test Jar', start: { y: 240 }, src: src('T.8'), rel: [['found_at', 'place/test-ruin-delta']], ...more });
const photo = (more: object = {}) => ({ id: 'media/test-jar', kind: 'photograph', label: 'Test Jar from the side', page: 'https://collection.example/8', src: src('T.8/picture'), ...more });
/** A museum with one step of its own that gives the new and the changed records alone. */
function partial(t: T, give: Parameters<TestMuseum['partial']>[1], more: Parameters<TestMuseum['partial']>[2] = {}): TestMuseum {
  const m = new TestMuseum(t);
  m.harvest('harvest_manifest-jar.jsonl', m.file('objects/jar.json', '{"id":"T.8","title":"Test Jar"}'), { ...m.lineOf(PICTURE), ...m.file('pictures/jar.png', 'made-up bytes'), license: m.lineOf(PICTURE).license, license_class: m.lineOf(PICTURE).license_class });
  m.steps(m.partial('jars', give, more));
  return m;
}
const lineOfJar = (m: TestMuseum, file = 'objects/jar.json') => m.read('../raw/manifests/harvest_manifest-jar.jsonl').split('\n').filter(Boolean).map((l) => JSON.parse(l) as Record<string, unknown>).find((l) => l.local_path === file)!;

// 1
test('in a step that gives the new and the changed alone, a line that closes takes its picture with it', (t) => {
  const m = partial(t, [{ rec: photo(), lines: [['pictures/jar.png']] }]);
  m.ingest();
  assert.equal(m.record('media/test-jar')!.lic, 'cc-by');
  m.harvest('harvest_manifest-two.jsonl', { ...lineOfJar(m, 'pictures/jar.png'), ...later({ license_class: 'read-only', license: 'All rights reserved' }) });
  m.ingest(NEXT);
  assert.equal(m.record('media/test-jar'), undefined);
  assert.ok(!m.ledger().some((l) => l.path === 'pictures/jar.png'), 'a line that gives nothing is not in the ledger');
  assert.match(m.read('ingest/reports/withdrawn-2026-12-28.md'), /`pictures\/jar\.png`: the line changed; it does not give `media\/test-jar` any more/);
});

test('in a step that gives the new and the changed alone, other bytes that give another record take the old one back', (t) => {
  const m = partial(t, [{ rec: jar(), lines: [['objects/jar.json']] }]);
  m.ingest();
  m.publish();
  assert.ok(m.record('object/test-jar'));
  m.harvest('harvest_manifest-two.jsonl', m.file('objects/jar.json', '{"id":"T.9","title":"Test Bowl"}', later()));
  m.partial('jars', [{ rec: jar({ id: 'object/test-bowl', label: 'Test Bowl' }), lines: [['objects/jar.json']] }]);
  m.ingest(NEXT);
  assert.ok(m.record('object/test-bowl'));
  assert.equal(m.record('object/test-jar'), undefined);
  assert.equal(former(m)['object/test-jar'], 'place/test-ruin-delta');
  assert.match(m.read('ingest/reports/withdrawn-2026-12-28.md'), /`object\/test-jar` is removed; its address leads to `place\/test-ruin-delta`/);
  m.harvest('withdrawn.jsonl', { ...lineOfJar(m), date: '2026-12-28' });
  m.ingest(THIRD);
  assert.deepEqual([m.record('object/test-bowl'), m.record('object/test-jar')], [undefined, undefined]);
});

// 2
test('other words of the licence are read again, though the class and the bytes are the same', (t) => {
  const m = partial(t, [{ rec: photo(), lines: [['pictures/jar.png']] }]);
  m.ingest();
  assert.match(String(m.ledger().find((l) => l.path === 'pictures/jar.png')!.statement), /^[0-9a-f]{64}$/);
  m.harvest('harvest_manifest-two.jsonl', { ...lineOfJar(m, 'pictures/jar.png'), ...later({ license: 'CC BY-NC 4.0' }) });
  assert.match(m.ingest(NEXT).text, /jars: lines: 0 new, 1 changed/);
  assert.equal(m.record('media/test-jar'), undefined);
});

// 3
test('an importer writes no record from a line that it did not ask for, or that is closed', (t) => {
  const asks = partial(t, [{ rec: jar(), lines: [['objects/jar.json']] }], { want: [], all: true });
  assert.match(asks.ingest().text, /objects\/jar\.json: the step did not ask for this line/);
  assert.equal(asks.record('object/test-jar'), undefined);

  const entry = BLOCKED.find((b, i) => findBlocked(b.label).some((h) => h.entry === i + 1))!;
  for (const [change, says] of [[{ status: 'withdrawn' }, /cannot be used in this run/], [{ title: entry.label }, /cannot be used in this run/], [{ file_size_bytes: 1 }, /cannot be used in this run/]] as const) {
    const m = partial(t, [{ rec: jar(), lines: [['objects/jar.json']] }], { all: true });
    m.harvest('harvest_manifest-two.jsonl', { ...lineOfJar(m), ...later(change) });
    assert.match(m.ingest().text, says);
    assert.equal(m.record('object/test-jar'), undefined);
  }
  const reads = partial(t, [{ rec: jar(), lines: [[CUP]], reads: ['objects/jar.json'] }], { want: [CUP], all: true });
  assert.match(reads.ingest().text, /objects\/jar\.json: the step did not ask for this line/);
  assert.equal(reads.record('object/test-jar'), undefined);
  const shut = partial(t, [{ rec: jar(), lines: [['objects/jar.json']] }], { all: true });
  shut.harvest('harvest_manifest-two.jsonl', { ...lineOfJar(shut), ...later({ license_class: 'nkcr', license: 'No known copyright restrictions' }) });
  shut.ingest();
  assert.equal(shut.record('object/test-jar'), undefined);
  assert.match(held(shut), /`object\/test-jar`: not written: it rests on `objects\/jar\.json`, which may not be copied/);
});

test('a line of a link-only class gives facts and a link, and never words or a picture', (t) => {
  const make = (rec: object, change: object = { license_class: 'read-only', license: 'Read only' }, lines = [['objects/jar.json']]) => {
    const m = partial(t, [{ rec, lines }], { all: true, code: "for (const u of ['picture', 'text', 'data']) if (want.includes('objects/jar.json') && gate.usable('objects/jar.json') && gate.licence('objects/jar.json', u).copy) throw new Error('copied');" });
    m.harvest('harvest_manifest-two.jsonl', { ...lineOfJar(m), ...later(change) }, { ...lineOfJar(m, 'pictures/jar.png'), ...later(change) });
    return { m, text: m.ingest().text };
  };
  const facts = [{ k: 'accession number', v: 'T.8' }], open = jar({ facts, names: [{ t: 'Test Pot', lang: 'en' }], src: [{ id: 'source/test-collection', loc: 'T.8' }] });
  for (const change of [{ license_class: 'read-only', license: 'Read only' }, { license_class: 'unknown', license: 'metadata: open API (facts); image: not saved' }]) {
    const { m, text } = make(open, change);
    assert.doesNotMatch(text, /copied/);
    const got = m.record('object/test-jar')!;
    assert.deepEqual([got.facts, got.start, got.rel, got.names?.[0]?.t], [facts, { y: 240 }, [['found_at', 'place/test-ruin-delta']], 'Test Pot']);
    assert.equal(got.src[0]!.url, lineOfJar(m).source_url, 'the address of the page of the holder');
    assert.ok(m.ledger().some((l) => l.path === 'objects/jar.json'));
  }
  for (const [more, says] of [[{ desc: 'A jar of the test museum in the words of its holder' }, /a description would be copied/], [{ x: { summary: 'Words of the holder' } }, /x\.summary/], [{ credit: 'Test Maker' }, /a credit line/],
    [{ facts: [{ k: 'caption', v: 'Words' }] }, /the fact "caption"/], [{ facts: [{ k: 'use', v: 'words '.repeat(40) }] }, /the fact "use"/]] as const) {
    const { m } = make({ ...open, ...more });
    assert.equal(m.record('object/test-jar'), undefined, JSON.stringify(more));
    assert.match(held(m), says);
  }
  // A sentence that rests on another source stands; the same one on the row of the link does not.
  const two = (s: number) => jar({ desc: 'A jar that the test book describes', start: { y: 240, s: 0 }, rel: [['found_at', 'place/test-ruin-delta', { s: 0 }]], x: { s: { desc: s } }, src: [...src('T.8'), { id: 'source/test-book', loc: 'p. 30' }] });
  assert.ok(make(two(1)).m.record('object/test-jar')!.desc);
  assert.equal(make(two(0)).m.record('object/test-jar'), undefined);
  const { m } = make(photo(), undefined, [['pictures/jar.png']]);
  assert.equal(m.record('media/test-jar'), undefined);
  assert.match(held(m), /`media\/test-jar`: not written/);
  for (const change of [{ status: 'withdrawn' }, { title: BLOCKED[FIRST]!.label }]) {
    const no = make(open, { license_class: 'read-only', license: 'Read only', ...change });
    assert.match(no.text, /cannot be used in this run/);
    assert.equal(no.m.record('object/test-jar'), undefined);
  }
});

test('an importer cannot reach the records, the ledger or the writer', (t) => {
  const reach = partial(t, [{ rec: jar(), lines: [['objects/jar.json']] }], { code: "for (const k of ['shards', 'entries', 'former', 'setLedger', 'retire', 'write', 'block']) if (run[k] !== undefined || gate[k] !== undefined) throw new Error('open: ' + k); if (Object.keys(run).concat(Object.keys(gate)).some((k) => /shard|pending|state/i.test(k))) throw new Error('open');" });
  assert.doesNotMatch(reach.ingest().text, /open/);
  assert.ok(reach.record('object/test-jar'));
  const seen = partial(t, [{ rec: jar(), lines: [['objects/jar.json']] }], { code: "const r = run.record('place/test-ruin-delta'); r.label = 'Changed'; r.src.length = 0;" });
  seen.ingest();
  assert.notEqual(seen.record('place/test-ruin-delta')!.label, 'Changed');
  const m = partial(t, [{ rec: jar(), lines: [['objects/jar.json']] }]);
  for (const line of ["import { writeFileSync } from 'node:fs';", `import { Shards } from ${JSON.stringify(join(ENGINE, 'tools/ingest/lib/shards.ts'))};`, "import './helper.ts';", `import ${JSON.stringify(join(ENGINE, 'tools/ingest/retidy.ts'))};`]) {
    m.write('tools/ingest/helper.ts', "import * as disk from 'node:fs';\nexport const x = disk;\n");
    const own = m.read('tools/ingest/jars.ts');
    m.write('tools/ingest/jars.ts', `${line}\n${own}`);
    assert.match(m.ingest().text, /is refused: an importer writes records through the gate alone/, line);
    m.write('tools/ingest/jars.ts', own);
  }
});

// 4
test('a statement on the metadata lets no picture through, and is listed', (t) => {
  const m = partial(t, [{ rec: photo(), lines: [['pictures/jar.png']] }]);
  m.harvest('harvest_manifest-two.jsonl', { ...lineOfJar(m, 'pictures/jar.png'), ...later({ license_class: 'cc0', license: 'CC0 1.0 metadata; image © 2015 The Museum' }) });
  m.ingest();
  assert.equal(m.record('media/test-jar'), undefined);
  assert.match(held(m), /`pictures\/jar\.png`: not copied: .*metadata/);
  assert.match(m.read('ingest/reports/manifest.md'), /pictures\/jar\.png/);
});

// 5. The name comes from the list itself and is never written or printed here.

test('no report of the repository says a blocked name, whichever way it comes', (t) => {
  assert.ok(FIRST >= 0);
  const name = BLOCKED[FIRST]!.label;
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const quiet = (m: TestMuseum, text: string) => {
    for (const [f, s] of Object.entries(m.snapshot())) if (/^(?:ingest\/reports|data|schema)\//.test(f)) assert.ok(!s.includes(name) && !(f.startsWith('ingest/reports') && s.includes(slug)), f);
    assert.ok(!text.includes(name), 'the screen');
  };
  // joins.md: the name that a list asks for.
  const m = new TestMuseum(t);
  m.list((l) => { l.records[0]!.rel![2] = { rel: 'in_reign_of', name, class: 'person', q: { s: 1 } }; });
  const got = m.ingest(['--on', '2026-12-27', '--blocked-report', m.out]);
  assert.match(m.read('ingest/reports/joins.md'), /a line that the content-safety rule holds back \(entry \d+/);
  quiet(m, got.text);
  assert.ok(!readFileSync(m.out, 'utf8').includes(name));
  assert.ok((JSON.parse(readFileSync(m.out, 'utf8')) as { rows: HeldRow[] }).rows.some((r) => r.report === 'joins.md' && r.entries.includes(FIRST + 1)));

  // held.md and manifest.md: a path, and the statement of a licence.
  const w = partial(t, []);
  w.harvest('harvest_manifest-two.jsonl', { ...w.file(`objects/${slug}/x.json`, '{}'), license_class: 'pd', license: 'Public domain' }, { ...lineOfJar(w), ...later({ license_class: 'cc0', license: `CC0 1.0, All rights reserved ${name}` }) });
  w.partial('jars', [{ rec: jar(), lines: [['objects/jar.json']] }], { want: ['objects/jar.json', `objects/${slug}/none.json`], all: true });
  quiet(w, w.ingest(['--on', '2026-12-27', '--quick']).text);
  assert.match(w.read('ingest/reports/manifest.md'), /holds back/);

  // withdrawn-<day>.md: a path of the ledger that the list catches later.
  const late = new TestMuseum(t);
  late.ingest();
  const dir = join(late.root, 'ingest', 'ledger'), file = join(dir, 'test-collection.jsonl');
  writeFileSync(file, readFileSync(file, 'utf8').replaceAll(CUP, `objects/${slug}/cup.json`));
  rmSync(join(late.root, 'ingest/stamps.json'));
  quiet(late, late.ingest(NEXT).text);
  const report = late.read('ingest/reports/withdrawn-2026-12-28.md');
  assert.match(report, /a line that the content-safety rule holds back \(entry \d+/);
});

test('every entry of the list is caught in a row of a report, and a row without one stays as it is', () => {
  const got: HeldRow[] = [];
  for (const [i, b] of BLOCKED.entries()) {
    if (!findBlocked(b.label).some((h) => h.entry === i + 1)) continue;
    const row = safeRow(`\`object/test-x\`, held_by: "${b.label}" is not joined: no record answers to the name`, 'joins.md', (h) => got.push(h));
    assert.match(row, /^a line that the content-safety rule holds back \(entry [\d, ]+\)$/, `entry ${i + 1}`);
    assert.ok(!got.at(-1)!.row.includes(b.label), `entry ${i + 1}`);
  }
  assert.equal(safeRow('`object/test-x`: a  row', 'held.md', () => assert.fail()), '`object/test-x`: a row');
});

// 6
test('a withdrawal reaches a path that is spelled in another way, and a line of the museum brings nothing back', (t) => {
  const m = new TestMuseum(t);
  m.ingest();
  m.harvest('withdrawn.jsonl', { local_path: `./${CUP.toUpperCase()}`, status: ' Withdrawn ', date: '2026-12-27' });
  m.ingest(NEXT);
  assert.ok(!m.ledger().some((l) => l.path === CUP));
  assert.deepEqual(m.record('object/test-cup')!.src, [{ id: 'source/test-book', loc: 'p. 30' }]);
  const before = m.snapshot();
  m.write('ingest/own-manifest.jsonl', JSON.stringify({ ...m.lineOf(CUP), ...later({ timestamp_utc: '2027-01-01T00:00:00Z' }) }) + '\n');
  assert.match(m.ingest(THIRD).text, /own-manifest\.jsonl names objects\/cup\.json, which the harvest withdrew/);
  rmSync(join(m.root, 'ingest/own-manifest.jsonl'));
  assert.deepEqual(m.snapshot(), before);
});

test('a symbolic link that leads out of the raw folder is never read', (t) => {
  const m = new TestMuseum(t);
  renameSync(join(m.raw, PICTURE), join(m.dir, 'outside.png'));
  symlinkSync(join(m.dir, 'outside.png'), join(m.raw, PICTURE));
  m.ingest();
  assert.equal(m.record('media/test-cup'), undefined);
  assert.match(held(m), /`pictures\/cup\.png`: refused: a symbolic link leads out of the raw folder/);
});

// 7
test('a file that was refused for its hash or its size is looked at again when it is whole, though its line did not change', (t) => {
  for (const wrong of ['other bytes', undefined]) {
    const m = new TestMuseum(t);
    const right = readFileSync(join(m.raw, PICTURE));
    const bad = Buffer.from(right); bad[bad.length - 1]! ^= 1;
    writeFileSync(join(m.raw, PICTURE), wrong ?? bad);
    assert.match(m.ingest().text, /1 file\(s\) are not those of their lines; the step gets no stamp/);
    assert.equal(m.record('media/test-cup'), undefined);
    assert.deepEqual(stamps(m), ['base']);
    assert.match(held(m), /`pictures\/cup\.png`: .*the next run looks again/);
    writeFileSync(join(m.raw, PICTURE), right);
    assert.equal(m.ingest(NEXT).code, 0);
    assert.ok(m.record('media/test-cup'));
    assert.deepEqual(stamps(m), ['base', 'first-objects']);
  }
});

// 8
test('an identifier joins only from a file that the step asked for, beside the name that is meant', (t) => {
  const make = (name: string, line: string, want: string[] = [line]) => {
    const m = new TestMuseum(t);
    m.harvest('harvest_manifest-two.jsonl', m.file('wikidata/Q90000021.json', '{"entities":{"Q90000021":{"id":"Q90000021","labels":{"en":{"value":"Test Holder One"}}}}}'));
    const holders = m.json<{ holders: Record<string, unknown>[] }>('schema/holders.json');
    holders.holders[0]!.wikidata = 'Q90000021';
    holders.holders[0]!.label = 'Test Holder One';
    m.write('schema/holders.json', holders);
    m.steps(m.partial('jars', [{ rec: jar(), lines: [['objects/cup.json']] }], { want: ['objects/cup.json', ...want], all: true,
      code: `const to = gate.join('test', { name: ${JSON.stringify(name)}, ext: { wikidata: { id: 'Q90000021', line: ${JSON.stringify(line)} } } }, ['holder']); gate.hold('test', 'joined to ' + to);` }));
    m.ingest();
    return `${held(m)}${m.read('ingest/reports/joins.md')}`;
  };
  const file = 'wikidata/Q90000021.json';
  assert.match(make('Test Holder One', file), /joined to holder\/test-holder-one[\s\S]*its file names "Test Holder One"/);
  for (const [name, line, want, says] of [
    ['Another Name', file, [file], /its file gives it another name/], ['Test Holder One', file, [], /no file of the harvest that this step asked for/],
    ['Test Holder One', '', [], /no file of the harvest/], ['Test Holder One', QID, [QID], /its file does not hold the wikidata identifier/],
  ] as const) { const text = make(name, line, [...want]); assert.match(text, says); assert.match(text, /joined to undefined/); }
});

// 9
test('the description of an identifier file is refused also when no source of the record names the file', (t) => {
  const m = new TestMuseum(t);
  const words = 'An ordinary sentence about a cup that somebody else wrote for another place.';
  m.harvest('harvest_manifest-two.jsonl', m.file(QID, JSON.stringify({ id: 'Q90000020', labels: { en: { value: 'Test Cup' } }, descriptions: { en: { value: words } } }), later()));
  m.list((l) => { l.records[0]!.desc = words; });
  m.ingest();
  assert.deepEqual(m.record('object/test-cup')!.ext, { wikidata: 'Q90000020' });
  assert.equal(m.record('object/test-cup')!.desc, undefined);
  assert.match(held(m), /is the description of a source, word for word/);
});

// 10
test('one run from nothing and two runs give the same bytes', (t) => {
  const make = () => {
    const m = new TestMuseum(t);
    // A record of the first step names one of the second.
    const books = m.has('schema/book-records.json') ? m.json<{ records: object[] }>('schema/book-records.json') : { records: [] };
    books.records.push({ id: 'object/test-lid', kind: 'vessel', label: 'Test Lid', src: [{ id: 'source/test-book', loc: 'p. 40' }], rel: [['found_at', 'place/test-ruin-delta'], ['part_of', 'object/test-cup'], ['held_by', 'holder/test-holder-one']], img: ['media/test-cup'] });
    m.write('schema/book-records.json', books);
    return m;
  };
  const once = make();
  once.ingest();
  assert.deepEqual(once.record('object/test-lid')!.rel!.map((e) => e[1]), ['place/test-ruin-delta', 'object/test-cup', 'holder/test-holder-one']);
  const bytes = (m: TestMuseum) => Object.fromEntries(Object.entries(m.snapshot()).filter(([f]) => /^(?:data|ingest|schema)\//.test(f)));
  const all = bytes(once);
  // The same steps in two runs.
  const twice = make();
  twice.ingest(['base', '--on', '2026-12-27']);
  assert.deepEqual(twice.record('object/test-lid')!.rel!.map((e) => e[1]), ['place/test-ruin-delta', 'holder/test-holder-one'], 'the edge waits for its record');
  assert.equal(twice.record('object/test-lid')!.img, undefined);
  twice.ingest();
  assert.deepEqual(bytes(twice), all);
  // Everything again, on the records of the first time.
  rmSync(join(once.root, 'ingest/stamps.json'));
  once.ingest();
  assert.deepEqual(bytes(once), all);
});

test('a step joins by name only to the records of the steps before it, also when a later step ran before', (t) => {
  const m = new TestMuseum(t);
  const ruler = { id: 'person/test-late-ruler', kind: 'person', label: 'Test Late Ruler', desc: 'A ruler of the last dynasty of the test museum', start: { y: 900 }, end: { y: 940 }, src: [{ id: 'source/test-collection', loc: 'T.9' }] };
  m.steps({ name: 'first-objects', run: 'selected', stage: 'objects', list: 'first' }, m.partial('jars', [{ rec: ruler, lines: [[CUP]] }]));
  const { id: _, kind: _k, label: name, src: _s, ...asked } = ruler;
  m.list((l) => { l.records[0]!.rel![2] = { rel: 'in_reign_of', name, class: 'person', ...asked, q: { s: 1 } }; });
  m.ingest();
  assert.ok(m.record(ruler.id));
  const [cup, joins] = [m.record('object/test-cup'), m.read('ingest/reports/joins.md')];
  assert.ok(!cup!.rel!.some((e) => e[1] === ruler.id));
  rmSync(join(m.root, 'ingest/stamps.json'));
  m.ingest();
  assert.deepEqual([m.record('object/test-cup'), m.read('ingest/reports/joins.md')], [cup, joins]);
});

// 11
test('base.ts alone says what is missing before it writes a byte', (t) => {
  const m = new TestMuseum(t);
  m.ingest();
  m.publish();
  const holders = m.json<{ holders: { id: string }[] }>('schema/holders.json');
  m.write('schema/holders.json', { ...holders, holders: [] });
  const before = m.snapshot();
  const base = (...args: string[]) => spawnSync(process.execPath, [join(ENGINE, 'tools/ingest/base.ts'), ...args], { cwd: m.root, encoding: 'utf8', env: { ...process.env, MUSEUM_ROOT: m.root, MUSEUM_RAW: m.raw, MUSEUM_WORK: join(m.dir, 'work'), MUSEUM_BASE_REF: 'published' } });
  const got = base();
  assert.equal(got.status, 2, got.stderr);
  assert.match(got.stderr, /--on/);
  assert.deepEqual(m.snapshot(), before);
  assert.equal(base('--on', '2026-12-28').status, 0);
  assert.equal(m.record(holders.holders[0]!.id), undefined);
  assert.ok(m.has('ingest/reports/withdrawn-2026-12-28.md'));
});

test('a step that stops leaves the count of the steps before it, and the counts of the hard block outlive their run', (t) => {
  const m = new TestMuseum(t);
  m.steps({ name: 'first-objects', run: 'selected', stage: 'objects', list: 'first' }, m.partial('stops', [], { code: "throw new Error('stopped late');" }));
  const count = () => m.json<{ classes: Record<string, { records?: number }> }>('ingest/reports/missing.json').classes.object;
  assert.match(m.ingest().text, /stopped late/);
  const first = JSON.stringify(count());
  m.list((l) => { l.records.push({ id: 'object/test-plate', kind: 'vessel', label: 'Test Plate', src: [{ id: 'source/test-book', loc: 'p. 32' }] }); });
  assert.match(m.ingest(NEXT).text, /stopped late/);
  assert.ok(m.record('object/test-plate'));
  assert.notEqual(JSON.stringify(count()), first, 'missing.json counts the new record');

  const b = new TestMuseum(t);
  b.harvest('harvest_manifest-two.jsonl', { ...b.lineOf(CUP), ...later({ title: BLOCKED[FIRST]!.label }) });
  b.ingest();
  assert.ok(existsSync(join(b.dir, 'work/ingest/blocked.json')));
  // Nothing is new, and the report is asked for only now.
  assert.match(b.ingest([...NEXT, '--blocked-report', b.out]).text, /first-objects: nothing new/);
  assert.equal((JSON.parse(readFileSync(b.out, 'utf8')) as { steps: Record<string, Record<string, number>> }).steps['first-objects']![String(FIRST + 1)], 1);
});

// 12
test('every import says what the manifests hold and what a person must decide, a plan too', (t) => {
  const m = new TestMuseum(t);
  const line = m.lineOf(CUP), { license_class: _, ...unclassed } = line;
  const many = Array.from({ length: 12 }, (_x, i) => ({ ...unclassed, local_path: `shape/${String(i).padStart(2, '0')}` }));
  const at = (local_path: string, more: object) => ({ ...line, local_path, ...more });
  m.harvest('harvest_manifest-two.jsonl', ...many, at('a/none', { license: 'No known copyright restrictions', license_class: 'pd' }), at('a/bare', { license: 'Public domain', license_class: 'pd' }), at('a/meta', { license: 'CC0 1.0 for the metadata' }),
    at('a/other', { license: 'CC BY 4.0' }), at('a/shut', { license: 'Read only', license_class: 'read-only' }), at('a/gone', { status: 'withdrawn' }));
  const got = m.ingest(['--plan']);
  assert.equal(got.code, 0, got.text);
  const report = m.read('ingest/reports/manifest.md');
  const section = (name: string) => report.split(`## ${name}\n`)[1]?.split('\n## ')[0] ?? '';
  assert.match(section('The manifests'), /2 files, 21 lines/);
  assert.match(section('The manifests'), /1 paths are withdrawn/);
  assert.match(section('Waiting'), /the file is not there: 5, such as `a\/bare`/);
  assert.match(section('Lines that cannot be read, by the reason'), /lacks license_class: 12, such as/);
  assert.equal(section('Lines that cannot be read, by the reason').match(/shape\//g)!.length, 10, 'at most ten examples');
  assert.match(section('Not copied, by the class of the ground work'), /read-only: 1, such as `a\/shut`/);
  const decide = section('For a person to decide');
  for (const [sort, path] of [['no known restrictions', 'none'], ['public domain without a reason', 'bare'], ['a licence of the metadata', 'meta'], ['the class and the statement disagree', 'other']]) assert.match(decide, new RegExp(`${sort}: 1, such as \`a/${path}\``));
});

// The derive tool
test('the derive tool finds an original by its manifest path, and trusts it by its hash', (t) => {
  const m = new TestMuseum(t);
  for (const f of ['derived/media']) rmSync(join(m.root, f), { recursive: true, force: true });
  m.ingest();
  const work = join(m.dir, 'work');
  const tool = (file: string, ...args: string[]) => {
    const r = spawnSync(process.execPath, [join(ENGINE, file), ...args], { cwd: m.root, encoding: 'utf8', env: { ...process.env, MUSEUM_ROOT: m.root, MUSEUM_RAW: join(m.dir, 'nowhere'), MUSEUM_WORK: work, MUSEUM_BASE_REF: 'published' } });
    return `${r.stdout}${r.stderr}`;
  };
  const failed = () => { const f = join(work, 'media-work/derive-failed.jsonl'); const s = existsSync(f) ? readFileSync(f, 'utf8') : ''; rmSync(f, { force: true }); return s; };
  const made = join(work, 'media/test/cup-400.avif');

  // Without the harvest: nothing is made, and the check does not pass a picture without its files.
  tool('tools/media/derive.ts');
  assert.match(failed(), /the file is not there|no such file/);
  assert.ok(!existsSync(made));
  const without = tool('bin/museum.ts', 'check', 'originals');
  assert.match(without, /FAIL {2}originals[\s\S]*media\/test-cup: has no derived file test\/cup-400\.avif/);

  const text = tool('tools/media/derive.ts', '--raw', m.raw);
  assert.ok(existsSync(made) && existsSync(join(work, 'media/test/cup-480.avif')), text);
  assert.doesNotMatch(failed(), /"test\/cup"/);
  const again = readFileSync(made);

  // Another file under the same path is refused, and so is a link out of the folder.
  const right = readFileSync(join(m.raw, PICTURE));
  rmSync(made);
  writeFileSync(join(m.raw, PICTURE), Buffer.concat([right, Buffer.from('x')]));
  tool('tools/media/derive.ts', '--raw', m.raw);
  assert.match(failed(), /"test\/cup".*not the one of its line/);
  rmSync(join(m.raw, PICTURE));
  writeFileSync(join(m.dir, 'outside.png'), right);
  symlinkSync(join(m.dir, 'outside.png'), join(m.raw, PICTURE));
  tool('tools/media/derive.ts', '--raw', m.raw);
  assert.match(failed(), /"test\/cup".*symbolic link/);
  assert.ok(!existsSync(made));
  rmSync(join(m.raw, PICTURE));
  writeFileSync(join(m.raw, PICTURE), right);
  tool('tools/media/derive.ts', '--raw', m.raw);
  assert.deepEqual(readFileSync(made), again);

  // The index names the files: the check passes, and says what it could not compare.
  mkdirSync(join(m.root, 'derived/media'), { recursive: true });
  // The hash of a file of the test museum is the hash of its key (tests/lib/fixture.ts): the look at the cup in content/reviews/media.json names it.
  const row = (k: string) => JSON.stringify({ k, h: createHash('sha256').update(k).digest('hex'), n: 1, p: 'pack-0001.tar' });
  const base = JSON.parse(readFileSync(join(ENGINE, 'fixture/derived/media/packs.json'), 'utf8')) as object;
  m.write('derived/media/packs.json', base);
  m.write('derived/media/files-00.jsonl', ['test/cup-400.avif', 'test/cup-480.avif'].map(row).join('\n') + '\n');
  assert.match(tool('bin/museum.ts', 'check', 'originals'), /ok {4}originals .*0 originals compared, 1 not compared: their files are not on this machine/);
  const near = spawnSync(process.execPath, [join(ENGINE, 'bin/museum.ts'), 'check', 'originals'], { cwd: m.root, encoding: 'utf8', env: { ...process.env, MUSEUM_ROOT: m.root, MUSEUM_RAW: m.raw, MUSEUM_WORK: work } });
  assert.match(near.stdout, /ok {4}originals .*1 originals compared/);
  writeFileSync(join(m.raw, PICTURE), Buffer.concat([right, Buffer.from('x')]));
  const other = spawnSync(process.execPath, [join(ENGINE, 'bin/museum.ts'), 'check', 'originals'], { cwd: m.root, encoding: 'utf8', env: { ...process.env, MUSEUM_ROOT: m.root, MUSEUM_RAW: m.raw, MUSEUM_WORK: work } });
  assert.match(other.stdout, /FAIL {2}originals[\s\S]*its original is not the file that was imported/);
});

test('"raw" of museum.json names the harvest where nothing else does', (t) => {
  const m = new TestMuseum(t);
  const config = m.json<Record<string, unknown>>('museum.json');
  m.write('museum.json', { ...config, raw: m.raw });
  const { MUSEUM_RAW: _, ...env } = process.env;
  const say = () => spawnSync(process.execPath, ['--input-type=module', '-e', `console.log((await import(${JSON.stringify(join(ENGINE, 'tools/lib/paths.ts'))})).RAW)`], { cwd: m.root, encoding: 'utf8', env: { ...env, MUSEUM_ROOT: m.root } });
  assert.equal(say().stdout.trim(), m.raw);
  m.write('museum.json', { ...config, raw: 'raw' });
  assert.match(say().stderr, /"raw" must be the whole path/);
});

// The second reader of a framed page (docs/engineering/08-editorial-method.md, section 9)
const FRAMED = 'event/test-expulsion', EVENTS = 'data/event/test-00.jsonl', REVIEWS = 'content/reviews/pages.json';
type Reviews = { reviewed: { id: string; saw: string; answers: Record<string, string> }[] };
const run = (m: TestMuseum, file: string, ...args: string[]) => {
  const r = spawnSync(process.execPath, [join(ENGINE, file), ...args], { cwd: m.root, encoding: 'utf8', env: { ...process.env, MUSEUM_ROOT: m.root, MUSEUM_RAW: m.raw, MUSEUM_WORK: join(m.dir, 'work'), MUSEUM_BASE_REF: 'published' } });
  return `${r.stdout}${r.stderr}`;
};
/** The framed page shows the picture of the cup. */
const showCup = (m: TestMuseum) => m.write(EVENTS, m.read(EVENTS).replace('"x":{"frame":"test-expulsion"}', '"img":["media/test-cup"],"x":{"frame":"test-expulsion"}'));

test('another picture under the same path makes the line of the second reader stale', (t) => {
  const m = new TestMuseum(t);
  m.ingest();
  const sha = String(m.lineOf(PICTURE).sha256);
  assert.equal(m.record('media/test-cup')!.x!.sha256, sha);
  showCup(m);
  assert.ok(m.record(FRAMED)!.img);
  const reviews = m.json<Reviews>(REVIEWS);
  const line = reviews.reviewed.find((r) => r.id === FRAMED)!;
  const text = run(m, 'tools/check/second-reader.ts', FRAMED);
  assert.match(text, new RegExp(`file, by its SHA-256: ${sha}`));
  line.saw = /^saw: ([0-9a-f]{64})$/m.exec(text)![1]!;
  line.answers.pictures = 'all-allowed';
  m.write(REVIEWS, reviews);
  assert.match(run(m, 'bin/museum.ts', 'check', 'second-reader'), /ok {4}second-reader/);
  // The same picture with one byte behind its end: the size in pixels, the name, the credit and the licence stay.
  const other = Buffer.concat([readFileSync(join(m.raw, PICTURE)), Buffer.from('x')]);
  writeFileSync(join(m.raw, PICTURE), other);
  const now = createHash('sha256').update(other).digest('hex');
  m.harvest('harvest_manifest-two.jsonl', { ...m.lineOf(PICTURE), ...later({ sha256: now, file_size_bytes: other.length }) });
  m.ingest(NEXT);
  assert.equal(m.record('media/test-cup')!.x!.sha256, now);
  assert.match(run(m, 'bin/museum.ts', 'check', 'second-reader'), /FAIL {2}second-reader[\s\S]*event\/test-expulsion: the line is stale/);
  // A file that is away changes nothing.
  renameSync(join(m.raw, PICTURE), join(m.raw, 'away'));
  m.harvest('harvest_manifest-three.jsonl', { ...m.lineOf(PICTURE), timestamp_utc: '2026-12-28T10:00:00Z', sha256: 'a'.repeat(64) });
  m.ingest(THIRD);
  assert.equal(m.record('media/test-cup')!.x!.sha256, now);
});

test('a picture that only an unread framed page uses is not derived, and the check does not ask for it', (t) => {
  const m = new TestMuseum(t);
  m.list((l) => { delete l.records[0]!.img; l.records[1]!.rel = []; });
  m.ingest();
  showCup(m);
  // The page shows a picture now, so its line is stale and the page waits.
  rmSync(join(m.root, 'derived/media'), { recursive: true });
  const made = join(m.dir, 'work/media/test/cup-400.avif');
  run(m, 'tools/media/derive.ts');
  assert.ok(!existsSync(made));
  assert.match(run(m, 'bin/museum.ts', 'check', 'originals'), /ok {4}originals .*0 originals compared/);
  m.write(EVENTS, m.read(EVENTS).replace('"img":["media/test-cup"],', ''));
  run(m, 'tools/media/derive.ts');
  assert.ok(existsSync(made), 'the same picture without the unread page is made');
  assert.match(run(m, 'bin/museum.ts', 'check', 'originals'), /FAIL {2}originals/);
});

test('derive --waiting makes the copies for a reader, says their hash, and the line that names it opens the picture', (t) => {
  const m = new TestMuseum(t);
  m.ingest();
  const list = 'content/reviews/media.json';
  const lines = m.json<{ v: 1; reviewed: { id: string }[] }>(list);
  const mine = lines.reviewed.find((l) => l.id === 'media/test-cup')!;
  m.write(list, { ...lines, reviewed: lines.reviewed.filter((l) => l !== mine) });
  const made = join(m.dir, 'work/media/test/cup-480.avif');
  run(m, 'tools/media/derive.ts');
  assert.ok(!existsSync(made), 'a picture that waits is not made');
  const text = run(m, 'tools/media/derive.ts', '--waiting');
  assert.ok(existsSync(made), text);
  assert.match(text, /look {2}media\/test-cup {2}\S+cup-480\.avif\n {6}"saw": "([0-9a-f]{64})"/);
  assert.equal(/look {2}media\/test-cup[^\n]*\n[^\n]*"([0-9a-f]{64})"/.exec(text)![1], createHash('sha256').update(readFileSync(made)).digest('hex'));
  // A refusal closes the picture for good: there is nothing to look at.
  m.write(list, { ...lines, reviewed: [{ ...mine, answer: 'refuse' }] });
  assert.doesNotMatch(run(m, 'tools/media/derive.ts', '--waiting'), /look {2}media\/test-cup/);
});

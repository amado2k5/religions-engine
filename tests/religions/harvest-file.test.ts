// A record of a list names the harvest file that it came from, and so does a passage. The file must be there, whole, with a licence that says something of
// this record; a file that the harvest took back takes its records and its words with it.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { Harvest } from '../../tools/ingest/lib/harvest.ts';
import { needsTerms, verdictWith } from '../../tools/ingest/lib/licence-class.ts';
import { compareTexts, importTexts } from '../../tools/ingest/passages.ts';
import { listFaults, type ListRecord, type SelectedList } from '../../tools/ingest/selected.ts';
import { ENGINE, TestMuseum } from '../lib/ingest-museum.ts';

const DAY = ['--on', '2026-12-27'];
const ID = 'work/test-filed-book';
const PATH = 'texts/filed.json';
const MIXED = { license_class: 'mixed', license: 'More than one licence', license_note: 'he: CC BY 4.0;  en: Public domain (published 1900)' };
const filed = (more: Partial<ListRecord> = {}): ListRecord => ({ id: ID, kind: 'book', label: 'Test filed book', desc: 'A made-up book that the tests use to follow a file.', file: PATH, src: [{ id: 'source/test-book', loc: 'the title' }], ...more } as ListRecord);

/** A test museum whose list has one more record, made from a file of the harvest. */
function museum(t: { after(f: () => void): void }, line: object = {}, more: Partial<ListRecord> = {}) {
  const m = new TestMuseum(t);
  const row = m.file(PATH, '{"title":"Test filed book"}\n', line);
  m.harvest('harvest_manifest-zz.jsonl', row);
  m.list((l) => { l.records.push(filed(more)); });
  return { m, row };
}
const lines = (m: TestMuseum) => m.ledger().filter((e) => JSON.stringify(e).includes(PATH));

test('a record that names its file stands in the ledger under that file', (t) => {
  const { m } = museum(t);
  const said = m.museum(['ingest', ...DAY]);
  assert.ok(m.record(ID), said.text);
  assert.equal(m.record(ID)!.src[0]!.at, String(m.lineOf('objects/cup.json').timestamp_utc).slice(0, 10));
  assert.equal(m.record(ID)!.src[0]!.loc, 'the title', 'the place that the list gives stays');
  assert.equal(m.record(ID)!.src[0]!.url, undefined, 'the address of the data file is not given as the page of the record');
  assert.equal(lines(m).length, 1);
  for (const k of ['file', 'lic', 'note', 'unfiled']) assert.ok(!(k in m.record(ID)!), k);
  assert.match(said.text, /first-objects: 0 records without a file; 0 are the museum's own choice/);
  assert.match(m.museum(['ingest', '--plan']).text, /first-objects: 0 records without a file/, 'also when nothing is new');
});

test('a file that no manifest names, or that is not there, stops the step and is named; nothing is written', (t) => {
  const { m } = museum(t);
  m.harvest('harvest_manifest-zz.jsonl');
  let said = m.museum(['ingest', ...DAY]);
  assert.notEqual(said.code, 0);
  assert.match(said.text, /work\/test-filed-book: no manifest has a line for its file texts\/filed\.json/);
  assert.ok(!m.has('ingest/ledger') && !m.has('data/object/selected-first-00.jsonl'));
  m.harvest('harvest_manifest-zz.jsonl', m.file(PATH, 'x'));
  rmSync(join(m.raw, PATH));
  said = m.museum(['ingest', ...DAY]);
  assert.notEqual(said.code, 0);
  assert.match(said.text, /its file texts\/filed\.json is not there as its line says it/);
});

test('a file with another checksum stops the step, on the first import and when the line changes later', (t) => {
  const { m, row } = museum(t);
  const bytes = readFileSync(join(m.raw, PATH), 'utf8');
  writeFileSync(join(m.raw, PATH), bytes.replace('filed', 'other'));
  let said = m.museum(['ingest', ...DAY]);
  assert.notEqual(said.code, 0);
  assert.match(said.text, /another size or checksum/);
  writeFileSync(join(m.raw, PATH), bytes);
  assert.equal(m.museum(['ingest', ...DAY]).text.includes('nothing was written'), false);
  const before = JSON.stringify(m.record(ID));
  assert.notEqual(before, undefined);
  m.harvest('harvest_manifest-zz.jsonl', { ...row, sha256: createHash('sha256').update('another').digest('hex') });
  said = m.museum(['ingest', ...DAY]);
  assert.notEqual(said.code, 0);
  assert.match(said.text, /another size or checksum/);
  assert.equal(JSON.stringify(m.record(ID)), before, 'the record stays as it was');
});

test('a withdrawn file takes its record back, also when the record has a second source', (t) => {
  const { m, row } = museum(t, {}, { src: [{ id: 'source/test-book', loc: 'the title' }, { id: 'source/test-book', loc: 'another page' }], x: { s: { desc: 1 } } });
  m.museum(['ingest', ...DAY]);
  assert.ok(m.record(ID));
  m.harvest('harvest_manifest-zzz.jsonl', { ...row, license_class: 'withdrawn', timestamp_utc: '2026-12-27T01:00:00Z' });
  const said = m.museum(['ingest', ...DAY]);
  assert.match(said.text, /1 taken back/);
  assert.equal(m.record(ID), undefined);
  assert.equal(lines(m).length, 0);
});

test('a file of the class "mixed" stops until the record says its own licence in the words of the note', (t) => {
  const { m } = museum(t, MIXED);
  const run = (more: Partial<ListRecord>) => { m.list((l) => { l.records = [...l.records.filter((r) => r.id !== ID), filed(more)]; }); return m.museum(['ingest', ...DAY]); };
  assert.match(run({}).text, /has the class "mixed": the record must state its own "lic"/);
  assert.match(run({ lic: 'pd', note: 'en: Public domain (published 1901)' }).text, /do not stand in the note of the line/);
  assert.match(run({ lic: 'cc0', note: 'he: CC BY 4.0' }).text, /the engine reads "cc-by"/);
  assert.equal(m.record(ID), undefined);
  assert.ok((run({ lic: 'cc-by', note: 'he: CC BY 4.0' }), m.record(ID)));
});

test('"public domain" without a reason, and a closed file, stop with their reason', (t) => {
  const { m } = museum(t, { license_class: 'pd', license: 'Public domain' });
  assert.match(m.museum(['ingest', ...DAY]).text, /says "public domain" without a reason: the record must state/);
  m.harvest('harvest_manifest-zz.jsonl', m.file(PATH, 'x', { license_class: 'cc-by', license: 'All rights reserved' }));
  assert.match(m.museum(['ingest', ...DAY]).text, /may not be used: the class is "cc-by", and the statement closes the work/);
});

test('nobody can say another licence for a file whose line settles it', (t) => {
  const { m } = museum(t, {}, { lic: 'pd', note: 'CC0 1.0' });
  assert.match(m.museum(['ingest', ...DAY]).text, /settles its licence \("cc0"\)/);
  const line = { license: 'All rights reserved', license_class: 'unknown', license_note: 'CC BY 4.0' };
  assert.equal(needsTerms(line), false);
  assert.equal(verdictWith(line, { lic: 'cc-by', note: 'CC BY 4.0' }).copied, 'no');
  assert.equal(verdictWith(MIXED, { lic: 'pd', note: 'en: Public domain (published 1900)' }).copied, 'yes');
  assert.equal(verdictWith(MIXED, { lic: 'cc-by', note: 'he: CC BY 4.0; en:' }).look, undefined, 'a line end or two spaces in the note change nothing');
});

test('the list says when "file", "lic", "note" and "unfiled" do not fit together', () => {
  const of = (more: Partial<ListRecord>) => listFaults({ v: 1, about: 'a', by: 'b', records: [filed(more)] } as SelectedList, {}, { work: { book: {} }, media: { photo: {} } }).join('; ');
  assert.equal(of({}), '');
  assert.match(of({ src: [{ id: 'source/test-book', line: 'a.json' }] }), /keep one/);
  assert.match(of({ unfiled: 'why' }), /this one names one/);
  assert.match(of({ lic: 'pd' }), /stand together/);
  assert.match(of({ file: undefined, lic: 'pd', note: 'x' }), /"lic" is for a record with a "file"/);
  assert.match(of({ file: ' ' }), /must be a text/);
});

test('a record without a file is counted, and its reason is asked for', (t) => {
  const { m } = museum(t);
  m.list((l) => { l.records.push(filed({ id: 'work/test-open', file: undefined }), filed({ id: 'work/test-choice', file: undefined, unfiled: 'The museum names itself.' })); });
  assert.match(m.museum(['ingest', '--plan']).text, /1 records without a file \(work\/test-open\); 1 are the museum's own choice/);
});

/** A shared folder with one file beside the texts, and one of its own. */
function shared(t: { after(f: () => void): void }) {
  const dir = mkdtempSync(join(tmpdir(), 'shared-'));
  t.after(() => rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }));
  const put = (manifest: string, path: string, words: string) => {
    for (const f of [manifest, path]) mkdirSync(dirname(join(dir, f)), { recursive: true });
    writeFileSync(join(dir, path), words);
    const line = { source: 's', source_id: 'i', local_path: path, source_url: 'https://example.org/s', license: 'CC0 1.0', license_class: 'cc0', sha256: createHash('sha256').update(words).digest('hex'), file_size_bytes: words.length, timestamp_utc: '2026-12-20T00:00:00Z', kind: 'data' };
    writeFileSync(join(dir, manifest), JSON.stringify(line) + '\n');
  };
  put('manifests/harvest_manifest-a.jsonl', 'datasets/a.json', '{"a":1}');
  put('datasets/texts/harvest_manifest-b.jsonl', 'datasets/texts/b.json', '{"b":1}');
  return dir;
}

test('a file of the shared folder is found by its line, in the shared folder', (t) => {
  const dir = shared(t);
  const { m } = museum(t);
  const h = new Harvest(m.raw, join(m.root, 'none.jsonl'), m.raw, dir);
  assert.ok(h.started);
  for (const p of ['datasets/a.json', 'datasets/texts/b.json']) { const f = h.find(p)!; assert.equal(f.raw, dir); assert.equal(f.state, 'finished'); assert.ok(!h.isOwn(p)); }
  assert.equal(h.find('objects/cup.json')!.raw, m.raw);
  assert.equal(new Harvest(m.raw, join(m.root, 'none.jsonl'), m.raw, join(dir, 'away')).started, false, 'a shared folder that is away is no harvest that was taken back');
  assert.equal(new Harvest(m.raw, join(m.root, 'none.jsonl'), m.raw, undefined).find('datasets/a.json'), undefined);
});

test('a shared folder that is away changes nothing', (t) => {
  const dir = shared(t);
  const { m } = museum(t, {}, { file: 'datasets/a.json' });
  const first = m.museum(['ingest', ...DAY], { MUSEUM_RAW_SHARED: dir });
  assert.ok(m.record(ID), first.text);
  const said = m.museum(['ingest', ...DAY], { MUSEUM_RAW_SHARED: join(dir, 'away') });
  assert.notEqual(said.code, 0);
  assert.match(said.text, /Nothing was changed/);
  assert.ok(m.record(ID));
});

test('the words of a passage follow the same rule', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'texts-file-'));
  t.after(() => rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }));
  const root = join(dir, 'museum'), raw = join(dir, 'raw');
  cpSync(join(ENGINE, 'fixture/ingest/texts.json'), join(root, 'ingest/texts.json'), { recursive: true });
  cpSync(join(ENGINE, 'tests/fixtures/harvest'), raw, { recursive: true });
  const at = join(raw, 'manifests/harvest_manifest-test.jsonl');
  const line = JSON.parse(readFileSync(at, 'utf8'));
  const write = (...rows: object[]) => writeFileSync(at, rows.map((r) => JSON.stringify(r) + '\n').join(''));
  const store = join(root, 'texts/test-verse/text.json');

  write();
  assert.throws(() => importTexts(raw, root), /verse\.json: no manifest has a line for it/);
  write({ ...line, file_size_bytes: 5 });
  assert.throws(() => importTexts(raw, root), /not there as its line says it/);
  write({ ...line, sha256: '0'.repeat(64) });
  assert.throws(() => importTexts(raw, root));
  assert.ok(!existsSync(store), 'nothing was written');

  const mixed = { ...line, license_class: 'mixed', license: 'More than one licence', license_note: 'all: Public domain (published 1900)' };
  write(mixed);
  assert.throws(() => importTexts(raw, root), /version "he-letters" must give in "note"/);
  const plan = JSON.parse(readFileSync(join(root, 'ingest/texts.json'), 'utf8'));
  for (const v of plan.passages[0].versions) v.note = 'all: Public domain (published 1900)';
  writeFileSync(join(root, 'ingest/texts.json'), JSON.stringify(plan));
  assert.equal(importTexts(raw, root).length, 1);
  assert.deepEqual(compareTexts(raw, root), []);

  write(mixed, { ...line, license_class: 'withdrawn', timestamp_utc: '2026-12-27T00:00:00Z' });
  assert.match(compareTexts(raw, root).join(), /the harvest withdrew verse\.json/);
  assert.match(importTexts(raw, root).join(), /taken back/);
  assert.ok(!existsSync(store));
});

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { harvestMonth, isWithdrawn, lineFault, manifestFiles, pathKey, readFileOf, readManifest, textLines, type ManifestLine } from '../tools/ingest/lib/manifest.ts';

type T = { after(f: () => void): void };
const BYTES = 'made-up bytes';
const sha = (s: string) => createHash('sha256').update(s).digest('hex');
const line = (local_path: string, timestamp_utc = '2026-12-02T00:00:00Z', more: object = {}): ManifestLine => ({
  source: 'test', source_id: local_path, local_path, source_url: `https://collection.example/${local_path}`, license: 'CC0 1.0', license_class: 'cc0',
  sha256: sha(BYTES), file_size_bytes: BYTES.length, timestamp_utc, ...more });
const GONE = { license_class: 'withdrawn', withdrawn: true, reason: 'failed a check; file deleted', sha256: null, file_size_bytes: 0, license: '', source_url: '' };

/** A harvest with these manifests (a string stands as it is) and these files. */
function harvest(t: T, files: Record<string, (object | string)[]>, disk: string[] = []): string {
  const raw = mkdtempSync(join(tmpdir(), 'manifest-'));
  t.after(() => rmSync(raw, { recursive: true }));
  mkdirSync(join(raw, 'manifests'));
  for (const [name, rows] of Object.entries(files)) writeFileSync(join(raw, 'manifests', name), rows.map((r) => (typeof r === 'string' ? r : JSON.stringify(r))).join('\n') + '\n');
  for (const f of disk) { mkdirSync(dirname(join(raw, f)), { recursive: true }); writeFileSync(join(raw, f), BYTES); }
  return raw;
}
const left = (raw: string) => [...readManifest(raw, { disk: false }).lines.keys()];

test('every manifest of the harvest is read, and a harvest that has not started is no error', (t) => {
  const none = mkdtempSync(join(tmpdir(), 'manifest-'));
  t.after(() => rmSync(none, { recursive: true }));
  assert.deepEqual(manifestFiles(none), []);
  assert.equal(readManifest(none).counts.lines, 0);
  const raw = harvest(t, {
    'harvest_manifest.jsonl': [line('b/3.jpg'), line('a/2.jpg', '2026-11-30T00:00:00Z'), line('a/1.jpg')],
    'harvest_manifest-2.jsonl': [line('a/2.jpg', '2026-12-03T00:00:00Z', GONE), line('a/4.jpg')],
    '._harvest_manifest-2.jsonl': [line('a/6.jpg')],
    'other.jsonl': [line('a/5.jpg')],
  });
  const got = readManifest(raw, { disk: false });
  assert.deepEqual([...got.lines.keys()], ['a/1.jpg', 'a/4.jpg', 'b/3.jpg'], 'sorted by path');
  assert.deepEqual([...got.withdrawn.keys()], ['a/2.jpg']);
  assert.deepEqual([got.counts.files, got.counts.lines, got.counts.paths, got.counts.withdrawn, got.counts.olderLive, got.counts.left], [2, 5, 4, 1, 1, 3]);
  assert.equal(harvestMonth([line('x', '2026-12-02T00:00:00Z'), line('y', '2026-11-30T00:00:00Z')]), '2026-11');
});

// The shapes of the manifests of Turkey and Iraq, with made-up values.
test('a withdrawn line is known in each shape that the harvest writes', () => {
  assert.ok(isWithdrawn({ license_class: 'withdrawn', withdrawn: '26 Dec 2026: the robots.txt of the site says no' }));
  assert.ok(isWithdrawn({ license_class: 'withdrawn', withdrawn: true }));
  assert.ok(isWithdrawn({ license_class: 'withdrawn' }), 'the reason stands in the licence, and there is no key "withdrawn"');
  assert.ok(isWithdrawn({ license_class: 'cc0', withdrawn: '26 Dec 2026: closed' }), 'the key alone, with an open class');
  assert.ok(isWithdrawn({ license_class: 'cc0', withdrawn: true }));
  assert.ok(isWithdrawn({ license_class: 'cc0', status: 'withdrawn' }));
  assert.ok(!isWithdrawn({ license_class: 'cc0' }));
  assert.ok(!isWithdrawn({ license_class: 'cc0', withdrawn: false, status: 'done' }));
  assert.ok(!isWithdrawn({}));
});

test('each of the three marks withdraws a path, and an older live line does not bring it back', (t) => {
  const early = '2026-12-26T01:00:00Z', late = '2026-12-26T02:00:00Z';
  const raw = harvest(t, {
    'harvest_manifest-a.jsonl': [line('x/class', late, { license_class: 'withdrawn' }), line('x/key', late, { withdrawn: true }), line('x/words', late, { withdrawn: '26 Dec 2026: closed' }), line('x/status', late, { status: 'withdrawn' }), line('x/live', late)],
    'harvest_manifest.classified.jsonl': ['class', 'key', 'words', 'status', 'live', 'listed'].map((n) => line(`x/${n}`, early)),
    'withdrawn.jsonl': [{ local_path: 'x/listed', source: 'test', source_id: '1', source_url: 'https://collection.example/1', status: 'withdrawn', reason: 'closed', date: '2026-12-26' }],
  });
  const got = readManifest(raw, { disk: false });
  assert.deepEqual([...got.lines.keys()], ['x/live']);
  assert.deepEqual([...got.withdrawn.keys()], ['x/class', 'x/key', 'x/listed', 'x/status', 'x/words']);
  assert.equal(got.counts.olderLive, 5);
});

test('a line of the list of withdrawn files counts from the end of its day, and only a later live line brings the file back', (t) => {
  const listed = (local_path: string, more: object = {}) => ({ local_path, source: 'test', source_id: '1', source_url: '', status: 'withdrawn', reason: 'closed', date: '2026-12-26', ...more });
  const raw = harvest(t, {
    'harvest_manifest.jsonl': [line('x/same-day', '2026-12-26T18:00:00Z'), line('x/last-second', '2026-12-26T23:59:59Z'), line('x/next-day', '2026-12-27T00:00:00Z'), line('x/no-day', '2027-01-01T00:00:00Z'), line('x/no-status', '2026-12-26T18:00:00Z')],
    'withdrawn.jsonl': [listed('x/same-day'), listed('x/last-second'), listed('x/next-day'), listed('x/no-day', { date: undefined }), listed('x/no-status', { status: undefined })],
  });
  assert.deepEqual(left(raw), ['x/next-day']);
});

test('a line from before the withdrawal does not bring a file back, and a file that was taken again later is there', (t) => {
  const raw = harvest(t, {
    // Marked in place, with the time of the harvest; the joined file still has the line from before.
    'harvest_manifest-one.jsonl': [line('x/in-place', '2026-12-26T02:00:00Z', { ...GONE, withdrawn: 'the site says no' })],
    // Marked by a new line at the end, and taken again after it.
    'harvest_manifest-two.jsonl': [line('x/again', '2026-12-26T07:00:00Z', { title: 'first' }), line('x/again', '2026-12-26T08:00:00Z', GONE), line('x/again', '2026-12-26T09:00:00Z', { title: 'second' }), line('x/no-time', '', GONE)],
    'harvest_manifest-recheck.jsonl': [line('x/rechecked', '2026-12-26T03:00:00Z', GONE)],
    'harvest_manifest.classified.jsonl': [line('x/in-place', '2026-12-26T02:00:00Z'), line('x/rechecked', '2026-12-26T01:00:00Z'), line('x/again', '2026-12-26T07:00:00Z', { title: 'first' }), line('x/no-time', '2026-12-26T01:00:00Z')],
  });
  const found = readManifest(raw, { disk: false }).lines;
  assert.deepEqual([...found.keys()], ['x/again']);
  assert.equal(found.get('x/again')!.title, 'second');
});

test('a mark counts however it is spelled, and a withdrawal reaches a path in every spelling', (t) => {
  for (const mark of [{ status: 'Withdrawn' }, { status: ' withdrawn ' }, { license_class: 'WITHDRAWN ' }]) assert.ok(isWithdrawn({ license_class: 'cc0', ...mark }), JSON.stringify(mark));
  const early = '2026-12-26T01:00:00Z', late = '2026-12-26T02:00:00Z';
  const raw = harvest(t, {
    'harvest_manifest-a.jsonl': [line('a/one.jpg', early), line('a/Two.jpg', early), line('a/caf\u00e9.jpg', early), line('./a/four.jpg', early), line('a/five.jpg', '2026-12-27T01:00:00Z'), line('a/six.jpg', early)],
    'harvest_manifest-b.jsonl': [line('./a/one.jpg', late, GONE), line('A/two.JPG', late, GONE), line('a/cafe\u0301.jpg', late, GONE), line('a//four.jpg', late, GONE), { ...GONE, status: 'Withdrawn', reason: 'a line without a path' }],
    // The time is that of the harvest, the day that of the withdrawal.
    'withdrawn.jsonl': [{ local_path: 'a/five.jpg', date: '2026-12-26' }, { local_path: 'a/six.jpg', date: '2026-12-27', timestamp_utc: '2026-12-25T01:00:00Z' }],
  });
  const got = readManifest(raw, { disk: false });
  assert.deepEqual([...got.lines.keys()], ['a/five.jpg']);
  assert.equal(got.counts.withdrawn, 5);
  assert.deepEqual([got.counts.lostWithdrawals, got.counts.lacks], [1, { 'a withdrawal that withdraws nothing: lacks local_path': 1 }]);
});

test('a symbolic link that leads out of the raw folder is refused, also when a folder is the link', (t) => {
  const raw = harvest(t, { 'harvest_manifest.jsonl': [line('a/link'), line('b/file'), line('c/inside')] }, ['a/real']);
  const out = harvest(t, {}, ['file']);
  symlinkSync(join(out, 'file'), join(raw, 'a/link'));
  symlinkSync(out, join(raw, 'b'));
  symlinkSync(join(raw, 'a'), join(raw, 'c'));
  writeFileSync(join(raw, 'a/inside'), BYTES);
  const got = readManifest(raw);
  assert.deepEqual([[...got.lines.keys()], got.counts.outside], [['c/inside'], 2]);
  for (const p of ['a/link', 'b/file']) assert.throws(() => readFileOf(line(p), raw), /leads out of the raw folder/);
  assert.equal(readFileOf(line('c/inside'), raw).toString(), BYTES);
});

test('at the same time the later line of the later file wins, and times are compared as times', (t) => {
  const raw = harvest(t, {
    'harvest_manifest-b.jsonl': [line('x', undefined, { title: 'b1' }), line('x', undefined, { title: 'b2' }), line('y', '2026-12-02T01:00:00+02:00', { title: 'earlier' })],
    'harvest_manifest-a.jsonl': [line('x', undefined, { title: 'a' }), line('y', '2026-12-02T00:00:00Z', { title: 'later' })],
  });
  const { lines } = readManifest(raw, { disk: false });
  assert.equal(lines.get('x')!.title, 'b2');
  assert.equal(lines.get('y')!.title, 'later');
});

test('a line that is not valid is counted and stops nothing', (t) => {
  const { sha256: _, ...noHash } = line('a/no-hash');
  const raw = harvest(t, { 'harvest_manifest.jsonl': ['{"source": "te', '[1]', line('a/ok'), noHash, line('../out'), line('/etc/x'), line('a/no-zone', '2026-12-02T00:00:00'), line('a/ok', '2026-12-09T00:00:00Z', { license: '' })] });
  const { counts, lines } = readManifest(raw, { disk: false });
  assert.deepEqual([...lines.keys()], ['a/ok']);
  assert.equal(lines.get('a/ok')!.license, 'CC0 1.0', 'a line that lacks a field does not win');
  assert.deepEqual([counts.lines, counts.notJson, counts.invalid], [8, 1, 6]);
  assert.deepEqual(counts.lacks, { 'is no object': 1, 'lacks sha256': 1, 'local_path leaves the raw folder': 2, 'lacks timestamp_utc': 1, 'lacks license': 1 });
  assert.equal(lineFault(line('a')), undefined);
});

test('a file that is not there, one of another size and one without a line are not finished', (t) => {
  const raw = harvest(t, { 'harvest_manifest.jsonl': [line('a/1'), line('a/2'), line('a/3', undefined, { file_size_bytes: 5 })] }, ['a/1', 'a/3', 'a/4', 'b/5', 'b/.hidden']);
  const got = readManifest(raw, { walk: true });
  assert.deepEqual([...got.lines.keys()], ['a/1']);
  assert.deepEqual([...got.waiting.keys()], ['a/2', 'a/3']);
  assert.deepEqual([got.counts.missing, got.counts.otherSize, got.counts.noLine], [1, 1, 2]);
});

test('the bytes of a file are compared with its line', (t) => {
  const raw = harvest(t, {}, ['a/1']);
  assert.equal(readFileOf(line('a/1'), raw).toString(), BYTES);
  assert.throws(() => readFileOf(line('a/1', undefined, { sha256: '0'.repeat(64) }), raw), /not the one of its line/);
  assert.throws(() => readFileOf(line('a/1', undefined, { file_size_bytes: 3 }), raw), /bytes/);
});

test('a letter that lies over the edge of a block of the file is read whole', (t) => {
  const raw = harvest(t, { 'harvest_manifest.jsonl': [`${'a'.repeat((1 << 20) - 1)}é`, 'second'] });
  const got = [...textLines(manifestFiles(raw)[0]!)];
  assert.ok(got[0]!.endsWith('aé'));
  assert.deepEqual(got.slice(1), ['second']);
});

// The real manifests grow while they are read: only what must always hold is asked. The files are not compared with the disk.
for (const country of ['christianity', 'judaism']) {
  const raw = `/Volumes/LaCie/${country}-museum-raw`;
  test(`the manifests of ${country} give every path once, sorted, and none that is withdrawn`, existsSync(join(raw, 'manifests')) ? {} : { skip: 'the harvest is not on this machine' }, () => {
    const { lines, withdrawn, counts } = readManifest(raw, { disk: false });
    const paths = [...lines.keys()];
    assert.equal(new Set(paths).size, paths.length);
    for (let i = 1; i < paths.length; i++) assert.ok(paths[i - 1]! < paths[i]!, paths[i]);
    for (const [path, l] of lines) { assert.ok(!withdrawn.has(path) && !isWithdrawn(l), path); assert.equal(pathKey(l.local_path), path); }
    assert.equal(counts.paths, lines.size + withdrawn.size);
  });
}

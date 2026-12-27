// The maker of the list of removed biographies (tools/safety/private/removed.ts), on a made-up history. Every name and number here is made up.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { readPrivateLists } from '../tools/safety/private/lists.ts';
import { countLines, makeRemoved, removedOf, targetFolder } from '../tools/safety/private/removed.ts';
import { ENGINE } from '../tools/lib/paths.ts';

const Q = (n: number) => `Q9990000000${n}`;
const yaml = (id: string, label: string, { q, more = '' }: { q?: string; more?: string } = {}) => `id: ${id}\nclass: ${id.split('/')[0]}\nlabel:\n  en: "${label}"\n${q ? `external_ids:\n  wikidata: ${q}\n` : ''}${more}`;
/** A repository of made-up records, with one commit for each step. */
function history(t: { after(f: () => void): void }) {
  const dir = mkdtempSync(join(tmpdir(), 'removed-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const repo = join(dir, 'im');
  const to = join(dir, 'to');
  for (const d of [repo, to]) mkdirSync(d);
  const git = (...args: string[]) => execFileSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@t.example', '-c', 'commit.gpgsign=false', ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  git('init', '-q', '-b', 'main');
  const at = (f: string) => join(repo, 'data', `${f}.yaml`);
  const put = (f: string, text: string) => { mkdirSync(dirname(at(f)), { recursive: true }); writeFileSync(at(f), text); };
  const commit = (what: string) => { git('add', '-A'); git('commit', '-q', '--allow-empty', '-m', what); };
  return { dir, repo, to, git, put, gone: (...f: string[]) => { for (const x of f) rmSync(at(x)); }, commit };
}
const listIn = (to: string) => JSON.parse(readFileSync(join(to, 'removed-biographies.json'), 'utf8')) as { v: number; commit: string; wikidata: string[]; names: string[] };

test('who is gone is written; who moved, was joined or came back is not', (t) => {
  const h = history(t);
  h.put('person/stays', yaml('person/stays', 'Test Stays', { q: Q(10) }));
  h.put('person/gone', yaml('person/gone', 'Test Gone (the Elder)', { q: Q(11), more: 'names:\n  - {kind: variant, lang: ar, value: "اختبار ذاهب"}\n' }));
  h.put('person/gone-by-name', yaml('person/gone-by-name', 'Test Nameless Number'));
  h.put('person/moved-by-number', yaml('person/moved-by-number', 'Test Moved One', { q: Q(12) }));
  h.put('person/moved-by-alias', yaml('person/moved-by-alias', 'Test Moved Two'));
  h.put('person/back', yaml('person/back', 'Test Back', { q: Q(13) }));
  h.put('place/a', yaml('place/a', 'Test Place Gone', { q: Q(14) }));
  h.commit('one');
  h.gone('person/gone', 'person/gone-by-name', 'person/moved-by-number', 'person/moved-by-alias', 'person/back', 'place/a');
  h.put('person/new-one', yaml('person/new-one', 'Test Moved One', { q: Q(12) }));
  h.put('person/new-two', yaml('person/new-two', 'Another Name', { more: 'aliases: [person/moved-by-alias]\n' }));
  h.commit('two');
  h.put('person/back', yaml('person/back', 'Test Back', { q: Q(13) }));
  h.commit('three');
  const counts = makeRemoved(h.repo, h.to);
  assert.deepEqual(counts, { deleted: 5, moved: 3, removed: 2, rows: 5 });
  const list = listIn(h.to);
  assert.deepEqual([list.v, list.commit, list.wikidata], [1, h.git('rev-parse', 'HEAD'), [Q(11)]]);
  assert.ok(list.names.includes('test gone') && list.names.includes('test nameless number'));
  assert.equal(statSync(join(h.to, 'removed-biographies.json')).mode & 0o077, 0, 'nobody else on the machine reads it');
  assert.deepEqual(readdirSync(h.to), ['removed-biographies.json']);
  // The gate reads what the tool writes.
  for (const f of ['hard-block-ids.json', 'office-only-ids.json']) writeFileSync(join(h.to, f), readFileSync(join(ENGINE, 'tests/fixtures/private', f)));
  const read = readPrivateLists(h.to);
  assert.deepEqual([...read.removed], [Q(11)]);
  assert.ok(read.names.has('test gone'));
  // A biography that comes back is forgotten, and a bare clone is read like any other.
  h.put('person/gone', yaml('person/gone', 'Test Gone', { q: Q(11) }));
  h.commit('four');
  execFileSync('git', ['clone', '-q', '--bare', h.repo, join(h.dir, 'bare.git')], { stdio: 'ignore' });
  assert.equal(makeRemoved(join(h.dir, 'bare.git'), h.to).removed, 1);
  assert.deepEqual(listIn(h.to).wikidata, []);
});

test('a record that is renamed and then deleted, one that is deleted in a merge, and one that is deleted twice are found', (t) => {
  const h = history(t);
  for (const [i, s] of ['renamed', 'merged', 'twice', 'stays'].entries()) h.put(`person/${s}`, yaml(`person/${s}`, `Test ${s}`, { q: Q(20 + i) }));
  h.commit('one');
  h.git('mv', 'data/person/renamed.yaml', 'data/person/renamed-again.yaml');
  h.gone('person/twice');
  h.commit('two');
  h.gone('person/renamed-again');
  h.put('person/twice', yaml('person/twice', 'Test Second Form', { q: Q(29) }));
  h.commit('three');
  h.git('checkout', '-q', '-b', 'side');
  h.put('person/side', yaml('person/side', 'Test Side'));
  h.commit('side');
  h.git('checkout', '-q', 'main');
  h.commit('four');
  h.git('merge', '-q', '--no-ff', '--no-commit', 'side');
  h.gone('person/merged', 'person/twice');
  h.commit('a merge that deletes');
  makeRemoved(h.repo, h.to);
  assert.deepEqual(listIn(h.to).wikidata, [Q(20), Q(21), Q(22), Q(29)]);
});

test('the target is a folder outside every repository, and the clone is whole; every stop writes nothing', (t) => {
  const h = history(t);
  h.put('person/stays', yaml('person/stays', 'Test Stays'));
  h.commit('one');
  const stops = (clone: string, to: string, says: RegExp) => assert.throws(() => makeRemoved(clone, to), (e: Error) => { assert.match(e.message, says); assert.ok(!e.message.includes(h.dir) && !/Test |person\//.test(e.message), 'the message quotes nothing'); return true; });
  stops(h.repo, h.to, /no person was ever deleted/);
  h.put('person/gone', yaml('person/gone', 'Test Gone', { q: Q(31) }));
  h.commit('two');
  h.gone('person/gone');
  h.commit('three');
  mkdirSync(join(h.repo, 'inner'));
  for (const to of [h.repo, join(h.repo, 'inner'), join(h.repo, '.git'), ENGINE]) stops(h.repo, to, /lies in a git repository/);
  execFileSync('git', ['init', '-q', '--bare', join(h.dir, 'other.git')]);
  assert.throws(() => targetFolder(join(h.dir, 'other.git')), /git repository/);
  stops(h.repo, join(h.dir, 'nowhere'), /no folder/);
  stops(join(h.dir, 'nowhere'), h.to, /not there/);
  execFileSync('git', ['clone', '-q', '--depth', '1', `file://${h.repo}`, join(h.dir, 'shallow')], { stdio: 'ignore' });
  stops(join(h.dir, 'shallow'), h.to, /shallow/);
  h.git('config', 'remote.origin.promisor', 'true');
  stops(h.repo, h.to, /has holes/);
  h.git('config', '--unset', 'remote.origin.promisor');
  h.put('person/broken', 'id: [');
  h.commit('four');
  stops(h.repo, h.to, /1 record\(s\) of the clone cannot be read as YAML/);
  h.gone('person/broken');
  h.commit('five');
  stops(h.repo, h.to, /cannot be read as YAML/);
  assert.deepEqual(readdirSync(h.to), []);
  assert.throws(() => removedOf(new Map([['person/x', [{ id: 'person/x' }]]]), [], 'c'), /neither a number nor a name/);
});

test('a value that JSON does not know stops nothing and shows nothing of the record', (t) => {
  const h = history(t);
  h.put('person/stays', yaml('person/stays', 'Test Stays'));
  h.put('person/gone', yaml('person/gone', 'Test Gone Far', { q: Q(51), more: 'h: .nan\nsizes: [.inf, -.inf, 1]\n' }));
  h.commit('one');
  h.gone('person/gone');
  h.commit('two');
  assert.equal(makeRemoved(h.repo, h.to).removed, 1);
  assert.deepEqual([listIn(h.to).wikidata, listIn(h.to).names.includes('test gone far')], [[Q(51)], true]);
});

test('a folder in a repository that git does not open for this user is still in a repository', (t) => {
  const h = history(t);
  mkdirSync(join(h.repo, 'inner'));
  const code = `import { targetFolder } from ${JSON.stringify(join(ENGINE, 'tools/safety/private/removed.ts'))}; targetFolder(${JSON.stringify(join(h.repo, 'inner'))});`;
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', code], { encoding: 'utf8', env: { ...process.env, GIT_TEST_ASSUME_DIFFERENT_OWNER: '1' } });
  assert.match(r.stderr, /lies in a git repository/);
});

test('the command prints four counts and nothing else, and has no default for the target', (t) => {
  const h = history(t);
  h.put('person/stays', yaml('person/stays', 'Test Stays'));
  h.put('person/gone', yaml('person/gone', 'Test Gone', { q: Q(41) }));
  h.commit('one');
  h.gone('person/gone');
  h.commit('two');
  const run = (...args: string[]) => { const r = spawnSync(process.execPath, [join(ENGINE, 'tools/safety/private/removed.ts'), ...args], { encoding: 'utf8', env: { ...process.env, MUSEUM_PRIVATE: h.to } }); return { code: r.status, out: r.stdout, err: r.stderr }; };
  const bare = run(h.repo);
  assert.equal(bare.code, 1);
  assert.match(bare.err, /usage/);
  assert.ok(!existsSync(join(h.to, 'removed-biographies.json')));
  assert.deepEqual(run(h.repo, '--to', h.to), { code: 0, out: 'files ever deleted: 1\nmoved or joined: 0\nremoved: 1\nrows written: 2\n', err: '' });
  const made = listIn(h.to) as unknown as { commit_day: string; made: string };
  assert.ok([made.commit_day, made.made].every((d) => /^\d{4}-\d\d-\d\d$/.test(d)));
  assert.equal(countLines({ deleted: 1, moved: 0, removed: 1, rows: 2 }).length, 4);
});

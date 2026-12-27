// A frame can stand on a record of every class that has a page. While its page waits for two readers, the record is nowhere in the site; a place is still
// the place of another record, by its name and without a link.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { gunzipSync } from 'node:zlib';
import { placeInTime } from '../site/lib/place-in-time.ts';
import type { R } from '../site/lib/store.ts';
import { projectData } from '../tools/graph/project.ts';
import { frameFaults } from '../tools/ingest/lib/own-words.ts';

const ENGINE = join(import.meta.dirname, '..');
const read = <T>(file: string): T => JSON.parse(readFileSync(file, 'utf8')) as T;
const tmp = mkdtempSync(join(tmpdir(), 'museum-frames-of-every-class-'));
after(() => rmSync(tmp, { recursive: true, force: true }));

test('the flag below-floor may stand on every class that has a page, and a frame on no other', () => {
  const classes = read<{ classes: Record<string, { page: boolean }> }>(join(ENGINE, 'schema/classes.json')).classes;
  // A story is a text and no record: it has no row in ingest/frames.json.
  const paged = Object.keys(classes).filter((c) => classes[c]!.page && c !== 'story');
  assert.deepEqual([...read<{ flags: Record<string, { classes: string[] }> }>(join(ENGINE, 'schema/flags.json')).flags['below-floor']!.classes].sort(), paged.sort());
  const known = Object.fromEntries([...paged, 'media'].map((c) => [`${c}/a`, { frame: 'one' }])) as unknown as Parameters<typeof frameFaults>[1];
  for (const c of paged) assert.deepEqual(frameFaults({ [`${c}/a`]: 'one' }, known), [], c);
  assert.match(frameFaults({ 'media/a': 'one' }, known).join(), /media\/a: a record of this class has no page/);
});

/** The test museum with a frame on these records, imported and built. */
function museumWith(name: string, ids: readonly string[]): { dir: string; run: (...args: string[]) => { code: number; out: string } } {
  const root = join(tmp, name);
  const dir = join(root, 'fixture');
  cpSync(join(ENGINE, 'fixture'), dir, { recursive: true, filter: (from) => !from.startsWith(join(ENGINE, 'fixture', 'dist')) });
  for (const d of ['site', 'tools', 'node_modules', 'schema']) symlinkSync(join(ENGINE, d), join(root, d));
  const file = join(dir, 'schema/perspectives.json');
  const p = read<{ frames: Record<string, object> }>(file);
  for (const id of ids) p.frames[id] = { frame: 'made-up', kind: 'A', order: 'modern', labels: ['Academic consensus', 'Official position of Testland'], left_to_others: ['zword'], way_out: 'place/test-town-alpha' };
  writeFileSync(file, `${JSON.stringify(p, null, 1)}\n`);
  const rows = join(dir, 'ingest/frames.json');
  writeFileSync(rows, `${JSON.stringify({ ...read<object>(rows), ...Object.fromEntries(ids.map((id) => [id, 'made-up'])) }, null, 1)}\n`);
  execFileSync('git', ['init', '-q'], { cwd: dir });
  const run = (...args: string[]) => {
    try { return { code: 0, out: execFileSync(process.execPath, [join(ENGINE, 'bin/museum.ts'), ...args], { env: { ...process.env, MUSEUM_ROOT: dir, MUSEUM_EDITION_DAY: '2026-12-26' }, encoding: 'utf8', stdio: 'pipe' }) }; } catch (e) { const x = e as { status: number; stdout: string; stderr: string }; return { code: x.status, out: x.stdout + x.stderr }; }
  };
  // The run ends with every check: "frames" asks for the texts, and "licences" for packs without the pictures of these pages. Neither is the matter here.
const said = run('ingest', '--on', '2026-12-26').out;
  for (const id of ids) assert.match(said, new RegExp(`${id} has no page before two readers have read it`));
  for (const args of [['check', 'schema'], ['build']]) { const got = run(...args); assert.equal(got.code, 0, `${args.join(' ')}\n${got.out}`); }
  return { dir, run };
}
/** The files of the build in which a word stands, with the words around it. The packed ones are opened first. */
function where(dir: string, word: RegExp): string[] {
  const dist = join(dir, 'dist');
  return (readdirSync(dist, { recursive: true }) as string[]).filter((f) => statSync(join(dist, f)).isFile()).flatMap((f) => {
    const b = readFileSync(join(dist, f));
    const text = (f.endsWith('.gz') ? gunzipSync(b) : b).toString('utf8');
    const at = word.exec(text);
    return at || word.test(f) ? [`${f}: ${text.slice(Math.max(0, (at?.index ?? 0) - 80), (at?.index ?? 0) + 80)}`] : [];
  });
}

test('a framed place and a framed state wait: no page, link, search entry, point, graph node or line of the sitemap; the place is named', () => {
  const { dir, run } = museumWith('place-and-state', ['place/test-town-beta', 'state/test-dynasty-one']);
  for (const id of ['place/test-town-beta', 'state/test-dynasty-one']) assert.match(readFileSync(join(dir, 'data', id.split('/')[0]!, 'test-00.jsonl'), 'utf8'), new RegExp(`"id":"${id}".*"below-floor"`));
  assert.deepEqual(where(dir, /test-town-beta|test-dynasty-one|Test Dynasty One/), []);
  const page = (id: string) => readFileSync(join(dir, 'dist', id, 'index.html'), 'utf8');
  // The name stays where the place is the place of another record, and leads nowhere.
  for (const [id, label] of [['event/test-battle', 'Took place at'], ['monument/test-temple', 'Located in'], ['person/test-ruler-one', 'Born in']] as const) assert.ok(page(id).includes(`<dt>${label}</dt><dd>Test Town Beta</dd>`), id);
  assert.equal(run('graph:plan').code, 0);
  assert.equal(read<{ nodes: number }>(join(dir, 'derived/graph-plan.json')).nodes, projectData().nodes.length - 2, 'all but the place and the state');
  const built = run('check:built');
  assert.equal(built.code, 0, built.out);
});
test('a framed area and a framed chapter wait: the site is built without them', () => {
  const { dir } = museumWith('area-and-chapter', ['area/test-south', 'period/test-chapter-one']);
  assert.deepEqual(where(dir, /test-south|test-chapter-one/), []);
  const lines = (readFileSync(join(dir, 'data/place/test-00.jsonl'), 'utf8').match(/"chapter_lines":\{"period\/test-chapter-one"/g) ?? []).length;
  assert.ok(lines > 0, 'the records keep their lines of that age, and the open data do not show them');
});

test('a place that waits gives its area to what lies in it, and the units above it stay', () => {
  const rec = (id: string, more: object = {}) => ({ id, cls: id.split('/')[0]!, kind: 'x', label: id, src: [], ...more }) as unknown as R;
  const areas = [{ id: 'area/n', order: 1, label: 'N', units: ['n'] }];
  const records = () => new Map([rec('place/town', { x: { unit: 'n' } }), rec('monument/a', { rel: [['located_in', 'place/town']] }), rec('event/b', { rel: [['occurred_at', 'place/town']] })].map((r) => [r.id, r]));
  const whole = records();
  placeInTime(whole, areas, 'unit');
  const left = records();
  const unread = new Map([['place/town', left.get('place/town')!]]);
  left.delete('place/town');
  for (const r of left.values()) { r.away = r.rel!.map((e) => [e[0], e[1]]); r.rel = []; }
  placeInTime(left, areas, 'unit', unread);
  for (const id of ['monument/a', 'event/b']) assert.deepEqual([left.get(id)!.area, whole.get(id)!.area], ['area/n', 'area/n'], id);
});

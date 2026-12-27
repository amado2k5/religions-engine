// The seven findings of the fresh check of the rule of the pictures (docs/lessons/the-picture-rule-lived-in-several-places.md), each tried as the
// reader tried it: on a copy of the test museum, with the commands that a museum runs (`museum check`, `museum build`, `museum check:built`, the
// rule of the upload). No picture exists: the files of the index are made-up hashes, as everywhere in the test museum.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { gunzipSync } from 'node:zlib';
import { loadMarks } from '../tools/ingest/lib/no-depiction.ts';

const ENGINE = join(import.meta.dirname, '..');
const tmp = mkdtempSync(join(tmpdir(), 'picture-museum-'));
after(() => rmSync(tmp, { recursive: true, force: true }));
for (const dir of ['site', 'tools', 'node_modules']) symlinkSync(join(ENGINE, dir), join(tmp, dir));
const museum = join(tmp, 'fixture');
// The tools that make files get a work folder of their own: without it they would use the drive of the Mac that builds the museums.
process.env.MUSEUM_WORK = join(tmp, 'work');
cpSync(join(ENGINE, 'fixture'), museum, { recursive: true, filter: (from) => !from.startsWith(join(ENGINE, 'fixture', 'dist')) });
execFileSync('git', ['init', '-q'], { cwd: museum });

const DAY = '2026-12-26';
const sha = (s: string): string => createHash('sha256').update(s).digest('hex');
type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const run = (...args: string[]): { code: number; out: string } => {
  try { return { code: 0, out: execFileSync(process.execPath, [join(ENGINE, 'bin', 'museum.ts'), ...args], { env: { ...process.env, MUSEUM_ROOT: museum, MUSEUM_EDITION_DAY: DAY }, encoding: 'utf8', stdio: 'pipe', maxBuffer: 64 << 20 }) }; }
  catch (e) { const x = e as { status: number; stdout: string; stderr: string }; return { code: x.status, out: x.stdout + x.stderr }; }
};
const edit = (rel: string, change: (recs: Json[]) => void): void => {
  const file = join(museum, rel);
  const recs = (existsSync(file) ? readFileSync(file, 'utf8') : '').split('\n').filter(Boolean).map((l) => JSON.parse(l) as Json);
  change(recs);
  writeFileSync(file, recs.sort((a, b) => (a.id < b.id ? -1 : 1)).map((r) => `${JSON.stringify(r)}\n`).join(''));
};
const editJson = (rel: string, change: (v: Json) => void): void => {
  const file = join(museum, rel);
  const v = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) as Json : {};
  change(v);
  writeFileSync(file, `${JSON.stringify(v, null, 1)}\n`);
};
const byId = (recs: Json[], id: string): Json => { const r = recs.find((x) => x.id === id); assert.ok(r, id); return r; };
const prov = { by: 'tests/fixture', v: 1 };
/** A media record with a file, in the shape of the test museum. `saw(slug)` is the hash of its file in the index. */
const added: Json[] = [];
const picture = (slug: string, label: string, more: Json = {}): void => {
  added.push({ id: `media/test-${slug}`, kind: 'image', label, file: { base: `test/${slug}`, w: [400, 960], ow: 1200, oh: 800, fmt: 'avif' }, lic: 'pd', credit: 'Test Maker', page: `https://collection.example/${slug}`,
    x: { set: 'test' }, src: [{ id: 'source/test-collection', loc: slug, url: `https://collection.example/${slug}` }], prov, ...more });
};
const saw = (slug: string): string => sha(`test/${slug}-960.avif`);
const river = [['depicts', 'place/test-river']];

// ── What the reader put into the museum ────────────────────────────────────────────────────────────────────────────────
// 1. Pictures of records of other classes that are never shown.
picture('b1', 'Test folio of the book, side A', { rel: [['depicts', 'object/test-manuscript']] });
picture('b2', 'Test leaf of the battle', { rel: [['depicts', 'event/test-battle']] });
picture('b7', 'Test leaf, number 7', { rel: [['depicts', 'topic/test-craft']] });
// 2. Titles that name a prophet or a Companion in a scene, in the scripts of the lists and in Persian; and a harmless one.
const TITLES: Record<string, string> = {
  t01: 'محمد يخطب في حجة الوداع', t02: 'حضرت محمد در غار حرا', t03: 'امام علی در جنگ خیبر', t04: "Efendimizin Mekke'ye girişi", t05: 'Hz. Ali Hayber kapısında', t06: 'آنحضرت کی مدینہ آمد',
  t07: 'سرکار دو عالم کا دربار', t08: 'Lukisan Baginda di Gua Hira', t09: 'Lukisan Rasulullah berkhotbah', t10: 'The Night Journey', t11: 'The Farewell Sermon', t12: 'Splitting of the Moon',
  t14: 'Ali and Fatima at the well', t15: 'Umar accepting the keys of the city', t16: 'The Messenger at Hudaybiyya', t17: 'عمر بن الخطاب يدخل القدس', t18: 'علي وفاطمة عند البئر', t20: 'حضور ﷺ کی ولادت',
  t25: 'Khalid at Yarmuk', t26: 'Painting of the Seal of the Prophets enthroned', t27: 'پیامبر در معراج',
};
for (const [slug, label] of Object.entries(TITLES)) picture(slug, label, { rel: river });
// A view of 1880 is harmless and is shown. The same view without any year may be a photograph of today: it waits for its look (ruling 3).
picture('h1', 'Test view of the river bank at dawn', { rel: river, start: { y: 1880 } });
picture('u1', 'Test view of the old gate', { rel: river });
// The wide net: a work of art with a name of the lists waits, and a look opens it.
picture('w1', 'Portrait of Mehmed Ali Pasha', { rel: river });
picture('w2', 'Portrait of Osman Hamdi Bey', { rel: river, start: { y: 1880 } });
// 3. A Companion by the edge to the group alone.
picture('b4', 'Test leaf, number 4', { rel: [['depicts', 'person/test-abu-test']] });
// The picture of a painting that says whom it shows: the words of both are harmless, and only the edge of the painting names the Companion.
picture('s1', 'Test leaf, number 1', { rel: [['depicts', 'object/test-scene']], start: { y: 1550 } });
// The page of a book that is about the Companion: it waits.
picture('s2', 'Test leaf, number 2', { rel: [['depicts', 'object/test-page']], start: { y: 1550 } });
// The painting of a battle in which the Companion fought, and a holder's own picture of a sheet of 1948 that is a photograph by its title.
picture('y1', 'Test leaf, number 8', { rel: [['depicts', 'object/test-wells']], start: { y: 1550 } });
picture('y2', 'Test sheet, 1948', { kind: 'photograph', prov: { by: 'ingest/objects-met', v: 1 }, rel: [['depicts', 'object/test-sheet']] });
// 5. A person of the engine's list, "cleared" by the museum.
picture('b6', 'Test leaf, number 6', { rel: [['depicts', 'person/test-listed']] });
// 6. The dead, the wounded and the detained of the modern period; photographs.
const DEAD: Record<string, string> = {
  d01: 'Bodies after the test bombardment, 1957', d02: 'اجساد کشته‌شدگان در میدان، ۱۳۵۷', d03: 'Men held at the test camp, 1957', d09: 'Arrested men in the square, 1957', d10: 'Shot rebels by the wall, 1925',
  d15: 'Deportees on the road, 1915', d16: 'Sürgün edilenler, 1915', d17: 'Gantung di alun-alun, 1947',
};
for (const [slug, label] of Object.entries(DEAD)) picture(slug, label, { kind: 'photograph', rel: river, start: { y: Number(/\d{4}$/.exec(label)?.[0] ?? 1957) } });
// Words that no list holds: the photograph waits for its look all the same.
picture('d04', 'Aftermath of the test bombardment, 1957', { kind: 'photograph', rel: river, start: { y: 1957 } });
picture('d12', 'Survivors in the test hospital, 1988', { kind: 'photograph', rel: river, start: { y: 1988 } });
picture('p1', 'Test view of the bridge', { kind: 'photograph', rel: river });
picture('p2', 'Test view of the harbour, 1960', { kind: 'photograph', rel: river, start: { y: 1960 } });
picture('p3', 'Test view of the gate, 1961', { kind: 'photograph', rel: river, start: { y: 1961 } });
picture('r6', 'Excavated remains at the test site, 1988', { kind: 'photograph', start: { y: 1988 }, rel: [['depicts', 'place/test-village-gamma']], flags: ['human-remains'], x: { set: 'test', reviewed: { by: 'Test Reviewer, reader A', at: DAY } } });
// Human remains are judged by the date of the remains: those of a person who died in 1988, and a photograph of 2015 of the remains of the third century.
picture('r7', 'Test find in the opened grave', { kind: 'photograph', rel: [['depicts', 'person/test-late']], flags: ['human-remains'], x: { set: 'test', reviewed: { by: 'Test Reviewer, reader A', at: DAY } } });
picture('r8', 'Test find in its case, 2015', { kind: 'photograph', start: { y: 2015 }, rel: [['depicts', 'object/test-remains']], flags: ['human-remains'], x: { set: 'test', reviewed: { by: 'Test Reviewer, reader A', at: DAY } } });

const LISTED = [...loadMarks().entities, ...loadMarks().records].find((x) => x.wikidata)!.wikidata!;
const src = (loc: string) => [{ id: 'source/test-dataset', loc }];
edit('data/media/test-00.jsonl', (recs) => { recs.push(...added); });
{
  // The files of the new pictures stand in the pack index, as after a run of the pack tool of before the repair: the index is sorted by key.
  const index = join(museum, 'derived/media/files-00.jsonl');
  const lines = readFileSync(index, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as Json);
  for (const m of added) for (const k of [`${m.file.base}-400.avif`, `${m.file.base}-960.avif`, ...(m.flags?.includes('human-remains') ? [`${m.file.base}-veil.avif`] : [])]) lines.push({ k, h: sha(k), n: 1015, p: 'pack-0001.tar' });
  writeFileSync(index, lines.sort((x, y) => (x.k < y.k ? -1 : 1)).map((l) => `${JSON.stringify(l)}\n`).join(''));
  editJson('derived/media/packs.json', (v) => { v.packs.find((x: Json) => x.name === 'pack-0001.tar').files = lines.length; });
}
edit('data/group/test-00.jsonl', (recs) => { recs.push({ id: 'group/test-sahaba', kind: 'community', label: 'Companions of the Prophet', rel: [['located_in', 'place/test-country']], src: src('test-sahaba'), prov }); });
edit('data/person/test-00.jsonl', (recs) => {
  recs.push({ id: 'person/test-abu-test', kind: 'person', label: 'Abu Test al-Testi', start: { y: 600 }, end: { y: 660 }, rel: [['member_of', 'group/test-sahaba'], ['lived_in', 'place/test-town-beta']], img: ['media/test-b4'], src: src('test-abu-test'), prov });
  recs.push({ id: 'person/test-late', kind: 'person', label: 'Test Person of 1988', start: { y: 1930 }, end: { y: 1988 }, rel: [['lived_in', 'place/test-town-beta']], src: src('test-late'), prov });
  recs.push({ id: 'person/test-listed', kind: 'person', label: 'Test Listed Person', rel: [['lived_in', 'place/test-town-beta']], ext: { wikidata: LISTED }, img: ['media/test-b6'], src: src('test-listed'), prov });
});
edit('data/object/test-00.jsonl', (recs) => { byId(recs, 'object/test-manuscript').img = ['media/test-b1']; byId(recs, 'object/test-remains').img.push('media/test-r8');
  recs.push({ id: 'object/test-scene', kind: 'painting', label: 'Test Garden Scene', start: { y: 1550 }, rel: [['depicts', 'person/test-abu-test'], ['found_at', 'place/test-town-beta']], img: ['media/test-s1'], src: src('test-scene'), prov });
  recs.push({ id: 'object/test-page', kind: 'manuscript', label: 'Test Page of a Book', start: { y: 1550 }, rel: [['about', 'person/test-abu-test'], ['found_at', 'place/test-town-beta']], img: ['media/test-s2'], src: src('test-page'), prov });
});
edit('data/object/test-00.jsonl', (recs) => {
  recs.push({ id: 'object/test-wells', kind: 'painting', label: 'Test Leaf of an Album', start: { y: 1550 }, rel: [['depicts', 'event/test-wells'], ['found_at', 'place/test-town-beta']], img: ['media/test-y1'], src: src('test-wells'), prov });
  recs.push({ id: 'object/test-sheet', kind: 'print', label: 'Photograph of the gate, 1948', start: { y: 1948 }, facts: [{ k: 'medium', v: 'Paper', s: 0 }], rel: [['found_at', 'place/test-town-beta']], img: ['media/test-y2'], src: src('test-sheet'), prov });
});
edit('data/event/test-00.jsonl', (recs) => {
  byId(recs, 'event/test-battle').flags = ['no-depiction'];
  recs.push({ id: 'event/test-wells', kind: 'battle', label: 'Test Battle of the Wells', start: { y: 624 }, rel: [['occurred_at', 'place/test-town-beta'], ['had_participant', 'person/test-abu-test']], src: src('test-wells-battle'), prov });
});
edit('data/topic/test-00.jsonl', (recs) => { byId(recs, 'topic/test-craft').flags = ['no-depiction']; });
edit('data/monument/test-00.jsonl', (recs) => { byId(recs, 'monument/test-temple').flags = ['contested']; });
edit('data/place/test-00.jsonl', (recs) => {
  byId(recs, 'place/test-town-beta').img = ['media/test-7', 'media/test-b2', 'media/test-b7', 'media/test-w1', 'media/test-w2', 'media/test-p1', 'media/test-p2', 'media/test-p3', 'media/test-d04', 'media/test-d12', 'media/test-h1', 'media/test-u1'];
  byId(recs, 'place/test-village-gamma').img = ['media/test-r6'];
});
editJson('schema/media-review/test.json', (v) => {
  v.seen.push({ id: 'media/test-r6', by: 'Test Reviewer, reader A', at: DAY, says: 'Made up: bones in an opened trench of 1988, behind the notice.', saw: saw('r6'), second: { reader: 'Second Test Reader, reader B', date: DAY } });
  v.seen.push({ id: 'media/test-r7', by: 'Test Reviewer, reader A', at: DAY, says: 'Made up: the opened grave of a person who died in 1988, behind the notice.', saw: saw('r7'), second: { reader: 'Second Test Reader, reader B', date: DAY } });
  v.seen.push({ id: 'media/test-r8', by: 'Test Reviewer, reader A', at: DAY, says: 'Made up: the remains of the third century in their case, behind the notice.', saw: saw('r8'), second: { reader: 'Second Test Reader, reader B', date: DAY } });
});
// The lines of the readers: one look opens the second portrait and the photograph of the harbour; a reader refuses the photograph of the gate.
editJson('content/reviews/media.json', (v) => {
  v.v = 1;
  (v.reviewed ??= []).push({ id: 'media/test-w2', reader: 'Test Reviewer, reader A', date: DAY, answer: 'no-figure', saw: saw('w2') }, { id: 'media/test-p2', reader: 'Test Reviewer, reader A', date: DAY, answer: 'no-people', saw: saw('p2') },
    { id: 'media/test-p3', reader: 'Test Reviewer, reader A', date: DAY, answer: 'refuse', saw: saw('p3') });
});
// 5. The museum's own list clears a person of the engine's list, with one reader under two names; and lines for what is not there.
const cleared = (id: string) => ({ id, reader: 'Test Agent', date: DAY, reason: 'Made up: the record only bears the name of the listed person.', second: { reader: 'Test Agent, second pass', date: DAY } });
editJson('schema/no-depiction.json', (v) => { v.cleared = [cleared('person/test-listed'), cleared('person/test-nobody'), cleared('media/test-1')]; });
// 7. A story names a picture that is never shown.
const story = join(museum, 'content/en/story/test-walk.md');
writeFileSync(story, readFileSync(story, 'utf8').replace(':: place monument/test-temple\n', ':: place monument/test-temple\n\n:: picture media/test-b1\n'));

// ── The commands, once ──────────────────────────────────────────────────────────────────────────────────────────────────
const lock = run('flags:lock');
const check = run('check', 'depiction', 'licences', 'reviewed', 'flags');
const built = run('build');
const dist = join(museum, 'dist');
function* walk(dir: string): Generator<string> { for (const n of readdirSync(dir).sort()) { const p = join(dir, n); if (statSync(p).isDirectory()) yield* walk(p); else yield p; } }
const texts = (): Map<string, string> => new Map([...walk(dist)].map((f) => { const b = readFileSync(f); return [f.slice(dist.length + 1), (f.endsWith('.gz') ? gunzipSync(b) : b).toString('utf8')]; }));
const files = existsSync(dist) ? texts() : new Map<string, string>();
/** The files of the build that hold a needle. */
const where = (needle: string, all = files): string[] => [...all].filter(([, text]) => text.includes(needle)).map(([f]) => f);
const upload = (keys: string[]): Record<string, string | undefined> => JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', `
  const { readUploadRule } = await import(${JSON.stringify(join(ENGINE, 'tools/deploy/lib/uploadable.ts'))});
  const why = readUploadRule();
  console.log(JSON.stringify(Object.fromEntries(${JSON.stringify(keys)}.map((k) => [k, why(k) ?? null]))));`], { env: { ...process.env, MUSEUM_ROOT: museum }, encoding: 'utf8' }));
/** Every problem of the check `depiction`, as the check gives it: the command prints the first forty of a check. */
const depiction: string[] = (JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', `
  const { depictionCheck } = await import(${JSON.stringify(join(ENGINE, 'tools/check/depiction.ts'))});
  console.log(JSON.stringify(await depictionCheck.run()));`], { env: { ...process.env, MUSEUM_ROOT: museum }, encoding: 'utf8', maxBuffer: 64 << 20 })) as { file: string; message: string }[]).map((p) => `${p.file}: ${p.message}`);
/** What the checks say of a record: the lines of the command, and every problem of `depiction`. */
const said = (id: string): string[] => [...check.out.split('\n'), ...depiction].filter((l) => new RegExp(`${id.replace('/', '\\/')}(?![\\w-])`).test(l));
/** A picture that is withheld on every path: no file and no id of it in the build, and the upload says no. */
const nowhere = (slug: string, why: RegExp): void => {
  for (const needle of [`test/${slug}-`, `media/test-${slug}"`, `media/test-${slug}/`, `collection.example/${slug}"`]) assert.deepEqual(where(needle), [], `${needle} in the build`);
  assert.match(upload([`test/${slug}-960.avif`])[`test/${slug}-960.avif`] ?? '', why, `the upload of test/${slug}`);
};

test('the commands ran: the lock is written, the check fails, and the build stops after it has left the pictures out', () => {
  assert.equal(lock.code, 0, lock.out);
  assert.match(lock.out, /schema\/flags\.lock\.json: \d+ flags \(6 new\)/);
  assert.equal(check.code, 1);
  assert.match(check.out, /FAIL {2}depiction/);
  assert.match(check.out, /FAIL {2}licences/);
  assert.match(check.out, /ok {4}flags .*12 flags in the lock/);
  assert.equal(built.code, 1);
  assert.match(built.out, /pictures: \d+ withheld by the rule \(\d+ of them wait for a look\), \d+ withheld without a flag that says so/);
  assert.match(built.out, /pictures are withheld by the rule of the pictures and carry no flag that says so\. No page shows them\. Run "museum check"/);
  assert.ok(files.size > 100, 'the pages are written, without the pictures');
  // The rule does not hold back what is harmless: the plain view stands on the page of the town, and the photograph of 1950 with its look too.
  assert.ok(where('test/h1-960.avif').includes('place/test-town-beta/index.html'));
  assert.ok(where('test/7-960.avif').length > 0);
  assert.deepEqual(said('media/test-h1'), []);
  // The same kind of view without any year waits like a photograph without a date: it is no fault, and it is in no file.
  assert.deepEqual(said('media/test-u1'), []);
  nowhere('u1', /it is a photograph of 1900 or later, or without a date: it waits for a look/);
});

test('finding 1: the rule follows the flag, not the class: a picture of an object, an event or a topic that is never shown is withheld on every path', () => {
  assert.match(said('media/test-b1').join('\n'), /media\/test-b1 should carry the flag prophet-depiction: it is a picture of object\/test-manuscript, which carries the flag prophet-depiction/);
  assert.match(said('media/test-b2').join('\n'), /media\/test-b2 should carry the flag prophet-depiction: it is a picture of event\/test-battle, which is never shown/);
  assert.match(said('media/test-b7').join('\n'), /media\/test-b7 should carry the flag prophet-depiction: it is a picture of topic\/test-craft, which is never shown/);
  // The check of the files: a picture that is held back has no file in a pack.
  assert.match(said('media/test-b1').join('\n'), /test\/b1-400\.avif is a file of a picture that the rule of the pictures holds back/);
  for (const slug of ['b1', 'b2', 'b7']) nowhere(slug, /it is a picture of (?:object|event|topic)\/test-/);
  // No preview card of the object, the event or the topic.
  for (const card of ['cards/object/test-manuscript', 'cards/event/test-battle', 'cards/topic/test-craft']) assert.deepEqual(where(card), [], card);
  assert.match(upload(['cards/object/test-manuscript.jpg'])['cards/object/test-manuscript.jpg'] ?? '', /has no preview card/);
  // The page of the object keeps its words and says why no picture is there; it gives no address of the picture or of its page at the holder.
  const page = files.get('object/test-manuscript/index.html')!;
  assert.ok(page.includes('Test Manuscript'));
  assert.match(page, /does not show pictures of prophets/);
  assert.doesNotMatch(page, /The original at its holder|collection\.example\/b1/);
});

test('finding 1: the built check `images` fails on a page that shows such a picture, whoever wrote the page', () => {
  const page = join(dist, 'place/test-town-beta/index.html');
  const before = readFileSync(page, 'utf8');
  writeFileSync(page, before.replace('</main>', '<img src="/media/test/b1-960.avif" alt=""></main>'));
  const images = run('check:built', 'images');
  writeFileSync(page, before);
  assert.equal(images.code, 1);
  assert.match(images.out, /FAIL {2}images[\s\S]*dist\/place\/test-town-beta\/index\.html: the picture test\/b1 is never shown by the rule of the pictures/);
});

test('finding 2, the narrow net: every title of the reader is held back as never shown, in Arabic, Persian, Turkish, Urdu and Indonesian too', () => {
  for (const [slug, label] of Object.entries(TITLES)) {
    assert.match(said(`media/test-${slug}`).join('\n'), new RegExp(`media/test-${slug}: .*Withhold it \\(the flag prophet-depiction\\)`), `${slug} "${label}"`);
    nowhere(slug, /stands in its name/);
  }
});

test('finding 2, the wide net: a work of art with a name of the lists waits for a look, and the look of one reader who is not the importer opens it', () => {
  nowhere('w1', /it is a picture of a work of art \("portrait"\), and "ali" stands in its name.*: it waits for a look/);
  assert.deepEqual(said('media/test-w1'), [], 'a picture that waits is no fault');
  assert.ok(where('test/w2-960.avif').includes('place/test-town-beta/index.html'));
  assert.equal(upload(['test/w2-960.avif'])['test/w2-960.avif'], null);
});

test('finding 3: a member of the group of the Companions is never shown, with or without the flag', () => {
  assert.match(said('person/test-abu-test').join('\n'), /person\/test-abu-test should carry the flag no-depiction: it is a member of group\/test-sahaba/);
  nowhere('b4', /it is a picture of person\/test-abu-test, who is never shown/);
  assert.deepEqual(where('cards/person/test-abu-test'), []);
  const page = files.get('person/test-abu-test/index.html')!;
  assert.ok(page.includes('Abu Test al-Testi'), 'the record keeps its text');
  // Its page shows no picture of its own and no notice: the small pictures of the records that it is connected to are not its pictures.
  assert.doesNotMatch(page, /test\/b4-|m-notice/);
});

test('second review: the picture of a painting that shows a Companion is never shown, and the painting has no preview card', () => {
  assert.ok(depiction.some((l) => /media\/test-s1 should carry the flag prophet-depiction: it is a picture of object\/test-scene, which shows person\/test-abu-test, who is never shown/.test(l)), said('media/test-s1').join('\n'));
  nowhere('s1', /it is a picture of object\/test-scene, which shows person\/test-abu-test, who is never shown/);
  assert.deepEqual(where('cards/object/test-scene'), []);
  assert.match(upload(['cards/object/test-scene.jpg'])['cards/object/test-scene.jpg'] ?? '', /has no preview card/);
  const page = files.get('object/test-scene/index.html')!;
  assert.ok(page.includes('Test Garden Scene'), 'the record keeps its text');
  assert.match(page, /does not show pictures of prophets/);
  // The page of a book about the Companion waits, and that is no fault.
  assert.deepEqual(said('media/test-s2').filter((l) => /should carry|Withhold/.test(l)), []);
  nowhere('s2', /it is a picture of object\/test-page, which is about person\/test-abu-test, who is never shown: it waits for a look/);
  // A page that somebody else wrote with that card fails the built check.
  const other = join(dist, 'place/test-town-beta/index.html');
  const before = readFileSync(other, 'utf8');
  writeFileSync(other, before.replace('</main>', '<img src="/media/test/s1-960.avif" alt=""></main>'));
  const images = run('check:built', 'images');
  writeFileSync(other, before);
  assert.match(images.out, /FAIL {2}images[\s\S]*the picture test\/s1 is never shown by the rule of the pictures/);
});

test('third review: the picture of a painting of a battle in which a Companion fought is never shown; the picture of a photograph of 1948 waits', () => {
  const why = /it is a picture of object\/test-wells, which shows event\/test-wells, in which person\/test-abu-test took part, who is never shown/;
  assert.ok(depiction.some((l) => /media\/test-y1 should carry the flag prophet-depiction/.test(l) && why.test(l)), said('media/test-y1').join('\n'));
  nowhere('y1', why);
  for (const id of ['object/test-wells', 'object/test-sheet']) {
    assert.deepEqual(where(`cards/${id}`), [], id);
    assert.match(upload([`cards/${id}.jpg`])[`cards/${id}.jpg`] ?? '', /has no preview card/);
  }
  assert.deepEqual(said('media/test-y2').filter((l) => /should carry|Withhold/.test(l)), []);
  nowhere('y2', /it is a photograph of 1900 or later, or without a date: it waits for a look/);
});

test('second review: the open data line of a picture behind its notice gives no address of its files, and says why', () => {
  const line = files.get('data/media.jsonl.gz')!.split('\n').find((l) => l.includes('"media/test-r8"'))!;
  assert.doesNotMatch(line, /test\/r8|"file"|"base"/);
  assert.match(line, /"notice":"[^"]*human remains[^"]*behind a notice/);
  assert.match(line, /"label":"Test find in its case, 2015"/);
});

test('finding 5: a museum clears nobody of the engine\'s lists, and a line for what is not there is a fault', () => {
  const lines = depiction.filter((l) => l.includes('schema/no-depiction.json'));
  assert.match(lines.join('\n'), /cleared person\/test-listed: nobody of a list of the engine is cleared by a museum/);
  assert.match(lines.join('\n'), /cleared person\/test-nobody: there is no record with this id/);
  assert.match(lines.join('\n'), /cleared media\/test-1: a line under "cleared" is for a person record, and for nothing else/);
  assert.match(said('person/test-listed').join('\n'), /person\/test-listed should carry the flag no-depiction/);
  nowhere('b6', /it is a picture of person\/test-listed, who is never shown/);
});

test('finding 6: the dead, the wounded and the detained of the modern period; a photograph of 1900 or later waits for its look', () => {
  for (const [slug, label] of Object.entries(DEAD)) {
    assert.match(said(`media/test-${slug}`).join('\n'), new RegExp(`media/test-${slug}: .*stands in its words.*Withhold it \\(the flag modern-dead\\)`), `${slug} "${label}"`);
    nowhere(slug, /no photograph of the dead, the wounded or the detained of the modern period is shown/);
  }
  // No word of a list: the photograph waits, and is in no file.
  for (const slug of ['d04', 'd12', 'p1']) nowhere(slug, /it is a photograph of 1900 or later, or without a date: it waits for a look/);
  // The look of one reader opens the harbour; the reader who refuses sets the flag.
  assert.ok(where('test/p2-960.avif').includes('place/test-town-beta/index.html'));
  assert.match(said('media/test-p3').join('\n'), /media\/test-p3 should carry the flag modern-dead: the reader Test Reviewer, reader A refused it/);
  nowhere('p3', /refused it/);
  // A photograph of 1988 of human remains, flagged, with its review mark and the line of two readers. The place that it depicts dates nothing: it
  // waits for the look of two readers who say where the date of the remains comes from, and the mark does not open it. No veil.
  assert.deepEqual(said('media/test-r6'), []);
  nowhere('r6', /it waits for a look of two readers \(remains-before-1900, with a reason that names the source of the date\)/);
  assert.deepEqual(where('test/r6-veil'), []);
  // The remains of a person who died in 1988, with the mark and the line: never, and no veil.
  assert.match(said('media/test-r7').join('\n'), /media\/test-r7 should carry the flag modern-dead: it shows human remains, and it is a picture of person\/test-late, which is dated 1900 or later/);
  nowhere('r7', /the dead of the modern period are not shown, also not behind a notice/);
  assert.deepEqual(where('test/r7-veil'), []);
  // A photograph of 2015 of the remains of the third century, with its mark: behind the notice on the page of the object, and on no card.
  assert.deepEqual(said('media/test-r8'), []);
  assert.ok(where('test/r8-veil.avif').includes('object/test-remains/index.html'));
  assert.equal(upload(['test/r8-veil.avif'])['test/r8-veil.avif'], null);
  assert.deepEqual(where('test/r8-400.avif'), [], 'no thumbnail of human remains');
});

test('finding 7: the texts file leaves out the directive of a withheld picture, and a withheld picture has no link to its holder', () => {
  const told = files.get('data/texts.jsonl.gz')!;
  assert.ok(told.includes('story/test-walk'));
  assert.doesNotMatch(told, /media\/test-b1/);
  assert.match(told, /:: picture media\/test-1\b/, 'the directive of a picture that is shown stays');
  // The picture that carries the flag since the first day (media/test-5): its notice stands on the page of the object, without any address of the picture.
  const page = files.get('object/test-manuscript/index.html')!;
  assert.match(page, /does not show pictures of prophets/);
  assert.deepEqual(where('collection.example/5"'), []);
  assert.doesNotMatch(page, /The original at its holder/);
  // A picture that waits: the notice, and no link (the drawing of the test museum on the page of its town).
  const town = files.get('place/test-town-beta/index.html')!;
  assert.match(town, /It waits until a person has looked at it/);
  assert.deepEqual(where('collection.example/w1"'), []);
  // Human remains keep the link inside their notice.
  assert.match(files.get('object/test-remains/index.html')!, /m-veil[\s\S]*The original at its holder/);
});

test('third review: a list of the readers that cannot be read stops the build, the pack, the list of hidden files and the upload, and the check says why', () => {
  const file = join(museum, 'content/reviews/media.json');
  const before = readFileSync(file, 'utf8');
  const tool = (rel: string): { code: number; out: string } => { try { return { code: 0, out: execFileSync(process.execPath, [join(ENGINE, rel)], { env: { ...process.env, MUSEUM_ROOT: museum }, encoding: 'utf8', stdio: 'pipe' }) }; } catch (e) { const x = e as { status: number; stdout: string; stderr: string }; return { code: x.status, out: x.stdout + x.stderr }; } };
  const list = JSON.parse(before) as Json;
  const { answer, ...without } = { ...(list.reviewed as Json[]).find((l) => l.answer === 'refuse')!, id: 'media/test-h1' } as Json;
  assert.equal(answer, 'refuse');
  try {
    for (const [name, text, says] of [
      ['a comma too many', before.replace(/\]\s*\}\s*$/, ',]}'), /the file is not JSON/],
      ['a line without an answer', JSON.stringify({ ...list, reviewed: [...list.reviewed, without] }), /media\/test-h1: it has no answer/],
      ['an answer under another key', JSON.stringify({ ...list, reviewed: [...list.reviewed, { ...without, answers: 'refuse' }] }), /"answers" is no key of a line/],
    ] as const) {
      writeFileSync(file, text);
      const stops = /content\/reviews\/media\.json cannot be read: [\s\S]*nothing is built, packed or uploaded/;
      for (const got of [run('build'), tool('tools/media/pack.ts'), tool('tools/media/hidden-files.ts')]) { assert.notEqual(got.code, 0, name); assert.match(got.out, stops, name); assert.match(got.out, says, name); }
      assert.equal(existsSync(join(process.env.MUSEUM_WORK!, 'media')), false, 'the tools read the list before they make a folder');
      assert.throws(() => upload(['test/h1-960.avif']), stops, name);
      const got = run('check', 'depiction');
      assert.equal(got.code, 1, name);
      assert.match(got.out, says, name);
    }
  } finally { writeFileSync(file, before); }
  assert.equal(upload(['test/h1-960.avif'])['test/h1-960.avif'], null, 'the list is right again');
});

test('finding 7: a museum that shows no human remains (pictures.human_remains: "none")', () => {
  editJson('museum.json', (v) => { v.pictures = { ...v.pictures, human_remains: 'sometimes' }; });
  assert.match(run('build').out, /pictures\.human_remains.*"behind-notice" or "none"/);
  editJson('museum.json', (v) => { v.pictures.human_remains = 'none'; });
  run('build');
  const all = texts();
  for (const needle of ['test/4-', 'collection.example/4"', 'cards/object/test-remains']) assert.deepEqual(where(needle, all), [], needle);
  const page = all.get('object/test-remains/index.html')!;
  assert.match(page, /does not show pictures of human remains/);
  assert.ok(page.includes('Test Human Remains'), 'the record keeps its text');
  for (const key of ['test/4-960.avif', 'test/4-veil.avif']) assert.match(upload([key])[key] ?? '', /this museum shows none/);
  editJson('museum.json', (v) => { delete v.pictures.human_remains; if (!Object.keys(v.pictures).length) delete v.pictures; });
});

test('finding 4: a protective flag that leaves a record needs a line of two readers; the lock cannot go stale; the launch asks for it', () => {
  const flags = (): { code: number; out: string } => run('check', 'flags');
  assert.match(flags().out, /ok {4}flags /);
  // The flags are taken out by hand, as the reader did.
  edit('data/media/test-00.jsonl', (recs) => { delete byId(recs, 'media/test-5').flags; });
  edit('data/object/test-00.jsonl', (recs) => { delete byId(recs, 'object/test-manuscript').flags; });
  edit('data/monument/test-00.jsonl', (recs) => { delete byId(recs, 'monument/test-temple').flags; });
  const gone = flags();
  assert.equal(gone.code, 1);
  for (const [id, flag] of [['media/test-5', 'prophet-depiction'], ['object/test-manuscript', 'prophet-depiction'], ['monument/test-temple', 'contested']]) {
    assert.match(gone.out, new RegExp(`${id} carried the protective flag ${flag}, and the flag is gone\\. Put it back .*or let two readers who did not write the record say in content/reviews/flags\\.json why it may go`), id);
  }
  // The build leaves the picture out whatever the flags say.
  assert.equal(run('build').code, 1);
  assert.deepEqual(where('test/5-', texts()), []);

  // A line of one reader under two names, and a line of the author of the record, open nothing; two readers with a reason do.
  const line = (id: string, flag: string, readers: string[], reason = 'Made up: the two readers found that the dispute named by the flag is settled in the sources.') => ({ id, flag, readers, date: DAY, reason });
  editJson('content/reviews/flags.json', (v) => { v.v = 1; v.removed = [line('monument/test-temple', 'contested', ['Test Agent', 'Test Agent, second pass']), line('object/test-manuscript', 'prophet-depiction', ['First Test Reader', 'tests/fixture']),
    line('media/test-5', 'prophet-depiction', ['First Test Reader', 'Second Test Reader'], 'Too short.')]; });
  const weak = flags().out;
  assert.match(weak, /entry 1 \(monument\/test-temple\): the two readers are one: after folding case, spaces and punctuation, neither name may hold the other/);
  assert.match(weak, /object\/test-manuscript: the reader "tests\/fixture" is the author or the importer of the record/);
  assert.match(weak, /entry 3 \(media\/test-5\): "reason" must say in 40 characters or more why the flag may go/);
  for (const id of ['monument/test-temple', 'object/test-manuscript', 'media/test-5']) assert.match(weak, new RegExp(`${id} carried the protective flag`), `${id} is still a fault`);
  editJson('content/reviews/flags.json', (v) => { v.removed = [line('monument/test-temple', 'contested', ['First Test Reader', 'Second Test Reader'])]; });
  const one = flags().out;
  assert.doesNotMatch(one, /monument\/test-temple/);
  assert.match(one, /media\/test-5 carried the protective flag prophet-depiction, and the flag is gone/);

  // A record that left the museum needs a line with its old id: a record that got a new id would lose its flag in silence. A flag that the lock does not hold asks for the command.
  edit('data/media/test-00.jsonl', (recs) => { byId(recs, 'media/test-5').flags = ['prophet-depiction']; });
  edit('data/object/test-00.jsonl', (recs) => { byId(recs, 'object/test-manuscript').flags = ['prophet-depiction']; });
  edit('data/topic/test-00.jsonl', (recs) => { recs.splice(recs.findIndex((r) => r.id === 'topic/test-craft'), 1); });
  assert.match(flags().out, /FAIL {2}flags [^]*schema\/flags\.lock\.json: 1 row\(s\) name what the museum does not hold/);
  assert.match(readFileSync(join(process.env.MUSEUM_WORK!, 'ingest', 'lost-rows.json'), 'utf8'), /topic\/test-craft carried the protective flag no-depiction, and no record has this id any more/);
  editJson('content/reviews/flags.json', (v) => { v.removed.push(line('topic/test-craft', 'no-depiction', ['First Test Reader', 'Second Test Reader'], 'Made up: the topic left the museum, and no other record took its place.')); });
  assert.match(flags().out, /ok {4}flags /);
  edit('data/monument/test-00.jsonl', (recs) => { byId(recs, 'monument/test-mosque').flags = ['contested']; });
  assert.match(flags().out, /1 protective flags of the records are not in the lock \(the first: monument\/test-mosque \(contested\)\); run "museum flags:lock"/);
  // The command only adds: what the lock held stays in it.
  const before = JSON.parse(readFileSync(join(museum, 'schema/flags.lock.json'), 'utf8')) as { flags: Record<string, string[]> };
  assert.equal(run('flags:lock').code, 0);
  const now = JSON.parse(readFileSync(join(museum, 'schema/flags.lock.json'), 'utf8')) as { flags: Record<string, string[]> };
  for (const [flag, ids] of Object.entries(before.flags)) for (const id of ids) assert.ok(now.flags[flag]!.includes(id), `${id} ${flag}`);
  assert.ok(now.flags.contested!.includes('monument/test-mosque') && now.flags.contested!.includes('monument/test-temple'));

  // Without a lock the launch does not pass.
  rmSync(join(museum, 'schema/flags.lock.json'));
  assert.match(run('check:launch').out, /FAIL {2}flags-lock[\s\S]*schema\/flags\.lock\.json[^\n]*museum flags:lock/);
});

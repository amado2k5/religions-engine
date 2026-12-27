// The frozen list of the persons who are never shown: the form of a name, the tool that makes the list, and the list itself.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { loadMarks } from '../tools/ingest/lib/no-depiction.ts';
import { ENGINE } from '../tools/lib/config.mjs';
import { rowsOf, textOfList, yearOf } from '../tools/safety/never-shown/build.ts';
import { indexNames, listedAs, listedIn, loadNames, nameKey, namesIn, ruledOut } from '../tools/safety/never-shown/names.ts';

test('one form of a name: letters, marks, titles, the article and the word for son', () => {
  for (const [a, b] of [['Hz. Zorbal', 'zorbal'], ['Hazreti Zorbal', 'zorbal'], ['Imam al-Zorbal', 'zorbal'], ['Saint Zorbal', 'zorbal'], ['Sayyidinā Zorbāl', 'zorbal'], ['Zorbal bin Aldham', 'zorbal ibn aldham'], ['Zorbal b. Aldham', 'zorbal ibn aldham'],
    ['سيدنا زُرْبَـل', 'زربل'], ['زربل رضي الله عنه', 'زربل'], ['أحمد', 'احمد'], ['Zorbal (r.a.)', 'zorbal']] as const) assert.equal(nameKey(a), b, a);
  assert.equal(nameKey('فاطمة'), nameKey('فاطمه'));
  assert.equal(nameKey('الحسين بن علي'), nameKey('حسین ابن علی'));
  // A title that is the whole name stays.
  assert.equal(nameKey('Imam'), 'imam');
  assert.deepEqual(namesIn('Zorbala bint Aldham (Mary)'), ['Zorbala bint Aldham', 'Mary']);
  assert.deepEqual(namesIn('Zorbala, wife of Pharaoh'), ['Zorbala, wife of Pharaoh', 'Zorbala']);
  assert.deepEqual(namesIn('Zorbal (Companion)'), ['Zorbal']);
});

const PERSONS = [
  { id: 'person/zorbal', roles: ['companion'], label: { en: 'Zorbal ibn Aldham', ar: 'زربل بن ألدهم' }, names: [{ kind: 'full', lang: 'ar', value: 'زربل بن ألدهم بن لندهم' }], aliases: ['person/zorbal-old'], born: { edtf: '0600~' }, died: { edtf: '0661-01' }, external_ids: { wikidata: 'Q90000099' } },
  { id: 'person/lindha', story_roles: [{ role: 'prophet-figure' }], label: { en: 'Lindha' }, name_parts: { kunya: [{ value: 'أم زربل', translit: 'Umm Zorbal' }] } },
  { id: 'person/scholar', roles: ['scholar'], themes: ['prophets'], label: { en: 'Aldham the Scholar' } },
];

test('the tool takes the marked persons, with every name in every script', () => {
  const rows = rowsOf(PERSONS, loadMarks());
  assert.deepEqual(rows.map((r) => r.im), ['person/lindha', 'person/zorbal']);
  assert.deepEqual(rows[0], { im: 'person/lindha', names: ['lindha', 'umm zorbal', 'ام زربل'] });
  assert.deepEqual({ ...rows[1], names: rows[1]!.names.length }, { im: 'person/zorbal', was: ['person/zorbal-old'], wikidata: 'Q90000099', born: 600, died: 661, names: 3 });
  // The years of a namesake in the record of islam.museum would rule out the right person: they are left out.
  const [wrong] = rowsOf([{ ...PERSONS[0]!, born: { edtf: '1559' }, died: { edtf: '1620' } }], loadMarks());
  assert.deepEqual([wrong!.born, wrong!.died], [undefined, undefined]);
  assert.match(listedAs({ label: 'Zorbal ibn Aldham', end: { y: 605 } }, indexNames({ list: [wrong!] }))!, /person\/zorbal/);
  assert.equal(yearOf({ edtf: '-0004' }), -4);
  assert.equal(yearOf({ edtf: '06XX' }), undefined);
  const file = JSON.parse(textOfList(rows, 'c'.repeat(40)));
  assert.deepEqual([file.from.commit, file.persons, file.names], ['c'.repeat(40), 2, 6]);
});

test('the tool reads a checkout on disk and writes the commit that it read', (t) => {
  // The reader of the YAML files is Python with PyYAML; a machine without it cannot make the list, and does not need to.
  try { execFileSync('python3', ['-I', '-c', 'import yaml'], { stdio: 'ignore' }); } catch { t.skip('no PyYAML on this machine'); return; }
  const dir = mkdtempSync(join(tmpdir(), 'never-shown-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(dir, 'data', 'person'), { recursive: true });
  // JSON is YAML.
  for (const p of PERSONS) writeFileSync(join(dir, 'data', 'person', `${p.id.slice(7)}.yaml`), JSON.stringify(p));
  const git = (...a: string[]) => execFileSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@example.org', '-c', 'commit.gpgsign=false', ...a], { stdio: 'pipe' }).toString().trim();
  git('init', '-q'); git('add', '.'); git('commit', '-q', '-m', 'a test');
  const out = join(dir, 'names.json');
  execFileSync('node', [join(ENGINE, 'tools/safety/never-shown/build.ts'), dir, '--out', out], { env: { ...process.env, MUSEUM_ROOT: join(ENGINE, 'fixture') } });
  const file = JSON.parse(readFileSync(out, 'utf8'));
  assert.equal(file.from.commit, git('rev-parse', 'HEAD'));
  assert.equal(file.persons, 2);
});

test('the years decide between two persons of one name, where both sides have them', () => {
  const him = { born: 600, died: 661 };
  for (const r of [{ start: { y: 801 } }, { end: { y: 921 } }, { start: { y: -300 }, end: { y: -250 } }, { start: { y: 780 } }]) assert.ok(ruledOut(r, him), JSON.stringify(r));
  for (const r of [{}, { start: { y: 600 } }, { start: { y: 700 } }, { end: { y: 800 } }]) assert.ok(!ruledOut(r, him), JSON.stringify(r));
  assert.ok(!ruledOut({ start: { y: 300 } }, {}), 'a person of the list without years');
  const index = indexNames({ list: rowsOf(PERSONS, loadMarks()) });
  assert.match(listedAs({ label: 'Hz. Zorbal bin Aldham' }, index)!, /is a name of person\/zorbal/);
  assert.equal(listedAs({ label: 'Zorbal ibn Aldham', start: { y: 1900 } }, index), undefined);
  assert.equal(listedAs({ label: 'Zorbal ibn Aldham al-Lindhami' }, index), undefined);
  assert.match(listedAs({ label: 'x', ext: { im: 'person/zorbal-old' } }, index)!, /islam\.museum/);
  assert.equal(listedIn('A page with Zorbal ibn Aldham on it', index), 'zorbal ibn aldham');
  assert.equal(listedIn('Lindha on a horse', index), undefined, 'one word is no proof');
});

test('the list of the engine is whole and says where it came from', () => {
  const l = loadNames();
  assert.match(l.from.commit, /^[0-9a-f]{40}$/);
  assert.equal(l.list.length, l.persons);
  assert.equal(new Set(l.list.flatMap((p) => p.names)).size, l.names);
  assert.ok(l.persons >= 700, `${l.persons} persons`);
  for (const p of l.list) {
    assert.ok(p.names.length, p.im);
    for (const n of p.names) assert.equal(nameKey(n), n, `${p.im}: "${n}" is not in the one form`);
  }
  const { byWikidata, byIm } = indexNames(l);
  for (const q of ['Q9458', 'Q39619', 'Q334923', 'Q8467', 'Q37731', 'Q42034', 'Q4730963', 'Q493136', 'Q112128']) assert.ok(byWikidata.has(q), q);
  for (const id of ['person/maryam', 'person/isa-ibn-maryam', 'person/adam']) assert.ok(byIm.has(id), id);
});

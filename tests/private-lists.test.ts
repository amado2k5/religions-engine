// The private lists (tools/safety/private/, docs/engineering/03-data-and-ingest.md, section 6a). Every number here is made up and far above any item of Wikidata.
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { CHECKS } from '../tools/check/run.ts';
import { markFaults } from '../tools/safety/private/check.ts';
import { ageLines, LIST_FILES, numbersIn, privateFolder, privateHit, readPrivateLists } from '../tools/safety/private/lists.ts';
import { ENGINE, TestMuseum } from './lib/ingest-museum.ts';

const [TIED, OFFICE, REMOVED] = ['Q999000000001', 'Q999000000003', 'Q999000000004'];
const DAY = ['--on', '2026-12-28'];
const person = (slug: string, label: string, more: object = {}) => ({ id: `person/${slug}`, kind: 'person', label, src: [{ id: 'source/test-book', loc: 'p. 40' }], ...more });
const wd = (q: string) => ({ ext: { wikidata: q } });
/** A museum with one step of its own that gives these records in every run. */
const giving = (t: { after(f: () => void): void }, recs: object[], code = ''): TestMuseum => {
  const m = new TestMuseum(t);
  m.steps({ name: 'first-objects', run: 'selected', stage: 'objects', list: 'first' }, m.partial('people', recs.map((rec) => ({ rec })), { all: true, whole: true, code }));
  return m;
};
/** Every file that the repository would hold. */
const inside = (m: TestMuseum) => Object.entries(m.snapshot()).filter(([f]) => !/^ingest\/people\.json$|^tools\//.test(f));

test('the lists of the tests are made up, and a list that is missing, broken or empty stops with the name of its file and nothing of what it holds', () => {
  assert.equal(readPrivateLists(join(ENGINE, 'tests/fixtures/private')).tied.size, 2);
  const before = process.env.MUSEUM_PRIVATE;
  delete process.env.MUSEUM_PRIVATE;
  try { assert.equal(privateFolder(), join(ENGINE, 'tests/fixtures/private'), 'the test museum never reads the real folder'); } finally { if (before !== undefined) process.env.MUSEUM_PRIVATE = before; }
  const dir = mkdtempSync(join(tmpdir(), 'private-'));
  try {
    const good: Record<string, string> = Object.fromEntries(LIST_FILES.map((f) => [f, readFileSync(join(ENGINE, 'tests/fixtures/private', f), 'utf8')]));
    const put = (files: Record<string, string>) => { for (const f of LIST_FILES) { rmSync(join(dir, f), { force: true }); if (files[f] !== undefined) writeFileSync(join(dir, f), files[f]); } };
    const message = (): string => { try { readPrivateLists(dir); return ''; } catch (e) { return (e as Error).message; } };
    put(good);
    assert.equal(message(), '');
    for (const f of LIST_FILES) {
      const { [f]: _, ...rest } = good;
      put(rest);
      assert.match(message(), new RegExp(`${f.replace('.', '\\.')} is not there`));
      for (const bad of [`["${TIED}", `, `{"ids": ["${TIED}"]}`, `["${TIED}", "a name"]`, `["${TIED.toLowerCase()}"]`, 'null']) {
        put({ ...good, [f]: bad });
        assert.ok(message().includes(f), `${f}: ${bad.length} signs`);
        assert.doesNotMatch(message(), /9990|a name/, 'no message quotes a list');
      }
    }
    put({ ...good, 'hard-block-ids.json': '[]' });
    assert.match(message(), /is empty/);
    // The list of offices may have nobody.
    put({ ...good, 'office-only-ids.json': '[]' });
    assert.equal(message(), '');
    // The removed biographies may not: an empty list, or one that the tool did not make, would switch the protection off without a word.
    const commit = 'a'.repeat(40);
    for (const [bad, says] of [['[]', /is not \{ "v": 1/], [{ v: 1, commit, wikidata: [], names: [] }, /is empty/], [{ v: 1, commit: 'x', wikidata: [REMOVED], names: [] }, /names no commit/], [{ v: 1, wikidata: [REMOVED], names: ['a b'] }, /names no commit/],
      [{ v: 1, commit, wikidata: [REMOVED] }, /is not \{ "v": 1/], [{ v: 1, commit, names: ['a b'] }, /is no plain list/]] as const) {
      put({ ...good, 'removed-biographies.json': typeof bad === 'string' ? bad : JSON.stringify(bad) });
      assert.match(message(), says);
    }
    put({ ...good, 'removed-biographies.json': JSON.stringify({ v: 1, commit, wikidata: [REMOVED], names: [] }) });
    assert.equal(message(), '');
    // The hash says that a list changed, in whatever order it is written.
    put(good);
    const { hash } = readPrivateLists(dir);
    put({ ...good, 'hard-block-ids.json': '["Q999000000002", "Q999000000001"]' });
    assert.equal(readPrivateLists(dir).hash, hash);
    put({ ...good, 'hard-block-ids.json': '["Q999000000001"]' });
    assert.notEqual(readPrivateLists(dir).hash, hash);
  } finally { rmSync(dir, { recursive: true }); }
});

test('an import says of what day the list of the removed biographies is, and warns when it is old or does not say it', (t) => {
  const from = { commit: 'a'.repeat(40), day: '2026-11-20', made: '2026-12-01' };
  assert.deepEqual(ageLines({}, '2026-12-28'), []);
  assert.deepEqual(ageLines({ from }, '2026-12-29'), ['the list of the removed biographies was made from islam.museum at aaaaaaa of 2026-11-20, on 2026-12-01']);
  assert.match(ageLines({ from }, '2026-12-30')[1]!, /^WARNING: that list is 29 days old/);
  assert.match(ageLines({ from: { commit: from.commit } }, '2026-12-28')[1]!, /^WARNING: that list does not say on which day it was made/);
  assert.match(ageLines({ from }, '2026-11-30')[1]!, /^WARNING: .* a day that is still to come/);
  assert.match(ageLines({ from: { ...from, day: '2026-10-01' } }, '2026-12-02')[1]!, /^WARNING: the clone of islam\.museum behind that list was 61 days old/);
  const m = giving(t, [person('test-five-free', 'Test Five Free')]);
  const file = join(m.private, 'removed-biographies.json');
  const list = { v: 1, commit: from.commit, commit_day: from.day, made: '2026-10-01', wikidata: [REMOVED], names: [] };
  writeFileSync(file, JSON.stringify(list));
  const { code, text } = m.ingest(DAY);
  assert.equal(code, 0, text);
  assert.match(text, /made from islam\.museum at aaaaaaa of 2026-11-20, on 2026-10-01\nWARNING: that list is 88 days old/);
  writeFileSync(file, JSON.stringify({ ...list, made: 'yesterday' }));
  assert.match(m.ingest(DAY).text, /removed-biographies\.json has a "commit_day" or a "made" that is no day/);
});

test('a list that is made up for the tests is no list for any museum but the test museum', (t) => {
  // A copy outside every repository: where the folder lies is asked before.
  const folder = mkdtempSync(join(tmpdir(), 'private-'));
  t.after(() => rmSync(folder, { recursive: true }));
  for (const f of LIST_FILES) writeFileSync(join(folder, f), readFileSync(join(ENGINE, 'tests/fixtures/private', f)));
  assert.equal(readPrivateLists(folder, 'testland').removed.size, 1);
  for (const slug of ['christianity', 'algeria']) assert.throws(() => readPrivateLists(folder, slug), /removed-biographies\.json is made up for the tests\. Nothing is imported/);
});

test('a number is found in every form, and a record is asked by its own number and by the item that it rests on', () => {
  assert.deepEqual([...numbersIn('a/Q12.json wiki/Q13 "Q14", some-name-q15 Q16a xQ17 Q0 Q18 Q19é Q20و')], ['Q12', 'Q13', 'Q14', 'Q15', 'Q18', 'Q19', 'Q20']);
  assert.deepEqual([...numbersIn('wd%3AQ21 a%2fQ22 %5122 "wikidata": 23, wikidata="24" "wikidata":"Q25" "geonames": 26')].sort(), ['Q21', 'Q22', 'Q23', 'Q24', 'Q25']);
  assert.deepEqual([...numbersIn(String.raw`"wikidata": [31, "Q32", 33] "qid": 34 %253AQ35 \u005136 &#81;37 &#x51;38 Special:EntityData/39 "geonames": [40]`)].sort(), ['Q31', 'Q32', 'Q33', 'Q34', 'Q35', 'Q36', 'Q37', 'Q38', 'Q39']);
  const l = readPrivateLists(join(ENGINE, 'tests/fixtures/private'));
  const why = (r: Parameters<typeof privateHit>[0]) => privateHit(r, l)?.why;
  assert.equal(why({ id: 'group/a', ...wd(TIED) }), 'tied by a link');
  assert.equal(why({ id: 'object/a', src: [{ id: 'source/wikidata', loc: TIED }] }), 'tied by a link');
  assert.equal(why({ id: 'object/a', src: [{ id: 'source/wikidata', url: `https://www.wikidata.org/wiki/${TIED}` }] }), 'tied by a link');
  assert.equal(why({ id: 'person/a', ...wd(OFFICE) }), 'an office only');
  assert.equal(why({ id: 'person/a', ...wd(REMOVED) }), 'a removed biography');
  assert.equal(why({ id: 'person/a', label: 'Somebody', names: [{ t: 'Made-Up  Removed Person' }] }), 'the name of a removed biography');
  assert.equal(why({ id: 'place/a', label: 'Made Up Removed Person' }), undefined, 'a removed biography is a person');
  assert.equal(why({ id: 'person/a', label: 'Made Up Removed Person the Younger', ...wd('Q999000000099') }), undefined);
});

test('the gate refuses what a private list holds: no record, no relation, and in the repository one number', (t) => {
  const m = giving(t, [
    person('test-one-tied', 'Test One Tied', wd(TIED)), person('test-two-office', 'Test Two Office', wd(OFFICE)), person('test-three-gone', 'Test Three Gone', wd(REMOVED)), person('made-up', 'Made Up Removed Person'),
    person('test-four-free', 'Test Four Free', { ...wd('Q999000000099'), rel: [['student_of', 'person/test-one-tied'], ['student_of', 'person/test-ruler-one']] }),
  ], "gate.hold('`person/test-one-tied`', 'a row of the importer'); gate.join('`person/test-four-free`, student_of', { name: 'Test One Tied', ext: { wikidata: { id: 'Q999000000001', line: '' } } }, ['person']);");
  const plan = m.ingest(['--plan']);
  assert.doesNotMatch(plan.text, /test-one-tied|test-three-gone|Q99900000000[1-4]/, plan.text);
  const got = m.ingest([...DAY, '--blocked-report', m.out]);
  assert.match(got.text, /the private lists held back 4 record\(s\), in all steps and all lists together/);
  for (const slug of ['test-one-tied', 'test-two-office', 'test-three-gone', 'made-up']) assert.equal(m.record(`person/${slug}`), undefined, slug);
  assert.deepEqual(m.record('person/test-four-free')!.rel, [['student_of', 'person/test-ruler-one']]);
  for (const [f, text] of inside(m)) assert.doesNotMatch(text, /Q99900000000[1-4]|test-one-tied|test-two-office|test-three-gone|person\/made-up|One Tied/, f);
  assert.match(m.read('ingest/reports/held.md'), /## The private lists\n\n- 4 record\(s\) are held back, in all steps and all lists together/);
  assert.doesNotMatch(got.text, /Q99900000000[1-4]|One Tied/);
  const out = JSON.parse(readFileSync(m.out, 'utf8')) as { private: Record<string, { item: string; why: string }[]> };
  assert.deepEqual(out.private.people!.map((r) => [r.item, r.why]), [[TIED, 'tied by a link'], [OFFICE, 'an office only'], [REMOVED, 'a removed biography'], ['person/made-up', 'the name of a removed biography']]);
});

test('the report on the manifests counts a file of a listed number and shows nothing of it, not even that something is left out', (t) => {
  const m = new TestMuseum(t);
  const line = (path: string) => m.file(path, '{}');
  const lines = ['wikidata/other-Q999000000077.json', `wikidata/zubar-made-up-${TIED}.json`, `wikidata/${OFFICE.toLowerCase()}-kef.json`].map(line);
  m.harvest('harvest_manifest-more.jsonl', ...lines);
  for (const l of lines) rmSync(join(m.raw, l.local_path as string));
  const got = m.ingest(DAY);
  const text = m.read('ingest/reports/manifest.md');
  assert.match(text, /the file is not there: 3, such as `wikidata\/other-Q999000000077\.json`\n/);
  for (const said of [text, got.text]) assert.doesNotMatch(said, /zubar|-kef|Q…|Q99900000000[1-4]/i);
  // When no path is left that may be shown, the count stands alone.
  m.harvest('harvest_manifest-more.jsonl', ...lines.slice(1));
  m.ingest(DAY);
  assert.match(m.read('ingest/reports/manifest.md'), /the file is not there: 2\n/);
});

test('no error names a record that a private list holds back: the lists are asked first', (t) => {
  const twice = person('test-one-tied', 'Test One Tied', wd(TIED));
  for (const recs of [[person('test-one-tied', 'Test One Tied', { ...wd(TIED), x: { alt: 'A text.' } })], [person('test-one-tied', 'Test One Tied', { ...wd(TIED), x: { chapter_none: [] } })], [twice, twice]]) {
    const got = giving(t, recs).ingest(DAY);
    assert.doesNotMatch(got.text, /test-one-tied|One Tied|Q99900000000[1-4]/);
    assert.match(got.text, /the private lists held back 1 record/);
  }
  // Of any other record the error still says which one it is.
  assert.match(giving(t, [person('test-free', 'Test Free', { x: { alt: 'A text.' } })]).ingest(DAY).text, /person\/test-free: x\.alt is the museum's own word/);
});

test('a name of a refused person stands in no report, and the records that lost a connection are listed outside the repository', (t) => {
  const m = giving(t, [
    person('test-one-tied', 'Zubar Made-Up (1900–1950)', { ...wd(TIED), names: [{ t: 'Kef the Elder', lang: 'en' }] }),
    person('test-four-free', 'Test Four Free', { rel: [['student_of', 'person/test-one-tied']] }), person('test-five-free', 'Test Five Free'),
  ], "gate.join('`person/test-five-free`, student_of', { name: 'Zubar Made-Up' }, ['person']); gate.hold('`person/test-five-free`', 'left out: the pupil of kef the  elder'); gate.hold('`person/test-five-free`', 'a row that stays');");
  const got = m.ingest([...DAY, '--blocked-report', m.out]);
  for (const [f, text] of inside(m)) assert.doesNotMatch(text, /Zubar|kef/i, f);
  assert.doesNotMatch(got.text, /Zubar|kef/i);
  assert.match(m.read('ingest/reports/held.md'), /a row that stays/);
  assert.match(got.text, /1 record\(s\) lost a connection to one of them/);
  const out = JSON.parse(readFileSync(m.out, 'utf8')) as { look: Record<string, string[]> };
  assert.deepEqual(out.look, { people: ['person/test-four-free'] });
});

test('a row of the museum for a refused person is counted, and its id stands neither beside the number of the refused nor in a check', (t) => {
  const m = giving(t, [person('test-one-tied', 'Zubar Made-Up', wd(TIED)), person('test-five-free', 'Test Five Free')]);
  const file = 'schema/perspectives.json';
  const p = m.json<{ frames: Record<string, object> }>(file);
  m.write(file, { ...p, frames: { ...p.frames, 'person/test-one-tied': { ...p.frames['event/test-expulsion']!, frame: 'test-tied' } } });
  m.write('ingest/frames.json', { 'person/test-one-tied': 'test-tied' });
  for (const [args, where] of [[['--plan'], /MUSEUM_WORK/], [DAY, /lost-rows\.json/], [DAY, /lost-rows\.json/]] as const) {
    const { text } = m.ingest([...args]);
    assert.match(text, /ingest\/frames\.json: 1 row\(s\) name what the museum does not hold/);
    assert.match(text, where);
    assert.doesNotMatch(text, /test-one-tied|zubar/i, args.join(' '));
  }
  const checked = m.museum(['check', 'frames']).text;
  assert.match(checked, /1 row\(s\) name what the museum does not hold; they stand in/);
  assert.doesNotMatch(checked, /test-one-tied/);
  const rows = (JSON.parse(readFileSync(join(m.dir, 'work', 'ingest', 'lost-rows.json'), 'utf8')) as { rows: Record<string, { row: string }[]> }).rows;
  assert.deepEqual(Object.fromEntries(Object.entries(rows).map(([k, of]) => [k, of.map((r) => r.row)])), { 'museum ingest': ['there is no record person/test-one-tied'], 'museum check frames': ['person/test-one-tied: there is no record or story with this id'] });
  // A run of some steps alone does not ask why a record is missing, and names none.
  const people = m.json<{ give: object[] }>('ingest/people.json');
  m.write('ingest/people.json', { ...people, give: [...people.give, { rec: person('test-six-free', 'Test Six Free') }] });
  const some = m.ingest([...DAY, 'base']).text;
  assert.match(some, /base: nothing new/);
  assert.doesNotMatch(some.replace(/^.*ingest\/people\.json.*$/gm, ''), /test-one-tied/);
});

test('a row on somebody else who bears a listed name is not lost: it stands outside the repository, and the import says how many there are', (t) => {
  const m = giving(t, [person('test-five-free', 'Test Five Free'), person('omar-lom', 'Test Omar Lom')], "gate.hold('`person/omar-lom`', 'left out: a teacher of Omar Lom has no source'); gate.hold('`person/test-five-free`', 'a row that stays');");
  const file = join(m.private, 'removed-biographies.json');
  writeFileSync(file, JSON.stringify({ ...JSON.parse(readFileSync(file, 'utf8')) as object, names: ['omar'] }));
  const got = m.ingest([...DAY, '--blocked-report', m.out]);
  const held = m.read('ingest/reports/held.md');
  assert.match(held, /a row that stays/);
  assert.doesNotMatch(held + got.text, /Omar Lom/);
  assert.match(got.text, /1 row\(s\) are left out of the reports and of this screen/);
  const { quiet } = JSON.parse(readFileSync(m.out, 'utf8')) as { quiet: Record<string, string[]> };
  assert.match(quiet['held.md, people']!.join(), /a teacher of Omar Lom has no source/);
  assert.match(m.ingest(['--plan']).text, /base: nothing new/);
});

test('a published record that a private list takes out leaves a count in both files, and no row; its address leads nowhere, and the check of the addresses says nothing', (t) => {
  const m = new TestMuseum(t);
  m.steps({ name: 'first-objects', run: 'selected', stage: 'objects', list: 'first' },
    m.partial('people', [{ rec: person('test-five', 'Test Five', { ...wd('Q999000000005'), aliases: ['person/test-old-five'] }) }, { rec: person('test-six', 'Test Six', wd('Q999000000006')) }, { rec: person('test-seven', 'Test Seven', wd('Q999000000007')) }], { all: true, whole: true }));
  const first = m.ingest(DAY);
  assert.equal(first.code, 0, first.text);
  m.publish();
  const people = m.json<{ give: object[] }>('ingest/people.json');
  m.write('ingest/people.json', { ...people, give: people.give.slice(0, 2) });
  writeFileSync(join(m.private, 'hard-block-ids.json'), '["Q999000000001", "Q999000000005"]');
  const plan = m.ingest(['--plan']).text;
  assert.match(plan, / {2}remove person\/test-seven\n/);
  assert.match(plan, / {2}remove 1 record\(s\) that a private list holds back/);
  assert.doesNotMatch(plan, /test-five|test-old-five/);
  // (The run fails at its end: the made-up importer keeps its numbers in ingest/people.json, and private:check finds them.)
  m.ingest(DAY);
  const former = m.json<{ former: Record<string, string>; closed?: number }>('schema/former.json');
  assert.deepEqual([former.closed, former.former['person/test-seven']], [2, 'person']);
  assert.match(m.read('ingest/reports/withdrawn-2026-12-28.md'), /- 1 record\(s\) left the museum, and nothing more is said of them; at their addresses nothing stands/);
  for (const [f, text] of inside(m)) assert.doesNotMatch(text, /test-five|test-old-five/, f);
  // A second one on the same day: the row gives the sum.
  writeFileSync(join(m.private, 'hard-block-ids.json'), '["Q999000000001", "Q999000000005", "Q999000000006"]');
  m.ingest(DAY);
  assert.equal(m.json<{ closed?: number }>('schema/former.json').closed, 3);
  assert.match(m.read('ingest/reports/withdrawn-2026-12-28.md'), /- 2 record\(s\) left the museum/);
  assert.doesNotMatch(m.read('ingest/reports/withdrawn-2026-12-28.md'), /- 1 record/);
  assert.match(m.museum(['check', 'addresses']).text, /ok +addresses/);
  // An address that is lost beside them is still found, and the message names none.
  const file = 'schema/former.json';
  m.write(file, { ...m.json<object>(file), closed: 2 });
  const lost = m.museum(['check', 'addresses']).text;
  assert.match(lost, /3 addresses of the published version lead nowhere, and the table counts 2 that were closed/);
  // The way back takes the marks of the import with it: with the stamps of today the next run would say "nothing new".
  assert.match(lost, /git checkout \S+ -- data schema\/former\.json( schema\/flags\.lock\.json)? ingest\/stamps\.json\)/);
  assert.doesNotMatch(lost, /test-five|test-six/);
});

test('the count of the closed addresses is that of the addresses that are lost: an older address adds nothing, a record that comes back takes its own away, and a record deleted by hand is always found', (t) => {
  const people = [person('test-five', 'Test Five', wd('Q999000000005')), person('test-six', 'Test Six', wd('Q999000000006')), person('test-seven', 'Test Seven', wd('Q999000000007'))];
  const m = giving(t, people);
  const file = 'schema/former.json';
  const closed = () => m.json<{ closed?: number }>(file).closed;
  const list = (...q: string[]) => writeFileSync(join(m.private, 'hard-block-ids.json'), JSON.stringify(['Q999000000001', ...q]));
  const check = () => m.museum(['check', 'addresses']).text;
  assert.equal(m.ingest(DAY).code, 0);
  // An address of long ago leads to the record: the published version has no record there any more, so nothing more is lost with it.
  const table = m.json<{ former: Record<string, string> }>(file);
  m.write(file, { ...table, former: { ...table.former, 'person/test-of-long-ago': 'person/test-five' } });
  m.publish();
  const deleted = () => { const f = 'data/person/people-00.jsonl'; const was = m.read(f); m.write(f, was.split('\n').filter((l) => !l.startsWith('{"id":"person/test-seven"')).join('\n')); const text = check(); m.write(f, was); return text; };
  list('Q999000000005');
  m.ingest(DAY);
  assert.equal(closed(), 1);
  assert.match(check(), /ok +addresses/);
  assert.match(deleted(), /2 addresses of the published version lead nowhere, and the table counts 1 that were closed/);
  // The record comes back.
  list();
  m.ingest(DAY);
  assert.ok(m.record('person/test-five'));
  assert.equal(closed(), undefined);
  assert.match(check(), /ok +addresses/);
  assert.match(deleted(), /FAIL +addresses[^]*data\/person\/people-00\.jsonl: 1 row\(s\) name what the museum does not hold; they stand in/);
  assert.match(readFileSync(join(m.dir, 'work', 'ingest', 'lost-rows.json'), 'utf8'), /the address \/person\/test-seven\/ of the published version leads nowhere/);
  // A count that is too high is found too.
  m.write(file, { ...m.json<object>(file), closed: 1 });
  assert.match(check(), /0 addresses of the published version lead nowhere, and the table counts 1 that were closed/);
  m.write(file, { ...m.json<object>(file), closed: undefined });
  // What the published version has closed stays closed, also when the record comes back after that.
  list('Q999000000005');
  m.ingest(DAY);
  m.publish();
  assert.match(check(), /ok +addresses/);
  list();
  m.ingest(DAY);
  assert.equal(closed(), 1);
  assert.match(check(), /ok +addresses/);
  m.write(file, { ...m.json<object>(file), closed: undefined });
  assert.match(check(), /the number never goes under it/);
});

test('a file that was deleted by hand and is imported again takes nothing off the closed addresses, and nothing names the person of the list', (t) => {
  const m = giving(t, [person('test-five', 'Test Five', { ...wd('Q999000000005'), flags: ['no-depiction'] }), person('test-six', 'Test Six', wd('Q999000000006')), person('test-seven', 'Test Seven', wd('Q999000000007'))]);
  const file = 'schema/former.json', lock = 'schema/flags.lock.json';
  const table = () => m.json<{ closed?: number }>(file);
  const flags = () => m.json<{ flags: Record<string, string[]>; closed?: Record<string, number> }>(lock);
  const list = (...q: string[]) => writeFileSync(join(m.private, 'hard-block-ids.json'), JSON.stringify(['Q999000000001', ...q]));
  const said: string[] = [];
  const run = (...args: string[]) => { const { text } = m.museum(args); said.push(text); return text; };
  m.ingest(DAY);
  assert.equal(m.museum(['flags:lock']).code, 0);
  assert.ok(flags().flags['no-depiction']!.includes('person/test-five'));
  m.publish();
  list('Q999000000005');
  m.ingest(DAY);
  assert.deepEqual([table().closed, flags().closed], [1, { 'no-depiction': 1 }]);
  assert.match(run('check', 'addresses', 'flags'), /ok +addresses[^]*ok +flags /);
  rmSync(join(m.root, 'data/person/people-00.jsonl'));
  assert.match(run('check', 'addresses'), /3 addresses of the published version lead nowhere, and the table counts 1/);
  rmSync(join(m.root, 'ingest/stamps.json'));
  const again = m.ingest(DAY).text;
  assert.ok(m.record('person/test-six'));
  assert.deepEqual([table().closed, flags().closed, m.record('person/test-five')], [1, { 'no-depiction': 1 }, undefined]);
  assert.match(run('check', 'addresses', 'flags'), /ok +addresses[^]*ok +flags /);
  // The count taken away by hand, too: the check still fails, and says where the address stands.
  m.write(file, { ...table(), closed: undefined });
  assert.match(run('check', 'addresses'), /FAIL +addresses[^]*1 row\(s\) name what the museum does not hold; they stand in .*lost-rows\.json/);
  assert.match(readFileSync(join(m.dir, 'work', 'ingest', 'lost-rows.json'), 'utf8'), /the address \/person\/test-five\/ of the published version leads nowhere/);
  // The tool that finds an heir asks the lists, and writes no row for the person.
  const former = m.tool('tools/ingest/former.ts');
  said.push(former.text, again);
  assert.match(former.text, /a private list holds back 1 of them/);
  // What the museum's own files say of the person is counted by every check.
  m.write('content/en/person/test-five.md', 'An account.\n');
  m.write('content/en/story/test-lost.md', m.read(`content/en/story/${readdirSync(join(m.root, 'content/en/story')).filter((f) => f.endsWith('.md'))[0]!}`) + '\nA line on [somebody](/person/test-five/).\n');
  assert.match(run('check', 'accounts', 'textlinks', 'flags'), /FAIL +accounts[^]*content\/en\/: 1 row[^]*FAIL +textlinks[^]*content\/en\/: 1 row/);
  // `flags:lock` does not bring the id back.
  assert.equal(m.museum(['flags:lock']).code, 0);
  for (const text of [...said, m.read(file), m.read(lock)]) assert.doesNotMatch(text, /test-five|Test Five|Q999000000005/);
  // Off the list again: the address and the flag are open.
  rmSync(join(m.root, 'content/en/person/test-five.md')); rmSync(join(m.root, 'content/en/story/test-lost.md'));
  m.write(file, { ...table(), closed: 1 });
  list();
  m.ingest(DAY);
  assert.deepEqual([table().closed, flags().closed], [undefined, undefined]);
  assert.match(run('check', 'addresses', 'flags'), /ok +addresses[^]*ok +flags /);
});

test('a museum takes no lists from a folder inside a repository', () => {
  assert.throws(() => readPrivateLists(join(ENGINE, 'tests/fixtures/private'), 'yemen'), /lie outside every repository, and .* lies in one/);
});

test('a list that changes runs every step again, and takes out the record that stands in it now, also where the step gives only what is new', (t) => {
  for (const whole of [true, false]) {
    const m = new TestMuseum(t);
    m.steps({ name: 'first-objects', run: 'selected', stage: 'objects', list: 'first' },
      m.partial('people', [{ rec: person('test-five', 'Test Five', wd('Q999000000005')) }, { rec: person('test-six', 'Test Six', { rel: [['student_of', 'person/test-five']] }) }], { all: true, whole }));
    assert.equal(m.ingest(DAY).code, 0);
    assert.ok(m.record('person/test-five'));
    assert.match(m.ingest(DAY).text, /people: nothing new/);
    // The step that gives only what is new gives neither of the two today.
    if (!whole) m.write('ingest/people.json', { want: [], give: [] });
    writeFileSync(join(m.private, 'hard-block-ids.json'), '["Q999000000001", "Q999000000005"]');
    const got = m.ingest(DAY);
    assert.doesNotMatch(got.text, /nothing new/);
    assert.equal(m.record('person/test-five'), undefined, `whole: ${whole}`);
    assert.equal(m.record('person/test-six')!.rel, undefined);
    assert.doesNotMatch(m.read('ingest/state.json'), /test-five/, 'nothing waits for it');
    for (const f of ['held.md', 'withdrawn-2026-12-28.md']) if (m.has(`ingest/reports/${f}`)) assert.doesNotMatch(m.read(`ingest/reports/${f}`), /test-five|Q999000000005/, f);
  }
});

test('an import without a private list stops before it writes a byte, a plan too', (t) => {
  const m = new TestMuseum(t);
  const before = m.snapshot();
  for (const f of LIST_FILES) {
    const text = readFileSync(join(m.private, f), 'utf8');
    rmSync(join(m.private, f));
    for (const args of [DAY, ['--plan']]) {
      const got = m.ingest(args);
      assert.equal(got.code, 1);
      assert.match(got.text, new RegExp(`${f.replace('.', '\\.')} is not there\\. Nothing is imported`));
    }
    writeFileSync(join(m.private, f), text);
  }
  assert.deepEqual(m.snapshot(), before);
  assert.ok(!existsSync(join(m.dir, 'work')));
});

test('museum private:check counts, says the file and the line, and names nothing; at none it writes the mark, and the check asks for it after a change', (t) => {
  const m = new TestMuseum(t, { fresh: false });
  const check = () => m.museum(['check', 'private-lists']);
  assert.match(check().text, /ok +private-lists .*asked on 2026-12-\d\d for content, data, derived, docs, ingest, registry, schema, site and the files of the root; this check reads the mark and no list/);
  const mark = m.read('ingest/reports/private-lists.json');
  // The files are those of the mark, so it stays as it is and no day is asked for.
  assert.match(m.museum(['private:check']).text, /the mark of 2026-12-\d\d is true/);
  assert.equal(m.read('ingest/reports/private-lists.json'), mark);

  // A number in a text, in a slug, and in the name of a file.
  for (const [file, text] of [['content/en/note.md', `See ${TIED}.`], ['content/en/note.md', `See person/a-name-${REMOVED!.toLowerCase()}.`], [`schema/${OFFICE}.json`, '{}'],
    ['docs/a.md', `See ${TIED}.`], ['registry/a.json', `"${TIED}"`], ['derived/a.geojson', `{"wikidata": ${TIED.slice(1)}}`], ['notes.ndjson', `"https://a.example/?item=wd%3A${TIED}"`], ['notes.md', `https://a.example/%2F${TIED}`]] as const) {
    m.write(file, text);
    const got = m.museum(['private:check', ...DAY]);
    assert.equal(got.code, 1);
    assert.match(got.text, /^1 Wikidata number\(s\) of this museum stand in a private list/);
    assert.doesNotMatch(got.text, /9990|a-name/);
    assert.ok(got.text.includes(file.includes(OFFICE) ? '  a file in schema/ whose name holds a number  1\n' : `  ${file}:1  1\n`), got.text);
    assert.equal((JSON.parse(readFileSync(join(m.dir, 'work/ingest/private-places.json'), 'utf8')) as { places: { file: string }[] }).places[0]!.file, file);
    assert.equal(m.read('ingest/reports/private-lists.json'), mark);
    rmSync(join(m.root, file));
  }
  // Two in one line, and one in another.
  m.write('docs/work-orders/a.md', `Text.\n${TIED} and ${OFFICE}.\n\n${TIED}\n`);
  assert.match(m.museum(['private:check', ...DAY]).text, /^2 Wikidata number[^\n]*\n {2}docs\/work-orders\/a\.md:2 {2}2\n {2}docs\/work-orders\/a\.md:4 {2}1\n/);
  rmSync(join(m.root, 'docs/work-orders/a.md'));
  // A changed word asks for nothing; another number does.
  m.write('content/en/note.md', 'A new text.');
  assert.equal(check().code, 0);
  m.write('content/en/note.md', 'A new text on Q999000000055.');
  assert.match(check().text, /FAIL {2}private-lists[\s\S]*other Wikidata numbers than on 2026-12-\d\d, the day of the mark/);
  assert.match(m.museum(['private:check']).text, /--on 2026-12-27/);
  assert.equal(m.museum(['private:check', ...DAY]).code, 0);
  assert.equal(check().code, 0);
  const now = m.json<Record<string, string>>('ingest/reports/private-lists.json');
  assert.equal(now.on, '2026-12-28');
  assert.deepEqual(Object.keys(now), ['v', 'about', 'on', 'lists', 'numbers']);
  rmSync(join(m.root, 'ingest/reports/private-lists.json'));
  assert.match(check().text, /the mark is missing/);
});

test('the check needs no list, and it is one of `museum check`', () => {
  assert.ok(CHECKS.sources.some((c) => c.name === 'private-lists'));
  const h = 'a'.repeat(64);
  assert.deepEqual(markFaults({ v: 1, on: '2026-12-26', lists: h, numbers: h }, h), []);
  assert.equal(markFaults({ v: 1, on: '2026-12-26', lists: h, numbers: h }, 'b'.repeat(64)).length, 1);
  assert.equal(markFaults({ v: 1, on: '2026-12-26', numbers: h }, h).length, 1, 'a mark without the hash of the lists is none');
});

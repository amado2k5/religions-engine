// The launch checks: they name what stands between the museum and its opening, and never pass on an empty museum.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import type { Check } from '../tools/check/lib.ts';
import { listLaunchPoints } from '../tools/check/run.ts';
import { coverageFaults, coverageOf, LAUNCH, measure, MEDIA_PACKS, openNotes, unitFaults, wayFaults, type Coverage } from '../tools/check/launch.ts';
import { load } from '../site/lib/store.ts';
import { ENGINE, ROOT } from '../tools/lib/paths.ts';

const FLOORS = { chapter_words: 10, chapter_citations: 2, chapter_pages: 3, cornerstone_accounts: 1, major_accounts: 0.5 };
const share = (records: number, pages: number, accounts: number, pictures = 0) => ({ records, pages, accounts, pictures });
const coverage = (more: Partial<Coverage> = {}): Coverage => ({
  about: '', classes: {}, importance: { 1: share(2, 2, 2), 2: share(4, 4, 2), 3: share(9, 9, 0) },
  chapters: { 'period/one': { ...share(5, 3, 0), words: 10, citations: 2 } }, ...more,
});

test('the words of an account are its words: no front part, no marker, no address', () => {
  assert.deepEqual(measure('---\ntitle: Not counted\n---\nOne two {cite:a} [three](/place/x/) well-known.{cite:b}'), { words: 4, citations: 2 });
  assert.deepEqual(measure(''), { words: 0, citations: 0 });
});

test('a museum at its floors passes, and each number under its floor is one fault that names both', () => {
  assert.deepEqual(coverageFaults(coverage(), FLOORS), []);
  assert.deepEqual(coverageFaults(coverage({ chapters: { 'period/one': { ...share(5, 2, 0), words: 9, citations: 1 } } }), FLOORS, () => 'Chapter One'), [
    'the account of Chapter One has 9 words; the floor is 10', 'the account of Chapter One has 1 citations; the floor is 2', 'Chapter One has 2 record pages; the floor is 3']);
  assert.deepEqual(coverageFaults(coverage({ importance: { 1: share(2, 2, 1), 2: share(4, 4, 1), 3: share(0, 0, 0) } }), FLOORS), [
    '1 of 2 cornerstone records have an account; the floor is 100%', '1 of 4 major records have an account; the floor is 50%']);
});

test('a floor that the museum does not state is a fault, and never a default of the engine', () => {
  const faults = coverageFaults(coverage(), {});
  assert.equal(faults.length, 5);
  for (const [i, k] of Object.keys(FLOORS).entries()) assert.ok(faults[i]!.includes(`"floors.${k}"`), faults[i]);
  assert.equal(wayFaults({ stories: 9, guides: 9, start_people: 9, typed_queries: 9 }, {}).length, 4);
});

test('a museum without chapters is asked for no floor of a chapter', () => {
  const { chapter_words: _w, chapter_citations: _c, chapter_pages: _p, ...rest } = FLOORS as Record<string, number>;
  assert.deepEqual(coverageFaults(coverage({ chapters: {} }), rest), []);
  assert.equal(coverageFaults(coverage(), rest).length, 3);
});

test('the coverage of the test museum counts each record once in its class, and media and sources in none', () => {
  const store = load();
  const c = coverageOf(store);
  assert.ok(!c.classes.media && !c.classes.source);
  for (const [cls, x] of Object.entries(c.classes)) {
    assert.equal(x.records, store.byClass.get(cls)!.length, cls);
    assert.ok(x.pages <= x.records && x.accounts <= x.records && x.pictures <= x.records, cls);
  }
  assert.deepEqual(Object.keys(c.chapters), store.chapters.map((x) => x.id));
  const none = coverageOf(store, () => undefined);
  assert.equal(none.importance[1].accounts + none.importance[2].accounts + none.importance[3].accounts, 0);
});

test('a unit of the country needs a page, its names, a position and a line for every chapter', () => {
  const u = { unit: 'T1', kind: 'province', name: 'Unit One' };
  const chapters = ['period/one', 'period/two'];
  const whole = { page: true, label: 'Unit One', names: [{ t: '\u0648\u062d\u062f\u0629', lang: 'ar' }], geo: [1, 2] as [number, number], x: { chapter_lines: { 'period/one': 'A line.', 'period/two': 'A line.' } } };
  assert.deepEqual(unitFaults(u, whole, chapters), []);
  assert.deepEqual(unitFaults(u, undefined, chapters), ['Unit One (province T1) has no record']);
  assert.match(unitFaults(u, { ...whole, page: false }, chapters).join(), /has no page/);
  assert.match(unitFaults(u, { ...whole, names: [{ t: 'Unité', lang: 'fr' }] }, chapters).join(), /no name in a script of the country/);
  assert.match(unitFaults(u, { ...whole, geo: undefined }, chapters).join(), /no position/);
  assert.deepEqual(unitFaults(u, { ...whole, x: { chapter_lines: { 'period/one': 'A line.', 'period/two': ' ' } } }, chapters), ['Unit One has no line for 1 of 2 chapters (period/two)']);
});

test('a note to verify is found with its line, and the ways into the museum are held to their floors', () => {
  assert.deepEqual(openNotes('A claim.\n<!-- verify-at-launch: the year of the test -->\nMore.'), [{ line: 2, says: 'the year of the test' }]);
  assert.deepEqual(openNotes('A claim. <!-- a note -->'), []);
  const floors = { stories: 2, guides: 1, start_people: 0, typed_queries: 0 };
  assert.deepEqual(wayFaults({ stories: 2, guides: 1, start_people: 0, typed_queries: 0 }, floors), []);
  assert.deepEqual(wayFaults({ stories: 1, guides: 1, start_people: 0, typed_queries: 0 }, floors), ['1 stories; the floor is 2']);
});

test('the index of the media packs is the file that the deploy looks for, and its tool is there', () => {
  assert.equal(MEDIA_PACKS, 'derived/media/packs.json');
  assert.ok(existsSync(join(ENGINE, 'tools', 'media', 'pack.ts')));
  assert.ok(existsSync(join(ROOT, MEDIA_PACKS)), 'the test museum has one');
  assert.deepEqual(LAUNCH.map((c) => c.name), ['flags-lock', 'verified', 'coverage', 'places-complete', 'ready', 'registry', 'second-reader', 'own-voice', 'protected-folder']);
});

test('the list of the open points names each one, a check that stops included, and says so when there is none', async () => {
  const lines: string[] = [];
  const say = (line: string) => { lines.push(line); };
  const check = (name: string, run: Check['run']): Check => ({ name, about: name, run });
  assert.equal(await listLaunchPoints(say, [check('one', () => [{ file: 'a.md', line: 3, message: 'is open' }, { file: 'b.json', message: 'is missing' }]), check('two', () => { throw new Error('no file'); })]), 3);
  assert.deepEqual(lines, ['- a.md:3: is open', '- b.json: is missing', '- museum: the check "two" stopped: no file', '\n3 points between this museum and its launch.']);
  lines.length = 0;
  assert.equal(await listLaunchPoints(say, [check('one', () => [])]), 0);
  assert.deepEqual(lines, ['Nothing stands between this museum and its launch.']);
});

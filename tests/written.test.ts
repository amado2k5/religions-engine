// A text whose record gets no page, the lines of the units on their pages, and what a page that waits for its reader will need.
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { agesOfPlace, textsOfStone } from '../site/kit/parts.ts';
import { recordView } from '../site/kit/views.ts';
import { load, type R, type Store } from '../site/lib/store.ts';
import { unitFaults } from '../tools/check/launch.ts';
import { agesNotPrinted, noPageWhy, silentTexts } from '../tools/check/written.ts';
import { deadLinks, lettersMissing } from '../tools/check/second-reader.ts';
import { filled, unitTable } from '../tools/places/unit-lines.ts';
import type { OwnWords } from '../tools/ingest/lib/own-words.ts';
import type { Rec } from '../tools/ingest/lib/types.ts';
import { holdings } from '../tools/lib/units.ts';
import { records } from '../tools/check/lib.ts';
import { TestMuseum } from './lib/ingest-museum.ts';

const [ONE, TWO] = ['period/test-chapter-one', 'period/test-chapter-two'];

test('a text whose record gets no page is named with what the record lacks', () => {
  const r = { id: 'person/a', cls: 'person' } as R;
  assert.equal(noPageWhy(r, true, true, { tie: false }), undefined);
  assert.match(noPageWhy(r, false, true, { tie: false })!, /person\/a says nothing that binds it to the country: it needs a line "tie", or an edge to a place, or an area, or a date or a chapter/);
  assert.match(noPageWhy({ ...r, flags: ['below-floor'] }, false, true, { tie: true })!, /below-floor/);
  assert.match(noPageWhy({ ...r, id: 'media/a', cls: 'media' }, false, false, { tie: true })!, /class "media" have no page/);
});

test('`museum check` names such a text, and is silent on a text that waits for its second reader', (t) => {
  const m = new TestMuseum(t, { fresh: false });
  const file = 'data/person/test-00.jsonl';
  assert.match(m.museum(['check', 'written']).text, /ok +written/);
  m.write(file, `${m.read(file)}${JSON.stringify({ id: 'person/test-nobody', kind: 'person', label: 'Test Nobody', src: [{ id: 'source/test-book', loc: 'p. 1' }], prov: { by: 'tests/fixture', v: 1 } })}\n`);
  m.write('content/en/person/test-nobody.md', '---\nby: Test Writer\nwritten: 2026-12-26\n---\nNobody is a made-up person of the test museum.\n');
  const got = m.museum(['check', 'written']);
  assert.equal(got.code, 1);
  assert.match(got.text, /content\/en\/person\/test-nobody\.md: no page prints this text: person\/test-nobody says nothing that binds it/);
  m.write('content/en/person/test-nobody.md', '');
  m.write(file, m.read(file).replace('"id":"person/test-nobody","kind":"person"', '"id":"person/test-nobody","tie":"A made-up tie.","kind":"person"'));
  m.write('content/reviews/pages.json', { v: 1, reviewed: [] });
  const waits = m.museum(['check', 'written']);
  assert.equal(waits.code, 0, waits.text);
});

test('the page of a unit prints a line for every age, with its source, and the one sentence where the museum holds nothing', () => {
  const store = load();
  const north = store.byId.get('place/test-province-north')!;
  const v = recordView(store, north);
  assert.deepEqual(v.lines.map((l) => [l.chapter.id, l.none]), [[ONE, false], [TWO, false]]);
  // The number is that of the source of the line, which the list of sources names with its page.
  assert.ok(v.lines.every((l) => v.sources.some((s) => s.n === l.note && s.label === 'Test Book')));
  const html = agesOfPlace(store, v.lines);
  assert.match(String((html as { s: string }).s), /data-age="period\/test-chapter-one"[\s\S]*A made-up line on the north in the first chapter\.<[\s\S]*src-/);
  const none = { ...north, x: { unit: 'tn', chapter_none: [ONE] } } as R;
  const said = recordView(store, none).lines;
  assert.deepEqual(said.map((l) => [l.text, l.none, l.note]), [['This museum holds nothing for this age here yet.', true, undefined]]);
  assert.deepEqual(agesNotPrinted(none, (agesOfPlace(store, said) as { s: string }).s, [ONE, TWO]), []);
  assert.deepEqual(agesNotPrinted(north, '<p>no list</p>', [ONE, TWO]), [ONE, TWO]);
  assert.deepEqual(agesNotPrinted({ x: {} }, '', [ONE]), []);
  assert.equal(agesOfPlace(store, []), '');
});

test('the text of an inscription stands with its credit and its licence beside it', () => {
  const store = load();
  const v = recordView(store, store.byId.get('object/test-stone')!);
  assert.deepEqual(v.texts.map((x) => [x.role, x.credit, x.licence]), ['edition', 'translation'].map((role) => [role, 'Test Editor, Test Inscriptions', { label: 'CC BY-SA 4.0', url: 'https://creativecommons.org/licenses/by-sa/4.0/' }]));
  assert.match((textsOfStone(v.texts) as { s: string }).s, /lang="ar"[\s\S]*Text: Test Editor, Test Inscriptions, <a href="https:\/\/creativecommons\.org\/licenses\/by-sa\/4\.0\/" rel="external license">CC BY-SA 4\.0<\/a>/);
});

test('an entry "none" counts as a line of a unit, and is a fault where the museum holds a record', () => {
  const u = { unit: 'T1', kind: 'province', name: 'Unit One' };
  const r = { page: true, label: 'Unit One', names: [{ t: '\u0648\u062d\u062f\u0629', lang: 'ar' }], geo: [1, 2] as [number, number], x: { chapter_lines: { 'period/one': 'A line.' }, chapter_none: ['period/two'] } };
  assert.deepEqual(unitFaults(u, r, ['period/one', 'period/two']), []);
  assert.deepEqual(unitFaults(u, r, ['period/one', 'period/two', 'period/three']), ['Unit One has no line for 1 of 3 chapters (period/three)']);
  assert.match(unitFaults(u, r, ['period/one', 'period/two'], (c) => (c === 'period/two' ? 3 : 1)).join(), /says that the museum holds nothing for period\/two, and it holds 3 record/);
});

test('museum unit-lines: the table, the proposals, and --fill, which writes only where the museum holds nothing and no line stands', () => {
  const place = (id: string, more: Partial<Rec> = {}): Rec => ({ id: `place/${id}`, kind: 'province', label: id, src: [{ id: 'source/a' }], prov: { by: 'test', v: 1 }, ...more });
  const recs: Rec[] = [{ ...place('x'), id: ONE, kind: 'chapter' }, { ...place('x'), id: TWO, kind: 'chapter' }, place('north', { x: { chapter_lines: { [ONE]: 'Theirs.' } } }), place('south', { label: 'South Province' }), place('town', { kind: 'town', rel: [['located_in', 'place/south']], start: { y: 100 }, x: { unit: 'ts' } })];
  const own: OwnWords = { alt: new Map(), frames: new Map(), read: new Set(), admin: { unit_key: 'unit', levels: [{ kind: 'province', words: ['Province'] }], units: [{ unit: 'tn', kind: 'province', name: 'North', record: 'place/north' }, { unit: 'ts', kind: 'province', name: 'South' }] },
    lines: new Map([['ts', new Map([[ONE, { none: true as const }]])]]) };
  const held = holdings(recs, own.admin, []);
  const got = filled(own, recs, held, [ONE, TWO]);
  assert.deepEqual(got.lines, { tn: { [TWO]: { none: true } }, ts: { [TWO]: { none: true } } });
  assert.equal(got.added, 2);
  assert.deepEqual(got.removed, [`South, ${ONE}: the museum holds 1 record(s) there now`]);
  // A line of a person is never touched, whatever the museum holds.
  const line = { line: 'A line.', src: 'source/a', at: 'p. 1' };
  const kept = filled({ ...own, lines: new Map([['tn', new Map([[TWO, line]])]]) }, recs, held, [ONE, TWO]);
  assert.deepEqual(kept.lines.tn, { [TWO]: line });
  const table = unitTable(own, recs, held, [{ id: ONE, label: 'One' }, { id: TWO, label: 'Two' }]).join('\n');
  assert.match(table, /North +0 line +0 -/);
  assert.match(table, /South +1 nothing yet +0 -/);
  assert.match(table, /1 unit\(s\) have no record[\s\S]*South \(province ts\): place\/south \(province, "South Province"\)/);
});

test('the command runs on a museum, and the second import puts what it wrote on the records', (t) => {
  const m = new TestMuseum(t);
  assert.match(m.museum(['unit-lines']).text, /Test Province North +\d+ line/);
  const lines = m.json<{ lines: Record<string, Record<string, object>> }>('ingest/unit-lines.json');
  // A chapter of deep time for which the museum holds nothing in either province.
  const periods = m.json<{ chapters: Record<string, unknown>[] }>('schema/periods.json');
  periods.chapters.unshift({ ...periods.chapters[0]!, n: 0, id: 'period/test-chapter-deep', label: 'Test Chapter Deep', start: -900000, end: -800000 });
  m.write('schema/periods.json', periods);
  const got = m.museum(['unit-lines', '--fill']);
  assert.match(got.text, /2 entries \{ "none": true \} added, 0 taken away/);
  const now = m.json<typeof lines>('ingest/unit-lines.json');
  assert.deepEqual(now.lines.tn, { 'period/test-chapter-deep': { none: true }, ...lines.lines.tn });
  assert.match(m.ingest().text, /the museum's own words: \d+ record\(s\) written/);
  assert.deepEqual(m.record('place/test-province-south')!.x!.chapter_none, ['period/test-chapter-deep']);
  assert.deepEqual(m.record('place/test-province-north')!.x!.chapter_none, ['period/test-chapter-deep']);
});

test('the letters of a waiting page that no cut typeface holds are named before the page is read', () => {
  const rows = [{ family: 'Test Text', weight: '400', style: 'normal', subset: 'latin', file: 'a.woff2', range: 'U+0020-007E' }];
  assert.deepEqual(lettersMissing('Plain words.\nMore', rows), []);
  const lost = lettersMissing('Plain ḥ words ḥ', rows);
  assert.equal(lost.length, 1);
  assert.match(lost[0]!, /1E25/i);
  assert.deepEqual(lettersMissing('ḥ', []), [], 'a museum with the typefaces of the device has none to cut');
});

test('a chapter without an end is the open chapter, like one whose end is null, and the note of an area says whose choice it is', (t) => {
  const m = new TestMuseum(t);
  const first = m.ingest();
  assert.equal(first.code, 0, first.text);
  const id = m.json<{ chapters: { id: string; end?: number | null }[] }>('schema/periods.json').chapters.at(-1)!.id;
  const with_ = m.record(id)!;
  const periods = m.json<{ chapters: { end?: number | null }[] }>('schema/periods.json');
  assert.equal(periods.chapters.at(-1)!.end, null);
  delete periods.chapters.at(-1)!.end;
  m.write('schema/periods.json', periods);
  const again = m.ingest();
  assert.equal(again.code, 0, again.text);
  assert.deepEqual(m.record(id), with_);
  assert.match(String(with_.facts![0]!.v), /to the present$/);
  assert.equal([...records(['area'])][0]!.rec.src[0]!.note, 'The areas and their edges are a choice of the museum.');
});

test('museum check says of a waiting page what will fail once it is read: letters, citations and links', (t) => {
  const m = new TestMuseum(t, { fresh: false });
  const file = 'content/en/event/test-expulsion.md';
  m.write('content/reviews/pages.json', { v: 1, reviewed: [] });
  m.write('site/fonts/fonts.json', [{ family: 'Test Text', weight: '400', style: 'normal', subset: 'latin', file: 'text/a.woff2', range: 'U+0020-024F, U+0600-06FF, U+2010-2026' }]);
  const text = m.read(file);
  assert.doesNotMatch(m.museum(['check', 'second-reader']).text, /no cut typeface holds/);
  m.write(file, `${text}\nA word with ḥ.\n`);
  const got = m.museum(['check', 'second-reader']);
  assert.equal(got.code, 0, got.text);
  assert.match(got.text, /letters that no cut typeface holds .*event\/test-expulsion: .*U\+1E25/);
  // A tension card waits in the same way, and so does a link to an address that the site does not have.
  m.write(file, `${text}\nThe [atlas](/no-such-atlas/) and [the museum](/about/).\n`);
  const card = m.json<{ open: string }>('content/tensions/test-first-building.json');
  m.write('content/tensions/test-first-building.json', { ...card, open: `${card.open} \u1e25` });
  const more = m.museum(['check', 'second-reader']);
  assert.equal(more.code, 0, more.text);
  assert.match(more.text, /no cut typeface holds .*tension\/test-first-building: .*U\+1E25/);
  assert.match(more.text, /addresses that the site does not have: event\/test-expulsion: \/no-such-atlas\/(?:\n|$| \()/);
  // The other two are faults at once, though no page prints the text yet.
  m.write(file, `${text}\nA sentence. {cite:no-such-source p.1}\n`);
  // A source or a person that is not there is counted on the screen and named outside the repository (tools/check/lost.ts).
  const rows = () => m.lost();
  assert.match(m.museum(['check', 'cites']).text, /FAIL +cites[\s\S]*content\/en\/: 1 row/);
  assert.match(rows(), /test-expulsion\.md[^"]*no-such-source/);
  m.write(file, `${text}\nA [link](/person/no-such-person/).\n`);
  assert.match(m.museum(['check', 'textlinks']).text, /FAIL +textlinks[\s\S]*content\/en\/: 1 row/);
  assert.match(rows(), /test-expulsion\.md[^"]*no-such-person/);
});

test('the links of a waiting page to addresses that no page has', () => {
  const paged = (id: string) => ({ 'place/a': true, 'media/a': false })[id];
  const locked = new Set(['/', '/about/', '/all/place/t/']);
  assert.deepEqual(deadLinks('[a](/place/a/) [b](/about/#x) [c](/) [d](/all/place/t/2/) [e](/data/index.json) [f](https://a.example/x/)', paged, locked), []);
  assert.deepEqual(deadLinks('[a](/media/a/) [b](/abuot/) [b](/abuot/?q=1) [c](/place/none/)', paged, locked), ['/media/a/', '/abuot/', '/place/none/']);
  assert.deepEqual(deadLinks('[b](/abuot/)', paged, new Set()), [], 'without the list nothing can be said');
});

test('the closed list of the second readers says which answer stands when two are true', () => {
  const p = JSON.parse(readFileSync(new URL('../schema/perspectives.json', import.meta.url), 'utf8')) as { review: { left_out: { answers: Record<string, string> } } };
  assert.match(p.review.left_out.answers['gap-stated']!, /When this and nothing-serious are both true, the line says gap-stated\.$/);
});

test('museum check:built written fails when nothing is built', (t) => {
  const m = new TestMuseum(t);
  const empty = join(m.dir, 'empty');
  mkdirSync(empty);
  const got = m.museum(['check:built', 'written', '--dist', empty]);
  assert.equal(got.code, 1, got.text);
  assert.match(got.text, /the site is not built/);
});

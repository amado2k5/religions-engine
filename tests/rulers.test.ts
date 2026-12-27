// The rulers of the country: the years that a source gives for a reign, the ruler before and after each ruler, and the
// order of the page /time/rulers/. The tests that name the rulers who must stand on that page, and those who must
// not, are of the museum, and are written when the rulers of the museum are gathered (schema/rulers.json).
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { ruleYears, rulersByChapter, type Reign, type RulerRules } from '../site/lib/calendar.ts';
import { load } from '../site/lib/store.ts';
import { succession, type Person } from '../site/lib/succession.ts';
import { rulersOf } from '../site/lib/rulers.ts';
import { CHAPTERS } from '../tools/ingest/lib/chronology.ts';
import { chapterInOffice, ruleReader, type ReignRow, type RuleFile } from '../tools/ingest/lib/rule.ts';
import type { Rel, Src } from '../tools/ingest/lib/types.ts';
import type { HolderFiles } from '../tools/lib/holder-sources.ts';
import { waitFor } from './lib/records.ts';

const store = load();
const { reigns } = rulersOf(store);

test('the steps of the rulers follow the page of the rulers, and "later" and then "earlier" leads back', waitFor('person'), () => {
  const ruled = new Set(reigns.map((x) => x.person));
  for (const id of ruled) {
    const r = store.byId.get(id)!;
    const dated = reigns.some((x) => x.person === id && x.kind === 'office' && ruleYears(x));
    if (!dated) continue;
    if (r.nb?.l) { assert.equal(store.byId.get(r.nb.l)!.nb?.e, id, `${id} -> ${r.nb.l} does not lead back`); }
    if (r.nb?.e) assert.equal(store.byId.get(r.nb.e)!.nb?.l, id, `${r.nb.e} -> ${id} does not lead on`);
  }
});

const RULES = {
  offices: [{ id: 'topic/king', label: 'King' }, { id: 'topic/governor', label: 'Governor', under: true }],
  office_facts: [], generic_offices: [], words: [], consort: [], ruler_of: [], houses: [], exclude: [], doubt: [],
} as unknown as RulerRules;
const ruler = (id: string, office: string, from: number, to: number, more: Rel[] = []): Person =>
  ({ id: `person/${id}`, cls: 'person', label: id, rel: [['held_office', office, { s: 0, from, to }], ...more] });

test('among rulers of one year the source says who came after whom', () => {
  const after = (id: string): Rel => ['successor_of', `person/${id}`, { s: 0, office: 'topic/king' }];
  const people = [ruler('d', 'topic/king', 193, 193, [after('p')]), ruler('p', 'topic/king', 193, 193, [after('c')]), ruler('c', 'topic/king', 180, 192)];
  const s = succession(people, RULES, () => false);
  assert.deepEqual([s.get('person/c')?.l, s.get('person/p')?.l, s.get('person/d')?.l], ['person/p', 'person/d', undefined]);
});

test('a governor with no ruler above stands in the line of the rulers', () => {
  const s = succession([ruler('e', 'topic/king', 610, 641), ruler('w', 'topic/governor', 640, 664), ruler('t', 'topic/king', 700, 720)], RULES, () => false);
  assert.deepEqual([s.get('person/e')?.l, s.get('person/w')?.l, s.get('person/t')?.e], ['person/w', 'person/t', 'person/w']);
});

test('succession: the same office comes first, then a rule whose years touch; a hundred years apart is no neighbour', () => {
  const people = [
    ruler('a', 'topic/king', 100, 110), ruler('b', 'topic/king', 110, 120), ruler('g', 'topic/governor', 105, 112),
    ruler('h', 'topic/governor', 112, 125), ruler('far', 'topic/king', 400, 410),
  ];
  const s = succession(people, RULES, () => false);
  assert.deepEqual(s.get('person/b'), { e: 'person/a' });
  // The governor of the same years is no neighbour of the king while a king stands beside him.
  assert.equal(s.get('person/a')?.l, 'person/b');
  assert.equal(s.get('person/g')?.l, 'person/h');
  assert.equal(s.get('person/far'), undefined);
});

const row = (more: Partial<ReignRow> = {}): ReignRow => ({ wikidata: 'Q90000020', label: 'X', office: 'topic/king', from: 100, to: 110, src: 'source/book', loc: 'p. 1', says: 'from 100 to 110', ...more });
const file = (...rows: ReignRow[]): RuleFile => ({
  offices: [{ id: 'topic/king', wikidata: 'Q90000021', label: 'King' }], jurisdictions: [], about_dates: { qualifier: 'P1480', values: [] }, reigns: rows,
});

test('a reign from a book or an object: it takes the place of the same office with no date, and brings its source', () => {
  const rel: Rel[] = [['held_office', 'topic/king', { s: 0 }], ['born_in', 'place/x', { s: 0 }]];
  const src: Src[] = [{ id: 'source/wikidata', loc: 'Q90000020' }];
  assert.equal(ruleReader(file(row({ circa: true }))).addReigns('Q90000020', rel, src, '2026-12'), 1);
  assert.deepEqual(rel, [['born_in', 'place/x', { s: 0 }], ['held_office', 'topic/king', { s: 1, from: 100, to: 110, circa: true }]]);
  assert.deepEqual(src[1], { id: 'source/book', loc: 'p. 1', at: '2026-12' });
  // A person with no row keeps what the record has.
  assert.equal(ruleReader(file(row())).addReigns('Q90000022', rel, src, '2026-12'), 0);
});

test('a reign from a book does not go over the years of the first source without the word "instead"', () => {
  const dated = (): Rel[] => [['held_office', 'topic/king', { s: 0, from: 90, to: 95 }]];
  assert.throws(() => ruleReader(file(row())).addReigns('Q90000020', dated(), [], '2026-12'), /gives years/);
  const rel = dated();
  ruleReader(file(row({ instead: true }))).addReigns('Q90000020', rel, [], '2026-12');
  assert.deepEqual(rel, [['held_office', 'topic/king', { s: 0, from: 100, to: 110 }]]);
  // "instead" is an error when there is nothing to replace.
  assert.throws(() => ruleReader(file(row({ instead: true }))).addReigns('Q90000020', [['held_office', 'topic/king', { s: 0 }]], [], '2026-12'), /not needed/);
});

test('the chapter of a person is the one with the most years in office', () => {
  // The last two chapters follow each other and no other chapter holds their years.
  const [before, last] = [CHAPTERS.at(-2)!, CHAPTERS.at(-1)!];
  const turn = last.start;
  assert.equal(before.end, turn);
  assert.equal(chapterInOffice([{ from: turn - 20, to: turn - 5 }]), before.id);
  assert.equal(chapterInOffice([{ from: turn - 3, to: turn + 10 }]), last.id);
  assert.equal(chapterInOffice([{ from: turn - 10, to: turn + 3 }]), before.id);
  // Of two chapters with the same number of years, the earlier.
  assert.equal(chapterInOffice([{ from: turn - 5, to: turn + 5 }]), before.id);
  // An office with a first year only counts that year, and one with a last year only the year before it.
  assert.equal(chapterInOffice([{ from: turn }]), last.id);
  assert.equal(chapterInOffice([{ to: turn }]), before.id);
  assert.equal(chapterInOffice([]), undefined);
});

test('a reign of a numbered dynasty stands under the chapter of the dynasty, whatever its years say', () => {
  const chapters = [{ id: 'one', start: -300, end: -200 }, { id: 'two', start: -200, end: -100 }];
  const chapterOf = (y: number) => chapters.find((c) => y >= c.start && y < c.end)?.id;
  const x: Reign = { person: 'person/early', kind: 'office', via: 'held_office', office: 'King', from: -230, to: -220, house: 'state/h', dynasty: 1 } as Reign;
  const out = rulersByChapter([x], chapters, chapterOf, () => undefined, 2026, (r) => (r.dynasty === 1 ? 'two' : undefined));
  assert.deepEqual(out.chapters.map((c) => c.rows.filter((r) => r.reign).length), [0, 1]);
  assert.deepEqual(ruleYears(x), [-230, -220]);
});


test('the address of an object of a holder is found by the museum\'s own name for the source, whatever it is', () => {
  const holder = (source: string, url = 'https://www.metmuseum.org/') => ({ holders: [{ id: 'holder/metropolitan-museum-of-art', url, source }], sources: [] });
  const url = (src: string, files: HolderFiles) => { const out: Src[] = []; ruleReader(file(row({ src, loc: '12345' })), () => files).addReigns('Q90000020', [['held_office', 'topic/king']], out, '2026-12'); return out[0]!.url; };
  const page = 'https://www.metmuseum.org/art/collection/search/12345';
  for (const id of ['source/met', 'source/met-open-access', 'source/new-york']) assert.equal(url(id, holder(id)), page, id);
  assert.equal(url('source/met-open-access', holder('source/met')), undefined, 'the name of another museum is no name here');
  // No row of the holder: the source with its host. A host that only ends in the same letters is another one.
  assert.equal(url('source/a', { holders: [], sources: [{ id: 'source/a', url: 'https://www.metmuseum.org/art/collection' }] }), page);
  assert.equal(url('source/a', holder('source/a', 'https://notmetmuseum.org/')), undefined);
  assert.equal(url('source/a', { holders: [{ id: 'holder/x', url: 'no address', source: 'source/a' }], sources: [{ id: 'source/a' }] }), undefined);
});

test('no tool and no template of the engine has the id of a holder\'s source in its code', () => {
  const root = join(import.meta.dirname, '..');
  const table = readFileSync(join(root, 'contracts/objects.md'), 'utf8').split('\n## 5. ')[1]!.split('\n## ')[0]!;
  const ids = [...table.matchAll(/^\|.*?\| `(source\/[a-z-]+)` \| /gm)].map((m) => m[1]!);
  assert.equal(ids.length, 12);
  const named = new RegExp(`(?:${[...ids, 'source/met-open-access', 'source/cleveland-open-access'].join('|')})(?![\\w-])`);
  const files = ['tools', 'site', 'bin', 'workers', 'museum-template'].flatMap((d) => (readdirSync(join(root, d), { recursive: true }) as string[]).filter((f) => /\.(?:ts|mjs|js|py)$/.test(f) && !f.includes('node_modules')).map((f) => join(d, f)));
  assert.ok(files.length > 100);
  const lines = files.flatMap((f) => readFileSync(join(root, f), 'utf8').split('\n').filter((l) => named.test(l) && !/^\s*(?:\/\/|\*|#)/.test(l)).map((l) => `${f}: ${l.trim()}`));
  assert.deepEqual(lines, []);
});

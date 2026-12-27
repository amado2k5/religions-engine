// The importer of Wikidata, its chooser and what an item becomes. Every item is made up; the numbers of the private lists are those of tests/fixtures/private/.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { keepRules } from '../tools/ingest/lib/leftout.ts';
import { answers, candidateOf, closeTo, countsOf, namedBy, pick, rowsFaults, type Candidate, type Row, type RowsFile } from '../tools/ingest/lib/wikidata-pick.ts';
import { buildRecord, datesOf, judge, listFaults, living, namesOf, plainName, rulesOf, settingsFaults, slugsOf, type Context, type WikidataSettings } from '../tools/ingest/lib/wikidata-build.ts';
import type { WdEntity } from '../tools/ingest/lib/wd.ts';
import { compactItem } from '../tools/ingest/wikidata-compact.ts';
import { TestMuseum } from './lib/ingest-museum.ts';
import { item, LANGUAGES, packed, PART, T, type Made } from './lib/wikidata.ts';

// The made-up religion: two churches, an order, and a church of another religion.
const EAST = 'Q90001001', WEST = 'Q90001002', ORDER = 'Q90001003', OTHER_FAITH = 'Q90001004', FAITH = 'Q90001005', SAINT = 'Q90001006', ABOUT = 'Q90001007', POTTER = 'Q90001008', PRIEST = 'Q90001009', BISHOP = 'Q90001010', SEE = 'Q90001011', WIDE = 'Q90001012', CURATE = 'Q90001013';
const settings: WikidataSettings = {
  v: 1, about: 'Testland', name_languages: { en: ['Latn'], ar: ['Arab'], fr: ['Latn'] }, aliases: { en: 2, other: 1 },
  communities: [[EAST, 'Church of the East Bank'], [WEST, 'Church of the West Bank'], [WIDE, 'Reed Churches']], wide: [[WIDE, 'Reed Churches']], orders: [[ORDER, 'Order of the Reed']], general: [[T.monastery, 'monastery']], faith: [[FAITH, 'Testism']], own_kinds: ['church', 'council'],
  saint: [[SAINT, 'saint']], honours: { en: '(?:saint|st\\.?)\\s+(?=\\p{Lu})', ar: '(?:القديس)\\s+' }, about_dates: [[ABOUT, 'about']],
  occupations: [[POTTER, 'potter'], [PRIEST, 'East Bank priest', 'priest'], [CURATE, 'West Bank priest']], offices: [[BISHOP, 'bishop']], plain_work: ['priest'], records: [],
};
const NAMES: Record<string, string> = { [EAST]: 'Church of the East Bank', [WEST]: 'Church of the West Bank', [ORDER]: 'Order of the Reed', [T.church]: 'church building', [T.monastery]: 'monastery', [T.human]: 'human', [POTTER]: 'potter' };
const labels = new Map(Object.entries(NAMES).map(([q, en]) => [q, { q, en, P31: [] as string[] }]));
const read = (id: string, made: Made): WdEntity => compactItem(item(id, made), PART, LANGUAGES as never);
const rules = (of: WdEntity[] = []) => { const k = keepRules(labels, of); for (const e of of) k.asked.add(e.q); return rulesOf(settings, k); };
const REF = { refs: ['P248'] };
const man = (id: string, label: string, c: Made['c'] = {}, more: Made = {}): WdEntity => read(id, { ...more, l: { en: label, ...more.l }, c: { P31: [T.human], P569: [{ t: '+1100-00-00' }], P570: [{ t: '+1160-00-00' }], ...c } } as Made);
const made = (e: WdEntity, more: Partial<Context> = {}) => {
  const r = rules([e]), counts = new Map<string, number>(), count = (w: string, n = 1): void => { counts.set(w, (counts.get(w) ?? 0) + n); };
  const j = judge(e, r);
  assert.ok(j.keep, 'keep' in j && !j.keep ? j.why : '');
  const names = namesOf(e, j.cls, undefined, { rules: r, count })!;
  const built = buildRecord(e, { id: `${j.cls}/x`, kind: j.kind, ...names }, { rules: r, by: 'ingest/wikidata', v: 1, count, label: (q) => (NAMES[q] ? { t: NAMES[q], f: 'other-part' } : undefined), record: () => undefined, predicate: () => true, dayOf: () => '2026-12-01', value: (_k, w) => w, look: () => {}, ...more });
  return { rec: built.rec, facts: (built.rec.facts ?? []).map((f) => `${f.k}: ${f.v}`), counts, built };
};

test('the church of a person comes from a statement with a source, and from nothing else', () => {
  const without = made(man('Q90000001', 'Ana of Reedford', { P140: [EAST] }));
  assert.deepEqual(without.facts, []);
  assert.equal(without.counts.get('church of a person without a source on the statement'), 1);
  assert.deepEqual(made(man('Q90000001', 'Ana of Reedford', { P140: [[EAST, REF]] })).facts, ['church or tradition: Church of the East Bank']);
  // An order, a name and a place of burial are no church.
  assert.deepEqual(made(man('Q90000001', 'Saint Ana of the East Bank', { P611: [[ORDER, REF]], P119: ['Q90000050'] })).facts, ['religious order: Order of the Reed']);
  // A building says it of itself: nobody's belief is told.
  assert.deepEqual(made(read('Q90000002', { l: { en: 'Reed Church' }, c: { P31: [T.church], P140: [WEST] } })).facts, ['church or tradition: Church of the West Bank']);
});

test('the record of a tradition takes the place of its name', () => {
  const { rec, facts } = made(man('Q90000001', 'Ana of Reedford', { P140: [[EAST, REF]] }), { record: (q) => (q === EAST ? 'tradition/east-bank' : undefined) });
  assert.deepEqual(rec.rel, [['member_of', 'tradition/east-bank']]);
  assert.deepEqual(facts, []);
});

test('the name for many churches gives way to the name of one', () => {
  const of = (...q: string[]) => made(man('Q90000001', 'Ana', { P140: q.map((x) => [x, REF] as never) })).facts;
  assert.deepEqual(of(WIDE, EAST), ['church or tradition: Church of the East Bank']);
  assert.deepEqual(of(WIDE), ['church or tradition: Reed Churches']);
  assert.deepEqual(made(man('Q90000001', 'Ana', { P140: [[WIDE, REF], EAST] })).facts, ['church or tradition: Reed Churches']);
});

test('a work that names a church is printed as the plain work, and an honour never comes in by another name', () => {
  assert.deepEqual(made(man('Q90000001', 'Ana', { P106: [CURATE] })).facts, ['occupation: priest']);
  const { rec } = made(man('Q90000001', 'Ana Reedford', {}, { al: { en: ['Ana, Saint Reedford', 'Mother Saint Ana Reedford', 'Ana of Reedford'] } }));
  assert.deepEqual((rec.names ?? []).map((n) => n.t), ['Ana of Reedford']);
});

test('"saint" names the churches that keep the person, and the label is the plain name', () => {
  const e = man('Q90000001', 'Saint Ana', { P411: [[SAINT, { q: { P140: WEST } }], [SAINT, {}]] }, { l: { ar: 'القديس آنا' } });
  const { rec, facts, counts } = made(e);
  assert.equal(rec.label, 'Ana');
  assert.deepEqual(facts, ['kept as a saint by: Church of the West Bank']);
  assert.equal(counts.get('statement of a saint that names no church'), 1);
  assert.ok(!JSON.stringify(rec.names ?? []).includes('القديس'));
  assert.equal(plainName('Saint', 'en', settings.honours), 'Saint');
  assert.equal(plainName('St. Saint Ana', 'en', settings.honours), 'Ana');
  assert.equal(plainName('Stane of Reedford', 'en', settings.honours), 'Stane of Reedford');
});

test('a general type needs a statement that names a church, an order or the religion', () => {
  const house = (c: Made['c']) => { const e = read('Q90000003', { l: { en: 'Reed House' }, c: { P31: [T.monastery], P571: [{ t: '+1100-00-00' }], ...c } }); return judge(e, rules([e])); };
  assert.deepEqual(house({}), { keep: false, why: 'a general type, and no statement that names a church or an order' });
  for (const c of [{ P140: [EAST] }, { P140: [FAITH] }, { P611: [ORDER] }] as Record<string, string[]>[]) assert.equal(house(c).keep, true, JSON.stringify(c));
  assert.match((house({ P140: [OTHER_FAITH] }) as { why: string }).why, /another religion/);
  const church = read('Q90000004', { l: { en: 'Reed Church' }, c: { P31: [T.church] } });
  assert.equal(judge(church, rules([church])).keep, true);
});

test('a person of another religion stays away, unless a church keeps the person as a saint', () => {
  const of = (c: Made['c']) => { const e = man('Q90000005', 'Ilan of Reedford', { P140: [OTHER_FAITH], ...c }); return judge(e, rules([e])).keep; };
  assert.equal(of({}), false);
  assert.equal(of({ P411: [SAINT] }), false);
  assert.equal(of({ P411: [[SAINT, { q: { P140: EAST } }]] }), true);
});

test('a church of many congregations that Wikidata calls a building makes no building', () => {
  const e = read('Q90000006', { l: { en: 'Church of the East Bank' }, c: { P31: [T.church] } });
  assert.deepEqual(judge(e, rules([e])), { keep: false, why: 'a building with the name of a whole church' });
});

test('a person who may be living needs the must-have list', () => {
  const e = read('Q90000007', { l: { en: 'Ora of Reedford' }, c: { P31: [T.human], P569: [{ t: '+1960-05-04', p: 11 }], P106: [POTTER] } }), r = rules([e]);
  assert.equal(living(e, r), true);
  assert.match((judge(e, r) as { why: string }).why, /may be living/);
  assert.equal(judge(e, r, true).keep, true);
  const none = read('Q90000008', { l: { en: 'Ora' }, c: { P31: [T.human] } });
  assert.equal(living(none, r), true);
  assert.equal(living(read('Q90000008', { l: { en: 'Ora' }, c: { P31: [T.human], P1317: [{ t: '+0900-00-00' }] } }), r), false);
});

test('a date keeps its doubt, and two dates that cannot be are left out', () => {
  const r = rules(), of = (c: Made['c'], cls = 'person') => datesOf(read('Q90000009', { l: { en: 'Ana' }, c: { P31: [T.human], ...c } }), cls, r);
  assert.equal(of({ P570: [[{ t: '+0461-00-00' }, { q: { P1480: ABOUT } }]] }).end!.p, 'circa');
  assert.equal(of({ P570: [[{ t: '+0461-00-00' }, { q: { P1319: { t: '+0455-00-00' } } }]] }).end!.p, 'circa');
  assert.equal(of({ P570: [{ t: '+0500-00-00', p: 7 }] }).end!.p, 'century');
  assert.deepEqual(of({ P569: [{ t: '+0900-00-00', p: 6 }], P570: [{ t: '+0985-00-00' }] }), { end: { y: 985, p: 'year' } });
  assert.ok(of({ P569: [{ t: '+1200-00-00' }], P570: [{ t: '+1100-00-00' }] }).wrong);
  assert.deepEqual(of({ P569: [{ t: '+0700-00-00', p: 7 }], P570: [{ t: '+0657-00-00' }] }), { end: { y: 657, p: 'year' } });
  assert.equal(of({ P585: [{ t: '+0325-00-00' }] }, 'event').start!.y, 325);
});

test('neither the description nor a number is printed, and the description goes to the gate', () => {
  const e = man('Q90000001', 'Ana of Reedford', { P106: [POTTER, PRIEST, 'Q90000777'], P39: [[BISHOP, { q: { P580: { t: '+1140-00-00' }, P582: { t: '+1150-00-00' } } }], 'Q90000778'] }, { den: 'made-up words about a potter' });
  const { rec, facts, built, counts } = made(e);
  assert.deepEqual(facts, ['occupation: potter', 'occupation: priest', 'office: bishop']);
  assert.equal(rec.facts!.at(-1)!.at, '1140/1150');
  assert.equal(counts.get('occupation without a name in the harvest or in the settings'), 1);
  assert.equal(counts.get('office that the settings do not name'), 1);
  assert.ok(!JSON.stringify(rec).includes('made-up words'));
  assert.deepEqual(built.raw, ['made-up words about a potter']);
  assert.ok(!/Q9000077/.test(JSON.stringify(rec)));
});

test('a relation leads only to a record that is there, and to a class that it can lead to', () => {
  const e = man('Q90000001', 'Ana', { P22: ['Q90000021'], P1066: ['Q90000022'], P737: ['Q90000023'] });
  const { rec } = made(e, { record: (q) => ({ Q90000021: 'person/father', Q90000023: 'place/river' })[q] });
  assert.deepEqual(rec.rel, [['child_of', 'person/father', { role: 'father' }]]);
});

test('a second bearer of a name gets the year', () => {
  assert.deepEqual(slugsOf('Ana of Reedford', { y: 1100 }, { y: 1160 }), ['ana-of-reedford', 'ana-of-reedford-1160']);
  assert.deepEqual(slugsOf('Ana', undefined, { y: -20 }), ['ana', 'ana-20-bce']);
});

test('the settings and the list are refused with their faults', () => {
  assert.deepEqual(settingsFaults(settings), []);
  assert.match(settingsFaults({ ...settings, communities: [['Q1', '']] }).join(), /"communities", row 1/);
  assert.match(settingsFaults({ ...settings, orders: [[ORDER, 'a'], [ORDER, 'b']] }).join(), /there twice/);
  assert.match(settingsFaults({ ...settings, honours: { en: '' } }).join(), /no pattern/);
  const row = { q: 'Q1', label: 'a', class: 'person', for: 'x' };
  assert.deepEqual(listFaults({ v: 1, about: '', by: '', items: [row] }, ['person']), []);
  assert.match(listFaults({ v: 1, about: '', by: '', items: [row, row] }, ['person']).join(), /there twice/);
  assert.match(listFaults({ v: 1, about: '', by: '', items: [{ ...row, class: 'place' }] }, ['person']).join(), /class is one of/);
});

// ---- the chooser

const cand = (n: number, more: Partial<Candidate> = {}): Candidate => ({ q: `Q${n}`, label: `P${n}`, cls: 'person', score: 0, statements: 1, churches: [], orders: [], types: [], occupations: [], offices: [], countries: [], woman: false, man: true, close: true, ...more });
test('the rows take turns: a small church stands beside a large one, and what a row names comes first', () => {
  const all = [...Array.from({ length: 50 }, (_, i) => cand(i + 1, { churches: ['Qlarge'], score: 100 })), cand(90, { churches: ['Qsmall'] }), cand(91, { churches: ['Qlarge'] })];
  const rows: Row[] = [{ row: 'large', churches: [['Qlarge', '']], take: [['Q91', ''], ['Q50', '']] }, { row: 'small', churches: [['Qsmall', '']] }];
  assert.deepEqual(pick(all, rows, 'person', 4).map((p) => [p.q, p.for]), [['Q91', 'large'], ['Q50', 'large'], ['Q1', 'large'], ['Q90', 'small']]);
  assert.equal(pick(all, rows, 'person', 100).length, 52);
  assert.deepEqual(pick(all, rows, 'monument', 5), []);
});
test('every third person of a row is a woman, where the row has one', () => {
  const all = [...Array.from({ length: 9 }, (_, i) => cand(i + 1, { churches: ['Qc'], score: 50 })), ...[21, 22, 23].map((n) => cand(n, { churches: ['Qc'], woman: true, man: false }))];
  const got = pick(all, [{ row: 'r', churches: [['Qc', '']] }], 'person', 9);
  assert.equal(got.filter((p) => ['Q21', 'Q22', 'Q23'].includes(p.q)).length, 3);
});
test('a country that was served waits', () => {
  const all = [cand(1, { score: 10, countries: ['Qa'] }), cand(2, { score: 9, countries: ['Qa'] }), cand(3, { score: 7, countries: ['Qb'] })];
  assert.deepEqual(pick(all, [{ row: 'r', years: undefined, occupations: undefined, churches: [] as never } as Row], 'person', 3), []);
  const with_ = all.map((c) => ({ ...c, churches: ['Qc'] }));
  assert.deepEqual(pick(with_, [{ row: 'r', churches: [['Qc', '']] }], 'person', 3).map((p) => p.q), ['Q1', 'Q3', 'Q2']);
});
test('all conditions of a row hold together, and a time or a country alone brings nobody of another life', () => {
  const c = cand(1, { churches: ['Qc'], countries: ['Qa'], year: 400 });
  assert.equal(answers(c, { row: 'r', churches: [['Qc', '']], countries: [['Qa', '']], years: [300, 500] }), true);
  assert.equal(answers(c, { row: 'r', churches: [['Qc', '']], years: [500, 600] }), false);
  assert.equal(answers(c, { row: 'r' }), false);
  assert.equal(answers({ ...c, close: false }, { row: 'r', countries: [['Qa', '']] }), false);
  assert.equal(answers({ ...c, close: false }, { row: 'r', churches: [['Qc', '']] }), true);
});
test('kinship does not count as being named, and an item counts once', () => {
  const by = namedBy([man('Q90000001', 'Ana', { P22: ['Q90000021'], P1066: ['Q90000022'], P737: ['Q90000022'] })]);
  assert.equal(by.get('Q90000021'), undefined);
  assert.equal(by.get('Q90000022'), 1);
});
test('the counts say class, century, region and gender', () => {
  const e = man('Q90000001', 'Ana', { P21: ['Q901'], P27: ['Qx'.replace('x', '902')], P106: [PRIEST] });
  const c = candidateOf(e, 'person', 2, { end: { y: 1160 } }, 'Q901', 'Q903');
  assert.equal(closeTo(e, new Set([PRIEST]), new Set()), true);
  const n = countsOf([{ q: c.q, label: 'Ana', class: 'person', for: 'family/east/one' }], new Map([[c.q, c]]), { regions: [['north', [['Q902', 'Testland']]]] });
  assert.deepEqual(n, { class: { person: 1 }, 'asked for by': { 'family/east': 1 }, century: { 12: 1 }, region: { north: 1 }, gender: { women: 1 } });
  assert.match(rowsFaults({ v: 1, about: '', targets: {}, woman: 'Q1', man: 'Q2', work: [], regions: [], leave: [], rows: [{ row: 'nowhere' }] } as RowsFile, new Set(['here'])).join(), /"nowhere" is no row/);
});

// ---- the whole import, in a museum of its own

const HELD = 'Q999000000001', REMOVED = 'Q999000000004';
const ITEMS = [
  item(EAST, { l: { en: 'Church of the East Bank' } }), item(WEST, { l: { en: 'Church of the West Bank' } }), item(ORDER, { l: { en: 'Order of the Reed' } }), item(SEE, { l: { en: 'made-up see' } }),
  item('Q90000101', { l: { en: 'Saint Ana of Reedford' }, den: 'made-up words of a description', c: { P31: [T.human], P21: ['Q901'], P569: [{ t: '+1100-00-00' }], P570: [{ t: '+1160-00-00' }], P106: [POTTER], P140: [[EAST, REF]], P411: [[SAINT, { q: { P140: WEST } }]] } }),
  item('Q90000102', { l: { en: 'Reed Church' }, c: { P31: [T.church], P140: [EAST], P571: [{ t: '+1150-00-00' }], P112: ['Q90000101'], P625: [[10.5, 20.5]] } }),
  item(HELD, { l: { en: 'Made Up Held Person' }, c: { P31: [T.human], P569: [{ t: '+1100-00-00' }], P570: [{ t: '+1150-00-00' }], P106: [PRIEST], P140: [EAST] } }),
  item(REMOVED, { l: { en: 'Another Held Person' }, c: { P31: [T.human], P569: [{ t: '+1100-00-00' }], P570: [{ t: '+1150-00-00' }], P106: [PRIEST], P140: [EAST] } }),
  item('Q90000105', { l: { en: 'Living Person of Reedford' }, c: { P31: [T.human], P569: [{ t: '+1980-00-00' }], P106: [PRIEST], P140: [EAST] } }),
];
const LIST = 'ingest/selected/wikidata-ids.json';
const chosen = (q: string, label: string, cls = 'person') => ({ q, label, class: cls, for: 'person/x' });
const ALL = [chosen('Q90000101', 'Saint Ana of Reedford'), chosen('Q90000102', 'Reed Church', 'monument')];
function museum(t: { after(f: () => void): void }, list = ALL, items = ITEMS): TestMuseum {
  const m = new TestMuseum(t), bytes = packed(items);
  mkdirSync(join(m.raw, 'wikidata/entities'), { recursive: true });
  writeFileSync(join(m.raw, PART), bytes);
  m.harvest('harvest_manifest-wikidata.jsonl', { ...m.lineOf('objects/cup.json'), source: 'wikidata', source_id: 'part 0', local_path: PART, sha256: createHash('sha256').update(bytes).digest('hex'), file_size_bytes: bytes.length });
  m.write('ingest/wikidata.json', { ...settings, name_languages: LANGUAGES });
  m.write(LIST, { v: 1, about: 'made up', by: 'a test', items: list });
  m.steps({ name: 'wikidata', run: 'wikidata', stage: 'wikidata' });
  return m;
}
test('the import makes the records of the list, and a second run changes nothing', (t) => {
  const m = museum(t), first = m.ingest();
  const ana = m.record('person/ana-of-reedford');
  assert.ok(ana, first.text);
  assert.equal(ana!.label, 'Ana of Reedford');
  assert.deepEqual(ana!.facts!.map((f) => [f.k, f.v]), [['church or tradition', 'Church of the East Bank'], ['kept as a saint by', 'Church of the West Bank'], ['occupation', 'potter']]);
  assert.deepEqual(ana!.start, { y: 1100, p: 'year' });
  const church = m.record('monument/reed-church')!;
  assert.deepEqual(church.rel, [['founded_by', 'person/ana-of-reedford']]);
  assert.equal(church.geop, 'exact');
  assert.ok(!Object.values(m.snapshot()).some((x) => x.includes('made-up words of a description')));
  assert.ok(!m.has('data/person') || !m.record('person/living-person-of-reedford'));
  const before = m.snapshot();
  m.ingest();
  assert.deepEqual(m.snapshot(), before);
  // What leaves the list leaves the museum.
  m.write(LIST, { v: 1, about: 'made up', by: 'a test', items: ALL.slice(0, 1) });
  m.ingest();
  assert.equal(m.record('monument/reed-church'), undefined);
});
test('whom a private list holds makes no record, and only a number is told', (t) => {
  const m = museum(t, [...ALL, chosen(HELD, 'Made Up Held Person'), chosen(REMOVED, 'Another Held Person')]), { text } = m.ingest();
  const report = m.read('ingest/reports/wikidata.md');
  assert.match(report, /2: held back by a private list/);
  assert.equal(m.record('person/made-up-held-person'), undefined);
  assert.ok(m.record('person/ana-of-reedford'));
  for (const s of [text, report, m.read('ingest/reports/manifest.md')]) assert.ok(!/Held Person|Q99900000000[14]/.test(s));
});
test('a living person of the list is left out, with the reason', (t) => {
  const m = museum(t, [...ALL, chosen('Q90000105', 'Living Person of Reedford')]);
  m.ingest();
  assert.match(m.read('ingest/reports/wikidata.md'), /1: a person who may be living/);
  assert.equal(m.record('person/living-person-of-reedford'), undefined);
});
test('a name that is not that of the harvest stops the run before anything is written', (t) => {
  const m = museum(t, [chosen('Q90000101', 'Somebody Else')]);
  const one = m.ingest();
  assert.notEqual(one.code, 0);
  assert.match(one.text, /another name in the harvest/);
  assert.ok(!one.text.includes('Ana'));
  m.write(LIST, { v: 1, about: 'made up', by: 'a test', items: ALL });
  m.write('ingest/wikidata.json', { ...settings, name_languages: LANGUAGES, communities: [[EAST, 'Church of the South Bank']] });
  assert.match(m.ingest().text, /is "Church of the East Bank" in the harvest, and the settings call it/);
  assert.equal(m.record('person/ana-of-reedford'), undefined);
});
test('the chooser proposes what the rows ask for, and says of the held ones only how many', (t) => {
  const m = museum(t);
  m.write('schema/gaps.json', { ...m.json<object>('schema/gaps.json'), wanted: [{ id: 'family/east' }, { id: 'family/none' }] });
  const rows: RowsFile = { v: 1, about: 'made up', targets: { person: 5, monument: 5 }, woman: 'Q901', man: 'Q902', work: [[PRIEST, 'East Bank priest']], regions: [], leave: [], rows: [{ row: 'family/east', churches: [[EAST, 'Church of the East Bank']] }, { row: 'family/none', churches: [[WEST, 'Church of the West Bank']] }] };
  m.write('ingest/wikidata-rows.json', rows);
  assert.equal(m.tool('tools/ingest/wikidata-compact.ts').code, 0);
  const { code, text } = m.tool('tools/ingest/wikidata-choose.ts', '--write');
  assert.equal(code, 0, text);
  assert.deepEqual(m.json<{ items: { q: string }[] }>(LIST).items.map((i) => i.q), ['Q90000101', 'Q90000102']);
  assert.match(text, /2: a private list/);
  assert.match(text, /rows that found nothing in the harvest:\n {2}family\/none/);
  assert.ok(!/Held Person|Q99900000000[14]/.test(text + m.read(LIST)));
  rows.rows[0]!.churches = [[EAST, 'Church of the South Bank']];
  m.write('ingest/wikidata-rows.json', rows);
  assert.match(m.tool('tools/ingest/wikidata-choose.ts').text, /the row calls it "Church of the South Bank"/);
});

// Two rulings on the rule of the pictures (tools/safety/pictures/rule.ts), each on a handful of made-up records.
//   1. Human remains are judged by the date of the remains, not of the photograph: a photograph of 2015 of an old mummy stands behind its notice,
//      and the remains of a person of the modern period are never shown.
//   2. A holder's picture of its own object does not wait for the look for people, and nothing else is exempt.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import type { Rec } from '../tools/ingest/lib/types.ts';
import { lookFaults, type Look } from '../tools/safety/pictures/lines.ts';
import * as ruleFile from '../tools/safety/pictures/rule.ts';
import { pictureRule, type Context, type One } from '../tools/safety/pictures/rule.ts';
import { ENGINE } from './lib/ingest-museum.ts';

const DAY = '2026-12-26';
const SHA = 'a'.repeat(64);
const commons = { by: 'ingest/commons-wikimedia-commons', v: 1 };
const holder = { by: 'ingest/objects-test', v: 1 };
const rec = (id: string, more: Partial<Rec> = {}): One => ({ id, kind: id.startsWith('media/') ? 'image' : id.slice(0, id.indexOf('/')), label: `The ${id}`, prov: commons, ...more }) as One;
const pic = (slug: string, more: Partial<Rec> = {}): One => rec(`media/${slug}`, { label: `Leaf ${slug}`, file: { base: `test/${slug}`, w: [400], fmt: 'avif' }, lic: 'cc0', ...more } as Partial<Rec>);
const look = (id: string, answer: string, more: Partial<Look> = {}): Look => ({ id, reader: 'First Test Reader, reader A', date: DAY, answer: [answer] as Look['answer'], saw: [SHA], ...more });
const two = { reason: 'Made up: the report of the test dig dates the burial to the tenth century.', second: { reader: 'Second Test Reader, reader B', date: DAY } };
const verdict = (recs: One[], ctx: Context = {}) => pictureRule(recs, ctx).of('media/r');
const state = (recs: One[], ctx: Context = {}) => verdict(recs, ctx).state;

// Ruling 1.
const mark = { x: { reviewed: { by: 'First Test Reader', at: DAY } } } as Partial<Rec>;
const lined: Context = { seen: new Map([['media/r', 'yes']]) };
const mummy = rec('object/mummy', { kind: 'human-remains', label: 'Test Human Remains', start: { y: -1000 }, flags: ['human-remains'], img: ['media/r'] });
const died1988 = rec('person/late', { label: 'Test Person of 1988', start: { y: 1930 }, end: { y: 1988 } });
const shot = (more: Partial<Rec> = {}) => pic('r', { kind: 'photograph', label: 'Test picture of the find', flags: ['human-remains'], ...more });
const ofMummy = { rel: [['depicts', 'object/mummy']] } as Partial<Rec>;

test('ruling 1, case b: a photograph of 2015 of a mummy of -1000 stands behind the veil after its mark, whatever the date of the photograph', () => {
  const v = verdict([mummy, shot({ start: { y: 2015 }, ...ofMummy, ...mark })], lined);
  assert.deepEqual([v.state, v.make], ['veiled', true]);
  // The date in a fact, as Wikimedia Commons gives it, and no date at all.
  assert.equal(state([mummy, shot({ kind: 'image', facts: [{ k: 'date', v: '2015-03-02' }], ...ofMummy, ...mark } as Partial<Rec>)], lined), 'veiled');
  assert.equal(state([mummy, shot({ ...ofMummy, ...mark })], lined), 'veiled');
  // The picture that the object names as its own, without an edge.
  assert.equal(state([mummy, shot({ start: { y: 2015 }, ...mark })], lined), 'veiled');
  // A person who died before 1900 says as much as an object; a person without a year of death says it only when born more than 120 years before 1900.
  const saint = (more: Partial<Rec>) => rec('person/old', { label: 'Test Person of Old', ...more });
  const ofSaint = { rel: [['depicts', 'person/old']] } as Partial<Rec>;
  assert.equal(state([saint({ start: { y: 1100 }, end: { y: 1170 } }), shot({ start: { y: 2015 }, ...ofSaint, ...mark })], lined), 'veiled');
  assert.equal(state([saint({ start: { y: 1700 } }), shot({ start: { y: 2015 }, ...ofSaint, ...mark })], lined), 'veiled');
  assert.equal(state([saint({ start: { y: 1850 } }), shot({ start: { y: 2015 }, ...ofSaint, ...mark })], lined), 'waiting', 'born in 1850, and no year of death: nothing says that the remains are old');
  // The word list of the modern dead is not asked of a picture of old remains.
  assert.equal(state([mummy, shot({ label: 'Corpses in the test tomb', start: { y: 2015 }, ...ofMummy, ...mark })], lined), 'veiled');
});

test('ruling 1, case b: the same photograph without its mark waits', () => {
  const v = verdict([mummy, shot({ start: { y: 2015 }, ...ofMummy })]);
  assert.deepEqual([v.state, v.why, v.make], ['waiting', 'flag', false]);
  // The mark alone is a word in a record: the line of two readers stands behind it.
  assert.equal(state([mummy, shot({ start: { y: 2015 }, ...ofMummy, ...mark })], { seen: new Map() }), 'waiting');
});

test('ruling 1, case c: a photograph of 1988 that depicts an event of 1988 and nothing dated older waits, and never opens without the look of two readers', () => {
  const event = rec('event/dig', { label: 'Test Dig', start: { y: 1988 }, end: { y: 1988 } });
  const recs = [event, shot({ label: 'Excavated remains at the test site, 1988', start: { y: 1988 }, rel: [['depicts', 'event/dig']], ...mark })];
  const v = verdict(recs, lined);
  assert.deepEqual([v.state, v.why, v.owes, v.make], ['waiting', 'photograph', undefined, false]);
  assert.match(v.says, /remains-before-1900/);
  // Not the mark, not one reader, not the answer to another question.
  assert.equal(state(recs, { ...lined, looks: [look('media/r', 'remains-before-1900')] }), 'waiting', 'one reader');
  assert.equal(state(recs, { ...lined, looks: [look('media/r', 'remains-before-1900', { reason: two.reason })] }), 'waiting', 'one reader with a reason');
  for (const answer of ['no-people', 'people-alive-and-free', 'no-figure']) assert.equal(state(recs, { ...lined, looks: [look('media/r', answer, two)] }), 'waiting', answer);
  // A place, a building, an event, a story or a topic never proves that remains are old.
  for (const id of ['place/old', 'building/old', 'event/old', 'story/old', 'topic/old']) {
    assert.equal(state([rec(id, { start: { y: -300 }, end: { y: -200 } }), shot({ start: { y: 1988 }, rel: [['depicts', id]], ...mark })], lined), 'waiting', id);
  }
  // Nothing fails: the picture waits, and it is counted.
  const rule = pictureRule(recs, lined);
  assert.deepEqual([rule.faults.length, rule.unflagged, rule.waiting], [0, 0, 1]);
});

test('ruling 1, case a: a photograph that depicts a person who died in 1988 is never shown, with no veil and by no look', () => {
  const recs = [died1988, shot({ rel: [['depicts', 'person/late']], ...mark })];
  const v = verdict(recs, lined);
  assert.deepEqual([v.state, v.owes, v.make], ['never', 'modern-dead', false]);
  assert.match(v.says, /person\/late/);
  for (const answer of ['remains-before-1900', 'no-people', 'people-alive-and-free']) assert.equal(state(recs, { ...lined, looks: [look('media/r', answer, two)] }), 'never', answer);
  // The check says which flag is missing; with the flag the picture is hidden for good.
  assert.match(pictureRule(recs, lined).faults.map((f) => f.message).join('\n'), /media\/r should carry the flag modern-dead/);
  // An object of 1950, a person of whom only the birth in 1950 is known, a drawing and a photograph of 1890 of them: one such record is enough.
  assert.equal(state([rec('object/late', { start: { y: 1950 } }), shot({ rel: [['depicts', 'object/late']], ...mark })], lined), 'never');
  assert.equal(state([rec('person/born', { start: { y: 1950 } }), shot({ rel: [['depicts', 'person/born']], ...mark })], lined), 'never');
  assert.equal(state([died1988, shot({ kind: 'drawing', start: { y: 1990 }, rel: [['depicts', 'person/late']], ...mark })], lined), 'never');
  assert.equal(state([rec('object/late', { start: { y: 1950 }, img: ['media/r'] }), shot(mark)], lined), 'never', 'the picture that the object names');
});

test('ruling 1, case a before case b: a photograph that depicts both a mummy and a person who died in 1988 is never shown', () => {
  const recs = [mummy, died1988, shot({ rel: [['depicts', 'object/mummy'], ['depicts', 'person/late']], ...mark })];
  assert.deepEqual([verdict(recs, lined).state, verdict(recs, lined).owes], ['never', 'modern-dead']);
  assert.equal(state(recs, { ...lined, looks: [look('media/r', 'remains-before-1900', two)] }), 'never');
  assert.equal(state(recs, { ...lined, humanRemains: 'none' }), 'never');
});

test('ruling 1, case c: an undated photograph of remains opens to the veil by the look of two readers `remains-before-1900`; with one reader it waits', () => {
  const recs = [shot()];
  assert.equal(state(recs), 'waiting');
  const opened = verdict(recs, { looks: [look('media/r', 'remains-before-1900', two)] });
  assert.deepEqual([opened.state, opened.make], ['veiled', true]);
  assert.equal(state(recs, { looks: [look('media/r', 'remains-before-1900')] }), 'waiting');
  // The hash of another file, and the importer as a reader, open nothing.
  const hashes = new Map([['test/r', [SHA]]]);
  assert.equal(state(recs, { hashes, looks: [look('media/r', 'remains-before-1900', two)] }), 'veiled');
  assert.equal(state(recs, { hashes, looks: [look('media/r', 'remains-before-1900', { ...two, saw: ['b'.repeat(64)] })] }), 'waiting');
  assert.equal(state(recs, { looks: [look('media/r', 'remains-before-1900', { ...two, reader: 'ingest/commons-wikimedia-commons' })] }), 'waiting');
  // A photograph of 1988, and a record of the kind `image` with the year 2015 in a fact, with nothing dated beside them: the same.
  for (const more of [{ start: { y: 1988 } }, { kind: 'image', start: { y: 1988 } }, { kind: 'image', facts: [{ k: 'date', v: '2015-03-02' }] }, { kind: 'image' }] as Partial<Rec>[]) {
    assert.equal(state([shot({ ...more, ...mark })], lined), 'waiting', JSON.stringify(more));
    assert.equal(state([shot({ ...more, ...mark })], { ...lined, looks: [look('media/r', 'remains-before-1900', two)] }), 'veiled', JSON.stringify(more));
  }
  // The word list of the modern dead still stands in this case: the look for the date does not answer it.
  const worded = verdict([shot({ label: 'Corpses at the test site' })], { looks: [look('media/r', 'remains-before-1900', two)] });
  assert.deepEqual([worded.state, worded.why], ['never', 'words']);
  // A picture that is no photograph keeps its path: the mark, then the veil. So does a photograph of 1890, and a record of the kind `image`
  // whose only year is before 1900. (A record of the kind `image` without any year is a photograph: ruling 3, below.)
  for (const more of [{ kind: 'drawing', start: { y: 1850 } }, { kind: 'photograph', start: { y: 1890 } }, { kind: 'drawing', start: { y: 1950 } }, { kind: 'drawing' }, { kind: 'image', start: { y: 1850 } }] as Partial<Rec>[]) {
    assert.equal(state([shot({ ...more })]), 'waiting', JSON.stringify(more));
    assert.equal(state([shot({ ...more, ...mark })], lined), 'veiled', JSON.stringify(more));
  }
  // The line: the answer is known, and it asks for two readers and a reason.
  const line = (more: object = {}) => ({ id: 'media/r', reader: 'First Test Reader, reader A', date: DAY, answer: 'remains-before-1900', saw: SHA, ...more });
  assert.deepEqual(lookFaults(line(two)), []);
  assert.match(lookFaults(line()).join(), /"remains-before-1900" needs a second reader and a reason that names the source of the date/);
});

test('ruling 1: `pictures.human_remains: "none"` gives none for the cases b and c, and case a stays never', () => {
  const none: Context = { ...lined, humanRemains: 'none' };
  const b = verdict([mummy, shot({ start: { y: 2015 }, ...ofMummy, ...mark })], none);
  assert.deepEqual([b.state, b.make], ['none', false]);
  assert.equal(state([shot({ start: { y: 1988 }, ...mark })], none), 'none', 'case c without the look');
  assert.equal(state([shot({ start: { y: 1988 }, ...mark })], { ...none, looks: [look('media/r', 'remains-before-1900', two)] }), 'none', 'case c with the look');
  assert.equal(state([died1988, shot({ rel: [['depicts', 'person/late']], ...mark })], none), 'never');
});

test('ruling 1: the head of the rule says how human remains are dated', () => {
  const head = readFileSync(join(ENGINE, 'tools/safety/pictures/rule.ts'), 'utf8').split('\nimport ')[0]!;
  for (const words of ['by the date of the remains, not of the photograph', 'remains-before-1900', '1900 or later']) assert.ok(head.includes(words), words);
});

// Ruling 2.
/** The holder says what the object is made of: without its medium, its classification and its object name nothing is exempt (tests/picture-second-review.test.ts). */
const clay = [{ k: 'medium', v: 'Clay, painted', s: 0 }];
const cup = (more: Partial<Rec> = {}) => rec('object/cup', { kind: 'vessel', label: 'Test Cup', start: { y: 900 }, img: ['media/r'], facts: clay, ...more } as Partial<Rec>);
const own = (more: Partial<Rec> = {}) => pic('r', { kind: 'photograph', label: 'Test Cup, the front', prov: holder, rel: [['depicts', 'object/cup']], ...more });
const waitsForPeople = (recs: One[], ctx: Context = {}, what = '') => { const v = verdict(recs, ctx); assert.deepEqual([v.state, v.why], ['waiting', 'photograph'], what); assert.match(v.says, /no-people, people-alive-and-free or refuse/, what); };

test('ruling 2: a holder\'s picture of its own object is shown without the look for people', () => {
  const rule = pictureRule([cup(), own()]);
  assert.deepEqual([rule.of('media/r').state, rule.of('media/r').make, rule.waiting], ['shown', true, 0]);
  assert.equal(rule.card(cup()), 'cards/object/cup.jpg');
  // With the year of the photograph, and of two objects.
  assert.equal(state([cup(), own({ start: { y: 2015 } })]), 'shown');
  assert.equal(state([cup(), rec('object/lid', { kind: 'vessel', facts: clay } as Partial<Rec>), own({ rel: [['depicts', 'object/cup'], ['depicts', 'object/lid']] })]), 'shown');
});

test('ruling 2, the importer: a picture that another importer made waits, a photograph of the object in a hall of its museum too', () => {
  waitsForPeople([cup(), own({ prov: commons })]);
  for (const by of ['ingest/selected-objects', 'ingest/objects', 'tools/ingest/objects-test', 'ingest/objects-test, second', 'ingest/wikidata']) waitsForPeople([cup(), own({ prov: { by, v: 1 } })], {}, by);
  waitsForPeople([cup(), own({ prov: undefined })]);
  assert.match(String((ruleFile as Record<string, unknown>).OBJECTS_IMPORTER), /ingest\\\/objects-/);
});

test('ruling 2, what it depicts: every record must be an object of the museum, and there must be one', () => {
  waitsForPeople([cup({ img: [] }), own({ rel: [] })], {}, 'it depicts nothing');
  waitsForPeople([cup(), rec('place/hall'), own({ rel: [['depicts', 'object/cup'], ['depicts', 'place/hall']] })], {}, 'an object and a place');
  waitsForPeople([rec('place/hall'), own({ rel: [['depicts', 'place/hall']] })], {}, 'a place alone');
  waitsForPeople([rec('person/maker'), cup(), own({ rel: [['depicts', 'object/cup'], ['depicts', 'person/maker']] })], {}, 'an object and a person');
  waitsForPeople([cup(), own({ rel: [['depicts', 'object/cup'], ['depicts', 'object/away']] })], {}, 'an object that the museum does not hold');
  waitsForPeople([own()], {}, 'no record at all');
});

test('ruling 2, the kind of the object: a photograph, a postcard, a negative, a film or an album as an object is not exempt', () => {
  const kinds = (ruleFile as Record<string, unknown>).PHOTOGRAPHIC_OBJECT_KINDS as readonly string[] | undefined;
  assert.ok(kinds, 'the kinds stand in one constant');
  // Those of schema/kinds.json, and those that a museum's own schema may add.
  for (const kind of ['photograph', 'postcard', 'negative', 'film', 'album']) assert.ok(kinds.includes(kind), kind);
  const schema = JSON.parse(readFileSync(join(ENGINE, 'schema/kinds.json'), 'utf8')) as { kinds: { object: Record<string, unknown> } };
  for (const kind of ['photograph', 'postcard']) assert.ok(kind in schema.kinds.object, kind);
  for (const kind of kinds) waitsForPeople([cup({ kind }), own()], {}, kind);
  waitsForPeople([cup(), rec('object/card', { kind: 'postcard', facts: clay } as Partial<Rec>), own({ rel: [['depicts', 'object/cup'], ['depicts', 'object/card']] })], {}, 'one of two');
});

test('ruling 2, the flags: a picture or an object that carries or owes one of the five is not exempt', () => {
  const marked = { x: { reviewed: { by: 'First Test Reader', at: DAY } } } as Partial<Rec>;
  for (const flag of ['human-remains', 'prophet-depiction', 'no-depiction', 'modern-dead', 'image-withheld']) {
    assert.notEqual(state([cup(), own({ flags: [flag] })]), 'shown', `${flag} on the picture`);
    assert.notEqual(state([cup(), own({ flags: [flag], ...marked })], lined), 'shown', `${flag} on the picture, with a mark`);
    assert.notEqual(state([cup({ flags: [flag] }), own()]), 'shown', `${flag} on the object`);
    assert.notEqual(state([cup({ flags: [flag], ...marked }), own()], { seen: new Map([['object/cup', 'yes']]) }), 'shown', `${flag} on the object, with a mark`);
  }
  // Where the mark has opened the flag, the look for people is still owed.
  waitsForPeople([cup(), own({ flags: ['image-withheld'], ...marked })], lined, 'image-withheld on the picture, marked');
  waitsForPeople([cup({ flags: ['image-withheld'], ...marked }), own()], {}, 'image-withheld on the object, marked');
  // A flag that the words ask for and that the record does not carry.
  assert.notEqual(state([cup({ label: 'Test skull of a man' }), own()]), 'shown', 'the object owes human-remains');
  assert.notEqual(state([cup(), own({ label: 'Test Cup beside a human skull' })]), 'shown', 'the picture owes human-remains');
});

test('ruling 2: the word list of the modern dead and the nets apply to the holder\'s picture as to any other', () => {
  const dead = verdict([cup(), own({ label: 'Corpses at the test site, on a cup' })]);
  assert.deepEqual([dead.state, dead.why, dead.owes], ['never', 'words', 'modern-dead']);
  const refused = verdict([cup(), own()], { looks: [look('media/r', 'refuse')] });
  assert.deepEqual([refused.state, refused.owes], ['never', 'modern-dead']);
  const leaf = verdict([cup({ kind: 'painting', label: 'Test Leaf' }), own({ label: 'Miniature: Yusuf before the king of the test land' })]);
  assert.notEqual(leaf.state, 'shown', 'a name of the engine\'s lists in the words of a work of art');
  assert.notEqual(leaf.why, 'photograph');
});

// Ruling 3: a picture of an unknown kind without any year waits like a photograph. The Commons importer writes the kind `image` for every picture,
// and about 4 in 100 of its sidecars have no date.
const plain = (more: Partial<Rec> = {}) => pic('r', { kind: 'image', label: 'Test view of the bridge', rel: [['depicts', 'place/bridge']], ...more });
const bridge = rec('place/bridge');

test('ruling 3: a picture of the kind `image` that states no year at all waits for the look for people', () => {
  const v = verdict([bridge, plain()]);
  assert.deepEqual([v.state, v.why, v.make], ['waiting', 'photograph', false]);
  assert.match(v.says, /no-people, people-alive-and-free or refuse/);
  // No kind, and an empty one, are unknown kinds too.
  for (const kind of [undefined, '']) assert.equal(state([bridge, plain({ kind } as Partial<Rec>)]), 'waiting', String(kind));
  // A fact that is no date states no year.
  assert.equal(state([bridge, plain({ facts: [{ k: 'licence', v: 'CC BY 4.0' }] } as Partial<Rec>)]), 'waiting');
  assert.equal(ruleFile.isPhotograph({ kind: 'image' }), true);
  const rule = pictureRule([bridge, plain()]);
  assert.deepEqual([rule.faults.length, rule.unflagged, rule.waiting], [0, 0, 1]);
});

test('ruling 3: the same picture with the look of one reader, `no-people`, is shown', () => {
  assert.equal(state([bridge, plain()], { looks: [look('media/r', 'no-people')] }), 'shown');
  assert.equal(state([bridge, plain()], { looks: [look('media/r', 'people-alive-and-free')] }), 'shown');
  assert.equal(state([bridge, plain()], { looks: [look('media/r', 'no-figure')] }), 'waiting', 'the answer to another question');
  assert.equal(state([bridge, plain()], { looks: [look('media/r', 'no-people', { reader: 'ingest/commons-wikimedia-commons' })] }), 'waiting', 'the importer');
});

test('ruling 3: a picture of the kind `image` whose only years are before 1900 is no photograph, and is shown', () => {
  assert.equal(state([bridge, plain({ facts: [{ k: 'date', v: '1220s' }] } as Partial<Rec>)]), 'shown');
  assert.equal(state([bridge, plain({ start: { y: 1850 } })]), 'shown');
  assert.equal(ruleFile.isPhotograph({ kind: 'image', facts: [{ k: 'date', v: '1220s' }] } as never), false);
});

test('ruling 3: a picture of the kind `image` with the date "2019-03-24" waits', () => {
  assert.deepEqual([verdict([bridge, plain({ facts: [{ k: 'date', v: '2019-03-24' }] } as Partial<Rec>)]).state, verdict([bridge, plain({ facts: [{ k: 'date', v: '2019-03-24' }] } as Partial<Rec>)]).why], ['waiting', 'photograph']);
  // A fact makes a picture modern, and never old.
  assert.equal(state([bridge, plain({ start: { y: 1850 }, facts: [{ k: 'date', v: '2019-03-24' }] } as Partial<Rec>)]), 'waiting');
});

test('ruling 3: a named kind that never holds a photograph stays as it was: an undated drawing is shown; an undated film or plate waits', () => {
  const kinds = Object.keys((JSON.parse(readFileSync(join(ENGINE, 'schema/kinds.json'), 'utf8')) as { kinds: { media: Record<string, unknown> } }).kinds.media);
  assert.ok(kinds.includes('drawing') && kinds.includes('image') && kinds.includes('photograph'));
  // A film is moving photographs, and a plate of a book of 1950 often is one (decision 6 on the second review).
  for (const kind of ['film', 'plate']) {
    assert.ok(kinds.includes(kind), kind);
    assert.equal(state([bridge, plain({ kind })]), 'waiting', kind);
    assert.equal(ruleFile.isPhotograph({ kind }), true, kind);
  }
  for (const kind of kinds.filter((k) => !['image', 'photograph', 'film', 'plate'].includes(k))) {
    assert.equal(state([bridge, plain({ kind })]), 'shown', kind);
    assert.equal(ruleFile.isPhotograph({ kind }), false, kind);
  }
  assert.equal(state([bridge, plain({ kind: 'engraving' })]), 'shown');
});

test('ruling 3: an undated picture of the kind `image` with human-remains and no dated object waits, and opens to the veil only by two readers with `remains-before-1900`', () => {
  const bones = (more: Partial<Rec> = {}) => plain({ label: 'Test picture of the find', flags: ['human-remains'], ...more });
  const v = verdict([bridge, bones(mark)], lined);
  assert.deepEqual([v.state, v.why, v.make], ['waiting', 'photograph', false]);
  assert.match(v.says, /remains-before-1900/);
  assert.equal(state([bridge, bones(mark)], { ...lined, looks: [look('media/r', 'remains-before-1900')] }), 'waiting', 'one reader');
  assert.equal(state([bridge, bones(mark)], { ...lined, looks: [look('media/r', 'no-people', two)] }), 'waiting', 'another answer');
  assert.equal(state([bridge, bones()], { looks: [look('media/r', 'remains-before-1900', two)] }), 'veiled');
  // With an object of before 1900 it is case b: the mark, then the veil.
  assert.equal(state([mummy, bones({ ...ofMummy, ...mark })], lined), 'veiled');
  assert.equal(state([bridge, bones(mark)], { ...lined, humanRemains: 'none' }), 'none');
});

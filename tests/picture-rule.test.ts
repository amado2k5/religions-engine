// The rule of the pictures as one function (tools/safety/pictures/rule.ts): the five points of the founder, each on a handful of made-up records.
// tests/picture-museum.test.ts tries the same on a museum with the commands; tests/picture-nets.test.ts holds the tables of the words.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkConfig } from '../tools/lib/config.mjs';
import { loadMarks } from '../tools/ingest/lib/no-depiction.ts';
import type { Rec } from '../tools/ingest/lib/types.ts';
import { uploadRule } from '../tools/media/lib/withheld.ts';
import { withoutWithheld } from '../site/lib/writings.ts';
import { PROTECTIVE_FLAGS } from '../tools/safety/pictures/closed.ts';
import { isAuthor, isTool, lookFaults, lookOf, oneReader, type Look } from '../tools/safety/pictures/lines.ts';
import { clearedPeople, parseLooks, recordHash } from '../tools/safety/pictures/read.ts';
import { engineLists, isPhotograph, pictureRule, type Context, type One } from '../tools/safety/pictures/rule.ts';
import { roleFault } from '../tools/safety/never-shown/review-line.ts';
import { ENGINE, TestMuseum } from './lib/ingest-museum.ts';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const DAY = '2026-12-26';
const SHA = 'a'.repeat(64);
const prov = { by: 'tools/ingest/commons.ts', v: 1 };
// A picture is a drawing here unless a test says otherwise: a picture of an unknown kind without a year waits like a photograph (tests/picture-rulings.test.ts).
const rec = (id: string, more: Partial<Rec> = {}): One => ({ id, kind: id.startsWith('media/') ? 'drawing' : id.slice(0, id.indexOf('/')), label: `The ${id}`, prov, ...more }) as One;
const pic = (slug: string, more: Partial<Rec> = {}): One => rec(`media/${slug}`, { label: `Leaf ${slug}`, file: { base: `test/${slug}`, w: [400], fmt: 'avif' }, lic: 'cc0', ...more } as Partial<Rec>);
const look = (id: string, answer: Look['answer'][number], more: Partial<Look> = {}): Look => ({ id, reader: 'First Test Reader, reader A', date: DAY, answer: [answer], saw: [SHA], ...more });
const two = { reason: 'Made up: the leaf shows a garden with a pavilion and no person at all.', second: { reader: 'Second Test Reader, reader B', date: DAY } };
const state = (recs: One[], id: string, ctx: Context = {}) => pictureRule(recs, ctx).of(id).state;

test('the head of the rule names the five points of the founder, and the tools ask this one function', () => {
  const head = readFileSync(join(ENGINE, 'tools/safety/pictures/rule.ts'), 'utf8').split('\nimport ')[0]!;
  for (const point of ['1. No figurative depiction of a prophet or of a Companion', '2. Human remains only behind a notice', '3. No photograph of the dead, the wounded or the detained of the modern period',
    '4. A protective flag is never removed by the side that would gain', '5. Pictures of human remains or of holy figures never become preview cards']) assert.ok(head.includes(point), point);
  // Each path asks the rule: the gate, the checks, the store of the build, the tools that make and pack the files, the upload.
  for (const file of ['tools/ingest/lib/gate.ts', 'tools/check/depiction.ts', 'tools/check/media.ts', 'tools/check/media-review.ts', 'tools/check/built.ts', 'site/lib/store.ts', 'tools/media/derive.ts', 'tools/media/pack.ts',
    'tools/media/lib/withheld.ts', 'tools/deploy/lib/uploadable.ts']) {
    assert.match(readFileSync(join(ENGINE, file), 'utf8'), /safety\/pictures\/(?:rule|read)\.ts|lib\/rule\.ts|withheld\.ts/, file);
  }
  assert.deepEqual([...PROTECTIVE_FLAGS].sort(), ['contested', 'human-remains', 'image-withheld', 'modern-dead', 'no-depiction', 'prophet-depiction']);
});

test('point 1, finding 1: the flag closes a record of any class, and every picture of it: by `depicts`, by `img`, on every path', () => {
  for (const [id, flag] of [['object/leaf', 'prophet-depiction'], ['event/battle', 'no-depiction'], ['topic/craft', 'no-depiction'], ['person/x', 'no-depiction'], ['work/film', 'prophet-depiction']] as const) {
    const recs = [rec(id, { flags: [flag], img: ['media/named'] }), pic('depicts', { rel: [['depicts', id]] }), pic('named'), pic('free')];
    const rule = pictureRule(recs);
    for (const slug of ['depicts', 'named']) {
      const v = rule.of(`media/${slug}`);
      assert.deepEqual([v.state, v.why, v.owes, v.make], ['never', 'person', 'prophet-depiction', false], `${id} ${slug}`);
    }
    assert.equal(rule.of('media/free').state, 'shown');
    assert.equal(rule.shut(id), true);
    assert.equal(rule.card(recs[0]!), undefined, `${id} has no card`);
    assert.equal(rule.unflagged, 2);
    // The check names both; the upload says no.
    assert.deepEqual(rule.faults.map((f) => f.id).sort(), ['media/depicts', 'media/named']);
    const why = uploadRule(recs, { cc0: { copy: true } }, rule);
    assert.match(why('test/depicts-400.avif')!, new RegExp(`it is a picture of ${id}`));
    assert.equal(why('test/free-400.avif'), undefined);
  }
});

test('point 1: only the line of two readers who are not one, with a reason and the hash of the file, opens a picture of such a record', () => {
  const recs = [rec('event/battle', { flags: ['no-depiction'] }), pic('a', { rel: [['depicts', 'event/battle']] })];
  const hashes = new Map([['test/a', [SHA]]]);
  assert.equal(state(recs, 'media/a', { hashes, looks: [look('media/a', 'no-figure')] }), 'never', 'one reader is not enough for what is never shown');
  assert.equal(state(recs, 'media/a', { hashes, looks: [look('media/a', 'no-people', two)] }), 'never', 'the answer must fit the reason');
  assert.equal(state(recs, 'media/a', { hashes, looks: [look('media/a', 'no-figure', { ...two, saw: ['b'.repeat(64)] })] }), 'never', 'the hash of another file');
  assert.equal(state(recs, 'media/a', { hashes, looks: [look('media/a', 'no-figure', two)] }), 'shown');
  // The importer of the record does not answer for it.
  const own = pictureRule(recs, { hashes, looks: [look('media/a', 'no-figure', { ...two, reader: 'tools/ingest/commons.ts' })] });
  assert.equal(own.of('media/a').state, 'never');
  assert.match(own.faults.find((f) => f.from === 'line')!.message, /the reader "tools\/ingest\/commons\.ts" is the importer of the record/);
  // A line for a picture that is not there is a fault, and no silence.
  assert.match(pictureRule(recs, { looks: [look('media/nothing', 'no-figure', two)] }).faults.find((f) => f.from === 'line')!.message, /there is no media record with this id/);
  // The file is not made yet: the line lets it be made, and opens nothing before the hash is compared.
  const open = pictureRule(recs, { hashes: new Map(), looks: [look('media/a', 'no-figure', two)] }).of('media/a');
  assert.deepEqual([open.state, open.make], ['never', true]);
});

test('point 1, finding 3: a member of the group of the Companions is never shown, by the edge alone; so is a person of the engine\'s list', () => {
  const listed = [...loadMarks().entities, ...loadMarks().records].find((x) => x.wikidata)!.wikidata!;
  const recs = [rec('group/test-sahaba', { kind: 'community', label: 'Companions of the Prophet' }), rec('group/test-guild', { kind: 'community', label: 'Guild of the Weavers' }),
    rec('person/member', { label: 'Abu Test al-Testi', rel: [['member_of', 'group/test-sahaba']], img: ['media/a'] }), rec('person/weaver', { label: 'Test Weaver', rel: [['member_of', 'group/test-guild']], img: ['media/b'] }),
    rec('person/listed', { label: 'Test Listed Person', ext: { wikidata: listed }, img: ['media/c'] } as Partial<Rec>), pic('a'), pic('b'), pic('c')];
  const rule = pictureRule(recs);
  assert.match(rule.closed('person/member')!.owes!, /^no-depiction: it is a member of group\/test-sahaba/);
  assert.match(rule.closed('person/listed')!.owes!, /^no-depiction: /);
  assert.equal(rule.closed('person/weaver'), undefined);
  assert.deepEqual(['a', 'b', 'c'].map((s) => rule.of(`media/${s}`).state), ['never', 'shown', 'never']);
  assert.deepEqual([rule.pictures(recs[2]!), rule.pictures(recs[3]!)], [[], ['media/b']]);
  assert.equal(rule.card(recs[2]!), undefined);
  assert.equal(rule.card(recs[3]!), 'cards/person/weaver.jpg');
  // The flag changes nothing in what is withheld: with it the picture is hidden for the same reason, and the check has nothing to ask of the person.
  const flagged = pictureRule(recs.map((r) => (r.id === 'person/member' ? { ...r, flags: ['no-depiction'] } : r)));
  assert.equal(flagged.of('media/a').state, 'never');
  assert.equal(flagged.closed('person/member')!.owes, undefined);
});

test('finding 5: who may clear a person: nobody of the engine\'s lists, only a record that exists, with its hash, by two readers who are not one', () => {
  const lists = engineLists();
  const listed = [...loadMarks().entities, ...loadMarks().records].find((x) => x.wikidata)!.wikidata!;
  const free = rec('person/free', { label: 'Test Brother of the Order', facts: [{ k: 'occupation', v: 'companions of the Prophet', s: 0 }] } as Partial<Rec>);
  const recs = [free, rec('person/listed', { label: 'Test Listed Person', ext: { wikidata: listed } } as Partial<Rec>), pic('a')];
  const line = (id: string, more: object = {}) => ({ id, reader: 'First Test Reader, reader A', date: DAY, reason: 'Made up: the record is of a brother of a modern order of that name.', saw: recordHash(free), second: { reader: 'Second Test Reader, reader B', date: DAY }, ...more });
  const faults = (l: object) => clearedPeople([l as never], recs, lists).faults.map((f) => f.message).join(' | ');
  assert.deepEqual([...clearedPeople([line('person/free')], recs, lists).sound], ['person/free']);
  assert.match(faults(line('person/listed')), /nobody of a list of the engine is cleared by a museum/);
  assert.match(faults(line('person/nobody')), /there is no record with this id/);
  assert.match(faults(line('media/a')), /a line under "cleared" is for a person record, and for nothing else/);
  assert.match(faults(line('person/free', { saw: SHA })), /"saw" must hold the hash of the record as it stands/);
  assert.match(faults(line('person/free', { saw: undefined })), /saw/);
  assert.match(faults(line('person/free', { reader: 'Test Agent', second: { reader: 'Test Agent, second pass', date: DAY } })), /another reader|are one/);
  assert.match(faults(line('person/free', { second: { reader: 'tools/ingest/commons.ts', date: DAY } })), /is the author or the importer of the record/);
  // The record changes: the line of before clears nobody.
  const changed = recs.map((r) => (r.id === 'person/free' ? { ...r, desc: 'Companion of the Prophet' } : r));
  assert.deepEqual([...clearedPeople([line('person/free')], changed, lists).sound], []);
  // In the rule: the cleared person has pictures again; the listed one never, whatever the museum writes.
  const withPictures = [...recs.map((r) => (r.id.startsWith('person/') ? { ...r, img: [`media/${r.id.slice(7)}`] } : r)), pic('free'), pic('listed')];
  const rule = pictureRule(withPictures, { clearedPeople: new Set(['person/free', 'person/listed']) });
  assert.deepEqual([rule.of('media/free').state, rule.of('media/listed').state], ['shown', 'never']);
});

test('the model that wrote a record is its writer; the same model in the role of a reader is somebody else; a tool stays a tool', () => {
  const by = (name: string) => ({ prov: { by: name } });
  for (const [reader, author] of [['Claude Opus 5.6', 'Claude Opus 5.6'], ['Claude Opus 5.6, writer', 'Claude Opus 5.6'], ['Claude Opus 5.6, reader A', 'Claude Opus 5.6, reader A'], ['ingest/commons, reader A', 'ingest/commons'], ['ingest/commons', 'ingest/commons']]) assert.equal(isAuthor(reader!, by(author!)), true, `${reader} / ${author}`);
  assert.ok(isTool('ingest/commons, reader A') && isTool('ingest/commons') && !isTool('Claude Opus 5.6, reader A'), 'a role makes no reader of a tool');
  for (const [reader, author] of [['Claude Opus 5.6, reader A', 'Claude Opus 5.6'], ['Claude Sonnet 5.6, reader A', 'Claude Opus 5.6']]) assert.equal(isAuthor(reader!, by(author!)), false, `${reader} / ${author}`);
});

test('two readers are two only when neither name holds the other, after folding case, spaces and punctuation', () => {
  for (const [a, b] of [['Test Agent', 'Test Agent, second pass'], ['Test Agent', 'TEST AGENT'], ['Test Agent', 'test-agent'], ['A. Reader', 'a reader (again)'], ['Claude Fable 5.2', 'claude fable 5.2, second run']]) assert.equal(oneReader(a!, b!), true, `${a} / ${b}`);
  for (const [a, b] of [['First Test Reader', 'Second Test Reader'], ['Claude Fable 5.2', 'Claude Opus 5.6']]) assert.equal(oneReader(a!, b!), false, `${a} / ${b}`);
});

test('a role parts two readers only behind the name of a model: a person is one reader under every role', () => {
  const [OPUS, SONNET] = ['Claude Opus 5.6', 'Claude Sonnet 5.6'];
  for (const [a, b] of [['Jane Doe', 'J. Doe, reader A'], ['Jane Doe', 'Jane M. Doe, reader A'], ['Jane Doe', 'Doe Jane, reader A'], ['Jane Doe', 'Jane Doe, reader A'], ['Jane Doe, writer', 'Jane Doe, reader A'], ['Jane Doe, editor', 'Jane Doe, checker'], ['Jane Doe (historian)', 'Jane Doe, reader A'], ['Jane Doe – editor', 'jane  DOE, reader B'],
    [`${OPUS} and Jane Doe, writer`, 'Jane Doe, reader A'], [`Jane Doe & ${OPUS}`, 'Jane Doe, reader A'], [`${OPUS}, Jane Doe`, 'Jane Doe, reader A'], [`${OPUS} and Jane Doe, reader A`, `${OPUS}, reader A`], [`${OPUS}, reader`, `${OPUS}, reader B`],
    ['Claude, reader A', 'Claude, reader B'], ['Claude Dupont, reader A', 'Claude Dupont, reader B'], ['Jane Doe 5.6, reader A', 'Jane Doe 5.6, reader B'], ['José Doe, reader A', 'Jose Doe, reader B'], [`${OPUS}, reader A`, `${OPUS}, reader \u0410`]] as const)
    assert.deepEqual([oneReader(a, b), oneReader(b, a)], [true, true], `${a} / ${b}`);
  for (const [a, b] of [[`${SONNET}, reader A`, `${OPUS}, reader B`], [`${OPUS}, reader A`, `${OPUS}, reader B`], [`${OPUS}, writer`, `${OPUS}, reader A`], [`${OPUS} and Jane Doe, writer`, `${OPUS}, reader A`], ['claude-opus-5-6, reader A', 'claude-opus-5-6, reader B'], ['Jane Doe, reader A', 'John Doe, reader B'], ['Jane Doe, reader A', `${OPUS}, reader A`]] as const)
    assert.deepEqual([oneReader(a, b), oneReader(b, a)], [false, false], `${a} / ${b}`);
  for (const role of ['writer', 'author', 'co-author', 'reviser']) assert.match(roleFault(`${OPUS}, ${role}`, 'reader')!, /no roles of a reader/, role);
  assert.equal(roleFault(`${OPUS}, reader A`, 'reader'), undefined);
  for (const author of ['Jane Doe', `${OPUS} and Jane Doe`]) assert.equal(isAuthor('Jane Doe, reader A', { prov: { by: author } }), true, author);
});

test('point 2: human remains wait for the mark of two readers, then stand behind the veil; a museum may show none at all', () => {
  const mummy = rec('object/mummy', { kind: 'human-remains', label: 'Test Human Remains', start: { y: -900 }, flags: ['human-remains'], img: ['media/m'] });
  const m = (more: Partial<Rec> = {}) => pic('m', { label: 'Test picture of the find', flags: ['human-remains'], rel: [['depicts', 'object/mummy']], ...more });
  const seen = { x: { reviewed: { by: 'First Test Reader', at: DAY } } } as Partial<Rec>;
  assert.equal(state([mummy, m()], 'media/m'), 'waiting');
  assert.equal(state([mummy, m(seen)], 'media/m'), 'veiled');
  // The mark alone is a word in a record: the line of two readers under "seen" stands behind it.
  assert.equal(state([mummy, m(seen)], 'media/m', { seen: new Map() }), 'waiting');
  assert.equal(state([mummy, m(seen)], 'media/m', { seen: new Map([['media/m', 'yes']]) }), 'veiled');
  const none = pictureRule([mummy, m(seen)], { humanRemains: 'none', seen: new Map([['media/m', 'yes']]) });
  assert.deepEqual([none.of('media/m').state, none.of('media/m').make], ['none', false]);
  assert.match(uploadRule([mummy, m(seen)], { cc0: { copy: true } }, none)('test/m-veil.avif')!, /this museum shows none/);
  // Point 5: no card, veiled or not.
  for (const rule of [pictureRule([mummy, m(seen)]), none]) assert.equal(rule.card(mummy), undefined);
  assert.equal(pictureRule([rec('place/site', { img: ['media/m'] }), mummy, m(seen)]).card(rec('place/site', { img: ['media/m'] })), undefined, 'the place whose first picture is veiled has no card either');
});

test('point 3, finding 6: the flag modern-dead hides for good; the remains of an object or a person of 1900 or later are never shown, with no veil', () => {
  const seen = { x: { reviewed: { by: 'First Test Reader', at: DAY } } } as Partial<Rec>;
  const flagged = pictureRule([pic('a', { kind: 'photograph', start: { y: 1957 }, flags: ['modern-dead'] })], { looks: [look('media/a', 'people-alive-and-free', two)] }).of('media/a');
  assert.deepEqual([flagged.state, flagged.why, flagged.make], ['never', 'flag', false], 'no line opens the flag');
  // Human remains are judged by the date of the remains, not of the photograph (tests/picture-rulings.test.ts has every case).
  const trench = pic('r', { kind: 'photograph', label: 'Excavated remains at the test site, 1988', start: { y: 1988 }, flags: ['human-remains'], rel: [['depicts', 'object/find']], ...seen });
  const lined: Context = { seen: new Map([['media/r', 'yes']]), looks: [look('media/r', 'no-people', two)] };
  const v = pictureRule([rec('object/find', { start: { y: 1988 } }), trench], lined).of('media/r');
  assert.deepEqual([v.state, v.why, v.owes, v.make], ['never', 'photograph', 'modern-dead', false]);
  // With nothing that dates the remains, the mark opens nothing: the photograph waits for the look of two readers.
  assert.equal(pictureRule([{ ...trench, rel: [] }], lined).of('media/r').state, 'waiting');
  // The date may stand in a fact, as Wikimedia Commons gives it; a fact makes a picture modern, and never old.
  assert.equal(state([pic('r', { kind: 'image', label: 'Test find', flags: ['human-remains'], facts: [{ k: 'date', v: '2015-03-02' }], ...seen } as Partial<Rec>)], 'media/r'), 'waiting');
  assert.equal(isPhotograph({ kind: 'image', facts: [{ k: 'date', v: '2015-03-02' }] } as never), true);
  assert.equal(isPhotograph({ kind: 'image' }), true, 'an unknown kind without any year: it may be a photograph of today');
  assert.equal(isPhotograph({ kind: 'image', start: { y: 1850 } }), false);
  assert.equal(isPhotograph({ kind: 'drawing', start: { y: 1950 } }), false);
  // A photograph of 1890 of old remains stands behind its veil.
  assert.equal(state([pic('r', { kind: 'photograph', label: 'Test find', start: { y: 1890 }, flags: ['human-remains'], ...seen })], 'media/r'), 'veiled');
});

test('point 3, finding 6: a photograph of 1900 or later, or without a date, waits for the look of a reader who is not the importer', () => {
  const photo = (more: Partial<Rec> = {}) => pic('p', { kind: 'photograph', label: 'Test view of the bridge', ...more });
  const hashes = new Map([['test/p', [SHA]]]);
  for (const more of [{}, { start: { y: 1900 } }, { start: { y: 1950 } }, { kind: 'image', start: { y: 2001 } }] as Partial<Rec>[]) {
    const v = pictureRule([photo(more)], { hashes }).of('media/p');
    assert.deepEqual([v.state, v.why, v.make], ['waiting', 'photograph', false], JSON.stringify(more));
    assert.match(v.says, /it waits for a look \(no-people, people-alive-and-free or refuse\)/);
  }
  assert.equal(state([photo({ start: { y: 1899 } })], 'media/p', { hashes }), 'shown');
  for (const answer of ['no-people', 'people-alive-and-free'] as const) assert.equal(state([photo({ start: { y: 1950 } })], 'media/p', { hashes, looks: [look('media/p', answer)] }), 'shown', answer);
  assert.equal(state([photo()], 'media/p', { hashes, looks: [look('media/p', 'no-figure')] }), 'waiting', 'the answer of another question');
  assert.equal(state([photo()], 'media/p', { hashes, looks: [look('media/p', 'no-people', { saw: ['b'.repeat(64)] })] }), 'waiting', 'the hash of another file');
  assert.equal(state([photo()], 'media/p', { hashes, looks: [look('media/p', 'no-people', { reader: 'tools/ingest/commons.ts' })] }), 'waiting', 'the importer');
  // The reader refuses: never, and the record owes the flag.
  const refused = pictureRule([photo({ start: { y: 1960 } })], { hashes, looks: [look('media/p', 'refuse')] });
  assert.deepEqual([refused.of('media/p').state, refused.of('media/p').owes], ['never', 'modern-dead']);
  assert.match(refused.faults[0]!.message, /media\/p should carry the flag modern-dead: the reader First Test Reader, reader A refused it/);
  // A picture that waits is no fault of the data: nothing is reported, and the count says how many wait.
  const waits = pictureRule([photo()]);
  assert.deepEqual([waits.faults.length, waits.unflagged, waits.waiting], [0, 0, 1]);
});

test('the lines of content/reviews/media.json: the answers, the hash, one reader or two', () => {
  const line = (more: object = {}) => ({ id: 'media/a', reader: 'First Test Reader, reader A', date: DAY, answer: 'no-people', saw: SHA, ...more });
  assert.deepEqual(lookFaults(line()), []);
  assert.deepEqual(lookOf(line({ answer: ['no-figure', 'no-people'] })).answer, ['no-figure', 'no-people']);
  assert.match(lookFaults(line({ answer: 'fine' })).join(), /"answer" must be one of no-figure, no-people, people-alive-and-free, remains-before-1900, refuse/);
  assert.match(lookFaults(line({ answer: ['refuse', 'no-people'] })).join(), /"refuse" stands alone/);
  assert.match(lookFaults(line({ saw: 'abc' })).join(), /"saw" must be the SHA-256/);
  assert.match(lookFaults(line({ saw: undefined })).join(), /"saw" must be the SHA-256/);
  assert.match(lookFaults(line({ second: { reader: 'first test reader, READER A (again)', date: DAY } })).join(), /"second" must be another reader than the first/);
  // The older form, without an answer: two readers and a reason, as before; it says "no figure".
  assert.notDeepEqual(lookFaults({ id: 'media/a', reader: 'First Test Reader, reader A', date: DAY, saw: SHA }), []);
  const old = { id: 'media/a', reader: 'First Test Reader, reader A', date: DAY, saw: SHA, ...two };
  assert.deepEqual(lookFaults(old), []);
  assert.deepEqual(lookOf(old).answer, ['no-figure']);
  const parsed = parseLooks(JSON.stringify({ v: 1, reviewed: [line(), line(), { id: 'person/a' }, line({ id: 'media/b', answer: 'fine' })] }));
  assert.equal(parsed.looks.length, 1);
  assert.equal(parsed.problems.length, 3);
});

test('finding 7: one function for the checks and the build: a story among the records changes no verdict', () => {
  const recs = [rec('place/a'), rec('place/b'), pic('a', { label: 'Miniature, leaf 1', rel: [['depicts', 'place/a']] }), pic('b', { label: 'Miniature, leaf 2', rel: [['depicts', 'place/b']] }), pic('p', { kind: 'photograph' }),
    pic('w', { label: 'Portrait of Mehmed Ali Pasha' })];
  const story = { id: 'story/walk', label: 'A walk', img: ['media/a', 'media/b', 'media/p', 'media/w'] } as One;
  // One reason for two pictures that show different things is no look at either, also when a story names both.
  const looks = [look('media/a', 'no-figure', two), look('media/b', 'no-figure', two), look('media/p', 'no-people')];
  const [without, withStory] = [pictureRule(recs, { looks }), pictureRule([...recs, story], { looks })];
  for (const id of ['media/a', 'media/b', 'media/p', 'media/w']) assert.deepEqual(withStory.of(id), without.of(id), id);
  assert.deepEqual(['a', 'b', 'p', 'w'].map((s) => without.of(`media/${s}`).state), ['shown', 'never', 'shown', 'waiting']);
  assert.deepEqual(withStory.faults, without.faults);
  assert.match(without.faults.map((f) => f.message).join(), /"reason" is the same text as the one of media\/a, and the two show different things/);
  // The story has a card only when its first picture is shown.
  assert.equal(withStory.card({ id: 'story/walk', img: ['media/a'] }), 'cards/story/walk.jpg');
  assert.equal(withStory.card({ id: 'story/walk', img: ['media/b', 'media/a'] }), undefined);
  assert.equal(withStory.card({ id: 'story/walk', img: ['media/w'] }), undefined);
});

test('finding 7: the texts file leaves out the directive of a picture that is not shown, and keeps every other line', () => {
  const text = ['The walk begins here.', '', ':: picture media/a', '', ':: picture media/b', '', ':: place place/town', '', 'It ends there.'].join('\n');
  const out = withoutWithheld(text, (id) => id !== 'media/a');
  assert.doesNotMatch(out, /media\/a/);
  assert.match(out, /:: picture media\/b/);
  assert.match(out, /:: place place\/town/);
  assert.match(out, /^The walk begins here\.[\s\S]*It ends there\.$/);
});

test('finding 7: museum.json takes pictures.human_remains as "behind-notice" or "none", and nothing else', () => {
  const base = JSON.parse(readFileSync(join(ENGINE, 'fixture/museum.json'), 'utf8')) as Record<string, unknown>;
  for (const how of ['behind-notice', 'none']) assert.doesNotThrow(() => checkConfig({ ...base, pictures: { human_remains: how } }));
  assert.doesNotThrow(() => checkConfig({ ...base }));
  assert.throws(() => checkConfig({ ...base, pictures: { human_remains: 'sometimes' } }), /"pictures\.human_remains" must be "behind-notice" or "none"/);
  assert.throws(() => checkConfig({ ...base, pictures: { human_remains: true } }), /must be "behind-notice" or "none"/);
  assert.throws(() => checkConfig({ ...base, pictures: { show_all: true } }), /"pictures\.show_all" is no setting that a tool reads/);
  assert.throws(() => checkConfig({ ...base, pictures: 'none' }), /"pictures" must be an object/);
});

// ── The gate of the import ─────────────────────────────────────────────────────────────────────────────────────────────
test('finding 1 at the gate: a second picture of an object that carries prophet-depiction is not written', (t) => {
  const m = new TestMuseum(t);
  m.list((l) => { l.records[1]!.rel = [['depicts', 'object/test-manuscript', { s: 0 }]]; l.records[1]!.label = 'Test leaf, seen from the side'; delete l.records[1]!.desc; });
  m.ingest();
  assert.equal(m.record('media/test-cup'), undefined);
  assert.match(m.read('ingest/reports/held.md'), /`media\/test-cup`: not written: it would stand as a picture of a record that is never shown: it is a picture of object\/test-manuscript, which carries the flag prophet-depiction/);
});

test('finding 2 at the gate: a title that names the scene only, with an Arabic title beside it, is not written', (t) => {
  const m = new TestMuseum(t);
  m.list((l) => { l.records[1]!.label = 'The Farewell Sermon'; l.records[1]!.names = [{ t: 'محمد يخطب في حجة الوداع', lang: 'ar', s: 0 }]; delete l.records[1]!.desc; });
  m.ingest();
  assert.equal(m.record('media/test-cup'), undefined);
  assert.match(m.read('ingest/reports/held.md'), /`media\/test-cup`: not written: "farewell sermon" stands in its name/);
});

test('finding 6 at the gate: a photograph that the source marks as human remains, of an object of 1988, gets the flag modern-dead and no file', (t) => {
  const m = new TestMuseum(t);
  m.list((l) => { l.records[0]!.start = { y: 1988, s: 0 }; const r = l.records[1]!; r.kind = 'photograph'; r.label = 'Excavated remains at the test site, 1988'; r.start = { y: 1988 }; r.flags = ['human-remains']; delete r.desc; });
  m.ingest();
  const written = m.record('media/test-cup');
  assert.ok(written, 'the record keeps its text');
  assert.ok(written!.flags?.includes('modern-dead'), JSON.stringify(written!.flags));
  assert.equal(written!.file, undefined);
});

test('ruling 1 at the gate: the same photograph of an object of the third century keeps its file and its flag, and waits for its mark', (t) => {
  const m = new TestMuseum(t);
  m.list((l) => { const r = l.records[1]!; r.kind = 'photograph'; r.label = 'Excavated remains at the test site, 1988'; r.start = { y: 1988 }; r.flags = ['human-remains']; delete r.desc; });
  m.ingest();
  const written = m.record('media/test-cup');
  assert.deepEqual(written!.flags, ['human-remains']);
  assert.ok(written!.file, 'the file is kept: the picture waits for the review mark, and then stands behind its notice');
});

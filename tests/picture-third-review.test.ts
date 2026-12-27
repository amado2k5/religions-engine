// The findings of the last review of the rule of the pictures (tools/safety/pictures/), each on a handful of made-up records. The numbers are those of
// the decisions on that review. tests/picture-museum.test.ts tries the first, the third and the fifth on a museum with the commands.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { modernDeadWord } from '../tools/check/depiction-modern.ts';
import type { MediaReview } from '../tools/ingest/lib/media-review.ts';
import type { Rec } from '../tools/ingest/lib/types.ts';
import { PICTURE_KINDS } from '../tools/safety/pictures/closed.ts';
import type { Look } from '../tools/safety/pictures/lines.ts';
import { narrowNet, wideNet } from '../tools/safety/pictures/nets.ts';
import { mustRead, parseLooks } from '../tools/safety/pictures/read.ts';
import { engineLists, pictureRule, type Context, type One } from '../tools/safety/pictures/rule.ts';
import { clearLines } from '../tools/safety/pictures/sound-lines.ts';
import { candidates } from '../tools/safety/pictures/word-flags.ts';
import { SPELLINGS } from '../tools/safety/never-shown/spellings.ts';
import { ENGINE, TestMuseum } from './lib/ingest-museum.ts';

const DAY = '2026-12-26';
const SHA = 'a'.repeat(64);
const prov = { by: 'ingest/commons-wikimedia-commons', v: 1 };
const holder = { by: 'ingest/objects-test', v: 1 };
const rec = (id: string, more: Partial<Rec> = {}): One => ({ id, kind: id.slice(0, id.indexOf('/')), label: `The ${id}`, prov, ...more }) as One;
/** A picture of the kind `image`, of 1550, with a plain title: nothing but its edges can hold it back. */
const pic = (more: Partial<Rec> = {}): One => rec('media/r', { kind: 'image', label: 'Test leaf, number 7', start: { y: 1550 }, lic: 'cc0', file: { base: 'test/r', w: [400], ow: 400, oh: 300, fmt: 'avif' }, ...more } as Partial<Rec>);
const edges = (...list: [string, string][]): Partial<Rec> => ({ rel: list.map(([p, to]) => [p, to, {}]) as Rec['rel'] });
const verdict = (recs: One[], ctx: Context = {}) => pictureRule(recs, ctx).of('media/r');
const state = (recs: One[], ctx: Context = {}): string => verdict(recs, ctx).state;
const look = (answer: string, more: Partial<Look> = {}): Look => ({ id: 'media/r', reader: 'First Test Reader, reader A', date: DAY, answer: [answer as Look['answer'][number]], saw: [SHA], ...more });
const two = { reason: 'Made up: a door of carved wood, and no figure on it.', second: { reader: 'Another Person, reader B', date: DAY } };
const closed = rec('person/closed', { label: 'Test Closed Person', flags: ['no-depiction'] });
const wells = (edge = 'had_participant', more: Partial<Rec> = {}) => rec('event/wells', { kind: 'battle', label: 'Test event at the wells', ...edges([edge, 'person/closed']), ...more });
const ofPicture = edges(['depicts', 'object/a']);

// ── 1. Events, and the names along the chain ───────────────────────────────────────────────────────────────────────────
test('1: the nets read the names of everything that an object or a work shows, at every step of the chain', () => {
  const badr = rec('event/badr', { kind: 'battle', label: 'Battle of Badr' });
  for (const kind of ['painting', 'vessel', 'manuscript', 'textile']) for (const edge of ['depicts', 'features']) for (const cls of ['object', 'work']) {
    const v = verdict([badr, rec(`${cls}/a`, { kind, ...edges([edge, 'event/badr']) }), pic(edges(['depicts', `${cls}/a`]))]);
    assert.deepEqual([v.state, v.owes], ['never', 'prophet-depiction'], `${cls} ${kind} ${edge}`);
    assert.match(v.says, new RegExp(`stands in its name, the name of event/badr, which ${cls}/a shows`));
  }
  // Three steps, `img` alone, another name of the event, and the name of an object on the way.
  const chain = [rec('object/a', { kind: 'print', ...edges(['depicts', 'work/b']), img: ['media/r'] }), rec('work/b', { kind: 'film', ...edges(['features', 'object/c']) }), rec('object/c', { kind: 'vessel', ...edges(['depicts', 'event/badr']) })];
  assert.equal(state([badr, ...chain, pic()]), 'never');
  assert.equal(state([rec('event/badr', { kind: 'battle', label: 'Test event', names: [{ t: 'غزوة بدر', lang: 'ar', s: 0 }] as Rec['names'] }), ...chain, pic()]), 'never');
  assert.equal(state([rec('object/a', edges(['depicts', 'topic/t'])), rec('topic/t', { label: 'The Night Journey' }), pic(ofPicture)]), 'never', 'a topic');
  // A circle ends.
  assert.equal(state([rec('object/a', { kind: 'vessel', ...edges(['depicts', 'object/b']) }), rec('object/b', { kind: 'vessel', ...edges(['depicts', 'object/a']) }), pic(ofPicture)]), 'shown');
  // The wide net reads them too: a name that is a first name of anybody waits, with no word of art, because an object that shows something is a picture.
  const pasha = rec('person/p', { label: 'Mustafa Pasha', start: { y: 1700 }, end: { y: 1750 } });
  const v = verdict([pasha, rec('object/a', { kind: 'vessel', ...edges(['depicts', 'person/p']) }), pic(ofPicture)]);
  assert.equal(v.state, 'waiting', v.says);
  assert.match(v.says, /"mustafa" stands in its name, the name of person\/p, which object\/a shows/);
  assert.equal(state([pasha, rec('object/a', { kind: 'vessel', ...edges(['depicts', 'person/p']) }), pic(ofPicture)], { looks: [look('no-figure')] }), 'shown');
  // Two readers open the first case, one does not.
  const recs = [badr, rec('object/a', { kind: 'painting', ...edges(['depicts', 'event/badr']) }), pic(ofPicture)];
  assert.equal(state(recs, { looks: [look('no-figure')] }), 'never');
  assert.equal(state(recs, { looks: [look('no-figure', two)] }), 'shown');
  assert.match(pictureRule(recs).faults.map((f) => f.message).join('\n'), /media\/r: .*Withhold it \(the flag prophet-depiction\)/);
});

test('1: an event with a closed participant or feature, behind an object or a work that is a picture itself or of an unknown kind, is never shown; behind any other it waits', () => {
  for (const kind of ['painting', 'drawing', 'print', 'miniature', 'leaf', 'textile', 'icon', 'mosaic', 'relief', 'film']) assert.ok(PICTURE_KINDS.includes(kind), kind);
  for (const edge of ['had_participant', 'features', 'depicts']) {
    for (const kind of [...PICTURE_KINDS, '', undefined, 'object', 'artefact', 'a-kind-of-a-museum']) {
      const recs = [closed, wells(edge), rec('object/a', { kind, ...edges(['depicts', 'event/wells']), img: ['media/r'] } as Partial<Rec>), pic()];
      const rule = pictureRule(recs);
      const v = rule.of('media/r');
      assert.deepEqual([v.state, v.owes, v.make], ['never', 'prophet-depiction', false], `${edge} ${kind}`);
      assert.match(v.says, /it is a picture of object\/a, which shows event\/wells, (?:in which person\/closed took part|which shows person\/closed), who is never shown/);
      assert.equal(rule.card(recs[2]!), undefined);
      assert.match(rule.faults.map((f) => f.message).join('\n'), /media\/r should carry the flag prophet-depiction: it is a picture of object\/a, which shows event\/wells/);
      assert.equal(state(recs, { looks: [look('no-figure')] }), 'never', 'one reader');
      assert.equal(state(recs, { looks: [look('no-figure', two)] }), 'shown', 'two readers');
    }
    for (const kind of ['vessel', 'coin', 'weapon', 'manuscript', 'book']) {
      const recs = [closed, wells(edge), rec('object/a', { kind, ...edges(['depicts', 'event/wells']) }), pic(ofPicture)];
      assert.equal(state(recs), 'waiting', `${edge} ${kind}`);
      assert.match(verdict(recs).says, /it waits for a look \(no-figure or refuse\)/);
      assert.equal(state(recs, { looks: [look('no-figure')] }), 'shown', kind);
    }
  }
  // Said from the side of the person, and through a work and an object to the end.
  assert.equal(state([rec('person/closed', { flags: ['no-depiction'], ...edges(['participated_in', 'event/e']) }), rec('event/e', { kind: 'battle' }), rec('object/a', { kind: 'painting', ...edges(['depicts', 'event/e']) }), pic(ofPicture)]), 'never');
  assert.equal(state([closed, wells(), rec('work/b', { kind: 'painting', ...edges(['depicts', 'event/wells']) }), rec('object/a', { kind: 'vessel', ...edges(['depicts', 'work/b']) }), pic(ofPicture)]), 'never');
  assert.equal(state([closed, wells(), rec('work/b', { kind: 'book', ...edges(['features', 'event/wells']) }), rec('object/a', { kind: 'vessel', ...edges(['depicts', 'work/b']) }), pic(ofPicture)]), 'waiting');
  // An event without a closed person closes nothing.
  assert.equal(state([rec('person/free'), wells('had_participant', edges(['had_participant', 'person/free'])), rec('object/a', { kind: 'painting', ...edges(['depicts', 'event/wells']) }), pic(ofPicture)]), 'shown');
});

test('1: a photograph of the place where the event happened stays as it is; a picture of the event itself waits', () => {
  const place = rec('place/wells', { label: 'Test wells' });
  const event = wells('had_participant', edges(['had_participant', 'person/closed'], ['occurred_at', 'place/wells']));
  const photo = (to: string) => pic({ kind: 'photograph', start: { y: 1890 }, ...edges(['depicts', to]) });
  assert.equal(state([closed, event, place, photo('place/wells')]), 'shown');
  // A painting of the place shows the place.
  assert.equal(state([closed, event, place, rec('object/a', { kind: 'painting', ...edges(['depicts', 'place/wells']) }), pic(ofPicture)]), 'shown');
  assert.equal(state([closed, event, place, photo('event/wells')]), 'waiting');
  assert.equal(state([closed, event, place, photo('event/wells')], { looks: [look('no-figure')] }), 'shown');
});

test('1 and 2 at the gate: the gate reads the whole chain out of the museum: a part of a painting, the painting, its battle, and who fought in it', (t) => {
  const m = new TestMuseum(t);
  const add = (cls: string, ...recs: object[]) => { const f = `data/${cls}/test-00.jsonl`; m.write(f, [...m.read(f).split('\n').filter(Boolean), ...recs.map((r) => JSON.stringify(r))].sort().map((l) => `${l}\n`).join('')); };
  const src = [{ id: 'source/test-dataset', loc: 'made-up' }];
  const more = { src, prov: { by: 'tests/fixture', v: 1 } };
  add('person', { id: 'person/test-closed', kind: 'person', label: 'Test Closed Person', flags: ['no-depiction'], rel: [['lived_in', 'place/test-town-beta']], ...more });
  add('event', { id: 'event/test-wells', kind: 'battle', label: 'Test Battle of the Wells', start: { y: 624 }, rel: [['occurred_at', 'place/test-town-beta'], ['had_participant', 'person/test-closed']], ...more });
  add('object', { id: 'object/test-wells', kind: 'painting', label: 'Test Garden Scene', start: { y: 1550 }, rel: [['depicts', 'event/test-wells'], ['found_at', 'place/test-town-beta']], ...more },
    { id: 'object/test-wells-part', kind: 'vessel', label: 'Test Part of a Scene', start: { y: 1550 }, rel: [['part_of', 'object/test-wells'], ['found_at', 'place/test-town-beta']], ...more });
  m.list((l) => { l.records[1]!.rel = [['depicts', 'object/test-wells-part', { s: 0 }]]; l.records[1]!.label = 'Test leaf, seen from the side'; delete l.records[1]!.desc; });
  m.ingest();
  assert.equal(m.record('media/test-cup'), undefined);
  assert.match(m.read('ingest/reports/held.md'), /`media\/test-cup`: not written: .*object\/test-wells-part, which is a part, a copy or another record of object\/test-wells, which shows event\/test-wells, in which person\/test-closed took part, who is never shown/);
});

// ── 2. The other edges ─────────────────────────────────────────────────────────────────────────────────────────────────
test('2: `part_of`, `same_as` and `example_of` lead on from an object or a work to another; `had_participant` and `same_as` to a closed person count like `depicts`', () => {
  for (const edge of ['part_of', 'same_as', 'example_of']) {
    const whole = rec('object/b', { kind: 'vessel', ...edges(['depicts', 'person/closed']) });
    const recs = [closed, whole, rec('object/a', { kind: 'vessel', ...edges([edge, 'object/b']), img: ['media/r'] }), pic()];
    assert.deepEqual([state(recs), verdict(recs).owes], ['never', 'prophet-depiction'], edge);
    assert.equal(pictureRule(recs).card(recs[2]!), undefined, edge);
    assert.equal(state(recs, { looks: [look('no-figure', two)] }), 'shown', edge);
    // Through two of them, to a work, and what waits goes along.
    assert.equal(state([closed, whole, rec('work/c', { kind: 'book', ...edges([edge, 'object/b']) }), rec('object/a', { kind: 'vessel', ...edges([edge, 'work/c']) }), pic(ofPicture)]), 'never', edge);
    assert.equal(state([closed, rec('object/b', { kind: 'book', ...edges(['about', 'person/closed']) }), rec('object/a', { kind: 'vessel', ...edges([edge, 'object/b']) }), pic(ofPicture)]), 'waiting', edge);
    // The names along these edges are read too.
    assert.equal(state([rec('event/e', { kind: 'battle', label: 'Battle of Badr' }), rec('object/b', { kind: 'vessel', ...edges(['depicts', 'event/e']) }), rec('object/a', { kind: 'vessel', ...edges([edge, 'object/b']) }), pic(ofPicture)]), 'never', edge);
    // A circle ends, with and without a closed record.
    const circle = (...more: [string, string][]) => [closed, rec('object/a', { kind: 'vessel', ...edges([edge, 'object/b']) }), rec('object/b', { kind: 'vessel', ...edges([edge, 'object/a'], ...more) }), pic(ofPicture)];
    assert.equal(state(circle()), 'shown', edge);
    assert.equal(state(circle(['depicts', 'person/closed'])), 'never', edge);
    // A town that is a part of a province leads nowhere.
    assert.equal(state([closed, rec('place/b', edges(['depicts', 'person/closed'])), rec('place/a', edges([edge, 'place/b'])), pic(edges(['depicts', 'place/a']))]), 'shown', edge);
  }
  // `same_as` holds from both sides.
  assert.equal(state([closed, rec('object/b', { kind: 'vessel', ...edges(['depicts', 'person/closed'], ['same_as', 'object/a']) }), rec('object/a', { kind: 'vessel' }), pic(ofPicture)]), 'never');
  for (const edge of ['had_participant', 'same_as']) for (const id of ['object/a', 'work/a']) {
    const recs = [closed, rec(id, { kind: 'vessel', ...edges([edge, 'person/closed']) }), pic(edges(['depicts', id]))];
    assert.deepEqual([state(recs), verdict(recs).owes], ['never', 'prophet-depiction'], `${id} ${edge}`);
  }
});

test('2: an object or a work that shows a monument which shows a closed record waits for one reader', () => {
  for (const edge of ['depicts', 'features']) {
    const recs = [closed, rec('monument/m', edges([edge, 'person/closed'])), rec('object/a', { kind: 'painting', ...edges(['depicts', 'monument/m']) }), pic(ofPicture)];
    assert.equal(state(recs), 'waiting');
    assert.match(verdict(recs).says, /object\/a, which shows monument\/m, which shows person\/closed, who is never shown: it waits for a look/);
    assert.equal(state(recs, { looks: [look('no-figure')] }), 'shown');
  }
});

// ── 3. The exemption, turned round ─────────────────────────────────────────────────────────────────────────────────────
const fact = (k: string, v: string) => ({ k, v, s: 0 });
type Facts = [string, string][];
const thing = (facts: Facts, more: Partial<Rec> = {}) => rec('object/o', { kind: 'artefact', label: 'Test object', start: { y: 1948 }, facts: facts.map(([k, v]) => fact(k, v)), ...more } as Partial<Rec>);
const own = (more: Partial<Rec> = {}) => pic({ kind: 'photograph', label: 'Test object', start: { y: 2015 }, prov: holder, ...edges(['depicts', 'object/o']), ...more });
const waits = (o: One, why: string, ...more: One[]) => assert.deepEqual([verdict([o, ...more, own()]).state, verdict([o, ...more, own()]).why], ['waiting', 'photograph'], why);

test('3: the exemption holds only for a material or a type of thing that is never a photograph', () => {
  for (const words of ['Ceramic', 'Earthenware', 'Stone', 'Marble', 'Bronze', 'Brass', 'Copper alloy', 'Gold', 'Iron', 'Steel', 'Wood, carved', 'Ivory', 'Wool', 'Silk', 'Cotton, printed', 'Leather', 'Terracotta', 'Stonepaste', 'Clay, painted',
    'aardewerk', 'steen', 'marmer', 'brons', 'messing', 'goud', 'ijzer', 'hout', 'ivoor', 'wol', 'zijde', 'katoen', 'leer', 'Keramik', 'Ton', 'Stein', 'Holz', 'Elfenbein', 'Eisen', 'Stahl', 'Wolle', 'Seide', 'Leder', 'Kupfer', 'Messing'])
    for (const start of [{ y: 1948 }, { y: 900 }, undefined]) assert.equal(state([thing([['medium', words]], { start }), own()]), 'shown', `${words} ${start?.y}`);
  for (const words of ['Coins', 'Tiles', 'Bricks', 'Jewellery', 'Jewelry', 'Arms and Armor', 'Seals', 'Textiles', 'munten', 'Münze', 'Siegel', 'Ceramics', 'Metalwork']) assert.equal(state([thing([['classification', words]]), own()]), 'shown', words);
  // Silver, platinum and glass are of a photograph as often as of a thing: they count where the kind or a word says which thing.
  for (const words of ['Silver', 'Zilver', 'Silber', 'Platinum', 'Glass', 'glas']) {
    waits(thing([['medium', words]], { kind: 'print' }), words);
    waits(thing([['medium', words]]), words);
    assert.equal(state([thing([['medium', words]], { kind: 'vessel' }), own()]), 'shown', words);
    assert.equal(state([thing([['medium', words], ['object name', 'Bowl']]), own()]), 'shown', words);
  }
  for (const words of ['Copper, silver', 'Silver on copper', 'Glass, leather, velvet', 'Glas, hout']) waits(thing([['medium', words]]), words);
  // No material, an empty word, and the words of the review.
  waits(thing([]), 'no fact'); waits(thing([['object name', 'Bowl']]), 'the object name alone');
  for (const words of [' ', 'Unknown', 'n/a', 'Paper', 'Parchment', 'Mixed media', 'Plastic', 'Paper, wood', 'Gold on paper', 'Ink on paper', 'Printed paper', 'papier', 'Pergament', 'karton', 'Offset lithograph', 'Wood engraving', 'Kupferstich', 'Steindruck', 'Holzschnitt', 'houtsnede',
    'Polaroid', 'Kodachrome', 'Inkjet print', 'Digital print', 'Digital image', 'Video', 'C-type print', 'Printing-out paper print', 'Aristotype', 'Opalotype', 'Rotogravure', 'Lichtbild', 'X-ray', 'Microfilm', 'Giclée', 'Screenprint', 'Halftone',
    'Silvered copper plate', 'Japanned iron', 'Gold-toned print', 'Aufnahme', 'Radiograph', 'Facsimile']) for (const start of [{ y: 1948 }, undefined]) for (const k of ['medium', 'classification']) waits(thing([[k, words]], { start }), `${k}: ${words}`);
  for (const words of ['Newspapers', 'Magazines', 'Posters', 'Scrapbooks', 'Books', 'Albums', 'kranten', 'Zeitungen', 'tijdschrift', 'affiche', 'Plakat', 'boek', 'Buch']) waits(thing([['classification', words], ['medium', 'Paper, leather']]), words);
  for (const kind of ['poster', 'book', 'print', 'document', 'banknote', 'stamp', 'newspaper', 'photograph', 'postcard', 'album']) waits(thing([['medium', 'Wood']], { kind }), `the kind ${kind}`);
});

test('3: a word for a photograph anywhere in the words of the object or in the title of the picture ends it', () => {
  const bowl: Facts = [['medium', 'Bronze']];
  assert.equal(state([thing(bowl), own()]), 'shown');
  waits(thing([['medium', 'Paper']], { label: 'Photograph of the gate, 1948' }), 'the label of the review');
  waits(thing(bowl, { label: 'Photograph of the gate, 1948' }), 'label');
  waits(thing(bowl, { desc: 'A photograph taken by a soldier.' } as Partial<Rec>), 'description');
  waits(thing(bowl, { names: [{ t: 'Foto van de poort', lang: 'nl', s: 0 }] } as Partial<Rec>), 'another name');
  waits(thing([...bowl, ['object name', 'Contact sheet']]), 'object name');
  waits(thing([...bowl, ['technique', 'Fotografie']]), 'technique');
  for (const label of ['Photograph of soldiers at the gate', 'Negativ, 1948', 'صورة فوتوغرافية']) assert.equal(state([thing(bowl), own({ label })]), 'waiting', label);
});

test('3: a part of an album never has it; an older thing on paper keeps it', () => {
  const page = (more: Partial<Rec> = {}) => thing([['medium', 'Silk']], { ...edges(['part_of', 'object/al']), ...more });
  waits(page(), 'a part of an album', rec('object/al', { kind: 'album' }));
  waits(page(), 'an album by its name', rec('object/al', { kind: 'artefact', label: 'Scrapbook of the garrison' }));
  waits(page(), 'a part of a part', rec('object/al', { kind: 'artefact', ...edges(['part_of', 'work/al']) }), rec('work/al', { kind: 'album' }));
  waits(page(), 'a whole that the museum does not hold');
  assert.equal(state([page(), rec('object/al', { kind: 'carpet', label: 'Test carpet' }), own()]), 'shown');
  assert.equal(state([page({ start: { y: 1650 } }), rec('object/al', { kind: 'album' }), own()]), 'shown');
  for (const words of ['Ink and gold on paper', 'Parchment', 'papier', 'Pergament', 'Ink on paper']) {
    assert.equal(state([thing([['medium', words]], { start: { y: 1650 } }), own()]), 'shown', words);
    assert.equal(state([thing([['medium', words]], { start: { y: 1839 } }), own()]), 'shown', words);
    waits(thing([['medium', words]], { start: { y: 1840 } }), `${words}, 1840`);
    waits(thing([['medium', words]], { start: { y: 1650 }, end: { y: 1850 } }), `${words}, 1650 to 1850`);
  }
  // Without a word for what it is, and with a word for a photograph, the age opens nothing.
  waits(thing([['medium', 'Unknown']], { start: { y: 1650 } }), 'Unknown');
  waits(thing([['classification', 'Photographs']], { start: { y: 1650 } }), 'Photographs');
});

// ── 4. False alarms ────────────────────────────────────────────────────────────────────────────────────────────────────
const asks = (label: string) => candidates({ label } as Rec).some((c) => c.flag === 'human-remains');
test('4: the words for human remains are whole words with a closed list of endings', () => {
  for (const title of ['Surah An-Naas', 'Naas suresi, hat levhası', 'Surah An-Naas, panel', 'متحف ميت رهينة', 'ميت غمر، محطة القطار', 'میت غمر شہر', 'تمثال من ميت رهينة', 'نعشق البحر', 'İnsan dışı canlılar sergisi', 'Insan dışı figür', 'İNSAN DIŞI',
    'جسد البناء الحجري', 'البحر الميت', 'ساحل البحر الميت', 'شرفات القصر', 'شرفات', 'غرفات', 'تصرفات', 'نماز جنازه در مسجد', 'نماز جنازہ', 'صلاة الجنازة', 'مسجد الجنائز', 'Salat Jenazah', 'Tengkorakan', 'Jasadina', 'Mayatinggi', 'اسکلتون', 'Mumyacı', 'Cesetsizlik', 'Bukit Tengkorak, Sabah']) assert.equal(asks(title), false, title);
  // What was found before, and is true, is still found.
  for (const title of ['Mumya', 'Mumyalar', 'Mumyası', 'Mısır mumyaları', 'Mumyalanmış beden', 'İnsan iskeleti', 'İskeletler', 'Kafatası', 'Kafatasları', 'Kuru kafalar', 'Ceset', 'Cesetler', 'Cesedi', 'Şehidin naaşı', 'Naaş', 'Naaşlar', 'NAAŞI', 'Naaşa', 'Naaşlarının', 'Sehidin naasi', 'Mumyalaştırılmış beden', 'İskeletlerinin', 'Cesedinin', 'Kafatasından', 'Bu bir mumyadır', 'Kadavra', 'Kesik başlar', 'İnsan kemikleri', 'İnsan dişi', 'İnsan dişleri', 'İnsan saçı', 'İnsan derisi',
    'Mumi', 'Tengkorak manusia', 'Tengkoraknya', 'Kerangka manusia', 'Jenazah', 'Jenazahnya', 'Mayat', 'Jasad', 'Jasadnya', 'Tulang belulang',
    'مومیایی', 'مومیایی‌ها', 'مومیایی‌های مصر', 'اسکلت انسان', 'اسکلت‌ها', 'اسکلتی در گور', 'جمجمه', 'جمجمه‌ها', 'جمجمه‌های انسان', 'جسد', 'جسدها', 'جسدی در گور', 'جسد پادشاه', 'جسد الملك', 'جسده', 'نعشه', 'اسکلت‌هایی', 'استخوان انسانان', 'جسدهایشان', 'جمجمه‌ای', 'اجساد', 'نعش', 'نعش‌ها', 'نعش شاه', 'جنازه شاه', 'جنازه‌ها', 'حمل جنازه', 'لاشه', 'دندان انسان', 'پوست انسان',
    'ممی', 'لاش', 'لاشیں', 'میتیں', 'شاہ کی میت', 'غسل میت', 'رجل ميت', 'الميت المسجى', 'کھوپڑی', 'کھوپڑیاں', 'کھوپڑیوں', 'انسانی ہڈیاں', 'انسانی ڈھانچہ', 'انسانی ڈھانچے',
    'مومياء', 'المومياء', 'مومياوات', 'جمجمة', 'الجمجمة', 'هيكل عظمي', 'رفات', 'رفات الملك', 'رفاته', 'الرفات', 'نقل رفات']) assert.ok(asks(title), title);
});

test('4: the same mistakes in the words of the modern dead', () => {
  for (const title of ['Surah An-Naas', 'Naas suresi, hat levhası', 'متحف ميت رهينة', 'ميت غمر، محطة القطار', 'میت غمر شہر', 'جسد البناء الحجري', 'نعشق البحر', 'نماز جنازه در مسجد', 'نماز جنازہ', 'صلاة الجنازة', 'مسجد الجنائز', 'Cenaze namazı', 'Salat jenazah', 'Funeral prayer', 'Funeral prayers in the mosque']) assert.equal(modernDeadWord(title), undefined, title);
  assert.equal(modernDeadWord('ساحل البحر الميت'), undefined);
  for (const title of ['Şehidin naaşı', 'Naaş', 'Naaşlar', 'NAAŞLARI', 'Askerin naaşı', 'میت', 'شہید کی میت', 'ایک میت', 'میت کا جلوس', 'رجل ميت', 'الميت المسجى', 'طفل ميت', 'جسد', 'جسد القتيل', 'جسد طفل', 'نعش', 'نعش الشهيد', 'جنازة', 'جنازة الشهيد', 'تشییع جنازه', 'جنازه', 'جنازه‌ها',
    'Cenaze', 'Cenazeler', 'Cenaze töreni', 'Şehit cenaze namazı', 'Jenazah', 'Jenazah korban', 'Funeral', 'Funeral of the victims', 'Funeral prayer for the martyrs', 'نماز جنازه شهدا', 'صلاة الجنازة على الشهداء']) assert.ok(modernDeadWord(title), title);
});

test('4: the check says how a word that was caught wrongly is cleared, and the line that it gives does it', () => {
  const recs = [rec('object/o', { kind: 'vessel', label: 'Mumi, a cup', img: ['media/r'] }), pic()];
  const said = pictureRule(recs).faults.find((f) => f.id === 'object/o')!.message;
  assert.match(said, /object\/o should carry the flag human-remains: the word "mumi" stands in its title/);
  assert.match(said, /under "clear" of schema\/media-review\/<source>\.json/);
  const line = JSON.parse(/\{ "id": .*\}\s*$/.exec(said)![0]) as Record<string, unknown>;
  assert.deepEqual([line.id, line.flag, Object.keys(line).sort()], ['object/o', 'human-remains', ['date', 'flag', 'id', 'reader', 'saw', 'second', 'why']]);
  const written = { ...line, list: 'clear', file: 'test.json', why: two.reason, reader: 'First Test Reader, reader A', date: DAY, saw: SHA, second: two.second };
  const got = clearLines({ entries: [written], seen: new Map(), fileOf: () => 'test.json' } as unknown as MediaReview, recs as Rec[], { lines: [{ k: 'test/r-400.avif', h: SHA, n: 1, p: 'p' }] } as never);
  assert.deepEqual(got.faults, []);
  assert.ok(pictureRule(recs).of('media/r').state !== 'shown');
  assert.equal(state(recs, { clearedFlags: got.sound }), 'shown');
});

test('4: a picture that is called only "الخضر" waits; with a word of honour he is never shown', () => {
  for (const label of ['الخضر', 'خضر']) assert.equal(state([pic({ label })]), 'waiting', label);
  for (const label of ['الخضر عليه السلام', 'سيدنا الخضر', 'النبي الخضر', 'حضرت خضر', 'Al-Khidr', 'Hızır']) assert.equal(state([pic({ label })]), 'never', label);
});

// ── 5. Refusals, and a list that cannot be read ────────────────────────────────────────────────────────────────────────
test('5: every answer that begins with "refus" refuses', () => {
  const line = (more: object) => ({ id: 'media/r', reader: 'First Test Reader, reader A', date: DAY, saw: SHA, ...more });
  for (const answer of ['refuse', 'refused', 'refuse.', 'REFUSE - figure', ' Refusal', '"refuse"', 'refusé', '- refuse', ['no-figure', 'Refused!']]) {
    const got = parseLooks(JSON.stringify({ v: 1, reviewed: [line({ answer })] }));
    assert.deepEqual([state([pic()], { looks: got.looks }), got.unreadable], ['never', []], JSON.stringify(answer));
    if (answer !== 'refuse') assert.ok(got.problems.length, JSON.stringify(answer));
  }
  assert.equal(parseLooks(JSON.stringify({ v: 1, reviewed: [line({ answer: 'no-figure' })] })).looks[0]!.answer[0], 'no-figure');
});

test('5: a list that cannot be read, and a line without a readable answer, stop every tool that lets a picture out; they never count as "no looks"', () => {
  const good = { id: 'media/r', reader: 'First Test Reader, reader A', date: DAY, answer: 'no-figure', saw: SHA };
  const list = (...lines: unknown[]) => JSON.stringify({ v: 1, reviewed: lines });
  const bad: Record<string, string> = {
    'a comma too many': list(good).replace(']}', ',]}'), 'an empty file': '', 'no list': '{"v":1}', 'another version': JSON.stringify({ v: 2, reviewed: [good] }), 'a bare list': JSON.stringify([good]),
    'no answer': list({ ...good, answer: undefined }), 'another key': list({ ...good, answer: undefined, answers: ['refuse'] }), 'a word that is no answer': list({ ...good, answer: 'maybe' }), 'a list with such a word': list({ ...good, answer: ['no-figure', 'maybe'] }),
    'an object': list({ ...good, answer: { a: 'refuse' } }), 'an empty list': list({ ...good, answer: [] }), 'no id': list({ ...good, id: undefined }), 'an id of another class': list({ ...good, id: 'Media/r' }), 'null': list(null), 'a text': list('media/r'),
  };
  for (const [name, text] of Object.entries(bad)) {
    const got = parseLooks(text);
    assert.ok(got.unreadable.length && got.problems.length, name);
    assert.throws(() => mustRead(got), /content\/reviews\/media\.json cannot be read: .*nothing is built, packed or uploaded/s, name);
    // A caller that goes on holds every picture back.
    const v = verdict([pic()], { looks: got.looks, unreadable: got.unreadable });
    assert.deepEqual([v.state, v.make], ['waiting', false], name);
  }
  for (const text of [undefined, list(), list(good), list({ ...good, date: 'yesterday' }), list({ ...good, answer: 'refused' }), list({ ...good, answer: undefined, ...two })]) assert.deepEqual(parseLooks(text).unreadable, [], text);
  // Every tool that lets a picture out asks.
  for (const file of ['site/lib/store.ts', 'tools/deploy/lib/uploadable.ts', 'tools/media/pack.ts', 'tools/media/derive.ts', 'tools/media/hidden-files.ts', 'tools/ingest/lib/gate.ts']) assert.match(readFileSync(join(ENGINE, file), 'utf8'), /mustRead\(/, file);
});

// ── 6. Spellings ───────────────────────────────────────────────────────────────────────────────────────────────────────
test('6: other spellings of the listed Companions: a first name waits, a whole name is never shown', () => {
  const names = engineLists().names;
  const wide = ['Zubair', 'Zübeyir', 'Abu Ubaida', 'Ebu Ubeyde', 'ابوعبیده', 'Sumayyah', 'Sümeyye', 'سمية', 'سمیہ', 'Halid', 'Khaled', 'Zeyd', 'Thalhah', 'Mus’ab', 'Muaz', 'Huzeyfe', 'Selman', 'Enes', 'Üsame', 'Rukiye', 'Safiye', 'Zubayr', 'The Chosen One in the cave'];
  for (const label of wide) {
    const v = verdict([pic({ label })]);
    assert.equal(v.state, 'waiting', `${label}: ${v.says}`);
    assert.equal(narrowNet(pic({ label }) as Rec, [], names), undefined, label);
  }
  const narrow = ['Abu Dharr', 'Abu Zar', 'Abu Dzar', 'Ebu Zer', 'أبو ذر', 'ابوذر', 'Abu Dharr al-Ghifari', 'Abu Dzar al-Ghifari', 'Abuzar Ghaffari', 'Halid bin Velid', 'Hâlid b. Velîd', 'Khaled ibn al-Waleed', 'Zubair bin al-Awwam', 'Zübeyr bin Avvam', 'Abu Ubaidah bin al-Jarrah', 'Ebu Ubeyde bin Cerrah',
    'Sa’ad bin Abi Waqqash', 'Sad bin Ebi Vakkas', 'Muadz bin Jabal', 'Muaz bin Cebel', 'Hudzaifah bin al-Yaman', 'Thalhah bin Ubaidillah', 'Selman-ı Farisi', 'Salman Al Farisi', 'Bilal-i Habeşi', 'Mush’ab bin Umair', 'Musab bin Umeyr', 'Utsman bin Affan', 'Osman bin Affan', 'Ömer bin Hattab',
    'Abdurrahman bin Auf', 'Abdurrahman bin Avf', 'Ebu Hureyre', 'Ebu Eyyub el-Ensari', 'Cafer bin Ebu Talib', 'Ja’far bin Abi Thalib', 'Abdullah bin Mes’ud', 'Usamah bin Zaid', 'Üsame bin Zeyd', 'Sumayyah binti Khayyat', 'Khadijah binti Khuwailid', 'خالد بن ولید', 'عبدالرحمن بن عوف', 'ابوہریرہ', 'ابوعبیدہ بن الجراح', 'طلحہ بن عبیداللہ', 'سعد بن ابی وقاص'];
  for (const label of narrow) {
    const v = verdict([pic({ label })]);
    assert.deepEqual([v.state, v.owes], ['never', 'prophet-depiction'], `${label}: ${v.says}`);
  }
  // Harmless names beside them.
  for (const label of ['Abu Dhabi, the harbour', 'Zubarah fort', 'Village of Ebüzziya', 'Khaldiya street', 'The Sad Hour of Dusk'.replace('Sad', 'sad'), 'Zanzibar', 'Selimiye', 'Anasazi pottery', 'Halide', 'Tale of a town']) assert.equal(state([pic({ label })]), 'shown', label);
  assert.equal(narrowNet(pic({ label: 'Abu Hassan the merchant' }) as Rec, [], names), undefined);
  assert.equal(wideNet(pic({ label: 'View of the harbour' }) as Rec, [], names), undefined);
  // Every spelling of the table leads to a word that stands in the list.
  const words = new Set([...names.byName.keys()].flatMap((k) => k.split(' ')));
  for (const [word, forms] of Object.entries(SPELLINGS)) { for (const w of word.split(' ')) assert.ok(words.has(w), `${word} stands in no name of the list`); for (const f of forms) assert.ok(!words.has(f), `${f} stands in the list itself`); }
});

test('6: a person record whose whole name is another spelling of a listed Companion is closed; a later bearer of the name is not', () => {
  const person = (label: string, more: Partial<Rec> = {}) => pictureRule([rec('person/p', { label, ...more })]).closed('person/p');
  assert.ok(person('Halid bin Velid'));
  assert.ok(person('Zubair bin al-Awwam', { end: { y: 656 } }));
  assert.equal(person('Halid bin Velid', { start: { y: 1910 } }), undefined);
  assert.equal(person('Sümeyye'), undefined);
  assert.equal(person('Halid'), undefined);
});

// ── 7. A picture without an author ─────────────────────────────────────────────────────────────────────────────────────
test('7: a picture whose record does not say who wrote it accepts no single reader, and no tool as a reader', () => {
  const cases: [string, Partial<Rec>][] = [['no-people', { kind: 'photograph', start: { y: 1950 } }], ['no-figure', { label: 'Khalid' }]];
  for (const [answer, more] of cases) {
    const bare = (by?: Rec['prov']) => pic({ ...more, prov: by });
    assert.equal(state([bare(prov)], { looks: [look(answer)] }), 'shown', answer);
    for (const none of [undefined, {} as Rec['prov'], { by: ' ', v: 1 }]) {
      assert.equal(state([bare(none)], { looks: [look(answer)] }), 'waiting', answer);
      assert.match(verdict([bare(none)], { looks: [look(answer)] }).says, /its record does not say who wrote it \(prov\), so two readers are asked/);
      assert.equal(state([bare(none)], { looks: [look(answer, two)] }), 'shown', answer);
      assert.equal(state([bare(none)], { looks: [look(answer, { ...two, reader: 'ingest/commons-wikimedia-commons' })] }), 'waiting', 'a tool');
    }
  }
});

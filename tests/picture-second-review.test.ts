// The findings of the second review of the rule of the pictures (tools/safety/pictures/), each on a handful of made-up records. The numbers are those of
// the decisions on that review. tests/picture-museum.test.ts tries the first one on a museum with the commands.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import { linkPictures, type Picture, type Target } from '../tools/ingest/lib/pictures.ts';
import type { Rec } from '../tools/ingest/lib/types.ts';
import { filesToList } from '../tools/media/hidden-files.ts';
import { namer, openRecord, uploadRule, withheldOf } from '../tools/media/lib/withheld.ts';
import { PROTECTIVE_FLAGS } from '../tools/safety/pictures/closed.ts';
import { lockFaults, lockOf, publishedLock, type FlagsLock } from '../tools/safety/pictures/flags-lock.ts';
import type { FlagLine, Look } from '../tools/safety/pictures/lines.ts';
import { narrowNet } from '../tools/safety/pictures/nets.ts';
import { parseLooks } from '../tools/safety/pictures/read.ts';
import { engineLists, isPhotograph, NEVER_A_PHOTOGRAPH, pictureRule, type Context, type One } from '../tools/safety/pictures/rule.ts';
import { candidates, REMAINS_WORDS } from '../tools/safety/pictures/word-flags.ts';
import { ENGINE } from './lib/ingest-museum.ts';

const DAY = '2026-12-26';
const SHA = 'a'.repeat(64);
const prov = { by: 'ingest/commons-wikimedia-commons', v: 1 };
const holder = { by: 'ingest/objects-test', v: 1 };
const rec = (id: string, more: Partial<Rec> = {}): One => ({ id, kind: id.slice(0, id.indexOf('/')), label: `The ${id}`, prov, ...more }) as One;
/** A drawing of 1550 with a plain title: nothing but its edges can hold it back. */
const pic = (more: Partial<Rec> = {}, id = 'media/r'): One => rec(id, { kind: 'drawing', label: 'Leaf 7', start: { y: 1550 }, file: { base: `test/${id.slice(6)}`, w: [400], fmt: 'avif' }, lic: 'cc0', ...more } as Partial<Rec>);
const look = (answer: Look['answer'][number], more: Partial<Look> = {}): Look => ({ id: 'media/r', reader: 'First Test Reader, reader A', date: DAY, answer: [answer], saw: [SHA], ...more });
const two = { reason: 'Made up: the leaf shows a garden with a pavilion and no person at all.', second: { reader: 'Second Test Reader, reader B', date: DAY } };
const verdict = (recs: One[], ctx: Context = {}) => pictureRule(recs, ctx).of('media/r');
const state = (recs: One[], ctx: Context = {}): string => verdict(recs, ctx).state;
const edges = (...rel: [string, string][]) => ({ rel }) as unknown as Partial<Rec>;
const closed = rec('person/closed', { label: 'Test Closed Person', flags: ['no-depiction'] });

// ── 1. What the object or the work shows ───────────────────────────────────────────────────────────────────────────────
test('1: a picture of an object or a work that depicts or features a closed record is never shown, by the edge of the picture and by `img`, and the record has no card', () => {
  for (const [id, kind] of [['object/scene', 'painting'], ['work/scene', 'film'], ['event/scene', 'battle'], ['topic/scene', 'topic']] as const) for (const edge of ['depicts', 'features']) for (const by of ['depicts', 'img']) {
    const scene = rec(id, { kind, ...edges([edge, 'person/closed']), ...(by === 'img' ? { img: ['media/r'] } : {}) });
    const recs = [closed, scene, pic(by === 'depicts' ? edges(['depicts', id]) : {})];
    const rule = pictureRule(recs);
    const v = rule.of('media/r');
    assert.deepEqual([v.state, v.owes, v.make], ['never', 'prophet-depiction', false], `${id} ${edge} ${by}`);
    assert.match(v.says, new RegExp(`it is a picture of ${id}, which shows person/closed, who is never shown`));
    assert.equal(rule.card({ ...scene, img: ['media/r'] }), undefined, `${id} has no card`);
    assert.equal(rule.unflagged, 1);
    // The check `depiction` reports the faults of the rule, and the upload asks the rule.
    assert.match(rule.faults.map((f) => f.message).join('\n'), new RegExp(`media/r should carry the flag prophet-depiction: it is a picture of ${id}, which shows person/closed`));
    assert.match(uploadRule(recs, { cc0: { copy: true } }, rule)('test/r-400.avif')!, /which shows person\/closed/);
  }
});

test('1: closed by the flag of an object, by a list of the engine or by the membership of a person: each closes what shows it', () => {
  const group = rec('group/test-sahaba', { label: 'Companions of the Prophet' });
  const member = rec('person/member', { label: 'Test Member', ...edges(['member_of', 'group/test-sahaba']) });
  assert.equal(state([group, member, rec('object/a', edges(['depicts', 'person/member'])), pic(edges(['depicts', 'object/a']))]), 'never', 'membership');
  assert.equal(state([rec('object/leaf', { flags: ['prophet-depiction'] }), rec('work/book', { ...edges(['features', 'object/leaf']), img: ['media/r'] }), pic()]), 'never', 'the flag of an object');
  assert.equal(state([rec('person/free'), rec('object/a', edges(['depicts', 'person/free'])), pic(edges(['depicts', 'object/a']))]), 'shown', 'nobody is closed');
});

test('1: the two edges are followed through objects and works to the end, and a circle ends', () => {
  const chain = [closed, rec('object/c', edges(['features', 'person/closed'])), rec('work/b', edges(['depicts', 'object/c'])), rec('object/a', { ...edges(['features', 'work/b']), img: ['media/r'] })];
  assert.equal(state([...chain, pic()]), 'never');
  assert.match(verdict([...chain, pic()]).says, /object\/a, which shows work\/b, which shows object\/c, which shows person\/closed, who is never shown/);
  assert.equal(pictureRule([...chain, pic()]).card(chain[3]!), undefined);
  // A circle without a closed record, and one with it.
  const circle = (more: [string, string][]) => [closed, rec('object/a', edges(['depicts', 'work/b'], ...more)), rec('work/b', edges(['features', 'object/a'])), pic(edges(['depicts', 'work/b']))];
  assert.equal(state(circle([])), 'shown');
  assert.equal(state(circle([['depicts', 'person/closed']])), 'never');
  assert.equal(state([rec('object/a', edges(['depicts', 'object/a'])), pic(edges(['depicts', 'object/a']))]), 'shown', 'a record that shows itself');
  // An event on the way does not end the chain: a painting of a battle shows who fought in it (tests/picture-third-review.test.ts). A place does: a
  // picture of a town is no picture of what happened there.
  assert.equal(state([closed, rec('event/e', edges(['features', 'person/closed'])), rec('object/a', edges(['depicts', 'event/e'])), pic(edges(['depicts', 'object/a']))]), 'never');
  assert.equal(state([closed, rec('place/e', edges(['features', 'person/closed'])), rec('object/a', edges(['depicts', 'place/e'])), pic(edges(['depicts', 'object/a']))]), 'shown');
});

test('1: an edge `about` to a closed record makes the picture wait for one reader (no-figure)', () => {
  const book = (more: Partial<Rec> = {}) => rec('work/book', { kind: 'book', ...edges(['about', 'person/closed']), ...more });
  for (const recs of [[closed, book(), pic(edges(['depicts', 'work/book']))], [closed, book({ img: ['media/r'] }), pic()],
    [closed, rec('object/page', edges(['depicts', 'work/book'])), book(), pic(edges(['depicts', 'object/page']))]]) {
    const v = verdict(recs);
    assert.deepEqual([v.state, v.owes, v.make], ['waiting', undefined, false]);
    assert.match(v.says, /which is about person\/closed, who is never shown.*it waits for a look/);
    assert.equal(state(recs, { looks: [look('no-figure')] }), 'shown', 'one reader');
    assert.equal(state(recs, { looks: [look('no-people')] }), 'waiting', 'another answer');
    assert.deepEqual([pictureRule(recs).faults.length, pictureRule(recs).unflagged, pictureRule(recs).waiting], [0, 0, 1]);
  }
  // `depicts` weighs more than `about`.
  assert.equal(state([closed, rec('object/o', edges(['about', 'person/closed'], ['depicts', 'person/closed'])), pic(edges(['depicts', 'object/o']))], { looks: [look('no-figure')] }), 'never');
});

test('1: the look of two readers `no-figure` opens the picture of such an object, one reader does not, and the object still has no card', () => {
  const scene = rec('object/scene', { ...edges(['depicts', 'person/closed']), img: ['media/r'] });
  const recs = [closed, scene, pic()];
  assert.equal(state(recs, { looks: [look('no-figure')] }), 'never');
  assert.equal(state(recs, { looks: [look('no-people', two)] }), 'never');
  const rule = pictureRule(recs, { looks: [look('no-figure', two)] });
  assert.deepEqual([rule.of('media/r').state, rule.faults.length, rule.unflagged], ['shown', 0, 0]);
  assert.equal(rule.card(scene), undefined);
});

test('1: the edges of the picture itself: `features` counts like `depicts`, and `about` waits; the list of records that a story names is no such edge', () => {
  assert.equal(state([closed, pic(edges(['features', 'person/closed']))]), 'never');
  assert.equal(state([closed, pic(edges(['about', 'person/closed']))]), 'waiting');
  // The record of a story holds `features` for every record that it names, and the checks of data/ do not read it: no verdict rests on it.
  assert.equal(state([closed, { ...rec('story/walk', edges(['features', 'person/closed'])), img: ['media/r'] }, pic()]), 'shown');
});

// ── 2. A holder's picture of its own object ────────────────────────────────────────────────────────────────────────────
const fact = (k: string, v: string) => ({ k, v, s: 0 });
const cup = (facts: { k: string; v: string; s: number }[], more: Partial<Rec> = {}) => rec('object/cup', { kind: 'vessel', label: 'Test Cup', start: { y: 900 }, img: ['media/r'], facts, ...more } as Partial<Rec>);
const own = (more: Partial<Rec> = {}) => pic({ kind: 'photograph', start: undefined, label: 'Test Cup, the front', prov: holder, ...edges(['depicts', 'object/cup']), ...more });

test('2: the exemption reads the medium, the classification and the object name of the object, in the languages of the holders', () => {
  for (const words of ['Clay, painted', 'Keramik', 'aardewerk', 'Ink and gold on paper', 'Silver and niello', 'Woodblock print', 'Salt-glazed stoneware', 'Platinum', 'Cotton, printed', 'Zilver, gedreven', 'Druck auf Papier']) assert.equal(state([cup([fact('medium', words)]), own()]), 'shown', words);
  for (const [k, words] of [['classification', 'Photographs'], ['medium', 'Gelatin silver print'], ['medium', 'Albumen silver print from glass negative'], ['object name', 'Glass negative'], ['object name', 'Tintype'], ['object name', 'Cabinet card'],
    ['object name', 'Carte-de-visite'], ['object name', 'Postcard'], ['classification', 'Film'], ['object name', 'Photograph album'], ['object name', 'Lantern slide'], ['object name', 'Stereograph'], ['medium', 'Daguerreotype'],
    ['object name', 'foto'], ['object name', 'glasnegatief'], ['medium', 'gelatinezilverdruk'], ['object name', 'prentbriefkaart'], ['object name', 'Fotografie'], ['object name', 'Ansichtskarte'], ['object name', 'Glasnegativ'], ['object name', 'Diapositiv'],
    ['object name', 'Photographie'], ['medium', 'Tirage argentique'], ['object name', 'Carte postale'], ['medium', 'Woodburytype'], ['medium', 'Salzpapier'], ['object name', 'stereokaart'], ['technique', 'Albuminabzug']] as const) {
    for (const start of [{ y: 1948 }, { y: 1870 }]) {
      const v = verdict([cup([fact('medium', 'paper'), fact(k, words)], { kind: 'print', start }), own()]);
      assert.deepEqual([v.state, v.why], ['waiting', 'photograph'], `${k}: ${words}`);
    }
  }
});

test('2: without one of the three facts, and with a record that is no object and names the picture, the exemption does not hold', () => {
  assert.equal(state([cup([]), own()]), 'waiting', 'no fact');
  assert.equal(state([cup([fact('dimensions', '12 cm'), fact('medium', ' ')]), own()]), 'waiting', 'no fact of the three');
  const good = cup([fact('medium', 'Clay')]);
  assert.equal(state([good, own()]), 'shown');
  for (const id of ['person/p', 'place/p', 'work/p', 'event/p']) assert.equal(state([good, rec(id, { img: ['media/r'] }), own()]), 'waiting', id);
});

// ── 3. A refusal always closes ─────────────────────────────────────────────────────────────────────────────────────────
test('3: a line that refuses closes, whatever its fault is, and the fault is still reported', () => {
  const line = (more: object = {}) => ({ id: 'media/r', reader: 'First Test Reader, reader A', date: DAY, answer: 'refuse', saw: SHA, ...more });
  const ruled = (...lines: object[]) => { const got = parseLooks(JSON.stringify({ v: 1, reviewed: lines })); return { got, rule: pictureRule([pic(), pic({ rel: [] }, 'media/s')], { looks: got.looks, hashes: new Map([['test/r', [SHA]]]) }) }; };
  const good = { ...line({ answer: 'no-people' }) };
  for (const [what, ...lines] of [['a reason too short', line({ reason: 'Too short' })], ['no hash', line({ saw: undefined })], ['no day', line({ date: 'yesterday' })], ['no reader', line({ reader: undefined })], ['another answer beside it', line({ answer: ['refuse', 'no-people'] })],
    ['a capital', line({ answer: 'Refuse' })], ['the second line for the picture', good, line()], ['a second reader who is the first', line({ reason: two.reason, second: { reader: 'First Test Reader, reader A again', date: DAY } })]] as [string, ...object[]][]) {
    const { got, rule } = ruled(...lines);
    assert.equal(rule.of('media/r').state, 'never', what);
    assert.ok(got.problems.length > 0, `${what}: the fault is reported`);
  }
  // The faults that the rule finds: the importer as the reader, another file, one reason for two pictures.
  const own_ = ruled(line({ reader: `${prov.by}, reader A` }));
  assert.equal(own_.rule.of('media/r').state, 'never');
  assert.match(own_.rule.faults.map((f) => f.message).join('\n'), /is the importer of the record/);
  const other = ruled(line({ saw: 'b'.repeat(64) }));
  assert.equal(other.rule.of('media/r').state, 'never');
  assert.match(other.rule.faults.map((f) => f.message).join('\n'), /"saw" is the hash of no file/);
  const twins = ruled(line({ id: 'media/s', reason: two.reason }), line({ reason: two.reason }));
  assert.deepEqual([twins.rule.of('media/r').state, twins.rule.of('media/s').state], ['never', 'never']);
  assert.match(twins.rule.faults.map((f) => f.message).join('\n'), /"reason" is the same text/);
  // A fault still takes away the power to open.
  assert.equal(pictureRule([pic({ kind: 'photograph', start: { y: 1950 } })], { looks: parseLooks(JSON.stringify({ v: 1, reviewed: [line({ answer: 'no-people', date: 'yesterday' })] })).looks }).of('media/r').state, 'waiting');
});

// ── 4. The words for human remains ─────────────────────────────────────────────────────────────────────────────────────
test('4: human remains are found in Turkish, Persian, Urdu and Indonesian, and the harmless words that hold such a word pass', () => {
  const asks = (label: string) => candidates({ label } as Rec).some((c) => c.flag === 'human-remains');
  assert.deepEqual(Object.keys(REMAINS_WORDS).sort(), ['fa', 'id', 'tr', 'ur']);
  const REMAINS: Record<string, string[]> = {
    tr: ['Mumya', 'Mumya, Test Müzesi', 'Mısır mumyaları', 'İnsan iskeleti', 'İSKELET', 'Kafatası', 'Kesik başlar', 'İnsan kemikleri', 'Ceset'],
    id: ['Mumi', 'Mumi di museum', 'Tengkorak manusia', 'Kerangka manusia', 'Tulang belulang manusia', 'Jenazah', 'Mayat', 'Sisa-sisa manusia'],
    fa: ['مومیایی', 'مومیایی در موزه', 'مومیایی‌ها', 'اسکلت انسان', 'جمجمه', 'استخوان‌های انسان', 'بقایای انسانی', 'جسد'],
    ur: ['ممی', 'عجائب گھر میں ممی', 'ممیاں', 'انسانی ڈھانچہ', 'کھوپڑی', 'انسانی ہڈیاں', 'لاش', 'انسانی باقیات'],
  };
  for (const [lang, titles] of Object.entries(REMAINS)) for (const title of titles) {
    assert.ok(asks(title), `${lang}: "${title}"`);
    const v = verdict([pic({ kind: 'photograph', start: { y: 2015 }, label: title })], { looks: [look('no-people')] });
    assert.notEqual(v.state, 'shown', title);
  }
  for (const title of ['Eminönü İskelesi', 'İskele Meydanı', 'İskelede balıkçılar', 'Kemik saplı bıçak', 'Mümine Hatun Türbesi', 'Mum dolabı', 'Kerangka atap masjid', 'Rangka kapal', 'Tulang ikan', 'Mukmin', 'Mayatinggi', 'Kereta jenazah',
    'دیوار سنگ لاشه', 'لاشه سنگ', 'اسکلت فلزی پل', 'بنات نعش', 'مسجد جامع', 'تلاش', 'اہمیت', 'ممیز', 'حنوط شدہ پرندے', 'بحرالمیت', 'عمارت کا ڈھانچہ', 'مومن مسجد']) assert.equal(asks(title), false, title);
});

// ── 5. The names ───────────────────────────────────────────────────────────────────────────────────────────────────────
test('5: a picture of the kind `image` that is dated before 1900 is a work of art or shows one: a name of the lists makes it wait, with no word of art', () => {
  const image = (label: string, more: Partial<Rec> = {}) => pic({ kind: 'image', label, ...more });
  // Names that are common first names too: they wait, and are not refused.
  for (const title of ['Khalid', 'Zayd', 'Mustafa in Medina', 'Bilal Bey', 'بلال يؤذن', 'المصطفى في المدينة', 'رسم المصطفى في المدينة', 'Khidr and the king', 'Hızır ile padişah', 'Luth', 'Mostafa', 'Siti Fatimah di pasar', 'Siti Aisyah binti Ahmad']) {
    const v = verdict([image(title)]);
    assert.equal(v.state, 'waiting', `${title}: ${v.state} ${v.says}`);
    assert.equal(state([image(title)], { looks: [look('no-figure')] }), 'shown', title);
  }
  // The forms of honour name one person only.
  for (const title of ['Siti Khadijah', 'Siti Fatimah', 'Siti Aisyah', 'Sayyidah Fatimah', 'Khidr', 'Al-Khidr', 'النبي الخضر', 'Hızır', 'Nabi Khidir', 'Hazrat Khizr', 'Nabi Luth', 'الخضر في المركب']) assert.equal(state([image(title)]), 'never', title);
  // The date in a fact counts; a view without a name of the lists is shown as before; a photograph of 1890 says no word of art.
  assert.equal(state([image('Khalid', { start: undefined, facts: [fact('date', '1550')] } as Partial<Rec>)]), 'waiting');
  for (const title of ['View of the harbour', 'Test bridge', 'The old gate']) assert.equal(state([image(title)]), 'shown', title);
  assert.equal(state([image('Khalid', { kind: 'photograph', start: { y: 1890 } })]), 'shown');
  // The narrow net stays narrow: these are first names, a lute and a market of vegetables.
  // The word alone is a market, a village and vegetables too, so it waits for one look.
  assert.equal(state([image('الخضر')]), 'waiting');
  for (const title of ['الخضر', 'Mustafa', 'Khalid', 'Zayd', 'Portrait of Mustafa Pasha', 'Joueur de luth', 'Luth', 'سوق الخضر', 'Mosque of Sayyida Zaynab', 'Masjid Siti Khadijah', 'Khidr Bey']) assert.equal(narrowNet(image(title) as Rec, [], engineLists().names), undefined, title);
});

// ── 6. The kinds that can hold a photograph ────────────────────────────────────────────────────────────────────────────
test('6: a film, a plate, a slide and every other kind that can hold a photograph waits when it is dated 1900 or later, or not dated', () => {
  for (const kind of ['film', 'plate', 'slide', 'postcard', 'poster', 'print', 'album', 'negative', 'illustration', 'image']) for (const start of [{ y: 1900 }, { y: 1950 }, undefined]) {
    const v = verdict([pic({ kind, start })]);
    assert.deepEqual([v.state, v.why], ['waiting', 'photograph'], `${kind} ${start?.y}`);
    assert.equal(state([pic({ kind, start })], { looks: [look('people-alive-and-free')] }), 'shown', kind);
    assert.equal(isPhotograph({ kind, start: { y: 1850 } }), false, kind);
  }
  assert.equal(state([pic({ kind: 'plate' })]), 'shown', 'a plate of 1550');
  for (const kind of ['drawing', 'engraving', 'map', 'plan']) assert.ok(NEVER_A_PHOTOGRAPH.includes(kind), kind);
  for (const kind of NEVER_A_PHOTOGRAPH) for (const start of [{ y: 1950 }, undefined]) {
    assert.equal(isPhotograph({ kind, start }), false, kind);
    // A miniature is held by the narrow net for its kind alone, as before.
    assert.equal(state([pic({ kind, start })]), kind === 'miniature' ? 'never' : 'shown', kind);
  }
  for (const kind of ['photograph', 'film', 'plate', 'slide', 'image', 'print', 'postcard', 'album']) assert.equal(NEVER_A_PHOTOGRAPH.includes(kind), false, kind);
});

// ── 10. The linker asks the rule ───────────────────────────────────────────────────────────────────────────────────────
test('10: the linker links no picture that the rule never shows, whichever flag or record says so', () => {
  const p = (id: string, more: Partial<Picture> = {}): Picture => ({ id, titles: [`${id.slice(6)}.jpg`], categories: ['Test Town'], flags: [], pixels: 1000, ...more });
  const town: Target = { id: 'place/town', cls: 'place', label: 'Test Town', flags: [], p18: [], commonscat: 'Test Town' };
  const linked = (pictures: Picture[], targets: Target[] = [town], rule?: ReturnType<typeof pictureRule>) => linkPictures(pictures, targets, [], [], [], [], [], rule).links.map((l) => [l.id, ...l.img]);
  assert.deepEqual(linked([p('media/a', { flags: ['modern-dead'] }), p('media/b'), p('media/c', { flags: ['prophet-depiction'] })]), [['place/town', 'media/b']]);
  // The rule over the museum knows more than the flags: what the object of the picture shows, and what a reader refused.
  const rule = pictureRule([closed, rec('object/scene', edges(['depicts', 'person/closed'])), pic(edges(['depicts', 'object/scene']), 'media/a'), pic({}, 'media/b')]);
  assert.deepEqual(linked([p('media/a'), p('media/b')], [town], rule), [['place/town', 'media/b']]);
  // A record that the rule closes gets no picture, without the flag too.
  const event: Target = { id: 'event/e', cls: 'event', label: 'Test Event', flags: ['prophet-depiction'], p18: ['b.jpg'] };
  assert.deepEqual(linked([p('media/b', { categories: [] })], [event]), []);
});

// ── 12. The open data of human remains ─────────────────────────────────────────────────────────────────────────────────
test('12: the open data line of a veiled picture carries no base and no address of its files, and says that it stands behind a notice', () => {
  const mummy = rec('object/mummy', { kind: 'human-remains', label: 'Test Human Remains', start: { y: -900 }, flags: ['human-remains'], img: ['media/r'] });
  const m = pic({ label: 'Test picture of the find', flags: ['human-remains'], page: 'https://collection.example/7', ...edges(['depicts', 'object/mummy']),
    x: { set: 'test', base: 'test/r', original: 'pictures/r.tif', reviewed: { by: 'First Test Reader', at: DAY } }, src: [{ id: 'source/test', loc: '7', url: 'https://collection.example/files/7.jpg' }], facts: [fact('large file', 'https://collection.example/iiif/7/full.jpg?w=1'), fact('licence', 'CC0')] } as Partial<Rec>);
  const recs = [mummy, m];
  const withheld = withheldOf(recs);
  assert.equal(withheld.has('media/r'), false, 'the picture is veiled, and not withheld');
  const open = openRecord(m as { id: string }, withheld, namer(withheld, recs)) as Record<string, unknown>;
  const line = JSON.stringify(open);
  assert.doesNotMatch(line, /test\/r|r\.tif|7\.jpg|full\.jpg|"file"|"base"|"original"/);
  assert.match(String(open.notice), /human remains.*behind a notice/);
  assert.deepEqual([open.label, open.page, open.flags], ['Test picture of the find', 'https://collection.example/7', ['human-remains']]);
  assert.match(line, /"CC0"/);
  // Any other record stays as it is.
  assert.deepEqual(openRecord(mummy as { id: string }, withheld, namer(withheld, recs)), mummy);
});

// ── 13. The head ───────────────────────────────────────────────────────────────────────────────────────────────────────
test('13: the head of the rule names the tools that ask, and says why looking copies are made without asking', () => {
  const head = readFileSync(join(ENGINE, 'tools/safety/pictures/rule.ts'), 'utf8').split('\nimport ')[0]!;
  for (const words of ['derive.ts --all', 'av.ts', 'pack.ts', 'hidden-files.ts', 'looking copies', 'the linker']) assert.ok(head.includes(words), words);
  assert.doesNotMatch(head, /all ask this function and no other/);
});

// ── 14. The files that may not leave ───────────────────────────────────────────────────────────────────────────────────
test('14: the tool of the hidden files lists the pictures that the rule never shows, and those that wait apart from them', () => {
  const recs = [closed, rec('object/scene', edges(['depicts', 'person/closed'])), pic(edges(['depicts', 'object/scene']), 'media/commons-1'), pic({ flags: ['modern-dead'], file: undefined, x: { base: 'test/two' } } as Partial<Rec>, 'media/commons-2'),
    pic({ kind: 'photograph', start: { y: 1950 } }, 'media/met-3'), pic({}, 'media/commons-4'), pic({ flags: ['human-remains'], x: { reviewed: { by: 'First Test Reader', at: DAY } } } as Partial<Rec>, 'media/commons-5')];
  const got = filesToList(recs, pictureRule(recs, { humanRemains: 'none' }), [{ id: 'media/commons-9', list: 'drop' }, { id: 'media/commons-8', list: 'flag', flag: 'modern-dead' }, { id: 'media/commons-7', list: 'flag', flag: 'human-remains' }]);
  assert.deepEqual([...got.never].sort(), ['commons/8', 'commons/9', 'test/commons-1', 'test/commons-5', 'test/two']);
  assert.deepEqual([...got.waiting], ['test/met-3']);
});

// ── 15. The lock ───────────────────────────────────────────────────────────────────────────────────────────────────────
const flagLine = (id: string, flag: string, readers: string[]): FlagLine => ({ id, flag, readers: readers as [string, string], date: DAY, reason: 'Made up: two readers found in the sources that the flag was set by mistake.' });
const say = (lock: FlagsLock, recs: Parameters<typeof lockFaults>[1], lines: FlagLine[] = []) => lockFaults(lock, recs, lines).map((p) => p.message).join(' | ');

test('15: the lock holds `image-withheld`; a flag that is gone together with the id of its record needs a line that names the old id', () => {
  assert.ok(PROTECTIVE_FLAGS.includes('image-withheld'));
  const lock = lockOf([{ id: 'media/w', flags: ['image-withheld'], prov }, { id: 'media/a', flags: ['prophet-depiction'], prov }]);
  assert.deepEqual([lock.flags['image-withheld'], lock.flags['prophet-depiction']], [['media/w'], ['media/a']]);
  const a = { id: 'media/a', flags: ['prophet-depiction'], prov };
  assert.match(say(lock, [{ id: 'media/w', prov }, a]), /media\/w carried the protective flag image-withheld, and the flag is gone/);
  // The record has a new id, and the flag is lost on the way.
  const renamed = [{ id: 'media/w', flags: ['image-withheld'], prov }, { id: 'media/a-2', prov }];
  assert.match(say(lock, renamed), /media\/a carried the protective flag prophet-depiction, and no record has this id any more/);
  assert.equal(say(lock, renamed, [flagLine('media/a', 'prophet-depiction', ['First Test Reader', 'Second Test Reader'])]), '');
  assert.match(say(lock, renamed, [flagLine('media/w', 'image-withheld', ['First Test Reader', 'Second Test Reader'])]), /media\/a carried/, 'a line for another id');
});

test('15: a record without `prov` lets a protective flag go only by two readers who are two, and no tool is a reader', () => {
  const lock = lockOf([{ id: 'media/a', flags: ['prophet-depiction'] }]);
  const gone = [{ id: 'media/a' }];
  for (const readers of [['First Test Reader'], ['First Test Reader', 'First Test Reader, again'], ['ingest/objects-test', 'Second Test Reader'], ['First Test Reader', 'tools/ingest/wikidata.ts']]) assert.match(say(lock, gone, [flagLine('media/a', 'prophet-depiction', readers)]), /media\/a carried the protective flag/, readers.join());
  assert.equal(say(lock, gone, [flagLine('media/a', 'prophet-depiction', ['First Test Reader', 'Second Test Reader'])]), '');
});

test('15: a published lock that cannot be read is said, and fails in CI; a repository that never had one is no fault', (t: TestContext) => {
  const dir = mkdtempSync(join(tmpdir(), 'flags-lock-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const git = (...args: string[]) => execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@test.example', '-c', 'commit.gpgsign=false', ...args], { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  const read = (ci: boolean, base = 'origin/main') => publishedLock({ root: dir, base, named: base !== 'origin/main', ci });
  // No repository to publish from, and a repository without a remote: nothing was ever published.
  git('init', '-q');
  assert.deepEqual(read(true), {});
  // A remote whose main branch is not in this clone: nobody knows what it holds.
  git('remote', 'add', 'origin', dir);
  const away = read(false);
  assert.match(away.note!, /the published lock was not read.*origin\/main.*git fetch origin main:refs\/remotes\/origin\/main/);
  assert.equal(away.problem, undefined, 'at home it is said, and it is no fault');
  assert.match(read(true).problem!, /the published lock was not read/);
  assert.match(read(true, 'no-such-commit').problem!, /no-such-commit/);
  // A published version that never had a lock.
  writeFileSync(join(dir, 'a.txt'), 'a\n');
  git('add', '.'); git('commit', '-qm', 'one'); git('update-ref', 'refs/remotes/origin/main', 'HEAD');
  assert.deepEqual(read(true), {});
  // One that has it; one whose lock is broken; and one that had it and lost it.
  const publish = (text: string | undefined) => { mkdirSync(join(dir, 'schema'), { recursive: true }); const f = join(dir, 'schema/flags.lock.json'); if (text === undefined) rmSync(f); else writeFileSync(f, text); git('add', '-A'); git('commit', '-qm', 'next'); git('update-ref', 'refs/remotes/origin/main', 'HEAD'); };
  publish(JSON.stringify({ v: 1, about: '', flags: { contested: ['event/war'] } }));
  assert.deepEqual(read(true).lock!.flags, { contested: ['event/war'] });
  publish('not json');
  assert.match(read(true).problem!, /not JSON/);
  publish(undefined);
  assert.match(read(true).problem!, /had a lock.*and has none now/);
});

// ── 16. The words of the modern dead beside old remains ────────────────────────────────────────────────────────────────
test('16: a photograph with a word of the modern dead beside an old object is never shown, unless the object is human remains itself or the picture depicts a person who died before 1900', () => {
  const mark = { x: { reviewed: { by: 'First Test Reader', at: DAY } } } as Partial<Rec>;
  const lined: Context = { seen: new Map([['media/r', 'yes']]) };
  const shot = (more: Partial<Rec>) => pic({ kind: 'photograph', label: 'Bodies after the massacre', start: { y: 1948 }, flags: ['human-remains'], ...mark, ...more });
  const coin = rec('object/coin', { kind: 'coin', start: { y: 1200 } });
  const v = verdict([coin, shot(edges(['depicts', 'object/coin']))], lined);
  assert.deepEqual([v.state, v.why, v.owes], ['never', 'words', 'modern-dead']);
  // The word alone decides: the same picture with a plain title keeps its veil.
  assert.equal(state([coin, shot({ label: 'Test find in the trench', ...edges(['depicts', 'object/coin']) })], lined), 'veiled');
  const mummy = rec('object/mummy', { kind: 'human-remains', label: 'Test Human Remains', start: { y: -900 }, flags: ['human-remains'] });
  assert.equal(state([mummy, shot(edges(['depicts', 'object/mummy']))], lined), 'veiled');
  assert.equal(state([coin, mummy, shot(edges(['depicts', 'object/coin'], ['depicts', 'object/mummy']))], lined), 'veiled');
  const founder = rec('person/founder', { start: { y: 1640 }, end: { y: 1700 } });
  assert.equal(state([founder, shot(edges(['depicts', 'person/founder']))], lined), 'veiled');
  // The person only names the picture, and the picture does not say that it shows the person.
  assert.equal(state([{ ...founder, img: ['media/r'] }, shot({})], lined), 'never');
});

// ── 17. The closed groups ──────────────────────────────────────────────────────────────────────────────────────────────
test('17: a picture that depicts a closed group itself is never shown, whatever its label says', () => {
  for (const id of ['group/sahaba', 'group/muhajirun', 'group/ansar', 'group/ahl-al-bayt', 'group/mothers-of-the-believers']) {
    const group = rec(id, { label: 'Early believers' });
    const v = verdict([group, pic(edges(['depicts', id]))]);
    assert.deepEqual([v.state, v.owes], ['never', 'prophet-depiction'], id);
    assert.equal(state([group, pic(edges(['depicts', id]))], { looks: [look('no-figure', two)] }), 'shown');
    // The museum does not hold the group: its id says enough.
    assert.equal(state([pic(edges(['depicts', id]))]), 'never', `${id} without its record`);
    assert.equal(state([group, rec('object/o', edges(['depicts', id])), pic(edges(['depicts', 'object/o']))]), 'never', `an object that shows ${id}`);
    assert.equal(pictureRule([group, pic()]).card({ ...group, img: ['media/r'] }), undefined);
  }
  // A group with its id at islam.museum, and one that is closed by its name.
  assert.equal(state([rec('group/early', { label: 'Early believers', ext: { im: 'group/sahaba' } } as Partial<Rec>), pic(edges(['depicts', 'group/early']))]), 'never');
  assert.equal(state([rec('group/guild', { label: 'Guild of the Weavers' }), pic(edges(['depicts', 'group/guild']))]), 'shown');
});

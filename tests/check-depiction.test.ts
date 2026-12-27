// The second look of the check `depiction`: words in seven languages, and no flag's own data. Every person here is invented.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { holyWords, PROPHETS } from '../tools/check/depiction-words.ts';
import { clearLines, parseReviews, soundLines, unreviewed } from '../tools/check/depiction.ts';
import { reviewProblems } from '../tools/check/media-review.ts';
import { MediaReview } from '../tools/ingest/lib/media-review.ts';
import { loadMarks } from '../tools/ingest/lib/no-depiction.ts';
import { indexNames, loadNames } from '../tools/safety/never-shown/names.ts';
import { closedRecords } from '../tools/safety/pictures/closed.ts';
import type { Rec } from '../tools/ingest/lib/types.ts';
import { cardKey } from './lib/pictures.ts';
import { schema } from '../tools/lib/schema.ts';

const person = (more: Partial<Rec>): Rec => ({ id: 'person/zorbal', kind: 'person', label: 'Zorbal of Aldham', img: ['media/test-1'], src: [{ id: 'source/test' }], prov: { by: 'test', v: 1 }, ...more });
const media = (more: Partial<Rec>): Rec => ({ id: 'media/test-1', kind: 'image', label: 'A picture', src: [{ id: 'source/test' }], prov: { by: 'test', v: 1 }, ...more });
const caught = (r: Rec, cleared: string[] = [], reviewed: string[] = []) => unreviewed([r], new Set(cleared), new Set(reviewed)).length === 1;
const occupation = (v: string): Partial<Rec> => ({ facts: [{ k: 'occupation', v, s: 0 }] });

test('a person with a picture and a wording in any of the languages fails without the flag', () => {
  const cases: Partial<Rec>[] = [
    { desc: 'Sahabi' }, occupation('Sahabi'), occupation('companion'), { desc: 'companion of Prophet Muhammad' }, { desc: 'wife of the Prophet Muhammad' }, { desc: 'wife of Muhammad' }, { desc: 'a grandson of Muhammad, born in Aldham' },
    { desc: 'one of the Companions' }, { desc: 'Messenger of God' }, { desc: 'Mother of the Believers' }, { desc: 'of the Ahl al-Bayt' }, { desc: 'a son of Jacob and Leah' },
    // Turkish, Indonesian, Urdu, Persian, French, Arabic.
    { desc: "Hz. Muhammed'in sahabesi" }, { desc: 'Peygamberin eşi' }, { desc: 'müminlerin annesi' }, { desc: 'Ehl-i Beyt' }, { desc: 'sahabat Nabi' }, { desc: 'istri Nabi Muhammad' }, { desc: 'Ahlul Bait' },
    { desc: 'صحابیِ رسول' }, { desc: 'نبی کریم کی زوجہ' }, { desc: 'اُمّ المؤمنین' }, { desc: 'اہلِ بیت' }, { desc: 'همسر پیامبر' }, { desc: 'از صحابه' },
    { desc: 'compagnon du Prophète' }, { desc: "l'épouse du Prophète" }, { desc: 'Mère des croyants' }, { desc: 'صَحَابِيّ' }, { desc: 'زوجة النبي' }, { desc: 'رسول الله' },
    // In any field: another name, a fact, a value of x.
    { names: [{ t: 'Zorbal al-Sahabi', lang: 'en', s: 0 }] as Rec['names'] }, { facts: [{ k: 'known for', v: 'being a companion of the Prophet', s: 0 }] }, { x: { notes: ['the Prophet’s cousin'] } }, { tie: 'a Companion who came to Aldham' },
  ];
  for (const c of cases) {
    assert.ok(caught(person(c)), JSON.stringify(c));
    assert.ok(!caught(person({ ...c, flags: ['no-depiction'] })), `flagged: ${JSON.stringify(c)}`);
    // Without a picture there is nothing to hide.
    assert.ok(!caught(person({ ...c, img: [] })), `no picture: ${JSON.stringify(c)}`);
  }
  assert.ok(!caught(person({ desc: 'companion of the Prophet' }), ['person/zorbal']), 'cleared by name with a reason');
  // A picture that depicts the person counts, whether or not the person names it.
  const both = unreviewed([person({ img: [], desc: 'Sahabi' }), media({ rel: [['depicts', 'person/zorbal', { s: 0 }]] })]);
  assert.deepEqual(both.map((p) => p.id), ['person/zorbal']);
  assert.match(both[0]!.message, /has a picture, and "sahabi" stands in its description: it needs the flag no-depiction/);
});

test('the bare name of every prophet is caught, in Latin letters and in Arabic script', () => {
  assert.equal(PROPHETS.length, 25);
  for (const label of ['Adam', 'Idris', 'Enoch', 'Noah', 'Nuh', 'Hud', 'Salih', 'Abraham', 'İbrahim', 'Lot', 'Lut', 'Ishmael', "Isma'il", 'Isaac', 'Ishaq', 'Jacob', "Ya'qub", 'Joseph', 'Yusuf', 'Job', 'Ayyub', "Shu'ayb", 'Jethro', 'Moses', 'Musa', 'Aaron',
    'Harun', 'Dhu al-Kifl', 'Dhul-Kifl', 'David', 'Dawud', 'Solomon', 'Süleyman', 'Elijah', 'Ilyas', 'Elisha', "al-Yasa'", 'Jonah', 'Yunus', 'Zechariah', 'Zakariyya', 'John the Baptist', 'Yahya', 'Jesus', 'Isa', 'Muhammad',
    'Isa ibn Maryam', 'Joseph in Islam', 'Prophet Yusuf', 'Hz. Yusuf', 'Nabi Musa', 'Ibrahim al-Khalil', 'Jesus of Nazareth', 'Hazrat Yunus', 'يُوسُف', 'موسى', 'إبراهيم الخليل', 'عيسى بن مريم', 'محمد', 'حضرت یوسف']) assert.ok(caught(person({ label })), label);
});

test('a person who only bears such a name is not caught', () => {
  for (const c of [{ label: 'Yusuf Agha of Aldham' }, { label: 'Muhammad ibn Zorbal al-Aldhami' }, { label: 'Ibrahim Pasha' }, { label: 'محمد بن زربل' }, { label: 'Ghulam Nabi Zorbal' }, { label: 'عبد النبي زربل' }, { desc: 'son of Ibrahim Pasha' }, { desc: 'brother of Sultan Muhammad' }, { desc: 'Companion of the Order of the Bath' }, { desc: 'a job at the mint, a lot of coins' }]) {
    assert.ok(!caught(person(c as Partial<Rec>)), JSON.stringify(c));
  }
});

test('a picture with such words fails unless it is withheld or in the review list', () => {
  for (const c of [
    { label: 'Joseph enthroned with angels' }, { label: 'Joseph Enthroned with Angels' }, { label: 'Muhammad enthroned with angels' }, { label: 'Muhammad Enthroned With Angels' }, { label: 'Moses Receives the Tablets' }, { label: 'Yusuf ile Züleyha' }, { label: 'يوسف وزليخا' },
    { desc: 'The Prophet on a mount' }, { x: { categories: ['Depictions of Jonah'] } }, { facts: [{ k: 'category', v: 'Companions of the Prophet', s: 0 }] }, { src: [{ id: 'source/commons', loc: 'File:Süleyman peygamber.jpg' }] },
    // A building and a street are the usual innocent case, and a person says so.
    { label: 'Mosque of Yusuf, a Companion of the Prophet, in Aldham' }, { label: 'Nabi Yunus Street' },
  ] as Partial<Rec>[]) {
    const m = media(c);
    assert.ok(caught(m), JSON.stringify(c));
    for (const flag of ['prophet-depiction', 'image-withheld']) assert.ok(!caught({ ...m, flags: [flag] }), flag);
    assert.ok(caught({ ...m, flags: ['human-remains'] }), 'another flag does not hide it');
    assert.ok(!caught(m, [], ['media/test-1']));
    assert.ok(caught(m, ['media/test-1'], ['media/test-2']), 'the list for persons does not clear a picture');
  }
  for (const label of ['A street of Aldham', 'Portrait of Muhammad Ali Zorbal', 'A bronze lute', 'Oasis at dawn']) assert.ok(!caught(media({ label })), label);
  assert.match(unreviewed([media({ label: 'Joseph enthroned with angels' })])[0]!.message, /"joseph" stands in its name\. Withhold it .* content\/reviews\/media\.json/);
});

const SHA = 'a'.repeat(64);
const LINE = { id: 'media/test-1', reader: 'A reviewer, reader A', date: '2026-12-26', reason: 'A photograph of the door of a mosque; no person is in it.', saw: SHA, second: { reader: 'Another person, reader B', date: '2026-12-26' } };

test('the name of the house of a forefather called Rasul is not the household of the Prophet', () => {
  // The Banu Rasul of Yemen: the import marked 13 of their sultans as the household, because they are members of the house.
  for (const name of ['بنو رسول', 'بني رسول', 'المنصور عمر بن علي بن رسول', 'الدولة الرسولية']) for (const how of ['name', 'text', 'picture'] as const) assert.equal(holyWords(name, how), undefined, `${name} (${how})`);
  for (const name of ['آل الرسول', 'آل رسول', 'بنت الرسول', 'سبط الرسول', 'أصحاب الرسول', 'ابن رسول الله', 'بنو رسول الله', 'صحابیِ رسول', 'رسول', 'والرسول', 'آل البيت', 'بيت رسول الله']) assert.ok(holyWords(name, 'text'), name);
  // Yusuf is the name of a prophet too: over a picture a person looks, as with every Yusuf.
  assert.deepEqual((['name', 'text', 'picture'] as const).map((how) => holyWords('الملك المظفر يوسف بن عمر بن علي بن رسول', how) !== undefined), [false, false, true]);
  // The names of the house and of its first sultans are a closed list. Every other "son of Rasul" is held, whatever stands behind it.
  for (const name of ['زيد ابن رسول اکرم', 'زيد ابن رسول اكرم', 'زيد بن رسول صلى الله عليه وسلم', 'زيد ابن رسول رب العالمين', 'زيد ابن رسول الهدى', 'زيد ابن رسول کریم', 'زيد ابن رسول خدا', 'زيد ابن رسول', 'علي بن رسول', 'حسن بن علي ابن رسول', 'فاطمة من بني رسول', 'بنو رسول الهدى', 'بني رسول اکرم', 'بنو رسول، رب العالمين', 'لوحة بنو رسول الكريم', 'عمر بن علي بن رسول الهدى'])
    for (const how of ['name', 'text', 'picture'] as const) assert.ok(holyWords(name, how), `${name} (${how})`);
  const lists = { marks: loadMarks(), names: indexNames(loadNames()) };
  const sultan = { id: 'person/test-sultan', label: 'Test Sultan', rel: [['member_of', 'group/test-house']] } as unknown as Rec;
  const closed = (name: string) => closedRecords([sultan, { id: 'group/test-house', label: 'Test House', names: [{ t: name, lang: 'ar' }] } as unknown as Rec], lists).has('person/test-sultan');
  assert.equal(closed('بنو رسول'), false);
  assert.equal(closed('آل الرسول'), true);
});

test('the review list: who looked, the day, the file, the reason and a second reader; an entry with a mistake clears nothing', () => {
  const read = (value: unknown) => parseReviews(JSON.stringify(value));
  // A line of the older form, with two readers, a reason and no answer, says that the picture shows no figure.
  const LOOK = { ...LINE, answer: ['no-figure'], saw: [SHA] };
  assert.deepEqual(read({ v: 1, reviewed: [LINE] }), { looks: [LOOK], entries: [LOOK], problems: [], unreadable: [] });
  assert.deepEqual(parseReviews(undefined), { looks: [], entries: [], problems: [], unreadable: [] });
  const cases: [object, RegExp][] = [
    [{ id: 'person/a' }, /id of a media record/],
    [{ reader: ' ' }, /who looked/], [{ reader: 'x' }, /who looked/], [{ reader: 'xxxx' }, /who looked/], [{ reader: 'Xx' }, /who looked/], [{ reader: undefined }, /who looked/],
    [{ date: 'last week' }, /must be a day/], [{ date: '2026-02-31' }, /must be a day/], [{ date: undefined }, /must be a day/],
    [{ reason: '' }, /what the picture shows/], [{ reason: undefined }, /what the picture shows/], [{ reason: 'x' }, /what the picture shows/], [{ reason: 'no depiction' }, /30 characters/],
    [{ reason: 'incomprehensibilities notwithstanding' }, /five words/], [{ reason: 'fine fine fine fine fine fine fine fine' }, /what the picture shows/],
    [{ saw: undefined }, /SHA-256/], [{ saw: 'x' }, /SHA-256/], [{ saw: [] }, /SHA-256/], [{ saw: [SHA, 3] }, /SHA-256/],
    [{ second: undefined }, /a second reader/], [{ second: 'Another reader' }, /a second reader/], [{ second: { reader: 'x', date: '2026-12-26' } }, /a second reader/], [{ second: { reader: 'Another reader' } }, /a second reader/],
    [{ second: { reader: 'a  Reviewer, Reader A', date: '2026-12-26' } }, /another reader than the first/], [{ second: { reader: 'Another reader', date: '2026-12-25' } }, /before the first/],
    // A name is a model and its role: a line of the older form too.
    [{ reader: 'Claude Opus 5.6' }, /"reader" must be a name and its role behind a comma, such as "Claude Opus 5\.6, reader A"/], [{ second: { reader: 'Claude Opus 5.6', date: '2026-12-26' } }, /"second\.reader" must be a name and its role/],
    [{ answer: 'no-people', reader: 'Claude Opus 5.6, writer' }, /"reader" must be a name and its role/],
  ];
  for (const [change, says] of cases) {
    const r = read({ v: 1, reviewed: [{ ...LINE, ...change }] });
    assert.equal(r.entries.length, 0, JSON.stringify(change));
    assert.match(r.problems.join(), says, JSON.stringify(change));
  }
  assert.match(read({ v: 1, reviewed: [LINE, LINE] }).problems.join(), /twice/);
  // The two lines that the second review wrote: "x" for the name and for the reason.
  assert.equal(read({ v: 1, reviewed: [{ id: 'media/test-1', reviewer: 'x', date: '2026-12-26', reason: 'x' }] }).entries.length, 0);
  for (const text of ['{', 'null', '[]', '{"v":2,"reviewed":[]}', '{"v":1}']) assert.equal(parseReviews(text).problems.length, 1, text);
});

test('a line holds for the file that the reader saw, and one reason for one building', () => {
  const file = (n: string) => ({ base: `test/${n}`, w: [400], fmt: 'avif' });
  const pic = (n: string, of: string, more: Partial<Rec> = {}) => media({ id: `media/test-${n}`, file: file(n), rel: [['depicts', of]], ...more });
  const recs = [pic('1', 'monument/a'), pic('2', 'monument/a'), pic('3', 'monument/b'), person({ img: ['media/test-3'] })];
  const h = (c: string) => c.repeat(64);
  const index = { lines: [{ k: 'test/1-400.avif', h: SHA, n: 1, p: 'p' }, { k: 'test/1-veil.avif', h: h('e'), n: 1, p: 'p' }, { k: 'test/2-400.avif', h: h('b'), n: 1, p: 'p' }, { k: 'test/3-400.avif', h: h('c'), n: 1, p: 'p' }] };
  const two = { ...LINE, id: 'media/test-2', saw: h('b') };
  const three = { ...LINE, id: 'media/test-3', saw: h('c') };
  assert.deepEqual([...soundLines([LINE, two], recs, index).sound], ['media/test-1', 'media/test-2'], 'two pictures of one building');
  assert.match(soundLines([LINE, three], recs, index).faults.map((f) => f.message).join(), /same text as the one of media\/test-1/);
  for (const saw of [h('d'), h('e')]) assert.match(soundLines([{ ...LINE, saw }], recs, index).faults[0]!.message, /has changed since the look/);
  assert.match(soundLines([LINE], recs, { lines: [] }).faults[0]!.message, /no file in derived\/media/);
  // A person: every picture must have been seen, and a line without "saw" stands only where there is no picture.
  const p = { ...LINE, id: 'person/zorbal' };
  assert.equal(soundLines([p], recs, index, true).sound.size, 0);
  assert.equal(soundLines([{ ...p, saw: h('c') }], recs, index, true).sound.size, 1);
  assert.equal(soundLines([{ ...p, saw: undefined }], recs, index, true).sound.size, 0);
  assert.equal(soundLines([{ ...p, saw: undefined }], [person({ img: [] })], index, true).sound.size, 1);
  assert.equal(soundLines([{ id: 'person/zorbal', why: 'x' } as unknown as { id: string }], recs, index, true).sound.size, 0);
  // The same for "clear" and "seen" of schema/media-review/.
  const list = (more: object) => new MediaReview({ 'test.json': { about: 'A test.', looked: [], flag: [], clear: [], drop: [], ...more } });
  const { id, reader, date, reason, saw, second } = LINE;
  assert.deepEqual([...clearLines(list({ clear: [{ id, flag: 'prophet-depiction', why: reason, reader, date, saw, second }] }), recs, index).sound], ['media/test-1 prophet-depiction']);
  assert.equal(clearLines(list({ clear: [{ id, flag: 'prophet-depiction', why: 'x' }] }), recs, index).sound.size, 0);
  assert.deepEqual(clearLines(list({ seen: [{ id, by: reader, at: date, says: reason, saw, second }] }), recs, index).faults, []);
  assert.ok(clearLines(list({ seen: [{ id, by: 'x', at: date, says: 'x' }] }), recs, index).faults.every((f) => f.file === 'test.json'));
});

test('one look is written down once: the check `reviewed` takes the same list', () => {
  const list = new MediaReview({ 'test.json': { about: 'A test.', looked: [{ set: 'test', pictures: 1, how: 'every picture', at: '2026-12-26' }], flag: [], clear: [], drop: [] } });
  const m = { file: 'data/media/test-00.jsonl', line: 1, rec: media({ label: 'Yaqub embraces Yusuf square', file: { base: 'test/1', w: [400], fmt: 'avif' } }) };
  assert.equal(reviewProblems(list, [m], new Map(), []).length, 1);
  assert.equal(reviewProblems(list, [m], new Map(), [], undefined, new Set(['media/test-1'])).length, 0);
});

test('a record or a picture under a caution has no preview card: a protective flag, a contested subject, an editorial frame', () => {
  const file = { base: 'test/1', w: [400], fmt: 'avif' };
  // A picture of an unknown kind that states no year waits for a look (tests/picture-rulings.test.ts, ruling 3): the lead picture is of 1890.
  const old = { start: { y: 1890 } };
  const flags = Object.keys(schema('flags').flags as Record<string, unknown>);
  const protective = ['human-remains', 'prophet-depiction', 'no-depiction', 'image-withheld', 'contested'];
  for (const f of protective) {
    assert.ok(flags.includes(f), f);
    assert.equal(cardKey({ id: 'topic/a', flags: [f] }, { file, ...old }), undefined, f);
    assert.equal(cardKey({ id: 'topic/a' }, { file, ...old, flags: [f] }), undefined, f);
  }
  assert.equal(cardKey({ id: 'topic/a', x: { frame: 'a-test-frame' } }, { file, ...old }), undefined);
  assert.equal(cardKey({ id: 'topic/a', flags: ['doubtful-position'], x: { set: 'test' } }, { file, ...old }), 'cards/topic/a.jpg');
  assert.equal(cardKey({ id: 'topic/a' }, { file, ...old }), 'cards/topic/a.jpg');
});

test('the three readings of a text', () => {
  assert.equal(holyWords('Yusuf Karim', 'name'), undefined);
  assert.equal(holyWords('Yusuf Karim', 'text'), undefined);
  assert.equal(holyWords('Yusuf Karim', 'picture'), 'yusuf');
  assert.equal(holyWords('Muhammad Karim', 'picture'), undefined);
});

/** The persons of the second review, with a picture. Nothing in the record says that they are never shown but the name or one word. */
test('second review: who the person is, by the frozen list and by the words, against the years', () => {
  for (const label of ['Ali ibn Abi Talib', 'Abu Bakr', 'Abu Bakr al-Siddiq', 'Umar ibn al-Khattab', 'Uthman bin Affan', 'Khadija bint Khuwaylid', 'Khadija', 'Aisha', 'Husayn', 'al-Husayn ibn Ali', 'Bilal', 'Bilal ibn Rabah', 'Maryam', 'Hz. Ali', 'Hz. Ömer', 'علي بن أبي طالب', 'عُثْمَان بن عَفَّان', 'السيدة مريم'])
    for (const years of [{}, { start: { y: 600 }, end: { y: 661 } }]) assert.ok(caught(person({ label, ...years })), label);
  assert.ok(caught(person({ label: 'Somebody', ext: { wikidata: 'Q39619' } })), 'by the Wikidata id');
  assert.ok(caught(person({ label: 'Somebody', ext: { wikidata: 'Q39619' }, start: { y: 1500 } })), 'an id is not ruled out by a year');
  assert.ok(caught(person({ label: 'Somebody', ext: { im: 'person/ali-ibn-abi-talib' } })), 'by the id at islam.museum');
  assert.ok(caught(person({ names: [{ t: 'علي بن أبي طالب', lang: 'ar', s: 0 }] })), 'by another name');
  // Another person of the same name: born after 800, or a longer name.
  for (const more of [{ label: 'Umar ibn al-Khattab', start: { y: 1910 } }, { label: 'Khadija', start: { y: 1950 } }, { label: 'Ali ibn Abi Talib al-Zorbali' }, { label: 'Husayn Zorbal' }, { label: 'Abu Bakr ibn Zorbal' }]) assert.ok(!caught(person(more)), more.label);
  for (const desc of ['Fourth caliph', 'One of the ten promised paradise, scribe of the revelation', 'Ansari', 'Muhajir', 'of the Ahl al-Suffa', 'apostle', 'évangéliste', 'patriarch', 'rasul', 'ashab', 'paighambar', 'Rashidun caliph', 'زوجة الرسول', 'زوج النبي',
    'dördüncü halife', 'vahiy kâtibi', 'khalifah keempat', 'quatrième calife', 'رابع الخلفاء الراشدين', 'کاتبِ وحی', 'چوتھے خلیفہ', 'خلیفه چهارم', 'poet of the Prophet', 'student of the Prophet', 'author of letters, companion of the Prophet', 'historian and Companion of the Prophet']) assert.ok(caught(person({ desc })), desc);
});

test('second review: who only bears the word is free', () => {
  const ruler = { start: { y: 1494 }, end: { y: 1566 } };
  for (const more of [
    { label: 'Suleiman', desc: 'Ottoman sultan', ...ruler }, { label: 'Suleiman, Ottoman sultan', ...ruler }, { label: 'Ibrahim Pasha', ...ruler }, { label: 'Yusuf I', desc: 'Sultan of Aldham', ...ruler }, { label: 'Yusuf', facts: [{ k: 'office', v: 'minister', s: 0 }], start: { y: 1930 } },
    { desc: "a tabi'i of Aldham" }, { desc: 'author of a life of the Prophet' }, { desc: "commentator on the Prophet's sayings" }, { desc: 'historian of the Companions' }, { desc: 'named after the Prophet' }, { desc: "imam of the Prophet's Mosque" }, { desc: "auteur d'une vie du Prophète" },
    { desc: 'Coptic patriarch' }, { desc: 'Patriarch of Alexandria' }, { desc: 'fourth caliph of the Abbasid dynasty' }, { desc: 'Ansari poet', start: { y: 1890 } },
  ] as Partial<Rec>[]) assert.ok(!caught(person(more)), JSON.stringify(more));
  // The name of a prophet is his own name without the years, or without an office.
  assert.ok(caught(person({ label: 'Suleiman', desc: 'Ottoman sultan' })));
  assert.ok(caught(person({ label: 'Suleiman', ...ruler })));
});

test('second review: a picture by its title, by its type and by its kind', () => {
  for (const label of ['Deesis, mosaic', 'Anastasis fresco', "Vierge à l'Enfant", 'Hazreti Meryem', 'Wayang wahyu Yesus', 'Wayang figure of Amir Hamzah', 'Siyer-i Nebi, folio', 'Miniature of Ali', 'Icon of Jesus enthroned', 'Christ Pantocrator', 'Nativity', 'The Annunciation', 'Crucifixion',
    'Transfiguration', 'The Last Supper', 'Madonna', 'Meryem Ana', 'Theotokos', 'The binding of Isaac', "Daniel in the lions' den", "Noah's ark", "The Mi'raj", 'Buraq', 'Qisas al-Anbiya', 'Hamzanama', 'Falnama', 'Wayang menak', 'Ali ibn Abi Talib in battle', 'علي بن أبي طالب', 'صورة السيدة العذراء'])
    assert.ok(caught(media({ label })), label);
  // Fail closed: the kind asks, whatever the title says.
  for (const more of [{ kind: 'icon' }, { kind: 'miniature' }, { kind: 'fresco' }, { kind: 'mosaic' }, { label: 'A miniature from Aldham' }, { facts: [{ k: 'category', v: 'Wall paintings of Aldham', s: 0 }] }, { desc: 'Gölge oyunu, wayang' }] as Partial<Rec>[]) assert.ok(caught(media(more)), JSON.stringify(more));
  assert.match(unreviewed([media({ kind: 'icon', label: 'A saint' })])[0]!.message, /figurative kind/);
  assert.ok(!caught(media({ kind: 'icon' }), [], ['media/test-1']), 'a review line lets it through');
  // A withheld record that a mark has opened is not withheld.
  const open = media({ label: 'Icon of Jesus', flags: ['image-withheld'], x: { reviewed: { by: 'A reviewer', at: '2026-12-26' } } });
  assert.ok(caught(open));
});

test('second review: the names of what a picture illustrates; a building may bear a holy name', () => {
  const of = (id: string, label: string, more: Partial<Rec> = {}, pic: Partial<Rec> = {}) => unreviewed([{ ...person({}), id, kind: 'thing', label, img: [], ...more }, media({ rel: [['depicts', id]], ...pic })]).filter((p) => p.id.startsWith('media/')).length;
  for (const [id, label] of [['object/a', 'Nebi Yunus'], ['work/a', 'Life of the Prophet Muhammad'], ['event/a', 'The Annunciation'], ['object/a', 'Page of the Siyer-i Nebi'], ['work/a', 'Amir Hamzah']] as const) assert.equal(of(id, label), 1, label);
  assert.equal(of('object/a', 'A vessel', { kind: 'icon' }), 1, 'the kind of the object is the kind of its picture');
  // A picture that a record names in `img` illustrates it too.
  assert.equal(unreviewed([{ ...person({}), id: 'object/a', label: 'Nebi Yunus', img: ['media/test-1'] }, media({})]).length, 1);
  for (const [id, label] of [['monument/a', 'Mosque of Ali'], ['place/a', 'Nebi Yunus'], ['monument/a', 'Shrine of Husayn']] as const) {
    assert.equal(of(id, label), 0, label);
    assert.equal(of(id, label, {}, { label: `${label === 'Nebi Yunus' ? 'The hill' : label}, seen from the south` }), 0, `a photograph of ${label}`);
    assert.equal(of(id, label, {}, { kind: 'miniature' }), 1, `a miniature of ${label}`);
  }
  for (const label of ['Mosque of Ali', 'Nabi Yunus Mosque', 'Church of the Nativity', 'Tomb of Abraham', 'مسجد النبي يونس']) assert.ok(!caught(media({ label })), label);
  assert.ok(caught(media({ label: 'Mosque of Ali, icon of Jesus' })));
});

test('second review: no photograph of the dead, the wounded or the detained of the modern period', () => {
  for (const label of ['Wounded child in a hospital', 'Detainees in a prison yard', 'Massacre victims', 'Bodies in a street', 'Mass grave', 'ضحايا المجزرة', 'جرحى في المستشفى', 'أسرى', 'Prisonniers de guerre', 'Yaralı askerler', 'Korban pembantaian', 'زخمی بچہ']) {
    assert.ok(caught(media({ label })), label);
    assert.ok(caught(media({ label, start: { y: 1948 } })), label);
    assert.ok(!caught(media({ label, start: { y: 1650 } })), `${label}, of 1650`);
    assert.ok(!caught(media({ label, flags: ['image-withheld'] })), 'withheld');
  }
  // A memorial passes through a review, and not before.
  const memorial = media({ label: 'Memorial to the victims of the massacre of Aldham' });
  assert.ok(caught(memorial));
  assert.ok(!caught(memorial, [], ['media/test-1']));
  for (const label of ['The Dead Sea from the west', 'A hanging lamp', 'Book of the Dead']) assert.ok(!caught(media({ label })), label);
  // Ancient remains keep their own flag and their notice; the flag alone hides no modern dead.
  const mummy = (y: number, flags = ['human-remains']) => unreviewed([{ ...person({}), id: 'object/a', label: 'A mummy', img: [], end: { y }, flags }, media({ label: 'The wrapped body', flags: ['human-remains'], rel: [['depicts', 'object/a']] })]).length;
  assert.equal(mummy(-600), 0);
  assert.equal(mummy(1990), 1);
  // An old object that is not flagged as human remains itself takes no word of the list away.
  assert.equal(mummy(-600, []), 1);
});

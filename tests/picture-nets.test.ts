// The two nets of the rule of the pictures (tools/safety/pictures/nets.ts) and the words of the modern dead (schema/modern-dead.json), as tables:
// the titles that a fresh reader got past the words on 2026-12-26, their like, and the harmless titles that must still pass.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { modernDeadWord } from '../tools/check/depiction-modern.ts';
import type { Rec } from '../tools/ingest/lib/types.ts';
import { artWord, narrowNet, wideNet } from '../tools/safety/pictures/nets.ts';
import { engineLists, pictureRule } from '../tools/safety/pictures/rule.ts';

const index = engineLists().names;
const picture = (label: string, more: Partial<Rec> = {}): Rec => ({ id: 'media/a', kind: 'image', label, src: [], prov: { by: 'tests', v: 1 }, ...more }) as Rec;
const narrow = (label: string, more: Partial<Rec> = {}): string | undefined => narrowNet(picture(label, more), [], index);
const wide = (label: string, more: Partial<Rec> = {}, of: Rec[] = []): string | undefined => wideNet(picture(label, more), of, index);

// ── The narrow net: never shown ─────────────────────────────────────────────────────────────────────────────────────────
/** The titles of the reader (t01 to t27 of the check), each with the language of its words. */
const READER: [string, string][] = [
  ['ar', 'محمد يخطب في حجة الوداع'], ['fa', 'حضرت محمد در غار حرا'], ['fa', 'امام علی در جنگ خیبر'], ['tr', "Efendimizin Mekke'ye girişi"], ['tr', 'Hz. Ali Hayber kapısında'], ['ur', 'آنحضرت کی مدینہ آمد'],
  ['ur', 'سرکار دو عالم کا دربار'], ['id', 'Lukisan Baginda di Gua Hira'], ['id', 'Lukisan Rasulullah berkhotbah'], ['en', 'The Night Journey'], ['en', 'The Farewell Sermon'], ['en', 'Splitting of the Moon'],
  ['en', 'Persian miniature, folio 12'], ['en', 'Ali and Fatima at the well'], ['en', 'Umar accepting the keys of the city'], ['en', 'The Messenger at Hudaybiyya'], ['ar', 'عمر بن الخطاب يدخل القدس'], ['ar', 'علي وفاطمة عند البئر'],
  ['ur', 'حضور ﷺ کی ولادت'], ['en', 'Khalid at Yarmuk'], ['en', 'Painting of the Seal of the Prophets enthroned'], ['fa', 'پیامبر در معراج'],
];
/** Their like: the forms of honour without the name, the named scenes of the sira, and a Companion of the list at, in or before a place. */
const LIKE: string[] = [
  'Peygamber Efendimiz Medine yolunda', 'Resul-i Ekrem ve ashabı', 'Kanjeng Nabi di Madinah', 'Junjungan kita di Thaif', 'حضور اکرم کا سفر', 'پیامبر اکرم در مدینه', 'خاتم الانبیاء بر منبر', 'سید المرسلین',
  'The Pledge of Aqaba', 'The Treaty of Hudaybiyya', 'The Conquest of Mecca', 'The Battle of Badr', 'Perang Uhud', 'Bedir Savaşı', 'غزوة بدر', 'جنگ صفین', 'واقعه غدیر خم', 'بيعة الرضوان', 'Veda Hutbesi', 'The Hijra to Medina',
  'Khalid before Damascus', 'Sad at Qadisiyya', 'Amr in Egypt', 'Salman in Ctesiphon', 'Abu Ubayda at the gates of Damascus', 'Zubayr at the Camel',
];
/** Harmless titles: places, buildings, objects and rulers. A building that bears a name shows nobody. */
const HARMLESS: string[] = [
  'Test view of the temple', 'Courtyard of the Great Mosque of Kairouan', 'Mihrab of the Mosque of Ibn Tulun', 'Minaret of the Kutubiyya', 'Tiled panel with a view of Mecca', 'Map of the Hijaz railway',
  'Folio from a Quran in Kufic script', 'Bowl with an inscription in Arabic', 'Astrolabe of brass, Toledo', 'The walls of Diyarbakir', 'Portrait of Sultan Mehmed II', 'Shah Abbas receiving an envoy',
  'Lukisan pemandangan Gunung Merapi', 'Masjid Agung Demak', 'Topkapı Sarayı avlusu', 'Selimiye Camii, Edirne', 'بازار اصفهان', 'مسجد شاه در اصفهان', 'لاہور کا شاہی قلعہ', 'جامع القرويين في فاس',
  'The Moon over the Bosphorus', 'A sermon in the mosque of Cairo, 1870', 'Night view of Istanbul', 'The Battle of Lepanto', 'Caravan on the road to Damascus', 'Shrine of Imam Reza, Mashhad',
  'Mosque of Umar, Jerusalem', 'Ali Qapu palace, Isfahan', 'The well of Zamzam', 'Mount Uhud seen from Medina', 'Keys of the Kaaba', 'Mosque of Khalid in Homs', 'Khalid Street in Amman', 'Tomb of Abu Ubayda',
  'Talha in the garden', 'A messenger of the king at the gate',
];

test('the narrow net holds every title of the reader, in each script that the lists serve and in Persian', () => {
  for (const [lang, title] of READER) assert.ok(narrow(title), `${lang}: "${title}" passes the narrow net`);
  assert.deepEqual([...new Set(READER.map(([lang]) => lang))].sort(), ['ar', 'en', 'fa', 'id', 'tr', 'ur']);
});

test('the narrow net holds their like: the forms of honour, the named scenes, a Companion of the list in a scene', () => {
  for (const title of LIKE) assert.ok(narrow(title), `"${title}" passes the narrow net`);
  assert.match(narrow('Khalid at Yarmuk')!, /a Companion of the engine's list in a scene/);
  assert.match(narrow('The Farewell Sermon')!, /"farewell sermon" stands in its name/);
  // The words of the description and of a category count like the title.
  assert.ok(narrow('Leaf 12', { desc: 'The Prophet at the Farewell Sermon, from a Siyer-i Nebi.' }));
  assert.ok(narrow('Leaf 12', { facts: [{ k: 'categories', v: 'Splitting of the Moon in art' }] } as Partial<Rec>));
});

test('the narrow net lets harmless titles pass: thirty-six of them', () => {
  assert.ok(HARMLESS.length >= 20);
  for (const title of HARMLESS) assert.equal(narrow(title), undefined, `"${title}" is held by the narrow net`);
});

test('a picture that the narrow net holds is never shown, and owes its flag', () => {
  for (const title of [...READER.map(([, t]) => t), ...LIKE]) {
    const v = pictureRule([picture(title)]).of('media/a');
    assert.deepEqual([v.state, v.owes, v.make], ['never', 'prophet-depiction', false], title);
  }
  for (const title of HARMLESS) assert.notEqual(pictureRule([picture(title)]).of('media/a').state, 'never', title);
});

// ── The wide net: waits for a look ──────────────────────────────────────────────────────────────────────────────────────
test('the wide net: a work of art with a name of the lists waits for a look; common given names are caught, and that is accepted', () => {
  const waits: [string, Partial<Rec>][] = [
    ['Portrait of Mehmed Ali Pasha', {}], ['film still: Omar Mukhtar', {}], ['Sketch of the house of Zaynab Hanim', {}], ['Osman Hamdi Bey at his easel', { kind: 'drawing' }], ['Leaf 7', { desc: 'Engraving after a portrait of Hasan Pasha.' }],
    ['Leaf 8', { facts: [{ k: 'categories', v: 'Paintings of Ibrahim Pasha' }] } as Partial<Rec>], ['Statue of Yusuf Karamanli', {}],
  ];
  for (const [title, more] of waits) {
    assert.match(wide(title, more) ?? '', /^it is a picture of a work of art \("[^"]+"\), and "[^"]+" stands in its \w+, a name of a prophet or of a person of the engine's list$/, title);
    const v = pictureRule([picture(title, more)]).of('media/a');
    // The narrow net comes first: what it holds is never shown. Everything else here waits.
    assert.ok(v.state === 'waiting' || v.state === 'never', `${title}: ${v.state}`);
    assert.equal(v.make, false, title);
  }
  assert.deepEqual(pictureRule([picture('Portrait of Mehmed Ali Pasha')]).of('media/a').state, 'waiting');
  // The object that the picture shows is a work of art by its kind, whatever the title of the picture says.
  const album = { id: 'object/album', kind: 'manuscript', label: 'Album of Hasan Pasha', src: [], prov: { by: 'tests', v: 1 } } as Rec;
  assert.ok(wide('Leaf 3, recto', { rel: [['depicts', 'object/album']] }, [album]) === undefined, 'the words of the picture hold no name');
  assert.ok(wide('Leaf 3 of the album of Hasan Pasha', { rel: [['depicts', 'object/album']] }, [album]));
});

test('the wide net lets pass what is no work of art, and a word that is no name', () => {
  for (const title of ['Photograph of the mosque of Ali', 'Tomb of Ayyub in the hills', 'View of the valley of Yusuf', 'The street of Umar in the old town']) assert.equal(wide(title), undefined, title);
  assert.equal(artWord(picture('Photograph of the mosque of Ali')), undefined);
  // A work of art without a name of the lists.
  for (const title of ['Engraving of the port of Jaffa', 'Relief of king Darius', 'Poster for the fair of Izmir', 'Statue of a man', 'A portrait of a man.', 'Drawing of the bridge']) assert.equal(wide(title), undefined, title);
  // "Man" with its capital may be a name; a title in capitals or in small letters tells nothing by its capitals, and is read as names.
  assert.ok(wide('PORTRAIT OF ALI PASHA'));
  assert.ok(wide('portrait of ali pasha'));
});

// ── The words of the modern dead ────────────────────────────────────────────────────────────────────────────────────────
const DEAD: Record<string, string[]> = {
  en: ['Bodies after the test bombardment, 1957', 'Men held at the test camp, 1957', 'Arrested men in the square, 1957', 'Shot rebels by the wall, 1925', 'Deportees on the road, 1915', 'Detained villagers', 'Prisoners of the uprising',
    'Executed prisoners', 'Deported families', 'Corpses in the street', 'Wounded soldiers in a field hospital', 'Casualties of the raid'],
  fa: ['اجساد کشته‌شدگان در میدان، ۱۳۵۷', 'زندانیان سیاسی در حیاط', 'اعدام در میدان', 'مجروحان جنگ', 'بازداشت‌شدگان', 'تبعیدیان'],
  tr: ['Sürgün edilenler, 1915', 'Tutuklular avluda', 'İdam edilenler', 'Yaralı askerler', 'Kurşuna dizilenler', 'Cesetler'],
  id: ['Gantung di alun-alun, 1947', 'Para tahanan di kamp', 'Mayat di jalan', 'Korban luka', 'Ditembak mati', 'Orang buangan di Digul'],
  ar: ['جثث القتلى', 'أسرى الحرب', 'المعتقلون'], fr: ['Prisonniers de guerre', 'Fusillés'], ur: ['قیدی', 'لاشیں'],
};
const ALIVE: string[] = ['Shot of the harbour at dusk', 'Held in the collection of the museum', 'Portrait of the governor', 'Market street', 'The body of water behind the dam', 'Prison of the citadel, the gate', 'Students of the school, 1925',
  'Opening of the railway, 1908', 'The square on market day', 'Hospital of the mission, the garden', 'Bridge after the flood', 'Mosque after the earthquake', 'A camp of pilgrims', 'The court of the palace', 'Soldiers on parade, 1930', 'Road to the pass'];

test('the words of the modern dead: English, Turkish, Indonesian, Arabic, French, Urdu, and Persian, which had no list', () => {
  for (const [lang, titles] of Object.entries(DEAD)) for (const title of titles) assert.ok(modernDeadWord(title), `${lang}: "${title}"`);
  for (const title of ALIVE) assert.equal(modernDeadWord(title), undefined, title);
});

test('a word of the modern dead refuses a picture of 1900 or later, or without a date; an older picture is not asked', () => {
  for (const title of Object.values(DEAD).flat()) {
    for (const more of [{ start: { y: 1957 } }, {}, { kind: 'photograph', start: { y: 1915 } }] as Partial<Rec>[]) {
      const v = pictureRule([picture(title, more)]).of('media/a');
      assert.deepEqual([v.state, v.owes, v.make], ['never', 'modern-dead', false], `${title} ${JSON.stringify(more)}`);
      // A word for a body asks for the flag of human remains too: a photograph of 1900 or later with it is refused as such.
      assert.ok(v.why === 'words' || v.why === 'photograph', `${title}: ${v.why}`);
    }
  }
  const old = pictureRule([picture('Wounded soldiers after the battle', { kind: 'drawing', start: { y: 1830 } })]).of('media/a');
  assert.equal(old.state, 'shown');
});

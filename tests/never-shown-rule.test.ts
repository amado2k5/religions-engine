// The narrow rule of the pictures (tools/safety/figures.ts, decision S57): a museum of a religion shows Christ, Mary, the prophets of the Bible, saints and
// teachers. Muhammad, his household and his Companions it never shows, and a doubt between the two is held. The wide rule has its own tests, which run without
// this setting. This file sets the rule before it loads anything that reads the lists of the engine.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setNeverShownRule } from '../tools/safety/figures.ts';
setNeverShownRule('muhammad-and-companions');
const { pictureRule } = await import('../tools/safety/pictures/rule.ts');
const { loadNames } = await import('../tools/safety/never-shown/names.ts');
const { isProphetDepiction } = await import('../tools/ingest/lib/flags.ts');
const { flagBeforeRules, loadMarks } = await import('../tools/ingest/lib/no-depiction.ts');
type Any = Record<string, unknown>;

const by = { by: 'ingest/objects-test', v: 1 };
/** An old object of wood and its holder's picture, as the importer writes them. */
const pair = (label: string, more: Any = {}, person?: Any) => {
  const object = { id: 'object/test', kind: 'icon', label, start: { y: 1500 }, end: { y: 1500 }, facts: [{ k: 'medium', v: 'wood', s: 0 }], img: ['media/test'], src: [{ id: 'source/test' }], prov: by, ...more, ...(person ? { rel: [['depicts', person.id]] } : {}) };
  const media = { id: 'media/test', kind: 'image', label, start: { y: 1500 }, end: { y: 1500 }, file: { base: 'test/1' }, rel: [['depicts', 'object/test']], src: [{ id: 'source/test' }], prov: by };
  return [object, media, ...(person ? [{ kind: 'person', src: [{ id: 'source/test' }], prov: by, ...person }] : [])];
};
const state = (label: string, more?: Any, person?: Any) => pictureRule(pair(label, more, person) as never).of('media/test').state;

test('an icon of Christ, of Mary, of a prophet of the Bible and of a saint is shown', () => {
  for (const label of ['Icon with Christ Pantocrator', 'Christ', 'Crucifix', 'Virgin and Child', 'The Virgin Mary Enthroned', 'Icon of the Mother of God Hodegetria', 'Moses Receiving the Tablets of the Law', 'The Prophet Isaiah',
    'Sacrifice of Isaac', 'Elijah and the Chariot of Fire', 'Saint John the Baptist', 'Prophets and Apostles', 'Daniel in the Lions’ Den', 'The Raising of Lazarus', 'Jonah and the Whale', 'Saint George and the Dragon', 'Adoration of the Magi',
    'David and Goliath', 'The Four Evangelists', 'Baptism of Christ', 'Three Companions of Saint Francis', 'Nativité', 'Théotokos', 'Maria', 'العذراء مريم', 'Descent from the Cross', 'Old Man with a Book']) {
    assert.equal(state(label), 'shown', label);
  }
});

test('deities, Buddhas and teachers are shown', () => {
  for (const label of ['Shiva as Lord of Dance', 'Krishna and Radha', 'Seated Buddha', 'Bodhisattva Avalokiteshvara', 'Portrait of Bodhidharma', 'Torah Finial with Lions']) assert.equal(state(label), 'shown', label);
});

test('a picture of Muhammad, of his household or of a Companion is held in every form', () => {
  for (const label of ['The Prophet Muhammad and His Companions', 'Muhammad', 'Mahomet', 'The Ascension of Muhammad', 'The Mi‘raj of the Prophet', 'The Night Journey', 'Buraq', 'Muhammad with Jesus, Abraham and Moses',
    'The Prophet Enthroned', 'The Prophet at Medina', 'Ali at the Battle of Khaybar', 'Ali ibn Abi Talib', 'Hasan and Husayn', 'Imam Husayn at Karbala', 'Abu Bakr and Umar', 'The Caliph Uthman', 'Fatima al-Zahra', 'Khadija',
    'Khalid ibn al-Walid', 'Halid bin Velid', 'Bilal ibn Rabah Calling to Prayer', 'Salman al-Farisi', 'Battle of Badr', 'The Farewell Sermon', 'Companions of the Prophet', 'Hamza', 'Siyer-i Nebi', 'Qisas al-Anbiya',
    'النبي محمد', 'صلى الله عليه وسلم', 'المعراج', 'علي بن أبي طالب', 'Ibrahim, the Son of Muhammad']) {
    assert.notEqual(state(label), 'shown', label);
  }
});

test('a doubt between the two is held', () => {
  for (const label of ['Head of a Prophet', 'The Prophet', 'A Prophet and His Followers', 'Persian Miniature with a Veiled Figure', 'Icon with an Unnamed Figure, Ottoman', 'Miniature from a Manuscript of Rashid al-Din']) assert.notEqual(state(label), 'shown', label);
  // The same kind of picture without a word of the Islamic world is open.
  assert.equal(state('Icon with an Unnamed Saint'), 'shown');
  // Words in a fact count as much as the title.
  assert.notEqual(state('Miniature with Two Figures', { facts: [{ k: 'medium', v: 'wood', s: 0 }, { k: 'culture', v: 'Iran, Shiraz', s: 0 }] }), 'shown');
  assert.notEqual(state('Two Men', { desc: 'The Prophet Muhammad stands on the left.' }), 'shown');
});

test('a person decides: Jesus is open, a Companion is not', () => {
  assert.equal(state('Icon', {}, { id: 'person/jesus', label: 'Jesus', ext: { wikidata: 'Q302' } }), 'shown');
  assert.notEqual(state('Icon', {}, { id: 'person/x', label: 'A Man', ext: { wikidata: 'Q9458' } }), 'shown');
  assert.notEqual(state('Icon', {}, { id: 'person/y', label: 'Ali', flags: ['no-depiction'] }), 'shown');
  assert.notEqual(state('Icon', {}, { id: 'person/z', label: 'Abu Bakr', desc: 'companion of the Prophet' }), 'shown');
});

test('a person record gets the flag of the narrow rule', () => {
  const flags = (rec: Any) => { const r = { kind: 'person', src: [], ...rec }; flagBeforeRules(r); return (r as Any).flags ?? []; };
  assert.deepEqual(flags({ id: 'person/moses', label: 'Moses', desc: 'biblical prophet', facts: [{ k: 'occupation', v: 'prophet', s: 0 }] }), []);
  assert.deepEqual(flags({ id: 'person/mary', label: 'Mary', desc: 'mother of Jesus' }), []);
  assert.deepEqual(flags({ id: 'person/muhammad', label: 'Muhammad', ext: { wikidata: 'Q9458' } }), ['no-depiction']);
  assert.deepEqual(flags({ id: 'person/a', label: 'Khalid ibn al-Walid' }), ['no-depiction']);
  assert.deepEqual(flags({ id: 'person/b', label: 'Zorbal', facts: [{ k: 'occupation', v: 'companions of the Prophet', s: 0 }] }), ['no-depiction']);
});

test('the words of a source ask for the flag only for the three', () => {
  assert.equal(isProphetDepiction({ title: 'Christ in Majesty' }), false);
  assert.equal(isProphetDepiction({ title: 'Moses and the Golden Calf' }), false);
  for (const title of ['The Prophet Muhammad Preaching', 'Muhammad Receiving the Revelation', 'Buraq', 'Battle of Karbala', 'Companions of the Prophet', 'Mahomet']) assert.equal(isProphetDepiction({ title }), true, title);
});

test('the list keeps every Companion and lets go of the figures of the Bible alone', () => {
  const ids = new Set(loadNames().list.map((p) => p.im));
  for (const id of ['person/muhammad', 'person/umm-salama', 'person/maria-al-qibtiyya', 'person/al-khidr', 'person/hud']) assert.ok(ids.has(id), id);
  for (const id of ['person/isa-ibn-maryam', 'person/musa', 'person/maryam']) assert.ok(!ids.has(id), id);
  assert.equal(loadNames().persons - ids.size, 33);
  assert.deepEqual(loadMarks().wikidata.map((w) => w.label).sort(), ['companions of the Prophet', 'companions of the Prophet', 'prophet of Islam']);
});

test('a picture that a reader keeps for its own page never becomes a card', () => {
  const card = (x: Any) => { const recs = pair('Icon with Christ Pantocrator') as Any[]; recs[1] = { ...recs[1], x }; return pictureRule(recs as never).card(recs[0] as never); };
  assert.equal(card({}), 'cards/object/test.jpg');
  assert.equal(card({ no_preview: true }), undefined);
});

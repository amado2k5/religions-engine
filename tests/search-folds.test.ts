// The folds of names. What is neutral for every language is the engine's; every other pair of spellings is data of a museum
// (schema/search.json). Each pair here is in real use: it is one name with the fold and two names without it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { indexName, namesOf } from '../site/lib/search.ts';
import { searchRules } from '../site/lib/search-rules.ts';
import { sortKey, type R } from '../site/lib/store.ts';
import { cut, fileOf, keysOf, lookup, neutral, norm, skeleton, skeletonsOf, useRules, WORDS, type Fold, type Index, type IndexFile, type Rules } from '../site/scripts/search-keys.js';
import { FOLDS } from './lib/folds.ts';

const TURKISH: Fold[] = [['ş', 'sh'], ['ç', 'ch'], ['c', 'j'], ['ğ', 'gh']];
const INDONESIAN: Fold[] = [['oe', 'u'], ['dj', 'j'], ['tj', 'c'], ['j', 'y']];

/** Finds a name among some names, with the rules as the browser gets them: after a way through JSON. */
async function find(rules: Rules, names: Record<string, string[]>, query: string): Promise<string[]> {
  const sent = JSON.parse(JSON.stringify(rules)) as Rules;
  useRules(rules);
  const files = new Map<string, IndexFile>();
  const file = (url: string): IndexFile => { if (!files.has(url)) files.set(url, { v: 1, r: [], n: [] }); return files.get(url)!; };
  for (const [url, list] of Object.entries(names)) for (const name of list) {
    const put = (at: string) => { const f = file(at); let i = f.r.findIndex((r) => r[0] === url); if (i < 0) i = f.r.push([url, list[0]!, '', 2]) - 1; f.n.push([i, name]); };
    for (const at of new Set(keysOf(name).map((k) => `/search/idx/${fileOf([...k].slice(0, 2).join(''))}.json`))) put(at);
    for (const at of new Set(skeletonsOf(name).map((k) => `/search/sk/${fileOf([...k].slice(0, 3).join(''))}.json`))) put(at);
  }
  const index: Index = { v: 1, records: 0, names: 0, split: [], common: [], sk: [], skCommon: [], rules: sent };
  const got = await lookup(query, index, (url) => files.get(url) ?? null);
  return [...got.hits, ...got.loose].map((h) => h.url);
}

test('the folds of the engine are neutral: case, Latin accents, Arabic vowel marks and tatweel, the forms of alef, yeh and teh marbuta', () => {
  useRules({ folds: [], words: [] });
  for (const [a, b] of [['Diyarbakır', 'DIYARBAKIR'], ['İzmir', 'izmir'], ['Đakovo', 'Dakovo'], ['Tromsø', 'Tromso'], ['Şanlıurfa', 'Sanliurfa'], ['Ṣanʿāʾ', 'Sana'], ["Ma'rib", 'Marib'], ['Ta’izz', 'Taizz'],
    ['مَكَّة', 'مكه'], ['مصطفى', 'مصطفي'], ['أحمد', 'احمد'], ['محـــمد', 'محمد'], ['Ἀθῆναι', 'Αθηναι'], ['Йошкар', 'Иошкар']] as const) assert.equal(norm(a), norm(b), `${a} = ${b}`);
  // The letters of one language's habit stay apart until a museum joins them.
  for (const [a, b] of [['Djakarta', 'Jakarta'], ['کراچی', 'كراچي'], ['قرآن', 'قراءن'], ['Shishli', 'Şişli']] as const) assert.notEqual(norm(a), norm(b), `${a} ≠ ${b}`);
  assert.equal(skeleton('jakarta'), '', 'a museum without folds has no similar spellings');
  assert.equal(cut('القاهرة').sq, norm('القاهرة'), 'and it cuts no article');
});

test('a Turkish name is found with its marks, without them, and with "sh" for "ş"', async () => {
  const names = { '/place/sisli/': ['Şişli'], '/place/cankiri/': ['Çankırı'], '/place/silifke/': ['Silifke'] };
  const rules = { folds: TURKISH, words: ['en'] };
  for (const q of ['Şişli', 'sisli', 'ŞİŞLİ', 'Shishli']) assert.deepEqual(await find(rules, names, q), ['/place/sisli/'], q);
  for (const q of ['Çankırı', 'cankiri', 'Chankiri', 'Jankiri']) assert.deepEqual(await find(rules, names, q), ['/place/cankiri/'], q);
  assert.deepEqual(await find({ folds: [], words: ['en'] }, names, 'Shishli'), [], 'without the fold nothing answers');
});

test('an Indonesian name is found in the old and in the new spelling', async () => {
  const names = { '/place/surabaya/': ['Surabaya'], '/place/jakarta/': ['Jakarta'], '/place/cirebon/': ['Cirebon'], '/place/yogyakarta/': ['Yogyakarta'], '/person/sukarno/': ['Soekarno'] };
  const rules = { folds: INDONESIAN, words: ['en'] };
  for (const [q, url] of [['Soerabaja', '/place/surabaya/'], ['Djakarta', '/place/jakarta/'], ['Tjirebon', '/place/cirebon/'], ['Jogjakarta', '/place/yogyakarta/'], ['Sukarno', '/person/sukarno/'], ['Soekarno', '/person/sukarno/']] as const) assert.deepEqual(await find(rules, names, q), [url], q);
});

test('two names that differ by a vowel sign alone stay two names in Javanese, Balinese and Devanagari', async () => {
  const names = { '/a/': ['ꦱꦶꦠꦶ'], '/b/': ['ꦱꦸꦠꦸ'] };
  for (const folds of [[], INDONESIAN]) {
    assert.deepEqual(await find({ folds, words: ['en'] }, names, 'ꦱꦶꦠꦶ'), ['/a/']);
    assert.deepEqual(await find({ folds, words: ['en'] }, names, 'ꦱꦸꦠꦸ'), ['/b/']);
  }
  for (const [a, b] of [['ᬓᬶ', 'ᬓᬸ'], ['कि', 'कु'], ['ᮊᮤ', 'ᮊᮥ'], ['ᨅᨗ', 'ᨅᨘ']] as const) assert.notEqual(norm(a), norm(b), `${a} ≠ ${b}`);
  assert.equal(norm('ꦗꦮ ꦧꦭꦶ').split(' ').length, 2, 'a mark is no gap in a word');
});

test('an Arabic name is found with and without its vowel marks', async () => {
  const names = { '/person/abu-kamal/': ['أَبُو كَمَال'], '/place/cairo/': ['القاهرة'] };
  for (const rules of [{ folds: [], words: ['ar'] }, { ...FOLDS, words: ['ar'] }]) {
    assert.deepEqual(await find(rules, names, 'ابو كمال'), ['/person/abu-kamal/']);
    assert.deepEqual(await find(rules, names, 'أَبُو كَمَال'), ['/person/abu-kamal/']);
    assert.deepEqual(await find(rules, names, 'القَاهِرَة'), ['/place/cairo/']);
  }
  assert.deepEqual(await find({ ...FOLDS, words: ['ar'] }, names, 'قاهرة'), ['/place/cairo/'], 'the article is data too');
});

test('nothing of the earlier folds is lost: Testland holds them as data', () => {
  useRules({ ...FOLDS, words: [] });
  for (const [a, b] of [['کراچی', 'كراچي'], ['ہند', 'هند'], ['علماء', 'علما'], ['ירושלים', 'ירושלימ'], ['שָׁלוֹם', 'שלום'], ['ܫܠܳܡܳܐ', 'ܫܠܡܐ'], ['Rꜥ', 'Ra'], ['ꜥnḫ', 'anh']] as const) assert.equal(norm(a), norm(b), `${a} = ${b}`);
  for (const [a, b] of [['djelfa', 'jelfa'], ['tchad', 'chad'], ['khan', 'xan'], ['dhamar', 'damar'], ['qasr', 'gasr'], ['girga', 'jirja'], ['tizi', 'tisi'], ['sivas', 'sifas'], ['muhammad', 'mohamed'], ['oujda', 'wujda'], ['tanta', 'tantah']] as const) {
    assert.equal(skeleton(a), skeleton(b), `${a} = ${b}`);
  }
  assert.notEqual(skeleton('ghazi'), skeleton('gazi'), 'a group of one keeps its letters together');
});

test('the order of the groups says nothing, and groups that share a spelling are one', () => {
  const list = ['jakarta', 'djakarta', 'jogjakarta', 'yogyakarta', 'tjirebon', 'cirebon', 'soerabaja'];
  useRules({ folds: INDONESIAN }); const one = list.map(skeleton);
  useRules({ folds: INDONESIAN.toReversed().map((g) => g.toReversed()) });
  assert.deepEqual(list.map(skeleton), one);
});

test('a name that starts with a letter that Unicode does not take apart stands under its letter', () => {
  assert.equal(sortKey('Iğdır'), 'igdir');
  assert.equal(sortKey('Işık'), 'isik');
  assert.equal(sortKey('ılıca'), 'ilica');
  assert.equal(sortKey('The Øresund'), 'oresund');
});

test('a rule in another form stops the build', () => {
  assert.throws(() => useRules({ folds: ['arabic'] } as never), /a fold is a list of spellings/);
  assert.throws(() => useRules({ folds: [['a', '-']] }), /no letter of a word/);
  assert.throws(() => useRules({ words: ['xx'] }), /"xx"; the engine has: en, ar/);
  assert.throws(() => useRules({ own: { odd: 'x' } as never }), /the lists are/);
  assert.deepEqual(Object.keys(WORDS), ['en', 'ar']);
  assert.deepEqual(searchRules().folds, FOLDS.folds, 'the build reads the museum\'s file');
  assert.equal(neutral(indexName('Ḥamāh')), 'hamah');
  assert.deepEqual(namesOf({ id: 'place/a', label: 'Şişli', names: [] } as unknown as R), ['Şişli']);
});

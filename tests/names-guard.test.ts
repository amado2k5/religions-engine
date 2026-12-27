// The guard of names: insults from "also known as" lines never reach a record; stage names that a reader approved do.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { recordLine, unfitDescription } from '../tools/ingest/lib/jsonl.ts';
import { guardNames, holdsInsult, related, wordHash, words } from '../tools/ingest/lib/names-guard.ts';
import { ROOT } from '../tools/lib/paths.ts';
import type { Rec } from '../tools/ingest/lib/types.ts';

const person = (names: string[], more: object = {}): string[] =>
  ((JSON.parse(recordLine({ id: 'person/test', kind: 'person', label: 'Test', names: names.map((t) => ({ t, lang: 'ar', s: 0 })), prov: { by: 'ingest/wikidata', v: 1 }, ...more } as unknown as Rec)) as Rec).names ?? []).map((n) => n.t);

test('an alias that has nothing in common with the name of a modern person is dropped', () => {
  assert.deepEqual(person(['سامي جوهر', 'سامي محمد جوهر', 'نزيف مخي']), ['سامي جوهر', 'سامي محمد جوهر']);
  // A person of the Middle Ages has other names by right (a throne name, a nickname).
  assert.deepEqual(person(['المظفر قطز', 'سيف الدين'], { start: { y: 1230, p: 'year' } }), ['المظفر قطز', 'سيف الدين']);
});

test('a Persian, Urdu or Kurdish name is read in its own letters; an Arabic one as it stands', () => {
  const kept = (names: { t: string; lang: string }[]) => {
    const rec = { id: 'person/test', kind: 'person', label: 'Test', names: names.map((n) => ({ ...n, s: 0 })), prov: { by: 'ingest/wikidata', v: 1 } } as Record<string, unknown>;
    guardNames(rec, { reviewed: {}, wrong: {} });
    return (rec.names as { t: string }[]).map((n) => n.t);
  };
  // yeh and kaf: "یحیی" and "ملک" are "يحيى" and "ملك" with the letters of the language.
  for (const lang of ['fa', 'ur', 'ckb', 'ps', 'ota']) assert.deepEqual(kept([{ t: 'يحيى', lang: 'ar' }, { t: 'یحیی', lang }]), ['يحيى', 'یحیی'], lang);
  assert.deepEqual(kept([{ t: 'ملك', lang: 'ar' }, { t: 'ملک', lang: 'fa' }]), ['ملك', 'ملک']);
  assert.deepEqual(kept([{ t: 'یحیی', lang: 'fa' }, { t: 'نزیف مخی', lang: 'fa' }]), ['یحیی'], 'a name that shares nothing is still dropped');
});

test('two spellings of one name stay, and an approved name stays', () => {
  assert.ok(related('علي جاجارين', 'علي قاقرين'));
  assert.ok(related('رودوكاناكس', 'رودو كناكس'));
  assert.ok(!related('محمود شلتوت', 'الإمام الأكبر'));
  // A stage name shares no word with the name. It stays only when a reader approved it for this record.
  const stage = () => ({ id: 'person/adel-emam', kind: 'person', label: 'Adel Emam', names: [{ t: 'عادل إمام', lang: 'ar', s: 0 }, { t: 'الزعيم', lang: 'ar', s: 0 }], prov: { by: 'ingest/wikidata', v: 1 } });
  const approved = stage() as unknown as Record<string, unknown>;
  guardNames(approved, { reviewed: { 'person/adel-emam': [stage().names[1].t] }, wrong: {} });
  assert.equal((approved.names as unknown[]).length, 2);
  const unread = stage() as unknown as Record<string, unknown>;
  guardNames(unread, { reviewed: {}, wrong: {} });
  assert.deepEqual((unread.names as { t: string }[]).map((n) => n.t), [stage().names[0].t]);
  const wrong = stage() as unknown as Record<string, unknown>;
  guardNames(wrong, { reviewed: {}, wrong: { 'person/adel-emam': [stage().names[0].t] } });
  assert.deepEqual((wrong.names as { t: string }[]).map((n) => n.t), [stage().names[1].t]);
  // The line of a record goes through the same guard with the lists of the museum, which do not know this record.
  const line = JSON.parse(recordLine(stage() as unknown as Rec)) as Rec;
  assert.equal(line.names?.length, 1);
});

test('a note in brackets and a birthday are no names', () => {
  assert.deepEqual(person(['أحمد سمير', 'أحمد سمير (لاعب كرة قدم مواليد ١٩٨١)', 'أحمد سمير مواليد ١٩٨١']), ['أحمد سمير']);
  assert.deepEqual(person(['عملة جنيه (مغناطيسية) (2005)']), ['عملة جنيه']);
});

test('the words of the list are found in a name, also with vowel marks and beside a real name', () => {
  // The words themselves do not stand in the repository: the test takes a harmless word and its hash.
  assert.equal(wordHash('الكِتاب'), wordHash('الكتاب'));
  assert.ok(!holdsInsult('محمد عبد الوهاب', true));
});

test('a name is cut into its words in every script, and no letter is lost', () => {
  for (const [name, want] of [
    ['Şükrü Saraçoğlu', ['şükrü', 'saraçoğlu']], ['Işık Yıldız', ['işık', 'yıldız']], ['İnönü', ['inönü']],
    ['خواجہ معین الدین چشتی', ['خواجہ', 'معین', 'الدین', 'چشتی']], ['ڈاکٹر شاہ نواز بھٹو', ['ڈاکٹر', 'شاہ', 'نواز', 'بھٹو']],
    ['Şêx Mehmûd Berzencî', ['şêx', 'mehmûd', 'berzencî']], ['شێخ مەحموودی حەفید', ['شێخ', 'مەحموودی', 'حەفید']],
    ['Pangeran Diponegoro', ['pangeran', 'diponegoro']], ["Syafi'i Ma'arif", ['syafi', 'ma', 'arif']],
    ['ꦱꦸꦭ꧀ꦠꦤ꧀ ꦲꦒꦸꦁ', ['ꦱꦸꦭ꧀ꦠꦤ꧀', 'ꦲꦒꦸꦁ']], ['مُحَمَّد بن القاسم', ['محمد', 'بن', 'القاسم']],
  ] as const) assert.deepEqual(words(name), want, name);
  // One letter as one character, and as a letter with its mark.
  assert.deepEqual(words('Şükrü'.normalize('NFD')), words('Şükrü'));
});

test('an insult is found beside a name of any script, and no name loses its form', () => {
  // "zzinsult" is the one word of Testland's list.
  for (const name of ['Şükrü', 'خواجہ', 'شێخ', 'Şêx', 'Soekarno', 'ꦱꦸꦭ꧀ꦠꦤ꧀', 'محمد']) {
    assert.ok(holdsInsult(`${name} zzinsult`), name);
    assert.ok(!holdsInsult(name, true), name);
  }
  // A longer word that holds the word is another word: before, a Turkish letter cut it out.
  assert.ok(!holdsInsult('şzzinsultğ'));
  const names = ['نواز شریف', 'میاں نواز شریف', 'نواز شريف'];
  assert.deepEqual(person(names), names);
  assert.ok(related('شێخ مەحموود', 'شيخ محمود'));
});

test('a description in Arabic letters, or one that calls a home a slum, is not shown', () => {
  assert.ok(unfitDescription('place/x', 'منطقة في القاهرة'));
  assert.ok(unfitDescription('place/x', 'Slum area in Cairo'));
  assert.ok(!unfitDescription('place/x', 'Quarter of Cairo (القاهرة)'));
  assert.ok(!unfitDescription('source/x', 'كتاب في التاريخ'));
});

test('no record in the repository would change if it were written again', () => {
  const changed: string[] = [];
  for (const cls of readdirSync(join(ROOT, 'data'))) {
    for (const f of readdirSync(join(ROOT, 'data', cls)).filter((x) => x.endsWith('.jsonl'))) {
      for (const line of readFileSync(join(ROOT, 'data', cls, f), 'utf8').split('\n')) if (line && recordLine(JSON.parse(line) as Rec) !== line) changed.push(line.slice(0, 60));
    }
  }
  assert.deepEqual(changed.slice(0, 5), [], 'run: node tools/ingest/retidy.ts');
});

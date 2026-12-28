// The table of scripts (site/lib/scripts.ts), the marks that it gives to a page, and the check `scripts`. The words are
// real words of each script, written as code points, so that the test does not depend on a typeface or an editor.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isolate, markScripts } from '../site/lib/html.ts';
import { langOf, runsOf, scriptById, scriptOfCode, SCRIPTS, scriptsIn } from '../site/lib/scripts.ts';
import { missingLetters, nameFaults, parseRange, scriptFaults } from '../tools/check/scripts.ts';

const WORDS: [id: string, dir: 'ltr' | 'rtl', word: string][] = [
  ['arab', 'rtl', '\u0645\u062f\u064a\u0646\u0629'], // madina, "city"
  ['hebr', 'rtl', '\u05e9\u05dc\u05d5\u05dd'], // shalom, "peace"
  ['syrc', 'rtl', '\u072b\u0720\u0721\u0710'], // shlama, "peace"
  ['xsux', 'ltr', '\u{1202d}\u{12097}'], // the signs AN and EN
  ['sarb', 'rtl', '\u{10a63}\u{10a68}\u{10a61}'],
  ['java', 'ltr', '\ua997\ua9ae'], // jawa
  ['mero', 'rtl', '\u{10980}\u{10981}'],
  ['merc', 'rtl', '\u{109a0}\u{109a1}'],
  ['egyp', 'ltr', '\u{13000}\u{13001}'],
  ['ethi', 'ltr', '\u1230\u120b\u121d'], // selam, "peace"
];

test('each script is found by its code points, with its direction', () => {
  for (const [id, dir, word] of WORDS) {
    assert.deepEqual(scriptsIn(word).map((s) => [s.id, s.dir]), [[id, dir]], id);
    assert.equal(scriptById(id)?.dir, dir);
  }
  assert.deepEqual(scriptsIn('Plain, \u00e9\u1e25\u012b 1912'), []);
});

test('no code point belongs to two scripts, and every range is the right way round', () => {
  const all = SCRIPTS.flatMap((s) => s.ranges.map(([a, b]) => ({ id: s.id, a, b }))).sort((x, y) => x.a - y.a);
  for (const [i, r] of all.entries()) {
    assert.ok(r.a <= r.b, r.id);
    if (i) assert.ok(all[i - 1]!.b < r.a, `${all[i - 1]!.id} and ${r.id} share a code point`);
  }
  assert.equal(new Set(SCRIPTS.map((s) => s.id)).size, SCRIPTS.length);
  assert.equal(scriptOfCode(0x41), undefined);
});

test('a page marks a word of any script with a language, and isolates a word that runs from right to left', () => {
  for (const [id, dir, word] of WORDS) {
    const lang = langOf(id);
    assert.equal(markScripts(`x ${word} y`), dir === 'rtl' ? `x <bdi lang="${lang}" dir="rtl">${word}</bdi> y` : `x <span lang="${lang}">${word}</span> y`, id);
  }
  // The test museum names the language of its Syriac; a script that it does not name is marked as a script alone.
  assert.equal(langOf('syrc'), 'syc');
  assert.equal(langOf('sarb'), 'und-Sarb');
});

test('two scripts side by side are two runs, and a title without markup is isolated by signs', () => {
  const [ar, , sy] = WORDS.map((w) => w[2]);
  assert.deepEqual(runsOf(`${ar} ${sy}`).filter((r) => r.script).map((r) => r.script!.id), ['arab', 'syrc']);
  assert.match(isolate(`Town (${ar})`), /[\u2066-\u2068].*\u2069/);
  assert.equal(isolate('Town (plain)'), 'Town (plain)');
});

test('the check of names: a declared script, a language and a typeface that holds the letters', () => {
  const word = WORDS[2]![2];
  const fonts = [{ script: 'syrc', range: 'U+700-74F' }];
  assert.deepEqual(nameFaults({ t: word, lang: 'syc' }, new Set(['syrc']), fonts), []);
  assert.deepEqual(nameFaults({ t: 'Town', lang: 'en' }, new Set(), []), []);
  assert.match(nameFaults({ t: word, lang: 'syc' }, new Set(['arab']), fonts).join(), /does not declare the script "syrc"/);
  assert.match(nameFaults({ t: word }, new Set(['syrc']), fonts).join(), /no language/);
  assert.match(nameFaults({ t: word, lang: 'en' }, new Set(['syrc']), fonts).join(), /the language "en"/);
  assert.match(nameFaults({ t: word, lang: 'syc' }, new Set(['syrc']), [{ script: 'syrc', range: 'U+700-71F' }]).join(), /U\+72B/);
  // Without a typeface of the museum the device draws the letters: that is a note of the check and no fault.
  assert.deepEqual(missingLetters(word, []), []);
  assert.deepEqual(parseRange('U+600-6FF, U+750'), [[0x600, 0x6ff], [0x750, 0x750]]);
});

test('the check of a built page: right-to-left text is isolated, with its parentheses whole', () => {
  const ar = WORDS[0]![2];
  assert.deepEqual(scriptFaults(`<p>Town <bdi lang="ar" dir="rtl">${ar}</bdi></p>`), []);
  assert.match(scriptFaults(`<p>Town ${ar}</p>`).join(), /nothing isolates/);
  assert.match(scriptFaults(`<p>Town (<bdi lang="ar" dir="rtl">${ar})</bdi></p>`).join(), /parenthesis/);
  assert.deepEqual(scriptFaults('<p>Plain (text)</p>'), []);
});

test('RTL runs keep internal closing brackets and leave outer punctuation alone', () => {
  const label = 'أحمد رضا (سياسي)';
  assert.equal(markScripts(label + ' — Arabic Wikipedia'), '<bdi lang="ar" dir="rtl">' + label + '</bdi> — Arabic Wikipedia');
  assert.equal(runsOf('(' + label + ')')[1]?.text, label);
  assert.equal(runsOf('س [ص (ع)]')[0]?.text, 'س [ص (ع)]');
  assert.equal(runsOf('Town (مدينة)')[1]?.text, 'مدينة');
});

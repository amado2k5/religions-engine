// The search in the words of the sacred texts (site/scripts/search-lines.js, site/lib/lines.ts, order R-11).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { anchorsOf } from '../site/lib/lines.ts';
import { useRules } from '../site/scripts/search-keys.js';
import { lineFile, lineKeys, lineLookup, lineSnippet, lineUrl, lineWords, signsFirst, type FoundLine, type LineIndex, type LineWords } from '../site/scripts/search-lines.js';

useRules({ words: ['en'], folds: [['כ', 'ך'], ['מ', 'ם'], ['נ', 'ן'], ['ksh', 'x'], ['sh', 's'], ['ri', 'r'], ['dh', 'd'], ['am$', 'a$', '']] });

/** An index of some lines in memory. The words are made up, but for single words of a dictionary. */
function build(texts: string[]) {
  const files = new Map<string, LineWords>();
  const names: string[] = [];
  texts.forEach((said, n) => { for (const k of lineKeys(said)) {
    const name = lineFile(k);
    let f = files.get(lineUrl(name));
    if (!f) { f = { v: 1, w: {} }; files.set(lineUrl(name), f); names.push(name); }
    (f.w[k] ??= []).push(n);
  } });
  const index: LineIndex = { v: 1, n: texts.length, per: 32, files: names, split: [], below: {} };
  const asked: string[] = [];
  const load = (url: string) => { asked.push(url); return files.get(url) ?? null; };
  return { index, files, asked, find: async (q: string) => (await lineLookup(q, index, load)).hits };
}
const marked = (said: string, q: string) => lineSnippet(said, lineWords(q));

test('points and accents are left out of the question and stand in the answer', async () => {
  const lines = ['בָּרָא שָׁלוֹם', 'Ἐν ἀρχῇ λόγος', 'dukkhaṁ ariyasaccaṁ'];
  const { find } = build(lines);
  for (const q of ['שלום', 'שָׁלוֹם', 'שלום ברא']) assert.deepEqual(await find(q), [0], q);
  for (const q of ['λογος', 'λόγος', 'ΛΟΓΟΣ', 'εν αρχη']) assert.deepEqual(await find(q), [1], q);
  for (const q of ['dukkham', 'dukkhaṁ', 'DUKKHA', 'ariya']) assert.deepEqual(await find(q), [2], q);
  assert.deepEqual(marked(lines[0]!, 'שלום'), [['בָּרָא ', false], ['שָׁלוֹם', true]]);
  assert.equal(marked(lines[1]!, 'αρχη').map(([t]) => t).join(''), lines[1]);
});

test('the vowels of the scripts of India are letters, and the signs of chant are not', async () => {
  const { find } = build(['अ॒ग्निम् ई॑ळे', 'अगना']);
  assert.deepEqual(await find('अग्निम्'), [0]);
  assert.deepEqual(await find('अगना'), [1]);
});

test('a script without spaces is found by its letters, also inside a run', async () => {
  const lines = ['如是我聞一時佛在', '時佛告諸比丘', '佛'];
  const { find } = build(lines);
  assert.deepEqual(await find('一時佛'), [0]);
  assert.deepEqual(await find('比丘'), [1]);
  assert.deepEqual(await find('佛'), [0, 1, 2]);
  assert.deepEqual(await find('丘'), [1]);
  assert.deepEqual(marked(lines[1]!, '比丘'), [['時佛告諸', false], ['比丘', true]]);
  assert.deepEqual(marked('如是', '如是 x'), [['如是', true]]);
});

test('every word must stand in a line; whole words come first; another spelling answers only when the word stands nowhere', async () => {
  const { find } = build(['The made light of days', 'A light', 'lightning', 'dharmakshetre', 'krsna']);
  assert.deepEqual(await find('light'), [0, 1, 2]);
  assert.deepEqual(await find('light days'), [0]);
  assert.deepEqual(await find('light nowhere'), []);
  assert.deepEqual(await find('nowhere'), []);
  assert.deepEqual(await find('dharmaksetre'), []);
  assert.deepEqual(await find('krishna'), [4]);
  assert.deepEqual(await find('...'), []);
});

test('the lines with the typed signs stand first, and the others stay', () => {
  const line = (said: string): FoundLine => ['/x/#a', 'X', '1', 'Test', said, 'he', 'rtl'];
  const [a, b] = [line('שֵׁם'), line('שָׁם')];
  assert.deepEqual(signsFirst([a, b], lineWords('שָׁם')), [b, a]);
  assert.deepEqual(signsFirst([a, b], lineWords('שם')), [a, b]);
});

test('a file that does not come is a failure, and not "nothing found"; no file is asked for a word that no line begins with', async () => {
  const { index, asked, find } = build(['light']);
  assert.equal((await lineLookup('light', index, () => null)).failed, true);
  asked.length = 0;
  assert.deepEqual(await find('zebra'), []);
  assert.deepEqual(asked, []);
});

test('a long line shows the part with the word, cut at spaces, and loses no sign', () => {
  const long = `${'one two '.repeat(60)}target ${'three four '.repeat(60)}`.trim();
  const parts = marked(long, 'target');
  assert.deepEqual(parts.at(0), ['… ', false]);
  assert.deepEqual(parts.at(-1), [' …', false]);
  assert.ok(parts.some(([t, hit]) => hit && t === 'target'));
  assert.ok(long.includes(parts.slice(1, -1).map(([t]) => t).join('')));
});

test('a line leads to its element: that of its version, else that of its reference', () => {
  const at = anchorsOf('<article data-version="a"><p id="a1" data-seg="1:1"></p></article><article data-version="b"><p id="b1" data-seg="1:1"></p><p data-seg="1:2"></p></article>');
  assert.deepEqual([at('a', '1:1'), at('b', '1:1'), at('c', '1:1'), at('b', '1:2')], ['a1', 'b1', 'a1', undefined]);
});

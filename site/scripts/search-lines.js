// The search in the words of the sacred texts, line by line. The build and the search page both use this file, so a line is cut into words in one way only.
//
// Points, accents and vowel signs are left out of the question and of the index, and stand in the answer as the edition prints them. A visitor who types
// them gets the lines that have them first. A script that writes no space between words (Chinese, Thai, Burmese and others) is filed by pairs of letters.
// The files are read from this site alone: the words that a visitor types leave the browser no more than here, as the name of a small file.

import { norm, soundOf } from './search-keys.js';

const SPACELESS = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u;
const LETTER = /[\p{L}\p{N}]/u;
/** Signs that stand inside a word and are no letter: the word goes on. */
const INSIDE = /[\p{M}\u200c\u200d\u2019'\u02bc\u02be\u02bf\u00ad\u0640]/u;
/** The points of Hebrew and Syriac and the signs of Vedic chant, for a museum whose own rules do not name them. In the scripts of India the other signs are vowels and stay. */
const POINTS = /[\u0591-\u05bd\u05bf\u05c1\u05c2\u05c4\u05c5\u05c7\u0711\u0730-\u074a\u0951\u0952\u1cd0-\u1cff]/gu;

/** One word without its signs: the plain form of the names (schema/search.json serves both), and one form for the last sigma. */
const plain = (text) => norm(text.normalize('NFKD').replace(POINTS, '')).replace(/\s+/g, '').replaceAll('ς', 'σ');

/**
 * The words of a text, each with its place: `from` and `to` are places in `text`. `w` is the word without its signs. `marked` is the word with them, in the
 * composed form, so that a question with signs finds the same signs first. `apart`: a run of a script without spaces, and `places` says where each of its letters stands.
 */
export function lineWords(text) {
  const out = [];
  let word = null;
  const end = (at) => {
    if (!word) return;
    const raw = text.slice(word.from, at);
    if (!word.apart) word.w = plain(raw);
    word.to = at;
    word.marked = raw.normalize('NFC').toLowerCase();
    if (word.w) out.push(word);
    word = null;
  };
  let at = 0;
  for (const ch of text) {
    const inside = INSIDE.test(ch);
    const apart = SPACELESS.test(ch);
    if (LETTER.test(ch) || (inside && word)) {
      // A letter of a script without spaces beside a letter of another script: two words.
      if (word && !inside && word.apart !== apart) end(at);
      word ??= { w: '', from: at, to: at, marked: '', apart, places: [] };
      if (word.apart) for (const c of plain(ch)) { word.w += c; word.places.push(at); }
    } else end(at);
    at += ch.length;
  }
  end(at);
  return out;
}

/** The keys of a word: itself, or each pair of its letters where the script has no spaces. A single letter is a key only there. */
export function keysOfWord(word) {
  const letters = [...word.w];
  if (!word.apart) return letters.length > 1 ? [word.w] : [];
  return letters.length === 1 ? [word.w] : letters.slice(0, -1).map((c, i) => c + letters[i + 1]);
}
/** The words of a line as they are filed, each once. The last letter of a run is filed too: no pair begins with it. */
export const lineKeys = (text) => [...new Set(lineWords(text).flatMap((word) => (word.apart ? [...keysOfWord(word), [...word.w].at(-1)] : keysOfWord(word))))];

/** The files of the pairs of a script without spaces: a file for each letter would be a thousand small files. */
const PAIRS = 32;
const apartKey = (key) => SPACELESS.test([...key][0]);
/** The first letters of a word as it sounds (the folds of the museum in Latin letters), so that two spellings of one word lie in one file. */
const beginOf = (key) => { const s = [...soundOf(key, true)]; return s.length > 1 ? s : [...key]; };
/** Two spellings of one word. */
const alike = (a, b) => { const s = soundOf(a); return [...s].length > 1 && s === soundOf(b); };
/** The file that holds a word: its first two letters, or three where the build has cut that file (`split` of the index). A letter says its own script. */
export function lineFile(key, split = []) {
  if (apartKey(key)) return `pairs${key.codePointAt(0) % PAIRS}`;
  const s = beginOf(key);
  const two = s.slice(0, 2).join('');
  return split.includes(two) && s.length > 2 ? s.slice(0, 3).join('') : two;
}
const codes = (s) => [...s].map((c) => (/[a-z0-9]/.test(c) ? c : `u${c.codePointAt(0).toString(16)}`)).join('');
export const lineUrl = (name) => `/search/lines/w/${codes(name)}.json`;
export const linesUrl = (n, per) => `/search/lines/p/${Math.floor(n / per)}.json`;

/** From this many letters on, the beginning of a word finds it: two where a letter is a syllable or a consonant, three in the Latin letters. */
const begins = (w) => [...w].length >= (/^[a-z0-9]+$/.test(w) ? 3 : 2);

/**
 * Looks a question up in the lines. `index` is /search/lines/index.json, `load(url)` gives the JSON of a file, or null. A line answers when it holds every
 * word of the question. First stand the lines that have the words as they are typed, whole and with their signs; then the others, in the order of the texts.
 * `failed` is true when a file that the index names did not come.
 */
export async function lineLookup(q, index, load) {
  const asked = lineWords(q);
  const keys = [...new Map(asked.flatMap((word) => keysOfWord(word).map((k) => [k, { k, word }]))).values()];
  if (!keys.length || !index?.n) return { asked, hits: [], failed: false };
  let failed = false;
  let left;
  const points = new Map();
  for (const { k, word } of keys) {
    const own = lineFile(k, index.split);
    // The beginning of a word that ends before the cut: the longer words lie in the files below.
    const names = [own, ...(index.below?.[own] ?? [])].filter((name) => index.files.includes(name));
    const exact = new Map();
    const like = new Map();
    const put = (to, list, p) => { for (const n of list) to.set(n, Math.max(to.get(n) ?? 0, p)); };
    for (const name of names) {
      const file = await load(lineUrl(name));
      if (!file) { failed = true; continue; }
      for (const [w, list] of Object.entries(file.w)) {
        if (w === k) put(exact, list, 3);
        else if (word.apart) { if ([...k].length === 1 && w.startsWith(k)) put(exact, list, 3); }
        else if (begins(k) && w.startsWith(k)) put(exact, list, 2);
        else if (alike(w, k)) put(like, list, 1);
      }
    }
    // Another spelling of the word answers only when the word itself stands nowhere.
    const found = exact.size ? exact : like;
    left = left ? new Set([...left].filter((n) => found.has(n))) : new Set(found.keys());
    for (const [n, p] of found) points.set(n, (points.get(n) ?? 0) + p);
  }
  return { asked, hits: [...left].sort((a, b) => points.get(b) - points.get(a) || a - b), failed };
}

/** The words of a line in pieces, `[text, true]` for one that answers: exactly as the edition prints them, not one sign more or less. A long line shows the part with the words, with an ellipsis. */
export function lineSnippet(text, asked, room = 260) {
  const spans = [];
  for (const word of lineWords(text)) for (const a of asked) {
    if (a.apart !== word.apart) continue;
    if (a.apart) {
      for (let i = word.w.indexOf(a.w); i >= 0; i = word.w.indexOf(a.w, i + 1)) {
        const last = i + a.w.length;
        let stop = last < word.places.length ? word.places[last] : word.to;
        // A sign belongs to the letter before it.
        while (stop < word.to && /\p{M}/u.test(text[stop])) stop++;
        spans.push([word.places[i], stop]);
      }
    } else if (word.w === a.w || (begins(a.w) && word.w.startsWith(a.w)) || alike(word.w, a.w)) spans.push([word.from, word.to]);
  }
  spans.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  let from = 0;
  let to = text.length;
  if (text.length > room) {
    const first = spans[0]?.[0] ?? 0;
    // The piece begins and ends at a space, and never between a letter and its sign.
    const start = first > room / 3 ? text.lastIndexOf(' ', Math.round(first - room / 3)) : -1;
    from = start > 0 ? start + 1 : 0;
    const stop = text.indexOf(' ', from + room);
    to = stop > 0 ? stop : text.length;
  }
  const out = [];
  let at = from;
  for (const [a, b] of spans) {
    if (a < at || b > to) continue;
    if (a > at) out.push([text.slice(at, a), false]);
    out.push([text.slice(a, b), true]);
    at = b;
  }
  if (at < to) out.push([text.slice(at, to), false]);
  if (from > 0) out.unshift(['… ', false]);
  if (to < text.length) out.push([' …', false]);
  return out;
}

/** Lines with the signs that the visitor typed stand before lines with other signs. `lines` are the loaded lines of the hits, in their order. */
export function signsFirst(lines, asked) {
  const typed = asked.map((a) => a.marked);
  const same = (text) => { const have = new Set(lineWords(text).map((w) => w.marked)); return typed.filter((m) => have.has(m)).length; };
  return lines.map((x, i) => ({ x, i, s: same(x[4]) })).sort((a, b) => b.s - a.s || a.i - b.i).map((e) => e.x);
}

/** What the search page shows for a question: the first `most` lines, how many there are, and `failed` when a file did not come. */
export async function readLines(q, index, load, most) {
  if (!index) return { failed: true };
  const got = await lineLookup(q, index, load);
  const lines = await Promise.all(got.hits.slice(0, Math.max(most, 60)).map(async (n) => (await load(linesUrl(n, index.per)))?.l[n % index.per]));
  if (got.failed || lines.some((x) => !x)) return { failed: true };
  return { lines: signsFirst(lines, got.asked).slice(0, most), all: got.hits.length, asked: got.asked };
}
/** The part of the search page with the lines. `wanted`: the visitor asked for it, so an empty answer is said too. `again` looks up more. */
export function linesPart({ q, found, most, wanted, S, say, el, again }) {
  if (found.failed) return [el('p', {}, S.linesFailed)];
  if (!found.all) return wanted ? [el('p', {}, say(S.linesNone, q))] : [];
  const part = [el('h2', { id: 'in-the-words' }, found.all === 1 ? say(S.linesOne, q) : say(S.lines, found.all, q)), el('p', {}, S.linesHelp),
    el('ul', { class: 'rows' }, ...found.lines.map(([url, title, ref, version, said, lang, dir]) => el('li', {},
      el('a', { href: url }, `${title}, ${ref}`), el('span', { class: 'meta' }, version),
      el('p', { lang, dir }, ...lineSnippet(said, found.asked).map(([piece, hit]) => (hit ? el('mark', {}, piece) : piece))))))];
  const left = found.all - found.lines.length;
  if (left > 0) {
    const more = el('button', { type: 'button' }, say(S.linesMore, Math.min(left, 12)));
    more.addEventListener('click', () => again(q, most + 12));
    part.push(more);
  }
  return part;
}

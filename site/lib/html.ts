// A very small HTML builder. `h` is a tagged template: every value put into it is escaped, unless it is a `Raw`
// (the result of another `h`, or of `raw()`). Arrays are joined. null, undefined and false give nothing.
// A string that lands in the text of an element also gets its words in other scripts marked (see markScripts).
import { t } from './strings.ts';
import { ANY_SCRIPT, langOf, latinLetters, RTL_CLASS, runsOf, type Script } from './scripts.ts';

export class Raw {
  readonly s: string;
  constructor(s: string) { this.s = s; }
  toString(): string { return this.s; }
}

const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ESC[c]);
}

export function raw(s: string): Raw {
  return new Raw(s);
}

// ---- Other scripts are marked with their language ------------------------------------------------------------
// A label or a description from a source can hold a word in another script. Wherever `h` puts a string into the text
// of a page, each run of such a script gets an element that names its language (WCAG 3.1.2), so a screen reader
// changes its voice, the browser takes the right typeface, and a right-to-left run does not move the brackets beside
// it. No template has to remember it. The scripts are the rows of scripts.ts; the languages are the museum's.
const BRACKETED = new RegExp(`\\(([^()]*[${RTL_CLASS}][^()]*)\\)`, 'gu');
/**
 * For text that takes no markup (a title, a description): a parenthesis that touches right-to-left letters is put
 * between U+2066 and U+2069, so that the brackets stay on the sides where the English sentence put them.
 */
export function isolate(text: string): string {
  return text.includes('(') ? text.replace(BRACKETED, '\u2066($1)\u2069') : text;
}

/** One run in the element that names its language: `<bdi>` for a script from right to left, `<span>` for the others. */
export function tagRun(script: Script, escaped: string, lang: string = langOf(script.id)): string {
  return script.dir === 'rtl' ? `<bdi lang="${lang}" dir="rtl">${escaped}</bdi>` : `<span lang="${lang}">${escaped}</span>`;
}

// One word of Latin letters (with its marks and a hyphen inside) that holds a letter which the museum sets in another
// typeface: the word is marked whole, so that one letter does not stand out of it.
let latin: { any: RegExp; word: RegExp; lang: string } | null | undefined;
function latinWords(): { any: RegExp; word: RegExp; lang: string } | null {
  if (latin !== undefined) return latin;
  const l = latinLetters();
  if (!l) return (latin = null);
  const set = [...l.letters].map((c) => `\\u{${c.codePointAt(0)!.toString(16)}}`).join('');
  return (latin = { any: new RegExp(`[${set}]`, 'u'), lang: l.lang,
    word: new RegExp(`[\\p{Script=Latin}\\p{M}\\u02b7-]*[${set}][\\p{Script=Latin}\\p{M}\\u02b7${set}-]*`, 'gu') });
}

/** Marks each run of another script in text that is already escaped. */
export function markScripts(escaped: string): string {
  let out = escaped;
  if (ANY_SCRIPT.test(escaped)) {
    out = '';
    for (const r of runsOf(escaped)) out += r.script ? tagRun(r.script, r.text) : r.text;
  }
  const words = PLAIN_ASCII.test(escaped) ? null : latinWords();
  return words?.any.test(out) ? out.replace(words.word, (m) => `<span lang="${words.lang}">${m}</span>`) : out;
}
const PLAIN_ASCII = /^[\x00-\x7f]*$/;

// Where a value lands decides what may be done with it. In the text of an element, runs are marked. Inside a tag
// (an attribute value), inside an element that takes no markup (title, script, style, textarea, option), and inside
// an element that already names a language, the value is only escaped.
const TEXT = 0, PLAIN = 1;
const NO_MARKUP = new Set(['title', 'script', 'style', 'textarea', 'option']);
const TAG = /<(\/?)([a-zA-Z][a-zA-Z0-9]*)|>|\slang=/g;
const places = new WeakMap<TemplateStringsArray, Uint8Array>();

function placesOf(strings: TemplateStringsArray): Uint8Array {
  let c = places.get(strings);
  if (c) return c;
  c = new Uint8Array(Math.max(strings.length - 1, 0));
  let inTag = false, closing = false, name = '', tagHasLang = false;
  let noMarkup = false, langElement = '';
  for (let i = 0; i < strings.length - 1; i++) {
    for (const m of strings[i].matchAll(TAG)) {
      if (m[0] === '>') {
        if (!inTag) continue;
        inTag = false;
        if (NO_MARKUP.has(name)) noMarkup = !closing;
        if (!closing && tagHasLang && name !== 'html') langElement = name;
        else if (closing && name === langElement) langElement = '';
      } else if (m[2]) {
        inTag = true; closing = m[1] === '/'; name = m[2].toLowerCase(); tagHasLang = false;
      } else if (inTag) tagHasLang = true;
    }
    c[i] = inTag || noMarkup || langElement !== '' ? PLAIN : TEXT;
  }
  places.set(strings, c);
  return c;
}

function put(v: unknown, place: number): string {
  if (v === null || v === undefined || v === false || v === true) return '';
  if (v instanceof Raw) return v.s;
  if (Array.isArray(v)) { let out = ''; for (const x of v) out += put(x, place); return out; }
  if (typeof v === 'number') return String(v);
  const e = esc(String(v));
  return place === TEXT ? markScripts(e) : e;
}

export function h(strings: TemplateStringsArray, ...values: unknown[]): Raw {
  const place = placesOf(strings);
  let out = strings[0];
  for (let i = 0; i < values.length; i++) out += put(values[i], place[i]) + strings[i + 1];
  return new Raw(out);
}

/** Joins parts with a separator, leaving out empty ones. The result is for the text of an element. */
export function join(parts: unknown[], sep: Raw | string): Raw {
  const kept = parts.map((x) => put(x, TEXT)).filter((s) => s !== '');
  return new Raw(kept.join(sep instanceof Raw ? sep.s : esc(sep)));
}

/** A number with its groups of three: 22,639. The sign between the groups and the sign before a fraction are the museum's strings. */
export function num(n: number): string {
  return n.toLocaleString('en-US').replace(/[,.]/g, (c) => t(c === ',' ? 'number.group' : 'number.decimal'));
}

/** "1 object", "3 objects". */
export function count(n: number, one: string, many: string): string {
  return `${num(n)} ${n === 1 ? one : many}`;
}

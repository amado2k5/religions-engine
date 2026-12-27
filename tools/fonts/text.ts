// What the typefaces of a museum must set: the characters of the built pages, each under the script whose face sets it, and what the
// style sheets say of typefaces. The command `museum fonts:subset` and the check `fonts` read the same text by this one file.
import { runsOf, scriptOfCode, subtag } from '../../site/lib/scripts.ts';
import { matches, rightmost, type Compound, type Setting } from './selectors.ts';

/** The id of a script (site/lib/scripts.ts), or `latn` for the script of the page. */
export type Need = Map<string, Set<number>>;
/** The museum's own languages of scripts, from museum.json: "ar" → "arab". */
export type Langs = ReadonlyMap<string, string>;

/** Each combining mark with the characters that it follows. */
export type Marks = Map<number, Set<number>>;
/**
 * The characters that one setting shows. `chain` is the elements around the text that can change its typeface by their language: `<html>`, then
 * each one with `lang` or `dir`, and each `<bdi>`. `pairs` are the marks with their bases (`pairOf`).
 */
export type Run = { chain: readonly Setting[]; italic: boolean; codes: Set<number>; pairs: Set<number> };
export type Text = { need: Need; marks: Marks; runs: Map<string, Run>; faults: string[]; /** What `style` attributes and `<style>` elements say, as rules of a style sheet. */ css: Set<string> };
/** A base letter and its mark as one number. */
export const pairOf = (base: number, mark: number): number => base * 0x200000 + mark;
export const pairIn = (pair: number): [base: number, mark: number] => [Math.floor(pair / 0x200000), pair % 0x200000];

const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0', shy: '\u00ad', ndash: '–', mdash: '—', hellip: '…', middot: '·', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', times: '×', copy: '©', larr: '←', rarr: '→', thinsp: '\u2009', zwj: '\u200d', zwnj: '\u200c', lrm: '\u200e', rlm: '\u200f' };
const decode = (s: string, unknown: (name: string) => void): string => (s.includes('&') ? s.replace(/&(?:#(\d+)|#x([0-9a-f]+)|([a-z][a-z0-9]*));/gi, (whole, dec: string | undefined, hex: string | undefined, name: string | undefined) => {
  if (name !== undefined) { if (!Object.hasOwn(NAMED, name)) unknown(whole); return NAMED[name] ?? whole; }
  const n = dec ? Number(dec) : parseInt(hex!, 16);
  return n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : '\ufffd';
}) : s);

const COMMON = /[\p{Script=Common}\p{Script=Inherited}]/u;
/** Characters that no face draws: controls, line ends, joiners, marks of direction, variation selectors. */
const UNDRAWN = /[\p{Cc}\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}]/u;
/** Private use, unassigned and broken: no face can be asked for them. */
const NOBODYS = /[\p{Co}\p{Cn}\p{Cs}\ufffd]/u;

/** The marks of a text, each with the character before it. A second mark belongs to the same character. */
export function addMarks(marks: Marks, text: string): number[] {
  const pairs: number[] = [];
  if (!/\p{M}/u.test(text)) return pairs;
  let base = 0;
  for (const ch of text) {
    const code = ch.codePointAt(0)!;
    if (/\p{M}/u.test(ch)) { if (base && !UNDRAWN.test(ch)) { let set = marks.get(code); if (!set) marks.set(code, set = new Set()); set.add(base); pairs.push(pairOf(base, code)); } } else if (!UNDRAWN.test(ch)) base = code; else if (code < 0x80) base = 0;
  }
  return pairs;
}

/** The script that a language tag names: by its script subtag, else as museum.json says. */
export function scriptOfLang(tag: string, langs: Langs): string {
  const low = tag.toLowerCase();
  return /^[a-z]{2,3}(?:-[a-z]{3})*-([a-z]{4})(?:-|$)/.exec(low)?.[1] ?? langs.get(low) ?? langs.get(low.split('-')[0]!) ?? 'latn';
}

/** The signs of the blocks "CJK Symbols and Punctuation" and "Halfwidth and Fullwidth Forms". */
const EAST = /[\u3000-\u303f\uff01-\uff0f\uff1a-\uff20\uff3b-\uff40\uff5b-\uff65]/u;

/**
 * Adds the characters of one piece of text. A letter belongs to its own script. A digit, a space, a sign of punctuation or a mark
 * belongs to every script: it goes with the letters around it, and in a piece without letters with the language of the element.
 */
export function addText(need: Need, text: string, around: string): void {
  let own: string | undefined;
  let latin = false;
  const common: number[] = [];
  const put = (script: string, code: number) => { let set = need.get(script); if (!set) need.set(script, set = new Set()); set.add(code); };
  for (const ch of text) {
    const code = ch.codePointAt(0)!;
    if (code < 0x80 ? code < 0x20 || code === 0x7f : UNDRAWN.test(ch)) continue;
    if (code < 0x80 ? !/[A-Za-z]/.test(ch) : COMMON.test(ch) || NOBODYS.test(ch)) { common.push(code); continue; }
    const script = scriptOfCode(code)?.id ?? 'latn';
    if (script === 'latn') latin = true; else own ??= script;
    put(script, code);
  }
  const home = latin ? 'latn' : own ?? around;
  // The full stops, commas and brackets of Chinese and Japanese belong to Chinese characters in any surroundings: a museum that leaves these to the
  // device leaves their signs to it too, also in a file of the search that says no language.
  for (const code of common) put(EAST.test(String.fromCodePoint(code)) ? 'hani' : home === 'latn' ? scriptOfCode(code)?.id ?? 'latn' : home, code);
}

const VOID = /^(?:area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)$/;
const TOKEN = /<!--[\s\S]*?-->|<(\/?)([a-z][\w:-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>|([^<]+)|</gi;
const ATTRIBUTE = /([^\s"'=<>\/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
/** The attributes whose words a visitor sees or hears, on every element. */
const SAID = new Set(['alt', 'title', 'aria-label', 'placeholder']);
/** The words of these stand in the attribute alone: a button of an old form, a choice, the name of a group of choices or of a track. */
const drawn = (tag: string, name: string, type: string): boolean => (name === 'value' ? tag === 'button' || (tag === 'input' && !/^(?:hidden|checkbox|radio|range|color|file|image)$/.test(type)) : name === 'label' && /^(?:option|optgroup|track)$/.test(tag));
/** The elements that a browser sets in italics by itself. */
const ITALIC = /^(?:i|em|cite|dfn|var|address)$/;

/** What the styles say that a reader of pages must know: the attributes that `content: attr()` prints, and who is in italics. */
export type Reading = Pick<StyleFacts, 'attributes' | 'italics'>;
const PLAIN: Reading = { attributes: [], italics: [] };

/** The text that a page shows or says: the words of its body, those of its attributes, and what its own `style` says. `faults` holds the characters that nobody can set, and the entities that this reader does not know. */
export function textOf(html: string, langs: Langs, styles: Reading = PLAIN): Text {
  const out: Text = { need: new Map(), marks: new Map(), runs: new Map(), faults: [], css: new Set() };
  const faults = new Set<string>();
  const read = (raw: string) => decode(raw, (e) => faults.add(`the entity ${e} is not read: write the character itself`));
  const take = (raw: string, at: Place) => {
    const text = read(raw);
    for (const ch of text) if (ch > '\u007f' && NOBODYS.test(ch) && !UNDRAWN.test(ch)) faults.add(`${nameOf(ch.codePointAt(0)!)} is ${/\p{Co}/u.test(ch) ? 'a private-use character: every font draws something else for it' : 'no assigned character of Unicode'}`);
    addRun(out, text, at.chain, at.italic, langs);
  };
  const attributesOf = (raw: string) => new Map([...raw.matchAll(ATTRIBUTE)].map((a) => [a[1]!.toLowerCase(), a[2] ?? a[3] ?? a[4] ?? ''] as const));
  type Place = { tag: string; chain: readonly Setting[]; italic: boolean };
  const top = attributesOf(/<html\b((?:[^>"']|"[^"]*"|'[^']*')*)>/i.exec(html)?.[1] ?? '');
  const lang = top.get('lang') ?? 'en';
  const root: Place = { tag: 'html', chain: [{ tag: 'html', lang, spoken: lang, dir: top.get('dir') }], italic: false };
  const start = html.search(/<body\b/i);
  // The styles of the page itself stand in its head or in its body.
  if (/<style\b/i.test(html)) for (const m of html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style\s*>/gi)) out.css.add(m[1]!);
  const body = html.slice(Math.max(0, start)).replace(/<(script|style)\b[\s\S]*?<\/\1\s*>/gi, '');
  const stack: Place[] = [];
  for (const m of body.matchAll(TOKEN)) {
    const around = stack.at(-1) ?? root;
    if (m[4] !== undefined) { take(m[4], around); continue; }
    if (!m[2]) continue;
    const tag = m[2].toLowerCase();
    if (m[1]) { const at = stack.findLastIndex((x) => x.tag === tag); if (at >= 0) stack.length = at; continue; }
    const attributes = m[3]!.trim() ? attributesOf(m[3]!) : NONE;
    const own = attributes.get('lang');
    const parent = around.chain.at(-1)!;
    const here: Setting = { tag, lang: own, spoken: own ?? parent.spoken, dir: attributes.get('dir') };
    const chain = own !== undefined || here.dir !== undefined || tag === 'bdi' ? [...around.chain, here] : around.chain;
    const self = { ...here, id: attributes.get('id'), classes: attributes.get('class')?.split(/\s+/) ?? [] };
    const said = (on: boolean) => styles.italics.some((x) => x.on === on && matches(x.on ? { ...x.compound, more: false } : x.compound, self));
    const place: Place = { tag, chain, italic: said(true) || ((around.italic || ITALIC.test(tag)) && !said(false)) };
    if (attributes.size) {
      const type = attributes.get('type')?.toLowerCase() ?? '';
      for (const [k, v] of attributes) if (v && (SAID.has(k) || styles.attributes.includes(k) || drawn(tag, k, type))) take(v, place);
      const style = attributes.get('style');
      if (style && /font|content|text-transform/i.test(style)) out.css.add(`${tag}${chain === around.chain ? '[style]' : `[lang|=${here.spoken}]`}{${read(style)}}`);
    }
    if (!VOID.test(tag) && !m[3]!.trimEnd().endsWith('/')) stack.push(place);
  }
  out.faults = [...faults];
  return out;
}
const NONE: ReadonlyMap<string, string> = new Map();

/** Adds a piece of text to a page under the elements around it. */
export function addRun(to: Text, text: string, chain: readonly Setting[], italic: boolean, langs: Langs): void {
  addText(to.need, text, scriptOfLang(chain.at(-1)!.spoken, langs));
  const key = `${chain.map((x) => `${x.tag}|${x.lang ?? ''}|${x.dir ?? ''}`).join('>')}${italic ? ' italic' : ''}`;
  let run = to.runs.get(key);
  if (!run) to.runs.set(key, run = { chain, italic, codes: new Set(), pairs: new Set() });
  for (const ch of text) { const code = ch.codePointAt(0)!; if (code < 0x80 ? code >= 0x20 && code !== 0x7f : !UNDRAWN.test(ch) && !NOBODYS.test(ch)) run.codes.add(code); }
  for (const pair of addMarks(to.marks, text)) run.pairs.add(pair);
}
/** The element that the kit puts around a run of a script (site/lib/html.ts, `tagRun`): it names the language, and `<bdi>` isolates the scripts from right to left. */
export function kitSetting(script: { id: string; dir: string }, langs: Langs): Setting {
  const lang = [...langs].find(([, id]) => id === script.id)?.[0] ?? `und-${subtag(script.id)}`;
  return script.dir === 'rtl' ? { tag: 'bdi', lang, spoken: lang, dir: 'rtl' } : { tag: 'span', lang, spoken: lang };
}
/** Text that a script of the museum puts into a page. It is taken to mark the other scripts as the kit does. */
export function addInserted(to: Text, text: string, langs: Langs, page = 'en'): void {
  const root: Setting = { tag: 'html', lang: page, spoken: page };
  for (const r of runsOf(text)) addRun(to, r.text, r.script ? [root, kitSetting(r.script, langs)] : [root], false, langs);
}

/** `"ṣ" (U+1E63)`. A character without a form is named by its number alone. */
export const nameOf = (code: number): string => {
  const [ch, n] = [String.fromCodePoint(code), `U+${code.toString(16).toUpperCase().padStart(4, '0')}`];
  return /[\p{L}\p{N}\p{P}\p{S}]/u.test(ch) ? `"${ch}" (${n})` : n;
};

/** One font stack: the families that a rule names, in their order. `conditional` is true inside `@media`, `@supports` and the like, and for what one page says of itself. */
export type Stack = { selector: string; families: string[]; conditional: boolean };
export type FaceRule = { family: string; urls: string[]; range: string };
export type StyleFacts = {
  stacks: Stack[]; faces: FaceRule[];
  /** The text that the styles print: `content`, `quotes`, the signs of a list. */ content: string;
  /** The attributes that `content: attr()` prints. */ attributes: string[];
  /** The rules that set text in italics or take it out. */ italics: { compound: Compound; on: boolean }[];
  /** True when a rule sets capitals: then a page shows letters that its text does not hold. */ capitals: boolean;
};

const SIZE = /^(?:[\d.]+(?:%|[a-z]+)?|(?:clamp|calc|min|max)\(.*\)|(?:x{1,3}-|xx-)?(?:small|large)|medium|smaller|larger)(?:\/.+)?$/i;
/** Cuts at a separator that stands in no parenthesis. */
function split(s: string, at: RegExp): string[] {
  const out = [''];
  let depth = 0;
  for (const c of s) { if (c === '(') depth++; if (c === ')') depth--; if (!depth && at.test(c)) out.push(''); else out[out.length - 1] += c; }
  return out.map((x) => x.trim()).filter(Boolean);
}

/** The rules of a style sheet in their order, whatever stands around them. The strings are held aside, so a brace is a brace. */
function rulesOf(css: string): { selector: string; body: string; conditional: boolean }[] {
  const out: { selector: string; body: string; conditional: boolean }[] = [];
  const stack: { prelude: string; own: { selector: string; body: string; conditional: boolean } }[] = [];
  let from = 0;
  const close = (to: number) => { const top = stack.at(-1); if (top) top.own.body += css.slice(from, to); };
  for (let i = 0; i < css.length; i++) {
    const c = css[i];
    if (c === ';') { close(i + 1); from = i + 1; } else if (c === '{') {
      const prelude = css.slice(from, i).trim();
      const above = stack.filter((x) => !x.prelude.startsWith('@')).at(-1)?.prelude;
      // A rule inside a rule: `&` is the selector around it.
      const selector = above === undefined || prelude.startsWith('@') ? prelude : prelude.includes('&') ? prelude.replaceAll('&', above) : `${above} ${prelude}`;
      const own = { selector: /^@(?:media|supports|container|layer|scope)/i.test(prelude) && above !== undefined ? above : selector, body: '', conditional: stack.some((x) => /^@(?!layer)/i.test(x.prelude)) || /^@(?!layer|font-face)/i.test(prelude) };
      out.push(own);
      stack.push({ prelude: prelude.startsWith('@') ? prelude : selector, own });
      from = i + 1;
    } else if (c === '}') { close(i); stack.pop(); from = i + 1; }
  }
  return out.filter((r) => r.body.trim());
}

/** The keywords that ask for a typeface of the system, and those that name none. */
const NO_STACK = /^(?:inherit|initial|unset|revert|revert-layer)$/i;

/** What the style sheets say of typefaces. The sheets are read together, because a stack may stand in a custom property of another sheet. `ofPages` is what single pages say of themselves (`Text.css`). */
export function readStyles(sheets: readonly string[], ofPages: readonly string[] = []): StyleFacts {
  const strings: string[] = [];
  // A string is held aside: it may hold a brace, a comma or a semicolon.
  const aside = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/"((?:[^"\\]|\\[\s\S])*)"|'((?:[^'\\]|\\[\s\S])*)'/g, (_m, a: string | undefined, b: string | undefined) => {
    strings.push((a ?? b ?? '').replace(/\\([0-9a-f]{1,6})\s?/gi, (_x, h: string) => String.fromCodePoint(Math.min(parseInt(h, 16), 0x10ffff))).replace(/\\([\s\S])/g, '$1'));
    return `\u0001${strings.length - 1}\u0002`;
  });
  const text = (s: string) => s.replace(/\u0001(\d+)\u0002/g, (_m, i: string) => strings[Number(i)]!);
  const rules: { selector: string; conditional: boolean; body: [string, string][] }[] = [];
  const vars = new Map<string, Set<string>>();
  for (const [css, page] of [[sheets.join('\n'), false], ...ofPages.map((x) => [x, true] as const)] as const) for (const r of rulesOf(aside(css))) {
    const body = split(r.body, /;/).flatMap((d): [string, string][] => { const at = d.indexOf(':'); return at < 0 ? [] : [[d.slice(0, at).trim(), d.slice(at + 1).replace(/!\s*important\s*$/i, '').trim()]]; });
    rules.push({ selector: text(r.selector), conditional: page || r.conditional, body });
    for (const [k, v] of body) if (k.startsWith('--')) vars.set(k, (vars.get(k) ?? new Set()).add(v));
  }
  /** Every value that a value with `var()` can take. */
  const expand = (value: string, depth = 0): string[] => {
    const at = value.search(/var\(/);
    if (at < 0 || depth > 8) return [value];
    let end = at + 4;
    for (let open = 1; open && end < value.length; end++) { if (value[end] === '(') open++; if (value[end] === ')') open--; }
    const [name = '', ...rest] = split(value.slice(at + 4, end - 1), /,/);
    const values = [...vars.get(name) ?? (rest.length ? [rest.join(',')] : [])];
    return values.flatMap((v) => expand(value.slice(0, at) + v + value.slice(end), depth + 1));
  };
  const unquoted = (s: string) => text(s).replace(/\s+/g, ' ').trim();
  const facts: StyleFacts = { stacks: [], faces: [], content: '', attributes: [], italics: [], capitals: false };
  const said = (v: string) => [...v.matchAll(/\u0001(\d+)\u0002/g)].map((x) => strings[Number(x[1])]).join('');
  for (const { selector, conditional, body } of rules) {
    if (/@font-face$/i.test(selector)) {
      const of = (k: string) => body.filter(([x]) => x.toLowerCase() === k).map(([, v]) => v).join(',');
      facts.faces.push({ family: unquoted(of('font-family')), urls: [...of('src').matchAll(/url\(([^)]*)\)/gi)].map((u) => unquoted(u[1]!)), range: of('unicode-range') });
      continue;
    }
    for (const [key, value] of body) {
      const k = key.toLowerCase();
      if (k === 'text-transform' && /uppercase|capitalize/i.test(value)) facts.capitals = true;
      if (/^(?:content|quotes|list-style|list-style-type|symbols|additive-symbols|prefix|suffix)$/.test(k)) for (const v of expand(value)) {
        facts.content += said(v);
        if (k === 'content') facts.attributes.push(...[...v.matchAll(/attr\(\s*([\w-]+)/gi)].map((x) => x[1]!.toLowerCase()));
      }
      if (k === 'font-style' || k === 'font') for (const v of expand(value)) {
        const on = /(?:^|\s)(?:italic|oblique)(?=\s|$)/i.test(split(v, /,/)[0] ?? '');
        // Italics are believed of every element that the rule may mean, upright letters only of a rule that means the element alone.
        if (on || (!conditional && !NO_STACK.test(v))) for (const part of rightmost(selector)) if (on || (!part.more && !part.prefix)) facts.italics.push({ compound: part, on });
      }
      if (k !== 'font' && k !== 'font-family') continue;
      for (const v of expand(value)) {
        let list = split(v, /,/);
        if (k === 'font' && list.length) {
          const words = split(list[0]!.replace(/\s*\/\s*/g, '/'), /\s/);
          const size = words.findLastIndex((w) => SIZE.test(w));
          // One word and no size: `caption`, `menu` and the like are the typeface of the system.
          if (size < 0) { if (words.length === 1 && !NO_STACK.test(v.trim()) && !v.includes('var(')) facts.stacks.push({ selector, families: [unquoted(v)], conditional }); continue; }
          list = [words.slice(size + 1).join(' '), ...list.slice(1)];
        }
        const families = list.map(unquoted).filter(Boolean);
        if (families.length && !NO_STACK.test(families[0]!)) facts.stacks.push({ selector, families, conditional });
      }
    }
  }
  return facts;
}

/** Adds the capitals of the letters, for a museum whose styles set capitals. The capital of one letter may be a letter and a mark (ẖ). */
export function withCapitals({ need, marks, runs }: Pick<Text, 'need' | 'marks' | 'runs'>): void {
  const up = (code: number) => String.fromCodePoint(code).toUpperCase();
  for (const set of need.values()) for (const code of [...set]) for (const ch of up(code)) set.add(ch.codePointAt(0)!);
  for (const [mark, bases] of [...marks]) for (const base of [...bases]) addMarks(marks, up(base) + String.fromCodePoint(mark));
  for (const run of runs.values()) {
    for (const code of [...run.codes]) { const big = up(code); for (const ch of big) run.codes.add(ch.codePointAt(0)!); for (const pair of addMarks(marks, big)) run.pairs.add(pair); }
    for (const pair of [...run.pairs]) { const [base, mark] = pairIn(pair); for (const p of addMarks(marks, up(base) + String.fromCodePoint(mark))) run.pairs.add(p); }
  }
}

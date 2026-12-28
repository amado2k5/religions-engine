// The scripts that a museum of the family may show as text: one table for the HTML builder (site/lib/html.ts), the
// typeface tools (tools/fonts/) and the check `scripts`. A row holds the ISO 15924 code in lower case, the English
// name, the code points, and the direction of writing (the Unicode bidirectional class of its letters). The language
// of a run is `und-<Script>` unless museum.json names one for the script. Latin is the script of the page and has no row.
import { config } from '../../tools/lib/config.mjs';

export type Script = {
  id: string;
  name: string;
  /** Pairs of code points, first and last, both inside. */
  ranges: readonly (readonly [number, number])[];
  dir: 'ltr' | 'rtl';
};

const row = (id: string, name: string, dir: 'ltr' | 'rtl', ...ranges: [number, number][]): Script => ({ id, name, ranges, dir });

export const SCRIPTS: readonly Script[] = [
  // Living scripts.
  row('arab', 'Arabic', 'rtl', [0x0600, 0x06ff], [0x0750, 0x077f], [0x0870, 0x08ff], [0xfb50, 0xfdff], [0xfe70, 0xfefc], [0x10e60, 0x10e7f], [0x10ec0, 0x10eff], [0x1ee00, 0x1eeff]),
  row('hebr', 'Hebrew', 'rtl', [0x0590, 0x05ff], [0xfb1d, 0xfb4f]),
  row('syrc', 'Syriac', 'rtl', [0x0700, 0x074f], [0x0860, 0x086f]),
  row('samr', 'Samaritan', 'rtl', [0x0800, 0x083f]),
  row('mand', 'Mandaic', 'rtl', [0x0840, 0x085f]),
  row('thaa', 'Thaana', 'rtl', [0x0780, 0x07bf]),
  row('nkoo', 'N’Ko', 'rtl', [0x07c0, 0x07ff]),
  row('yezi', 'Yezidi', 'rtl', [0x10e80, 0x10ebf]),
  // Coptic has letters inside the Greek block: they are Coptic.
  row('copt', 'Coptic', 'ltr', [0x03e2, 0x03ef], [0x2c80, 0x2cff], [0x102e0, 0x102ff]),
  row('grek', 'Greek', 'ltr', [0x0370, 0x03e1], [0x03f0, 0x03ff], [0x1f00, 0x1fff], [0x10140, 0x1018f]),
  row('cyrl', 'Cyrillic', 'ltr', [0x0400, 0x052f], [0x1c80, 0x1c8f], [0x2de0, 0x2dff], [0xa640, 0xa69f]),
  row('armn', 'Armenian', 'ltr', [0x0531, 0x058f], [0xfb13, 0xfb17]),
  row('geor', 'Georgian', 'ltr', [0x10a0, 0x10ff], [0x1c90, 0x1cbf], [0x2d00, 0x2d2f]),
  row('tfng', 'Tifinagh', 'ltr', [0x2d30, 0x2d7f]),
  row('ethi', 'Ethiopic', 'ltr', [0x1200, 0x139f], [0x2d80, 0x2ddf], [0xab00, 0xab2f], [0x1e7e0, 0x1e7ff]),
  row('deva', 'Devanagari', 'ltr', [0x0900, 0x097f], [0xa8e0, 0xa8ff], [0x11b00, 0x11b5f]),
  row('beng', 'Bengali', 'ltr', [0x0980, 0x09ff]),
  row('guru', 'Gurmukhi', 'ltr', [0x0a00, 0x0a7f]),
  row('gujr', 'Gujarati', 'ltr', [0x0a80, 0x0aff]),
  row('taml', 'Tamil', 'ltr', [0x0b80, 0x0bff]),
  row('java', 'Javanese', 'ltr', [0xa980, 0xa9df]),
  row('bali', 'Balinese', 'ltr', [0x1b00, 0x1b7f]),
  row('sund', 'Sundanese', 'ltr', [0x1b80, 0x1bbf], [0x1cc0, 0x1ccf]),
  row('batk', 'Batak', 'ltr', [0x1bc0, 0x1bff]),
  row('bugi', 'Buginese (Lontara)', 'ltr', [0x1a00, 0x1a1f]),
  row('maka', 'Makasar', 'ltr', [0x11ee0, 0x11eff]),
  row('rjng', 'Rejang', 'ltr', [0xa930, 0xa95f]),
  row('hani', 'Chinese characters', 'ltr', [0x3400, 0x4dbf], [0x4e00, 0x9fff], [0xf900, 0xfaff], [0x20000, 0x323af]),
  // Living scripts that the museums of Hinduism, Buddhism and Christianity show beside those above.
  row('telu', 'Telugu', 'ltr', [0x0c00, 0x0c7f]),
  row('knda', 'Kannada', 'ltr', [0x0c80, 0x0cff]),
  row('mlym', 'Malayalam', 'ltr', [0x0d00, 0x0d7f]),
  row('orya', 'Odia', 'ltr', [0x0b00, 0x0b7f]),
  row('sinh', 'Sinhala', 'ltr', [0x0d80, 0x0dff]),
  row('mymr', 'Burmese', 'ltr', [0x1000, 0x109f], [0xa9e0, 0xa9ff], [0xaa60, 0xaa7f]),
  row('thai', 'Thai', 'ltr', [0x0e00, 0x0e7f]),
  row('laoo', 'Lao', 'ltr', [0x0e80, 0x0eff]),
  row('khmr', 'Khmer', 'ltr', [0x1780, 0x17ff], [0x19e0, 0x19ff]),
  row('tibt', 'Tibetan', 'ltr', [0x0f00, 0x0fff]),
  row('mong', 'Mongolian', 'ltr', [0x1800, 0x18af]),
  row('lana', 'Tai Tham', 'ltr', [0x1a20, 0x1aaf]),
  row('gran', 'Grantha', 'ltr', [0x11300, 0x1137f]),
  row('hira', 'Hiragana', 'ltr', [0x3040, 0x309f]),
  row('kana', 'Katakana', 'ltr', [0x30a0, 0x30ff], [0x31f0, 0x31ff]),
  row('hang', 'Hangul', 'ltr', [0x1100, 0x11ff], [0x3130, 0x318f], [0xa960, 0xa97f], [0xac00, 0xd7ff]),
  row('goth', 'Gothic', 'ltr', [0x10330, 0x1034f]),
  // Scripts of South and Southeast Asia that are read by scholars today.
  row('kawi', 'Kawi', 'ltr', [0x11f00, 0x11f5f]),
  row('brah', 'Brahmi', 'ltr', [0x11000, 0x1107f]),
  row('khar', 'Kharoshthi', 'rtl', [0x10a00, 0x10a5f]),
  row('shrd', 'Sharada', 'ltr', [0x11180, 0x111df]),
  row('khoj', 'Khojki', 'ltr', [0x11200, 0x1124f]),
  row('sind', 'Khudawadi', 'ltr', [0x112b0, 0x112ff]),
  // Cuneiform and the scripts of the ancient Near East.
  row('xsux', 'Cuneiform', 'ltr', [0x12000, 0x123ff], [0x12400, 0x1247f], [0x12480, 0x1254f]),
  row('ugar', 'Ugaritic', 'ltr', [0x10380, 0x1039f]),
  row('xpeo', 'Old Persian', 'ltr', [0x103a0, 0x103df]),
  row('phnx', 'Phoenician', 'rtl', [0x10900, 0x1091f]),
  row('armi', 'Imperial Aramaic', 'rtl', [0x10840, 0x1085f]),
  row('palm', 'Palmyrene', 'rtl', [0x10860, 0x1087f]),
  row('nbat', 'Nabataean', 'rtl', [0x10880, 0x108af]),
  row('hatr', 'Hatran', 'rtl', [0x108e0, 0x108ff]),
  row('sarb', 'Old South Arabian', 'rtl', [0x10a60, 0x10a7f]),
  row('narb', 'Old North Arabian', 'rtl', [0x10a80, 0x10a9f]),
  row('mani', 'Manichaean', 'rtl', [0x10ac0, 0x10aff]),
  row('avst', 'Avestan', 'rtl', [0x10b00, 0x10b3f]),
  row('prti', 'Inscriptional Parthian', 'rtl', [0x10b40, 0x10b5f]),
  row('phli', 'Inscriptional Pahlavi', 'rtl', [0x10b60, 0x10b7f]),
  row('phlp', 'Psalter Pahlavi', 'rtl', [0x10b80, 0x10baf]),
  row('orkh', 'Old Turkic', 'rtl', [0x10c00, 0x10c4f]),
  // Anatolia, the Aegean and Cyprus.
  row('lyci', 'Lycian', 'ltr', [0x10280, 0x1029f]),
  row('cari', 'Carian', 'ltr', [0x102a0, 0x102df]),
  row('lydi', 'Lydian', 'rtl', [0x10920, 0x1093f]),
  row('hluw', 'Anatolian hieroglyphs', 'ltr', [0x14400, 0x1467f]),
  row('linb', 'Linear B', 'ltr', [0x10000, 0x100ff], [0x10100, 0x1013f]),
  row('lina', 'Linear A', 'ltr', [0x10600, 0x1077f]),
  row('cprt', 'Cypriot', 'rtl', [0x10800, 0x1083f]),
  // The Nile valley.
  row('egyp', 'Egyptian hieroglyphs', 'ltr', [0x13000, 0x1345f], [0x13460, 0x143ff]),
  row('mero', 'Meroitic hieroglyphs', 'rtl', [0x10980, 0x1099f]),
  row('merc', 'Meroitic cursive', 'rtl', [0x109a0, 0x109ff]),
];

const BY_ID = new Map(SCRIPTS.map((s) => [s.id, s]));
/** The row of a script, by its ISO 15924 code. */
export const scriptById = (id: string): Script | undefined => BY_ID.get(id.toLowerCase());

/** The script of a code point; undefined for Latin, digits, punctuation and everything else that has no row. */
export function scriptOfCode(cp: number): Script | undefined {
  if (cp < 0x0370) return undefined;
  for (const s of SCRIPTS) for (const [a, b] of s.ranges) if (cp >= a && cp <= b) return s;
  return undefined;
}

/** The scripts of a text, each once, in the order of their first letter. */
export function scriptsIn(text: string): Script[] {
  const out: Script[] = [];
  for (const ch of text) { const s = scriptOfCode(ch.codePointAt(0)!); if (s && !out.includes(s)) out.push(s); }
  return out;
}

/** "Arab": the script subtag of a language tag. */
export const subtag = (id: string): string => id.charAt(0).toUpperCase() + id.slice(1).toLowerCase();

let named: Map<string, string> | undefined;
/** The language tag of an unlabelled run: the one that museum.json names for the script, else `und-<Script>`. */
export function langOf(id: string): string {
  named ??= new Map(config().scripts.map((s) => [s.id, s.lang]));
  return named.get(id) ?? `und-${subtag(id)}`;
}

const hex = (n: number) => `\\u{${n.toString(16)}}`;
/** The code points of a script as the inside of a character class, for a regular expression with the flag `u`. */
export const classOfScript = (s: Script): string => s.ranges.map(([a, b]) => `${hex(a)}-${hex(b)}`).join('');

/** Signs that more than one script uses, and that Unicode puts in the block of one: the Arabic comma, semicolon, question mark and tatweel (Syriac, Thaana), and the danda (the scripts of India). */
const SHARED = '\\u060c\\u061b\\u061f\\u0640\\u0964\\u0965';
/** Marks that belong to the letter before them, and the joiners. */
const MARKS = '\\u0300-\\u036f\\u200c\\u200d\\ufe00-\\ufe0f';
/** What may stand between two words of one run: spaces, digits and plain punctuation. Not "&" or ";", so that a run never cuts an HTML entity. */
const BETWEEN = '\\s0-9.,:!?()\\[\\]\\-–—/«»';

/** One run of the script: from its first letter to its last, with what may stand between. */
const runOf = (s: Script): string => {
  const set = classOfScript(s);
  return `(?![${SHARED}])[${set}](?:[${set}${SHARED}${MARKS}${BETWEEN}]*[${set}${SHARED}${MARKS}])?`;
};

/** Every run of every script, with one group for each row of `SCRIPTS`. */
export const RUNS = new RegExp(SCRIPTS.map((s) => `(${runOf(s)})`).join('|'), 'gu');
/** One letter of any script of the table. */
export const ANY_SCRIPT = new RegExp(`[${SCRIPTS.map(classOfScript).join('')}]`, 'u');
/** The inside of a character class with every right-to-left script. */
export const RTL_CLASS = SCRIPTS.filter((s) => s.dir === 'rtl').map(classOfScript).join('');

/** Cuts a text into its runs: a piece of the page's own script has no `script`. */
export function runsOf(text: string): { text: string; script?: Script }[] {
  const out: { text: string; script?: Script }[] = [];
  let at = 0;
  for (const m of text.matchAll(RUNS)) {
    if (m.index > at) out.push({ text: text.slice(at, m.index) });
    const script = SCRIPTS[m.findIndex((g, i) => i > 0 && g !== undefined) - 1]!;
    at = m.index + m[0].length;
    // Keep the closing punctuation of an internal parenthesis inside the same bidi isolate.
    // A parenthesis around the entire run belongs to the surrounding sentence.
    if (script.dir === 'rtl' && /[)\]]/.test(text[at] ?? '')) {
      const pending: string[] = [];
      for (const c of m[0]) {
        if (c === '(' || c === '[') pending.push(c === '(' ? ')' : ']');
        else if (c === pending.at(-1)) pending.pop();
      }
      while (pending.length && text[at] === pending.at(-1)) {
        pending.pop();
        at++;
      }
    }
    out.push({ text: text.slice(m.index, at), script });
  }
  if (at < text.length) out.push({ text: text.slice(at) });
  return out;
}

/** Letters of the Latin alphabet of a language that a museum sets in another typeface: `{ "id": "latn", "lang": "…-Latn", "letters": "…" }` in museum.json. */
export function latinLetters(): { lang: string; letters: string } | undefined {
  const l = config().scripts.find((s) => s.id === 'latn');
  return l?.letters ? { lang: l.lang, letters: l.letters } : undefined;
}

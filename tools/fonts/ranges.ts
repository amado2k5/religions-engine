// The cuts of a typeface: one web file for each, so that a page fetches only the ranges that it uses. The scripts are the rows
// of site/lib/scripts.ts (one table serves the pages, the typefaces and the checks); the Latin script has cuts of its own.
import { SCRIPTS } from '../../site/lib/scripts.ts';

type Range = readonly [number, number];
/** `script` is the row of the table; a cut of the Latin script and its signs has none. */
export type Cut = { name: string; script?: string; ranges: readonly Range[] };

const LATIN: Range[] = [[0x20, 0x7e], [0xa0, 0xff], [0x131, 0x131], [0x152, 0x153], [0x2c6, 0x2c6], [0x2da, 0x2da], [0x2dc, 0x2dc], [0x2010, 0x2015], [0x2018, 0x201a],
  [0x201c, 0x201e], [0x2020, 0x2022], [0x2026, 0x2026], [0x2030, 0x2030], [0x2032, 0x2033], [0x2039, 0x203a], [0x2044, 0x2044], [0x20ac, 0x20ac], [0x2122, 0x2122], [0x2190, 0x2193], [0x2212, 0x2212], [0x2215, 0x2215]];
/** The joiners and the marks of direction go with the letters of every script but Latin. */
const JOINERS: Range = [0x200c, 0x200f];

/** A range without what other ranges hold. */
function without([first, last]: Range, taken: readonly Range[]): Range[] {
  let left: Range[] = [[first, last]];
  for (const [a, b] of taken) left = left.flatMap(([x, y]): Range[] => (b < x || a > y ? [[x, y]] : [...(a > x ? [[x, a - 1] as Range] : []), ...(b < y ? [[b + 1, y] as Range] : [])]));
  return left;
}

export const LATIN_CUTS: readonly Cut[] = [
  { name: 'latin', ranges: LATIN },
  // Transliteration, and the languages of Europe: Latin Extended-A, modifier letters (the hamza and ayin signs), combining
  // marks and Latin Extended Additional.
  { name: 'latin-ext', ranges: [[0x100, 0x130], [0x132, 0x151], [0x154, 0x17f], [0x2b0, 0x2c5], [0x2c7, 0x2d9], [0x2db, 0x2db], [0x2dd, 0x2ff], [0x300, 0x36f], [0x1e00, 0x1eff]] },
  // Rarer letters: Latin Extended-B, C, D and E, IPA and the phonetic extensions with their marks. The alef and ayin of Egyptology are here.
  { name: 'latin-more', ranges: [[0x180, 0x24f], [0x250, 0x2af], [0x1ab0, 0x1aff], [0x1d00, 0x1dff], [0x2c60, 0x2c7f], [0xa700, 0xa7ff], [0xab30, 0xab6f]] },
  // Punctuation, narrow spaces, arrows, mathematical and other signs that are in no cut above.
  { name: 'signs', ranges: [...without([0x2000, 0x2bff], [...LATIN, JOINERS]), [0x2e00, 0x2e7f], [0xfe20, 0xfe2f]] },
];
export const CUTS: readonly Cut[] = [...LATIN_CUTS, ...SCRIPTS.map((s) => ({ name: s.id, script: s.id, ranges: [...s.ranges, JOINERS] }))];
const BY_NAME = new Map(CUTS.map((c) => [c.name, c]));
export const cutNamed = (name: string): Cut | undefined => BY_NAME.get(name);

const holds = (c: Cut, code: number) => c.ranges.some(([a, b]) => code >= a && code <= b);
/**
 * Sorts code points into cuts, those of the face's own scripts first. What no cut holds is left out, and the check `fonts` reports it.
 * A browser takes a letter and the marks on it from one file, so a combining mark goes into every cut that holds a character which
 * it follows in the text (`marks`: each mark with these characters): ẖ is whole in `latin`, although U+0331 belongs to `latin-ext`. It stays in its own cut
 * only when it follows a letter there, or no letter at all.
 */
export function sortIntoCuts(codes: Iterable<number>, scripts: readonly string[], marks: ReadonlyMap<number, ReadonlySet<number>> = new Map()): Map<string, number[]> {
  const order = [...CUTS.filter((c) => c.script && scripts.includes(c.script)), ...CUTS.filter((c) => !c.script || !scripts.includes(c.script))];
  const got = new Map<string, Set<number>>();
  const put = (cut: string, code: number) => { let set = got.get(cut); if (!set) got.set(cut, set = new Set()); set.add(code); };
  const all = new Set(codes);
  const homeOf = (code: number) => order.find((c) => holds(c, code))?.name;
  for (const code of all) {
    const home = homeOf(code);
    if (!home) continue;
    const homes = new Set([...marks.get(code) ?? []].filter((x) => all.has(x)).flatMap((x) => homeOf(x) ?? []));
    for (const cut of homes.size ? homes : [home]) put(cut, code);
  }
  return new Map(CUTS.flatMap((c) => (got.has(c.name) ? [[c.name, [...got.get(c.name)!].sort((a, b) => a - b)] as const] : [])));
}
/** Every code point of a cut. */
export const wholeCut = (c: Cut): number[] => c.ranges.flatMap(([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i));

// A vowel sign that stands on both sides of its letter (Tamil U+0BCA, Bengali U+09CB, Malayalam U+0D4A) is drawn from its two parts: the browser takes it apart
// before it looks into the font. A cut font without the parts shows a dotted circle.
const SPLIT: Readonly<Record<number, readonly number[]>> = { 0x0e33: [0x0e4d, 0x0e32], 0x0eb3: [0x0ecd, 0x0eb2], 0x17be: [0x17c1], 0x17bf: [0x17c1], 0x17c0: [0x17c1], 0x17c4: [0x17c1], 0x17c5: [0x17c1] };
/** The characters from which the browser draws this one, when it is a sign of two parts. */
export function partsOfSign(code: number): number[] {
  const split = SPLIT[code];
  if (split) return [...split];
  const ch = String.fromCodePoint(code);
  if (!/^\p{M}$/u.test(ch)) return [];
  const parts = [...ch.normalize('NFD')].map((c) => c.codePointAt(0)!);
  return parts.length > 1 ? parts : [];
}

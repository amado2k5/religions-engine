// The names of the persons who are never shown, in one form, and the frozen list that holds them.
//
// `schema/never-shown-names.json` is made by build.ts from the records of islam.museum. It is the side of the rule that asks who a
// person is; tools/check/depiction-words.ts asks what the words say. The check `depiction` asks both, and neither reads a flag.
//
// A name counts only when the whole of it is a name of the list, in the form of `nameKey`. No part of a chain of names is
// taken away ("Ali ibn Abi Talib" does not match "Ali ibn Abi Talib al-Zorbali"), so a hit can be explained in one sentence.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ENGINE } from '../../lib/config.mjs';
import { openedNames } from '../figures.ts';
import { normalise } from '../normalise.ts';

export const NAMES_FILE = 'schema/never-shown-names.json';
/** One person of the list: the id at islam.museum, the older ids, the Wikidata id, the years, and the names in the form of `nameKey`. */
export type Listed = { im: string; was?: string[]; wikidata?: string; born?: number; died?: number; names: string[] };
export type NameList = { about: string; from: { repository: string; commit: string }; persons: number; names: number; list: Listed[] };

const fold = (s: string) => normalise(s, { join: true }).text;
const HONORIFIC = new Set(['hz', 'hazreti', 'hazrat', 'hadrat', 'hazrati', 'sayyidina', 'sayyiduna', 'sayidina', 'seyyidina', 'sidna', 'sayyidatuna', 'imam', 'nabi', 'nebi', 'prophet', 'prophete', 'peygamber', 'saint', 'st', 'sainte',
  ...['حضرت', 'سيدنا', 'سيدتنا', 'السيدة', 'الإمام', 'إمام', 'امام', 'النبي', 'نبي الله', 'نبي', 'پیغمبر', 'پیامبر', 'القديس', 'القديسة'].map(fold)]);
/** The formulas of honour behind a name, in the form of `normalise`. The sign for the salutation is taken apart by it into its words. */
const FORMULAS = ['صلى الله عليه وآله وسلم', 'صلى الله عليه وسلم', 'صلی اللہ علیہ وسلم', 'صلى الله عليه', 'عليه الصلاة والسلام', 'عليه السلام', 'عليها السلام', 'عليهما السلام', 'علیہ السلام', 'علیہا السلام',
  'رضي الله تعالى عنه', 'رضي الله عنهما', 'رضي الله عنها', 'رضي الله عنهم', 'رضي الله عنه', 'رضی اللہ عنہا', 'رضی اللہ عنہ', 'رضی اللہ تعالیٰ عنہ', 'كرم الله وجهه', 'رحمه الله',
  'alayhi al salam', 'alayhi s salam', 'alayhis salam', 'aleyhisselam', 'alaihissalam', 'radi allahu anha', 'radi allahu anhu', 'radiyallahu anha', 'radiyallahu anhu', 'peace be upon him', 'pbuh', '(as)', '(ra)', '(a.s.)', '(r.a.)', '(saw)', 'r.a.', 'a.s.'].map(fold);
const FORMULA = new RegExp(`(?<![\\p{L}\\p{N}])(?:${FORMULAS.sort((a, b) => b.length - a.length).map((f) => f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?![\\p{L}\\p{N}])`, 'gu');
const SON = new Set(['ibn', 'bin', 'b', 'ben', fold('بن'), fold('ابن')]);
const DAUGHTER = new Set(['bint', 'binti', 'bt', fold('بنت')]);
const ARTICLE = new Set(['al', 'el', 'ul', 'the']);

/** One word of a name: "ibn", "bin" and "b." are one word, and the Arabic article is left out. Nothing for a word that says nothing. */
function word(w: string): string {
  if (SON.has(w)) return 'ibn';
  if (DAUGHTER.has(w)) return 'bint';
  if (ARTICLE.has(w)) return '';
  return /^ال\p{L}{3}/u.test(w) && !w.startsWith('الله') ? w.slice(2) : w;
}
/** The words of a text in the form in which names are compared, each with its place in `normalise(text, { join: true })`. */
export function wordsOfName(text: string): { w: string; from: number; to: number }[] {
  const plain = fold(text).replace(FORMULA, (m) => ' '.repeat(m.length));
  return [...plain.matchAll(/[\p{L}\p{N}]+/gu)].map((m) => ({ w: word(m[0]), from: m.index, to: m.index + m[0].length })).filter((x) => x.w);
}
/** The one form of a name: small letters, no accents and no vowel marks, one form of each Arabic letter, no title of honour, no article. */
export function nameKey(name: string): string {
  const words = wordsOfName(name).map((x) => x.w);
  while (words.length > 1 && (HONORIFIC.has(words[0]!) || HONORIFIC.has(`ال${words[0]!}`))) words.shift();
  return words.join(' ');
}

const CUT = /\s+[—–-]\s+|[:؛;]/u;
/** The names that one line of a record holds: the line, the line without its brackets, what stands before a comma or a dash, and what stands in the brackets. */
export function namesIn(line: string): string[] {
  const text = line.replace(/[\u2066-\u2069\u200e\u200f]/g, '');
  const brackets = [...text.matchAll(/[(（]([^()（）]+)[)）]/g)].map((m) => m[1]!);
  const bare = text.replace(/[(（][^()（）]*[)）]/g, ' ');
  const head = bare.split(CUT)[0]!;
  // A bracket with a short name ("Mary"); a long one, one in small letters and "a Companion" are remarks.
  const other = brackets.map((b) => b.trim()).filter((b) => b.split(/\s+/).length <= 4 && !/^\p{Ll}|\d|^(?:Companions?|Compagnons?|Compañer[oa]s?|صحابي|صحابية|الصحابي|الصحابية)$/u.test(b));
  return [...new Set([bare, head, head.split(/[,،]/)[0]!, ...other].map((s) => s.trim()).filter(Boolean))];
}

let held: NameList | undefined;
/** The list as the rule of this museum reads it (tools/safety/figures.ts). */
export const loadNames = (): NameList => held ??= (() => { const all = JSON.parse(readFileSync(join(ENGINE, NAMES_FILE), 'utf8')) as NameList; return { ...all, list: openedNames(all.list) }; })();

/** The list by its three keys. */
export type NameIndex = { byWikidata: Map<string, Listed>; byIm: Map<string, Listed>; byName: Map<string, Listed[]>; longest: number };
export function indexNames(list: Pick<NameList, 'list'>): NameIndex {
  const out: NameIndex = { byWikidata: new Map(), byIm: new Map(), byName: new Map(), longest: 0 };
  for (const p of list.list) {
    if (p.wikidata) out.byWikidata.set(p.wikidata, p);
    for (const id of [p.im, ...(p.was ?? [])]) out.byIm.set(id, p);
    for (const n of p.names) {
      out.byName.set(n, [...(out.byName.get(n) ?? []), p]);
      out.longest = Math.max(out.longest, n.split(' ').length);
    }
  }
  return out;
}

/** The last year in which a person of the list can have been born. Whoever was born later is another person with the same name. */
export const LAST_BIRTH = 800;
type Years = { start?: { y: number }; end?: { y: number } };
/** True when the years of a record say that the person lived after the age of the Prophet and his household. */
export const livedLater = (r: Years): boolean => (r.start ? r.start.y > LAST_BIRTH : r.end !== undefined && r.end.y > LAST_BIRTH + 120);
/** True when the years rule out that the record is this person of the list. Years that are missing rule nothing out. */
export function ruledOut(r: Years, p: Pick<Listed, 'born' | 'died'>): boolean {
  if (livedLater(r)) return true;
  // One year alone leaves the other end of the life open, by 120 years.
  const life = (a?: number, z?: number) => [a ?? (z === undefined ? undefined : z - 120), z ?? (a === undefined ? undefined : a + 120)] as const;
  const [from, to] = life(r.start?.y, r.end?.y);
  const [born, died] = life(p.born, p.died);
  if (from === undefined || to === undefined || born === undefined || died === undefined) return false;
  return from > died + 100 || to < born - 100;
}

type Person = Years & { label?: string; names?: { t: string; tr?: string }[]; ext?: Record<string, string> };
/** Why a person record is a person of the list, or nothing: by the Wikidata id, by the id at islam.museum, or by a whole name. */
export function listedAs(r: Person, index: NameIndex): string | undefined {
  const q = r.ext?.wikidata;
  if (q && index.byWikidata.has(q)) return `its Wikidata id ${q} is the one of ${index.byWikidata.get(q)!.im}`;
  const im = r.ext?.im;
  if (im && index.byIm.has(im)) return `its id at islam.museum, ${im}, is in the list`;
  for (const name of [r.label ?? '', ...(r.names ?? []).flatMap((n) => [n.t, n.tr ?? ''])]) {
    for (const one of name ? namesIn(name) : []) {
      const hit = index.byName.get(nameKey(one))?.find((p) => !ruledOut(r, p));
      if (hit) return `the name "${one}" is a name of ${hit.im}`;
    }
  }
  return undefined;
}

/**
 * The names of the list inside the words of a picture. A single word is no proof there ("Hamza" is a common name; the single names
 * that count are in depiction-words.ts), so only names of two words and more are read, and `alone` says whether the name is
 * whole or a part of a longer one.
 */
export function listedIn(text: string, index: NameIndex, alone: (from: number, to: number) => boolean = () => true): string | undefined {
  const words = wordsOfName(text);
  for (let i = 0; i < words.length; i++) for (let n = Math.min(index.longest, words.length - i); n >= 2; n--) {
    const key = words.slice(i, i + n).map((x) => x.w).join(' ');
    if (index.byName.has(key) && alone(words[i]!.from, words[i + n - 1]!.to)) return key;
  }
  return undefined;
}

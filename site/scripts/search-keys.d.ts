// Types of search-keys.js for the build and the tests. The browser does not load this file.
export const MIN: number;
/** Spellings that are one: ["ş", "sh"]. "" says that the others can be left out; "^" and "$" hold one to the start and the end of a word. */
export type Fold = string[];
export type WordLists = Partial<Record<'stop' | 'titles' | 'kinds' | 'around' | 'small' | 'filler', string | string[]>>;
export const WORDS: Record<string, WordLists>;
/** What a museum states (schema/search.json) and what the build adds: the paths of the classes and the letters of its scripts. */
export type Rules = {
  folds?: Fold[];
  /** The article that is joined to a word ("ال"), and the particles of one letter that can stand before it ("وبك"). */
  article?: { word: string; after?: string };
  words?: string[]; own?: WordLists;
  /** The first part of an address that is not the id of its class, and the class. */
  paths?: Record<string, string>;
  /** The beginning of the address of a page that is no record, and the kind under which it stands in the results. */
  pages?: Record<string, string>;
  scripts?: [letters: string, lang: string, dir: 'rtl' | 'ltr'][];
};
export function useRules(rules: Rules | undefined): void;
export function isStop(word: string): boolean;
export function bare(word: string): string;
export function bareInText(word: string): string;
export type Cut = { kept: string[]; sq: string; k: string; /** A number without the letters before it; empty for other texts. */ tail: string; /** A number without the letters of its parts. */ stems: string[] };
/** The form of a text that is neutral for every language, without the folds of the museum. */
export function neutral(text: string): string;
export function norm(text: string): string;
export function cut(text: string): Cut;
export function keysOf(name: string): string[];
export function skeleton(word: string): string;
export function soundOf(word: string, start?: boolean): string;
export function skeletonsOf(name: string): string[];
export function shardOf(key: string, split: { has(prefix: string): boolean }, start?: number): string;
export function fileOf(prefix: string): string;
export function score(name: Cut, query: Cut): number;
export function scoreLoose(name: Cut, query: Cut): number;
export type Hit = { url: string; label: string; hint: string; imp: number; name: string; points: number; own: number };
export type IndexFile = { v: number; more?: boolean; r: [string, string, string, number][]; n: (number | [number, string])[] };
export type Index = { v: number; records: number; names: number; split: string[]; common: string[]; rules?: Rules; sk: string[]; skCommon: string[]; /** The wide units of government: the label of each, then its keys. */ units?: [label: string, ...keys: string[]][] };
export const LOOSE_BELOW: number;
export function idxUrl(key: string, split: { has(prefix: string): boolean }): string;
export function skUrl(key: string, split: { has(prefix: string): boolean }): string;
export function lookup(q: string, index: Index, load: (url: string) => Promise<IndexFile | null> | IndexFile | null, opts?: { loose?: boolean; titles?: boolean }): Promise<{ hits: Hit[]; loose: Hit[]; more: boolean; short?: boolean; /** What was looked up in place of the query: the query without its title or its unit. */ as?: string; /** The unit of government at the end of the query. */ unit?: string }>;
export function untitled(q: string): string;
export function inUnit(q: string, units: Index['units']): { rest: string; label: string } | null;
export const ID_LISTS: string[];
export function idKeys(query: string): string[];
export function idUrl(key: string): string;
export function guideKey(query: string): string;
/** A page as the search page shows it: its address, its name, what it is. */
export type Shown = [url: string, label: string, hint: string];
/**
 * /search/guides.json. `k`: the key of a query and the number of its guide, with the number of the page that stands first for this
 * word when that is not the first. `g`: each guide with its heading and its pages. `f`: the records that stand first for a famous name.
 */
export type GuideFile = { v: number; k: Record<string, number | [guide: number, first: number]>; g: [string, Shown[]][]; f: Record<string, Shown[]> };
export type Answer = {
  hits: (Partial<Hit> & { url: string; label: string; name: string; hint: string })[]; loose: Hit[]; more: boolean; short?: boolean; as?: string; unit?: string;
  guide: [string, Shown[]] | null;
};
export function answer(q: string, index: Index, load: (url: string) => Promise<IndexFile | null> | IndexFile | null, file: GuideFile | null): Promise<Answer>;
/** The class of a result, read from its address. */
export function classOf(url: string): string;
export const SCOPES: string[];
/** The class that the address limits the search to, or "" for the whole museum. */
export function askedIn(hash: string): URLSearchParams;
export function searchAddress(q: string, scope?: string): string;
export function scopeOf(params: { get(name: string): string | null }): string;
/** An answer limited to one class. */
export function within<T extends { hits: { url: string }[]; loose?: { url: string }[] }>(found: T, cls: string): T;
/** The language mark and the direction of a name in a result, by its letters. */
export function scriptOf(name: string): { lang: string; dir: 'rtl' | 'ltr' | undefined };
/** The line that a screen reader hears when an answer is on the page. */
export function statusOf(
  last: { q?: string; hits: unknown[]; loose: unknown[]; failed?: boolean; short?: boolean; as?: string; done?: boolean; guide?: [string, unknown[]] | null; texts?: { hits: unknown[] } | null; /** How many lines of the sacred texts have the words. */ lines?: number; /** The words of the texts did not come. */ unread?: boolean },
  S: Record<string, string>, scope: string): string;


// Types of search-lines.js for the build, the checks and the tests. The browser does not load this file.
export type LineWord = { w: string; from: number; to: number; /** With its signs. */ marked: string; /** Of a script without spaces between words. */ apart: boolean; places: number[] };
export function lineWords(text: string): LineWord[];
export function keysOfWord(word: Pick<LineWord, 'w' | 'apart'>): string[];
export function lineKeys(text: string): string[];
export function lineFile(key: string, split?: string[]): string;
export function lineUrl(name: string): string;
export function linesUrl(n: number, per: number): string;
/** `n` lines, `per` in one file; `files` the beginnings that have a file; `split` those that are cut by one more letter, and `below` what lies under each. */
export type LineIndex = { v: number; n: number; per: number; files: string[]; split: string[]; below: Record<string, string[]> };
export type LineWords = { v: number; w: Record<string, number[]> };
/** The address with the anchor, the title of the passage, the reference, the version in words, the words, the language, the direction. */
export type FoundLine = [url: string, title: string, ref: string, version: string, words: string, lang: string, dir: 'ltr' | 'rtl'];
export type LineFile = { v: number; l: FoundLine[] };
export function lineLookup(q: string, index: LineIndex, load: (url: string) => Promise<LineWords | null> | LineWords | null): Promise<{ asked: LineWord[]; hits: number[]; failed: boolean }>;
export function lineSnippet(text: string, asked: LineWord[], room?: number): [string, boolean][];
export function signsFirst(lines: FoundLine[], asked: LineWord[]): FoundLine[];
export type FoundLines = { failed: true } | { failed?: undefined; lines: FoundLine[]; all: number; asked: LineWord[] };
export function readLines(q: string, index: LineIndex | null, load: (url: string) => Promise<any> | any, most: number): Promise<FoundLines>;
export function linesPart(o: { q: string; found: FoundLines; most: number; wanted: boolean; S: Record<string, string>; say: (text: string, ...args: unknown[]) => string; el: (tag: string, attrs?: object, ...kids: unknown[]) => any; again: (q: string, most: number) => unknown }): unknown[];

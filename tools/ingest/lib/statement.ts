// The one form in which a statement on the rights is compared, and the words that close a work in the languages of the table
// (`closed` of schema/manifest-classes.json). The reader of the statements (licence.ts) and the table of the classes
// (licence-class.ts) both ask here, so no caller of the reader can miss a closing word that the other one knows.
import { readFileSync } from 'node:fs';

const LETTERS: Record<string, string> = { 'ı': 'i', 'ی': 'ي', 'ى': 'ي', 'ے': 'ي', 'ک': 'ك', 'ہ': 'ه', 'ھ': 'ه', 'ە': 'ه', 'ۀ': 'ه', 'ں': 'ن', 'ۃ': 'ة' };
/** Letters without accents, vowel marks and the tatweel, in one form for each letter. Upper and lower case stay. */
const plainLetters = (s: string): string => s.normalize('NFKD').replace(/[\p{M}\u0640\u200b-\u200f\ufeff]/gu, '').replace(/[ıیىےکہھەۀںۃ]/g, (c) => LETTERS[c]!);
/** The one form in which a statement is compared: İ, I, ı and i are one letter, and a hyphen, an apostrophe and a line end are a space. */
export const foldStatement = (s: string): string => plainLetters(plainLetters(s).toLowerCase()).replace(/[\s_'"’‘`´“”«»\p{Pd}]+/gu, ' ').trim();
/** A pattern of the table, with its letters in that form. */
export const pattern = (p: string): RegExp => new RegExp(plainLetters(p), 'u');
const CLOSED = Object.values((JSON.parse(readFileSync(new URL('../../../schema/manifest-classes.json', import.meta.url), 'utf8')) as { closed: Record<string, string> }).closed).map(pattern);

/** True when a statement closes the work, in any of the languages of the table. */
export const closes = (statement: string): boolean => { const s = foldStatement(statement); return CLOSED.some((re) => re.test(s)); };

// What the engine may do with a file of the harvest. The class of the ground work says how the ground work read the
// statement of the holder. The engine reads the statement again with its own reader (licence.ts), and the two must agree:
// where they differ, nothing is copied and a person decides. The table is schema/manifest-classes.json; a museum cannot
// change it (docs/engineering/03-data-and-ingest.md, section 5).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ENGINE } from '../../lib/paths.ts';
import { schema } from '../../lib/schema.ts';
import { bareIgo, normaliseLicence, type Licence } from './licence.ts';
import type { ManifestLine } from './manifest.ts';

export type Copied = 'yes' | 'data' | 'fonts' | 'no';
export type ClassRow = { engine: string; copied: Copied; reads: string[]; names?: string; names_what?: string; version?: boolean; law?: boolean; own_name?: string };
type Table = { classes: Record<string, ClassRow>; no_known_restrictions: string; metadata: string; denied: string; closed: Record<string, string> };
export const CLASS_TABLE = JSON.parse(readFileSync(join(ENGINE, 'schema', 'manifest-classes.json'), 'utf8')) as Table;

const LETTERS: Record<string, string> = { 'ı': 'i', 'ی': 'ي', 'ى': 'ي', 'ے': 'ي', 'ک': 'ك', 'ہ': 'ه', 'ھ': 'ه', 'ە': 'ه', 'ۀ': 'ه', 'ں': 'ن', 'ۃ': 'ة' };
/** Letters without accents, vowel marks and the tatweel, in one form for each letter. Upper and lower case stay. */
const plainLetters = (s: string): string => s.normalize('NFKD').replace(/[\p{M}\u0640\u200b-\u200f\ufeff]/gu, '').replace(/[ıیىےکہھەۀںۃ]/g, (c) => LETTERS[c]!);
/** The one form in which a statement is compared: İ, I, ı and i are one letter, and a hyphen, an apostrophe and a line end are a space. */
export const foldStatement = (s: string): string => plainLetters(plainLetters(s).toLowerCase()).replace(/[\s_'"’‘`´“”«»\p{Pd}]+/gu, ' ').trim();
const pattern = (p: string): RegExp => new RegExp(plainLetters(p), 'u');
const NO_KNOWN = pattern(CLASS_TABLE.no_known_restrictions);
const METADATA = pattern(CLASS_TABLE.metadata);
const DENIED = pattern(CLASS_TABLE.denied);
const CLOSED = Object.values(CLASS_TABLE.closed).map(pattern);

/** What a file is wanted for. */
export type Use = 'picture' | 'text' | 'data' | 'font';
export type Verdict = {
  /** The class of schema/licences.json. */
  cls: string; version?: string; copied: Copied;
  /** Why a person must look at the line. A line with a reason is never copied. */
  look?: string;
  /** What sort of doubt it is, for the report. */
  sort?: Doubt;
  /** The statement speaks of the metadata, the data or the record: what it says of the picture is not certain. */
  metadata?: boolean;
};
export type Doubt = 'no known restrictions' | 'public domain without a reason' | 'a licence of the metadata' | 'the class and the statement disagree' | 'the statement closes the work' | 'a class that the engine does not know' | 'a detail is missing' | 'IGO licence without a version';

/** True when a statement closes the work, in any of the languages of the table. */
export const closes = (statement: string): boolean => { const s = foldStatement(statement); return CLOSED.some((re) => re.test(s)); };

/** The class of a line, and whether its file may be copied. `read` and `law` stand open for the tests. */
export function classOfLine(
  line: Pick<ManifestLine, 'license' | 'license_class'>, read: (statement: string) => Licence = normaliseLicence,
  law: boolean = Boolean((schema('licences').classes.official as { law?: string }).law?.trim()),
): Verdict {
  if (line.license_class === 'withdrawn') return { cls: 'withdrawn', copied: 'no' };
  let said = read(line.license);
  const folded = foldStatement(line.license);
  const metadata = METADATA.test(folded) ? { metadata: true } : {};
  const stop = (sort: Doubt, look: string, cls = 'link-only'): Verdict => ({ cls, copied: 'no', look, sort, ...metadata });
  // Whatever the class of the line says.
  if (NO_KNOWN.test(folded) || said.cls === 'no-known-restrictions') return stop('no known restrictions', 'the holder knows of no restrictions, which is no licence', 'no-known-restrictions');
  const row = Object.hasOwn(CLASS_TABLE.classes, line.license_class) ? CLASS_TABLE.classes[line.license_class]! : undefined;
  if (!row) return stop('a class that the engine does not know', `the class "${line.license_class}" is not in schema/manifest-classes.json`);
  // It names no licence, so it is read as the class `unknown`: facts and a link. No person has to look, and the report counts it.
  if (said.cls === 'unknown' && row.reads.some((r) => r === 'cc-by' || r === 'cc-by-sa' || r === 'unknown') && !closes(line.license) && !DENIED.test(folded) && bareIgo(line.license)) {
    return { cls: 'link-only', copied: 'no', sort: 'IGO licence without a version', ...metadata };
  }
  // A licence that the reader has no word for: the statement must begin with its name, and the reader must find no doubt and no
  // restriction in the rest. The rest is read with the name of a licence that it knows in the place of this one.
  if (row.own_name && said.cls === 'unknown') {
    const rest = line.license.replace(new RegExp(`^\\s*(?:${row.own_name})`, 'iu'), 'CC BY 4.0 ');
    if (rest !== line.license && read(rest).cls === 'cc-by') said = { cls: row.engine, copy: false };
  }
  if (row.copied !== 'no' && closes(line.license)) return stop('the statement closes the work', `the class is "${line.license_class}", and the statement closes the work`);
  if (row.copied !== 'no' && DENIED.test(folded.replace(/\bu\. ?s\.?(?= )/g, 'us'))) return stop('the class and the statement disagree', `the class is "${line.license_class}", and the statement denies what would make the work free`);
  if (!row.reads.includes(said.cls)) return stop('the class and the statement disagree', `the class is "${line.license_class}", and the engine reads "${said.cls}" in the statement`);
  if (row.copied === 'no') return { cls: row.engine, copied: 'no', ...metadata };
  // An address and a number are no reason: the class pd needs words.
  const reason = row.engine === 'pd' && line.license_class === 'pd' ? line.license.replace(/https?:\/\/\S+/gi, ' ') : line.license;
  const wordless = row.engine === 'pd' && line.license_class === 'pd' && !/\p{L}{2,}/u.test(reason.replace(/public ?domain|domaine public|\b(?:the|in|is|work|image)\b/giu, ' '));
  if (row.names && (wordless || !new RegExp(row.names, 'iu').test(reason))) return stop(row.engine === 'pd' ? 'public domain without a reason' : 'a detail is missing', `the class is "${line.license_class}", and the statement does not name ${row.names_what}`);
  if (row.version && !said.version) return stop('a detail is missing', 'the statement names no version of the licence');
  if (row.law && !law) return stop('a detail is missing', 'the schema of the museum names no law for official works (classes.official.law in schema/licences.json)');
  return { cls: row.engine, ...(said.version ? { version: said.version } : {}), copied: row.copied, ...metadata };
}

/**
 * A line of a link-only class (`unknown`, `read-only`) gives facts and a link: identifiers, dates, numbers, names. Nothing of its file is
 * copied. Holds also where its statement reads as open, because the class is the narrower of the two; not for "no known restrictions".
 * A line whose statement names an IGO licence without a version is read as `unknown`, whatever its class says.
 */
export const linkOnly = (line: Pick<ManifestLine, 'license_class'>, v: Verdict): boolean =>
  v.cls === 'link-only' && v.copied === 'no' && (v.sort === 'IGO licence without a version'
    || (Object.hasOwn(CLASS_TABLE.classes, line.license_class) && CLASS_TABLE.classes[line.license_class]!.engine === 'link-only'));

/** What a list says of its part of a file whose line does not settle the licence: the class, and the words of the line's note that say so. */
export type Terms = { lic: string; note: string };
const oneSpace = (s: string): string => s.replace(/\s+/g, ' ').trim();
/** True when a line does not settle the licence by itself: its class is `mixed`, or it says "public domain" and leaves the reason to its note. */
export const needsTerms = (line: Pick<ManifestLine, 'license' | 'license_class'>): boolean =>
  line.license_class === 'mixed' || classOfLine(line).sort === 'public domain without a reason';
/** Why such a line does not settle it, for a message. */
export const unsettled = (line: Pick<ManifestLine, 'license_class'>): string => (line.license_class === 'mixed' ? 'has the class "mixed"' : 'says "public domain" without a reason');
/**
 * The verdict on a part of such a file. The words must stand in the note of the line (or in its statement), and the class must agree with
 * them by the same rule as for a whole line. A line that settles its licence keeps its own verdict: nobody can say another one.
 */
export function verdictWith(line: Pick<ManifestLine, 'license' | 'license_class'> & { license_note?: unknown }, terms?: Terms): Verdict {
  const own = classOfLine(line);
  if (!terms || !needsTerms(line)) return own;
  const words = oneSpace(terms.note);
  const stop = (look: string): Verdict => ({ cls: 'link-only', copied: 'no', look, sort: 'the class and the statement disagree' });
  if (words.length < 3 || ![line.license, line.license_note].some((s) => typeof s === 'string' && oneSpace(s).includes(words))) return stop(`the words "${words}" do not stand in the note of the line`);
  return classOfLine({ license: words, license_class: terms.lic });
}

/** Whether a file of this verdict may be copied for a use. A statement on the metadata never lets a picture through. */
export const mayCopy = (v: Verdict, use: Use): boolean => !v.look && !(use === 'picture' && v.metadata) && (v.copied === 'yes' ? use !== 'font' : v.copied === 'data' ? use === 'data' : v.copied === 'fonts' ? use === 'font' : false);

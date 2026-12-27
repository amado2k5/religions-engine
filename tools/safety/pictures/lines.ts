// The lines by which a reader answers for a picture or for a flag, and who counts as a reader. Pure functions; the rule (rule.ts) says what a line opens.
//
//   content/reviews/media.json   { "v": 1, "reviewed": [ { "id": "media/…", "reader", "date", "answer", "saw", "reason"?, "second"?: { "reader", "date" } } ] }
//
//   answer   one of the five below, or a list of them where a picture stands in two nets:
//            "no-figure"              the picture shows no figure of a prophet or of a Companion
//            "no-people"              the photograph shows no person: a building, a landscape, an object
//            "people-alive-and-free"  it shows people, and none of them is dead, wounded or detained
//            "remains-before-1900"    the human remains that it shows are older than 1900, and no object or person of the museum dates them: two
//                                     readers, and the reason names the source of the date (the report of the dig, the page of the holder)
//            "refuse"                 it may not be shown: the record must carry `prophet-depiction` or `modern-dead`, and the picture is withheld from this line on
//   saw      the SHA-256 of the file that the reader looked at: one of the derived files of the picture, as derived/media/ gives it
//   reason, second   asked of a line that opens what the narrow net, the word list of the modern dead or a record that is never shown holds back:
//            there two readers answer, and the first says in 30 characters or more what the picture shows
//
//   content/reviews/flags.json   { "v": 1, "removed": [ { "id", "flag", "readers": [two], "date", "reason" (40 characters or more) } ] }
//
// A fault in a line takes away its power to open, and never its power to close: a line that refuses closes the picture whatever its fault is, and the fault
// is still reported (`refusalOf`). Every answer that begins with "refus" refuses, in any case and with any sign behind it. A list that is no JSON, and a line
// that has no readable answer or names no picture, may hold a refusal that nobody can see: it stops the build, the pack and the upload (`unreadableLine`).
//
// A name is a model and its role: every reader of media.json has one behind a comma ("Claude Opus 5.6, reader A"), and never "writer" or "reviser". A reader is
// never the tool or the writer of the record (`prov.by`; without a role it counts as "…, writer"), and two readers are two only when neither name holds the other. Where a record
// does not say who wrote it, no single reader is enough for any answer, and no tool is a reader: the rule asks for two readers and a reason.
import { authorName, isDay, isReader, isReason, isTool, lineFaults, roleFault, sameReader, sawOf, type Second } from '../never-shown/review-line.ts';

export const ANSWERS = ['no-figure', 'no-people', 'people-alive-and-free', 'remains-before-1900', 'refuse'] as const;
export type Answer = (typeof ANSWERS)[number];
/** One line of content/reviews/media.json that has the right shape. */
export type Look = { id: string; reader: string; date: string; answer: Answer[]; saw: string[]; reason?: string; second?: Second;
  /** A line that refuses and has a fault (`refusalOf`): it closes the picture, and answers nothing else. */
  closesOnly?: true };

/** A name without case, spaces and punctuation: "Test Agent, second pass" is "testagentsecondpass". */
export const foldName = (s: string): string => s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
/** True when two names are one reader: after folding, one holds the other. "Test Agent" and "Test Agent, second pass" are one. */
export const oneReader = sameReader;
/** True when a reader is the author or the importer of a record (`prov.by`): the side that would gain does not answer for it. */
export const isAuthor = (reader: string, rec: { prov?: { by?: string } }): boolean => Boolean(rec.prov?.by?.trim()) && oneReader(reader, authorName(rec.prov!.by!));
export { isTool };

const SHA = /^[0-9a-f]{64}$/;
/**
 * The answers of a line. A line of the older form, with two readers, a reason and no answer, says what such a line always said: the picture bears a
 * name or a word of the rule and shows no figure ("no-figure").
 */
const answersOf = (line: Record<string, unknown>): unknown[] => (line.answer === undefined ? ['no-figure'] : Array.isArray(line.answer) ? line.answer : [line.answer]);
/** What is wrong with the shape of one line of content/reviews/media.json, in words. Pure. */
export function lookFaults(line: Record<string, unknown>): string[] {
  const second = line.second as Partial<Second> | null | undefined;
  const roles = [isReader(line.reader) ? roleFault(line.reader, 'reader') : undefined, isReader(second?.reader) ? roleFault(second.reader, 'second.reader') : undefined].filter((f): f is string => Boolean(f));
  // The older form: no answer, and so two readers and a reason, as tools/safety/never-shown/review-line.ts asks of them.
  if (line.answer === undefined) return [...lineFaults(line), ...roles];
  const out = roles;
  if (!isReader(line.reader)) out.push('"reader" must name who looked: a person, or a model with its version');
  if (!isDay(line.date)) out.push('"date" must be a day (2026-12-26)');
  const answer = answersOf(line);
  if (!answer.length || !answer.every((a) => (ANSWERS as readonly unknown[]).includes(a)) || new Set(answer).size !== answer.length) out.push(`"answer" must be one of ${ANSWERS.join(', ')}, or a list of them`);
  else if (answer.includes('refuse') && answer.length > 1) out.push('"refuse" stands alone: a picture that is refused has no other answer');
  const saw = sawOf(line.saw);
  if (!saw.length || !saw.every((h) => SHA.test(h)) || (Array.isArray(line.saw) && saw.length !== line.saw.length)) out.push('"saw" must be the SHA-256 of the file that the reader looked at');
  if (line.reason !== undefined && !isReason(line.reason)) out.push('"reason" must say what the picture shows and why it may be shown, in 30 characters and five words or more');
  if (answer.includes('remains-before-1900') && (line.second === undefined || line.reason === undefined)) out.push('"remains-before-1900" needs a second reader and a reason that names the source of the date');
  if (line.second !== undefined) {
    if (!second || typeof second !== 'object' || !isReader(second.reader) || !isDay(second.date)) out.push('"second" must name a second reader and the day of the second look');
    else {
      if (typeof line.reader === 'string' && oneReader(second.reader, line.reader)) out.push('"second" must be another reader than the first: after folding case, spaces and punctuation, neither name may hold the other');
      if (isDay(line.date) && second.date < line.date) out.push('the second look is dated before the first');
    }
  }
  return out;
}
/** The line in its one form. Call it only for a line without a fault. */
export const lookOf = (line: Record<string, unknown>): Look => ({
  id: String(line.id), reader: String(line.reader), date: String(line.date), answer: answersOf(line) as Answer[], saw: sawOf(line.saw),
  ...(typeof line.reason === 'string' ? { reason: line.reason } : {}), ...(line.second ? { second: line.second as Second } : {}),
});
/** The word of an answer: without the signs, the capitals and the accents around it. */
const wordOf = (a: unknown): string => (typeof a === 'string' ? a.normalize('NFKD').replace(/\p{M}/gu, '').replace(/^[^\p{L}]+/u, '').toLowerCase() : '');
const given = (line: Record<string, unknown>): unknown[] => (Array.isArray(line.answer) ? line.answer : [line.answer]);
/** True when a line refuses its picture, however it is written: every answer that begins with "refus" ("Refused.", "REFUSE - figure"), alone or among others. */
const refuses = (line: Record<string, unknown>): boolean => given(line).some((a) => wordOf(a).startsWith('refus'));
/** The id of a media record. */
const MEDIA_ID = /^media\/[a-z0-9]+(?:-[a-z0-9]+)*$/;
/**
 * Why nobody can tell what a line of content/reviews/media.json says: it is no line, it names no picture, or it has no readable answer. Such a line may be
 * a refusal, so it stops the build, the pack and the upload (read.ts, `mustRead`). A line with any other fault opens nothing and stops nothing. Pure.
 */
export function unreadableLine(line: unknown): string | undefined {
  if (!line || typeof line !== 'object' || Array.isArray(line)) return 'it is no line of the list';
  const l = line as Record<string, unknown>;
  if (typeof l.id !== 'string' || !MEDIA_ID.test(l.id)) return `"id" must be the id of a media record, and is ${JSON.stringify(l.id) ?? 'not there'}`;
  if (refuses(l)) return undefined;
  const other = Object.keys(l).find((k) => k !== 'answer' && /answ/i.test(k));
  if (other) return `${l.id}: "${other}" is no key of a line; the answer stands under "answer"`;
  // The older form has two readers, a reason and no answer.
  if (l.answer === undefined) return l.second && l.reason ? undefined : `${l.id}: it has no answer`;
  const all = given(l);
  return all.length && all.every((a) => (ANSWERS as readonly unknown[]).includes(a)) ? undefined : `${l.id}: its answer ${JSON.stringify(l.answer)} is none of ${ANSWERS.join(', ')}`;
}
/**
 * What is left of a line with a fault: a fault takes away its power to open, never its power to close. So a line that refuses still closes its picture;
 * any other line with a fault is nothing.
 */
export const refusalOf = (line: Record<string, unknown>): Look | undefined => (refuses(line)
  ? { id: String(line.id), reader: typeof line.reader === 'string' && line.reader.trim() ? line.reader : 'without a name', date: typeof line.date === 'string' && line.date.trim() ? line.date : 'a day that the line does not say', answer: ['refuse'], saw: [], closesOnly: true } : undefined);
/** True for a line with two readers and a reason: the only kind that opens what is "never shown" by a net, a word or a record. */
export const twoReaders = (l: Look): boolean => Boolean(l.second && l.reason);

/** One line of content/reviews/flags.json: two readers let a protective flag go. */
export type FlagLine = { id: string; flag: string; readers: [string, string]; date: string; reason: string };
/** What is wrong with the shape of one line of content/reviews/flags.json. Pure. */
export function flagLineFaults(line: Record<string, unknown>): string[] {
  const out: string[] = [];
  if (typeof line.id !== 'string' || !/^[a-z]+\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(line.id)) out.push('"id" must be the id of a record');
  if (typeof line.flag !== 'string' || !line.flag) out.push('"flag" must name the flag that was removed');
  const readers = Array.isArray(line.readers) ? line.readers : [];
  if (readers.length !== 2 || !readers.every(isReader)) out.push('"readers" must name two readers: persons, or models with their versions');
  else if (oneReader(readers[0] as string, readers[1] as string)) out.push('the two readers are one: after folding case, spaces and punctuation, neither name may hold the other');
  if (!isDay(line.date)) out.push('"date" must be a day (2026-12-26)');
  if (typeof line.reason !== 'string' || line.reason.trim().length < 40 || !isReason(line.reason)) out.push('"reason" must say in 40 characters or more why the flag may go');
  return out;
}

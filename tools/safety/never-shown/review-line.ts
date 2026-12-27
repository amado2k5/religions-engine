// A line by which a reader lets a picture through that a rule of care holds back. One reader looks at the file and says what it shows; a second
// reader, somebody else, looks again. Three lists hold such lines, and all are read here in one way:
//
//   content/reviews/media.json      { "id": "media/…", "reader", "date", "reason", "saw", "second": { "reader", "date" } }
//   schema/no-depiction.json        "cleared": the same, for a person who only bears such a name or such a word
//   schema/media-review/*.json      "clear": id, flag, why (the reason), and reader, date, saw, second; "seen": id, by, at, says, and saw, second
//
// `saw` is the SHA-256 of the file that the reader looked at: one of the files of the picture in derived/media/, or a list with one for each
// picture where the line stands for a person or an object. A picture whose bytes change has another hash, and needs a new look.
import { LOOKS } from '../normalise.ts';

export type Second = { reader: string; date: string };
export type ReviewLine = { id: string; reader: string; date: string; reason: string; saw: string | string[]; second: Second };

const SHA = /^[0-9a-f]{64}$/;
export const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v;
const plain = (s: string) => s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
/** A name, or a model with its version: three letters or more, and not one letter again and again. */
export const isReader = (v: unknown): v is string => typeof v === 'string' && (v.match(/\p{L}/gu) ?? []).length >= 3 && new Set((v.match(/\p{L}/gu) ?? []).map((c) => c.toLowerCase())).size >= 2;
/** One form of a name: small letters and digits alone, without accents; a letter of Cyrillic or Greek that looks like a Latin one is that one. */
const fold = (s: string): string => plain([...s.normalize('NFKD').replace(/\p{M}/gu, '')].map((c) => LOOKS[c] ?? c).join('')).replaceAll(' ', '');
/** The name of a model with its version ("Claude Opus 5.6", "claude-opus-5-6"). Every other name is taken as the name of a person, also a model without a version. */
const isModel = (name: string): boolean => /^(?:claude|gpt|gemini|gemma|llama|mistral|qwen|deepseek|grok)(?: (?:opus|sonnet|haiku|fable|pro|flash|large|small|mini))? v?\d+(?: \d+)*(?: (?:pro|flash|large|small|mini|preview))?$/.test(plain(name));
/**
 * Who stands in a name, each in one form. Before the first comma, bracket or dash stand one name or several ("Claude Opus 5.6 and Jane Doe"), behind it the role. The
 * role belongs to a model alone, for one model can work as several agents; a person is one reader, whatever the role.
 */
function whoIn(name: string): { key: string; person: boolean; words: string[] }[] {
  const at = /[,()[\]|:–—]|\s-\s/.exec(name)?.index ?? name.length;
  return name.slice(0, at).split(/\s+(?:and|with|et|und)\s+|[&+;/]/i).map((n) => (isModel(n) ? { key: fold(n + name.slice(at)), person: false, words: [] } : { key: fold(n), person: true, words: plain(n).split(' ').map(fold).filter(Boolean) })).filter((w) => w.key);
}
/** Whether two names of people can be one person: each word of the shorter stands in the other, in any order, and a single letter stands for a word that begins with it ("J. Doe", "Doe Jane", "Jane M. Doe"). One whole word must be the same. */
function onePerson(a: readonly string[], b: readonly string[]): boolean {
  const [few, many] = a.length <= b.length ? [a, [...b]] : [b, [...a]];
  let whole = false;
  // The whole words first, so that a letter does not take the place of one.
  for (const w of [...few].sort((x, y) => y.length - x.length)) {
    const same = many.indexOf(w);
    const at = same >= 0 ? same : many.findIndex((o) => (w.length === 1 && o.startsWith(w)) || (o.length === 1 && w.startsWith(o)));
    if (at < 0) return false;
    if (same >= 0 && w.length > 1) whole = true;
    many.splice(at, 1);
  }
  return whole;
}
/**
 * True when two names are one reader: after folding case, accents, spaces and punctuation, one holds the other, as a whole or by one of the people in it. "Test Agent" and
 * "Test Agent, second pass" are one reader, "Jane Doe, editor" and "Jane Doe, checker" too, and so are a model and the same model with a longer version. "Claude Opus 5.6,
 * reader A" and "Claude Opus 5.6, reader B" are two agents of one model.
 */
export function sameReader(a: string, b: string): boolean {
  const [x, y] = [fold(a), fold(b)];
  if (x === '' || y === '' || x.includes(y) || y.includes(x)) return true;
  const [mine, theirs] = [whoIn(a), whoIn(b)];
  return mine.some((w) => w.person && y.includes(w.key)) || theirs.some((w) => w.person && x.includes(w.key))
    || mine.some((w) => theirs.some((o) => w.key.includes(o.key) || o.key.includes(w.key) || (w.person && o.person && onePerson(w.words, o.words))));
}
/** True for a name in the form of a tool of the engine ("ingest/commons", "tools/safety/pictures"), whatever role stands behind it: a tool is no reader. */
export const isTool = (name: string): boolean => /^[\w.-]+\/[\w./-]+$/.test(name.split(',')[0]!.trim());
/** The role of a name: what stands behind its first comma, with three letters or more ("reader A" of "Claude Opus 5.6, reader A"). */
export const roleOf = (name: string): string | undefined => { const role = /,(.*)$/s.exec(name)?.[1]!.trim(); return role && (role.match(/\p{L}/gu) ?? []).length >= 3 ? role : undefined; };
/**
 * The name of who wrote a text or a record, as it is compared with a reader: a model has its role in its name, so a name without a role gets the one that it had
 * ("Claude Opus 5.6" is "Claude Opus 5.6, writer"). Another agent of the same model, with the role of a reader, is then somebody else, and the bare name of the
 * model is still the writer. The role of a person changes nothing (`sameReader`), and a tool has none.
 */
export const authorName = (name: string, role: 'writer' | 'reviser' = 'writer'): string => (!name.trim() || isTool(name) || roleOf(name) ? name : `${name.trim()}, ${role}`);
/** Why a name cannot stand as a reader of a page or a picture, or nothing: it must say the role behind a comma, and a writer, an author or a reviser is no reader. */
export function roleFault(name: unknown, key: string): string | undefined {
  const role = typeof name === 'string' ? roleOf(name) : undefined;
  return role && !/(?:^| )(?:writer|author|reviser)(?: |$)/.test(plain(role)) ? undefined : `"${key}" must be a name and its role behind a comma, such as "Claude Opus 5.6, reader A"; "writer", "author" and "reviser" are no roles of a reader`;
}
/** A reason: 30 characters, five words, and not one word again and again. */
export function isReason(v: unknown): v is string {
  if (typeof v !== 'string' || v.trim().length < 30) return false;
  const words = plain(v).split(' ').filter(Boolean);
  return words.length >= 5 && new Set(words).size >= 4;
}
export const sawOf = (saw: unknown): string[] => (Array.isArray(saw) ? saw : [saw]).filter((x): x is string => typeof x === 'string');

/** What is wrong with one line by itself, in words. `saw` may wait where there is no file yet (`noFile`). Pure. */
export function lineFaults(line: { reader?: unknown; date?: unknown; reason?: unknown; saw?: unknown; second?: unknown }, noFile = false): string[] {
  const out: string[] = [];
  if (!isReader(line.reader)) out.push('"reader" must name who looked: a person, or a model with its version');
  if (!isDay(line.date)) out.push('"date" must be a day (2026-12-26)');
  if (!isReason(line.reason)) out.push('"reason" must say what the picture shows and why it may be shown, in 30 characters and five words or more');
  const saw = sawOf(line.saw);
  if (!(noFile && line.saw === undefined) && (!saw.length || !saw.every((h) => SHA.test(h)) || (Array.isArray(line.saw) && saw.length !== line.saw.length))) out.push('"saw" must be the SHA-256 of the file that the reader looked at');
  const second = line.second as Partial<Second> | null | undefined;
  if (!second || typeof second !== 'object' || !isReader(second.reader) || !isDay(second.date)) out.push('"second" must name a second reader and the day of the second look');
  else {
    if (typeof line.reader === 'string' && sameReader(second.reader, line.reader)) out.push('"second" must be another reader than the first: after folding case, spaces and punctuation, neither name may hold the other');
    if (isDay(line.date) && second.date < line.date) out.push('the second look is dated before the first');
  }
  return out;
}

/** The fault of a line whose picture has no file yet. */
export const NO_FILE = 'the picture has no file in derived/media/, so nobody can compare what the reader saw';
/** The pictures of a line, each with the hashes of its published files. A picture without a file has an empty list. */
export type Files = (id: string) => readonly (readonly string[])[];
/**
 * What is wrong with the lines of one list against the files and against each other. `shows` names what a picture is a picture of: two lines may have
 * one reason only where both name one building or one object. Returns the faults of each line, in the order of the lines. Pure.
 */
export function listFaults(lines: readonly ReviewLine[], files: Files, shows: (id: string) => readonly string[]): string[][] {
  const first = new Map<string, ReviewLine[]>();
  return lines.map((l) => {
    const out: string[] = [];
    const saw = new Set(sawOf(l.saw));
    for (const hashes of files(l.id)) {
      if (!hashes.length) out.push(NO_FILE);
      else if (!hashes.some((h) => saw.has(h))) out.push('"saw" is the hash of no file of the picture: the file has changed since the look, or the reader looked at another one; it needs a new review');
    }
    const key = plain(l.reason);
    const mine = new Set(shows(l.id));
    const twin = (first.get(key) ?? []).find((o) => !shows(o.id).some((x) => mine.has(x)));
    if (twin) out.push(`"reason" is the same text as the one of ${twin.id}, and the two show different things`);
    first.set(key, [...(first.get(key) ?? []), l]);
    return [...new Set(out)];
  });
}

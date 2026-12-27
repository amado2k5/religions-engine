// `museum private:check` and the check `private-lists` (docs/engineering/03-data-and-ingest.md, section 6a). The build machine has no private list. So the
// command runs on the machine that has them: it reads every Wikidata number of the museum, says only how many stand in a list, and when that is none it writes a
// mark with one hash of the lists and one of the numbers that it asked. The check compares the numbers of the files with the mark: a number more or less asks for
// the command again, and a changed word does not.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { isText, ROOT, trackedFiles, type Check, type Problem } from '../../check/lib.ts';
import { keepPlaces, PRIVATE_PLACES } from '../../ingest/lib/reports.ts';
import { isListed, numbersIn, readPrivateLists } from './lists.ts';

export const MARK = 'ingest/reports/private-lists.json';
/** The folders that the command reads, with the files that lie in no folder. `manifests/` and `catalogue/` belong to the ground work, which has a check of its own. */
const FOLDERS = ['content', 'data', 'derived', 'docs', 'ingest', 'registry', 'schema', 'site'];
const READ = new RegExp(`^(?:(?:${FOLDERS.join('|')})/|[^/]+$)`);
/** Text files that no other check reads as text. */
const ALSO = /\.(?:geojson|ndjson)$/i;
const AGAIN = 'run `museum private:check --on <day>` on the machine that has the private lists, and commit the mark';
type Mark = { v: 1; about: string; on: string; lists: string; numbers: string };

/** The files that the command reads: the text files of the folders and of the root, without the mark itself. */
export const filesRead = (): string[] => trackedFiles().filter((f) => READ.test(f) && (isText(f) || ALSO.test(f)) && f !== MARK);
/** One hash over the Wikidata numbers of files, their names too. The mark stands on it: it says of exactly these numbers that none is on a list. */
export function hashOfNumbers(files: readonly string[]): string {
  const all = new Set<string>();
  for (const f of files) for (const q of [...numbersIn(f), ...numbersIn(readFileSync(join(ROOT, f), 'utf8'))]) all.add(q);
  return createHash('sha256').update([...all].sort().join('\n')).digest('hex');
}
const readMark = (): Partial<Mark> | undefined => {
  if (!existsSync(join(ROOT, MARK))) return undefined;
  try { return JSON.parse(readFileSync(join(ROOT, MARK), 'utf8')) as Partial<Mark>; } catch { return {}; }
};

/** Runs the command. Returns the exit code. It prints how many, and the file and the line of each place, and never a number: the numbers are written outside every repository. */
export function privateCheck({ on, say = console.log }: { on?: string; say?: (line: string) => void } = {}): number {
  const lists = readPrivateLists();
  const files = filesRead();
  const found = new Set<string>();
  const places: { file: string; line: number; item: string }[] = [];
  for (const file of files) readFileSync(join(ROOT, file), 'utf8').split('\n').forEach((text, i) => { for (const q of numbersIn(text)) if (isListed(q, lists)) { found.add(q); places.push({ file, line: i + 1, item: q }); } });
  // The name of a file can hold a number too.
  for (const file of files) for (const q of numbersIn(file)) if (isListed(q, lists)) { found.add(q); places.push({ file, line: 0, item: q }); }
  if (found.size) {
    say(`${found.size} Wikidata number(s) of this museum stand in a private list. No mark is written.`);
    // The file and the line, so that a person finds it, and never the number: not in the name of a file either.
    const at = new Map<string, number>();
    for (const p of places) {
      const file = [...numbersIn(p.file)].some((q) => isListed(q, lists)) ? `a file in ${p.file.includes('/') ? `${p.file.slice(0, p.file.indexOf('/'))}/` : 'the root'} whose name holds a number` : p.file;
      const key = p.line && file === p.file ? `${file}:${p.line}` : file;
      at.set(key, (at.get(key) ?? 0) + 1);
    }
    for (const [key, n] of [...at].slice(0, 50)) say(`  ${key}  ${n}`);
    if (at.size > 50) say(`  and ${at.size - 50} more places`);
    say(keepPlaces(places) ? `Where they stand: ${PRIVATE_PLACES} (outside every repository; copy nothing of it into one).` : 'Where they stand could be kept nowhere: name a work folder outside every repository (MUSEUM_WORK).');
    return 1;
  }
  const hash = hashOfNumbers(files);
  const was = readMark();
  if (was?.v === 1 && was.numbers === hash && was.lists === lists.hash && was.on) { say(`0 Wikidata numbers of this museum stand in a private list; the mark of ${was.on} is true.`); return 0; }
  if (!on || !/^\d{4}-\d\d-\d\d$/.test(on) || Number.isNaN(Date.parse(on)) || new Date(on).toISOString().slice(0, 10) !== on) throw new Error('0 Wikidata numbers of this museum stand in a private list. The mark names the day: say which (--on 2026-12-27)');
  mkdirSync(dirname(join(ROOT, MARK)), { recursive: true });
  const mark: Mark = { v: 1, about: 'No Wikidata number of this museum stands in a private list (docs/engineering/03-data-and-ingest.md, section 6a). Written by "museum private:check"; never by hand.', on, lists: lists.hash, numbers: hash };
  writeFileSync(join(ROOT, MARK), JSON.stringify(mark, null, 1) + '\n');
  say(`0 Wikidata numbers of this museum stand in a private list. Written: ${MARK}`);
  return 0;
}

/** What is wrong with the mark. The check runs where no list is, so it asks the files alone. Pure. */
export function markFaults(mark: Partial<Mark> | undefined, numbers: string): string[] {
  if (!mark) return [`the mark is missing: nobody asked the private lists yet; ${AGAIN}`];
  if (mark.v !== 1 || !/^\d{4}-\d\d-\d\d$/.test(mark.on ?? '') || ![mark.lists, mark.numbers].every((x) => /^[0-9a-f]{64}$/.test(x ?? ''))) return [`the mark is not one that the command writes; ${AGAIN}`];
  return mark.numbers === numbers ? [] : [`the museum has other Wikidata numbers than on ${mark.on}, the day of the mark; ${AGAIN}`];
}
export const privateListsCheck: Check = {
  name: 'private-lists',
  about: 'the private lists of who is left out were asked for the files as they stand (museum private:check)',
  run(): Problem[] {
    const mark = readMark();
    privateListsCheck.note = `${mark?.on ? `asked on ${mark.on} for ` : ''}${FOLDERS.join(', ')} and the files of the root; this check reads the mark and no list`;
    return markFaults(mark, hashOfNumbers(filesRead())).map((message) => ({ file: MARK, message }));
  },
};

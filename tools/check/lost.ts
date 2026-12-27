// What a check says of a record that the museum does not hold. A record can be missing because a private list holds it back (docs/engineering/03-data-and-ingest.md, section
// 6a), and the machine that runs the checks has no list and cannot know. So no line of a check, of a build or of a tool names such a record, whatever check wrote it: the
// screen gives the number, and the line stands outside every repository, in the same file as the lost rows of the import (`lostLines`). The check fails as before.
//
// Two kinds of ids are no secret and are named: the shared subjects of the engine (registry/subjects.json), which every museum reads from one public list, and whatever
// the museum holds itself.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { lostLines, type LostRow } from '../ingest/lib/reports.ts';
import { DATA, ENGINE, ROOT } from '../lib/paths.ts';
import { schema } from '../lib/schema.ts';
import type { Problem } from './lib.ts';

/** The records and the stories that a text names, as an id ("person/x"), as an address ("/person/x/", "https://…/ar/person/x/"), as a file of theirs ("content/en/person/x.md", "dist/person/x/index.html") or as their preview card ("cards/person/x.jpg"). A shard ("data/person/people-00.jsonl") is none. Pure. */
export function idsIn(text: string, classes: ReadonlySet<string>): string[] {
  const out = new Set<string>();
  for (const [token] of text.matchAll(/[\p{L}\p{N}_.~%$@/-]+/gu)) {
    // A preview card has the class and the name of its record: "cards/person/x.jpg", also behind "/media/" or a folder of work.
    const card = /(?:^|\/)cards\/([a-z]+)\/([a-z0-9]+(?:-[a-z0-9]+)*)\.jpg(?![\p{L}\p{N}_-])/u.exec(token);
    if (card) { if (classes.has(card[1]!)) out.add(`${card[1]}/${card[2]}`); continue; }
    const path = token.replace(/^\/\/[^/]+/, '').replace(/^(?:.*\/)?(?:content|dist)\//, '').replace(/^\/+/, '').replace(/^(?!all\/)[a-z]{2,3}(?:-[a-z]+)?\/(?=[a-z]+\/)/, '');
    // The folder of the files of the pictures: a picture has no page.
    if (path.startsWith('media/') && path !== token) continue;
    const m = /^([a-z]+)\/([a-z0-9]+(?:-[a-z0-9]+)*)(?![\p{L}\p{N}_%$@~-])/u.exec(path);
    if (m && classes.has(m[1]!)) out.add(`${m[1]}/${m[2]}`);
  }
  return [...out];
}

let held: { classes: Set<string>; ids: Set<string> } | undefined;
/** What the museum holds: the ids and the former ids of its records, its stories, and the shared subjects of the engine. Read once, and only when something is wrong. */
function holdings(): { classes: Set<string>; ids: Set<string> } {
  if (held) return held;
  const ids = new Set<string>();
  const list = (dir: string): string[] => (existsSync(dir) ? readdirSync(dir) : []).filter((f) => !f.startsWith('.'));
  for (const cls of list(DATA)) for (const f of list(join(DATA, cls))) if (f.endsWith('.jsonl')) for (const line of readFileSync(join(DATA, cls, f), 'utf8').split('\n')) {
    const id = /^\{"id":"([^"]+)"/.exec(line)?.[1];
    if (id) ids.add(id);
    if (line.includes('"aliases":[')) try { for (const a of (JSON.parse(line) as { aliases?: string[] }).aliases ?? []) ids.add(a); } catch { /* The check `schema` says that the line is no JSON. */ }
  }
  for (const f of list(join(ROOT, 'content', 'en', 'story'))) if (f.endsWith('.md')) ids.add(`story/${f.slice(0, -3)}`);
  const shared = join(ENGINE, 'registry', 'subjects.json');
  try { for (const s of (JSON.parse(readFileSync(shared, 'utf8')) as { subjects?: { id: string }[] }).subjects ?? []) ids.add(s.id); } catch { /* The check `registry` says what is wrong with it. */ }
  return held = { classes: new Set(Object.keys(schema('classes').classes as object)), ids };
}
/** Another list of checks begins: the records are read again. */
export const readAgain = (): void => { held = undefined; };
/** Whether a text names a record that the museum does not hold. */
export function namesLost(text: string): boolean {
  if (!text.includes('/')) return false;
  const { classes, ids } = holdings();
  return idsIn(text, classes).some((id) => !ids.has(id));
}
/** The file of a problem without what would lead to the record: a text and a page are counted by their folder. */
const folderOf = (file: string): string => /^(?:content\/[^/]+|dist)\//.exec(file)?.[0] ?? (namesLost(file) ? `${file.split('/')[0]}/` : file);

/** The lines of some problems for the screen. What names a record that is not there is counted by its file, and `from`, the command that asks, writes the rows outside every repository. */
export function openLines(from: string, problems: readonly Problem[]): string[] {
  const lost: LostRow[] = [];
  const out: string[] = [];
  for (const p of problems) {
    const at = `${p.file}${p.line ? `:${p.line}` : ''}`;
    if (p.lost || namesLost(`${at}: ${p.message}`)) lost.push({ file: folderOf(p.file), row: `${at}: ${p.message}` }); else out.push(`${at}: ${p.message}`);
  }
  return [...out, ...lostLines(from, lost)];
}
/** A sentence for the screen, whole or not at all. */
export const openText = (from: string, text: string): string => openLines(from, [{ file: 'museum', message: text }]).map((l) => l.replace(/^museum: /, '')).join('\n');

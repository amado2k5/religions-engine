// Makes schema/never-shown-names.json: the names of every person whom no museum shows, from the records of islam.museum.
//
//   MUSEUM_ROOT=fixture node tools/safety/never-shown/build.ts <checkout of islam.museum> [--out <file>] [--dry-run]
//
// The checkout is a folder on this machine. The tool fetches nothing and runs nothing of it: it reads data/person/*.yaml as data, and the
// commit. The marks that make a person one of the list are those of `imMarks` (tools/ingest/lib/no-depiction.ts). A sparse checkout is enough:
//
//   git clone --depth 1 --filter=blob:none --no-checkout https://github.com/amado2k5/islam-museum <folder>
//   cd <folder> && git sparse-checkout set --no-cone /data/person/ && git checkout
//
// The engine has no YAML reader, and a reader of our own could drop a name without a word. Python with PyYAML (its safe loader) reads the files.
import { execFileSync } from 'node:child_process';
import { existsSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { imMarks, type Marks } from '../../ingest/lib/no-depiction.ts';
import { ENGINE } from '../../lib/config.mjs';
import { schema } from '../../lib/schema.ts';
import { LAST_BIRTH, livedLater, nameKey, NAMES_FILE, namesIn, type Listed, type NameList } from './names.ts';

export const REPOSITORY = 'https://github.com/amado2k5/islam-museum';
const ABOUT = 'Who is never shown: every person record of islam.museum that carries one of its marks for a prophet, a Companion or the household of the Prophet Muhammad (tools/ingest/lib/no-depiction.ts, imMarks), with the names of the record in every language, in the form of nameKey (tools/safety/never-shown/names.ts). '
  + 'Made by tools/safety/never-shown/build.ts and never edited by hand: a wrong row is corrected in islam.museum, and a person who only bears such a name is cleared with a reason under "cleared" of schema/no-depiction.json. born and died are years, negative before the common era.';

const READER = `
import glob, json, os, sys, yaml
loader = getattr(yaml, "CSafeLoader", yaml.SafeLoader)
for f in sorted(glob.glob(os.path.join(sys.argv[1], "*.yaml"))):
    with open(f, encoding="utf-8") as h:
        print(json.dumps(yaml.load(h, loader), ensure_ascii=False, default=str))
`;
/** Every record of the folder. A file that is no YAML stops the tool: a person would be missing. */
export function readPersons(dir: string): Record<string, unknown>[] {
  if (!existsSync(dir)) throw new Error(`${dir} is not there: give the folder of a checkout of islam.museum`);
  const out = execFileSync('python3', ['-I', '-c', READER, dir], { maxBuffer: 1 << 30, env: { ...process.env, PYTHONIOENCODING: 'utf-8' } }).toString('utf8');
  return out.split('\n').filter(Boolean).map((l) => JSON.parse(l) as Record<string, unknown>);
}

/** The year of a date of islam.museum ("0600~", "-0004", "0661-01"), or nothing where it names no single year. */
export function yearOf(date: unknown): number | undefined {
  const edtf = date && typeof date === 'object' ? (date as { edtf?: unknown }).edtf : date;
  const m = /^(-?)(\d{4})(?![\dXu])/.exec(String(edtf ?? '').trim());
  return m ? Number(`${m[1]}${m[2]}`) : undefined;
}

const texts = (v: unknown): string[] => (typeof v === 'string' ? [v] : Array.isArray(v) ? v.flatMap(texts) : v && typeof v === 'object' ? Object.values(v).flatMap(texts) : []);
/** Every name of a record, as it is written there: the label in every language, the other names, and the teknonyms and bynames of its name block. */
export function namesOfPerson(r: Record<string, unknown>): string[] {
  const list = (v: unknown) => (Array.isArray(v) ? v : v ? [v] : []) as Record<string, unknown>[];
  const parts = list(r.name_parts).flatMap((b) => ['kunya', 'laqab'].flatMap((k) => list(b[k]).flatMap((p) => [p.value, p.translit])));
  return [...texts(r.label), ...list(r.names).flatMap((n) => (typeof n === 'string' ? [n] : [n.value, n.translit])), ...texts(r.aliases).filter((a) => !a.startsWith('person/')), ...parts]
    .filter((s): s is string => typeof s === 'string' && s.trim() !== '');
}

/** The words of the longest name: a longer line of a record is a remark about a name. */
const LONGEST = 24;
/** The rows of the list. Pure. */
export function rowsOf(persons: readonly Record<string, unknown>[], marks: Pick<Marks, 'im'>): Listed[] {
  const out: Listed[] = [];
  for (const r of persons) {
    if (!imMarks(r, marks as Marks).length) continue;
    const names = [...new Set(namesOfPerson(r).flatMap(namesIn).map(nameKey))].filter((n) => n.length > 1 && !/^\d+$/.test(n) && n.split(' ').length <= LONGEST).sort();
    const was = (Array.isArray(r.aliases) ? r.aliases : []).filter((a): a is string => typeof a === 'string' && a.startsWith('person/')).sort();
    const wikidata = (r.external_ids as { wikidata?: unknown } | undefined)?.wikidata;
    let [born, died] = [yearOf(r.born), yearOf(r.died)];
    // Nobody of the list was born after 800: such years belong to a namesake, and they would rule out the right person.
    if (livedLater({ ...(born !== undefined ? { start: { y: born } } : {}), ...(died !== undefined ? { end: { y: died } } : {}) })) born = died = undefined;
    out.push({ im: String(r.id), ...(was.length ? { was } : {}), ...(typeof wikidata === 'string' && /^Q\d+$/.test(wikidata) ? { wikidata } : {}), ...(born !== undefined ? { born } : {}), ...(died !== undefined ? { died } : {}), names });
  }
  return out.sort((a, b) => (a.im < b.im ? -1 : 1));
}

/** The file: one person on a line, so that a change can be read. */
export function textOfList(list: Listed[], commit: string): string {
  const head: Omit<NameList, 'list'> = { about: ABOUT, from: { repository: REPOSITORY, commit }, persons: list.length, names: new Set(list.flatMap((p) => p.names)).size };
  return `${JSON.stringify(head, null, 1).slice(0, -2)},\n "list": [\n${list.map((p) => `  ${JSON.stringify(p)}`).join(',\n')}\n ]\n}\n`;
}

function main(argv: string[]): void {
  const at = argv.indexOf('--out');
  const out = at >= 0 ? resolve(argv[at + 1]!) : join(ENGINE, NAMES_FILE);
  const from = argv.find((a, i) => !a.startsWith('--') && (at < 0 || i !== at + 1));
  if (!from) throw new Error('usage: node tools/safety/never-shown/build.ts <checkout of islam.museum> [--out <file>] [--dry-run]');
  const commit = execFileSync('git', ['-C', from, 'rev-parse', 'HEAD']).toString().trim();
  const persons = readPersons(join(from, 'data', 'person'));
  const list = rowsOf(persons, schema('no-depiction') as unknown as Marks);
  if (!list.length) throw new Error(`no person record of ${from} carries a mark: this is no checkout of islam.museum`);
  const text = textOfList(list, commit);
  if (!argv.includes('--dry-run')) writeFileSync(out, text);
  const none = list.filter((p) => !p.names.length).map((p) => p.im);
  console.log(`islam.museum ${commit}: ${persons.length} persons read, ${list.length} are never shown, ${JSON.parse(text).names} names, ${list.filter((p) => p.wikidata).length} with a Wikidata id${none.length ? `; without a name: ${none.join(', ')}` : ''}`);
  const late = persons.filter((r) => list.some((p) => p.im === r.id) && (yearOf(r.born) ?? (yearOf(r.died) ?? 0) - 120) > LAST_BIRTH);
  if (late.length) console.log(`To correct in islam.museum, whose years are those of a namesake and are left out here: ${late.map((r) => `${String(r.id)} (${yearOf(r.born) ?? '?'} to ${yearOf(r.died) ?? '?'})`).join(', ')}`);
}
if (import.meta.main) main(process.argv.slice(2));

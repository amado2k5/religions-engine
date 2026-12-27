// Makes removed-biographies.json, the private list of the biographies that islam.museum removed for good (contracts/im.md, section 6; decision E27).
//
//   node tools/safety/private/removed.ts <full clone of islam.museum> --to <folder>
//
// It reads the history of the clone and changes nothing in it, and it fetches nothing. The folder has no default: whoever runs it names it, and a folder in a git
// repository is refused. It prints four counts, and no name, no slug, no number and no path; no error quotes one either.
//
// Every file data/person/*.yaml that was ever deleted is read as it was before. A record that is there today is no removed one, and so is one that only moved or was joined to
// another: its Wikidata number, or its old id under `aliases`, stands on a record of today. When a record comes back, the list is made again and forgets it.
import { execFileSync, spawnSync, type ExecFileSyncOptions } from 'node:child_process';
import { existsSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { nameKey, namesIn } from '../never-shown/names.ts';
import { namesOfPerson } from '../never-shown/build.ts';
import { inRepository, LIST_FILES } from './lists.ts';

type Yaml = Record<string, unknown>;
export type Counts = { deleted: number; moved: number; removed: number; rows: number };
/** `commit_day` is the day of the commit from which the list was made, and `made` the day on which somebody made it: an import says the first and warns when the second is long ago. */
export type RemovedList = { v: 1; commit: string; commit_day?: string; made?: string; wikidata: string[]; names: string[] };

// Git reads its own files alone: no variable of the caller turns it to another repository, and a clone with holes is not filled from the network.
const ENV = Object.fromEntries(Object.entries({ ...process.env, GIT_NO_LAZY_FETCH: '1', GIT_TERMINAL_PROMPT: '0', GIT_OPTIONAL_LOCKS: '0' }).filter(([k]) => !/^GIT_(?:DIR|WORK_TREE|INDEX_FILE|OBJECT_DIRECTORY|COMMON_DIR)$/.test(k)));
const BIG: ExecFileSyncOptions = { maxBuffer: 1 << 30, env: ENV, stdio: ['pipe', 'pipe', 'ignore'] };
const fail = (why: string): never => { throw new Error(`${why}. Nothing was written.`); };

function git(repo: string, args: string[], input?: string): Buffer {
  // The message of git can quote a path, so it is not passed on.
  try { return execFileSync('git', ['-C', repo, ...args], { ...BIG, ...(input === undefined ? {} : { input }) }) as Buffer; } catch { return fail(`git ${args[0]} failed in the clone`); }
}

/** The folder for the list: it is there, and it lies in no git repository, neither a working copy nor a bare one. */
export function targetFolder(folder: string): string {
  if (!existsSync(folder) || !statSync(folder).isDirectory()) fail('the target is no folder');
  const at = realpathSync(folder);
  const r = spawnSync('git', ['-C', at, 'rev-parse', '--git-dir'], { env: ENV, stdio: 'ignore' });
  if (r.error) fail('git is not on this machine, so nobody can say whether the target lies in a repository');
  // Git says no also for a repository of another owner, so the folders above are asked too.
  if (r.status === 0 || inRepository(at)) fail('the target lies in a git repository: the list stays out of every one');
  return at;
}

// The safe loader makes plain values alone. A file that it cannot read is counted, and its name is not printed.
const READER = `
import json, sys, yaml
loader = getattr(yaml, "CSafeLoader", yaml.SafeLoader)
data, out, bad = sys.stdin.buffer.read(), [], 0
at = 0
while at < len(data):
    end = data.index(b"\\n", at)
    size = int(data[at:end])
    try:
        r = yaml.load(data[end + 1:end + 1 + size].decode("utf-8"), loader)
        if not isinstance(r, dict): raise ValueError
        # NaN and Infinity are no JSON: such a value becomes null. No name and no number is one.
        print(json.dumps(json.loads(json.dumps(r, default=str), parse_constant=lambda c: None), ensure_ascii=False, allow_nan=False))
    except Exception:
        bad += 1
        print("null")
    at = end + 1 + size
`;
/** The files of these names ("<commit>:<path>" or a hash of git), read as YAML. A file that is not there gives nothing; one that is no YAML stops the tool: a person would be missing. */
function readAll(repo: string, names: readonly string[]): Map<string, Yaml> {
  const out = new Map<string, Yaml>();
  for (let from = 0; from < names.length; from += 2000) {
    const some = names.slice(from, from + 2000);
    const raw = git(repo, ['cat-file', '--batch'], `${some.join('\n')}\n`);
    const there: string[] = [];
    const parts: Buffer[] = [];
    let at = 0;
    for (const name of some) {
      const end = raw.indexOf(10, at);
      const m = /^[0-9a-f]+ blob (\d+)$/.exec(raw.subarray(at, end).toString('utf8'));
      at = end + 1;
      if (!m) continue;
      const size = Number(m[1]);
      there.push(name);
      parts.push(Buffer.from(`${size}\n`), raw.subarray(at, at + size));
      at += size + 1;
    }
    if (!there.length) continue;
    let text: string;
    try { text = (execFileSync('python3', ['-I', '-c', READER], { ...BIG, input: Buffer.concat(parts), env: { ...ENV, PYTHONIOENCODING: 'utf-8' } }) as Buffer).toString('utf8'); } catch { return fail('Python with PyYAML could not read the records'); }
    // The error of the parser quotes the record, so it is not passed on: a line that is no JSON counts as a record that cannot be read.
    const rows = text.split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l) as Yaml | null; } catch { return null; } });
    const bad = rows.filter((r) => !r).length;
    if (bad || rows.length !== there.length) fail(`${bad || 'some'} record(s) of the clone cannot be read as YAML`);
    there.forEach((name, i) => out.set(name, rows[i]!));
  }
  return out;
}

const numberOf = (r: Yaml): string | undefined => { const q = (r.external_ids as { wikidata?: unknown } | undefined)?.wikidata; return typeof q === 'string' && /^Q[1-9]\d*$/.test(q) ? q : undefined; };
const aliasesOf = (r: Yaml): string[] => (Array.isArray(r.aliases) ? r.aliases.filter((a): a is string => typeof a === 'string') : []);

/** The list and its counts from the persons that were deleted (each with every form in which it was deleted) and the records of today. Pure. */
export function removedOf(deleted: ReadonlyMap<string, readonly Yaml[]>, today: Iterable<Yaml>, commit: string): { list: RemovedList; counts: Counts } {
  const [numbers, ids] = [new Set<string>(), new Set<string>()];
  for (const r of today) { const q = numberOf(r); if (q) numbers.add(q); for (const id of [String(r.id), ...aliasesOf(r)]) ids.add(id); }
  const [wikidata, names] = [new Set<string>(), new Set<string>()];
  let removed = 0;
  for (const [id, forms] of deleted) {
    if (ids.has(id) || forms.some((r) => { const q = numberOf(r); return Boolean(q && numbers.has(q)) || ids.has(String(r.id)); })) continue;
    removed++;
    const before = wikidata.size + names.size;
    const own = forms.flatMap((r) => namesOfPerson(r)).flatMap((n) => [n, ...namesIn(n)]).map(nameKey).filter((n) => n.length > 1 && !/^\d+$/.test(n));
    const qs = forms.flatMap((r) => numberOf(r) ?? []);
    for (const q of qs) wikidata.add(q);
    for (const n of own) names.add(n);
    // Two removed records may share everything, but one that gives nothing at all would go unprotected without a word.
    if (wikidata.size + names.size === before && !own.length && !qs.length) fail('a removed record has neither a number nor a name');
  }
  const list: RemovedList = { v: 1, commit, wikidata: [...wikidata].sort(), names: [...names].sort() };
  return { list, counts: { deleted: deleted.size, moved: deleted.size - removed, removed, rows: list.wikidata.length + list.names.length } };
}

/** Reads the clone and writes the list into the folder. */
export function makeRemoved(clone: string, to: string): Counts {
  const folder = targetFolder(to);
  if (!existsSync(clone)) fail('the clone is not there');
  if (git(clone, ['rev-parse', '--is-shallow-repository']).toString().trim() !== 'false') fail('the clone is shallow: what was removed before its first commit would be missing');
  if (spawnSync('git', ['-C', clone, 'config', '--get-regexp', '^(extensions\\.partialclone|remote\\..*\\.promisor)$'], { env: ENV, stdio: 'ignore' }).status === 0) fail('the clone has holes (--filter): make a full one');
  const commit = git(clone, ['rev-parse', 'HEAD']).toString().trim();
  // A file that was renamed counts as deleted here, and a merge is compared with each of its parents: a deletion inside a merge is one too.
  const log = git(clone, ['log', '-m', '--no-renames', '--diff-filter=D', '--name-only', '-z', '--format=%x01%P%x02', 'HEAD', '--', 'data/person/']).toString('utf8');
  const forms = new Map<string, Set<string>>();
  for (const entry of log.split('\x01').slice(1)) {
    const [parents, files] = entry.split('\x02') as [string, string];
    for (const path of files.split('\0').map((f) => f.trim())) {
      const m = /^data\/(person\/[^/]+)\.yaml$/.exec(path);
      if (!m) continue;
      const of = forms.get(m[1]!) ?? new Set<string>();
      for (const p of parents.trim().split(' ')) of.add(`${p}:${path}`);
      forms.set(m[1]!, of);
    }
  }
  if (!forms.size) fail('no person was ever deleted in the clone: this is not the history of islam.museum');
  const old = readAll(clone, [...new Set([...forms.values()].flatMap((s) => [...s]))]);
  const deleted = new Map<string, Yaml[]>([...forms].map(([id, names]) => [id, [...names].flatMap((n): Yaml[] => { const r = old.get(n); return r ? [r] : []; })]));
  if ([...deleted.values()].some((f) => !f.length)) fail('a deleted record cannot be found in the history');
  const files = git(clone, ['ls-tree', '-r', '-z', '--name-only', commit, '--', 'data/']).toString('utf8').split('\0').filter((f) => /^data\/[a-z][a-z-]*\/[^/]+\.yaml$/.test(f));
  if (!files.length) fail('the clone has no records');
  const { list, counts } = removedOf(deleted, readAll(clone, files.map((f) => `${commit}:${f}`)).values(), commit);
  if (!counts.rows) fail('nobody was removed, and an empty list would switch the protection off');
  const { v, commit: from, ...rows } = list;
  const dated: RemovedList = { v, commit: from, commit_day: git(clone, ['log', '-1', '--format=%cs', commit]).toString().trim(), made: new Date().toISOString().slice(0, 10), ...rows };
  const file = join(folder, LIST_FILES[2]);
  const part = `${file}.part`;
  try { writeFileSync(part, `${JSON.stringify(dated, null, 1)}\n`, { mode: 0o600 }); renameSync(part, file); } catch { rmSync(part, { force: true }); fail('the list could not be written'); }
  return counts;
}
export const countLines = (c: Counts): string[] => [`files ever deleted: ${c.deleted}`, `moved or joined: ${c.moved}`, `removed: ${c.removed}`, `rows written: ${c.rows}`];

if (import.meta.main) {
  const [clone, flag, to, ...rest] = process.argv.slice(2);
  try {
    if (!clone || flag !== '--to' || !to || rest.length) throw new Error('usage: node tools/safety/private/removed.ts <full clone of islam.museum> --to <folder outside every git repository>');
    for (const line of countLines(makeRemoved(clone, to))) console.log(line);
  } catch (e) { console.error((e as Error).message); process.exit(1); }
}

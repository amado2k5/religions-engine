// The ways round the gate. An importer reads through its `ImportRun` and writes through a `Gate`; this file names every other
// way to a file or to the shard writer, and an importer that has one is refused before it runs. It reads the text of the
// importer, of each file of the museum that the importer brings in, and of the parts of the engine that these name. Comments
// are read like code: a text that only seems to be a comment hides nothing.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve, sep } from 'node:path';

/** All that an importer may take from node:fs. */
const READS = new Set(['existsSync', 'readFileSync', 'readdirSync', 'statSync', 'lstatSync', 'realpathSync', 'createReadStream', 'readFile', 'readdir', 'stat', 'lstat', 'realpath']);
const WAYS: readonly [says: string, words: RegExp][] = [
  ['the shard writer or its key', /\b(?:writeShards|takeShardKey)\b/],
  ['the records in memory (Shards)', /\bShards\b|\/shards\.ts\b/],
  ['the ledger or the reports', /\b(?:writeLedger|writeReport)\b/],
  ['the writing side of node:fs', /import\s+(?:type\s+)?(?:\*\s*as\s+\w+|\w+)(?:\s*,\s*\{[^}]*\})?\s+from\s*['"](?:node:)?fs(?:\/promises)?['"]|(?:require|import)\s*\(\s*['"`](?:node:)?fs(?:\/promises)?['"`]|export\s*\*[^;'"]*from\s*['"](?:node:)?fs/],
  ['another program, or code that is made at run time', /['"`](?:node:)?(?:child_process|worker_threads|vm|module|sqlite|cluster|inspector)['"`]|\bgetBuiltinModule\b|\bprocess\s*\.\s*binding\b|\beval\s*\(|\bnew\s+Function\b/],
  ['a file that is brought in under a name made at run time', /\bimport\s*\(\s*(?!['"][^'"]*['"]\s*\))/],
];

/** The ways round the gate in the text of a file. Pure. */
export function waysIn(text: string): string[] {
  const out = WAYS.filter(([, words]) => words.test(text)).map(([says]) => says);
  for (const [, names] of text.matchAll(/(?:import|export)\s*\{([^}]*)\}\s*from\s*['"](?:node:)?fs(?:\/promises)?['"]/g)) {
    const more = names!.split(',').map((n) => n.trim().replace(/^type\s+/, '').split(/\s+as\s+/)[0]!).filter((n) => n && !READS.has(n) && !/^[A-Z]/.test(n));
    if (more.length) out.push(`node:fs, ${more.join(', ')}`);
  }
  return out;
}

/** The parts of the engine that write and that an importer may name all the same: the gate, and what does nothing without the key. */
const OPEN_PARTS = ['tools/ingest/lib/gate.ts', 'tools/ingest/lib/jsonl.ts', 'tools/ingest/lib/manifest.ts', 'tools/ingest/run.ts'];
/** The ways round the gate in a file and in what it brings in from below `root`, each with the name of its file. A part of the `engine` counts by its own text. */
export function waysOf(file: string, root: string, engine: string, seen: Set<string> = new Set()): string[] {
  if (seen.has(file) || !existsSync(file)) return [];
  seen.add(file);
  const text = readFileSync(file, 'utf8');
  const ours = file.startsWith(root + sep) && !file.startsWith(engine + sep);
  if (!ours) return OPEN_PARTS.some((p) => file === resolve(engine, p)) ? [] : waysIn(text).map((w) => `${file}: ${w}`);
  const out = waysIn(text).map((w) => `${file.slice(root.length + 1)}: ${w}`);
  for (const [, from] of text.matchAll(/(?:from|import)\s*\(?\s*['"]((?:\.|\/|file:)[^'"]+)['"]/g)) {
    const at = from!.replace(/^file:\/\//, '');
    out.push(...waysOf(resolve(dirname(file), at), root, engine, seen));
  }
  return out;
}

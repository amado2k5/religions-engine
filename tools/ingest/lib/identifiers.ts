// Reading an identifier in a file of the harvest. No identifier is typed: it counts when the file has it, and when the name that
// stands beside it there is the name that is meant (docs/engineering/03-data-and-ingest.md, section 7). Pure.
import { gunzipSync } from 'node:zlib';
import { normName } from './resolve.ts';

/** The JSON values in a file of the harvest: one for .json, one for each line for .jsonl, both also gzipped. */
export function jsonOf(path: string, bytes: Buffer): unknown[] {
  try {
    const text = (path.endsWith('.gz') ? gunzipSync(bytes) : bytes).toString('utf8');
    const name = path.replace(/\.gz$/, '');
    if (name.endsWith('.json')) return [JSON.parse(text)];
    if (/\.(?:jsonl|ndjson)$/.test(name)) return text.split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l) as unknown);
  } catch { /* A file that is not what its name says holds nothing to read. */ }
  return [];
}

function* objectsOf(v: unknown): Generator<Record<string, unknown>> {
  if (Array.isArray(v)) { for (const x of v) yield* objectsOf(x); return; }
  if (!v || typeof v !== 'object') return;
  yield v as Record<string, unknown>;
  for (const x of Object.values(v)) yield* objectsOf(x);
}
const textsIn = (v: unknown): string[] => (typeof v === 'string' ? [v] : Array.isArray(v) ? v.flatMap(textsIn) : v && typeof v === 'object' ? Object.values(v).flatMap(textsIn) : []);

/** Whether a file has an entry with this identifier and one of these names. Undefined: it has no such identifier. */
export function identifierFits(values: unknown[], id: string, names: readonly string[]): boolean | undefined {
  const want = new Set(names.map(normName).filter(Boolean));
  let found: boolean | undefined;
  for (const o of values.flatMap((v) => [...objectsOf(v)])) {
    if (!Object.values(o).some((v) => (typeof v === 'string' || typeof v === 'number') && String(v) === id)) continue;
    if (textsIn(o).some((t) => want.has(normName(t)))) return true;
    found = false;
  }
  return found;
}
/** The descriptions that a file gives, in any language. */
export const descriptionsIn = (values: unknown[]): string[] => values.flatMap((v) => [...objectsOf(v)]).flatMap((o) => Object.entries(o).filter(([k]) => /^(?:desc|descriptions?|den|dar)$/i.test(k)).flatMap(([, v]) => textsIn(v)));

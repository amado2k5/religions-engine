// What the fixed questions of the graph Worker name, held against what the sync writes (schema/graph.json). Cypher does not
// complain about a label, a type or a property that is not there: the question comes back empty, and nobody sees why.
import { LINEAGE_TYPES, REL_TYPES, STATEMENTS } from '../../workers/graph/src/statements.js';
import type { GraphSchema } from './project.ts';

export type Names = { labels: Set<string>; types: Set<string>; node: Set<string>; relationship: Set<string>; meta: Set<string> };

/** The labels, the relationship types and the properties that one statement names. It reads the forms of Cypher that the Worker uses. */
export function namesOf(text: string): Names {
  const out: Names = { labels: new Set(), types: new Set(), node: new Set(), relationship: new Set(), meta: new Set() };
  // Which variable is which: `(m:Meta`, `[r:TYPE]`, `[r]`, `r IN relationships(p)`. Every other one is a record.
  const meta = new Set([...text.matchAll(/\((\w+):Meta\b/g)].map((m) => m[1]!));
  const rels = new Set([...text.matchAll(/\[(\w+)[:\]]/g), ...text.matchAll(/\b(\w+) IN relationships\(/g)].map((m) => m[1]!));
  const of = (v: string) => (meta.has(v) ? out.meta : rels.has(v) ? out.relationship : out.node);
  for (const [, v, label, body] of text.matchAll(/\((\w*):(\w+)\s*(?:\{([^}]*)\})?/g)) {
    out.labels.add(label!);
    for (const [, key] of (body ?? '').matchAll(/(\w+)\s*:/g)) (label === 'Meta' ? out.meta : of(v!)).add(key!);
  }
  for (const [, types] of text.matchAll(/\[\w*:([A-Z][A-Z0-9_|]*)/g)) for (const t of types!.split('|')) out.types.add(t);
  for (const [, t] of text.matchAll(/'([A-Z][A-Z0-9_]+)' AS type/g)) out.types.add(t!);
  for (const [, v, key] of text.matchAll(/\b([A-Za-z_]\w*)\.([A-Za-z_]\w*)/g)) of(v!).add(key!);
  for (const [, key] of text.matchAll(/\b(?:startNode|endNode)\(\w+\)\.(\w+)/g)) out.node.add(key!);
  // A map projection: `n{.id, .label}`.
  for (const [, v, body] of text.matchAll(/\b(\w+)\{([^{}]*)\}/g)) for (const [, key] of body!.matchAll(/(?:^|,)\s*\.(\w+)/g)) of(v!).add(key!);
  return out;
}

/** Where a question and the schema do not agree. */
export function questionFaults(s: GraphSchema, statements: Readonly<Record<string, string>> = STATEMENTS, relTypes: readonly string[] = REL_TYPES): string[] {
  const out: string[] = [];
  const labels = ['Record', 'Meta', ...Object.values(s.labels)];
  const types = Object.values(s.types);
  for (const [name, text] of Object.entries(statements)) {
    const n = namesOf(text);
    const compare = (what: string, named: Set<string>, known: readonly string[]) => {
      for (const x of named) if (!known.includes(x)) out.push(`the question ${name} names the ${what} "${x}", which the sync does not write`);
    };
    compare('label', n.labels, labels);
    compare('relationship type', n.types, types);
    compare('property of a record', n.node, s.node);
    compare('property of a relationship', n.relationship, s.relationship);
    compare('property of the stamp', n.meta, s.meta);
  }
  for (const t of LINEAGE_TYPES) if (!types.includes(t)) out.push(`a lineage follows "${t}", which the sync does not write`);
  // A type of the engine that no path search knows would be loaded and never walked. A museum's own predicate is its own.
  for (const t of relTypes) if (!types.includes(t)) out.push(`the path search names the relationship type "${t}", which the sync does not write`);
  return out;
}

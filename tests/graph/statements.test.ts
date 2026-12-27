// The exact text of every statement that the sync and the graph Worker can send. The stand-in database knows a statement by
// its name and reads no Cypher, so a condition that is lost from a text would show in no other test.
//
// statements.json is changed by hand, on purpose, after the new text was read as Cypher. In museum-engine a person read it; the statements that this
// engine added (27 December 2026) were read by the AI that wrote them, and by no person. No test and no tool of the repository writes it.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { graphSchema } from '../../tools/graph/project.ts';
import * as Q from '../../tools/graph/statements.ts';
import { STATEMENTS } from '../../workers/graph/src/statements.js';

const flat = (text: string): string => text.replace(/\s+/g, ' ').trim();
const held = JSON.parse(readFileSync(new URL('statements.json', import.meta.url), 'utf8')) as { sync: Record<string, string>; nodes: Record<string, string>; relationships: Record<string, string>; worker: Record<string, string> };
const texts = (list: Record<string, unknown>) => Object.fromEntries(Object.entries(list).filter(([, v]) => typeof v === 'string').map(([k, v]) => [k, flat(v as string)]));

test('every statement is, word for word, the one that was read and written down', () => {
  const { nodes, rels } = Q.writeStatements(graphSchema());
  assert.deepEqual({ ...texts(Q), ...texts(Object.fromEntries(Q.CONSTRAINTS.map((c, i) => [`CONSTRAINTS ${i + 1}`, c]))) }, held.sync);
  assert.deepEqual(texts(nodes), held.nodes);
  assert.deepEqual(texts(rels), held.relationships);
  assert.deepEqual(texts(STATEMENTS), held.worker);
});

test('a removal finds rows only under this museum\'s stamp and this load, by the label, and by the ids or the hashes that it is given', () => {
  const removals = Object.entries(Q).filter(([, v]) => typeof v === 'string' && /\bDELETE\b/.test(v)) as [string, string][];
  assert.deepEqual(removals.map(([name]) => name).sort(), ['REMOVE_COPIES', 'REMOVE_NODES', 'REMOVE_RELS']);
  for (const [name, raw] of removals) {
    const text = flat(raw);
    assert.ok(text.startsWith("MATCH (m:Meta {id: 'sync', stamp: $stamp, loading: $rev}) UNWIND $"), name);
    assert.equal([...text.matchAll(/\bDELETE\b/g)].length, 1, name);
    assert.doesNotMatch(text, /OPTIONAL|\bOR\b|\bNOT\b|\bCALL\b/, name);
    // Every node of a pattern has its label and its id.
    const patterns = [...text.matchAll(/\((\w+)([:){ ][^)]*)?\)/g)].filter(([whole]) => /^\((?:n|a|b)[:)]/.test(whole));
    for (const [whole] of patterns) assert.match(whole, /^\(\w+:Record \{id: (?:id|row\.[ab])\}\)$/, `${name} ${whole}`);
    assert.equal(patterns.length, name === 'REMOVE_NODES' ? 1 : 2, name);
  }
  assert.match(flat(Q.REMOVE_NODES), /UNWIND \$ids AS id MATCH \(n:Record \{id: id\}\) DETACH DELETE n$/);
  for (const text of [Q.REMOVE_RELS, Q.REMOVE_COPIES]) assert.match(flat(text), /UNWIND \$rows AS row MATCH [^W]*WHERE type\(r\) = row\.type AND coalesce\(r\.h, ''\) = row\.h /);
  assert.match(flat(Q.REMOVE_RELS), /row\.h DELETE r$/);
  // Copy 0 stays. Without DISTINCT a row that is given twice would count the one copy twice, and delete it.
  assert.match(flat(Q.REMOVE_COPIES), /collect\(DISTINCT r\) AS copies UNWIND copies\[1\.\.\] AS extra DELETE extra$/);
});

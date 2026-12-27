// Every page works without the graph (docs/engineering/05-graph.md, section 6): the connections of a record stand in the HTML
// of its page, from the build. No graph Worker runs here, and none is asked.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { build } from '../../site/build.ts';
import { projectData } from '../../tools/graph/project.ts';

test('a built page holds every connection that the graph would give, without the graph', async (t) => {
  const out = mkdtempSync(join(tmpdir(), 'museum-page-'));
  t.after(() => rmSync(out, { recursive: true, force: true }));
  t.mock.method(console, 'log', () => {});
  t.mock.method(globalThis, 'fetch', () => assert.fail('the build asked the network'));
  await build({ out, only: ['person', 'object', 'state'] });
  const { nodes, rels } = projectData();
  const label = new Map(nodes.map((n) => [n.id, String(n.props.label)]));
  for (const id of ['person/test-ruler-one', 'state/test-dynasty-one', 'object/test-coin']) {
    const html = readFileSync(join(out, id, 'index.html'), 'utf8');
    const section = /<section aria-labelledby="h-conn">[\s\S]*?<\/section>/.exec(html)?.[0] ?? assert.fail(`${id} has no connections in its HTML`);
    const near = new Set(rels.flatMap((r) => (r.a === id ? [r.b] : r.b === id ? [r.a] : [])));
    assert.ok(near.size > 1, id);
    for (const other of near) assert.ok(section.includes(label.get(other)!), `${id}: ${other}`);
    assert.doesNotMatch(html, /api\/graph/, 'the page of a record waits for no answer of the graph');
  }
  // Nor does a script of the page.
  for (const f of readdirSync(join(out, 'assets'), { recursive: true, encoding: 'utf8' }).filter((x) => x.endsWith('.js'))) assert.doesNotMatch(readFileSync(join(out, 'assets', f), 'utf8'), /api\/graph/, f);
});

// The graph service on this machine, without a database: the graph Worker in the real Workers runtime (workerd, started by
// Wrangler's test harness from the configuration file of a deploy), over the stand-in database of the tests, which the real
// sync loads with the real records of data/. It is for building and testing the pages that ask the graph. Nothing here
// touches Cloudflare or a Neo4j instance, and no secret is read.
//
// The stand-in looks at every relationship for each step of a path, so it is slow on a large museum. This tool loads the
// most important records only (--nodes, 25,000 without the option), in the order of the projection: the same order in
// which the real sync leaves records out when the graph is too large.
//
// When the site is built, the files of its open API go into the bucket of the Worker, for the MCP server at /v1/graph/mcp.
//
//   node tools/dev/graph-local.mjs [--port 8787] [--nodes 25000]     asks each question once, then stays and answers
//   node tools/dev/graph-local.mjs --once                            asks each question once and stops
//   node tools/dev/serve.mjs --dist dist --graph http://127.0.0.1:8787
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { FakeNeo4j } from '../../tests/workers/graph-fake.js';
import * as S from '../../workers/graph/src/statements.js';
import { parseArgs, wholeNumber } from '../deploy/lib/args.mjs';
import { main as writeConfig } from '../deploy/wrangler-config.mjs';
import { graphSchema, projectData } from '../graph/project.ts';
import { sync } from '../graph/sync.ts';
import { country, hosting } from '../lib/config.mjs';
import { ENGINE } from '../lib/paths.ts';
import { DIST } from '../check/lib.ts';

process.env.WRANGLER_SEND_METRICS = 'false';
process.env.CI ??= 'true';

const options = parseArgs(process.argv.slice(2), { values: ['port', 'nodes'], flags: ['once'] });
const port = wholeNumber(options.port, 'port', { fallback: 8787, min: 1024 });
const most = wholeNumber(options.nodes, 'nodes', { fallback: 25_000, min: 1 });
const own = hosting(country().slug).environments.production;

const schema = graphSchema();
const want = projectData({ nodes: most });
const fake = new FakeNeo4j({ statements: S.STATEMENTS, lists: S });
await sync(fake.client({ schema }), want, schema, { stamp: own.worker, engine: 'local', commit: '0'.repeat(40), at: '2000-01-01T00:00:00Z', log: console.log });

/** One question for each endpoint, about records that have an answer to give, as far as the museum has such records. */
function questions() {
  const edge = (...types) => want.rels.find((r) => types.includes(r.type)) ?? want.rels[0];
  const id = want.nodes[0].id;
  const list = ['health', `search?q=${encodeURIComponent(want.nodes[0].props.key.slice(0, 20))}`, `neighbours?id=${want.rels[0]?.a ?? id}`,
    `lineage?id=${edge(...S.LINEAGE_TYPES)?.a ?? id}`, `provenance?id=${edge('FOUND_AT', 'MADE_IN')?.a ?? id}`];
  const step = want.rels.find((r) => r.a !== r.b);
  if (step) list.push(`path?from=${step.a}&to=${step.b}`);
  return list;
}

const reply = async (res, answer) => { res.writeHead(answer.status, Object.fromEntries(answer.headers)); res.end(Buffer.from(await answer.arrayBuffer())); };
const listen = (server, at) => new Promise((done, failed) => server.once('error', failed).listen(at, '127.0.0.1', done));
const database = createServer(async (req, res) => {
  const body = [];
  for await (const part of req) body.push(part);
  await reply(res, await fake.fetch(`http://127.0.0.1${req.url}`, { headers: req.headers, body: Buffer.concat(body).toString('utf8') }));
});
await listen(database, 0);
const folder = mkdtempSync(join(tmpdir(), 'museum-graph-'));
const configPath = join(folder, 'graph.toml');
writeConfig(['--environment', 'production', '--worker', 'graph', '--out', configPath], { log: () => {} });
const { createTestHarness } = await import('wrangler');
const runtime = createTestHarness({
  root: ENGINE,
  workers: [{ configPath, secrets: { NEO4J_URI: `http://127.0.0.1:${database.address().port}`, NEO4J_USERNAME: fake.username, NEO4J_PASSWORD: fake.password, NEO4J_DATABASE: fake.database } }],
});
const front = createServer(async (req, res) => {
  try {
    const headers = Object.fromEntries(Object.entries(req.headers).filter(([k, v]) => typeof v === 'string' && !['host', 'connection'].includes(k)));
    const body = [];
    for await (const part of req) body.push(part);
    await reply(res, await worker.fetch(`http://127.0.0.1:${port}${req.url ?? '/'}`, { method: req.method, headers, ...(body.length ? { body: Buffer.concat(body) } : {}) }));
  } catch (error) {
    res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' });
    res.end(String(error instanceof Error ? error.message : error));
  }
});
let worker;
async function stop() {
  front.closeAllConnections();
  front.close();
  await runtime.close();
  database.closeAllConnections();
  database.close();
  rmSync(folder, { recursive: true, force: true });
}

try {
  await runtime.listen();
  worker = runtime.getWorker(own.graphWorker);
  const { SITE_BUCKET } = await worker.getEnv();
  const files = join(DIST, 'api', 'v1');
  for (const file of existsSync(files) ? readdirSync(files, { recursive: true }).map(String).filter((f) => f.endsWith('.json')) : []) await SITE_BUCKET.put(`${own.prefix}site/api/v1/${file}`, readFileSync(join(files, file)));
  for (const question of questions()) {
    const answer = await worker.fetch(`http://127.0.0.1:${port}/api/graph/${question}`);
    const body = await answer.json();
    const said = body.error?.message ?? JSON.stringify(body.counts ?? (body.paths ? { found: body.found, via: body.via, length: body.length } : { back: body.back?.length, forward: body.forward?.length, edges: body.edges?.length }));
    console.log(`${answer.status}  /api/graph/${question}  ${said}`);
    if (answer.status !== 200) process.exitCode = 1;
  }
  if (options.once) await stop();
  else {
    await listen(front, port);
    for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => void stop().then(() => process.exit(0)));
    console.log(`The graph service of this machine answers at http://127.0.0.1:${port}/api/graph/health`);
  }
} catch (error) {
  await stop();
  throw error;
}

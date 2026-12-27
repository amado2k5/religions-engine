// The open side of the graph Worker: /v1/graph/… and the MCP server at /v1/graph/mcp. The database is the stand-in of graph-fake.js, the files of the open API stand
// in a bucket in memory. Every answer is held against the description of the API that the build writes (site/lib/openapi.ts).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { openapi } from '../../site/lib/openapi.ts';
import { schemaFaults } from '../../tools/check/json-schema.ts';
import { SAYS } from '../../workers/graph/src/neo4j.js';
import { BODY_MAX, LEGACY, MODERN } from '../../workers/graph/src/mcp.js';
import { NOTICE, TOOLS } from '../../workers/graph/src/mcp-tools.js';
import { FILE_MAX, recordsOf } from '../../workers/graph/src/records.js';
import { forgetRevision, handleRequest } from '../../workers/graph/src/service.js';
import * as S from '../../workers/graph/src/statements.js';
import { memoryBucket } from '../deploy/local-host.js';
import { FakeCache, FakeNeo4j } from './graph-fake.js';
import { QUESTIONS, fixture } from './graph-fixture.js';

const HOST = 'testland.islam.museum';
const SITE = `https://${HOST}`;
const doc = openapi({ title: 'Testland', origin: SITE, classes: ['person', 'object'], example: 'person/sened', docs: `${SITE}/about/api/` });
const holds = (name, value) => assert.deepEqual(schemaFaults({ $ref: `#/components/schemas/${name}` }, value, doc), []);

/** The files of the open API for the records of the fixture, as short as the tools read them. */
function files() {
  const all = fixture();
  const ends = all.flatMap((r) => (r.rel ?? []).map(([type, to, { s: _s, ...q } = {}]) => ({ from: r.id, type, to, ...(Object.keys(q).length ? { qualifiers: q } : {}) })));
  // The two terms of one office rest on two sources.
  const more = (e) => ({ sources: [e.type === 'held_office' ? `source/term-${-e.qualifiers.from}` : 'source/test-notes'], ...(e.qualifiers ? { qualifiers: e.qualifiers } : {}) });
  return Object.fromEntries(all.map((r) => [`testland/site/api/v1/${r.id}.json`, JSON.stringify({
    id: r.id, label: { en: r.label }, url: `${SITE}/${r.id}/`, record: `${SITE}/api/v1/${r.id}.json`, ...(r.start ? { born: r.start.y, start_precision: 'circa' } : {}), ...(r.end ? { died: r.end.y, end_precision: 'decade' } : {}), sources: [{ id: 'source/test-notes', label: 'Test notes', loc: 'page 1' }],
    connections: [...ends.filter((e) => e.from === r.id).map((e) => ({ to: e.to, type: e.type, inverse: false, says: 'out', ...more(e) })), ...ends.filter((e) => e.to === r.id).map((e) => ({ to: e.from, type: e.type, inverse: true, says: 'in', ...more(e) }))],
    license: { prose: 'CC BY-SA 4.0', data: 'CC0 1.0', terms: 'cc0', credit: [], page: `${SITE}/about/licences/` },
  })]));
}
async function world() {
  forgetRevision();
  const fake = new FakeNeo4j({ statements: S.STATEMENTS, lists: S });
  await fake.load(fixture(), { stamp: 'testland-museum', commit: '0'.repeat(40), at: '2026-12-24T06:00:00Z' });
  const bucket = memoryBucket(files());
  const env = {
    MUSEUM: 'testland-museum', ENVIRONMENT: 'production', HOST, PREFIX: 'testland/', ALLOWED_ORIGINS: SITE, CACHE_SECONDS: '300', SITE_BUCKET: bucket,
    NEO4J_URI: 'neo4j+s://graph.example.test', NEO4J_USERNAME: fake.username, NEO4J_PASSWORD: fake.password, NEO4J_DATABASE: fake.database,
  };
  const deps = { fetch: fake.fetch, cache: new FakeCache(), now: () => 1_800_000_000_000 };
  const get = (path, init = {}) => handleRequest(new Request(`${SITE}${path}`, init), env, {}, deps);
  const post = (body, headers = {}) => get('/v1/graph/mcp', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) });
  const rpc = async (method, params, headers) => { const res = await post({ jsonrpc: '2.0', id: 1, method, ...(params ? { params } : {}) }, headers); const body = await res.json(); holds('RpcResponse', body); return { status: res.status, headers: res.headers, ...body }; };
  const tool = async (name, args) => (await rpc('tools/call', { name, arguments: args })).result;
  return { fake, env, deps, bucket, get, post, rpc, tool };
}

test('the sequence of a client: initialize, the notification, tools/list, tools/call', async () => {
  const w = await world();
  const hello = await w.rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '1' } });
  assert.equal(hello.result.protocolVersion, '2025-06-18');
  assert.deepEqual(hello.result.capabilities, { tools: { listChanged: false } });
  assert.ok(hello.result.instructions.includes(NOTICE));
  assert.equal(hello.headers.get('mcp-session-id'), null);
  const heard = await w.post({ jsonrpc: '2.0', method: 'notifications/initialized' }, { 'mcp-protocol-version': '2025-06-18' });
  assert.deepEqual([heard.status, await heard.text()], [202, '']);
  const { tools } = (await w.rpc('tools/list', undefined, { 'mcp-protocol-version': '2025-06-18' })).result;
  assert.deepEqual(tools.map((t) => t.name), TOOLS.map((t) => t.name));
  for (const t of tools) { assert.equal(t.annotations.readOnlyHint, true); assert.equal(t.run, undefined); assert.equal(t.inputSchema.type, 'object'); }
  const found = await w.tool('find_entity', { query: 'sened' });
  assert.equal(found.isError, false);
  assert.deepEqual(JSON.parse(found.content[0].text), found.structuredContent);
  assert.ok(found.structuredContent.results.some((r) => r.id === 'person/sened'));
  assert.deepEqual((await w.rpc('ping')).result, {});
  // A client that asks for a version that nobody knows gets the newest one of its kind.
  assert.equal((await w.rpc('initialize', { protocolVersion: '1999-01-01' })).result.protocolVersion, LEGACY[0]);
  // 2025-03-26 asks every server to take a list of messages. This one refuses a list, so it does not offer that version.
  assert.equal((await w.rpc('initialize', { protocolVersion: '2025-03-26' })).result.protocolVersion, LEGACY[0]);
  assert.ok(![...MODERN, ...LEGACY].includes('2025-03-26'));
});

test('every tool answers with the page, the sources and the terms of the records, and says that the text is data', async () => {
  const w = await world();
  const calls = { find_entity: { query: 'sen' }, get_entity_neighborhood: { slug: 'person/sened', limit: 5 }, find_historical_connection: { from: 'person/teti-ankh', to: 'person/hor-aha' }, trace_succession: { slug: 'person/sened', direction: 'both' }, trace_provenance: { slug: 'object/stela-of-sened' } };
  for (const [name, args] of Object.entries(calls)) {
    const { isError, structuredContent: x, content } = await w.tool(name, args);
    assert.equal(isError, false, `${name}: ${content[0].text}`);
    assert.equal(x.notice, NOTICE);
    assert.ok(x.records.length > 0, name);
    for (const r of x.records) { assert.equal(r.url, `${SITE}/${r.id}/`); assert.equal(r.record, `${SITE}/api/v1/${r.id}.json`); assert.equal(r.sources[0].id, 'source/test-notes'); assert.equal(r.license.data, 'CC0 1.0'); }
    assert.match(x.terms, /\/about\/licences\/$/);
  }
  const around = (await w.tool('get_entity_neighborhood', { slug: 'person/sened' })).structuredContent;
  for (const g of around.groups) for (const x of g.items) assert.deepEqual([x.sources, x.says], [['source/test-notes'], g.dir === 'in' ? 'in' : 'out'], `${g.predicate} ${g.dir} ${x.id}`);
  const way = (await w.tool('find_historical_connection', calls.find_historical_connection)).structuredContent;
  for (const s of way.paths.flatMap((p) => p.steps)) assert.deepEqual(s.sources, ['source/test-notes']);
  const only = (await w.tool('find_entity', { query: 'reed', classes: ['holder'], limit: 1 })).structuredContent;
  assert.deepEqual(only.results.map((r) => r.id), ['holder/reed-museum']);
  assert.equal((await w.tool('get_record', { slug: 'person/sened' })).structuredContent.id, 'person/sened');
});

test('a doubt of the source goes with the tie and with the year, in every tool and in the plain questions', async () => {
  const w = await world();
  const own = async (name, args) => (await w.tool(name, args)).structuredContent;
  const doubt = { cert: 'probable', note: 'the years are disputed' };
  const has = (x, want, label) => { assert.deepEqual(x.qualifiers, want, label); assert.deepEqual([x.cert, x.note], [want.cert, want.note], label); };
  const near = await own('get_entity_neighborhood', { slug: 'person/sened', limit: 25 });
  has(near.groups.find((g) => g.predicate === 'successor_of' && g.dir === 'out').items[0], doubt, 'neighbours');
  const other = await own('get_entity_neighborhood', { slug: 'person/hor-aha', limit: 25 });
  has(other.groups.find((g) => g.predicate === 'successor_of' && g.dir === 'in').items[0], doubt, 'neighbours, from the other side');
  const way = await own('find_historical_connection', { from: 'person/sened', to: 'person/hor-aha' });
  has(way.paths.flatMap((p) => p.steps).find((s) => s.predicate === 'successor_of'), doubt, 'path');
  const line = await own('trace_succession', { slug: 'person/sened', direction: 'both' });
  has(line.edges.find((e) => e.predicate === 'successor_of' && e.a === 'person/sened'), doubt, 'lineage');
  const from = await own('trace_provenance', { slug: 'object/stela-of-sened' });
  has(from.links.find((x) => x.predicate === 'made_in'), { cert: 'possible', note: 'attributed by the holder' }, 'provenance');
  assert.equal(from.links.find((x) => x.predicate === 'found_at').qualifiers, undefined);
  // The same without MCP: the answer has no file beside it, so the graph itself must know the doubt.
  for (const path of ['/neighbours?id=person/sened', '/path?from=person/sened&to=person/hor-aha', '/lineage?id=person/sened']) assert.match(await (await w.get(`/v1/graph${path}`)).text(), /"cert":"probable","note":"the years are disputed"/, path);
  assert.match(await (await w.get('/v1/graph/provenance?id=object/stela-of-sened')).text(), /"cert":"possible","note":"attributed by the holder"/);
  const card = near.records.find((r) => r.id === 'person/sened');
  assert.deepEqual([card.born, card.start_precision, card.died, card.end_precision], [-1870, 'circa', -1820, 'decade']);
});

test('a way upward has the doubt and the sources of each step, and the year of a tie its precision', async () => {
  const w = await world();
  const x = (await w.tool('trace_provenance', { slug: 'object/stela-of-sened' })).structuredContent;
  const step = x.links.find((l) => l.predicate === 'found_at').chain[0];
  assert.deepEqual([step.of, step.cert, step.note, step.sources, step.qualifiers], ['monument/tomb-of-sened', 'probable', 'the plan of the dig is lost', ['source/test-notes'], { cert: 'probable', note: 'the plan of the dig is lost' }]);
  assert.match(await (await w.get('/v1/graph/provenance?id=object/stela-of-sened')).text(), /"cert":"probable","note":"the plan of the dig is lost"/);
  const kept = x.links.find((l) => l.predicate === 'held_by');
  assert.deepEqual([kept.from, kept.from_precision, kept.from_note], [1905, 'circa', 'before the list of 1910']);
  for (const id of x.links.flatMap((l) => l.chain.map((s) => s.id))) assert.ok(x.records.some((r) => r.id === id), id);
});

test('an answer of more than 25 records names every one whose doubt, sources and terms it does not give, and every tie without its sources', async () => {
  const w = await world();
  const rulers = Array.from({ length: 30 }, (_, i) => ({ id: `person/r${i}`, kind: 'person', label: `Ruler ${i}`, src: [], prov: { by: 't', v: 1 }, start: { y: 1000 + i * 10, p: 'circa', note: 'at the latest' }, rel: i ? [['successor_of', `person/r${i - 1}`, { cert: 'probable' }]] : [] }));
  await w.fake.load(rulers, { stamp: 'testland-museum', commit: '1'.repeat(40), at: '2026-12-24T06:00:00Z' });
  forgetRevision();
  for (const r of rulers) w.bucket.objects.set(`testland/site/api/v1/${r.id}.json`, JSON.stringify({
    id: r.id, label: { en: r.label }, born: r.start.y, start_precision: 'circa', start_note: 'at the latest', record: `${SITE}/api/v1/${r.id}.json`, sources: [], license: {},
    connections: rulers.flatMap((o) => o.rel.filter(([, to]) => o === r || to === r.id).map(([type, to, qualifiers]) => ({ to: o === r ? to : o.id, type, inverse: o !== r, says: 'x', sources: ['source/test-notes'], qualifiers }))),
  }));
  const x = (await w.tool('trace_succession', { slug: 'person/r0', direction: 'forward' })).structuredContent;
  const cards = [x.record, ...x.forward[0].nodes];
  assert.equal(cards.length, 30);
  const told = new Map(x.records.map((r) => [r.id, r]));
  assert.equal(told.size, 25);
  for (const r of told.values()) assert.deepEqual([r.start_precision, r.start_note], ['circa', 'at the latest']);
  assert.deepEqual([...x.records_missing].sort(), cards.map((c) => c.id).filter((id) => !told.has(id)).sort());
  assert.match(x.records_note, /5 are not in "records".*precision.*sources.*terms.*get_record/);
  const bare = x.edges.filter((e) => !e.sources);
  assert.ok(bare.length > 0);
  assert.deepEqual(x.ties_missing, [...new Set(bare.map((e) => e.a))].sort());
  assert.match(x.ties_note, /get_record/);
  for (const e of x.edges) assert.equal(e.cert, 'probable');
  // A small answer has nothing to say of it.
  const near = (await w.tool('get_entity_neighborhood', { slug: 'person/r3' })).structuredContent;
  assert.deepEqual([near.records_missing, near.records_note, near.ties_missing, near.ties_note], [undefined, undefined, undefined, undefined]);
  // Without the bucket nothing of it can be given: then every record and every tie is named.
  w.bucket.failing = true;
  const none = (await w.tool('get_entity_neighborhood', { slug: 'person/r3' })).structuredContent;
  assert.deepEqual([none.records_missing.sort(), none.ties_missing], [['person/r2', 'person/r3', 'person/r4'], ['person/r3', 'person/r4']]);
});

test('every way to the cards says that their years and points are plain', async () => {
  const w = await world();
  const hello = await w.rpc('initialize', { protocolVersion: LEGACY[0] });
  assert.match(hello.result.instructions, /plain years and points/);
  assert.match(hello.result.instructions, /start_note/);
  for (const t of TOOLS) if (t.name !== 'get_record') assert.match(t.description, /plain numbers/, t.name);
  assert.match((await w.tool('find_entity', { query: 'sened' })).structuredContent.cards_note, /start_precision.*start_note/);
  for (const path of ['/search?q=sen', '/neighbours?id=person/sened', '/path?from=person/sened&to=person/hor-aha', '/lineage?id=person/sened', '/provenance?id=object/stela-of-sened']) assert.match((await (await w.get(`/v1/graph${path}`)).json()).notice, /plain numbers/, path);
});

test('an office held twice: each term has its own years and its own source, and a tie that cannot be told apart names all', async () => {
  const w = await world();
  const near = (await w.tool('get_entity_neighborhood', { slug: 'person/teti-ankh', limit: 25 })).structuredContent;
  const terms = near.groups.find((g) => g.predicate === 'held_office').items;
  assert.deepEqual(terms.map((x) => [x.from, x.to, x.sources]).sort(), [[-1821, -1820, ['source/term-1821']], [-1825, -1822, ['source/term-1825']]].sort());
  // The graph knows less than the file: no guess, both statements.
  const tie = await recordsOf(w.env).ties(['person/teti-ankh']);
  const both = tie('person/teti-ankh', 'held_office', 'topic/keeper-of-the-seal', {});
  assert.deepEqual([both.sources, both.statements.length, both.qualifiers], [['source/term-1825', 'source/term-1821'], 2, undefined]);
  assert.deepEqual(tie('person/teti-ankh', 'held_office', 'person/nobody', {}), {});
});

test('get_record takes no list for a record, also when a file of that name is there', async () => {
  const w = await world();
  for (const slug of ['person/index', 'meta/index', 'meta/coverage', 'meta/words']) {
    w.bucket.objects.set(`testland/site/api/v1/${slug}.json`, '{"class":"person","items":[]}');
    const out = await w.tool('get_record', { slug });
    assert.equal(out.isError, true, slug);
    assert.match(out.content[0].text, /no public record/, slug);
  }
});

test('revision 2026-07-28: the version in every message and in the headers', async () => {
  const w = await world();
  const own = { _meta: { 'io.modelcontextprotocol/protocolVersion': MODERN[0] } };
  const head = (method, more = {}) => ({ 'mcp-protocol-version': MODERN[0], 'mcp-method': method, ...more });
  const hello = await w.rpc('server/discover', own, head('server/discover'));
  assert.deepEqual(hello.result.supportedVersions, [...MODERN, ...LEGACY]);
  assert.equal(hello.result.resultType, 'complete');
  assert.equal((await w.rpc('tools/list', own, head('tools/list'))).result.tools.length, TOOLS.length);
  const call = { ...own, name: 'get_record', arguments: { slug: 'person/sened' } };
  assert.equal((await w.rpc('tools/call', call, head('tools/call', { 'mcp-name': 'get_record' }))).result.isError, false);
  assert.equal((await w.rpc('tools/call', call, head('tools/call', { 'mcp-name': `=?base64?${Buffer.from('get_record').toString('base64')}?=` }))).result.isError, false);
  for (const [params, headers, code] of [[call, head('tools/call', { 'mcp-name': 'find_entity' }), -32020], [own, head('tools/list'), -32020], [own, {}, -32020], [{}, head('ping'), -32602],
    [{ _meta: { 'io.modelcontextprotocol/protocolVersion': '2031-01-01' } }, { 'mcp-protocol-version': '2031-01-01' }, -32022], [{}, { 'mcp-protocol-version': '2031-01-01' }, -32022]]) {
    const res = await w.rpc('tools/call', params, headers);
    assert.deepEqual([res.status, res.error.code], [400, code]);
  }
  const none = await w.rpc('resources/list', own, head('resources/list'));
  assert.deepEqual([none.status, none.error.code], [404, -32601]);
});

test('what the server refuses: another method, a list, a large body, no JSON, an unknown tool; and nothing of it comes back', async () => {
  const w = await world();
  const EVIL = '<script>alert(1)</script>';
  for (const method of ['GET', 'HEAD', 'PUT', 'DELETE']) { const res = await w.get('/v1/graph/mcp', { method }); assert.equal(res.status, 405, method); assert.equal(res.headers.get('allow'), 'POST, OPTIONS'); }
  const cases = [
    [[{ jsonrpc: '2.0', id: 1, method: 'ping' }], {}, 400, -32600], ['{"a', {}, 400, -32700], ['null', {}, 400, -32600], [{ id: 1, method: 'ping' }, {}, 400, -32600], [{ jsonrpc: '2.0', id: { a: 1 }, method: 'ping' }, {}, 400, -32600],
    [{ jsonrpc: '2.0', id: 1, method: 'ping', params: [1] }, {}, 400, -32600], [{ jsonrpc: '2.0', id: 1, method: 'ping' }, { 'content-type': 'text/plain' }, 415, -32600],
    [JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping', params: { x: 'x'.repeat(BODY_MAX) } }), {}, 413, -32600],
    [{ jsonrpc: '2.0', id: 1, method: EVIL }, {}, 200, -32601], [{ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: EVIL } }, {}, 200, -32602], [{ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'constructor', arguments: {} } }, {}, 200, -32602],
    [{ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'get_record', arguments: [EVIL] } }, {}, 200, -32602],
  ];
  for (const [body, headers, status, code] of cases) {
    const res = await w.post(body, headers);
    const text = await res.text();
    const label = JSON.stringify(body).slice(0, 80);
    assert.deepEqual([res.status, JSON.parse(text).error.code], [status, code], label);
    holds('RpcResponse', JSON.parse(text));
    assert.ok(!text.includes(EVIL), label);
    assert.match(res.headers.get('content-type'), /^application\/json/);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  }
  // A body that says that it is small and is not.
  const stream = new ReadableStream({ start(c) { for (let i = 0; i < 70; i++) c.enqueue(new Uint8Array(1024).fill(32)); c.close(); } });
  const res = await handleRequest(new Request(`${SITE}/v1/graph/mcp`, { method: 'POST', duplex: 'half', body: stream, headers: { 'content-type': 'application/json' } }), w.env, {}, w.deps);
  assert.equal(res.status, 413);
});

test('a wrong argument never comes to the database or to the bucket, and a statement is always a named one', async () => {
  const w = await world();
  const start = w.fake.calls.length;
  for (const slug of [undefined, 7, null, '../../secret', 'person/../../_meta/manifest', 'person/sened.json', "person/x' OR 1=1", 'http://127.0.0.1/', 'person/%2e%2e', ['person/sened']]) {
    for (const [name, args] of [['get_record', { slug }], ['get_entity_neighborhood', { slug }], ['find_historical_connection', { from: slug, to: 'person/sened' }], ['trace_succession', { slug }], ['trace_provenance', { slug }]]) {
      const out = await w.tool(name, args);
      assert.equal(out.isError, true, `${name} ${slug}`);
      assert.match(out.content[0].text, /class\/slug/);
    }
  }
  for (const [name, args] of [['find_entity', {}], ['find_entity', { query: 'a' }], ['find_entity', { query: 'x'.repeat(300) }], ['find_entity', { query: 'sened', classes: 'person' }], ['find_entity', { query: 'sened', limit: '9; DROP' }], ['trace_succession', { slug: 'person/sened', direction: 'x' }], ['get_entity_neighborhood', { slug: 'person/sened', limit: 1.5 }]]) assert.equal((await w.tool(name, args)).isError, true, JSON.stringify(args));
  assert.equal(w.fake.calls.length, start);
  assert.deepEqual(w.bucket.reads, []);
  await w.tool('find_entity', { query: "') MATCH (n) DETACH DELETE n //", cypher: 'RETURN 1' });
  const known = new Set(Object.values(S.STATEMENTS).map((s) => s.replace(/\s+/g, ' ').trim()));
  for (const c of w.fake.calls.slice(start)) assert.ok(known.has(c.statement));
  const none = await w.tool('get_record', { slug: 'person/nobody' });
  assert.deepEqual([none.isError, /no public record/.test(none.content[0].text)], [true, true]);
});

test('while the database rests the tools say so and get_record still answers; no message says what the database said', async () => {
  const w = await world();
  w.deps.fetch = async () => new Response('secret words of the database', { status: 503 });
  forgetRevision();
  const out = await w.tool('trace_succession', { slug: 'person/sened' });
  assert.equal(out.isError, true);
  assert.equal(out.content[0].text, `${SAYS.resting} get_record answers without the graph database.`);
  assert.equal((await w.tool('get_record', { slug: 'person/sened' })).isError, false);
  for (const secret of [w.env.NEO4J_PASSWORD, 'graph.example.test', 'secret words']) assert.ok(!JSON.stringify(out).includes(secret));
  // A bucket that cannot be read, or none at all: the graph still answers, without the sources.
  const w2 = await world();
  w2.bucket.failing = true;
  assert.equal((await w2.tool('get_record', { slug: 'person/sened' })).isError, true);
  const found = await w2.tool('find_entity', { query: 'sened' });
  assert.deepEqual([found.isError, found.structuredContent.records.length, typeof found.structuredContent.records_note], [false, 0, 'string']);
  w2.env.SITE_BUCKET = undefined;
  assert.equal((await w2.tool('find_entity', { query: 'sened' })).isError, false);
});

test('a call has a time limit, a file a size, and an address a number of calls', async () => {
  const w = await world();
  w.deps.callMs = 20;
  w.bucket.get = () => new Promise((done) => setTimeout(() => done(null), 200));
  const late = await w.tool('get_record', { slug: 'person/sened' });
  assert.deepEqual([late.isError, late.content[0].text], [true, SAYS.slow]);
  const big = await world();
  big.bucket.objects.set('testland/site/api/v1/person/sened.json', ' '.repeat(FILE_MAX + 1));
  assert.match((await big.tool('get_record', { slug: 'person/sened' })).content[0].text, /too large.*\/api\/v1\/person\/sened\.json/);
  const busy = await world();
  const keys = [];
  busy.env.RATE_LIMITER = { limit: async ({ key }) => { keys.push(key); return { success: keys.length <= 1 }; } };
  const from = { 'cf-connecting-ip': '203.0.113.7' };
  const call = { name: 'get_entity_neighborhood', arguments: { slug: 'person/sened' } };
  assert.equal((await busy.rpc('tools/call', call, from)).status, 200);
  assert.deepEqual(keys, ['203.0.113.7'], 'one call is counted once, whatever it asks');
  await busy.rpc('tools/list', undefined, from);
  assert.equal(keys.length, 1);
  const refused = await busy.rpc('tools/call', call, from);
  assert.deepEqual([refused.status, refused.headers.get('retry-after')], [429, '60']);
});

test('/v1/graph answers what /api/graph answers, to any origin; /api/graph stays as it was, and has no MCP server', async () => {
  const w = await world();
  const other = { headers: { origin: 'https://somebody.example' } };
  for (const path of [...QUESTIONS, '/health']) {
    const [a, b] = [await w.get(`/v1/graph${path}`, other), await w.get(`/api/graph${path}`)];
    assert.equal(a.status, b.status, path);
    const body = await a.json();
    assert.deepEqual(body, await b.json(), path);
    assert.equal(a.headers.get('access-control-allow-origin'), '*');
    assert.equal(a.headers.get('set-cookie'), null);
    holds(a.status !== 200 ? 'Error' : path === '/health' ? 'GraphHealth' : 'GraphAnswer', body);
    assert.equal((await w.get(`/api/graph${path}`, other)).status, 403);
  }
  const front = await (await w.get('/v1/graph/', other)).json();
  holds('GraphFront', front);
  assert.equal(front.endpoints.search, `${SITE}/v1/graph/search{?q}`);
  assert.deepEqual([front.mcp.url, front.mcp.tools.length], [`${SITE}/v1/graph/mcp`, TOOLS.length]);
  assert.equal((await (await w.get('/api/graph/')).json()).mcp, undefined);
  for (const path of ['/api/graph/mcp', '/mcp', '/v1/graph/mcp/x', '/v1/graphs/mcp']) assert.equal((await w.get(path, { method: 'POST', body: '{}' })).status, 404, path);
  for (const [path, methods] of [['/v1/graph/mcp', 'POST, OPTIONS'], ['/v1/graph/search', 'GET, HEAD, OPTIONS']]) {
    const res = await w.get(path, { method: 'OPTIONS', headers: { origin: 'https://somebody.example', 'access-control-request-method': 'POST' } });
    assert.deepEqual([res.status, res.headers.get('access-control-allow-origin'), res.headers.get('access-control-allow-methods'), res.headers.get('access-control-allow-credentials')], [204, '*', methods, null]);
  }
  assert.match((await w.get('/v1/graph/mcp', { method: 'OPTIONS' })).headers.get('access-control-allow-headers'), /mcp-protocol-version/);
});

test('the Worker only reads from the bucket, and asks no address that a visitor gives', () => {
  for (const file of ['records.js', 'mcp.js', 'mcp-tools.js', 'service.js']) {
    const source = readFileSync(new URL(`../../workers/graph/src/${file}`, import.meta.url), 'utf8');
    assert.doesNotMatch(source, /SITE_BUCKET\.(?!get\b)|\.(?:createMultipartUpload|list)\(|console\./, file);
    if (file !== 'service.js') assert.doesNotMatch(source, /\bfetch\(/, file);
  }
});

// The sync, against the stand-in database of the graph Worker's tests, and then the Worker's own questions on what it left
// there. No test connects to a database: the HTTP client has tests of its own (neo4j.test.js).
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { GraphFailure } from '../../tools/graph/neo4j.ts';
import { graphSchema, project, projectData } from '../../tools/graph/project.ts';
import { namesOf, questionFaults } from '../../tools/graph/questions.ts';
import * as Q from '../../tools/graph/statements.ts';
import { LARGE_DELETE, Refused, main, notTheWorkflow, sync } from '../../tools/graph/sync.ts';
import { ENDPOINTS } from '../../workers/graph/src/handlers.js';
import { forgetRevision, handleRequest } from '../../workers/graph/src/service.js';
import * as S from '../../workers/graph/src/statements.js';
import { FakeNeo4j, PLAIN } from '../workers/graph-fake.js';
import { fixture } from '../workers/graph-fixture.js';

const STAMP = 'testland-museum';
const COMMIT = 'c0ffee0123456789c0ffee0123456789c0ffee01';
const AT = '2026-12-26T10:00:00Z';
const FREE = { nodes: 1000, relationships: 1000 };
const options = (more = {}) => ({ stamp: STAMP, engine: '9.9.9', commit: COMMIT, at: AT, ...more });
const database = () => new FakeNeo4j({ statements: S.STATEMENTS, lists: S });
const small = (records = fixture()) => project(records, PLAIN, FREE);
const writesOf = (fake, from = 0) => fake.sent.slice(from).filter((x) => x.mode === 'write');

test('a first sync: whose it is, a claim, the constraints, nodes, relationships, and the stamp last', async () => {
  const fake = database();
  const lines = [];
  const want = small();
  await sync(fake.client(), want, PLAIN, options({ log: (l) => lines.push(l) }));
  assert.deepEqual([fake.nodes.size, fake.rels.length], [want.nodes.length, want.rels.length]);
  assert.equal(fake.sent[0].text, S.STAMP, 'the stamp is read before anything else, with the text of the Worker');
  const kinds = writesOf(fake).map(({ text }) => (text === Q.CLAIM ? 'claim' : Q.CONSTRAINTS.includes(text) ? 'constraint' : text === Q.MARK_LOADING ? 'mark' : text === Q.WRITE_STAMP ? 'stamp' : /MERGE \(n:Record/.test(text) ? 'nodes' : 'relationships'));
  assert.deepEqual(kinds.filter((k, i) => k !== kinds[i - 1]), ['claim', 'mark', 'constraint', 'nodes', 'relationships', 'stamp']);
  assert.deepEqual(fake.meta.get('sync'), { id: 'sync', stamp: STAMP, engine: '9.9.9', commit: COMMIT, rev: want.rev, at: AT, nodes: want.nodes.length, rels: want.rels.length });
  assert.equal(lines[0], 'the graph belongs to this museum: yes');
  // The questions of the Worker look a record up by its id and by its folded label.
  assert.deepEqual([...fake.schema].map((t) => /ON \(n\.(\w+)\)|REQUIRE \w\.(\w+) IS UNIQUE/.exec(t).slice(1).find(Boolean)), ['id', 'id', 'key']);
});

test('no record is ever a part of a statement: every text is one of a closed list, and the values are parameters', async () => {
  const hostile = "x'}) DETACH DELETE n //";
  const fake = database();
  await sync(fake.client(), small([...fixture(), { id: 'person/hostile', kind: hostile, label: hostile, src: [], prov: { by: 't', v: 1 }, rel: [['related_to', 'person/sened', { role: hostile }]] }]), PLAIN, options());
  const texts = Q.writeStatements(PLAIN);
  const known = new Set([...Object.values(texts.nodes), ...Object.values(texts.rels), ...Q.CONSTRAINTS, Q.CLAIM, Q.MARK_LOADING, Q.WRITE_STAMP, Q.READ_STAMP, Q.READ_STATE, Q.READ_NODES, Q.READ_RELS, Q.COUNT_ROWS, Q.REMOVE_NODES, Q.REMOVE_RELS, Q.REMOVE_COPIES]);
  for (const { text, mode } of fake.sent) {
    assert.ok(known.has(text), text);
    assert.equal(/\b(CREATE|MERGE|SET|DELETE|REMOVE)\b/.test(text), mode === 'write', text);
  }
  assert.ok(fake.sent.some(({ params }) => JSON.stringify(params).includes('DETACH DELETE n //')), 'it went as a parameter');
  assert.equal(fake.nodes.get('person/hostile').props.label, hostile);
});

test('rows go in batches, and the reading goes page by page', async () => {
  const fake = database();
  const want = small();
  await sync(fake.client(), want, PLAIN, options({ batch: 2, page: 3 }));
  for (const { params } of writesOf(fake)) assert.ok((params.rows ?? []).length <= 2);
  assert.deepEqual([fake.nodes.size, fake.rels.length], [want.nodes.length, want.rels.length]);
  const from = fake.sent.length;
  await sync(fake.client(), want, PLAIN, options({ batch: 2, page: 3 }));
  assert.ok(fake.sent.slice(from).filter((x) => x.text === Q.READ_NODES).length >= want.nodes.length / 3);
  assert.equal(writesOf(fake, from).length, 0);
});

test('a second run on the same commit writes nothing; a new commit with the same records renews the stamp alone', async () => {
  const fake = database();
  await sync(fake.client(), small(), PLAIN, options());
  let from = fake.sent.length;
  assert.equal((await sync(fake.client(), small(), PLAIN, options({ at: '2027-01-01T00:00:00Z' }))).stamped, false);
  assert.deepEqual([writesOf(fake, from).length, fake.meta.get('sync').at], [0, AT]);
  from = fake.sent.length;
  await sync(fake.client(), small(), PLAIN, options({ commit: 'd'.repeat(40) }));
  assert.deepEqual(writesOf(fake, from).filter((x) => x.params.rows || x.params.ids), []);
  assert.equal(fake.meta.get('sync').commit, 'd'.repeat(40));
});

test('a change writes only the rows that changed, and removes what left the projection', async () => {
  const fake = database();
  await sync(fake.client(), small(), PLAIN, options());
  const from = fake.sent.length;
  // One label changes, one relationship goes, one record goes with its relationships.
  const next = small(fixture().filter((r) => r.id !== 'object/stela-of-sened').map((r) => (r.id === 'person/meret' ? { ...r, label: 'Meret II', rel: [] } : r)));
  const result = await sync(fake.client(), next, PLAIN, options({ allowLargeDelete: true }));
  assert.deepEqual(result, { written: { nodes: 1, rels: 0 }, removed: { nodes: 1, rels: 5 }, stamped: true });
  assert.deepEqual(writesOf(fake, from).filter((x) => x.params.rows && /MERGE/.test(x.text)).flatMap((x) => x.params.rows.map((r) => r.id)), ['person/meret']);
  assert.deepEqual([...fake.nodes].map(([id, n]) => [id, n.props.h]).sort(), next.nodes.map((n) => [n.id, n.props.h]).sort());
  assert.deepEqual(fake.rels.map((r) => r.props.h).sort(), next.rels.map((r) => r.props.h).sort());
});

test('a relationship of a type that the schema no longer has is removed', async () => {
  const fake = database();
  await sync(fake.client(), small(), PLAIN, options());
  fake.rels.push({ a: 'person/sened', type: 'OLD_TYPE', b: 'person/meret', props: {} });
  await sync(fake.client(), small(), PLAIN, options({ allowLargeDelete: true }));
  assert.equal(fake.rels.some((r) => r.type === 'OLD_TYPE'), false);
});

test('a database of another museum is refused before any write, and only "no" is said of it', async () => {
  const other = database();
  await sync(other.client(), small(), PLAIN, options({ stamp: 'christianity-museum' }));
  // One that holds records and no stamp cannot say whose it is.
  const nameless = database();
  nameless.foreign = 12;
  for (const fake of [other, nameless]) {
    const [from, before, lines] = [fake.sent.length, JSON.stringify([...fake.nodes, ...fake.meta]), []];
    await assert.rejects(sync(fake.client(), small(), PLAIN, options({ log: (l) => lines.push(l) })), (e) => e instanceof Refused && !/christianity/.test(e.message));
    assert.deepEqual(lines, ['the graph belongs to this museum: no']);
    assert.equal(writesOf(fake, from).length, 0);
    assert.equal(JSON.stringify([...fake.nodes, ...fake.meta]), before);
  }
  // The mark of the daily heartbeat is no record: a database that holds only that is empty.
  const awake = database();
  awake.meta.set('heartbeat', { id: 'heartbeat', at: AT });
  await sync(awake.client(), small(), PLAIN, options());
  assert.equal(awake.meta.get('sync').stamp, STAMP);
});

test('a run that breaks off leaves the old revision or none, and the next run finishes it', async () => {
  const fake = database();
  const broken = { fail: ({ text }) => { if (/MERGE \(a\)-/.test(text)) throw Object.assign(new Error('host lost'), { code: 'ServiceUnavailable' }); } };
  await assert.rejects(sync(fake.client(broken), small(), PLAIN, options()));
  assert.ok(fake.nodes.size > 0);
  assert.deepEqual(fake.meta.get('sync'), { id: 'sync', stamp: STAMP, loading: small().rev }, 'claimed and marked, with no revision');
  await sync(fake.client(), small(), PLAIN, options());
  assert.deepEqual([fake.rels.length, fake.meta.get('sync').rev], [small().rels.length, small().rev]);
});

test('a large removal needs a word of a person', async () => {
  const fake = database();
  await sync(fake.client(), small(), PLAIN, options());
  const less = small(fixture().slice(0, 10));
  const from = fake.sent.length;
  await assert.rejects(sync(fake.client(), less, PLAIN, options()), /allow_large_delete/);
  assert.equal(writesOf(fake, from).length, 0);
  await sync(fake.client(), less, PLAIN, options({ allowLargeDelete: true }));
  assert.equal(fake.nodes.size, less.nodes.length);
  assert.deepEqual({ ...LARGE_DELETE }, { nodes: 500, relationships: 1000, share: 0.02 });
});

test('a large removal of relationships needs the same word, also when every record stays', async () => {
  const fake = database();
  await sync(fake.client(), small(), PLAIN, options());
  const bare = small(fixture().map((r) => ({ ...r, rel: (r.rel ?? []).filter((e) => PLAIN.properties[e[0]]) })));
  const [from, before] = [fake.sent.length, JSON.stringify([...fake.meta])];
  await assert.rejects(sync(fake.client(), bare, PLAIN, options()), (e) => e instanceof Refused && /25 of 25 stored relationships[\s\S]*allow_large_delete/.test(e.message));
  assert.deepEqual([writesOf(fake, from).length, fake.rels.length, JSON.stringify([...fake.meta])], [0, 25, before]);
  await sync(fake.client(), bare, PLAIN, options({ allowLargeDelete: true }));
  assert.equal(fake.rels.length, 0);
  // Below the share, the number alone stops it.
  const big = database();
  const people = (n, most) => project(Array.from({ length: n }, (_, i) => ({ id: `person/p${i}`, kind: 'person', label: `P ${i}`, src: [], prov: { by: 't', v: 1 }, rel: i < most ? Array.from({ length: 60 }, (_, k) => ['related_to', `person/p${(i + k + 1) % n}`]) : [] })), PLAIN, { nodes: 1e6, relationships: 1e6 });
  await sync(big.client(), people(1000, 1000), PLAIN, options());
  await assert.rejects(sync(big.client(), people(1000, 983), PLAIN, options()), /1020 of 60000 stored relationships/);
});

test('an update that breaks off leaves its mark on the old stamp; the Worker rests, and the next run ends the load', async () => {
  const changed = (label) => small(fixture().map((r) => (r.id === 'person/meret' ? { ...r, label } : r)));
  const env = { MUSEUM: STAMP, ENVIRONMENT: 'test', HOST: 'testland.islam.museum', ALLOWED_ORIGINS: 'localhost', CACHE_SECONDS: '300', NEO4J_URI: 'neo4j+s://graph.example.test' };
  for (const back of [false, true]) {
    const fake = database();
    await sync(fake.client(), small(), PLAIN, options());
    const ask = async () => {
      forgetRevision();
      const res = await handleRequest(new Request('https://testland.islam.museum/api/graph/search?q=meret'), { ...env, NEO4J_USERNAME: fake.username, NEO4J_PASSWORD: fake.password, NEO4J_DATABASE: fake.database }, {}, { fetch: fake.fetch, cache: null, now: () => 0 });
      return [res.status, res.headers.get('cache-control')];
    };
    assert.equal((await ask())[0], 200);
    const next = changed('Meret the Younger');
    // It breaks after the row went in, before the stamp.
    await assert.rejects(sync(fake.client({ fail: ({ text }) => { if (text === Q.WRITE_STAMP) throw new GraphFailure('gone'); } }), next, PLAIN, options()));
    assert.deepEqual([fake.meta.get('sync').rev, fake.meta.get('sync').loading], [small().rev, next.rev]);
    assert.deepEqual(await ask(), [503, 'no-store']);
    // The next run goes on, or goes back to the older records. In both, the mark is gone at the end.
    const last = back ? small() : next;
    assert.equal((await sync(fake.client(), last, PLAIN, options())).stamped, true);
    assert.deepEqual([fake.meta.get('sync').rev, 'loading' in fake.meta.get('sync')], [last.rev, false]);
    assert.equal((await ask())[0], 200);
  }
  // The mark is set before the first row changes, and a stamp that is not ours cannot be marked.
  const fake = database();
  await sync(fake.client(), small(), PLAIN, options());
  const from = fake.sent.length;
  await sync(fake.client(), changed('Meret II'), PLAIN, options());
  assert.equal(writesOf(fake, from)[0].text, Q.MARK_LOADING);
  const db = fake.client();
  await assert.rejects(sync({ ...db, write: async (text, params) => (text === Q.MARK_LOADING ? [] : db.write(text, params)) }, small(), PLAIN, options()), /the stamp of this museum is gone/);
});

test('a load that broke off after its last row still ends with a new stamp, also when no row differs from the old revision', async () => {
  const fake = database();
  await sync(fake.client(), small(), PLAIN, options());
  fake.meta.set('sync', { ...fake.meta.get('sync'), loading: 'f'.repeat(16) });
  assert.equal((await sync(fake.client(), small(), PLAIN, options())).stamped, true);
  assert.equal('loading' in fake.meta.get('sync'), false);
});

test('nodes and relationships that no sync writes count against the limits of the database', async () => {
  const run = async (foreign, foreignRels, limits) => {
    const fake = database();
    await sync(fake.client(), small(), PLAIN, options());
    Object.assign(fake, { foreign, foreignRels });
    const [from, lines] = [fake.sent.length, []];
    const next = small([...fixture().filter((r) => r.id !== 'object/loose-bead'), { id: 'object/new-bead', kind: 'bead', label: 'New bead', src: [], prov: { by: 't', v: 1 } }]);
    const done = await sync(fake.client(), next, { ...PLAIN, limits: { ...PLAIN.limits, ...limits } }, options({ allowLargeDelete: true, log: (l) => lines.push(l) })).then(() => 'done', (e) => e.message);
    return { done, lines: lines.join('\n'), kinds: writesOf(fake, from).filter((x) => x.params.rows || x.params.ids).map((x) => (x.params.ids ? 'remove' : 'add')) };
  };
  // 22 records, two marks and 10 others: 34. With the new row beside the old one: 35.
  assert.deepEqual((await run(10, 0, { nodes: 35 })).kinds, ['add', 'remove']);
  assert.deepEqual((await run(10, 0, { nodes: 34 })).kinds, ['remove', 'add']);
  for (const [foreign, rels, limits] of [[10, 0, { nodes: 33 }], [2, 7, { relationships: 31 }]]) {
    const { done, kinds, lines } = await run(foreign, rels, limits);
    assert.match(done, /with what no sync writes, and its limits are/);
    assert.deepEqual(kinds, []);
    assert.match(lines, new RegExp(`It also holds ${foreign} nodes and ${rels} relationships that no sync writes`));
  }
  assert.equal((await run(2, 7, { relationships: 32 })).done, 'done');
});

test('of a relationship that is there more than once, one copy stays', async () => {
  const fake = database();
  await sync(fake.client(), small(), PLAIN, options());
  const [one, two] = fake.rels;
  fake.rels.push(structuredClone(one), structuredClone(one), structuredClone(two));
  const result = await sync(fake.client(), small(), PLAIN, options());
  assert.deepEqual(result, { written: { nodes: 0, rels: 0 }, removed: { nodes: 0, rels: 3 }, stamped: true });
  assert.deepEqual(fake.rels.map((r) => r.props.h).sort(), small().rels.map((r) => r.props.h).sort());
});

test('the removals come last; where old and new would not fit together they come first', async () => {
  const kinds = async (limits) => {
    const fake = database();
    await sync(fake.client(), small(), PLAIN, options());
    const from = fake.sent.length;
    const moved = fixture().filter((r) => r.id !== 'object/loose-bead');
    await sync(fake.client(), small([...moved, { id: 'object/new-bead', kind: 'bead', label: 'New bead', src: [], prov: { by: 't', v: 1 } }]), { ...PLAIN, limits: { ...PLAIN.limits, ...limits } }, options({ allowLargeDelete: true }));
    return writesOf(fake, from).filter((x) => x.params.rows || x.params.ids).map((x) => (x.params.ids ? 'remove' : 'add'));
  };
  assert.deepEqual(await kinds({}), ['add', 'remove']);
  assert.deepEqual(await kinds({ nodes: 24 }), ['remove', 'add']);
});

test('a database that does not hold what was sent gets no new stamp', async () => {
  const fake = database();
  const db = fake.client();
  const lossy = { ...db, write: async (text, params) => (/MERGE \(a\)-\[r:CHILD_OF/.test(text) ? [] : db.write(text, params)) };
  await assert.rejects(sync(lossy, small(), PLAIN, options()), /The stamp was not renewed/);
  assert.equal(fake.meta.get('sync').rev, undefined);
});

// ---------- the command ----------

const WORKFLOW = { GITHUB_ACTIONS: 'true', GITHUB_EVENT_NAME: 'workflow_dispatch', GITHUB_REPOSITORY: 'amado2k5/testland-museum', GITHUB_REF: 'refs/heads/main' };
const SECRET = { NEO4J_URI: 'neo4j+s://zz9988.graph.example.test', NEO4J_USERNAME: 'user-zz9988', NEO4J_PASSWORD: 'pass-zz9988', NEO4J_DATABASE: 'base-zz9988' };
const WRITE = ['--write', '--at', AT, '--commit', COMMIT, '--min-nodes', '40'];
const never = () => assert.fail('a plan opened a connection');
const command = async (argv, deps = {}) => {
  const lines = [];
  const code = await main(argv, { env: {}, open: never, log: (l) => lines.push(l), ...deps });
  return { code, text: lines.join('\n') };
};

test('without --write the command is a plan: it opens no connection and reads no secret', async () => {
  for (const argv of [['--min-nodes', '40'], ['--plan-only', '--min-nodes', '40']]) {
    const env = new Proxy({}, { get: (_t, name) => assert.fail(`the plan read ${String(name)}`) });
    const { code, text } = await command(argv, { env });
    assert.equal(code, 0);
    assert.match(text, /52 of 68 records[\s\S]*No database was asked, and nothing was written/);
  }
  const few = await command(['--min-nodes', '53']);
  assert.equal(few.code, 1);
  assert.match(few.text, /52 nodes; the least is 53/);
});

test('the command line: the least number, the time and the commit must be given', async () => {
  for (const [argv, says] of [[[], /--min-nodes is needed/], [['--write', '--min-nodes', '40'], /--at/], [['--write', '--at', AT, '--min-nodes', '40'], /--commit/], [['--write', '--at', 'now', '--min-nodes', '40'], /--at/],
    [['--write', '--plan-only', '--min-nodes', '40'], /exclude each other/], [['--dry-run', '--min-nodes', '40'], /unknown option/]]) {
    await assert.rejects(main(argv, { env: {}, open: never, log: () => {} }), (e) => e.usage === true && says.test(e.message));
  }
});

test('a run that writes happens in the workflow, on main, in the museum\'s own repository', async () => {
  assert.equal(notTheWorkflow(WORKFLOW, 'amado2k5/testland-museum'), null);
  for (const wrong of [{ GITHUB_ACTIONS: undefined }, { GITHUB_EVENT_NAME: 'push' }, { GITHUB_REF: 'refs/heads/x' }, { GITHUB_REPOSITORY: 'amado2k5/religions-engine' }]) {
    const { code, text } = await command(WRITE, { env: { ...SECRET, ...WORKFLOW, ...wrong } });
    assert.equal(code, 1);
    assert.match(text, /::error::a sync that writes/);
  }
});

/** The Query API of the stand-in on this machine, for the real client: it takes the statements of the sync, and only with the right user, password and database. */
async function server(t, fake, schema, answer) {
  const texts = Q.writeStatements(schema);
  const flat = (text) => text.replace(/\s+/g, ' ').trim();
  const reads = [Q.READ_STAMP, Q.READ_STATE, Q.READ_NODES, Q.READ_RELS, Q.COUNT_ROWS];
  const known = new Map([...reads, ...Q.CONSTRAINTS, Q.CLAIM, Q.MARK_LOADING, Q.WRITE_STAMP, Q.REMOVE_RELS, Q.REMOVE_COPIES, Q.REMOVE_NODES, ...Object.values(texts.nodes), ...Object.values(texts.rels)].map((x) => [flat(x), x]));
  const db = fake.client({ schema });
  const authorization = `Basic ${Buffer.from(`${SECRET.NEO4J_USERNAME}:${SECRET.NEO4J_PASSWORD}`).toString('base64')}`;
  let asked = 0;
  const http = createServer(async (req, res) => {
    asked++;
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const say = (status, body) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)); };
    if (answer) return say(answer.status, answer.body);
    if (req.url !== `/db/${SECRET.NEO4J_DATABASE}/query/v2` || req.headers.authorization !== authorization) return say(401, {});
    const { statement, parameters } = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    const text = known.get(statement);
    const rows = await db[reads.includes(text) ? 'read' : 'write'](text, parameters);
    const fields = Object.keys(rows[0] ?? {});
    say(202, { data: { fields, values: rows.map((r) => fields.map((f) => r[f])) } });
  });
  await new Promise((done) => http.listen(0, '127.0.0.1', done));
  t.after(() => { http.closeAllConnections(); return new Promise((done) => http.close(done)); });
  const { port } = http.address();
  return { env: { ...SECRET, ...WORKFLOW, NEO4J_URI: `http://127.0.0.1:${port}` }, parts: ['zz9988', '127.0.0.1', `:${port}`, authorization.slice(6)], asked: () => asked };
}

test('a real run through the real client writes the test museum and its summary, and prints nothing of the connection', async (t) => {
  const folder = mkdtempSync(join(tmpdir(), 'museum-sync-'));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  const summary = join(folder, 'summary.md');
  const fake = database();
  const { env, parts, asked } = await server(t, fake, graphSchema());
  // `open` is not given: the command makes its own client from the four secrets.
  const { code, text } = await command([...WRITE, '--summary', summary], { env, open: undefined });
  assert.equal(code, 0, text);
  assert.ok(asked() > 10);
  assert.deepEqual([fake.nodes.size, fake.rels.length], [52, 78]);
  const { engine, at, commit, stamp } = fake.meta.get('sync');
  const { version } = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));
  assert.deepEqual({ engine, at, commit, stamp }, { engine: version, at: AT, commit: COMMIT, stamp: STAMP });
  const printed = [text, readFileSync(summary, 'utf8')];
  for (const said of printed) assert.match(said, /the graph belongs to this museum: yes/);
  // A database that refuses, and one that repeats the connection in its error.
  const echo = `no ${parts.join(' ')}`;
  for (const [answer, says] of [[{ status: 401, body: { errors: [{ code: echo, message: echo }] } }, /refused the user name or the password \(HTTP 401\)/], [{ status: 400, body: { errors: [{ code: echo, message: echo }] } }, /reported a failure \(HTTP 400\)/]]) {
    const bad = await server(t, database(), graphSchema(), answer);
    const failed = await command([...WRITE, '--summary', summary], { env: bad.env, open: undefined });
    assert.equal(failed.code, 1);
    assert.match(failed.text, says);
    printed.push(failed.text, readFileSync(summary, 'utf8'));
    parts.push(...bad.parts);
  }
  for (const said of printed) for (const part of parts) assert.ok(!said.includes(part), 'a part of the connection was printed');
});

test('of a failure the command prints the fixed sentence of the client, and of any other error nothing', async () => {
  const cases = [[new GraphFailure('the database could not be reached, after 4 tries'), /could not be reached, after 4 tries/], [Object.assign(new Error('zz9988.graph.example.test'), { cause: new Error('zz9988') }), /the sync failed while/], ['zz9988', /the sync failed while/]];
  for (const [error, says] of cases) {
    for (const open of [() => { throw error; }, () => database().client({ fail: () => { throw error; } })]) {
      const { code, text } = await command(WRITE, { env: { ...SECRET, ...WORKFLOW }, open });
      assert.equal(code, 1);
      assert.match(text, says);
      assert.doesNotMatch(text, /zz9988|example\.test/);
    }
  }
});

// ---------- the questions of the Worker, on what the sync wrote ----------

test('every question of the Worker names only what the sync writes, and a name that is not there is found', () => {
  const schema = graphSchema();
  assert.deepEqual(questionFaults(schema), []);
  assert.deepEqual([...namesOf(S.STATEMENTS.PROVENANCE).types].sort(), [...S.PROVENANCE_TYPES, 'PART_OF'].sort());
  const wrong = { A: 'MATCH (n:Recrd {id: $id}) RETURN n.id AS id', B: 'MATCH (n:Record)-[r:IN_PERIOD|FOUND_AT*..3]->(m) RETURN r.since AS s', C: 'MATCH (n:Record) RETURN n{.id, .title} AS r', D: "MATCH (m:Meta {id: 'sync'}) RETURN m.host AS h", E: 'MATCH (n:Record {name: $q}) RETURN n' };
  assert.deepEqual(questionFaults(schema, wrong, []).map((f) => /"(\w+)", which/.exec(f)[1]), ['Recrd', 'IN_PERIOD', 'since', 'title', 'host', 'name']);
  assert.match(questionFaults({ ...schema, types: { found_at: 'FOUND_AT' } }).join('\n'), /a lineage follows "CHILD_OF"/);
});

test('the test museum, loaded by the sync, has an answer for every question of the Worker', async () => {
  const fake = database();
  const schema = graphSchema();
  const want = projectData();
  await sync(fake.client({ schema }), want, schema, options());
  forgetRevision();
  const env = { MUSEUM: STAMP, ENVIRONMENT: 'test', HOST: 'testland.islam.museum', ALLOWED_ORIGINS: 'localhost', CACHE_SECONDS: '0', NEO4J_URI: 'neo4j+s://graph.example.test', NEO4J_USERNAME: fake.username, NEO4J_PASSWORD: fake.password, NEO4J_DATABASE: fake.database };
  const ask = async (path) => {
    const res = await handleRequest(new Request(`https://testland.islam.museum/api/graph/${path}`), env, {}, { fetch: fake.fetch, cache: null, now: () => 0 });
    assert.equal(res.status, 200, path);
    return res.json();
  };
  const health = await ask('health');
  assert.deepEqual([health.status, health.graph.records, health.graph.edges, health.graph.commit], ['ok', 52, 78, COMMIT]);
  assert.deepEqual((await ask('search?q=test+coin')).results.map((r) => r.id), ['object/test-coin']);
  const near = await ask('neighbours?id=person/test-ruler-one');
  assert.equal(near.counts.edges, want.rels.filter((r) => [r.a, r.b].includes('person/test-ruler-one')).length);
  const path = await ask('path?from=object/test-coin&to=state/test-dynasty-one');
  assert.deepEqual([path.found, path.via, path.paths[0].nodes.map((n) => n.id)], [true, 'direct', ['object/test-coin', 'person/test-ruler-one', 'state/test-dynasty-one']]);
  assert.deepEqual((await ask('lineage?id=state/test-dynasty-two&dir=back')).back[0].nodes.map((n) => n.id), ['state/test-dynasty-one']);
  assert.deepEqual((await ask('provenance?id=object/test-remains')).links.map((l) => [l.predicate, l.target.id]), [['found_at', 'place/test-ruin-delta'], ['held_by', 'holder/test-holder-one']]);
  assert.deepEqual(Object.keys(ENDPOINTS), ['search', 'neighbours', 'path', 'lineage', 'provenance'], 'a new question needs a line here');
  // Every statement of the Worker but the ones for a museum as an end of a path, the weak search and the heartbeat was sent.
  const sent = new Set(fake.calls.map((c) => c.statement));
  for (const [name, text] of Object.entries(S.STATEMENTS)) if (!['PATH_HOLDER', 'PATH_ANY', 'LINEAGE_FORWARD', 'STAMP', 'HEARTBEAT'].includes(name)) assert.ok(sent.has(text.replace(/\s+/g, ' ').trim()), name);
});

test('an error that nothing caught prints one fixed line, also past the output guard of the tools', () => {
  const sync = new URL('../../tools/graph/sync.ts', import.meta.url).href;
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  for (const body of ['setTimeout(() => { throw new Error("secret-host"); });', 'Promise.reject(new Error("secret-host"));']) {
    const r = spawnSync(process.execPath, ['--input-type=module', '-e', `import { staySilent } from ${JSON.stringify(sync)};\nstaySilent();\n${body}`], { encoding: 'utf8', env });
    assert.deepEqual([r.status, r.stdout, r.stderr], [1, '', '::error::the sync failed\n'], body);
  }
});

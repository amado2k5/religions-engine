// The HTTP client of the sync, against a stub server on this machine. No test connects to a database.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { inspect } from 'node:util';
import { test } from 'node:test';
import { GraphFailure, connect, kindOf, waitMs } from '../../tools/graph/neo4j.ts';
import { queryUrl } from '../../workers/graph/src/neo4j.js';

const SECRET = { NEO4J_USERNAME: 'user-zz9988', NEO4J_PASSWORD: 'pass-zz9988-ü', NEO4J_DATABASE: 'base-zz9988' };
const BASIC = `Basic ${Buffer.from(`${SECRET.NEO4J_USERNAME}:${SECRET.NEO4J_PASSWORD}`, 'utf8').toString('base64')}`;
const LEAK = 'could not open base-zz9988 at zz9988.graph.example.test for user-zz9988';
const OK = { status: 202, body: { data: { fields: ['id', 'n'], values: [['person/a', 1], ['person/b', 2]] } } };
const neo = (code, status = 400) => ({ status, body: { errors: [{ code, message: LEAK }] } });

/** A stub server that gives the answers in turn, and the last one for ever; null gives none. */
async function stub(t, answers, options = {}) {
  const [seen, waits] = [[], []];
  const server = createServer(async (req, res) => {
    const parts = [];
    for await (const part of req) parts.push(part);
    seen.push({ method: req.method, url: req.url, headers: req.headers, body: JSON.parse(Buffer.concat(parts).toString('utf8')) });
    const answer = answers[Math.min(seen.length, answers.length) - 1];
    if (!answer) return;
    res.writeHead(answer.status, { 'content-type': 'application/json', ...answer.headers });
    res.end(typeof answer.body === 'string' ? answer.body : JSON.stringify(answer.body));
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  t.after(() => { server.closeAllConnections(); return new Promise((done) => server.close(done)); });
  const uri = `http://127.0.0.1:${server.address().port}`;
  return { seen, waits, uri, port: server.address().port, db: connect({ ...SECRET, NEO4J_URI: uri }, { sleep: async (ms) => { waits.push(ms); }, ...options }) };
}
/** The failure of a statement. Neither its message, nor its stack, nor anything under it holds a part of the connection. */
async function failure(work, port) {
  const error = await work.then(() => assert.fail('it did not fail'), (e) => e);
  assert.ok(error instanceof GraphFailure, String(error));
  const all = `${inspect(error, { depth: 9, showHidden: true })}`;
  for (const part of ['zz9988', 'example.test', '127.0.0.1', BASIC.slice(6), ...(port ? [`:${port}`] : [])]) assert.ok(!error.message.includes(part) && !all.includes(part), `${part} in ${all}`);
  assert.equal(error.cause, undefined);
  assert.equal(kindOf(error), error.message);
  return error.message;
}

test('one POST for a statement: the address, the password in its header alone, and the parameters apart from the text', async (t) => {
  const { db, seen } = await stub(t, [OK]);
  const hostile = "x'}) DETACH DELETE n //";
  const rows = [{ id: hostile, imp: 1, lat: 1.5, list: ['a'] }];
  assert.deepEqual(await db.write('UNWIND $rows AS row\n  MERGE (n:Record {id: row.id})', { rows }), [{ id: 'person/a', n: 1 }, { id: 'person/b', n: 2 }]);
  await db.read('RETURN 1');
  assert.equal(seen.length, 2);
  const [{ method, url, headers, body }] = seen;
  assert.deepEqual([method, url], ['POST', '/db/base-zz9988/query/v2']);
  assert.deepEqual([headers.authorization, headers['content-type'], headers.accept], [BASIC, 'application/json', 'application/json']);
  assert.deepEqual(body, { statement: 'UNWIND $rows AS row MERGE (n:Record {id: row.id})', parameters: { rows }, maxExecutionTime: 120 });
  assert.ok(!body.statement.includes('DETACH'));
  assert.deepEqual(seen[1].body.parameters, {});
});

test('the address that Aura gives becomes HTTPS on the same host, as in the graph Worker', async () => {
  const asked = [];
  const fetch = async (url, init) => { asked.push([url, init.redirect]); return new Response(JSON.stringify({ data: { fields: [], values: [] } }), { status: 202 }); };
  await connect({ ...SECRET, NEO4J_URI: 'neo4j+s://zz9988.graph.example.test' }, { fetch }).read('RETURN 1');
  assert.deepEqual(asked, [['https://zz9988.graph.example.test/db/base-zz9988/query/v2', 'manual']]);
  assert.equal(asked[0][0], queryUrl('neo4j+s://zz9988.graph.example.test', SECRET.NEO4J_DATABASE));
});

test('a secret that is missing or has no form stops the run before any request, by its name alone', async () => {
  const fetch = () => assert.fail('a request was sent');
  const refused = (env) => failure((async () => connect({ ...SECRET, NEO4J_URI: 'neo4j+s://zz9988.graph.example.test', ...env }, { fetch }))());
  for (const name of ['NEO4J_URI', 'NEO4J_USERNAME', 'NEO4J_PASSWORD', 'NEO4J_DATABASE']) for (const v of ['', undefined]) assert.equal(await refused({ [name]: v }), `the secret ${name} is not set`);
  // Plain HTTP would send the password in the open.
  for (const env of [{ NEO4J_URI: 'zz9988.graph.example.test' }, { NEO4J_URI: 'http://zz9988.graph.example.test' }, { NEO4J_URI: 'neo4j+s://zz 9988' }, { NEO4J_DATABASE: '../zz9988' }]) assert.match(await refused(env), /does not have the form that Aura gives/);
});

test('HTTP 429 and 503, any 5xx and a transient error are tried again; the waits grow', async (t) => {
  for (const bad of [{ status: 429, body: '' }, { status: 503, body: LEAK }, { status: 500, body: '<html>' }, neo('Neo.TransientError.Transaction.DeadlockDetected', 200)]) {
    const { db, seen, waits } = await stub(t, [bad, bad, OK]);
    assert.equal((await db.write('X', { a: 1 })).length, 2);
    assert.deepEqual(waits, [1000, 2000]);
    assert.equal(seen.length, 3);
    assert.deepEqual(seen[2].body, seen[0].body, 'the same statement');
  }
});

test('the number of tries has an end, and the failure says its kind and the HTTP status only', async (t) => {
  for (const status of [429, 503]) {
    const { db, seen, waits, port } = await stub(t, [{ status, body: LEAK }]);
    assert.equal(await failure(db.write('X'), port), `the database reported a failure (HTTP ${status}), after 4 tries. It may be paused or starting`);
    assert.deepEqual([seen.length, waits], [4, [1, 2, 3].map(waitMs)]);
  }
});

test('a refused password, an error of the statement and an answer that is none are not tried again', async (t) => {
  for (const [answer, says] of [
    [neo('Neo.ClientError.Security.Unauthorized', 401), 'the database refused the user name or the password (HTTP 401)'],
    [{ status: 403, body: LEAK }, 'the database refused the user name or the password (HTTP 403)'],
    [neo('Neo.ClientError.Statement.SyntaxError'), 'the database reported Neo.ClientError.Statement.SyntaxError (HTTP 400)'],
    [neo('zz9988.graph.example.test'), 'the database reported a failure (HTTP 400)'],
    [{ status: 404, body: LEAK }, 'the database gave no result (HTTP 404)'],
    [{ status: 200, body: LEAK }, 'the database gave no result (HTTP 200)'],
    [{ status: 302, body: '', headers: { location: 'http://zz9988.graph.example.test/' } }, 'the database gave no result (HTTP 302)'],
  ]) {
    const { db, seen, port } = await stub(t, [answer]);
    assert.equal(await failure(db.read('X'), port), says);
    assert.equal(seen.length, 1, says);
  }
});

test('a request has a time limit, and a host that is not there is a failure without its name', async (t) => {
  const { db, seen, port } = await stub(t, [null], { timeoutMs: 60, retries: 1 });
  assert.match(await failure(db.read('X'), port), /^the database did not answer in time, after 2 tries/);
  assert.equal(seen.length, 2);
  const late = await stub(t, [null, OK], { timeoutMs: 200 });
  assert.equal((await late.db.read('X')).length, 2, 'the next try has a limit of its own');
  const gone = connect({ ...SECRET, NEO4J_URI: 'http://127.0.0.1:1' }, { retries: 0 });
  assert.match(await failure(gone.read('X')), /^the database could not be reached, after 1 tries/);
});

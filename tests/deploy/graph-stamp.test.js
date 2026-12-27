// The question "whose database is this?" before a deploy: yes or no, and never a value (decision E14).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { graphStamp, main } from '../../tools/deploy/graph-stamp.mjs';
import * as S from '../../workers/graph/src/statements.js';
import { FakeNeo4j } from '../workers/graph-fake.js';
import { SLUG } from './helpers.js';

const HOST = 'zz9988.graph.example.test';
function database(stamp) {
  const fake = new FakeNeo4j({ statements: S.STATEMENTS, lists: S, username: 'user-zz', password: 'password-zz', database: 'database-zz' });
  if (stamp !== undefined) fake.load([], { stamp });
  const env = { NEO4J_URI: `neo4j+s://${HOST}`, NEO4J_USERNAME: fake.username, NEO4J_PASSWORD: fake.password, NEO4J_DATABASE: fake.database };
  return { fake, env, ask: (more = {}) => graphStamp('christianity', { ...env, ...more }, { fetch: fake.fetch }) };
}
const quiet = ({ line }) => { for (const part of [HOST, 'zz', 'neo4j+s', 'judaism', 'museum"']) assert.ok(!line.includes(part), line); };

test('the database of this museum: yes. Of another museum: no, and the run stops', async () => {
  const own = database('christianity-museum');
  assert.deepEqual(await own.ask(), { code: 0, line: 'the graph belongs to this museum: yes' });
  assert.equal(own.fake.calls.length, 1);
  for (const stamp of ['judaism-museum', 'Christianity-Museum', 'christianity-museum-uat', '', null]) {
    const answer = await database(stamp).ask();
    assert.deepEqual(answer, { code: 1, line: '::error::the graph belongs to this museum: no' }, String(stamp));
  }
});

test('a database that cannot say whose it is: a mistake of the secrets stops the run, a rest does not', async () => {
  const empty = await database().ask();
  assert.equal(empty.code, 0);
  assert.match(empty.line, /no stamp yet/);
  for (const failure of [{ kind: 'network' }, { kind: 'timeout' }, { kind: 'status', status: 503 }]) {
    const world = database('judaism-museum');
    world.fake.failures.push(failure);
    const answer = await world.ask();
    assert.equal(answer.code, 0, failure.kind);
    assert.match(answer.line, /^::warning::.*may be paused/);
    quiet(answer);
  }
  for (const more of [{ NEO4J_URI: '' }, { NEO4J_URI: 'zz9988' }, { NEO4J_USERNAME: undefined }, { NEO4J_PASSWORD: '' }, { NEO4J_PASSWORD: 'wrong-zz' }, { NEO4J_DATABASE: '' }, { NEO4J_DATABASE: 'zz/zz' }]) {
    const answer = await database('christianity-museum').ask(more);
    assert.equal(answer.code, 1, Object.keys(more)[0]);
    assert.match(answer.line, /^::error::/);
    quiet(answer);
  }
});

test('the command takes the museum from its museum.json, and prints one line', async () => {
  const world = database(`${SLUG}-museum`);
  const lines = [];
  assert.equal(await main([], { env: world.env, log: (line) => lines.push(line), fetch: world.fake.fetch }), 0);
  assert.deepEqual(lines, ['the graph belongs to this museum: yes']);
  await assert.rejects(main(['--country', 'christianity'], { env: world.env, log: () => {}, fetch: world.fake.fetch }), /they must agree/);
});

#!/usr/bin/env node
// Asks the graph database of this run whose it is, before a deploy gives its connection to a Worker (decision E14).
//
//   node tools/deploy/graph-stamp.mjs [--country <slug>]
//
// It reads NEO4J_URI, NEO4J_USERNAME, NEO4J_PASSWORD and NEO4J_DATABASE from the environment, sends one question (the
// stamp on the node `Meta {id: 'sync'}`, which the sync of a museum writes), and compares the stamp with the slug of the
// museum in here. It prints "the graph belongs to this museum: yes" or "no", and nothing that it was given or was told:
// no address, no name, no stamp. It reads only.
//
// "No", a missing or unreadable value, and a refused password stop the run. A database that no sync has loaded yet, and one
// that rests or does not answer, cannot say whose they are: the run goes on with a warning, because a deploy must pass
// while the database is empty or paused. The graph Worker asks the same question again before every answer and every write.
import { SAYS, GraphUnavailable, connect } from '../../workers/graph/src/neo4j.js';
import { STAMP } from '../../workers/graph/src/statements.js';
import { isMain, parseArgs } from './lib/args.mjs';
import { hosting, museumOf } from './lib/environments.mjs';

const USAGE = 'usage: node tools/deploy/graph-stamp.mjs [--country <slug>]';
const ANSWER = 'the graph belongs to this museum:';
/** What stops a deploy. Everything else that the database can say is a rest, not a mistake of the secrets. */
const MISTAKES = { [SAYS.notConfigured]: 'one of the four NEO4J_ secrets is missing, or is not an address or a name that Neo4j can have', [SAYS.refused]: 'the database refused the user name or the password' };

/** { code, line }: the exit code, and the one line to print. `line` never holds a value of `env` or of the database. */
export async function graphStamp(slug, env, { fetch = globalThis.fetch } = {}) {
  const own = hosting(slug).environments.production.worker;
  let row;
  try {
    [row] = await connect(env, fetch).run(STAMP, {});
  } catch (error) {
    const said = error instanceof GraphUnavailable ? error.message : SAYS.silent;
    if (MISTAKES[said]) return { code: 1, line: `::error::The graph database could not be asked whose it is: ${MISTAKES[said]}.` };
    return { code: 0, line: '::warning::The graph database gave no answer, so it could not be asked whose it is. It may be paused. The graph Worker asks again before every answer.' };
  }
  if (row?.found !== true) return { code: 0, line: '::notice::The graph database has no stamp yet: no sync has loaded it.' };
  if (row.stamp !== own) return { code: 1, line: `::error::${ANSWER} no` };
  return { code: 0, line: `${ANSWER} yes` };
}

export async function main(argv, { env = process.env, log = console.log, fetch } = {}) {
  const { slug } = museumOf(parseArgs(argv, { values: ['country'] }).country);
  const { code, line } = await graphStamp(slug, env, { ...(fetch ? { fetch } : {}) });
  log(line);
  return code;
}

if (isMain(import.meta.url)) {
  try {
    process.exitCode = await main(process.argv.slice(2));
  } catch (error) {
    console.error(error.usage ? `${error.message}\n${USAGE}` : '::error::The graph database could not be asked whose it is.');
    process.exit(error.usage ? 2 : 1);
  }
}

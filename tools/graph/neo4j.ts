// The one door of the sync to a database, and the real one behind it: Neo4j's Query API over HTTPS
// (https://neo4j.com/docs/query-api/current/query/). One POST for each statement to `https://<host>/db/<database>/query/v2`,
// Basic authentication, and the parameters always apart from the text of the statement. It needs Node's own `fetch` and no
// package, so no code of another author runs beside the secrets. The graph Worker asks the same address, and its queryUrl
// makes it here too. The tests of the sync have a stand-in with the same functions (tests/workers/graph-fake.js).
//
// Nothing of a failure goes further than its kind and the HTTP status. The words of the database or of the network can name
// the host, the user or the database, and each is a part of a secret (docs/decisions.md, E14).
import { queryUrl } from '../../workers/graph/src/neo4j.js';

export type Row = Record<string, any>;
export interface GraphClient {
  read(text: string, params?: Record<string, unknown>): Promise<Row[]>;
  /** One statement in one transaction. It may be sent again when no answer came: every statement of the sync may run twice. */
  write(text: string, params?: Record<string, unknown>): Promise<Row[]>;
}
export type ClientOptions = {
  fetch?: typeof fetch;
  /** Tries after the first one. */
  retries?: number;
  /** The time limit of one request, in milliseconds. */
  timeoutMs?: number;
  /** The wait before a try. A test gives one that does not wait. */
  sleep?: (ms: number) => Promise<void>;
};

export const SECRETS = ['NEO4J_URI', 'NEO4J_USERNAME', 'NEO4J_PASSWORD', 'NEO4J_DATABASE'] as const;

/** A failure of the database or of the road to it. The message is a fixed sentence, with at most the code that Neo4j gives a failure and the HTTP status. */
export class GraphFailure extends Error {}

/** What may be printed of an error: the message of a GraphFailure, and of any other error nothing. */
export const kindOf = (error: unknown): string => (error instanceof GraphFailure ? error.message : 'the sync failed while it worked with the database');

/** The wait before try number `n` after the first: 1 s, 2 s, 4 s. */
export const waitMs = (n: number): number => 1000 * 2 ** (n - 1);

/** The address of the Query API, or a failure that names the secret and not its value. Plain HTTP is for a server on this machine only. */
function addressOf(env: Record<string, string | undefined>): string {
  for (const name of SECRETS) if (!env[name]?.trim()) throw new GraphFailure(`the secret ${name} is not set`);
  let url: URL | undefined;
  try { url = new URL(queryUrl(env.NEO4J_URI!.trim(), env.NEO4J_DATABASE!.trim())); } catch { /* the reason could hold the value */ }
  if (!url || (url.protocol !== 'https:' && url.hostname !== '127.0.0.1')) throw new GraphFailure('the secret NEO4J_URI or NEO4J_DATABASE does not have the form that Aura gives (neo4j+s://… and a plain name)');
  return url.href;
}

/** The real client. It sends nothing before the first statement. */
export function connect(env: Record<string, string | undefined>, o: ClientOptions = {}): GraphClient {
  const { retries = 3, timeoutMs = 120_000, sleep = (ms) => new Promise((done) => setTimeout(done, ms)) } = o;
  const url = addressOf(env);
  const authorization = `Basic ${Buffer.from(`${env.NEO4J_USERNAME!.trim()}:${env.NEO4J_PASSWORD!}`, 'utf8').toString('base64')}`;

  /** One request. `again` says that another try may help. */
  const once = async (body: string): Promise<{ rows: Row[] } | { says: string; again: boolean }> => {
    let status: number;
    let text: string;
    try {
      // A redirect is not followed: the statement and the password are for one host.
      const res = await (o.fetch ?? fetch)(url, { method: 'POST', body, redirect: 'manual', headers: { authorization, 'content-type': 'application/json', accept: 'application/json' }, signal: AbortSignal.timeout(timeoutMs) });
      status = res.status;
      text = await res.text();
    } catch (error) {
      return { says: (error as { name?: unknown } | null)?.name === 'TimeoutError' ? 'the database did not answer in time' : 'the database could not be reached', again: true };
    }
    if (status === 401 || status === 403) return { says: `the database refused the user name or the password (HTTP ${status})`, again: false };
    let json: { data?: { fields?: string[]; values?: unknown[][] }; errors?: { code?: unknown }[] } | null = null;
    try { json = JSON.parse(text); } catch { /* no JSON is no result */ }
    const failed = json?.errors?.[0];
    if (failed || status === 429 || status >= 500) {
      const code = String(failed?.code ?? '');
      // The codes of Neo4j are a closed list of words with this form. Anything else is not repeated.
      const known = /^Neo\.(?:ClientError|TransientError|DatabaseError)\.[A-Za-z]{1,40}\.[A-Za-z]{1,60}$/.test(code);
      return { says: `the database reported ${known ? code : 'a failure'} (HTTP ${status})`, again: status === 429 || status >= 500 || code.startsWith('Neo.TransientError.') };
    }
    if (status < 200 || status > 299 || !json?.data) return { says: `the database gave no result (HTTP ${status})`, again: false };
    const { fields = [], values = [] } = json.data;
    return { rows: values.map((v) => Object.fromEntries(fields.map((f, i) => [f, v[i]]))) };
  };

  const run = async (text: string, parameters: Record<string, unknown> = {}): Promise<Row[]> => {
    // The database stops a statement when nobody waits for it any more, so that a second try does not meet the first.
    const body = JSON.stringify({ statement: text.replace(/\s+/g, ' ').trim(), parameters, maxExecutionTime: Math.max(1, Math.floor(timeoutMs / 1000)) });
    for (let n = 0; ; n++) {
      if (n) await sleep(waitMs(n));
      const answer = await once(body);
      if ('rows' in answer) return answer.rows;
      if (!answer.again) throw new GraphFailure(answer.says);
      if (n >= retries) throw new GraphFailure(`${answer.says}, after ${n + 1} tries. It may be paused or starting`);
    }
  };
  return { read: run, write: run };
}

// The graph query service without its entry point: how a request is answered and how the heartbeat is written.
// index.js is the entry module of the Worker and exports the handlers only, because the Workers runtime refuses an
// entry module that exports anything else (a number, a text). Everything that a test needs to import is here.
// See docs/engineering/05-graph.md.
import { ENDPOINTS, health } from './handlers.js';
import { GraphUnavailable, SAYS, assertOwn, connect } from './neo4j.js';
import { BadRequest, NotFound } from './params.js';
import { HEADERS as MCP_HEADERS, LEGACY, MODERN, answerMcp } from './mcp.js';
import { TOOLS } from './mcp-tools.js';
import { PLAIN, recordsOf } from './records.js';
import { MCP, OPEN_PREFIX, PREFIX, cacheKey, cors, endpointOf, isOpen, openCors } from './route.js';
import { HEARTBEAT, REVISION, STAMP } from './statements.js';

/** How long the synced revision is kept in memory, and how long an answer stays in the Workers cache. */
export const REVISION_MS = 60_000;
export const EDGE_SECONDS = 86_400;
/** How long a browser may keep an answer when the variable CACHE_SECONDS does not say. */
export const DEFAULT_CACHE_SECONDS = 300;
const HEALTH_SECONDS = 60;
/**
 * The page that states the terms of the records, which depend on their sources. It is on the museum's own host, the
 * variable HOST; with no HOST the answer names no page.
 */
const licenceOf = (env) => (/^[a-z0-9.-]+$/.test(env.HOST ?? '') ? `https://${env.HOST}/about/licences/` : undefined);

/** The headers of a stored answer. It carries no origin, so one stored copy serves every allowed origin. */
const storedHeaders = (extra) => ({
  'content-type': 'application/json; charset=utf-8',
  'x-content-type-options': 'nosniff',
  'x-robots-tag': 'noindex',
  'referrer-policy': 'no-referrer',
  ...extra,
});
/** The headers of an answer on its way out: the answer differs by origin, because the CORS header does. */
const baseHeaders = (extra) => storedHeaders({ vary: 'Origin', ...extra });
const json = (status, body, headers) => new Response(JSON.stringify(body), { status, headers: baseHeaders(headers) });

function failure(e, corsHeaders) {
  const known = e instanceof BadRequest || e instanceof NotFound || e instanceof GraphUnavailable;
  const status = known ? e.status : 500;
  // An unknown failure gets a fixed text. What the database said never goes on to a visitor.
  const error = { status, message: known ? e.message : 'The graph service failed.', ...(e?.param && known ? { param: e.param } : {}) };
  return json(status, { error }, { ...corsHeaders, 'cache-control': 'no-store', ...(status === 503 ? { 'retry-after': '120' } : {}) });
}

function cacheSeconds(env) {
  const n = Number(env.CACHE_SECONDS ?? DEFAULT_CACHE_SECONDS);
  return Number.isFinite(n) && n >= 0 ? Math.min(Math.floor(n), EDGE_SECONDS) : DEFAULT_CACHE_SECONDS;
}

// ---------- the synced revision, kept in memory for a minute ----------

let memo = { at: 0, key: '', graph: null };
/** For tests: forget the revision. */
export function forgetRevision() {
  memo = { at: 0, key: '', graph: null };
}

/**
 * Reads the stamp from the database now, and keeps it. While a sync changes the rows, a part of them is old and a part is
 * new: nothing is answered, and nothing that is kept may hide it.
 */
async function readGraph(env, deps, key) {
  const [row] = await connect(env, deps.fetch).run(REVISION, {});
  assertOwn(row, env);
  if (row?.loading) throw new GraphUnavailable(SAYS.loading);
  if (!row?.rev) throw new GraphUnavailable('The graph database is empty: no sync has run yet.');
  memo = { at: deps.now(), key, graph: { rev: String(row.rev), commit: row.commit ?? null, at: row.at ?? null } };
  return memo.graph;
}
const memoKey = (env) => `${env.MUSEUM ?? ''}|${env.ENVIRONMENT ?? ''}|${env.NEO4J_DATABASE ?? ''}`;

/**
 * What the database stands for: `{rev, commit, at}` of the last sync, read from the Meta node at most once a
 * minute in one isolate. If the database does not answer and an older value is known, the older value is used for
 * one more minute, so answers that are already cached are still served.
 */
async function graphOf(env, deps) {
  const now = deps.now();
  const key = memoKey(env);
  if (memo.graph && memo.key === key && now - memo.at < REVISION_MS) return memo.graph;
  try {
    await readGraph(env, deps, key);
  } catch (e) {
    // The database of another museum is no outage, and neither is a load: nothing that is kept may hide it.
    if (e?.message === SAYS.otherStamp || e?.message === SAYS.loading) forgetRevision();
    if (!(memo.graph && memo.key === key)) throw e;
    memo = { ...memo, at: now };
  }
  return memo.graph;
}

// ---------- the front door ----------

function index(env, origin, open) {
  const base = `${origin}${open ? OPEN_PREFIX : PREFIX}`;
  return {
    service: 'graph',
    environment: env.ENVIRONMENT ?? 'production',
    about: 'Fixed questions over the graph of the museum. Every answer is JSON. The records are in git; this is a read copy.',
    endpoints: {
      health: `${base}/health`,
      ...Object.fromEntries(Object.entries(ENDPOINTS).map(([name, e]) => [name, `${base}/${e.template}`])),
    },
    parameters: 'The addresses are URI templates (RFC 6570). An id is the class and the slug of a record, as in its page address.',
    ...(open ? {
      mcp: { url: `${base}/${MCP}`, transport: 'streamable-http', protocolVersions: [...MODERN, ...LEGACY], tools: TOOLS.map((t) => t.name) },
      openapi: `${origin}/openapi/v1.json`, records: `${origin}/api/v1/index.json`,
    } : {}),
    licence: licenceOf(env),
  };
}

/**
 * The MCP server. A tool puts its question through handleRequest itself, as a request with no origin and no address: so it meets the same checks, the same cache and
 * the same guard of the database as every other question, and it is counted once, here.
 */
async function mcp(request, env, ctx, deps, headers) {
  const ask = async (name, params) => {
    const res = await handleRequest(new Request(`https://graph.invalid${PREFIX}/${name}?${new URLSearchParams(params)}`), env, ctx, deps);
    const body = await res.json();
    if (res.status === 200) return body;
    const { message, param } = body.error;
    throw res.status === 400 ? new BadRequest(message, param) : res.status === 404 ? new NotFound(message) : new GraphUnavailable(message, res.status);
  };
  const out = await answerMcp(request, { env, ask, records: recordsOf(env), limited: () => limited(request, env), callMs: deps.callMs });
  const all = { ...headers, 'cache-control': 'no-store', ...(out.headers ?? {}) };
  return out.body ? json(out.status, out.body, all) : new Response(null, { status: out.status, headers: baseHeaders(all) });
}

/** The optional guard: requests that were not answered from the cache, counted for each address by Cloudflare. */
async function limited(request, env) {
  if (!env.RATE_LIMITER?.limit) return false;
  const address = request.headers.get('cf-connecting-ip');
  if (!address) return false;
  try { return !(await env.RATE_LIMITER.limit({ key: address })).success; } catch { return false; }
}

/**
 * @param {Request} request
 * @param {Record<string, any>} env
 * @param {{waitUntil?: (p: Promise<unknown>) => void}} [ctx]
 * @param {{fetch?: typeof fetch, now?: () => number, cache?: {match: Function, put: Function} | null}} [deps]
 */
export async function handleRequest(request, env, ctx, deps = {}) {
  const d = {
    fetch: deps.fetch ?? ((url, init) => fetch(url, init)),
    now: deps.now ?? Date.now,
    cache: deps.cache !== undefined ? deps.cache : (typeof caches !== 'undefined' && caches.default ? caches.default : null),
  };
  const url = new URL(request.url);
  const open = isOpen(url.pathname);
  const name = endpointOf(url.pathname);
  const access = open ? { ok: true, headers: name === MCP ? openCors('POST, OPTIONS', MCP_HEADERS) : openCors('GET, HEAD, OPTIONS') } : cors(request.headers.get('origin'), env.ALLOWED_ORIGINS);
  if (!access.ok) return json(403, { error: { status: 403, message: 'This service answers the pages of the museum only.' } }, { 'cache-control': 'no-store' });
  if (open && name === MCP) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: access.headers });
    try { return await mcp(request, env, ctx, deps, access.headers); } catch (e) { return failure(e, access.headers); }
  }
  if (name === null || (name !== '' && name !== 'health' && !Object.hasOwn(ENDPOINTS, name))) {
    return json(404, { error: { status: 404, message: `There is no such endpoint. See ${open ? OPEN_PREFIX : PREFIX}/.` } }, { ...access.headers, 'cache-control': 'no-store' });
  }
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...access.headers, vary: 'Origin' } });
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return json(405, { error: { status: 405, message: 'Use GET.' } }, { ...access.headers, allow: 'GET, HEAD, OPTIONS', 'cache-control': 'no-store' });
  }
  const finish = (res) => (request.method === 'HEAD' ? new Response(null, { status: res.status, headers: res.headers }) : res);
  const seconds = cacheSeconds(env);
  const browser = seconds ? `public, max-age=${seconds}` : 'no-store';

  const tooMany = () => json(429, { error: { status: 429, message: 'Too many requests. Wait a minute.' } }, { ...access.headers, 'retry-after': '60', 'cache-control': 'no-store' });

  try {
    if (name === '') return finish(json(200, index(env, url.origin, open), { ...access.headers, 'cache-control': 'public, max-age=3600' }));
    if (name === 'health') {
      if (await limited(request, env)) return tooMany();
      return finish(json(200, await health(connect(env, d.fetch), env), { ...access.headers, 'cache-control': `public, max-age=${HEALTH_SECONDS}` }));
    }

    // 1. Check the question. A bad one stops here and never gets to the database.
    const endpoint = ENDPOINTS[name];
    const query = endpoint.parse(Object.fromEntries(url.searchParams));

    // A sync that ends between the two readings of the stamp gives the question a second try, on the new revision.
    for (let tries = 0; tries < 2; tries++) {
      // 2. An answer to the same question about the same revision may be in the cache.
      const graph = await graphOf(env, d);
      const key = new Request(cacheKey(env.MUSEUM ?? 'museum', env.ENVIRONMENT ?? 'production', graph.rev, name, query));
      if (d.cache) {
        const hit = await d.cache.match(key);
        if (hit) {
          const headers = new Headers(hit.headers);
          for (const [k, v] of Object.entries({ ...access.headers, vary: 'Origin', 'cache-control': browser, 'x-graph-cache': 'hit' })) headers.set(k, v);
          return finish(new Response(hit.body, { status: 200, headers }));
        }
      }
      if (!tries && await limited(request, env)) return tooMany();

      // 3. Ask the database, with constant statements. "Not found" is an answer too, and waits for step 4 like the others.
      const answer = await endpoint.run(query, { db: connect(env, d.fetch) }).then((value) => ({ value }), (error) => { if (error instanceof NotFound) return { error }; throw error; });

      // 4. The revision may have been in memory. Read the stamp again: an answer counts only when no sync touched the rows meanwhile.
      const now = await readGraph(env, d, memoKey(env)).catch((e) => { forgetRevision(); throw e; });
      if (now.rev !== graph.rev) continue;
      if (answer.error) throw answer.error;
      const text = JSON.stringify({ endpoint: name, query, graph: now, ...answer.value, notice: PLAIN, licence: licenceOf(env) });
      // The stored copy carries no origin, and it may stay for a day: its key holds the revision.
      if (d.cache && seconds) {
        const stored = new Response(text, { status: 200, headers: storedHeaders({ 'cache-control': `public, max-age=${EDGE_SECONDS}` }) });
        const put = Promise.resolve(d.cache.put(key, stored)).catch(() => {});
        if (ctx?.waitUntil) ctx.waitUntil(put); else await put;
      }
      return finish(new Response(text, { status: 200, headers: baseHeaders({ ...access.headers, 'cache-control': browser, 'x-graph-cache': 'miss' }) }));
    }
    throw new GraphUnavailable(SAYS.loading);
  } catch (e) {
    return failure(e, access.headers);
  }
}

/**
 * The daily write that keeps the instance active. Returns what happened; it never throws.
 *
 * It writes only into this museum's database. The stamp of the last sync is read first: a database that the sync of
 * another museum stamped gets no mark. The stamp of this museum is its name, the variable MUSEUM (`<slug>-museum`, the
 * name of the site Worker of production, which wrangler-config.mjs writes and the sync stamps). A database with no stamp yet, before the
 * first sync, is allowed: the instance must stay awake until the first load.
 */
export async function heartbeat(env, deps = {}) {
  try {
    const db = connect(env, deps.fetch ?? ((url, init) => fetch(url, init)));
    const [meta] = await db.run(STAMP, {});
    assertOwn(meta, env);
    const at = new Date((deps.now ?? Date.now)()).toISOString();
    const [row] = await db.run(HEARTBEAT, { at });
    return { ok: true, at: row?.at ?? null };
  } catch (e) {
    return { ok: false, error: e instanceof GraphUnavailable ? e.message : 'The heartbeat failed.' };
  }
}

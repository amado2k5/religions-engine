// How the host of a museum answers one request. Which museum it is, the variables PREFIX and HOST say. The Worker's entry (index.js) exports nothing but this
// handler, because the Workers runtime takes every export of the entry file for a handler. The rules are pure
// functions in route.js; this file reads the bucket and the edge cache.
//
// What this file promises, and tests/workers/site-worker.test.js reads this source and fails if one is broken:
//   1. Nothing is written to a log: no logging call of any kind.
//   2. No cookie is set and none is read. Of a request, only the method, the address and three caching headers
//      (If-None-Match, Range, If-Range) are looked at: never an IP address, a browser name or a referring page.
//   3. No state is kept about a visitor. What is remembered between requests is about the museum only: the redirect
//      table, the page for an address that is not there, and the size of files that are read in parts.
//   4. The only bindings are the bucket (SITE_BUCKET) and the graph service (GRAPH).
import {
  API_LINK, MCP_PATH, NO_CACHE, NO_STORE, OPEN_CORS, REDIRECT_CACHE, ROBOTS_DISALLOW_TEXT, ROBOTS_NOINDEX, cachePolicy, contentType, etagMatches,
  hostProblem, indexNowKey, indexingAllowed, fromPack, isOpenPath, layout, packOf, parseRange, parseRedirects, recordAsked, redirectFor, resolve, securityHeaders,
} from './route.js';

const TEXT = 'text/plain; charset=utf-8';
const HTML = 'text/html; charset=utf-8';
const JSON_TYPE = 'application/json; charset=utf-8';

/** How long one running copy of the Worker trusts what it remembers. A new redirect table is live within this time. */
export const MEMORY_MS = 60_000;
/** After a read that failed, how long before the next try. Not every request asks the bucket again. */
export const RETRY_MS = 5_000;
/** The edge keeps no copy of a larger file: it is streamed from the bucket each time. */
export const EDGE_MAX_BYTES = 32 * 1024 * 1024;
/** How many file sizes are remembered at most. */
export const SIZES_MAX = 2_000;
/**
 * Every copy this Worker gives the edge to keep carries this header, with the key of the object it is a copy of.
 * A copy without it is not this Worker's and is never used. The cache is the zone's, and the zone has a wildcard
 * record: before the first deploy its cache can hold, for this host's own addresses, the answer of another origin
 * (measured at the first museum of the zone; docs/engineering/04-hosting-and-deploy.md, "What the zone does").
 */
export const EDGE_MARK = 'x-museum-object';
/**
 * The time at which a copy was made, in milliseconds. The Worker judges the age of a copy by it, because the edge of
 * this zone does not keep to the max-age of a copy: it gave old stylesheets and scripts for more than 50 minutes after
 * a deploy, not for five (measured on this zone; Egypt D358).
 */
export const EDGE_TIME = 'x-museum-kept';

// One Worker answers for several museums, and their requests overlap. So each museum has a memory of its own, by its folder:
// with one memory for all, a table that was being read for one museum could be kept for the next one that asks.
const memories = new Map();
const memoryOf = (prefix) => {
  if (!memories.has(prefix)) memories.set(prefix, { redirects: { at: 0, map: null, read: false }, notFoundPage: { at: 0, bytes: null, read: false }, sizes: new Map() });
  return memories.get(prefix);
};

/** For tests and for the local server: forget everything remembered between requests. */
export function forget() {
  memories.clear();
}

/** The table of former addresses. A table already in hand is never replaced by a damaged one. */
async function redirectTable(mem, bucket, at, now) {
  if (mem.redirects.read && now - mem.redirects.at < MEMORY_MS) return mem.redirects.map;
  try {
    const object = await bucket.get(at.redirects);
    // No table in the bucket means no former address. A table that cannot be parsed keeps the one before it.
    const map = object ? parseRedirects(await object.text()) : new Map();
    mem.redirects = map ? { at: now, map, read: true } : { ...mem.redirects, at: now - MEMORY_MS + RETRY_MS, read: true };
  } catch {
    mem.redirects = { ...mem.redirects, at: now - MEMORY_MS + RETRY_MS, read: true };
  }
  return mem.redirects.map;
}

/** The built page for an address that is not there, or null when the build has none. */
async function notFoundBytes(mem, bucket, at, now) {
  if (mem.notFoundPage.read && now - mem.notFoundPage.at < MEMORY_MS) return mem.notFoundPage.bytes;
  try {
    const object = await bucket.get(at.notFound);
    mem.notFoundPage = { at: now, bytes: object ? await object.arrayBuffer() : null, read: true };
  } catch {
    mem.notFoundPage = { ...mem.notFoundPage, at: now - MEMORY_MS + RETRY_MS, read: true };
  }
  return mem.notFoundPage.bytes;
}

/**
 * The size and the ETag of a file that is read in parts. A map view asks for many parts of one tile archive, so
 * the answer is remembered for a short time: one read of the bucket for each part, not two.
 */
async function sizeOf({ sizes }, bucket, key, now) {
  const known = sizes.get(key);
  if (known && now - known.at < MEMORY_MS) return known;
  const object = await bucket.head(key);
  if (!object) {
    sizes.delete(key);
    return null;
  }
  if (sizes.size >= SIZES_MAX) sizes.delete(sizes.keys().next().value);
  const entry = { at: now, size: object.size, etag: object.httpEtag };
  sizes.set(key, entry);
  return entry;
}

/** Cloudflare's edge cache, or null where there is none (the local server, the unit tests). */
const edgeCache = () => globalThis.caches?.default ?? null;

async function handle(request, env, ctx) {
  const head = request.method === 'HEAD';
  const open = indexingAllowed(env);
  const path = new URL(request.url).pathname;
  // The files of the open API may be read by a page of any origin. They and every page say where the API is described.
  const shared = isOpenPath(path);
  // Only the exact word "open" says that this museum has the open API and the MCP server (docs/decisions.md, S71).
  const api = env.API === 'open';
  const respond = (body, status, headers = {}) => {
    const html = (headers['content-type'] ?? '').startsWith('text/html');
    return new Response(head || status === 304 ? null : body, { status, headers: { ...headers, ...(api && (html || shared) ? { link: API_LINK } : {}), ...(shared ? OPEN_CORS : {}), ...securityHeaders({ open, html }) } });
  };
  // A Worker that does not know its museum, or was given the folder of another one, serves nothing at all.
  const problem = hostProblem(env);
  if (problem) return new Response(head ? null : `This museum is not set up: ${problem}.\n`, { status: 500, headers: { 'content-type': TEXT, 'cache-control': NO_STORE, ...securityHeaders() } });
  const at = layout(env.PREFIX);
  const mem = memoryOf(at.prefix);
  // The question of a browser before it reads a file of the open API from another origin.
  if (request.method === 'OPTIONS' && shared) return respond(null, 204);
  // Anything that is not a read is refused before the bucket is touched. Below /v1/graph the graph Worker answers OPTIONS, and the MCP server takes a POST.
  const passes = api && (request.method === 'OPTIONS' ? /^\/v1\/graph(?:\/|$)/.test(path) : request.method === 'POST' && path === MCP_PATH);
  if (request.method !== 'GET' && !head && !passes) return respond('Method not allowed\n', 405, { allow: 'GET, HEAD', 'content-type': TEXT, 'cache-control': NO_STORE });

  const bucket = env.SITE_BUCKET;
  const url = new URL(request.url);
  const now = Date.now();

  // While search engines are kept out, robots.txt is the host's own, whatever the bucket holds.
  if (!open && path === '/robots.txt') return respond(ROBOTS_DISALLOW_TEXT, 200, { 'content-type': TEXT, 'cache-control': NO_CACHE });
  // The IndexNow key file proves that whoever announces pages of this host also runs it. With no key set, the
  // address is like any other that is not there.
  const key = indexNowKey(env);
  if (key && path === `/${key}.txt`) return respond(key, 200, { 'content-type': TEXT, 'cache-control': NO_CACHE });

  const redirect = (location) => respond(null, 301, { location: `${location}${url.search}`, 'cache-control': REDIRECT_CACHE });
  // What is not there is the built 404 page, with status 404: never a page that says "found".
  const notFound = async () => {
    const page = await notFoundBytes(mem, bucket, at, now);
    return respond(page ?? 'Not found\n', 404, { 'content-type': page ? HTML : TEXT, 'cache-control': NO_STORE });
  };
  // A former address of a record goes to the record's address of today; anything else is not there.
  const movedOrMissing = async () => {
    const location = redirectFor(await redirectTable(mem, bucket, at, now), path);
    return location ? redirect(location) : notFound();
  };

  const target = resolve(path, at);
  // The open name of the graph service exists only where the museum has the open API.
  if (target.type === 'graph' && !api && path.startsWith('/v1/')) return movedOrMissing();
  if (target.type === 'graph') {
    // The graph service is a second Worker. Every page is complete without it.
    if (typeof env.GRAPH?.fetch !== 'function') {
      return respond('{"error":"graph_unavailable","message":"The graph service is not connected."}\n', 503, { 'content-type': JSON_TYPE, 'cache-control': NO_STORE, 'retry-after': '300', ...(path.startsWith('/v1/') ? { 'access-control-allow-origin': '*' } : {}) });
    }
    const answer = await env.GRAPH.fetch(request);
    if (open) return answer;
    // A closed environment is closed everywhere, the graph's answers included.
    const closed = new Response(answer.body, answer);
    closed.headers.set('x-robots-tag', ROBOTS_NOINDEX);
    return closed;
  }
  if (target.type === 'redirect') return redirect(target.location);
  if (target.type === 'missing') return notFound();
  if (target.type === 'folder') return (await bucket.head(target.key)) ? redirect(target.location) : movedOrMissing();

  const policy = cachePolicy(target.kind);
  const base = { 'content-type': contentType(target.key), 'cache-control': policy.cacheControl };
  if (policy.ranges) base['accept-ranges'] = 'bytes';
  const ifNoneMatch = request.headers.get('if-none-match');
  const rangeHeader = policy.ranges ? request.headers.get('range') : null;

  // One part of a file (a map tile out of its archive, a stretch of a recording).
  if (rangeHeader && !head) {
    const whole = await sizeOf(mem, bucket, target.key, now);
    if (!whole) return notFound();
    const headers = { ...base, etag: whole.etag };
    // If-Range: the part is wanted only if the file is still the one the reader began with.
    const ifRange = request.headers.get('if-range');
    const range = ifRange && !etagMatches(ifRange, whole.etag) ? null : parseRange(rangeHeader, whole.size);
    if (range === 'invalid') return respond(null, 416, { ...headers, 'content-range': `bytes */${whole.size}` });
    if (range) {
      const part = await bucket.get(target.key, { range });
      if (!part) {
        mem.sizes.delete(target.key);
        return notFound();
      }
      return respond(part.body, 206, { ...headers, 'content-range': `bytes ${range.offset}-${range.offset + range.length - 1}/${whole.size}`, 'content-length': String(range.length) });
    }
  }

  // The edge answers a whole file for a short time without a read of the bucket. Its copy is keyed by the host and
  // the path, never by the query string: "?room=1" is the same page.
  const edge = policy.edgeSeconds > 0 && !head ? edgeCache() : null;
  const edgeKey = edge ? new Request(`${url.origin}${path}`) : null;
  if (edge) {
    const found = await edge.match(edgeKey);
    const own = found && found.status === 200 && found.headers.get(EDGE_MARK) === target.key;
    // A copy with no time counts as made in 1970: it is too old for every kind of file.
    const kept = own && now - Number(found.headers.get(EDGE_TIME)) < policy.edgeSeconds * 1000 ? found : null;
    // A copy that is not this Worker's own, or is too old, is left unread; the copy made below takes its place.
    if (found && !kept) await found.body?.cancel();
    if (kept) {
      const etag = kept.headers.get('etag');
      const headers = etag ? { ...base, etag } : base;
      if (etagMatches(ifNoneMatch, etag)) {
        await kept.body?.cancel();
        return respond(null, 304, headers);
      }
      return respond(kept.body, 200, headers);
    }
  }

  // Only a page has former addresses. A picture or a tile archive that is not there is simply not there.
  const absent = async () => {
    if (policy.ranges) return notFound();
    // A record of a large museum lies in a pack. The ETag is that of the pack: a change of a neighbour costs one more download and is never wrong.
    const id = recordAsked(path);
    const pack = id && await bucket.get(`${at.site}${packOf(id)}`);
    const text = pack ? fromPack(await pack.text(), id) : null;
    if (text === null) return movedOrMissing();
    const headers = { ...base, etag: pack.httpEtag };
    return etagMatches(ifNoneMatch, pack.httpEtag) ? respond(null, 304, headers) : respond(`${text}\n`, 200, headers);
  };

  // HEAD, and a browser that asks only whether its copy changed where there is no edge: answer from the file's
  // label, not its bytes.
  if (head || (ifNoneMatch && !edge)) {
    const label = await bucket.head(target.key);
    if (!label) return absent();
    const headers = { ...base, etag: label.httpEtag };
    if (etagMatches(ifNoneMatch, label.httpEtag)) return respond(null, 304, headers);
    if (head) return respond(null, 200, { ...headers, 'content-length': String(label.size) });
  }

  const object = await bucket.get(target.key);
  if (!object) return absent();
  const headers = { ...base, etag: object.httpEtag };
  let body = object.body;
  if (edge && object.size <= EDGE_MAX_BYTES) {
    const [mine, kept] = object.body.tee();
    body = mine;
    const copy = new Response(kept, { headers: { 'content-type': base['content-type'], etag: object.httpEtag, 'cache-control': `public, max-age=${policy.edgeSeconds}`, [EDGE_MARK]: target.key, [EDGE_TIME]: String(now) } });
    // A copy that cannot be kept changes nothing for the visitor.
    const keeping = edge.put(edgeKey, copy).catch(() => {});
    ctx?.waitUntil?.(keeping);
  }
  // The edge had no copy and the browser has one: the edge takes its copy (so the next reader costs no read of the
  // bucket), and the browser is told that its own is still good.
  if (etagMatches(ifNoneMatch, object.httpEtag)) {
    await body.cancel();
    return respond(null, 304, headers);
  }
  return respond(body, 200, headers);
}

/** The answer to a request. It never throws: when the bucket cannot be read, it says so with status 503. */
export async function answer(request, env, ctx) {
  try {
    return await handle(request, env, ctx);
  } catch {
    // The bucket could not be read. Say so plainly and ask the reader to come back; never a page that says "found".
    return new Response(request.method === 'HEAD' ? null : 'The museum cannot be read at this moment. Please try again.\n', {
      status: 503,
      headers: { 'content-type': TEXT, 'cache-control': NO_STORE, 'retry-after': '30', ...securityHeaders({ open: indexingAllowed(env) }) },
    });
  }
}

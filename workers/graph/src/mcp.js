// The Model Context Protocol server of the museum: POST /v1/graph/mcp (docs/engineering/05-graph.md, section 10). Its protocol is that of the server of
// islam.museum, so that a client of the one works with the other: Streamable HTTP without a session and without a stream, one JSON-RPC message for each POST, one JSON object in
// answer. Revision 2026-07-28 names its version in every message and mirrors it in headers; the revisions before it open with `initialize`, which is only an answer here:
// nothing is kept between two requests.
//
// It is open to anyone, so: a body has at most 64 KB, a list of messages is refused, a call has 25 seconds, and calls are counted for each address like the
// questions to the graph. No message of an error repeats what was sent.
import { GraphUnavailable } from './neo4j.js';
import { LISTED, NOTICE, TOOLS } from './mcp-tools.js';
import { BadRequest, NotFound } from './params.js';

export const MODERN = Object.freeze(['2026-07-28']);
/** Not 2025-03-26: that revision says that an implementation "MUST support receiving JSON-RPC batches", and this server refuses a list of messages. The next one took batches out. */
export const LEGACY = Object.freeze(['2025-11-25', '2025-06-18']);
const SUPPORTED = Object.freeze([...MODERN, ...LEGACY]);
export const BODY_MAX = 64 * 1024;
export const CALL_MS = 25_000;
export const HEADERS = 'content-type, accept, mcp-protocol-version, mcp-method, mcp-name';

const CODE = Object.freeze({ parse: -32700, invalid: -32600, method: -32601, params: -32602, busy: -32000, header: -32020, version: -32022 });
const VERSION_KEY = 'io.modelcontextprotocol/protocolVersion';

export const INSTRUCTIONS = [
  'This is the server of one museum of the islam.museum family. Its tools read the records of the museum and the graph that ties them; they write nothing and generate no text.',
  'Records are named by id, class/slug. Call find_entity first when you only have a name, and get_record for everything about one record.',
  'Every answer names the page of a record, its sources and its terms. Cite the sources and the page. The terms differ from record to record, and each picture has its own licence and credit.',
  'Say the doubt with the fact: "cert", "note" and "qualifiers" of a tie say how sure it is, "start_precision" and "end_precision" of a record how exact its years are ("circa", "century"), and "start_note" and "end_note" what the source adds ("before", "at the latest").',
  'A tie between two traditions has a "basis": "told" is what the tradition itself tells, "evidence" is what a source shows. Never repeat a told tie as a proven one, and give no tradition a rank.',
  'The cards of the graph show plain years and points without any of this. It stands in "records" of the same answer. For the ids in "records_missing" and "ties_missing" it is not in the answer: ask get_record before you state their years, sources or terms.',
  'A tie or a record that is missing is not recorded yet; do not infer that there was none. Where a record tells several accounts, the museum gives no verdict: add none in its name.',
  NOTICE,
].join(' ');

const host = (env) => (/^[a-z0-9.-]+$/.test(env.HOST ?? '') ? `https://${env.HOST}` : undefined);
const serverInfo = (env) => ({ name: env.MUSEUM ?? 'museum', title: 'Museum records and graph', version: '1.0.0', ...(host(env) ? { websiteUrl: `${host(env)}/about/api/` } : {}) });
const fail = (status, id, code, message, more = {}) => ({ status, body: { jsonrpc: '2.0', id: id ?? null, error: { code, message, ...(more.data ? { data: more.data } : {}) } }, ...(more.headers ? { headers: more.headers } : {}) });

/** The body as text, or null when it is larger than allowed. It is read piece by piece, so that a false Content-Length helps nobody. */
async function bodyOf(request) {
  if (Number(request.headers.get('content-length') ?? 0) > BODY_MAX) { await request.body?.cancel(); return null; }
  if (!request.body) return '';
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let text = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    size += value.byteLength;
    if (size > BODY_MAX) { await reader.cancel(); return null; }
    text += decoder.decode(value, { stream: true });
  }
}

/** `=?base64?…?=`: how a header carries a name that is not plain ASCII. */
function headerValue(v) {
  const m = /^=\?base64\?([A-Za-z0-9+/=]*)\?=$/.exec(v ?? '');
  if (!m) return v;
  try { return new TextDecoder().decode(Uint8Array.from(atob(m[1]), (c) => c.charCodeAt(0))); } catch { return v; }
}

async function call(params, ctx) {
  const tool = TOOLS.find((t) => t.name === params.name);
  if (!tool) return { fault: 'There is no such tool. tools/list names them.' };
  const args = params.arguments ?? {};
  if (typeof args !== 'object' || Array.isArray(args)) return { fault: 'The arguments of a tool are an object.' };
  let timer;
  try {
    const late = new Promise((_, no) => { timer = setTimeout(() => no(new GraphUnavailable('The question took too long to answer.', 504)), ctx.callMs ?? CALL_MS); });
    const data = await Promise.race([tool.run(args, ctx), late]);
    return { result: { content: [{ type: 'text', text: JSON.stringify(data) }], structuredContent: data, isError: false } };
  } catch (e) {
    // A wrong argument, a record that is not there, a database that rests: a model can act on each of these, so it reads them as the answer of the tool.
    const known = e instanceof BadRequest || e instanceof NotFound || e instanceof GraphUnavailable;
    const rests = e instanceof GraphUnavailable && e.status === 503 && tool.name !== 'get_record';
    return { result: { content: [{ type: 'text', text: `${known ? e.message : 'The tool failed.'}${rests ? ' get_record answers without the graph database.' : ''}` }], isError: true } };
  } finally { clearTimeout(timer); }
}

/**
 * Answers one POST. `ctx` holds what the tools ask (mcp-tools.js), `env` of the Worker and `limited()`, which counts a call.
 * @returns {Promise<{status: number, body?: object, headers?: Record<string, string>}>}
 */
export async function answerMcp(request, ctx) {
  if (request.method !== 'POST') return fail(405, null, CODE.invalid, 'Send a POST: this server keeps no session and opens no stream.', { headers: { allow: 'POST, OPTIONS' } });
  if (!/^application\/json\s*(;|$)/i.test(request.headers.get('content-type') ?? '')) return fail(415, null, CODE.invalid, 'The body must be application/json.');
  const text = await bodyOf(request);
  if (text === null) return fail(413, null, CODE.invalid, `A message has at most ${BODY_MAX} bytes.`);
  let msg;
  try { msg = JSON.parse(text); } catch { return fail(400, null, CODE.parse, 'The body is not JSON.'); }
  const fitsId = (x) => Number.isSafeInteger(x) || (typeof x === 'string' && x.length <= 200);
  if (!msg || typeof msg !== 'object' || Array.isArray(msg) || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string' || (msg.id !== undefined && msg.id !== null && !fitsId(msg.id))
    || (msg.params !== undefined && (typeof msg.params !== 'object' || msg.params === null || Array.isArray(msg.params)))) return fail(400, null, CODE.invalid, 'Send one JSON-RPC 2.0 message for each POST, and no list of messages.');
  // A notification asks for nothing back.
  if (msg.id === undefined || msg.id === null) return { status: 202 };

  const { id, method, params = {} } = msg;
  const named = request.headers.get('mcp-protocol-version');
  const own = params._meta?.[VERSION_KEY];
  const modern = own !== undefined || (named !== null && !LEGACY.includes(named));
  const done = (result) => ({ status: 200, body: { jsonrpc: '2.0', id, result: modern ? { resultType: 'complete', ...result, _meta: { 'io.modelcontextprotocol/serverInfo': serverInfo(ctx.env) } } : result } });
  const wrong = (status, code, message, data) => fail(modern || status === 429 ? status : 200, id, code, message, { ...(data ? { data } : {}), ...(status === 429 ? { headers: { 'retry-after': '60' } } : {}) });

  if (modern) {
    if (typeof own !== 'string') return MODERN.includes(named) ? wrong(400, CODE.params, `Every message carries its protocol version in params._meta["${VERSION_KEY}"].`) : wrong(400, CODE.version, 'Unsupported protocol version', { supported: SUPPORTED });
    if (named !== own) return wrong(400, CODE.header, 'The header MCP-Protocol-Version does not match the message.');
    if (!MODERN.includes(own)) return wrong(400, CODE.version, 'Unsupported protocol version', { supported: SUPPORTED });
    if (request.headers.get('mcp-method') !== method) return wrong(400, CODE.header, 'The header Mcp-Method does not match the message.');
    if (method === 'tools/call' && headerValue(request.headers.get('mcp-name')) !== params.name) return wrong(400, CODE.header, 'The header Mcp-Name does not match the message.');
  }
  const about = { capabilities: { tools: { listChanged: false } }, instructions: INSTRUCTIONS };
  const keep = modern ? { ttlMs: 3_600_000, cacheScope: 'public' } : {};
  if (modern && method === 'server/discover') return done({ supportedVersions: SUPPORTED, ...about, ...keep });
  if (!modern && method === 'initialize') return done({ protocolVersion: LEGACY.includes(params.protocolVersion) ? params.protocolVersion : LEGACY[0], ...about, serverInfo: serverInfo(ctx.env) });
  if (!modern && method === 'ping') return done({});
  if (method === 'tools/list') return done({ tools: LISTED, ...keep });
  if (method === 'tools/call') {
    if (await ctx.limited()) return wrong(429, CODE.busy, 'Too many calls. Wait a minute.');
    const out = await call(params, ctx);
    return out.fault ? wrong(400, CODE.params, out.fault) : done(out.result);
  }
  return wrong(404, CODE.method, 'Method not found');
}

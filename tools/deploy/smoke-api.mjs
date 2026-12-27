// The part of the smoke test that asks for the open API: its files, its description, its catalogue, the ways that lead to it, and the MCP server. smoke.mjs runs
// apiChecks where the museum has the API (`api` in registry/countries.json); smoke-parts.mjs runs mcpChecks where it has a graph service too. Plain requests that write nothing.
import { createHash } from 'node:crypto';
import { API_LINK, CATALOG, OPENAPI, OPENAPI_TYPE, fromPack, packOf } from '../../workers/site/src/route.js';

const INDEX = '/api/v1/index.json';
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
const RECORD_FILE = /^\/api\/v1\/([a-z][a-z-]*\/[a-z0-9][a-z0-9-]*)\.json$/;
/** An address of the API's own answer as a path of this host: the answers name the public host, and the test may ask a server on this machine. */
const pathOf = (address) => { try { return new URL(address, 'https://host.invalid').pathname; } catch { return ''; } };

/** The files of the open API and the ways to them. Returns the checks, as [{ name, ok, detail }]. */
export async function apiChecks({ get, build = null }) {
  const checks = [];
  const check = (name, ok, detail = '') => { checks.push({ name, ok: Boolean(ok), detail: ok ? '' : String(detail) }); return Boolean(ok); };
  /** One JSON file: any origin may read it, it has its own type, and it is the one of the build. */
  const file = async (path, type = 'application/json') => {
    const response = await get(path, { headers: { origin: 'https://example.org' } });
    const bytes = new Uint8Array(await response.arrayBuffer());
    let value = null;
    try { if (response.status === 200) value = JSON.parse(Buffer.from(bytes).toString('utf8')); } catch { /* not JSON: value stays null */ }
    const kind = (response.headers.get('content-type') ?? '').split(';')[0];
    check(`the open API: ${path} answers`, value !== null && kind === type, `HTTP ${response.status}, ${kind || 'no content type'}${response.status === 200 && value === null ? ', not a JSON file' : ''}`);
    if (value === null) return null;
    check(`the open API: ${path} is open to every origin`, response.headers.get('access-control-allow-origin') === '*' && response.headers.get('set-cookie') === null, `access-control-allow-origin: ${response.headers.get('access-control-allow-origin')}`);
    if (build) {
      const id = RECORD_FILE.exec(path)?.[1];
      let same = build.files[path.slice(1)]?.h === sha256(bytes);
      // A record of a large museum comes out of a pack: then the pack must be the built one and hold these words.
      if (!same && id && build.files[packOf(id)]) {
        const pack = await (await get(`/${packOf(id)}`)).text();
        same = build.files[packOf(id)].h === sha256(Buffer.from(pack)) && fromPack(pack, id) === Buffer.from(bytes).toString('utf8').trimEnd();
      }
      check(`the open API: ${path} is the one of this build`, same, 'the live file differs from the built one');
    }
    return value;
  };

  // The ways to it: the header and the head of the home page.
  const home = await get('/');
  const html = await home.text();
  check('the open API: the Link header of a page names it', home.headers.get('link') === API_LINK, `link: ${home.headers.get('link')}`);
  const missing = ['api-catalog', 'service-desc', 'service-doc'].filter((rel) => !html.includes(`<link rel="${rel}"`));
  check('the open API: the head of a page names it', missing.length === 0, `the home page has no <link> for ${missing.join(', ')}`);

  const index = await file(INDEX);
  await file(`/${OPENAPI}`, OPENAPI_TYPE);
  const catalog = await file(`/${CATALOG}`, 'application/linkset+json');
  if (catalog) check('the open API: the catalogue leads to its description', Array.isArray(catalog.linkset) && catalog.linkset.some((l) => pathOf(l?.['service-desc']?.[0]?.href) === `/${OPENAPI}`), 'no entry of the catalogue has the description');
  // One record: the first of the first class.
  const list = index && pathOf(index.classes?.[0]?.index);
  if (index && check('the open API: its index lists the classes', /^\/api\/v1\/[a-z-]+\/index\.json$/.test(list), 'the index names no class')) {
    const rows = await file(list);
    const path = pathOf(rows?.items?.[0]?.record ?? rows?.shards?.[0]?.href ?? '');
    const id = RECORD_FILE.exec(path)?.[1];
    if (id) {
      const record = await file(path);
      if (record) check(`the open API: ${id} has its sources and its terms`, record.id === id && Array.isArray(record.sources) && typeof record.license?.page === 'string', 'the file is not a record of the API');
    } else if (rows) check(`the open API: ${list} lists its records`, path.startsWith('/api/v1/shards/'), 'the list names no record');
  }
  const options = await get(INDEX, { method: 'OPTIONS', headers: { origin: 'https://example.org', 'access-control-request-method': 'GET' } });
  await options.body?.cancel();
  check('the open API: OPTIONS is answered', options.status === 204, `HTTP ${options.status}`);
  return checks;
}

/**
 * The MCP server, as a client begins: initialize, tools/list, and one call that reads `record` from the files of the API. It needs no database, so it must work while the database rests.
 * `answers` is true when the database does: then a tool that asks it must answer too.
 */
export async function mcpChecks({ get, record, answers }) {
  const checks = [];
  const check = (name, ok, detail = '') => { checks.push({ name, ok: Boolean(ok), detail: ok ? '' : String(detail) }); return Boolean(ok); };
  const ask = async (method, params) => {
    const response = await get('/v1/graph/mcp', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, ...(params ? { params } : {}) }) });
    const text = await response.text();
    let value = null;
    try { value = JSON.parse(text); } catch { /* not JSON: value stays null */ }
    return { status: response.status, result: value?.result ?? null, said: `HTTP ${response.status}, ${value?.error?.message ?? value?.result?.content?.[0]?.text?.slice(0, 200) ?? 'not an answer of the MCP server'}` };
  };
  const hello = await ask('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'museum-smoke', version: '1' } });
  if (!check('the MCP server: initialize is answered', hello.status === 200 && typeof hello.result?.protocolVersion === 'string', hello.said)) return checks;
  const { result, said } = await ask('tools/list');
  const tools = Array.isArray(result?.tools) ? result.tools : [];
  check('the MCP server: tools/list names its tools, and each only reads', tools.length > 0 && tools.every((x) => x.annotations?.readOnlyHint === true), said);
  const read = await ask('tools/call', { name: 'get_record', arguments: { slug: record } });
  check(`the MCP server: get_record gives ${record}`, read.result?.isError === false && read.result.structuredContent?.id === record, read.said);
  if (answers) {
    const near = await ask('tools/call', { name: 'get_entity_neighborhood', arguments: { slug: record, limit: 5 } });
    check(`the MCP server: a tool that asks the graph answers for ${record}`, near.result?.isError === false, near.said);
  }
  return checks;
}

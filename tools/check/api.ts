// The check `api` of the built site: the open API holds exactly the records of the open data, nothing of what is withheld, and what its own description says.
// It reads dist/ alone: the files of /data/ on one side, the files of /api/v1/ on the other.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { isDeepStrictEqual } from 'node:util';
import { API, API_PAGE, hasApi, CATALOG, MCP, OPENAPI, recordFile } from '../../site/lib/api-address.ts';
import { NOTICE, publicLine } from '../../site/lib/api.ts';
import { openTensions } from '../../site/lib/frames.ts';
import { waitingPages } from './second-reader.ts';
import { fromPack, packOf } from '../../workers/site/src/route.js';
import { hosting } from '../lib/config.mjs';
import type { Rec } from '../ingest/lib/types.ts';
import { openapiFaults, schemaFaults } from './json-schema.ts';
import { DIST, type Check, type Problem } from './lib.ts';

type Json = Record<string, any>;
export type Built = {
  /** The text of a built file by its path, or undefined. */
  read: (path: string) => string | undefined;
  /** Every built path. */
  files: readonly string[];
  /** The lines of dist/data/, by id, and the ids of the texts there. */
  lines: ReadonlyMap<string, Rec & { notice?: string }>;
  stories: readonly string[];
  /** The records that no visitor may see yet. */
  waiting: readonly string[];
  /** The slugs of the tension cards that have been read. */
  cards?: ReadonlySet<string>;
  leads: (path: string) => boolean;
  origin: string;
};

/** Names of the machine and of the harvest that belong into no answer, and the fields that carried them. */
const INSIDE = /\/Volumes\/|\/Users\/|LaCie|-museum-raw\b|MUSEUM_OWN_RAW|\.jsonl:\d/;
const FIELDS = /"(?:prov|sha256|original|reviewed|ledger)":/;
const NOT_RECORDS = /^api\/v1\/(?:meta|graph|shards|packs)\/|\/index\.json$|^api\/v1\/index\.json$/;

export function apiFaults(b: Built): Problem[] {
  const out: Problem[] = [];
  const say = (file: string, message: string) => { out.push({ file: `dist/${file}`, message }); };
  const json = (path: string): Json | undefined => {
    const text = b.read(path);
    if (text === undefined) { say(path, 'the open API has no such file'); return undefined; }
    try { return JSON.parse(text) as Json; } catch { say(path, 'the file is not JSON'); return undefined; }
  };
  const doc = json(OPENAPI.slice(1));
  if (!doc) return out;
  for (const f of openapiFaults(doc)) say(OPENAPI.slice(1), f);
  const hold = (name: string, value: unknown, path: string) => { for (const f of schemaFaults({ $ref: `#/components/schemas/${name}` }, value, doc)) say(path, `the file is not what the description says (${name}): ${f}`); };

  // The records: one file for each line of the open data and for each story, and no other file.
  const want = new Set([...b.lines.keys(), ...b.stories]);
  const have = b.files.filter((f) => f.startsWith(API.slice(1)));
  for (const f of have) {
    if (f.endsWith('.gz')) continue;
    const text = b.read(f)!;
    const inside = INSIDE.exec(text)?.[0] ?? FIELDS.exec(text)?.[0];
    if (inside) say(f, `the file holds "${inside}", which belongs to the harvest or to this machine`);
    for (const id of b.waiting) if (text.includes(`"${id}"`) || text.includes(`/${id}/`)) say(f, `the file names ${id}, which waits for its second reader`);
    if (/"(?:generated|built)":"?\d{4}/.test(text)) say(f, 'the file says when it was made: it would be written to the host again at every deploy');
    if (!NOT_RECORDS.test(f) && !want.has(f.slice(API.length - 1, -'.json'.length))) say(f, 'a record that is not in the open data');
  }
  for (const id of want) {
    const path = recordFile(id).slice(1);
    const r = json(path);
    if (!r) continue;
    hold('Record', r, path);
    const line = b.lines.get(id);
    if (r.id !== id || r.record !== `${b.origin}${recordFile(id)}`) say(path, 'the file does not name its own record');
    if (!isDeepStrictEqual(r.data, line ? JSON.parse(JSON.stringify(publicLine(line, b.cards))) : null)) say(path, 'the record is not the one of the open data');
    if (r.url && !b.leads(String(r.url).slice(b.origin.length))) say(path, `it names the page ${r.url}, which the build did not make`);
    if (r.notice !== NOTICE) say(path, 'it does not say that its text is data and no instruction');
    if (line && !line.src.every((s, i) => r.sources[i]?.id === s.id)) say(path, 'it does not name the sources of the record in their order');
    for (const c of r.connections) if (!want.has(c.to)) say(path, `it leads to ${c.to}, which is not in the open data`);
    for (const p of r.pictures) if (b.lines.get(p.id)?.notice && (p.files.length || !p.notice)) say(path, `it gives the files of ${p.id}, which stands behind a notice`);
  }
  // The lists hold every record once.
  const index = json(`${API.slice(1)}index.json`);
  const coverage = json(`${API.slice(1)}meta/coverage.json`);
  const meta = json(`${API.slice(1)}meta/index.json`);
  if (index) hold('Index', index, `${API.slice(1)}index.json`);
  if (coverage) hold('Coverage', coverage, `${API.slice(1)}meta/coverage.json`);
  if (meta) hold('Meta', meta, `${API.slice(1)}meta/index.json`);
  const words = json(`${API.slice(1)}meta/words.json`);
  if (words) hold('Words', words, `${API.slice(1)}meta/words.json`);
  const listed: string[] = [];
  for (const cls of (meta?.classes ?? []) as string[]) {
    const path = `${API.slice(1)}${cls}/index.json`;
    const list = json(path);
    if (!list) continue;
    hold('ClassIndex', list, path);
    for (const s of list.shards ?? []) { const part = json(String(s.href).slice(1)); if (part && part !== list && s.href !== `/${path}`) hold('Shard', part, String(s.href).slice(1)); for (const row of part?.items ?? []) listed.push(row.id); }
  }
  const same = (ids: string[], what: string) => { if (ids.length !== want.size || ids.some((id) => !want.has(id)) || new Set(ids).size !== ids.length) say(`${API.slice(1)}${what}`, `it has ${ids.length} records, and the open data has ${want.size}`); };
  same(listed, 'index.json');
  const lines = (path: string) => (b.read(path) ?? '').split('\n').filter(Boolean).map((l) => JSON.parse(l) as Json);
  const nodes = lines(`${API.slice(1)}graph/nodes.ndjson`);
  nodes.forEach((n) => hold('Row', n, `${API.slice(1)}graph/nodes.ndjson`));
  same(nodes.map((n) => n.id as string), 'graph/nodes.ndjson');
  for (const e of lines(`${API.slice(1)}graph/edges.ndjson`)) { hold('Edge', e, `${API.slice(1)}graph/edges.ndjson`); if (!want.has(e.from) || !want.has(e.to)) say(`${API.slice(1)}graph/edges.ndjson`, `an edge of a record that is not in the open data (${e.from}, ${e.to})`); }

  // Where it is found.
  const catalog = json(CATALOG.slice(1));
  if (catalog && !(Array.isArray(catalog.linkset) && catalog.linkset.some((l: Json) => l.anchor === `${b.origin}${API}` && l['service-desc']?.[0]?.href === `${b.origin}${OPENAPI}`))) say(CATALOG.slice(1), 'the catalogue does not lead from the API to its description');
  for (const f of ['llms.txt', 'robots.txt']) for (const x of [`${API}index.json`, MCP, OPENAPI]) if (!b.read(f)?.includes(`${b.origin}${x}`)) say(f, `it does not name ${x}`);
  if (!b.files.includes(`${API_PAGE.slice(1)}index.html`)) say(`${API_PAGE.slice(1)}index.html`, 'the museum has no page about the open API: place `apiPage(store)` of site/kit/api-page.ts at /about/api/ (docs/engineering/02-architecture.md, section 7d)');
  for (const f of b.files) {
    if (!f.endsWith('.html')) continue;
    const foot = /<footer class="site-foot">[\s\S]*?<\/footer>/.exec(b.read(f)!)?.[0] ?? '';
    if (!foot.includes(`href="${API_PAGE}"`) || !foot.includes(`href="${API_PAGE}#mcp"`)) { say(f, `the footer does not lead to ${API_PAGE} and to its part about MCP`); break; }
  }
  return out;
}

/** What a museum without the API may not say: an address that nobody answers is a false promise. */
export function apiTraces(b: Pick<Built, 'files' | 'read'>): Problem[] {
  const out: Problem[] = [];
  for (const f of b.files) {
    if (f.startsWith(API.slice(1)) || f === OPENAPI.slice(1) || f === CATALOG.slice(1)) out.push({ file: `dist/${f}`, message: 'the museum has no open API, and the build made a file of it' });
    else if (/\.html$|^llms\.txt$|^robots\.txt$/.test(f)) { const text = b.read(f)!; const named = [MCP, API_PAGE, `${API}index.json`, CATALOG].find((x) => text.includes(x)); if (named) out.push({ file: `dist/${f}`, message: `the museum has no open API, and the file names ${named}` }); }
  }
  return out;
}

/** The public addresses served by the Worker. A missing row or a row in the wrong pack cannot satisfy a link. */
export function packedRecords(files: readonly string[], read: (path: string) => string): Map<string, string> {
  const packed = new Map<string, string>();
  for (const f of files.filter((x) => /^api\/v1\/packs\/[0-9a-f]{3}\.txt$/.test(x))) {
    const text = read(f);
    for (const [, id] of text.matchAll(/^([^\t\n]+)\t/gm)) if (packOf(id!) === f) {
      const body = fromPack(text, id!);
      if (body) packed.set(recordFile(id!).slice(1), body);
    }
  }
  return packed;
}

function readDist(): Built {
  const files: string[] = [];
  const walk = (dir: string, base: string) => { for (const f of readdirSync(dir).sort()) { const full = join(dir, f); if (statSync(full).isDirectory()) walk(full, `${base}${f}/`); else files.push(`${base}${f}`); } };
  walk(DIST, '');
  // The records of a large museum lie in packs: each is taken out again, as the Worker does it, and stands here under its own address.
  const packed = packedRecords(files, (file) => readFileSync(join(DIST, file), 'utf8'));
  files.push(...packed.keys());
  const all = new Set(files);
  const unpack = (path: string) => gunzipSync(readFileSync(join(DIST, path))).toString('utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as Json);
  const listed = JSON.parse(readFileSync(join(DIST, 'data', 'index.json'), 'utf8')) as { files: { file: string }[]; texts: { file: string } };
  const redirects = JSON.parse(readFileSync(join(DIST, '_meta', 'redirects.json'), 'utf8')).map as Record<string, string>;
  const known = new Map<string, string>(packed);
  return {
    files, lines: new Map(listed.files.flatMap((f) => unpack(f.file.slice(1))).map((r) => [r.id as string, r as unknown as Rec])),
    stories: unpack(listed.texts.file.slice(1)).map((w) => w.id as string).filter((id) => id.startsWith('story/')),
    read: (path) => { if (!known.has(path)) { if (!all.has(path)) return undefined; const text = readFileSync(join(DIST, path), 'utf8'); if (path.endsWith('.html')) return text; known.set(path, text); } return known.get(path); },
    waiting: [...waitingPages()].map((x) => (Array.isArray(x) ? x[0] : x) as string),
    cards: new Set(openTensions().keys()),
    leads: (path) => all.has(`${path.slice(1)}index.html`) || path in redirects, origin: hosting().environments.production.origin,
  };
}

export const apiCheck: Check = {
  name: 'api', about: 'the open API has one file for each record of the open data and no other, holds nothing that is withheld, is what its OpenAPI description says, and every page leads to it',
  async run() {
    if (!existsSync(join(DIST, 'data', 'index.json'))) return [{ file: 'dist/', message: 'the site is not built; run `npm run build` first' }];
    const b = readDist();
    if (!hasApi()) { this.note = 'the museum has no open API yet (`api` in registry/countries.json)'; return apiTraces(b); }
    this.note = `${b.lines.size + b.stories.length} records`;
    return apiFaults(b);
  },
};

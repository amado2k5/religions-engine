// What a museum promises its visitors, as the smoke test asks for it (smoke.mjs). The museum lists its promises in
// site/promises.json; parsePromises() below checks the file. Every part must be named: with its addresses, or with
// `false` when the museum does not have it. A part that is left out is an error, so nothing is ever passed over in
// silence, and a part that is named and does not answer makes the run red.
//
//   { "v": 1,
//     "families": { "place": "/place/" },    one page under each of these folders is asked for
//     "search": ["/search/index.json"],      the JSON files that the search page reads first
//     "atlas": { "page": "/atlas/", "index": "/atlas/index.json" },
//                                            its page, its index and its points, and a part of each tile archive
//     "media": ["picture", "sound"],         a picture of each family of media packs, and one file of each other kind
//                                            named (model, film, sound); film and sound are asked for in parts
//     "texts": { "index": "/search/text/index.json", "word": "river" },
//                                            the word is looked up in the texts as the search page does it
//     "graph": { "record": "class/slug" } }  the health of /api/graph/ and one fixed question about this record,
//                                            which must have at least one edge that the graph loads
// A missing part is a failed check, and its detail says in plain words what is missing and which workflow brings it.
// One state is not a failure: the graph Worker answers, and its database is empty or rests. The museum is complete
// without that database, and the explorer says that it rests; the deploy ends green with a warning.
import { mcpChecks } from './smoke-api.mjs';
import { createHash } from 'node:crypto';
import { createReadStream, existsSync } from 'node:fs';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { SAYS } from '../../workers/graph/src/neo4j.js';
import { IMMUTABLE, contentType, safeSegments } from '../../workers/site/src/route.js';
import { byCodeUnit } from './manifest.mjs';

/** Where the promises are, in the museum's repository. */
export const PROMISES = 'site/promises.json';
export const PARTS = Object.freeze(['families', 'search', 'atlas', 'media', 'texts', 'graph']);
/** The parts that a museum may not have: it says so with `false`. */
const MAY_BE_FALSE = Object.freeze(['atlas', 'media', 'texts', 'graph']);
export const MEDIA_KINDS = Object.freeze(['picture', 'model', 'film', 'sound']);
export const graphQuestion = (record) => `/api/graph/neighbours?id=${record}&limit=5`;
/** The code of the search page that looks a word up in the texts. The smoke test runs the page's own code. */
const SEARCH_CODE = new URL('../../site/scripts/search-text.js', import.meta.url);

/** Checks the promises of a museum and returns them. A mistake is an error that names the key. */
export function parsePromises(text, name = PROMISES) {
  const fail = (what) => {
    throw new Error(`${name}: ${what}`);
  };
  let value;
  try {
    value = JSON.parse(text);
  } catch {
    fail('the file is not JSON');
  }
  const isMap = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
  if (!isMap(value) || value.v !== 1) fail('the file must be {"v":1, …}');
  const address = (v, what) => (typeof v === 'string' && safeSegments(v) !== null ? v : fail(`${what} must be an address of the museum, such as "/place/"`));
  const folder = (v, what) => (address(v, what).endsWith('/') ? v : fail(`${what} must end with a slash`));
  for (const key of Object.keys(value)) if (!PARTS.includes(key) && !['v', 'about'].includes(key)) fail(`"${key}" is no part: the parts are ${PARTS.join(', ')}`);
  for (const part of PARTS) {
    if (!Object.hasOwn(value, part)) fail(`the part "${part}" is not named${MAY_BE_FALSE.includes(part) ? ': give its addresses, or write false if the museum does not have it' : ''}`);
    if (value[part] === false && !MAY_BE_FALSE.includes(part)) fail(`every museum has the part "${part}"`);
  }
  const { families, search, atlas, media, texts, graph } = value;
  if (!isMap(families) || Object.keys(families).length === 0) fail('"families" must name at least one family of pages and its folder');
  for (const [family, at] of Object.entries(families)) if (folder(at, `families.${family}`) === '/') fail(`families.${family} must be a folder, not the home page`);
  if (!Array.isArray(search) || search.length === 0) fail('"search" must list the files that the search page reads first');
  for (const [i, at] of search.entries()) if (!address(at, `search[${i}]`).endsWith('.json')) fail(`search[${i}] must be a .json file`);
  if (atlas !== false) {
    if (!isMap(atlas)) fail('"atlas" must be { "page", "index" } or false');
    folder(atlas.page, 'atlas.page');
    address(atlas.index, 'atlas.index');
  }
  if (media !== false && (!Array.isArray(media) || media.length === 0 || media.some((kind) => !MEDIA_KINDS.includes(kind)))) fail(`"media" must list kinds out of ${MEDIA_KINDS.join(', ')}, or be false`);
  if (texts !== false) {
    if (!isMap(texts)) fail('"texts" must be { "index", "word" } or false');
    address(texts.index, 'texts.index');
    if (typeof texts.word !== 'string' || texts.word.trim() === '') fail('texts.word must be a word that a text of the museum holds');
  }
  if (graph !== false && !(isMap(graph) && /^[a-z]+\/[a-z0-9-]{1,96}$/.test(graph.record ?? ''))) fail('"graph" must be { "record": "class/slug" } or false');
  return value;
}

/** Reads the promises of a museum. A museum without the file has not said what it promises, and the test stops. */
export async function loadPromises(file) {
  let text;
  try {
    text = await readFile(file, 'utf8');
  } catch {
    throw new Error(`${file} is not there: the museum must say what it promises its visitors (docs/engineering/04-hosting-and-deploy.md, "The smoke test")`);
  }
  return parsePromises(text, file);
}
/**
 * What the graph Worker says while its database rests or fails. The other messages of SAYS mean a wrong connection:
 * no secrets, an address of another instance, a refused login.
 */
const DATABASE_RESTS = [SAYS.silent, SAYS.resting, SAYS.error, SAYS.slow, SAYS.loading];
/** After this long without a heartbeat, something is wrong with the daily write that keeps the instance awake. */
export const HEARTBEAT_HOURS = 48;

const PMTILES_MAGIC = Buffer.from('PMTiles\x03', 'latin1');
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
const RUN_MEDIA = 'run the workflow "Media" for this environment, then this deploy again';

/** The family of a media file, from the name of its pack: "pack-0001.tar" is "pack", "av-0001.tar" is "av". */
export const familyOf = (pack) => pack.replace(/-\d+\.tar$/, '');

/**
 * The media files that the smoke test asks for, from the index: one picture of each family, one model, one film, one
 * sound. Always the same files for the same index. Returns { pictures: [{ family, k, n, h }], model, film, sound }.
 */
export async function mediaParts(dir) {
  const byKind = new Map();
  const names = (await readdir(dir)).filter((name) => /^files-[A-Za-z0-9]+\.jsonl$/.test(name)).sort(byCodeUnit);
  for (const name of names) {
    for await (const line of createInterface({ input: createReadStream(join(dir, name)), crlfDelay: Infinity })) {
      if (line.trim() === '') continue;
      const { k, h, n, p } = JSON.parse(line);
      if (typeof k !== 'string' || typeof p !== 'string' || !safeSegments(`/media/${k}`)) continue;
      const extension = k.slice(k.lastIndexOf('.'));
      const kind = extension === '.glb' ? 'model' : extension === '.mp4' ? 'film' : extension === '.m4a' ? 'sound' : `picture ${familyOf(p)}`;
      if (!byKind.has(kind)) byKind.set(kind, []);
      byKind.get(kind).push({ k, h, n });
    }
  }
  const middle = (kind) => {
    const files = (byKind.get(kind) ?? []).sort((a, b) => byCodeUnit(a.k, b.k));
    return files[Math.floor(files.length / 2)] ?? null;
  };
  const families = [...byKind.keys()].filter((kind) => kind.startsWith('picture ')).sort(byCodeUnit);
  return { pictures: families.map((kind) => ({ family: kind.slice('picture '.length), ...middle(kind) })), model: middle('model'), film: middle('film'), sound: middle('sound') };
}

/**
 * Asks for everything that `promises` names, except the families of pages (smoke.mjs asks for those with the other
 * pages). `get(path, init)` asks the host; `build` is the manifest of the build, or null; `archives` is the list of
 * the tile archives; `media` is the answer of mediaParts(); `searchCode` is the module of the search page's lookup.
 * Returns { checks, warnings }. A check with `final` has failed for good: what it asks for is not in the build, and asking again changes nothing.
 */
export async function partChecks({ promises, get, build = null, archives = [], media = null, searchCode = null, api = false, now = Date.now }) {
  const checks = [];
  const warnings = [];
  const check = (name, ok, detail = '') => {
    checks.push({ name, ok: Boolean(ok), detail: ok ? '' : String(detail) });
    return Boolean(ok);
  };
  const header = (response, name) => response.headers.get(name);
  const bytesOf = async (response) => new Uint8Array(await response.arrayBuffer());
  /** A JSON file: { status, bytes, value }, where value is null when the answer is not JSON. */
  const json = async (path) => {
    const response = await get(path);
    const bytes = await bytesOf(response);
    let value = null;
    try {
      if ((header(response, 'content-type') ?? '').startsWith('application/json')) value = JSON.parse(Buffer.from(bytes).toString('utf8'));
    } catch { /* not JSON: value stays null */ }
    return { status: response.status, bytes, value };
  };
  /** True when a file of the build is the live one, or when there is no build at hand to compare with. */
  const isBuilt = (path, bytes) => !build || build.files[path.slice(1)]?.h === sha256(bytes);
  /**
   * A part of a large file, as a map or a player asks for it. `begins(bytes)` looks at the first bytes. One check for
   * the first part, one for the last.
   */
  const inParts = async (what, path, size, begins, missing) => {
    const ends = [['the first part', 0, Math.min(16384, size) - 1], ['the last part', Math.max(0, size - 1024), size - 1]];
    for (const [which, from, to] of ends) {
      const response = await get(path, { headers: { range: `bytes=${from}-${to}` } });
      // Only a part is read here: an answer with the whole file is a failure, and its body is dropped unread.
      if (response.status !== 206) {
        await response.body?.cancel();
        check(`${what}: ${which} of ${path}`, false, response.status === 404 ? `it is not in the bucket: ${missing}` : `HTTP ${response.status} where 206 (a part of the file) is needed`);
        continue;
      }
      const bytes = await bytesOf(response);
      const range = header(response, 'content-range');
      const good = range === `bytes ${from}-${to}/${size}` && bytes.length === to - from + 1 && header(response, 'content-type') === contentType(path) && header(response, 'cache-control') === IMMUTABLE;
      check(`${what}: ${which} of ${path}`, good && (from > 0 || begins(bytes)), good ? 'the file does not begin as a file of its kind does' : `content-range ${range} (the file of the list has ${size} bytes), ${bytes.length} bytes, ${header(response, 'content-type')}, cache-control ${header(response, 'cache-control')}`);
    }
  };

  for (const path of promises.search) {
    const file = await json(path);
    if (check(`the search: ${path} answers`, file.status === 200 && file.value !== null, `HTTP ${file.status}${file.status === 200 ? ', not a JSON file' : ''}: the search would find nothing`)) {
      check(`the search: ${path} is the one of this build`, isBuilt(path, file.bytes), 'the live file differs from the built one');
    }
  }

  if (promises.atlas) {
    const { page: atlasPage, index: atlasIndex } = promises.atlas;
    const page = await get(atlasPage);
    const html = Buffer.from(await bytesOf(page)).toString('utf8');
    const unnamed = archives.filter((a) => !html.includes(`/tiles/${a.name}"`));
    check('the atlas: its page answers and names the land under it', page.status === 200 && archives.length > 0 && unnamed.length === 0, page.status !== 200 ? `HTTP ${page.status}` : archives.length === 0 ? 'the list of the tile archives is empty' : `the page does not name ${unnamed.map((a) => a.name).join(', ')}`);
    const index = await json(atlasIndex);
    const files = Array.isArray(index.value?.files) ? index.value.files : [];
    if (check(`the atlas: its index ${atlasIndex} answers and lists places`, index.status === 200 && files.length > 0 && index.value.points > 0 && typeof index.value.top === 'string', `HTTP ${index.status}, ${index.value ? `${files.length} files of points` : 'not a JSON file'}: the atlas would show no place`)) {
      check(`the atlas: its index is the one of this build`, isBuilt(atlasIndex, index.bytes), 'the live index differs from the built one');
      for (const path of [index.value.top, files[0].file]) {
        const points = safeSegments(path) ? await json(path) : { status: 0, value: null };
        check(`the atlas: the points of ${path}`, points.status === 200 && Array.isArray(points.value) && points.value.length > 0, `HTTP ${points.status}: the atlas would show no place there`);
      }
    }
    for (const archive of archives) await inParts('the land under the atlas', `/tiles/${archive.name}`, archive.bytes, (bytes) => Buffer.from(bytes.subarray(0, 8)).equals(PMTILES_MAGIC), RUN_MEDIA);
  }

  if (promises.media) {
    /** A whole file, compared with the hash of the index. */
    const whole = async (what, file, begins = () => true) => {
      const path = `/media/${file.k}`;
      const response = await get(path);
      const bytes = await bytesOf(response);
      const good = response.status === 200 && header(response, 'content-type') === contentType(file.k) && begins(bytes);
      check(`${what}: ${path}`, good && sha256(bytes) === file.h, response.status === 404 ? `it is not in the bucket: ${RUN_MEDIA}` : good ? 'its bytes are not the ones that the media index gives' : `HTTP ${response.status}, ${header(response, 'content-type')}`);
    };
    const wanted = promises.media;
    if (wanted.includes('picture')) check('media: the index lists pictures', media?.pictures.length > 0, 'the media index of this commit lists no picture');
    for (const picture of media?.pictures ?? []) await whole(`a picture of the family "${picture.family}"`, picture);
    if (wanted.includes('model') && check('media: the index lists a 3D model', media?.model, 'the media index of this commit lists no .glb file')) {
      await whole('a 3D model', media.model, (bytes) => Buffer.from(bytes.subarray(0, 4)).toString('latin1') === 'glTF');
    }
    const isMp4 = (bytes) => Buffer.from(bytes.subarray(4, 8)).toString('latin1') === 'ftyp';
    if (wanted.includes('film') && check('media: the index lists a film', media?.film, 'the media index of this commit lists no .mp4 file')) await inParts('a film', `/media/${media.film.k}`, media.film.n, isMp4, RUN_MEDIA);
    if (wanted.includes('sound') && check('media: the index lists a sound', media?.sound, 'the media index of this commit lists no .m4a file')) await inParts('a sound', `/media/${media.sound.k}`, media.sound.n, isMp4, RUN_MEDIA);
  }

  if (promises.texts) {
    const { index: textsIndex, word } = promises.texts;
    const { passageUrl, textLookup } = searchCode ?? await import(SEARCH_CODE.href);
    const index = await json(textsIndex);
    if (check(`the texts: their index ${textsIndex} answers`, index.status === 200 && index.value?.n > 0 && index.value.per > 0, `HTTP ${index.status}, ${index.value ? 'an index with no passage' : 'not a JSON file'}: the search in the texts would find nothing`)) {
      const current = check('the texts: their index is the one of this build', isBuilt(textsIndex, index.bytes), 'the live index differs from the built one');
      // False while a file of the words is still on its way: the build has it, and the host gives none or another one.
      let arrived = true;
      // The search page's own code looks the word up, so the file of the word is read too.
      const { hits } = await textLookup(word, index.value, async (path) => {
        const file = await json(path);
        if (file.value === null ? !build || Object.hasOwn(build.files, path.slice(1)) : !isBuilt(path, file.bytes)) arrived = false;
        return file.value;
      });
      const never = current && arrived;
      const found = check(`the texts: a search for "${word}" finds passages`, hits.length > 0, never ? 'no passage was found, and no text of this build holds the word: write another one into site/promises.json' : 'no passage was found: the files of the words are missing');
      if (!found && never) checks.at(-1).final = true;
      if (found) {
        const path = passageUrl(hits[0], index.value.per);
        const passages = await json(path);
        const passage = passages.value?.p?.[hits[0] % index.value.per];
        check(`the texts: the passage found is in ${path} and its page answers`, typeof passage?.[0] === 'string' && passage[0].startsWith('/') && (await status(get, passage[0].split('#')[0])) === 200, passages.status === 200 ? 'the passage names no page that answers' : `HTTP ${passages.status}`);
      }
    }
  }

  if (promises.graph) {
    const { record } = promises.graph;
    const GRAPH_QUESTION = graphQuestion(record);
    const health = await json('/api/graph/health');
    const said = typeof health.value?.error?.message === 'string' ? health.value.error.message : typeof health.value?.message === 'string' ? health.value.message : null;
    const answers = health.status === 200 && health.value?.endpoint === 'health';
    const rests = !answers && DATABASE_RESTS.includes(said);
    const why = {
      [SAYS.notConfigured]: 'the graph Worker has no connection to its database: one of the secrets NEO4J_URI, NEO4J_USERNAME, NEO4J_PASSWORD, NEO4J_DATABASE is missing from it',
      [SAYS.otherStamp]: 'the database carries the stamp of another museum: the four NEO4J_ secrets of the repository are those of another museum. The Worker gave no record of it',
      [SAYS.refused]: 'the database refused the name or the password: the four NEO4J_ secrets of the repository do not belong to this instance',
      'The graph service is not connected.': 'the site Worker has no binding to the graph Worker',
    }[said] ?? `HTTP ${health.status}, ${said ?? 'not an answer of the graph service'}`;
    if (check('the graph service: /api/graph/health is answered by the graph Worker', answers || rests, why)) {
      if (api) checks.push(...await mcpChecks({ get, record, answers: answers && health.value.status === 'ok' }));
      const question = await json(GRAPH_QUESTION);
      if (answers && health.value.status === 'ok') {
        const edges = question.value?.counts?.edges ?? 0;
        check(`the graph service: a fixed question is answered (${GRAPH_QUESTION})`, question.status === 200 && question.value?.record?.id === record && edges > 0, `HTTP ${question.status}, ${question.value?.error?.message ?? `${edges} links`}`);
        const beat = Date.parse(health.value.heartbeat?.at ?? '');
        if (now() - beat > HEARTBEAT_HOURS * 3_600_000) warnings.push(`The last heartbeat of the graph database is of ${health.value.heartbeat.at}. A Free instance pauses after 72 hours without activity: look at the runs of the workflow "Keep the graph database awake".`);
      } else {
        // The page shows its sentence for a resting service only when a question gets no success and no "not found".
        check('the graph service: while the database rests, a question gets the answer that it rests', question.status === 503 || question.status === 504, `HTTP ${question.status}`);
        warnings.push(answers
          ? 'THE GRAPH DATABASE IS EMPTY: no sync has run yet. A page that asks the graph says that the service is resting; every other page is complete. Start the workflow "Neo4j sync" on main with "Dry run" off. No new deploy is needed.'
          : said === SAYS.loading ? 'THE GRAPH DATABASE IS BEING LOADED, or a load broke off. A page that asks the graph says that the service is resting; every other page is complete. If no run of the workflow "Neo4j sync" is at work, start it again on main with "Dry run" off. No new deploy is needed.'
          : `THE GRAPH DATABASE IS RESTING ("${said}"). A page that asks the graph says so; every other page is complete. An AuraDB Free instance pauses after 72 hours without activity: open the Aura console, press the resume button of the instance, and open /api/graph/health. No new deploy is needed.`);
      }
    }
  }
  return { checks, warnings };
}

/** The status of an address, with its body dropped. */
async function status(get, path) {
  const response = await get(path);
  await response.body?.cancel();
  return response.status;
}

/**
 * What the promised parts read from the commit: [{ part, what, file, tool }]. `file` is the file that must be there, and
 * `tool` is the tool that writes it. The index of the media is a folder; its file packs.json is always a part of
 * it, and the media check of a deploy reads that file. The other parts read no file of their own.
 */
export function partFiles({ promises, tilesList, mediaIndex }) {
  const files = [];
  if (promises.atlas) files.push({ part: 'atlas', what: 'The list of the tile archives', file: tilesList, tool: 'The maps step of the museum' });
  if (promises.media) files.push({ part: 'media', what: 'The index of the media packs', file: join(mediaIndex, 'packs.json'), tool: 'tools/media/pack.ts' });
  return files;
}

/**
 * One sentence for each file that the parts read and that is not there. The deploy workflows ask this before they
 * publish (smoke.mjs --files-only): a deploy must not write to the host and then fail for a file that the commit
 * never had. `exists` is replaced in tests.
 */
export function missingPartFiles({ promises, tilesList, mediaIndex }, exists = existsSync) {
  return partFiles({ promises, tilesList, mediaIndex }).filter(({ file }) => !exists(file))
    .map(({ part, what, file, tool }) => `${what} is not in the commit (${file} is missing), and the smoke test reads it for the part "${part}". ${tool} writes it: run it, commit what it wrote, then start this workflow again`);
}

/** Reads what the parts need from the repository, once for all rounds. A file that is not there is named in plain words. */
export async function loadParts({ promises, tilesList, mediaIndex }) {
  const missing = missingPartFiles({ promises, tilesList, mediaIndex });
  if (missing.length) throw new Error(`${missing.join('. ')}.`);
  const archives = promises.atlas ? JSON.parse(await readFile(tilesList, 'utf8')).archives : [];
  const media = promises.media ? await mediaParts(mediaIndex) : null;
  return { archives, media };
}

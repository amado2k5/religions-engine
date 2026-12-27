// The one place that says which museum a tool works on, and where that museum is hosted.
//
// A museum is a repository with a file `museum.json` at its root. The engine is a separate checkout (in a museum's
// repository it stands in the folder `.engine/`). Every tool reads the museum from here and holds no name of a
// country of its own, so one engine serves every museum.
//
// The hosting of a museum is computed from its slug and from nothing else: no option, no environment variable and
// no file of a museum can point a tool at another museum's folder, bucket or host (docs/decisions.md, E4).
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
// Nothing that a tool prints may hold a name of the hard block (docs/decisions.md, E23): the import sets the redactor up.
import '../safety/guard.ts';

/** The engine checkout. */
export const ENGINE = resolve(import.meta.dirname, '..', '..');

/** The name that every HTTP client of the engine's tools gives. */
export const USER_AGENT = 'islam.museum research (https://islam.museum)';

const REGISTRY = JSON.parse(readFileSync(join(ENGINE, 'registry', 'countries.json'), 'utf8'));

/** The zone of every museum, and the owner of every repository. */
export const ZONE = REGISTRY.zone;
export const OWNER = REGISTRY.owner;
/** The repository of this engine, which the museums pin and whose workflows they call. */
export const ENGINE_REPOSITORY = `${REGISTRY.owner}/${REGISTRY.engine}`;
/** The two shared buckets, by environment. */
export const BUCKETS = Object.freeze({ ...REGISTRY.buckets });
/** The environments that the founder has closed: name → { since, by }. No other place says so (docs/decisions.md, S56 and S70). */
export const CLOSED_ENVIRONMENTS = Object.freeze({ ...REGISTRY.closed_environments });
/** Bucket folders that no tool of this engine may touch. */
export const CLOSED_PREFIXES = Object.freeze([...REGISTRY.closed]);

/** The museums that the engine serves: slug → { slug, name, wikidata, order }. The test museum is among them. */
export const MUSEUMS = Object.freeze(Object.fromEntries(
  [...REGISTRY.museums, REGISTRY.test_museum].map((m) => [m.slug, Object.freeze({ ...m })]),
));

/**
 * The root of the museum: the folder named by MUSEUM_ROOT, or the nearest folder from the working directory upward
 * that holds museum.json. A tool that finds no museum stops: it never falls back to another folder.
 */
export function museumRoot(from = process.cwd()) {
  if (process.env.MUSEUM_ROOT) {
    const root = resolve(process.env.MUSEUM_ROOT);
    if (!existsSync(join(root, 'museum.json'))) throw new Error(`MUSEUM_ROOT names ${root}, which holds no museum.json`);
    return root;
  }
  for (let dir = resolve(from); ; dir = dirname(dir)) {
    if (existsSync(join(dir, 'museum.json'))) return dir;
    if (dirname(dir) === dir) break;
  }
  throw new Error('No museum here: run the tool inside a museum repository (a folder with museum.json), or set MUSEUM_ROOT');
}

const fail = (msg) => { throw new Error(`museum.json: ${msg}`); };
const isText = (v) => typeof v === 'string' && v.trim() !== '';

/**
 * The numbers that a museum may state under "floors", and what each may be: a whole number (`count`), or a share from
 * 0 to 1 (`share`). The engine has no default for any of them (docs/decisions.md, E8); the tool that needs one says what it
 * means. A name that is not here is a typing error: no tool would ever read it, and the floor would not hold.
 */
export const FLOORS = Object.freeze({
  min_pages: 'count', max_writes: 'count', min_nodes: 'count',
  connections: 'count', same_point: 'count',
  chapter_words: 'count', chapter_citations: 'count', chapter_pages: 'count',
  cornerstone_accounts: 'share', major_accounts: 'share',
  stories: 'count', guides: 'count', start_people: 'count', typed_queries: 'count',
});
const RECORD_ID = /^[a-z]+\/[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** A Latin letter outside ASCII, a mark, or a modifier letter (ʷ, ʿ): what a museum may set in a second Latin typeface. */
const LATIN_LETTER = /^(?:(?![A-Za-z])\p{Script=Latin}|\p{M}|[\u02b0-\u02ff])$/u;

/** The keys that a museum may leave out. A key that is there and wrong stops the tool: nothing would say later that it has no effect. */
function checkAdded(raw) {
  const { outside } = raw.map;
  if (outside !== undefined) {
    if (!Array.isArray(outside)) fail('"map.outside" must be a list of record ids: ["place/…", …]');
    for (const id of outside) if (typeof id !== 'string' || !RECORD_ID.test(id)) fail(`"map.outside" names ${JSON.stringify(id)}, which is no record id ("<class>/<slug>")`);
    if (new Set(outside).size !== outside.length) fail('"map.outside" names a record twice');
  }
  for (const s of raw.scripts) {
    if (s.device !== undefined && s.device !== true) fail(`"device" of the script "${s.id}" may only be true: the typeface of the reader's device draws it`);
    if (s.letters === undefined) continue;
    if (s.id !== 'latn') fail(`"letters" belongs to the script "latn" alone, and the script "${s.id}" has it: the engine knows the letters of every other script`);
    const letters = typeof s.letters === 'string' ? [...s.letters] : [];
    if (!letters.length) fail('"letters" of the script "latn" must be a text of one or more letters');
    const wrong = letters.filter((c) => !LATIN_LETTER.test(c));
    if (wrong.length) fail(`"letters" of the script "latn" may hold Latin letters outside a–z and their marks only, not ${wrong.map((c) => JSON.stringify(c)).join(', ')}`);
    if (new Set(letters).size !== letters.length) fail('"letters" of the script "latn" holds a letter twice');
  }
  const { floors } = raw;
  if (floors === undefined) return;
  if (!floors || typeof floors !== 'object' || Array.isArray(floors)) fail('"floors" must be an object of names and numbers');
  for (const [name, n] of Object.entries(floors)) {
    if (!Object.hasOwn(FLOORS, name)) fail(`"floors.${name}" is no floor that a tool reads. The names are: ${Object.keys(FLOORS).join(', ')}`);
    if (FLOORS[name] === 'share' ? !(typeof n === 'number' && n >= 0 && n <= 1) : !(Number.isSafeInteger(n) && n >= 0)) {
      fail(`"floors.${name}" must be ${FLOORS[name] === 'share' ? 'a share from 0 to 1' : 'a whole number, 0 or more'}, not ${JSON.stringify(n)}`);
    }
  }
}

/**
 * Checks the shape of museum.json and returns it. The country must be one that the engine serves, with the Wikidata
 * id of the registry: a museum cannot name itself into another museum's place.
 */
export function checkConfig(raw) {
  if (!raw || typeof raw !== 'object') fail('the file must hold one JSON object');
  const c = raw.country;
  if (!c || !isText(c.slug)) fail('"country": { "slug", "name", "wikidata" } is required');
  const known = MUSEUMS[c.slug];
  if (!known) fail(`the engine serves no museum with the slug "${c.slug}" (registry/countries.json)`);
  for (const k of ['name', 'wikidata']) {
    if (c[k] !== known[k]) fail(`country.${k} is "${c[k]}", and the registry says "${known[k]}" for ${c.slug}`);
  }
  if (!raw.engine || !isText(raw.engine.ref)) fail('"engine": { "ref" } must name the version of the engine that the museum uses');
  if (raw.lang !== 'en') fail('"lang" must be "en": English is the first language of every museum');
  for (const k of ['title', 'short_title', 'tagline']) if (!isText(raw[k])) fail(`"${k}" is required`);
  if (!raw.themes || !isText(raw.themes.dark) || !isText(raw.themes.light)) fail('"themes": { "dark", "light" } must name the two themes');
  const f = raw.map?.frame;
  if (!Array.isArray(f) || f.length !== 4 || f.some((n) => typeof n !== 'number') || !(f[0] < f[2]) || !(f[1] < f[3])) {
    fail('"map": { "frame": [west, south, east, north] } is required, in degrees');
  }
  if (!Array.isArray(raw.scripts) || !raw.scripts.every((s) => isText(s.id) && isText(s.lang))) {
    fail('"scripts" must list the scripts that the museum shows as text: [{ "id", "lang" }, …]');
  }
  if (raw.raw !== undefined && !(isText(raw.raw) && raw.raw.startsWith('/'))) fail('"raw" must be the whole path of the folder of the harvest');
  if (raw.raw_shared !== undefined && !(isText(raw.raw_shared) && raw.raw_shared.startsWith('/'))) fail('"raw_shared" must be the whole path of the folder of the harvest that several museums share');
  // How the museum shows human remains: behind a notice and a blurred preview (the default), or not at all. There is no third way, and no key
  // of "pictures" that the rule of the pictures does not read (tools/safety/pictures/rule.ts).
  if (raw.pictures !== undefined) {
    if (!raw.pictures || typeof raw.pictures !== 'object' || Array.isArray(raw.pictures)) fail('"pictures" must be an object: { "human_remains": "behind-notice" | "none" }');
    for (const k of Object.keys(raw.pictures)) if (k !== 'human_remains' && k !== 'never_shown') fail(`"pictures.${k}" is no setting that a tool reads. The settings are "human_remains" and "never_shown"`);
    const how = raw.pictures.human_remains;
    if (how !== undefined && how !== 'behind-notice' && how !== 'none') fail(`"pictures.human_remains" must be "behind-notice" or "none", not ${JSON.stringify(how)}`);
    // Whom the museum never shows (tools/safety/figures.ts). Without the key: every prophet of Islam.
    const who = raw.pictures.never_shown;
    if (who !== undefined && who !== 'prophets' && who !== 'muhammad-and-companions') fail(`"pictures.never_shown" must be "prophets" or "muhammad-and-companions", not ${JSON.stringify(who)}`);
  }
  // The address on the page about the museum: the founder's rule is <slug>@islam.museum, so another one is a slip.
  if (raw.email !== undefined && raw.email !== `${c.slug}@islam.museum`) fail(`"email" must be "${c.slug}@islam.museum"`);
  if (raw.support !== undefined && typeof raw.support !== 'boolean') fail('"support" is true or false: whether the museum shows the donation channels of registry/support.json');
  checkAdded(raw);
  return raw;
}

let cached;
/** The configuration of the museum that the tool runs in. */
export function config() {
  if (cached) return cached;
  const root = museumRoot();
  cached = checkConfig(JSON.parse(readFileSync(join(root, 'museum.json'), 'utf8')));
  return cached;
}

/** The subject of the museum: { slug, name, wikidata }. */
export function country() {
  return config().country;
}

/**
 * Everything about the hosting of a museum, from its slug. The two environments have the same shape:
 * production is the public host, UAT is never indexed and never announced.
 *
 * These values change together and are never written a second time anywhere (Egypt's handover, section 2): the
 * bucket folder, the Worker names, the host, the name of the IndexNow secret, the rate-limit namespace of the graph
 * Worker and the minute of its daily heartbeat. tests/config.test.js compares them for every museum. Which database
 * belongs to the museum is no value of a file (decision E14): the database itself says it, by the stamp of its last sync.
 *
 * The rate-limit namespace is a number of the Cloudflare account, shared by all museums. Egypt has 7311 and 7312,
 * Morocco 7321 and 7322, the eight countries 7331 to 7402; a museum of this engine has 7300 + 10 × its order + 1 (production) or 2 (UAT),
 * with orders from 21, so 7511 to 7542.
 * The heartbeat runs once a day at 04:mm UTC; the minute moves with the order, so ten museums do not ask at once.
 */
export function hosting(slug = country().slug) {
  const museum = MUSEUMS[slug];
  if (!museum) throw new Error(`The engine serves no museum with the slug "${slug}"`);
  const prefix = `${slug}/`;
  if (CLOSED_PREFIXES.includes(prefix)) throw new Error(`The folder ${prefix} belongs to a sister museum with an engine of its own`);
  const order = museum.order ?? 0;
  const robots = museum.open === true || museum.order === undefined ? 'allow' : 'noindex';
  const env = (name, host, suffix, robots, n) => Object.freeze({
    name,
    bucket: BUCKETS[name],
    prefix,
    host,
    origin: `https://${host}`,
    // One common Worker answers for the four museums (decision 3); only the graph Workers are one for each.
    // The test museum keeps a name of its own, so that nothing made for a test can name the real Worker.
    worker: museum.order === undefined ? `${slug}-museum${suffix}` : REGISTRY.workers[name],
    graphWorker: `${slug}-museum-graph${suffix}`,
    robots,
    rateLimitNamespace: String(7300 + order * 10 + n),
    heartbeatCron: `${(n === 1 ? 23 : 53) + order} 4 * * *`.replace(/^(\d+)/, (m) => String(Number(m) % 60)),
  });
  return Object.freeze({
    slug,
    prefix,
    // What the sync writes into the graph database of the museum, so that a deploy knows whose it is.
    stamp: `${slug}-museum`,
    // Whether it has the open API and the MCP server (docs/decisions.md, S71).
    api: museum.api === true,
    repository: `${OWNER}/${slug}-museum`,
    mediaRelease: 'media-packs',
    indexnowSecret: `${slug.toUpperCase()}_INDEXNOW_KEY`,
    environments: Object.freeze({
      production: env('production', `${slug}.${ZONE}`, '', robots, 1),
      uat: env('uat', `uat-${slug}.${ZONE}`, '-uat', 'noindex', 2),
    }),
  });
}

/**
 * Whether a bucket key belongs to the museum: it lies inside the museum's own folder and nowhere else. Every tool
 * that writes or deletes asks here first, so a wrong folder can never overwrite another museum.
 */
export function ownsKey(key, slug = country().slug) {
  const { prefix } = hosting(slug);
  return typeof key === 'string' && key.startsWith(prefix) && key.length > prefix.length && !key.includes('..') && !key.startsWith('/');
}

/** One environment of the museum, or an error that says which names exist. */
export function environment(name, slug = country().slug) {
  const all = hosting(slug).environments;
  if (!Object.hasOwn(all, name)) {
    throw Object.assign(new Error(`unknown environment "${name}": a museum has ${Object.keys(all).join(' and ')}`), { usage: true });
  }
  return all[name];
}

/**
 * The other museums of the family, for the links between them: the parent and every sister that is live, in the
 * order of the family. A museum that is not public yet is left out, so no page leads to a host that does not answer.
 */
export function family(slug = country().slug) {
  const rest = REGISTRY.museums.filter((m) => m.slug !== slug && m.live).map((m) => ({ slug: m.slug, name: m.name, url: `https://${m.slug}.${ZONE}/`, order: m.order }));
  const older = REGISTRY.sisters.filter((m) => m.live).map((m) => ({ slug: m.slug, name: m.name, url: m.url, order: m.order }));
  // A museum that the founder has not opened yet is named and not linked.
  const closed = REGISTRY.museums.filter((m) => m.slug !== slug && !m.live).map((m) => ({ slug: m.slug, name: m.name, order: m.order }));
  return { parent: { ...REGISTRY.parent }, sisters: [...older, ...rest].sort((a, b) => a.order - b.order), closed };
}

// Four checks of the museum as a member of the family.
//
// check:engine-pin   the museum runs the engine that museum.json names, and its workflows call the same version.
// check:own-design   the museum imports nothing from the reference theme and ships no file of it.
// check:class-paths  the address of a record begins with the same class word in every museum.
//                    In the built site, every record answers at that address: with its page, or with a redirect to one.
// check:registry     a subject that several museums tell is written by its home museum alone (registry/subjects.json); the launch
//                    check of the same name asks for every record that the museum owes.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { classAddress } from '../../site/lib/address.ts';
import { config, country, ENGINE_REPOSITORY } from '../lib/config.mjs';
import { ENGINE, SUBJECTS_FILE } from '../lib/paths.ts';
import { schema } from '../lib/schema.ts';
import { isSlug } from '../ingest/lib/slug.ts';
import type { Rec } from '../ingest/lib/types.ts';
import { records, ROOT, trackedFiles, read, isText, type Check, type Problem } from './lib.ts';

const TEST_REF = 'v0.0.0-test';
const TEST_MUSEUM = 'testland';

/** The callers that hold no build logic and write nothing: they follow the engine's main branch, so that a repair reaches every museum at once (docs/decisions.md, E13; tools/workflows/callers.mjs writes them). */
const ON_MAIN = new Set(['cloudflare-check.yml', 'neo4j-check.yml', 'keep-awake.yml']);

/** The lines of a workflow that call the engine at another version than the pin, or a check of E13 at another version than `main`. */
export function workflowFaults(text: string, pin: { ref: string; sha?: string }): { line: number; message: string }[] {
  const out: { line: number; message: string }[] = [];
  const call = new RegExp(`uses:\\s*['"]?${ENGINE_REPOSITORY}/([^@\\s'"]+)@([^\\s'"#]+)`);
  text.split('\n').forEach((line, i) => {
    const [, path = '', ref] = call.exec(line) ?? [];
    if (!ref) return;
    if (ON_MAIN.has(path.slice(path.lastIndexOf('/') + 1))) {
      if (ref !== 'main') out.push({ line: i + 1, message: `the workflow calls ${path} at ${ref}: this one follows the main branch of the engine` });
    } else if (ref !== pin.ref && ref !== pin.sha) out.push({ line: i + 1, message: `the workflow calls the engine at ${ref}, and museum.json names ${pin.ref}` });
  });
  return out;
}

/** What is wrong with the checkout of the engine. `at` is the commit of the checkout, or nothing when it has none. */
export function pinFaults(pin: { ref: string; sha?: string }, at: string | undefined): string[] {
  if (!/^[0-9a-f]{40}$/.test(pin.sha ?? '')) return ['"engine.sha" must be the full commit of the version that "engine.ref" names'];
  if (!at) return ['the engine is no git checkout, so nobody can say which version it is'];
  return at === pin.sha ? [] : [`the engine is at ${at}, and museum.json names ${pin.ref} at ${pin.sha}; run tools/engine.mjs`];
}

export const enginePinCheck: Check = {
  name: 'engine-pin',
  about: 'the museum runs the version of the engine that museum.json names, and its workflows call the same one',
  run() {
    const pin = config().engine;
    enginePinCheck.note = undefined;
    if (pin.ref === TEST_REF) {
      if (country().slug !== TEST_MUSEUM) return [{ file: 'museum.json', message: `the version ${TEST_REF} belongs to the test museum alone` }];
      enginePinCheck.note = `skipped: ${TEST_REF} is the test museum`;
      return [];
    }
    if (process.env.MUSEUM_ENGINE_DEV === '1') { enginePinCheck.note = 'skipped: MUSEUM_ENGINE_DEV=1, the engine is a working clone'; return []; }
    const problems: Problem[] = [];
    let at: string | undefined;
    try { at = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ENGINE, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { /* No checkout. */ }
    for (const message of pinFaults(pin, at)) problems.push({ file: 'museum.json', message });
    const dir = join(ROOT, '.github', 'workflows');
    for (const f of existsSync(dir) ? readdirSync(dir).filter((x) => /\.ya?ml$/.test(x)).sort() : []) {
      for (const { line, message } of workflowFaults(readFileSync(join(dir, f), 'utf8'), pin)) problems.push({ file: `.github/workflows/${f}`, line, message });
    }
    return problems;
  },
};

const REFERENCE = join(ENGINE, 'site', 'reference');
const hash = (b: Buffer | string) => createHash('sha256').update(b).digest('hex');
/** The files of the reference theme by their hash. */
function referenceFiles(): Map<string, string> {
  const out = new Map<string, string>();
  for (const f of readdirSync(REFERENCE, { recursive: true, withFileTypes: true })) if (f.isFile() && !f.name.startsWith('.')) {
    const file = join(f.parentPath, f.name);
    out.set(hash(readFileSync(file)), file.slice(ENGINE.length + 1));
  }
  return out;
}
/** What a file of a museum takes from the reference theme, or nothing. */
export function takenFromReference(content: Buffer, text: boolean, reference: Map<string, string>): string | undefined {
  const twin = reference.get(hash(content));
  if (twin) return `is a copy of ${twin}: a museum has a design of its own`;
  return text && /site\/reference(?:\/|['"`])/.test(content.toString('utf8')) ? 'names site/reference/: a museum takes nothing from the reference theme' : undefined;
}

export const ownDesignCheck: Check = {
  name: 'own-design',
  about: 'the museum takes no template and no style from the reference theme of the engine',
  run() {
    ownDesignCheck.note = undefined;
    if (country().slug === TEST_MUSEUM) { ownDesignCheck.note = 'skipped: the test museum shows the reference theme'; return []; }
    const reference = referenceFiles();
    return trackedFiles().filter((f) => f.startsWith('site/')).flatMap((file) => {
      const message = takenFromReference(read(file), isText(file), reference);
      return message ? [{ file, message }] : [];
    });
  },
};

type ClassPaths = Record<string, { path?: string }>;
/** The base classes whose address does not begin with the engine's word. `all` is the list with what the museum adds. */
export function classPathFaults(base: ClassPaths, all: ClassPaths): string[] {
  return Object.keys(base).flatMap((cls) => {
    const [want, got] = [base[cls]!.path ?? cls, all[cls]?.path ?? cls];
    return got === want ? [] : [`the class "${cls}" has the path "${got}", and in every museum its addresses begin with /${want}/: the other museums link to a shared subject at https://<home>.islam.museum/${want}/<slug>/. A page of the museum's own structure may have a word of its own`];
  });
}

/**
 * The records that the built site does not answer at `/<class>/<slug>/`. A museum may show a class through a structure of its own
 * (docs/decisions.md, E16): then the record has one page there, and the address of the class is a row of the redirect table that leads to that
 * page. `pages` are the addresses of the built pages.
 */
export function classAddressFaults(ids: Iterable<string>, pages: ReadonlySet<string>, redirects: Readonly<Record<string, string>>): string[] {
  const out: string[] = [];
  for (const id of ids) {
    const url = classAddress(id);
    if (pages.has(url)) continue;
    const to = Object.hasOwn(redirects, url) ? redirects[url]! : undefined;
    if (to === undefined) out.push(`${id} has neither a page at ${url} nor a redirect from there: the other museums link to that address`);
    else if (!pages.has(to.split(/[?#]/)[0]!)) out.push(`${id}: ${url} redirects to ${to}, which is no page of the build`);
  }
  return out;
}

export const classPathsCheck: Check = {
  name: 'class-paths',
  about: 'the address of a record begins with the same class word in every museum, so that a link to a shared subject holds',
  run() {
    const base = JSON.parse(readFileSync(join(ENGINE, 'schema', 'classes.json'), 'utf8')) as { classes: ClassPaths };
    return classPathFaults(base.classes, schema<{ classes: ClassPaths }>('classes').classes).map((message) => ({ file: 'schema/classes.json', message }));
  },
};

/** One shared subject of registry/subjects.json (docs/engineering/06-registry.md, section 3). `im` is islam.museum; a home of `null` lay outside all museums. `live` says that the page of the home museum is public: only then another museum links to it. */
export type Subject = { id: string; label: string; home: string | null; also: string[]; why: string; wikidata: string | null; im: string | null; live: boolean };
export type Subjects = { live: string[]; subjects: Subject[] };
const SUBJECT_KEYS = ['id', 'label', 'home', 'also', 'why', 'wikidata', 'im', 'live'];

/** What is wrong with the file itself. A file that is empty or has another form would let every museum pass. `homes` are the eight museums, the two sisters and `im`. */
export function subjectFaults(file: unknown, classes: ReadonlySet<string>, homes: ReadonlySet<string>): string[] {
  const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
  if (!isObject(file)) return ['the file must hold one JSON object: { "live": […], "subjects": […] }'];
  const out = Object.keys(file).filter((k) => k !== 'live' && k !== 'subjects' && k !== 'none').map((k) => `"${k}" is no key of the file`);
  const slugs = (v: unknown, what: string) => {
    if (!Array.isArray(v)) { out.push(`${what} must be a list of museums`); return; }
    for (const x of v) if (typeof x !== 'string' || !homes.has(x)) out.push(`${what} names ${JSON.stringify(x)}, which is no museum of the family; they are ${[...homes].join(', ')}`);
    if (new Set(v).size !== v.length) out.push(`${what} names a museum twice`);
  };
  slugs(file.live, '"live"');
  if (!Array.isArray(file.subjects)) return [...out, 'the file has no list "subjects"'];
  // An empty list is a statement only when the file says why it is empty.
  const none = typeof file.none === 'string' && file.none.trim().length > 0;
  if (file.subjects.length && 'none' in file) out.push('"none" says that no subject is shared, and the list holds some');
  if (!file.subjects.length) return none ? out : [...out, 'the list "subjects" is empty: with no subject the check would pass on nothing'];
  const seen = new Set<string>();
  const items = new Map<string, string>();
  file.subjects.forEach((s: unknown, i) => {
    if (!isObject(s)) { out.push(`subject ${i + 1} is no object`); return; }
    const at = typeof s.id === 'string' ? s.id : `subject ${i + 1}`;
    for (const k of Object.keys(s)) if (!SUBJECT_KEYS.includes(k)) out.push(`${at}: "${k}" is no key of a subject`);
    for (const k of SUBJECT_KEYS) if (!(k in s)) out.push(`${at}: the key "${k}" is missing`);
    const [, cls, slug] = /^([^/]*)\/(.*)$/.exec(String(s.id ?? '')) ?? [];
    if (slug === undefined) out.push(`${at}: the id must be <class>/<slug>, the id of the record in the home museum`);
    else {
      if (!classes.has(cls!)) out.push(`${at}: "${cls}" is no class of the engine`);
      if (!isSlug(slug)) out.push(`${at}: "${slug}" is no legal slug`);
      if (seen.has(at)) out.push(`${at} stands in the list twice`);
      seen.add(at);
    }
    for (const k of ['label', 'why']) if (k in s && (typeof s[k] !== 'string' || !(s[k] as string).trim())) out.push(`${at}: "${k}" must be a text`);
    if ('home' in s && s.home !== null && !homes.has(s.home as string)) out.push(`${at}: the home ${JSON.stringify(s.home)} is no museum of the family; they are ${[...homes].join(', ')}, or null`);
    if ('also' in s) slugs(s.also, `${at}: "also"`);
    if (Array.isArray(s.also) && s.home && s.also.includes(s.home)) out.push(`${at}: "also" names the home ${s.home}`);
    if ('wikidata' in s && s.wikidata !== null && !/^Q[1-9]\d*$/.test(String(s.wikidata))) out.push(`${at}: "wikidata" must be null or an identifier such as Q12560`);
    if (typeof s.wikidata === 'string') {
      const first = items.get(s.wikidata);
      if (first !== undefined) out.push(`${at}: "wikidata" is ${s.wikidata}, which ${first} has already: one identifier is one subject`); else items.set(s.wikidata, at);
    }
    if ('live' in s && typeof s.live !== 'boolean') out.push(`${at}: "live" must be true or false`);
    if (s.live === true && !(Array.isArray(file.live) && file.live.includes(s.home))) out.push(`${at}: "live" is true, and its home ${JSON.stringify(s.home)} is not in the list "live" of the public museums`);
    if ('im' in s && s.im !== null && !/^[a-z]+\/[a-z0-9-]+$/.test(String(s.im))) out.push(`${at}: "im" must be null or the id of a record of islam.museum`);
  });
  return out;
}

export type Shared = Pick<Rec, 'id' | 'own'>;
/**
 * The records of shared subjects that do not say whose they are (`faults`), and the ones that this museum still has to write
 * (`waiting`). The home writes the record; a museum in `also` has a short record of the same id with `own: "<home>"`. A subject
 * without a home is told by each museum of `also` as its own. A fault stops `museum check`; what waits stops only
 * `museum check:launch`, because a museum is built one record at a time.
 */
export function registryFaults(recs: Iterable<Shared>, subjects: readonly Pick<Subject, 'id' | 'home' | 'also'>[], slug: string): { faults: { id: string; message: string }[]; waiting: { id: string; message: string }[] } {
  const faults: { id: string; message: string }[] = [];
  const waiting: { id: string; message: string }[] = [];
  const byId = new Map([...recs].map((r) => [r.id, r]));
  for (const { id, home, also } of subjects) {
    const r = byId.get(id);
    const add = (message: string) => faults.push({ id, message: `${id} ${message}` });
    if (r) {
      if (home === slug && r.own !== undefined) add(`is a shared subject whose home is this museum, and the record says own "${r.own}"`);
      else if (home === null && r.own !== undefined) add(`is a shared subject without a home, which each museum tells as its own, and the record says own "${r.own}"`);
      else if (home !== null && home !== slug && r.own !== home) add(`is a shared subject whose home is "${home}": the record must carry own "${home}"${r.own ? `, and it says "${r.own}"` : ''}`);
    } else if (home === slug || also.includes(slug)) {
      waiting.push({ id, message: `${id} ${home === slug ? 'is a shared subject whose home is this museum, and the museum has no record of it' : `is a shared subject that this museum tells too ("also"), and the museum has no short record of it${home ? ` (own "${home}")` : ''}`}` });
    }
  }
  return { faults, waiting };
}

/** One row of the table of `museum shared`: a subject that this museum tells, its home, and what the museum still has to do. */
export type SharedRow = { id: string; home: string; there: boolean; missing: string };
/** The shared subjects that this museum tells, as home or beside it, each with what is missing. Pure. */
export function sharedRows(recs: Iterable<Shared & Pick<Rec, 'tie'>>, subjects: readonly Pick<Subject, 'id' | 'home' | 'also'>[], slug: string): SharedRow[] {
  const byId = new Map([...recs].map((r) => [r.id, r]));
  const { faults } = registryFaults(byId.values(), subjects, slug);
  return subjects.filter((s) => s.home === slug || s.also.includes(slug) || byId.has(s.id)).map(({ id, home }) => {
    const r = byId.get(id);
    const asked = home && home !== slug ? `"own": "${home}" and a "tie"` : 'no "own"';
    const wrong = [...faults.filter((f) => f.id === id).map((f) => f.message.slice(id.length + 1)), ...(r?.own !== undefined && !r.tie?.trim() ? ['the record has no "tie"'] : [])];
    return { id, home: home === slug ? 'this museum' : home ?? 'none', there: Boolean(r), missing: r ? wrong.join('; ') || 'nothing' : `the record, with ${asked}` };
  });
}
/** The table as lines of text. Nothing is written. */
export function sharedTable(): string[] {
  const { subjects, faults } = readSubjects();
  if (!subjects) throw new Error(`registry/subjects.json of the engine: ${faults.join('; ')}`);
  const rows = sharedRows([...records()].map(({ rec }) => rec), subjects, country().slug);
  const wide = (k: 'id' | 'home') => Math.max(k.length, ...rows.map((r) => r[k].length));
  const row = (id: string, home: string, there: string, missing: string) => `${id.padEnd(wide('id'))}  ${home.padEnd(wide('home'))}  ${there.padEnd(6)}  ${missing}`;
  const open = rows.filter((r) => r.missing !== 'nothing').length;
  return [...(rows.length ? [row('id', 'home', 'record', 'missing'), ...rows.map((r) => row(r.id, r.home, r.there ? 'yes' : 'no', r.missing))] : []), `${rows.length} shared subjects of ${country().slug}, ${open} with something missing.`];
}

/** The register of our four museums. The test museum has a made-up one (tools/lib/paths.ts). */
export const REGISTER = join(ENGINE, 'registry', 'subjects.json');
/** The museums that can be a home: the eight, the two sisters and islam.museum (`im`). */
export function homeSlugs(): Set<string> {
  const { museums, sisters } = JSON.parse(readFileSync(join(ENGINE, 'registry', 'countries.json'), 'utf8')) as Record<'museums' | 'sisters', { slug: string }[]>;
  return new Set([...museums, ...sisters].map((m) => m.slug).concat('im'));
}
/** The file, or the reason why the check cannot use it. It never throws. */
export function readSubjects(file = SUBJECTS_FILE): { subjects?: Subject[]; faults: string[] } {
  if (!existsSync(file)) return { faults: ['the engine has no registry/subjects.json, so nobody can say which museum a shared subject belongs to'] };
  let data: unknown;
  try { data = JSON.parse(readFileSync(file, 'utf8')); } catch (e) { return { faults: [`the file is no JSON: ${(e as Error).message}`] }; }
  const base = JSON.parse(readFileSync(join(ENGINE, 'schema', 'classes.json'), 'utf8')) as { classes: ClassPaths };
  const faults = subjectFaults(data, new Set(Object.keys(base.classes)), homeSlugs());
  return faults.length ? { faults } : { subjects: (data as Subjects).subjects, faults };
}

/** The records of the museum against the list, or the faults of the list. Both checks ask here. */
function askRegistry(): { faults: Problem[]; subjects: number; waiting: { id: string; message: string }[] } {
  const { subjects, faults } = readSubjects();
  if (!subjects) return { faults: faults.map((message) => ({ file: 'registry/subjects.json (engine)', message })), subjects: 0, waiting: [] };
  const ids = new Set(subjects.map((s) => s.id));
  const where = new Map<string, { file: string; line: number }>();
  const recs: Shared[] = [];
  for (const { file, line, rec } of records()) if (ids.has(rec.id)) { recs.push(rec); where.set(rec.id, { file, line }); }
  const got = registryFaults(recs, subjects, country().slug);
  return { faults: got.faults.map(({ id, message }) => ({ ...where.get(id)!, message })), subjects: subjects.length, waiting: got.waiting };
}

export const registryCheck: Check = {
  name: 'registry',
  about: 'a shared subject is written by its home museum alone, and a record of it says whose it is',
  run() {
    const { faults, subjects, waiting } = askRegistry();
    registryCheck.note = subjects ? `${subjects} shared subjects${waiting.length ? `; ${waiting.length} wait for their record in this museum, and the launch asks for them: ${waiting.map((w) => w.id).join(', ')}` : ''}` : undefined;
    return faults;
  },
};

export const registryLaunchCheck: Check = {
  name: 'registry',
  about: 'every shared subject whose home is this museum, or that names it in "also", has its record',
  run() {
    const { faults, subjects, waiting } = askRegistry();
    registryLaunchCheck.note = subjects ? `${subjects} shared subjects` : undefined;
    return [...faults, ...waiting.map(({ message }) => ({ file: 'data/', message }))];
  },
};

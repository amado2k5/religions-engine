// `museum ingest`: runs the steps of the museum's `ingest/order.json` in their order (docs/engineering/03-data-and-ingest.md,
// section 6), writes the count of what is missing, and ends with `museum check`.
//
// The first run decides which record gets the plain slug, so the order is fixed. Each step leaves a stamp of its inputs in
// `ingest/stamps.json`. A step whose inputs are those of its stamp, after steps that are current too, does nothing. A step that
// is asked for by name runs only when the steps before it ran on the inputs of today.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ENGINE, ROOT } from '../lib/paths.ts';
import { GATE_V, ImportRun, type StepResult } from './lib/gate.ts';
import { INGEST } from './lib/harvest.ts';
import { ALT, FRAMES, LINES } from './lib/own-words.ts';
import { BLOCKED_FILE } from './lib/reports.ts';
import { privateCheck } from '../safety/private/check.ts';
import { waysOf } from './lib/ways.ts';

/** The order of section 6. The flags and the odd facts are no steps: the gate applies them to every record that it writes. */
export const STAGES = ['base', 'places', 'im', 'wikidata', 'objects', 'media', 'routes', 'library'] as const;
export type Step = {
  name: string;
  /** An importer of the engine by its name, or a file of the museum (`tools/ingest/oracc.ts`). */
  run: string;
  stage: (typeof STAGES)[number];
  /** For `selected`: the name of the list, `ingest/selected/<list>.json`. */
  list?: string;
};
export type Reading = { run: ImportRun; /** The text of a file of the museum, or "" where it has none. */ fileText(file: string): string };
/** What a file of an importer exports as `importer`. */
export type Importer = {
  /** Goes up when the importer makes other records of the same lines. */
  v: number;
  /** All that the step reads beside the schema: its settings, its lists, the lines of the manifests that it uses. */
  inputs(reading: Reading, step: Step): string[] | Promise<string[]>;
  /** What the importer says of its own list, in every run and also when nothing is new. */
  says?(reading: Reading, step: Step): string[];
  run(run: ImportRun, step: Step): StepResult[] | Promise<StepResult[]>;
};
const ENGINE_IMPORTERS: Record<string, string> = { base: 'base.ts', selected: 'selected.ts', wikidata: 'wikidata.ts' };

export const ORDER = 'ingest/order.json';
/** The steps of an order, or a stop that names every mistake. Pure. */
export function readOrder(value: unknown): Step[] {
  const steps = (value as { steps?: unknown } | null)?.steps;
  if (!Array.isArray(steps) || !steps.length) throw new Error(`${ORDER} is { "steps": [{ "name", "run", "stage" }] }`);
  const wrong: string[] = [];
  const names = new Set<string>();
  let last = 0;
  steps.forEach((s: Partial<Step> | null, i) => {
    const at = `step ${i + 1}`;
    if (typeof s?.name !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s.name)) return void wrong.push(`${at}: "name" is a word of small letters, digits and hyphens`);
    if (names.has(s.name)) wrong.push(`${at}: "${s.name}" is there twice`);
    names.add(s.name);
    if (typeof s.run !== 'string' || !(Object.hasOwn(ENGINE_IMPORTERS, s.run) || /^tools\/ingest\/[\w./-]+\.ts$/.test(s.run))) wrong.push(`${at}: "run" is one of ${Object.keys(ENGINE_IMPORTERS).join(', ')}, or a file tools/ingest/….ts of the museum`);
    const stage = STAGES.indexOf(s.stage as Step['stage']);
    if (stage < 0) wrong.push(`${at}: "stage" is one of ${STAGES.join(', ')}`);
    else if (stage < last) wrong.push(`${at}: "${s.name}" is of the stage ${s.stage}, which comes before ${STAGES[last]}: the order of the stages is fixed`);
    else last = stage;
    if (s.run === 'selected' ? typeof s.list !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s.list) : s.list !== undefined) wrong.push(`${at}: "list" names a file ingest/selected/<list>.json, for "selected" alone`);
  });
  if (wrong.length) throw new Error(`${ORDER}:\n  ${wrong.join('\n  ')}`);
  return steps as Step[];
}

async function importerOf(step: Step): Promise<Importer> {
  const own = Object.hasOwn(ENGINE_IMPORTERS, step.run) ? join(ENGINE, 'tools', 'ingest', ENGINE_IMPORTERS[step.run]!) : resolve(ROOT, step.run);
  if (!Object.hasOwn(ENGINE_IMPORTERS, step.run) && !own.startsWith(join(ROOT, 'tools', 'ingest') + sep)) throw new Error(`${step.run} lies outside tools/ingest/ of the museum`);
  if (!Object.hasOwn(ENGINE_IMPORTERS, step.run)) {
    const ways = waysOf(own, join(ROOT, 'tools'), realpathSync(ENGINE));
    if (ways.length) throw new Error(`${step.run} is refused: an importer writes records through the gate alone.\n  ${ways.join('\n  ')}`);
  }
  const got = (await import(pathToFileURL(own).href) as { importer?: Importer }).importer;
  if (!got || typeof got.run !== 'function' || typeof got.inputs !== 'function' || !Number.isInteger(got.v)) throw new Error(`${step.run} exports no "importer" with v, inputs and run`);
  return got;
}

export const STAMPS = join(INGEST, 'stamps.json');
type Stamp = { name: string; inputs: string; after: string };
const sha = (...parts: string[]): string => { const h = createHash('sha256'); for (const p of parts) h.update(`${Buffer.byteLength(p)}:`).update(p); return h.digest('hex'); };
const fileText = (file: string): string => { const f = join(ROOT, file); return existsSync(f) ? readFileSync(f, 'utf8') : ''; };

/** What the gate itself reads: the schema of the engine and of the museum, and the lists of the reviews. The redirect table is written by a run and is no input. The private lists count as one hash, so a changed list runs every step again. */
function rulesOfToday(privateHash: string): string {
  const parts: string[] = [String(GATE_V), privateHash];
  for (const [root, dir] of [[ENGINE, 'schema'], [ROOT, 'schema'], [ROOT, 'schema/media-review'], [ROOT, 'content/reviews']] as const) {
    const at = join(root, dir);
    if (!existsSync(at)) continue;
    for (const f of readdirSync(at).filter((x) => x.endsWith('.json') && !x.startsWith('.') && x !== 'former.json').sort()) parts.push(`${dir}/${f}`, readFileSync(join(at, f), 'utf8'));
  }
  // The museum's own words that the gate puts on the records. A museum without the files has the stamps that it had.
  for (const f of [ALT, LINES, FRAMES]) if (existsSync(join(ROOT, f))) parts.push(f, fileText(f));
  return sha(...parts);
}

export type IngestOptions = { on?: string; plan?: boolean; /** Do not compare every line of the manifests with its file. */ quick?: boolean; blockedReport?: string; only?: readonly string[]; print?: (line: string) => void; check?: () => Promise<number> };

/** Runs the import. Returns the exit code: that of `museum check`, or 0 for a plan. */
export async function ingest({ on, plan = false, quick = false, blockedReport, only = [], print = console.log, check }: IngestOptions): Promise<number> {
  if (!existsSync(join(ROOT, ORDER))) throw new Error(`the museum has no ${ORDER}`);
  const steps = readOrder(JSON.parse(fileText(ORDER)));
  const unknown = only.filter((n) => !steps.some((s) => s.name === n));
  if (unknown.length) throw new Error(`no such step: ${unknown.join(', ')}. The steps are ${steps.map((s) => s.name).join(', ')}`);
  if (!plan && !on) throw new Error('an import writes its day into the ledger: say which (--on 2026-12-27), or ask for a plan (--plan)');
  const run = new ImportRun({ ...(on ? { on } : {}), plan, ...(blockedReport ? { blockedReport } : {}), steps: steps.map((s) => s.name) });
  for (const line of run.listAge) print(line);
  const old = new Map((existsSync(STAMPS) ? (JSON.parse(readFileSync(STAMPS, 'utf8')) as { steps: Stamp[] }).steps : []).map((s) => [s.name, s]));
  // What the manifests say is about the harvest, so a plan writes it too.
  await run.reportManifests(!quick);
  run.harvest.keepStates();
  const stamps: Stamp[] = [];
  const rules = rulesOfToday(run.privateHash);
  let after = '';
  for (const step of steps) {
    const importer = await importerOf(step);
    const inputs = sha(rules, JSON.stringify(step), String(importer.v), ...await importer.inputs({ run, fileText }, step));
    const was = old.get(step.name);
    const current = was?.inputs === inputs && was.after === after;
    const asked = !only.length || only.includes(step.name);
    if (!current && !asked) {
      if (only.some((n) => steps.findIndex((s) => s.name === n) > steps.indexOf(step))) throw new Error(`the step "${step.name}" comes first and has not run on the inputs of today: run "museum ingest", or name it too`);
      break; // A later step that nobody asked for: its old stamp is no longer true.
    }
    if (current) print(`${step.name}: nothing new`);
    else {
      for (const r of await importer.run(run, step)) {
        print(`${step.name}: lines: ${r.fresh} new, ${r.changed} changed, ${r.same} as before, ${r.gone} taken back, ${r.waiting} not finished; records: ${r.records} given, ${r.written.length} ${plan ? 'to write' : 'written'}, ${r.removed.length + r.left} ${plan ? 'to remove' : 'removed'}`);
        if (plan) { for (const id of r.written) print(`  write  ${id}`); for (const id of r.removed) print(`  remove ${id}`); if (r.left) print(`  remove ${r.left} record(s) that a private list holds back`); }
      }
      if (plan) for (const held of run.held(step.name)) print(`  held   ${held}`);
    }
    for (const line of importer.says?.({ run, fileText }, step) ?? []) print(line);
    const kept = current || run.keepBlocked();
    if (!kept) print(`${step.name}: the count of what the content-safety rule held back could be kept nowhere: name a file (--blocked-report). The step gets no stamp.`);
    // A step that refused a file is not finished: without a stamp the next run looks again. What comes after it runs again too, once the file is whole.
    const refused = run.refused(step.name);
    if (refused.length) print(`${step.name}: ${refused.length} file(s) are not those of their lines; the step gets no stamp, and the next run looks again (reports/held.md)`);
    if (kept && !refused.length) stamps.push({ name: step.name, inputs, after });
    after = sha(after, step.name, inputs, ...refused);
    if (!plan && !current) writeStamps([...stamps, ...steps.slice(steps.indexOf(step) + 1).flatMap((s) => old.get(s.name) ?? [])]);
  }
  // After the steps: the alt texts, the records of the units and their lines, on whichever record they belong to.
  const own = run.settle(stamps.length === steps.length);
  if (own.written.length) print(`the museum's own words: ${own.written.length} record(s) ${plan ? 'to write' : 'written'}`);
  if (plan) for (const id of own.written) print(`  write  ${id}`);
  for (const row of own.says) print(`  look   ${row}`);
  if (run.blockedCount) print(`the content-safety rule held back ${run.blockedCount} line(s) or record(s)${blockedReport ? `; the numbers of the entries are in ${blockedReport}` : `; the numbers of the entries are in ${BLOCKED_FILE}`}`);
  if (run.privateCount) print(`the private lists held back ${run.privateCount} record(s), in all steps and all lists together`);
  if (run.touchedCount) print(`${run.touchedCount} record(s) lost a connection to one of them: a person reads their titles and texts for the name${plan ? '' : ` ("look" in ${blockedReport ?? BLOCKED_FILE})`}`);
  for (const line of run.harvest.keepStates()) print(line);
  const open = run.open();
  if (run.quietCount) print(`${run.quietCount} row(s) are left out of the reports and of this screen, because they hold a number, an id or a name that a private list holds, also where somebody else bears the name: a person reads them${plan ? '; an import writes them outside the repository' : ` ("quiet" in ${blockedReport ?? BLOCKED_FILE})`}`);
  if (plan) { for (const row of open) print(`  waits  ${row}`); for (const row of own.faults) print(`  fault  ${row}`); print('This was a plan: nothing was written but ingest/reports/manifest.md.'); return 0; }
  if (!run.keepBlocked()) print('the count of what the content-safety rule held back could be kept nowhere: name a file (--blocked-report)');
  // Pages print the count of the stored plan of the graph. A museum without one gets none here.
  if (existsSync(join(ROOT, 'derived', 'graph-plan.json'))) (await import('../graph/plan.ts')).writePlan();
  // The mark that the private lists were asked: the check `private-lists` compares it with the files that this run wrote.
  const listed = privateCheck({ on: run.on, say: print });
  const code = check ? await check() : await (await import('../check/run.ts')).runChecks('sources', [], print);
  if (own.faults.length) print(`the museum's own words do not fit its records; repair the file and run again:\n  ${own.faults.join('\n  ')}`);
  return code || listed || (own.faults.length ? 1 : 0);
}

function writeStamps(steps: Stamp[]): void {
  mkdirSync(INGEST, { recursive: true });
  writeFileSync(STAMPS, JSON.stringify({ v: 1, about: 'The inputs on which each step of ingest/order.json last ran. Written by "museum ingest"; never by hand.', steps }, null, 1) + '\n');
}

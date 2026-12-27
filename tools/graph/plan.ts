#!/usr/bin/env node
// The plan of the graph: what the projection loads and what it leaves out, before anything is written anywhere.
//
//   node tools/graph/plan.ts [--summary <file>]     the same as `museum graph:plan`
//
// It prints a short text, adds the same text to the summary of a workflow, and writes derived/graph-plan.json. The page of a
// museum that says how many records its graph holds reads that file. It needs no network and no secret.
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isMain, parseArgs } from '../deploy/lib/args.mjs';
import { country } from '../lib/config.mjs';
import { ROOT } from '../lib/paths.ts';
import { redact } from '../safety/blocked.ts';
import { graphSchema, projectData, type GraphSchema, type Projection, type Size, type StepCount } from './project.ts';

export const PLAN_FILE = 'derived/graph-plan.json';

export type Plan = {
  about: string;
  museum: string;
  rev: string;
  limits: GraphSchema['limits'];
  budget: Size;
  /** The records of data/, and what of them is loaded. */
  records: number;
  nodes: number;
  relationships: number;
  /** The part of each limit of the database that is used, in percent. */
  used_percent: Size;
  labels: Record<string, number>;
  types: Record<string, number>;
  steps: StepCount[];
  left_out: Projection['left'];
  /** Edges that are a property of the node, by predicate. */
  properties: Record<string, number>;
};

const percent = (n: number, of: number): number => Math.round((n / of) * 10_000) / 100;
const sorted = (o: Record<string, number>): Record<string, number> => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)));
const counts = (words: Iterable<string>): Record<string, number> => {
  const out: Record<string, number> = {};
  for (const w of words) out[w] = (out[w] ?? 0) + 1;
  return sorted(out);
};

export function planOf(p: Projection, s: GraphSchema, museum: string): Plan {
  return {
    about: 'Written by "museum graph:plan": what of the records goes into the graph database, in the order of schema/graph.json, and what is left out (docs/engineering/05-graph.md).',
    museum, rev: p.rev, limits: s.limits, budget: p.budget, records: p.records, nodes: p.nodes.length, relationships: p.rels.length,
    used_percent: { nodes: percent(p.nodes.length, s.limits.nodes), relationships: percent(p.rels.length, s.limits.relationships) },
    labels: counts(p.nodes.map((n) => s.labels[n.cls]!)), types: counts(p.rels.map((r) => r.type)),
    steps: p.steps, left_out: { ...p.left, never: sorted(p.left.never) }, properties: sorted(p.properties),
  };
}

/** What stops a plan: a projection that is over its share after everything that may be left out is left out, or that holds nothing. */
export function planFaults(p: Plan): string[] {
  const out: string[] = [];
  for (const key of ['nodes', 'relationships'] as const) {
    const most = Math.min(p.budget[key], Math.floor(p.limits[key] * p.limits.share));
    if (p[key] > most) out.push(`the projection has ${p[key]} ${key}; at most ${most} may be loaded (${p.limits.share * 100}% of ${p.limits[key]}, or the lower limit of museum.json)`);
  }
  if (!p.nodes) out.push('the projection holds no node: there are no records, or no step of schema/graph.json selects one');
  return out;
}

const n = (x: number): string => x.toLocaleString('en-US');
/** The plan as a short text, in Markdown for the summary of a workflow. */
export function planText(p: Plan): string {
  const never = Object.entries(p.left_out.never).map(([cls, x]) => `${n(x)} ${cls}`).join(', ');
  return [
    `### The graph of ${p.museum}: ${n(p.nodes)} of ${n(p.records)} records`, '',
    '| | Loaded | At most | Limit of the database | Used |', '|---|---|---|---|---|',
    ...(['nodes', 'relationships'] as const).map((k) => `| ${k} | ${n(p[k])} | ${n(p.budget[k])} | ${n(p.limits[k])} | ${p.used_percent[k]}% |`), '',
    '| Step | Records | Loaded | Left out |', '|---|---|---|---|',
    ...p.steps.map((s) => `| ${s.name} | ${n(s.records)} | ${n(s.loaded)} | ${n(s.left_out)} |`), '',
    `Left out: ${p.left_out.cut ? `${n(p.left_out.cut)} records from the end of the order, at the limit of ${p.left_out.cut_by}` : 'no record for a limit'}; ${n(p.left_out.no_step)} that no step selects; ${never || 'none'} of the classes that make no node; ${n(p.left_out.relationships)} relationships to a record that is not in the graph.`, '',
    `Nodes: ${Object.entries(p.labels).map(([k, x]) => `${k} ${n(x)}`).join(', ')}.`, '',
    `Relationships: ${Object.entries(p.types).map(([k, x]) => `${k} ${n(x)}`).join(', ') || 'none'}.`, '',
  ].join('\n');
}

/** The plan of the museum that the tool works on, with its projection. */
export function planData(): { plan: Plan; projection: Projection; schema: GraphSchema } {
  const s = graphSchema();
  const projection = projectData();
  return { plan: planOf(projection, s, country().slug), projection, schema: s };
}

/** Writes the stored plan. A page that prints its count reads it. */
export function writePlan(plan: Plan = planData().plan): void {
  mkdirSync(join(ROOT, 'derived'), { recursive: true });
  writeFileSync(join(ROOT, PLAN_FILE), `${JSON.stringify(plan, null, 1)}\n`);
}
/** What is wrong with the stored plan (its text, or nothing where the museum has none) against the plan of today. `reads` is a file of the site that reads it. Pure. */
export function storedFault(stored: string | undefined, now: Plan, reads?: string): string | undefined {
  const again = 'run "museum graph:plan"';
  if (stored === undefined) return reads && `${reads} reads the plan, and it is not there; ${again}`;
  let old: Partial<Plan> | null;
  try { old = JSON.parse(stored) as Partial<Plan>; } catch { return `the file is not JSON; ${again}`; }
  // `rev` is a hash of what is loaded; the records that are left out have their count alone.
  if (old?.rev === now.rev && old.records === now.records && old.nodes === now.nodes) return undefined;
  return `the stored plan is older than the records (it has ${old?.nodes ?? '?'} of ${old?.records ?? '?'}, and today it is ${now.nodes} of ${now.records}); ${again}`;
}

/** The command. Returns the exit code. */
export function run(argv: string[], log: (line: string) => void = console.log): number {
  const { summary } = parseArgs(argv, { values: ['summary'] }) as { summary?: string };
  const { plan } = planData();
  const text = planText(plan);
  log(text);
  if (summary) appendFileSync(summary, redact(`${text}\n`));
  writePlan(plan);
  const faults = planFaults(plan);
  for (const f of faults) log(`::error::${f}`);
  return faults.length ? 1 : 0;
}

/** The command line, with its exit code. */
export function command(): void {
  try {
    process.exitCode = run(process.argv.slice(2));
  } catch (error) {
    console.error(`::error::${(error as Error).message}`);
    process.exitCode = (error as { usage?: boolean }).usage ? 2 : 1;
  }
}

if (isMain(import.meta.url)) command();

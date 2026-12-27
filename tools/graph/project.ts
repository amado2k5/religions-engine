#!/usr/bin/env node
// The projection: a museum's records as the nodes and relationships of its graph database (docs/engineering/05-graph.md).
//
// project() is a pure function. It reads no file, no clock, no network and no database, and the same records give the same
// rows in the same order. The museum states the order in which its records are loaded (`steps` in its schema/graph.json);
// when a limit is near, whole nodes are cut from the end of that order, and a node that stays keeps every relationship to
// another node that stays. A row holds no text of a source, no description and no media.
//
//   node tools/graph/project.ts     prints the plan and writes derived/graph-plan.json (tools/graph/plan.ts)
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { leaveOutUnread, type PageReview } from '../../site/lib/frames.ts';
import { placeInTime } from '../../site/lib/place-in-time.ts';
import type { Admin, Area, R } from '../../site/lib/store.ts';
import { foldLabel } from '../../workers/graph/src/fold.js';
import { isMain } from '../deploy/lib/args.mjs';
import { readLinks } from '../ingest/lib/pictures.ts';
import type { Rec } from '../ingest/lib/types.ts';
import { config } from '../lib/config.mjs';
import { DATA } from '../lib/paths.ts';
import { museumSchema, schema } from '../lib/schema.ts';

// ---------- schema/graph.json ----------

/** Which records a step loads. Every condition that is there must hold; `has` asks for an edge with one of these predicates. */
export type Where = { imp?: number[]; cls?: string[]; kind?: string[]; has?: string[] };
export type Step = { name: string; where: Where };
export type Size = { nodes: number; relationships: number };
export type GraphSchema = {
  limits: Size & { share: number };
  never: string[];
  properties: Record<string, { name: string; list?: boolean }>;
  node: string[];
  relationship: string[];
  meta: string[];
  steps: Step[];
  /** The classes that become a node, with the label of each: person → Person. */
  labels: Record<string, string>;
  /** The predicates that become a relationship, with the type of each: found_at → FOUND_AT. */
  types: Record<string, string>;
};

const fail = (message: string): never => { throw new Error(`schema/graph.json: ${message}`); };

/**
 * Checks the merged schema/graph.json and adds the labels and the types. They are the only words that ever stand inside a
 * statement (tools/graph/statements.ts), so each must have one plain form.
 */
export function readGraphSchema(raw: Record<string, any>, classes: readonly string[], predicates: readonly string[]): GraphSchema {
  const steps = raw.steps as Step[] | undefined;
  if (!Array.isArray(steps) || !steps.length) fail('the museum must state "steps", the order in which its records are loaded, most important first; the engine has no order of its own (docs/engineering/05-graph.md, section 3)');
  const names = new Set<string>();
  for (const s of steps!) {
    if (typeof s?.name !== 'string' || !s.name.trim() || names.has(s.name)) fail(`every step needs a name of its own, not ${JSON.stringify(s?.name)}`);
    names.add(s.name);
    const where = s.where;
    if (!where || typeof where !== 'object' || !Object.keys(where).length) fail(`the step "${s.name}" selects nothing: "where" needs imp, cls, kind or has`);
    for (const [key, list] of Object.entries(where)) {
      if (!['imp', 'cls', 'kind', 'has'].includes(key)) fail(`the step "${s.name}" asks for "${key}"; a step may ask for imp, cls, kind and has`);
      if (!Array.isArray(list) || !list.length) fail(`"${key}" of the step "${s.name}" must be a list`);
      const known = key === 'cls' ? classes : key === 'has' ? predicates : key === 'imp' ? [1, 2, 3] : null;
      for (const v of list as unknown[]) if (known ? !(known as unknown[]).includes(v) : typeof v !== 'string') fail(`the step "${s.name}" names ${JSON.stringify(v)}, which is no ${key === 'has' ? 'predicate' : key === 'cls' ? 'class' : key}`);
    }
  }
  for (const c of raw.never) if (!classes.includes(c)) fail(`"never" names ${JSON.stringify(c)}, which is no class`);
  for (const [p, { name }] of Object.entries(raw.properties as GraphSchema['properties'])) {
    if (!predicates.includes(p)) fail(`"properties" names ${JSON.stringify(p)}, which is no predicate`);
    if (!raw.node.includes(name)) fail(`the property "${name}" of "${p}" is not in "node"`);
  }
  const labels: Record<string, string> = {};
  for (const c of classes) {
    if (raw.never.includes(c)) continue;
    if (!/^[a-z][a-z0-9]*$/.test(c) || c === 'record' || c === 'meta') fail(`the class ${JSON.stringify(c)} cannot be a label of the graph`);
    labels[c] = c[0]!.toUpperCase() + c.slice(1);
  }
  const types: Record<string, string> = {};
  for (const p of predicates) {
    if (Object.hasOwn(raw.properties, p)) continue;
    if (!/^[a-z][a-z0-9_]*$/.test(p)) fail(`the predicate ${JSON.stringify(p)} cannot be a type of the graph`);
    types[p] = p.toUpperCase();
  }
  return { limits: raw.limits, never: raw.never, properties: raw.properties, node: raw.node, relationship: raw.relationship, meta: raw.meta, steps: steps!, labels, types };
}

/** The graph schema of this museum: the engine's, with the museum's steps. */
export function graphSchema(): GraphSchema {
  return readGraphSchema(schema('graph'), Object.keys(schema('classes').classes), Object.keys(schema('predicates').predicates));
}

/** The most that the projection may load: the share of each limit, or less where museum.json says so (`graph.budget`). Never more. */
export function budgetOf(limits: GraphSchema['limits'], own: Record<string, number> | undefined = config().graph?.budget): Size {
  const most = { nodes: Math.floor(limits.nodes * limits.share), relationships: Math.floor(limits.relationships * limits.share) };
  for (const [key, n] of Object.entries(own ?? {})) {
    if (key !== 'nodes' && key !== 'relationships') throw new Error(`museum.json: "graph.budget.${key}" is no limit; the names are nodes and relationships`);
    if (!Number.isSafeInteger(n) || n < 1) throw new Error(`museum.json: "graph.budget.${key}" must be a whole number above 0`);
    if (n > most[key]) throw new Error(`museum.json: "graph.budget.${key}" is ${n}, above the ${most[key]} that the projection may load. A museum may set a lower limit, not a higher one`);
    most[key] = n;
  }
  return most;
}

// ---------- the projection ----------

export type Value = string | number | string[];
export type NodeRow = { id: string; cls: string; props: Record<string, Value> };
export type RelRow = { a: string; type: string; b: string; props: Record<string, Value> };
/** A record, with the chapter and the area that the build finds for it (site/lib/place-in-time.ts). */
export type Placed = Rec & { chapter?: string; area?: string };
export type StepCount = { name: string; records: number; loaded: number; left_out: number };
export type Projection = {
  nodes: NodeRow[];
  rels: RelRow[];
  /** The revision: a hash of all rows, which does not change when only their order does. */
  rev: string;
  budget: Size;
  records: number;
  steps: StepCount[];
  left: {
    /** Records of the classes that make no node, by class. */
    never: Record<string, number>;
    /** Records that no step selects. */
    no_step: number;
    /** Records cut from the end of the order, and the limit that cut them. */
    cut: number;
    cut_by: keyof Size | null;
    /** Relationships whose other end is not in the graph. */
    relationships: number;
  };
  /** Edges that became a property of a record that is loaded, by predicate. */
  properties: Record<string, number>;
};

const byText = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
const hash = (value: unknown): string => createHash('sha256').update(JSON.stringify(value)).digest('hex').slice(0, 16);
const classOfId = (id: string): string => id.slice(0, id.indexOf('/'));

export function selects(where: Where, r: Pick<Rec, 'id' | 'kind' | 'imp' | 'rel'>): boolean {
  return (!where.imp || where.imp.includes(r.imp ?? 3)) && (!where.cls || where.cls.includes(classOfId(r.id))) && (!where.kind || where.kind.includes(r.kind)) &&
    (!where.has || (r.rel ?? []).some((e) => where.has!.includes(e[0])));
}

/** A qualifier of an edge as the graph keeps it: a year, or a word. A date keeps its year. */
function qualifier(v: unknown): string | number | undefined {
  if (typeof v === 'number' || typeof v === 'string') return v;
  const y = (v as { y?: unknown } | null | undefined)?.y;
  return typeof y === 'number' ? y : undefined;
}

export function project(records: readonly Placed[], s: GraphSchema, budget: Size): Projection {
  const never: Record<string, number> = {};
  const seen = new Set<string>();
  const chosen: { r: Placed; step: number }[] = [];
  const steps: StepCount[] = s.steps.map(({ name }) => ({ name, records: 0, loaded: 0, left_out: 0 }));
  let noStep = 0;
  for (const r of records) {
    if (seen.has(r.id)) throw new Error(`the record ${r.id} is there twice`);
    seen.add(r.id);
    const cls = classOfId(r.id);
    if (s.never.includes(cls)) { never[cls] = (never[cls] ?? 0) + 1; continue; }
    if (!Object.hasOwn(s.labels, cls)) throw new Error(`the record ${r.id} is of no class that schema/classes.json names`);
    const step = s.steps.findIndex((x) => selects(x.where, r));
    if (step < 0) { noStep++; continue; }
    steps[step]!.records++;
    chosen.push({ r, step });
  }
  chosen.sort((a, b) => a.step - b.step || (a.r.imp ?? 3) - (b.r.imp ?? 3) || byText(a.r.id, b.r.id));
  const at = new Map(chosen.map(({ r }, i) => [r.id, i]));

  // Every relationship among the chosen records, and how many each record brings: those to itself and to the records before it.
  const all: RelRow[] = [];
  const brings = new Array<number>(chosen.length).fill(0);
  let toNothing = 0;
  const lists = chosen.map(({ r }, i) => {
    const own: Record<string, string[]> = {};
    const edges: string[] = [];
    const mine = new Map<string, RelRow>();
    for (const [predicate, b, q] of r.rel ?? []) {
      const as = s.properties[predicate];
      if (as) {
        edges.push(predicate);
        if (!(own[as.name] ??= []).includes(b)) own[as.name]!.push(b);
        continue;
      }
      const type = s.types[predicate];
      if (!type) throw new Error(`${r.id}: "${predicate}" is no predicate of schema/predicates.json`);
      const props: Record<string, Value> = {};
      // `cert` and `note` go with the tie: without them a doubtful statement would come out of the graph as a fact.
      for (const key of ['from', 'to', 'role', 'basis', 'cert', 'note'] as const) { const v = qualifier(q?.[key]); if (v !== undefined) props[key] = v; }
      // A year of a tie can be as rough as the year of a record: "about 820" must not become 820.
      for (const key of ['from', 'to'] as const) { const { p, note } = (q?.[key] ?? {}) as { p?: string; note?: string }; if (p) props[`${key}_precision`] = p; if (note) props[`${key}_note`] = note; }
      const h = hash([r.id, type, b, props]);
      if (!mine.has(h)) mine.set(h, { a: r.id, type, b, props: { ...props, h } });
    }
    for (const rel of [...mine.values()].sort((x, y) => byText(x.type, y.type) || byText(x.b, y.b) || byText(String(x.props.h), String(y.props.h)))) {
      const other = at.get(rel.b);
      if (other === undefined) { toNothing++; continue; }
      brings[Math.max(i, other)]!++;
      all.push(rel);
    }
    return { own, edges };
  });

  // Rule 3: whole nodes, from the end of the order. The walk stops at the first record that does not fit.
  let count = 0;
  let rels = 0;
  let cutBy: keyof Size | null = null;
  for (; count < chosen.length; count++) {
    if (count + 1 > budget.nodes) { cutBy = 'nodes'; break; }
    if (rels + brings[count]! > budget.relationships) { cutBy = 'relationships'; break; }
    rels += brings[count]!;
  }

  const nodes = chosen.slice(0, count).map(({ r, step }, i): NodeRow => {
    steps[step]!.loaded++;
    const cls = classOfId(r.id);
    const value: Record<string, Value | undefined> = {
      id: r.id, cls, kind: r.kind, label: r.label, key: foldLabel(r.label), imp: r.imp ?? 3, start: r.start?.y, end: r.end?.y, lat: r.geo?.[0], lon: r.geo?.[1], own: r.own,
    };
    for (const { name, list } of Object.values(s.properties)) { const v = lists[i]!.own[name]; if (v) value[name] = list ? [...v].sort(byText) : v[0]!; }
    // The chapter and the area of the page: an edge says them, or the build finds them. A chapter does not name itself.
    if (r.chapter) value.period = r.chapter;
    if (r.area) value.area = r.area;
    for (const key of ['period', 'area']) if (value[key] === r.id) value[key] = undefined;
    const props = Object.fromEntries(s.node.filter((k) => value[k] !== undefined).map((k) => [k, value[k]!]));
    return { id: r.id, cls, props: { ...props, h: hash(props) } };
  });
  // Counted after the cut, as everything that the plan says is loaded.
  const properties: Record<string, number> = {};
  for (const { edges } of lists.slice(0, count)) for (const p of edges) properties[p] = (properties[p] ?? 0) + 1;
  for (const x of steps) x.left_out = x.records - x.loaded;
  const kept = all.filter((r) => at.get(r.a)! < count && at.get(r.b)! < count);
  return {
    nodes, rels: kept, rev: hash([...nodes.map((n) => String(n.props.h)), ...kept.map((r) => String(r.props.h))].sort()), budget, records: records.length, steps,
    left: { never, no_step: noStep, cut: chosen.length - count, cut_by: cutBy, relationships: toNothing + all.length - kept.length }, properties,
  };
}

// ---------- the museum's own records ----------

/** Every record of data/, in the order in which the build of the site reads them, with its chapter and its area. A framed record that no second reader has read is left out, as the site leaves it out. `read` stands in for content/reviews/pages.json. */
export function placedRecords(read?: PageReview[]): Placed[] {
  const byId = new Map<string, R>();
  for (const cls of existsSync(DATA) ? readdirSync(DATA).sort() : []) {
    if (cls.startsWith('.')) continue;
    for (const f of readdirSync(join(DATA, cls)).sort()) {
      if (!f.endsWith('.jsonl') || f.startsWith('.')) continue;
      for (const line of readFileSync(join(DATA, cls, f), 'utf8').split('\n')) {
        if (!line) continue;
        const r = JSON.parse(line) as R;
        if (byId.has(r.id)) throw new Error(`the record ${r.id} is there twice`);
        r.cls = cls;
        byId.set(r.id, r);
      }
    }
  }
  const unread = leaveOutUnread(byId, readLinks, read);
  placeInTime(byId, museumSchema<{ areas: Area[] }>('areas', { areas: [] }).areas.filter((a) => !unread.has(a.id)).sort((a, b) => a.order - b.order), museumSchema<Admin>('admin', { levels: [] }).unit_key, unread);
  return [...byId.values()];
}

/** The projection of the museum that the tool works on. `budget` may only be lower than the museum's own. */
export function projectData(budget?: Partial<Size>): Projection {
  const s = graphSchema();
  const own = budgetOf(s.limits);
  return project(placedRecords(), s, { nodes: Math.min(own.nodes, budget?.nodes ?? Infinity), relationships: Math.min(own.relationships, budget?.relationships ?? Infinity) });
}

// plan.ts reads this module, so it is asked for only after this module has ended: a wait here would never end.
if (isMain(import.meta.url)) void import('./plan.ts').then(({ command }) => command());

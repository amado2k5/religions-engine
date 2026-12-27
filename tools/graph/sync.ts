#!/usr/bin/env node
// Loads the graph of a museum from its records into its own database (docs/engineering/05-graph.md, section 4).
//
//   node tools/graph/sync.ts [--plan-only] --min-nodes <n> [--summary <file>]
//   node tools/graph/sync.ts --write --at <time> --commit <commit> --min-nodes <n> [--allow-large-delete] [--summary <file>]
//
// Without --write it makes the plan and stops: no network and no secret. A run that writes belongs to the workflow
// "Neo4j sync" of the museum's own repository, which the founder starts (docs/decisions.md, E10). It reads the four NEO4J_
// secrets from its environment, and prints none of them and no part of one (E14).
//
// The records in git are the truth and the database is a copy. The sync reads the hashes that the database holds and writes
// only what is new, changed or gone. Before the first row changes it marks the stamp as loading, and the graph Worker rests
// until the stamp is renewed. A run that breaks off leaves the mark, and the next one finishes it. The time comes from the
// workflow.
import { appendFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isMain, parseArgs, wholeNumber } from '../deploy/lib/args.mjs';
import { country, hosting } from '../lib/config.mjs';
import { ENGINE } from '../lib/paths.ts';
import { redact } from '../safety/blocked.ts';
import { connect, kindOf, type GraphClient } from './neo4j.ts';
import { planData, planFaults, planText } from './plan.ts';
import type { GraphSchema, NodeRow, Projection, RelRow } from './project.ts';
import * as Q from './statements.ts';

const USAGE = `usage: node tools/graph/sync.ts [--plan-only] --min-nodes <n> [--summary <file>]
       node tools/graph/sync.ts --write --at <YYYY-MM-DDTHH:MM:SSZ> --commit <commit> --min-nodes <n> [--allow-large-delete] [--summary <file>]`;

/** The words that say whose the database is: the same as those of the deploy (tools/deploy/graph-stamp.mjs). */
export const BELONGS = 'the graph belongs to this museum:';
/** A run that takes away more than this share, or more than this number, of the stored nodes or of the stored relationships needs a person's word: it looks like records that got lost. */
export const LARGE_DELETE = Object.freeze({ nodes: 500, relationships: 1000, share: 0.02 });

/** A reason to stop that is ours, and safe to print. */
export class Refused extends Error {}

export type SyncOptions = {
  /** The name that the database carries: `<slug>-museum`, the variable MUSEUM of the graph Worker. */
  stamp: string;
  engine: string;
  commit: string;
  at: string;
  allowLargeDelete?: boolean;
  /** Rows of one statement, and records of one page of the reading. */
  batch?: number;
  page?: number;
  log?: (line: string) => void;
};
type StoredRel = { a: string; type: string; b: string; h: string };
/** `copies` names each relationship that the projection wants and the database holds more than once; `extra` counts the copies that are too many. */
export type Difference = { nodes: NodeRow[]; rels: RelRow[]; goneNodes: string[]; goneRels: StoredRel[]; copies: StoredRel[]; extra: number; stored: { nodes: number; rels: number } };
export type SyncResult = { written: { nodes: number; rels: number }; removed: { nodes: number; rels: number }; stamped: boolean };

const parts = <T>(list: readonly T[], size: number): T[][] => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));
const relKey = (a: string, type: string, b: string, h: string): string => `${a} ${type} ${b} ${h}`;

/** Compares the hashes that the database holds with the projection. It reads only. */
export async function difference(db: GraphClient, want: Pick<Projection, 'nodes' | 'rels'>, page: number): Promise<Difference> {
  const pages = async (text: string, take: (row: Record<string, any>) => void): Promise<void> => {
    for (let after = ''; ;) {
      const rows = await db.read(text, { after, limit: page });
      rows.forEach(take);
      if (rows.length < page) return;
      after = String(rows[rows.length - 1]!.id);
    }
  };
  const nodes = new Map(want.nodes.map((n) => [n.id, n]));
  const rels = new Map(want.rels.map((r) => [relKey(r.a, r.type, r.b, String(r.props.h)), r]));
  const out: Difference = { nodes: [], rels: [], goneNodes: [], goneRels: [], copies: [], extra: 0, stored: { nodes: 0, rels: 0 } };
  const found = new Map<string, number>();
  await pages(Q.READ_NODES, ({ id, h }) => {
    out.stored.nodes++;
    const n = nodes.get(id);
    if (!n) out.goneNodes.push(id); else if (n.props.h === h) nodes.delete(id);
  });
  await pages(Q.READ_RELS, ({ id, rels: held }) => {
    for (const r of held) {
      out.stored.rels++;
      const row = { a: id, type: r.type, b: r.b, h: r.h ?? '' };
      const key = relKey(row.a, row.type, row.b, row.h);
      const before = found.get(key) ?? 0;
      if (before) { out.extra++; if (before === 1) out.copies.push(row); } else if (!rels.delete(key)) { out.goneRels.push(row); continue; }
      found.set(key, before + 1);
    }
  });
  out.nodes = [...nodes.values()];
  out.rels = [...rels.values()];
  return out;
}

/** Brings the database to the projection. The first thing that it does is to ask the database whose it is. */
export async function sync(db: GraphClient, want: Projection, s: GraphSchema, o: SyncOptions): Promise<SyncResult> {
  const { batch = 1000, page = 5000, log = () => {} } = o;
  const [meta] = await db.read(Q.READ_STAMP);
  const [state] = await db.read(Q.READ_STATE);
  if (meta?.found === true ? meta.stamp !== o.stamp : Number(state?.others ?? 0) > 0) {
    log(`${BELONGS} no`);
    throw new Refused(meta?.found === true ? 'the database carries the stamp of another museum: set the four NEO4J_ secrets of this museum. Nothing was written'
      : 'the database has no stamp and is not empty, so nobody can say whose it is. Nothing was written');
  }
  if (meta?.found !== true) {
    const [claimed] = await db.write(Q.CLAIM, { stamp: o.stamp });
    if (claimed?.stamp !== o.stamp) { log(`${BELONGS} no`); throw new Refused('another museum put its stamp into the database at this moment. Nothing was written'); }
  }
  log(`${BELONGS} yes`);

  const d = await difference(db, want, page);
  // Nodes and relationships that no sync writes fill the database too. The two nodes of the stamp and of the heartbeat count, also before they are there.
  const [others, allNodes, allRels] = [state?.others, state?.all_nodes, state?.all_rels].map((x) => Number(x ?? 0)) as [number, number, number];
  const full = { nodes: Math.max(allNodes, others + 2), rels: allRels };
  const foreign = { nodes: Math.max(0, others - d.stored.nodes), rels: Math.max(0, allRels - d.stored.rels) };
  log(`The database holds ${d.stored.nodes} nodes and ${d.stored.rels} relationships. To write: ${d.nodes.length} nodes, ${d.rels.length} relationships. To remove: ${d.goneNodes.length} nodes, ${d.goneRels.length} relationships${d.extra ? `, and ${d.extra} second copies` : ''}.`);
  if (foreign.nodes || foreign.rels) log(`It also holds ${foreign.nodes} nodes and ${foreign.rels} relationships that no sync writes. They stay, and they count against its limits.`);
  const after = { nodes: want.nodes.length + full.nodes - d.stored.nodes, rels: want.rels.length + foreign.rels };
  if (after.nodes > s.limits.nodes || after.rels > s.limits.relationships) {
    throw new Refused(`the database would hold ${after.nodes} nodes and ${after.rels} relationships with what no sync writes, and its limits are ${s.limits.nodes} and ${s.limits.relationships}. No record was written or removed`);
  }
  // A relationship that changed counts as removed: its old row goes. A second copy does not: nothing is lost with it.
  for (const [what, gone, stored, most] of [['nodes', d.goneNodes.length, d.stored.nodes, LARGE_DELETE.nodes], ['relationships', d.goneRels.length, d.stored.rels, LARGE_DELETE.relationships]] as const) {
    if (!o.allowLargeDelete && (gone > most || gone > stored * LARGE_DELETE.share)) {
      throw new Refused(`the run would remove ${gone} of ${stored} stored ${what}, which is more than 2% or more than ${most}. If that is meant, start it again with allow_large_delete. No record was written or removed`);
    }
  }
  const result: SyncResult = { written: { nodes: d.nodes.length, rels: d.rels.length }, removed: { nodes: d.goneNodes.length, rels: d.goneRels.length + d.extra }, stamped: false };
  const same = !d.nodes.length && !d.rels.length && !d.goneNodes.length && !d.goneRels.length && !d.extra;
  if (same && !state?.loading && state?.rev === want.rev && state.commit === o.commit && state.engine === o.engine && Number(state.nodes) === want.nodes.length && Number(state.rels) === want.rels.length) {
    log('Nothing has changed since the last sync. Nothing was written.');
    return result;
  }

  const load = { stamp: o.stamp, rev: want.rev };
  if (!same) {
    const [marked] = await db.write(Q.MARK_LOADING, load);
    if (marked?.loading !== want.rev) throw new Refused('the stamp of this museum is gone from the database. No record was written or removed');
  }
  for (const text of Q.CONSTRAINTS) await db.write(text);
  const texts = Q.writeStatements(s);
  const add = async (): Promise<void> => {
    const nodes = Map.groupBy(d.nodes, (n) => n.cls);
    for (const [cls, rows] of nodes) for (const part of parts(rows, batch)) await db.write(texts.nodes[cls]!, { rows: part.map((n) => n.props) });
    const rels = Map.groupBy(d.rels, (r) => r.type);
    for (const [type, rows] of rels) for (const part of parts(rows, batch)) await db.write(texts.rels[type]!, { rows: part });
  };
  const remove = async (): Promise<void> => {
    for (const rows of parts(d.goneRels, batch)) await db.write(Q.REMOVE_RELS, { ...load, rows });
    for (const rows of parts(d.copies, batch)) await db.write(Q.REMOVE_COPIES, { ...load, rows });
    for (const ids of parts(d.goneNodes, batch)) await db.write(Q.REMOVE_NODES, { ...load, ids });
  };
  // The removals come last. Where old and new together would not fit into the database, they come first.
  const fits = full.nodes + d.nodes.length <= s.limits.nodes && full.rels + d.rels.length <= s.limits.relationships;
  for (const work of fits ? [add, remove] : [remove, add]) await work();

  const [count] = await db.read(Q.COUNT_ROWS);
  if (Number(count?.nodes) !== want.nodes.length || Number(count?.rels) !== want.rels.length) {
    throw new Refused(`after the run the database holds ${Number(count?.nodes)} nodes and ${Number(count?.rels)} relationships, and the projection has ${want.nodes.length} and ${want.rels.length}. The stamp was not renewed, and the graph service rests until a run ends well: start the run again`);
  }
  await db.write(Q.WRITE_STAMP, { meta: { id: 'sync', stamp: o.stamp, engine: o.engine, commit: o.commit, rev: want.rev, at: o.at, nodes: want.nodes.length, rels: want.rels.length } });
  log(`Written: ${d.nodes.length} nodes and ${d.rels.length} relationships. Removed: ${result.removed.nodes} nodes and ${result.removed.rels} relationships. The stamp is renewed.`);
  return { ...result, stamped: true };
}

/** Why this process may not write, or null. A real run is a run of the workflow that a person started on main of the museum's own repository. */
export function notTheWorkflow(env: Record<string, string | undefined>, repository: string): string | null {
  if (env.GITHUB_ACTIONS !== 'true' || env.GITHUB_EVENT_NAME !== 'workflow_dispatch') return 'a sync that writes is started by hand, as the workflow "Neo4j sync"';
  if (env.GITHUB_REPOSITORY !== repository) return `a sync that writes runs in ${repository} only (docs/decisions.md, E10)`;
  if (env.GITHUB_REF !== 'refs/heads/main') return 'a sync that writes runs on main only';
  return null;
}

type Deps = { env?: Record<string, string | undefined>; log?: (line: string) => void; open?: (env: Record<string, string | undefined>) => GraphClient };
/** The command. Returns the exit code. */
export async function main(argv: string[], { env = process.env, log = console.log, open = connect }: Deps = {}): Promise<number> {
  const a = parseArgs(argv, { values: ['min-nodes', 'summary', 'at', 'commit'], flags: ['plan-only', 'write', 'allow-large-delete'] }) as Record<string, string | undefined>;
  const usage = (message: string): never => { throw Object.assign(new Error(message), { usage: true }); };
  const least = wholeNumber(a['min-nodes'], 'min-nodes', { min: 1 }) ?? usage('--min-nodes is needed: the least number of nodes of this museum, a guard against records that are missing');
  if (a.write && a['plan-only']) usage('--write and --plan-only exclude each other');
  if (a.write) {
    if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(a.at ?? '')) usage('--write needs --at, the time of the run as YYYY-MM-DDTHH:MM:SSZ');
    if (!/^[0-9a-f]{40}$/.test(a.commit ?? '')) usage('--write needs --commit, the full commit of the records');
  }
  const say = (line: string): void => { log(line); if (a.summary) appendFileSync(a.summary, redact(`${line}\n\n`)); };
  const stop = (message: string): number => { log(`::error::${message}`); if (a.summary) appendFileSync(a.summary, redact(`Stopped: ${message}\n`)); return 1; };

  const { plan, projection, schema } = planData();
  say(planText(plan));
  const faults = planFaults(plan);
  if (plan.nodes < least) faults.push(`the projection has ${plan.nodes} nodes; the least is ${least}. Records may be missing from the checkout`);
  if (faults.length) return stop(faults.join('; '));
  if (!a.write) { say('This was a plan. No database was asked, and nothing was written.'); return 0; }

  const own = hosting(country().slug);
  const no = notTheWorkflow(env, own.repository);
  if (no) return stop(no);
  const { version } = JSON.parse(readFileSync(join(ENGINE, 'package.json'), 'utf8')) as { version: string };
  try {
    await sync(open(env), projection, schema, { stamp: own.environments.production.worker, engine: version, commit: a.commit!, at: a.at!, allowLargeDelete: Boolean(a['allow-large-delete']), log: say });
    return 0;
  } catch (error) {
    return stop(error instanceof Refused ? error.message : kindOf(error));
  }
}

/** Whatever escapes, its text stays here: it could name the host. The guard of every tool (tools/safety/guard.ts) prints such a text, so its listener goes. */
export function staySilent(): void {
  const quiet = (): never => { console.error('::error::the sync failed'); process.exit(1); };
  for (const event of ['uncaughtException', 'unhandledRejection']) process.removeAllListeners(event).on(event, quiet);
}

if (isMain(import.meta.url)) {
  staySilent();
  try {
    process.exitCode = await main(process.argv.slice(2));
  } catch (error) {
    // Everything of the database is caught above. What is left is a mistake of the command line or of the records.
    console.error((error as { usage?: boolean }).usage ? `${(error as Error).message}\n${USAGE}` : `::error::${(error as Error).message}`);
    process.exitCode = (error as { usage?: boolean }).usage ? 2 : 1;
  }
}

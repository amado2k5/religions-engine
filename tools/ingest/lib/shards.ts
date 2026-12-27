// Every record of the museum, each with the shard group ("object/selected-first") that it stands in. A run of the importer
// works on it in memory, and `write` puts back the groups that changed. Only the gate has the key that writing needs.
//
// A record may name another one that is not there: a step names what a later step brings, or the harvest withdrew it. Such an
// edge, picture or stop is OPEN. It is not written into data/; it waits in `ingest/state.json` with its place in the list, and is
// written when the other record stands. So the records do not depend on how often, or in how many runs, the steps ran.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { DATA } from '../../lib/paths.ts';
import { INGEST } from './harvest.ts';
import { readJsonl, recordLine, writeShards } from './jsonl.ts';
import { classOf, type Rec } from './types.ts';

export const STATE = join(INGEST, 'state.json');
type Lists = Pick<Rec, 'rel' | 'img' | 'stops'>;
const LISTS = ['rel', 'img', 'stops'] as const;
type Open = { [k in (typeof LISTS)[number]]?: [at: number, entry: unknown][] };
type State = {
  /** Which step made a shard: a step joins only to records of the steps before it. */
  shards: Record<string, string>;
  /** Records that were not written because the museum has them under another id. */
  heirs: Record<string, { to: string; step: string }>;
  open: Record<string, Open>;
};
const targetOf = (list: (typeof LISTS)[number], entry: unknown): string | undefined => (list === 'rel' ? (entry as [string, string])[1] : list === 'img' ? entry as string : (entry as { id?: string }).id);
const sorted = <T>(o: Record<string, T>): Record<string, T> => Object.fromEntries(Object.keys(o).sort().map((k) => [k, o[k]!]));

export class Shards {
  /** The records with their open entries. What is written is `view`. */
  readonly recs = new Map<string, Rec>();
  private shard = new Map<string, string>();
  private touched = new Set<string>();
  private state: State = { shards: {}, heirs: {}, open: {} };

  static load(dir: string = DATA, stateFile: string = STATE): Shards {
    const s = new Shards();
    if (existsSync(stateFile)) { const { shards, heirs, open } = JSON.parse(readFileSync(stateFile, 'utf8')) as State; s.state = { shards, heirs, open }; }
    if (!existsSync(dir)) return s;
    for (const cls of readdirSync(dir).sort()) {
      if (cls.startsWith('.')) continue;
      for (const f of readdirSync(join(dir, cls)).sort()) {
        const source = /^([^.].*)-\d\d\.jsonl$/.exec(f)?.[1];
        if (source) for (const r of readJsonl<Rec>(join(dir, cls, f))) { s.recs.set(r.id, s.opened(r)); s.shard.set(r.id, source); }
      }
    }
    return s;
  }

  /** The record with its open entries in their places. */
  private opened(rec: Rec): Rec {
    const open = this.state.open[rec.id];
    if (!open) return rec;
    const out = { ...rec } as Rec & Record<string, unknown>;
    for (const k of LISTS) {
      if (!open[k]?.length) continue;
      const list = [...((rec as Lists)[k] ?? [])] as unknown[];
      for (const [at, entry] of open[k]!) list.splice(at, 0, entry);
      (out as Record<string, unknown>)[k] = list;
    }
    return JSON.parse(recordLine(out)) as Rec;
  }

  /** What of a record can stand today, and what is open. */
  private split(rec: Rec): { rec: Rec; open?: Open } {
    let open: Open | undefined;
    let out = rec;
    for (const k of LISTS) {
      const list = (rec as Lists)[k] as unknown[] | undefined;
      if (!list) continue;
      const stay: unknown[] = [];
      list.forEach((entry, at) => {
        const to = targetOf(k, entry);
        const there = to === undefined ? undefined : this.recs.get(to);
        // A picture that may not be shown stands under no record.
        if (to !== undefined && (!there || (k === 'img' && there.flags?.includes('prophet-depiction')))) ((open ??= {})[k] ??= []).push([at, entry]);
        else stay.push(entry);
      });
      if (stay.length === list.length) continue;
      if (out === rec) out = { ...rec };
      if (stay.length) (out as Record<string, unknown>)[k] = stay; else delete (out as Record<string, unknown>)[k];
    }
    return { rec: out, ...(open ? { open } : {}) };
  }

  /** Every record as it is written today. */
  view(): Map<string, Rec> { return new Map([...this.recs].map(([id, r]) => [id, this.split(r).rec])); }
  seen(id: string): Rec | undefined { const r = this.recs.get(id); return r && structuredClone(this.split(r).rec); }
  /** What is open, as sentences for a person. */
  openRows(): string[] {
    return [...this.recs.values()].flatMap((r) => {
      const { open } = this.split(r);
      return [...(open?.rel ?? []).map(([, e]) => { const [p, to] = e as [string, string]; return `\`${r.id}\`: the edge ${p} to \`${to}\` is left out: there is no such record`; }),
        ...(open?.img ?? []).map(([, id]) => `\`${r.id}\`: the picture \`${id as string}\` is left out: ${this.recs.has(id as string) ? 'it is not shown' : 'there is no such record'}`),
        ...(open?.stops ?? []).map(([, s]) => `\`${r.id}\`: the stop \`${(s as { id: string }).id}\` is left out: there is no such record`)];
    }).sort();
  }

  shardOf(id: string): string | undefined { return this.shard.get(id); }
  stepOf(source: string): string | undefined { return this.state.shards[source]; }
  ofShard(source: string): Rec[] { return [...this.recs.values()].filter((r) => this.shard.get(r.id) === source); }

  /** Says that a step gives a shard, and which of its records stand under another id. */
  claim(source: string, step: string, heirs: ReadonlyMap<string, string>, whole: boolean): void {
    this.state.shards[source] = step;
    if (whole) for (const [id, h] of Object.entries(this.state.heirs)) if (h.step === `${step}/${source}`) delete this.state.heirs[id];
    for (const [id, to] of heirs) this.state.heirs[id] = { to, step: `${step}/${source}` };
  }
  heirOf(id: string): string | undefined { return this.recs.has(id) ? undefined : this.state.heirs[id]?.to; }

  /** Puts a record in. It counts as a change only when its line differs. True: it does. */
  put(rec: Rec, source: string = this.shard.get(rec.id) ?? ''): boolean {
    if (!source) throw new Error(`${rec.id} has no shard`);
    const next = JSON.parse(recordLine(rec)) as Rec;
    const old = this.recs.get(rec.id);
    if (old && this.shard.get(rec.id) === source && JSON.stringify(old) === JSON.stringify(next)) return false;
    this.recs.set(rec.id, next);
    this.shard.set(rec.id, source);
    this.touched.add(`${classOf(rec.id)}/${source}`);
    return true;
  }

  drop(id: string): void {
    const source = this.shard.get(id);
    if (source === undefined) return;
    this.recs.delete(id);
    this.shard.delete(id);
    this.touched.add(`${classOf(id)}/${source}`);
  }

  /** Writes the groups that changed; a group without a record has no file. Returns their names. */
  write(key: symbol, dir: string = DATA, stateFile: string = STATE): string[] {
    const open: Record<string, Open> = {};
    const groups = new Map<string, Rec[]>();
    for (const r of this.recs.values()) {
      const name = `${classOf(r.id)}/${this.shard.get(r.id)!}`;
      const now = this.split(this.led(r));
      if (now.open) open[r.id] = now.open;
      const of = groups.get(name) ?? [];
      groups.set(name, of);
      of.push(now.rec);
      // Another record came or went: the group is written again, though this record did not change.
      if (JSON.stringify(now.open) !== JSON.stringify(this.state.open[r.id])) this.touched.add(name);
    }
    const written = [...this.touched].sort();
    for (const g of written) {
      const [cls, source] = [g.slice(0, g.indexOf('/')), g.slice(g.indexOf('/') + 1)];
      const recs = groups.get(g);
      if (recs?.length) { writeShards(cls, source, recs, undefined, key); continue; }
      if (existsSync(join(dir, cls))) for (const f of readdirSync(join(dir, cls))) if (f.startsWith(`${source}-`) && /^-\d\d\.jsonl$/.test(f.slice(source.length))) rmSync(join(dir, cls, f));
    }
    this.touched.clear();
    const alive = new Set(this.shard.values());
    this.state = { shards: sorted(Object.fromEntries(Object.entries(this.state.shards).filter(([s]) => alive.has(s)))), heirs: sorted(this.state.heirs), open: sorted(open) };
    if (existsSync(dirname(stateFile))) {
      mkdirSync(dirname(stateFile), { recursive: true });
      writeFileSync(stateFile, JSON.stringify({ v: 1, about: 'What the import remembers between two runs: the step of each shard, the records that stand under another id, and the edges and pictures that wait for a record. Written by "museum ingest"; never by hand.', ...this.state }, null, 1) + '\n');
    }
    return written;
  }

  /** An edge to a record that stands under another id leads to that one. */
  private led(r: Rec): Rec {
    if (!r.rel?.some((e) => this.heirOf(e[1]))) return r;
    const next = { ...r, rel: r.rel.map((e): typeof e => { const to = this.heirOf(e[1]); return to && to !== r.id ? (e[2] ? [e[0], to, e[2]] : [e[0], to]) : e; }) };
    this.recs.set(r.id, next);
    this.touched.add(`${classOf(r.id)}/${this.shard.get(r.id)!}`);
    return next;
  }
}

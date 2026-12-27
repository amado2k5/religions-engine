// A stand-in for Neo4j's Query API: a `fetch` that plays `POST /db/<database>/query/v2` over a graph kept in Maps.
//
// It knows the statements of the graph Worker (workers/graph/src/statements.js) by name. Each one is done in plain
// JavaScript on the stored nodes and relationships, with the same order of rows that the Cypher text asks for. A
// statement that it does not know is answered as Neo4j answers a syntax error, so a test fails loudly.
//
// The graph is loaded in one of two ways. load() lays records out with the projection of tools/graph/ and writes the Meta
// node of a sync. client() is the door of the real sync (tools/graph/neo4j.ts): it does the statements of
// tools/graph/statements.ts on the same stored graph and records every one of them, with its parameters, in `sent`.
import { project, readGraphSchema } from '../../tools/graph/project.ts';
import * as Q from '../../tools/graph/statements.ts';
import { ENGINE } from '../../tools/lib/paths.ts';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const CARD = ['id', 'cls', 'kind', 'label', 'imp', 'start', 'end', 'lat', 'lon', 'own'];
/** The qualifiers of a relationship as the statements ask for them. */
const quals = ({ props }) => Object.fromEntries(['from', 'to', 'role', 'cert', 'note', 'from_precision', 'to_precision', 'from_note', 'to_note'].map((k) => [k, props[k] ?? null]));
const squeeze = (text) => text.replace(/\s+/g, ' ').trim();
const byText = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
/** Cypher puts null last in an ascending order. */
function byValue(a, b) {
  if (a === b) return 0;
  if (a === null || a === undefined) return 1;
  if (b === null || b === undefined) return -1;
  return typeof a === 'number' && typeof b === 'number' ? a - b : byText(String(a), String(b));
}
const order = (...pairs) => {
  for (const [a, b] of pairs) { const c = byValue(a, b); if (c) return c; }
  return 0;
};

const base = (name) => JSON.parse(readFileSync(join(ENGINE, 'schema', `${name}.json`), 'utf8'));
/** The engine's graph schema with one step that takes every record, in the order of the ids. */
export const PLAIN = readGraphSchema({ ...base('graph'), steps: [{ name: 'all', where: { imp: [1, 2, 3] } }] },
  Object.keys(base('classes').classes), Object.keys(base('predicates').predicates));
const NO_LIMIT = { nodes: Infinity, relationships: Infinity };

/**
 * options: username, password, database; `statements` (the STATEMENTS object of the Worker) and `lists` (the lists of the same module that
 * the path, lineage and provenance statements are made from).
 */
export class FakeNeo4j {
  /** The stored graph: id -> { labels, props }, id -> props, and { a, type, b, props }. */
  nodes = new Map();
  meta = new Map();
  rels = [];
  /** Nodes with a label that the sync does not write, as another museum's database has. */
  foreign = 0;
  /** Relationships between such nodes. */
  foreignRels = 0;
  calls = [];
  /**
   * Prepared failures. The next request consumes one instead of running its statement: { kind: 'network', code } or
   * { kind: 'timeout' } or { kind: 'status', status, body } or { kind: 'neo4j', code, message, status }.
   */
  failures = [];
  /** How many statements changed the stored graph. */
  writes = 0;
  /** What the sync sent through client(): { mode: 'read' | 'write', text, params }. */
  sent = [];
  /** The constraints and the indexes that the sync made. */
  schema = new Set();
  #byText = new Map();
  #lists;

  constructor(options = {}) {
    this.username = options.username ?? 'reader';
    this.password = options.password ?? 'not-a-real-password';
    this.database = options.database ?? 'testdb';
    this.#lists = options.lists;
    for (const [name, text] of Object.entries(options.statements ?? {})) this.#byText.set(squeeze(text), name);
  }

  get authorization() {
    return 'Basic ' + Buffer.from(`${this.username}:${this.password}`, 'utf8').toString('base64');
  }

  /**
   * Puts records into the database, in place of what is there, and writes the mark of a sync. Returns { rev, nodes, rels }.
   * What the projection leaves out is left out here too: the classes that make no node, an edge to a record that is not
   * there, and the edges that are a property of the node.
   */
  load(records, { stamp, commit = '0'.repeat(40), at = new Date().toISOString() }) {
    const { nodes, rels, rev } = project(records, PLAIN, NO_LIMIT);
    this.nodes = new Map(nodes.map((n) => [n.id, { labels: new Set(['Record', PLAIN.labels[n.cls]]), props: n.props }]));
    this.rels = rels.map((r) => ({ ...r }));
    this.meta.set('sync', { ...this.meta.get('sync'), id: 'sync', stamp, commit, rev, at, nodes: this.nodes.size, rels: this.rels.length });
    this.writes += 1;
    return { rev, nodes: this.nodes.size, rels: this.rels.length };
  }

  /** The `fetch` to hand to the Worker. */
  fetch = async (url, init = {}) => {
    const headers = new Headers(init.headers);
    const body = JSON.parse(String(init.body ?? '{}'));
    const statement = String(body.statement ?? '');
    this.calls.push({ url: String(url), statement, parameters: body.parameters ?? {}, authorization: headers.get('authorization') ?? '', maxExecutionTime: body.maxExecutionTime });
    const failure = this.failures.shift();
    if (failure?.kind === 'network') throw Object.assign(new TypeError('fetch failed'), { cause: Object.assign(new Error('getaddrinfo'), { code: failure.code ?? 'ECONNRESET' }) });
    if (failure?.kind === 'timeout') throw new DOMException('The operation was aborted due to timeout', 'TimeoutError');
    if (failure?.kind === 'status') return new Response(failure.body ?? '<html>upstream said no</html>', { status: failure.status });
    if (failure?.kind === 'neo4j') return this.#error(failure.status ?? 400, failure.code, failure.message);
    if (new URL(String(url)).pathname !== `/db/${this.database}/query/v2`) return this.#error(404, 'Neo.ClientError.Database.DatabaseNotFound', 'no such database');
    if (headers.get('authorization') !== this.authorization) return this.#error(401, 'Neo.ClientError.Security.Unauthorized', 'Invalid credential.');
    let rows;
    try {
      rows = this.#run(squeeze(statement), body.parameters ?? {});
    } catch (e) {
      return this.#error(400, 'Neo.ClientError.Statement.SyntaxError', e instanceof Error ? e.message : String(e));
    }
    const fields = rows.length ? Object.keys(rows[0]) : [];
    return new Response(JSON.stringify({ data: { fields, values: rows.map((r) => fields.map((f) => r[f] ?? null)) }, bookmarks: [] }),
      { status: 202, headers: { 'content-type': 'application/json' } });
  };

  /**
   * The door of the sync. `fail` may throw before a statement is done: fail({ mode, text, params, n }), where n counts from 1.
   * A statement that is not one of the sync's, or a write through read(), throws as Neo4j does.
   */
  client({ fail = () => {}, schema = PLAIN } = {}) {
    const texts = Q.writeStatements(schema);
    const label = new Map(Object.entries(texts.nodes).map(([cls, text]) => [text, schema.labels[cls]]));
    const type = new Map(Object.entries(texts.rels).map(([t, text]) => [text, t]));
    const reads = new Set([Q.READ_STAMP, Q.READ_STATE, Q.READ_NODES, Q.READ_RELS, Q.COUNT_ROWS]);
    const run = (mode, text, given = {}) => {
      // As it goes over the wire: nothing of the caller is kept by reference.
      const params = structuredClone(given);
      this.sent.push({ mode, text, params });
      fail({ mode, text, params, n: this.sent.length });
      if (reads.has(text) !== (mode === 'read')) throw Object.assign(new Error('fake: a write in a reading transaction, or the other way round'), { code: 'Neo.ClientError.Statement.AccessMode' });
      if (mode === 'write') this.writes++;
      const m = this.meta.get('sync');
      const ownLoad = () => m && m.stamp === params.stamp && m.loading === params.rev;
      const after = () => [...this.nodes.keys()].filter((id) => id > params.after).sort(byText).slice(0, params.limit);
      if (label.has(text)) {
        for (const row of params.rows) this.nodes.set(row.id, { labels: new Set(['Record', label.get(text)]), props: row });
        return [];
      }
      if (type.has(text)) {
        const held = new Set(this.rels.filter((r) => r.type === type.get(text)).map((r) => `${r.a} ${r.b} ${r.props.h}`));
        for (const { a, b, props } of params.rows) {
          if (!this.nodes.has(a) || !this.nodes.has(b) || held.has(`${a} ${b} ${props.h}`)) continue;
          held.add(`${a} ${b} ${props.h}`);
          this.rels.push({ a, type: type.get(text), b, props });
        }
        return [];
      }
      if (Q.CONSTRAINTS.includes(text)) { this.schema.add(text); return []; }
      switch (text) {
        case Q.READ_STAMP: return [{ found: Boolean(m), stamp: m?.stamp ?? null, commit: m?.commit ?? null, rev: m?.rev ?? null }];
        case Q.READ_STATE: return [{ ...Object.fromEntries(['engine', 'commit', 'rev', 'nodes', 'rels'].map((k) => [k, m?.[k] ?? null])), loading: m?.loading ?? null, others: this.nodes.size + this.foreign, all_nodes: this.nodes.size + this.foreign + this.meta.size, all_rels: this.rels.length + this.foreignRels }];
        case Q.CLAIM: if (!m) this.meta.set('sync', { id: 'sync', stamp: params.stamp }); return [{ stamp: this.meta.get('sync').stamp }];
        case Q.MARK_LOADING:
          if (m?.stamp !== params.stamp) return [];
          this.meta.set('sync', { ...m, loading: params.rev });
          return [{ loading: params.rev }];
        case Q.WRITE_STAMP: this.meta.set('sync', params.meta); return [{ rev: params.meta.rev }];
        case Q.READ_NODES: return after().map((id) => ({ id, h: this.nodes.get(id).props.h ?? null }));
        case Q.READ_RELS: {
          const held = Map.groupBy(this.rels, (r) => r.a);
          return after().map((id) => ({ id, rels: (held.get(id) ?? []).map((r) => ({ type: r.type, b: r.b, h: r.props.h ?? null })) }));
        }
        case Q.COUNT_ROWS: return [{ nodes: this.nodes.size, rels: this.rels.length }];
        case Q.REMOVE_RELS: {
          if (!ownLoad()) return [];
          const gone = new Set(params.rows.map((r) => `${r.a} ${r.type} ${r.b} ${r.h}`));
          this.rels = this.rels.filter((r) => !gone.has(`${r.a} ${r.type} ${r.b} ${r.props.h ?? ''}`));
          return [];
        }
        case Q.REMOVE_COPIES: {
          if (!ownLoad()) return [];
          const asked = new Set(params.rows.map((r) => `${r.a} ${r.type} ${r.b} ${r.h}`));
          const kept = new Set();
          this.rels = this.rels.filter((r) => {
            const key = `${r.a} ${r.type} ${r.b} ${r.props.h ?? ''}`;
            if (!asked.has(key)) return true;
            return !kept.has(key) && Boolean(kept.add(key));
          });
          return [];
        }
        case Q.REMOVE_NODES: {
          if (!ownLoad()) return [];
          const gone = new Set(params.ids);
          for (const id of gone) this.nodes.delete(id);
          this.rels = this.rels.filter((r) => !gone.has(r.a) && !gone.has(r.b));
          return [];
        }
      }
      throw Object.assign(new Error(`fake: unknown statement of the sync: ${text.slice(0, 120)}`), { code: 'Neo.ClientError.Statement.SyntaxError' });
    };
    return { read: async (text, params) => run('read', text, params), write: async (text, params) => run('write', text, params) };
  }

  #error(status, code, message) {
    return new Response(JSON.stringify({ errors: [{ code, message }] }), { status, headers: { 'content-type': 'application/json' } });
  }

  // ---------- the stored graph ----------

  #card(id, extra = {}) {
    const props = this.nodes.get(id).props;
    return { ...Object.fromEntries(CARD.map((k) => [k, props[k] ?? null])), ...extra };
  }
  #touching(id) {
    const out = [];
    for (const rel of this.rels) {
      if (rel.a === id) out.push({ rel, other: rel.b, dir: 'out' });
      else if (rel.b === id) out.push({ rel, other: rel.a, dir: 'in' });
    }
    return out;
  }
  /** The least number of steps from `start` to every record that `step` reaches, at most `max` steps. */
  #depths(start, max, step) {
    const depth = new Map([[start, 0]]);
    let frontier = [start];
    for (let d = 1; d <= max && frontier.length; d++) {
      const next = [];
      for (const id of frontier) for (const to of step(id)) if (!depth.has(to)) { depth.set(to, d); next.push(to); }
      frontier = next;
    }
    depth.delete(start);
    return depth;
  }

  // ---------- the statements ----------

  #run(text, p) {
    const name = this.#byText.get(text);
    if (!name) throw new Error(`fake: unknown statement: ${text.slice(0, 120)}`);
    return this.#worker(name, p);
  }

  #worker(name, p) {
    const lists = this.#lists;
    if (!lists) throw new Error('fake: the Worker statements need the lists of the statements module');
    switch (name) {
      case 'REVISION': {
        const m = this.meta.get('sync');
        return [{ found: Boolean(m), stamp: m?.stamp ?? null, rev: m?.rev ?? null, commit: m?.commit ?? null, at: m?.at ?? null, loading: m?.loading ?? null }];
      }
      case 'HEALTH': {
        const m = this.meta.get('sync');
        return [{
          nodes: this.nodes.size + this.meta.size + this.foreign, rels: this.rels.length + this.foreignRels, found: Boolean(m), stamp: m?.stamp ?? null, commit: m?.commit ?? null, rev: m?.rev ?? null,
          synced: m?.at ?? null, records: m?.nodes ?? null, edges: m?.rels ?? null, loading: m?.loading ?? null, heartbeat: this.meta.get('heartbeat')?.at ?? null,
        }];
      }
      case 'STAMP': {
        const m = this.meta.get('sync');
        return [{ found: Boolean(m), stamp: m?.stamp ?? null, commit: m?.commit ?? null, rev: m?.rev ?? null }];
      }
      case 'HEARTBEAT': {
        this.writes++;
        this.meta.set('heartbeat', { id: 'heartbeat', at: p.at });
        return [{ at: p.at }];
      }
      case 'SEARCH': {
        const rank = (key) => (key === p.q ? 0 : key.startsWith(p.q) ? 1 : 2);
        return [...this.nodes.values()].map((n) => n.props)
          .filter((n) => n.key.startsWith(p.q) || n.key.includes(p.word))
          .sort((x, y) => order([rank(x.key), rank(y.key)], [x.imp, y.imp], [[...x.key].length, [...y.key].length], [x.id, y.id]))
          .slice(0, p.limit).map((n) => ({ record: this.#card(n.id) }));
      }
      case 'RECORDS':
        return p.ids.map((id) => ({ id, record: this.nodes.has(id) ? this.#card(id) : null }));
      case 'NEIGHBOURS': {
        if (!this.nodes.has(p.id)) return [];
        const rows = this.#touching(p.id).map((t) => ({ ...t, m: this.nodes.get(t.other).props }))
          .sort((x, y) => order([x.m.imp, y.m.imp], [x.m.label, y.m.label], [x.m.id, y.m.id], [x.rel.props.h, y.rel.props.h]));
        const groups = new Map();
        for (const row of rows) {
          const key = `${row.rel.type} ${row.dir}`;
          const group = groups.get(key) ?? { type: row.rel.type, dir: row.dir, total: 0, items: [] };
          group.total++;
          if (group.items.length < p.limit) {
            const { id, cls, kind, label, imp, start, end } = this.#card(row.other);
            group.items.push({ id, cls, kind, label, imp, start, end, ...quals(row.rel) });
          }
          groups.set(key, group);
        }
        return [{ record: this.#card(p.id), groups: [...groups.values()] }];
      }
      case 'PATH_DIRECT':
      case 'PATH_HOLDER':
      case 'PATH_ANY': {
        if (!this.nodes.has(p.from) || !this.nodes.has(p.to)) return [];
        const out = name === 'PATH_ANY' ? [] : name === 'PATH_HOLDER' ? lists.NAMESAKE_TYPES : [...lists.NAMESAKE_TYPES, ...lists.KEPT_TYPES];
        const allowed = new Set(lists.REL_TYPES.filter((t) => !out.includes(t)));
        const step = (id) => this.#touching(id).filter((t) => allowed.has(t.rel.type));
        const depth = this.#depths(p.from, 6, (id) => step(id).map((t) => t.other));
        const length = depth.get(p.to);
        if (length === undefined) return [];
        depth.set(p.from, 0);
        // Every shortest path, relationship by relationship: walk back from the end through records one step nearer.
        const paths = [];
        const walk = (id, nodes, rels) => {
          if (id === p.from) { paths.push({ nodes: [id, ...nodes], rels }); return; }
          for (const t of step(id)) if (depth.get(t.other) === depth.get(id) - 1) walk(t.other, [id, ...nodes], [t.rel, ...rels]);
        };
        walk(p.to, [], []);
        return paths.slice(0, p.limit).map((path) => ({
          nodes: path.nodes.map((id) => this.#card(id)),
          steps: path.rels.map((r) => ({ type: r.type, a: r.a, b: r.b, ...quals(r) })),
          length,
        }));
      }
      case 'LINEAGE_BACK':
      case 'LINEAGE_FORWARD': {
        if (!this.nodes.has(p.id)) return [];
        const rows = [];
        for (const type of lists.LINEAGE_TYPES) {
          const next = (id) => this.#touching(id).filter((t) => t.rel.type === type && t.dir === (name === 'LINEAGE_BACK' ? 'out' : 'in')).map((t) => t.other);
          const found = [...this.#depths(p.id, 40, next)].sort((x, y) => x[1] - y[1] || byText(x[0], y[0])).slice(0, p.limit);
          for (const [id, depth] of found) {
            const { cls, kind, label, imp, start, end } = this.#card(id);
            rows.push({ type, id, cls, kind, label, imp, start, end, depth });
          }
        }
        return rows;
      }
      case 'LINEAGE_EDGES': {
        const ids = new Set(p.ids);
        return this.rels.filter((r) => lists.LINEAGE_TYPES.includes(r.type) && ids.has(r.a) && ids.has(r.b))
          .sort((x, y) => order([x.type, y.type], [x.a, y.a], [x.b, y.b], [x.props.h, y.props.h]))
          .map((r) => ({ type: r.type, a: r.a, b: r.b, ...quals(r) }));
      }
      case 'PROVENANCE': {
        if (!this.nodes.has(p.id)) return [];
        const up = (id) => this.#touching(id).filter((t) => t.dir === 'out' && lists.UPWARD_TYPES.includes(t.rel.type));
        // Every way upward, as the pattern of the statement gives it: a relationship once in a way, at most eight steps.
        const ways = (id, rels = []) => (rels.length === 8 ? [] : up(id).filter((t) => !rels.includes(t.rel)).flatMap((t) => [{ id: t.other, rel: t.rel, depth: rels.length + 1 }, ...ways(t.other, [...rels, t.rel])]));
        const links = this.#touching(p.id).filter((t) => t.dir === 'out' && lists.PROVENANCE_TYPES.includes(t.rel.type))
          .sort((x, y) => order([x.rel.type, y.rel.type], [x.other, y.other], [x.rel.props.h, y.rel.props.h])).slice(0, p.limit)
          .map((t) => ({
            type: t.rel.type, ...quals(t.rel), target: this.#card(t.other),
            chain: ways(t.other).map(({ id, rel, depth }) => {
              const { cls, kind, label, imp, lat, lon } = this.#card(id);
              return { id, cls, kind, label, imp, lat, lon, depth, type: rel.type, of: rel.a, ...quals(rel) };
            }).slice(0, p.chain),
          }));
        return [{ record: this.#card(p.id), links }];
      }
    }
    throw new Error(`fake: no stand-in for the statement ${name}`);
  }
}

/** A Workers cache kept in a Map: `match` and `put` by the address of the key request. */
export class FakeCache {
  store = new Map();
  async match(key) {
    return this.store.get(key.url)?.clone();
  }
  async put(key, response) {
    this.store.set(key.url, response);
  }
}

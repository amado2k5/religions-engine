// The importer of chosen records: `ingest/selected/<list>.json` of the museum names a small number of manifest lines, and gives for
// each record the fields that a person or a model wrote by hand. Its contract is contracts/selected.md. It is how a museum gets
// its first records; the importers of whole families come later.
//
// The list decides nothing that a rule decides: the licence, the flags, the joins, the names and the ledger are the gate's
// (lib/gate.ts). A statement of the list that rests on a line which the harvest took back goes with the line.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { baseOfMediaId } from '../check/media-review.ts';
import { sourceFaults } from '../check/records.ts';
import { readSubjects, type Subject } from '../check/museum.ts';
import { country } from '../lib/config.mjs';
import { ROOT } from '../lib/paths.ts';
import { schema } from '../lib/schema.ts';
import { FORMAT } from '../media/lib/format.ts';
import { MIN_SIDE } from '../media/lib/probe.ts';
import { widthsFor } from '../media/lib/widths.ts';
import type { FlagText } from './lib/flags.ts';
import { Gate, type ImportRun, type ReadId } from './lib/gate.ts';
import { descriptionsIn, identifierFits, jsonOf } from './lib/identifiers.ts';
import { needsTerms, unsettled, verdictWith, type Terms } from './lib/licence-class.ts';
import { withoutRows } from './lib/ledger.ts';
import { NO_PICTURES_FILE, pictureBarred } from './lib/picture-barred.ts';
import { isSlug } from './lib/slug.ts';
import { CLASSES, type DateV, type Rec, type Rel, type Src } from './lib/types.ts';
import type { Importer } from './run.ts';

/** A row of `src` in a list. `line` is the manifest path (or the paths) that the row stands for; without it the row names a page or a number in a source that the museum has. */
export type ListSrc = Omit<Src, 'at'> & { line?: string | string[] };
/** An edge to a record that is known by a name only: the gate looks for it, and joins it when the years and the description agree too. */
export type NamedRel = { rel: string; name: string; class: string | string[]; start?: DateV; end?: DateV; desc?: string; /** An identifier joins when its file has it beside this name. */ ext?: Record<string, ReadId>; q?: Record<string, unknown> };
export type ListRecord = Omit<Rec, 'src' | 'rel' | 'ext' | 'prov' | 'file' | 'lic' | 'note' | 'aliases'> & {
  /** The `local_path` of the harvest file that the record came from. It is the line of the first source, and it must be there and finished: see section 2 of the contract. */
  file?: string;
  /** For a file whose line does not settle the licence: the class of this record's part, and the words of the line's note that say so. */
  lic?: string; note?: string;
  /** Why the record names no file: it is the museum's own choice. */
  unfiled?: string;
  src: ListSrc[]; rel?: (Rel | NamedRel)[];
  /** An identifier of another system, with the file in which a tool reads it and its name. */
  ext?: Record<string, ReadId>;
};
export type SelectedList = { v: 1; about: string; by: string; model?: string; records: ListRecord[] };

const KEYS = new Set(['id', 'kind', 'label', 'names', 'desc', 'tie', 'start', 'end', 'dated', 'said', 'geo', 'geop', 'rel', 'facts', 'stops', 'ext', 'img', 'credit', 'page', 'src', 'imp', 'flags', 'x', 'own', 'file', 'lic', 'note', 'unfiled']);
const pathsOf = (s: ListSrc): string[] => (s.line === undefined ? [] : Array.isArray(s.line) ? s.line : [s.line]);
const isNamed = (e: Rel | NamedRel): e is NamedRel => !Array.isArray(e);

/** The shared subjects of the registry, and the museum that asks. */
export type Family = { slug: string; subjects: readonly Pick<Subject, 'id' | 'home'>[] };
/** What is wrong with the key `own` of a record: it says whose subject the record tells, so the registry has the last word. Pure. */
export function ownFault(r: Pick<ListRecord, 'id' | 'own' | 'tie'>, { slug, subjects }: Family): string | undefined {
  const subject = subjects.find((s) => s.id === r.id);
  const home = subject?.home;
  if (r.own === undefined) return home && home !== slug ? `is a shared subject whose home is "${home}" (registry/subjects.json): the record must carry "own": "${home}"` : undefined;
  if (!subject) return '"own" is for a shared subject of registry/subjects.json of the engine, and this id is none of them';
  if (!home) return '"own" is wrong here: the subject has no home, and each museum tells it as its own';
  if (home === slug) return '"own" is wrong here: this museum is the home of the subject';
  if (r.own !== home) return `"own" is ${JSON.stringify(r.own)}, and the home of the subject is "${home}" (registry/subjects.json)`;
  return typeof r.tie === 'string' && r.tie.trim() ? undefined : `belongs to "${home}" and does not state its tie to this country ("tie")`;
}

/** What is wrong with a list. Pure. A record is named by its place when its id is not usable. */
export function listFaults(list: SelectedList, predicates: Record<string, unknown>, kinds: Record<string, Record<string, unknown>>, family: Family = { slug: '', subjects: [] }): string[] {
  const out: string[] = [];
  if (list?.v !== 1 || !Array.isArray(list.records)) return ['the list is { "v": 1, "about", "by", "records": [ … ] }'];
  for (const k of ['about', 'by'] as const) if (typeof list[k] !== 'string' || !list[k].trim()) out.push(`"${k}" must say ${k === 'by' ? 'who chose the records and wrote their fields' : 'what the list is'}`);
  const seen = new Set<string>();
  list.records.forEach((r, i) => {
    const cls = typeof r?.id === 'string' ? r.id.slice(0, r.id.indexOf('/')) : '';
    if (!CLASSES.includes(cls) || !isSlug(r.id.slice(cls.length + 1))) return void out.push(`record ${i + 1}: "id" is <class>/<slug>`);
    const bad = (what: string) => { out.push(`${r.id}: ${what}`); };
    if (seen.has(r.id)) bad('is there twice');
    seen.add(r.id);
    for (const k of Object.keys(r)) if (!KEYS.has(k)) bad(`the key "${k}" is not one that a list gives`);
    if (typeof r.label !== 'string' || !r.label.trim()) bad('has no label');
    const own = ownFault(r, family);
    if (own) bad(own);
    if (!kinds[cls]?.[r.kind]) bad(`"${r.kind}" is no kind of ${cls}`);
    if (!Array.isArray(r.src) || !r.src.length) return void bad('has no source');
    for (const k of ['file', 'lic', 'note', 'unfiled'] as const) if (r[k] !== undefined && (typeof r[k] !== 'string' || !r[k].trim())) bad(`"${k}" must be a text`);
    if (r.file !== undefined && r.src[0]!.line !== undefined) bad('"file" is the line of the first source, and that source names a "line" too: keep one');
    if (r.file !== undefined && r.unfiled !== undefined) bad('"unfiled" says why a record names no file, and this one names one');
    if ((r.lic === undefined) !== (r.note === undefined)) bad('"lic" and "note" stand together: the class of the part, and the words of the line that say so');
    if (r.lic !== undefined && (r.file === undefined || cls === 'media')) bad('"lic" is for a record with a "file" that holds more than one licence; otherwise it comes from the manifest line');
    for (const [n, s] of r.src.entries()) {
      if (!/^source\/[a-z0-9-]+$/.test(s?.id ?? '')) bad(`src ${n}: "id" is the record of a source`);
      if ('at' in s) bad(`src ${n}: "at" comes from the manifest line`);
      if (!pathsOf(s).length && !(n === 0 && r.file) && !s.loc && !s.url) bad(`src ${n}: names neither a manifest line nor a place in the source ("loc")`);
    }
    for (const e of r.rel ?? []) {
      const p = isNamed(e) ? e.rel : e[0];
      if (!Object.hasOwn(predicates, p)) bad(`"${p}" is no predicate`);
      if (isNamed(e)) for (const [k, x] of Object.entries(e.ext ?? {})) if (typeof x?.id !== 'string' || typeof x.line !== 'string') bad(`the edge ${p}, ext ${k}: { "id", "line" }: no identifier is typed, it is read in the file of a line`);
      if (isNamed(e) && (typeof e.name !== 'string' || !e.name.trim() || !e.class)) bad(`the edge ${p} needs a "name" and a "class"`);
    }
    // The same rule as the check `sources`: with two sources or more, every statement says which one.
    const rel = (r.rel ?? []).map((e): Rel => (isNamed(e) ? [e.rel, `"${e.name}"`, e.q] : e));
    for (const f of sourceFaults({ ...r, rel, src: r.src } as unknown as Rec, new Set(r.src.map((s) => s.id)))) out.push(f);
    for (const [k, e] of Object.entries(r.ext ?? {})) if (typeof e?.id !== 'string' || typeof e.line !== 'string') bad(`ext ${k}: { "id", "line" }: no identifier is typed, it is read in the file of a line`);
    if (cls === 'media') {
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)+$/.test(r.id.slice(6))) bad('the id of a picture has two parts or more ("media/met-546454")');
      if (r.file === undefined && pathsOf(r.src[0]!).length !== 1) bad('the first source of a picture names one line: that of its file');
    }
  });
  return out;
}

const V = 2;
const listOf = (step: { list?: string }): string => `ingest/selected/${step.list}.json`;
function parse(text: string, file: string): SelectedList {
  if (!text) throw new Error(`the museum has no ${file}`);
  let list: SelectedList;
  try { list = JSON.parse(text) as SelectedList; } catch (e) { throw new Error(`${file}: ${(e as Error).message}`); }
  const { subjects, faults: unread } = readSubjects();
  if (!subjects) throw new Error(`registry/subjects.json of the engine:\n  ${unread.join('\n  ')}`);
  const faults = listFaults(list, schema('predicates').predicates, schema('kinds').kinds, { slug: country().slug, subjects });
  if (faults.length) throw new Error(`${file}:\n  ${faults.join('\n  ')}`);
  for (const r of list.records) if (r.file !== undefined) r.src[0] = { ...r.src[0]!, line: r.file };
  return list;
}
const wanted = (list: SelectedList): string[] => [...new Set(list.records.flatMap((r) => [...r.src.flatMap(pathsOf), ...Object.values(r.ext ?? {}).map((e) => e.line), ...(r.rel ?? []).flatMap((e) => (isNamed(e) ? Object.values(e.ext ?? {}).map((x) => x.line) : []))]))].sort();

/**
 * The file that a record names must be there today, whole, with a licence that says something of this record. Undefined: the record can
 * be made. False: the harvest took the file back, and the record goes with it. A text stops the step.
 */
function fileFault(gate: Gate, run: ImportRun, r: ListRecord): string | false | undefined {
  if (r.file === undefined) return undefined;
  const { state } = gate.stateOf(r.file);
  if (state === 'withdrawn' || state === 'blocked') return false;
  if (state === 'none') return `${r.id}: no manifest has a line for its file ${r.file}`;
  if (state === 'waiting') return `${r.id}: its file ${r.file} is not there as its line says it (missing, or another size or checksum)`;
  const line = run.harvest.find(r.file)!.line;
  if (!needsTerms(line) && r.lic === undefined) return r.id.startsWith('media/') || gate.mayUse(r.file) ? undefined : `${r.id}: its file ${r.file} may not be used: ${verdictWith(line).look ?? 'its licence is closed'}`;
  if (!needsTerms(line)) return `${r.id}: the line of ${r.file} settles its licence ("${line.license_class}"), so the record states none: take "lic" and "note" out`;
  if (r.lic === undefined) return `${r.id}: its file ${r.file} ${unsettled(line)}: the record must state its own "lic", and in "note" the words of the line that say so`;
  const { look } = verdictWith(line, { lic: r.lic, note: r.note! });
  return look === undefined ? undefined : `${r.id}: "lic" and "note" are refused: ${look}`;
}

/** One record of a list as the gate takes it, or undefined when nothing that it rests on can be used today. */
async function make(gate: Gate, run: ImportRun, item: ListRecord, set: string, prov: Rec['prov']): Promise<void> {
  const { src: rows, rel, ext, file: _file, lic, note, unfiled: _unfiled, ...fields } = item;
  const terms: Terms | undefined = lic !== undefined && note !== undefined ? { lic, note } : undefined;
  const what = `\`${item.id}\``;
  const media = item.id.startsWith('media/');
  const old = run.record(item.id);
  // The rows whose line is gone, blocked or not finished. An identifier file is a line too, but no source of a statement.
  const lines = rows.map((s) => pathsOf(s).filter((p) => gate.usable(p) && (media || gate.mayUse(p, terms))));
  const lost = new Set(rows.flatMap((s, i) => (pathsOf(s).length && !lines[i]!.length ? [i] : [])));
  if (media && rows.some((s) => pathsOf(s).some((p) => !gate.usable(p)))) return;
  if (media) for (const p of pathsOf(rows[0]!)) if (pictureBarred(gate.line(p))) throw new Error(`${item.id}: no picture is copied from the holder of ${p} (${NO_PICTURES_FILE} of the engine)`);
  const src = rows.map((s, i): Src => {
    const path = lines[i]![0];
    const { line: _, ...row } = s;
    if (!path) return row;
    const l = gate.line(path);
    return { ...row, loc: s.loc ?? l.source_id, ...(s.url !== undefined ? { url: s.url } : i === 0 && item.file !== undefined ? {} : { url: l.source_url }), at: gate.dayOf(path) };
  });
  const edges: Rel[] = [];
  const reads: string[] = [];
  for (const e of rel ?? []) {
    if (!isNamed(e)) { edges.push(e); continue; }
    if (typeof e.q?.s === 'number' && lost.has(e.q.s)) continue;
    const classes = Array.isArray(e.class) ? e.class : [e.class];
    let to = gate.join(`${what}, ${e.rel}`, { name: e.name, start: e.start, end: e.end, desc: e.desc, ext: e.ext }, classes);
    const files = Object.values(e.ext ?? {}).map((x) => x.line);
    // The file of the identifier is away for the moment: the edge that it gave stays.
    if (!to && files.some((f) => gate.usable(f) && gate.stateOf(f).state === 'waiting')) to = old?.rel?.find((o) => o[0] === e.rel && classes.some((c) => o[1].startsWith(`${c}/`)) && Object.entries(e.ext!).some(([list, x]) => run.record(o[1])?.ext?.[list] === x.id))?.[1];
    if (to) reads.push(...files.filter((f) => gate.usable(f)));
    if (to) edges.push(e.q ? [e.rel, to, e.q] : [e.rel, to]);
    else gate.hold(what, `the edge ${e.rel} to "${e.name}" is not made: a name alone joins nothing (reports/joins.md)`);
  }
  const ids = Object.fromEntries(Object.entries(ext ?? {}).map(([list, e]) => [list, e.id]));
  const whole: Rec = { ...fields, ...(ext ? { ext: ids } : {}), ...(edges.length ? { rel: edges } : {}), src, prov };
  const rec = withoutRows(whole, lost);
  if (!rec) return;
  const kept = lines.filter((_, i) => !lost.has(i));

  const names = [item.label, ...(item.names ?? []).map((n) => n.t)];
  // An identifier goes with its source, like every statement; one that stays is read in its file.
  const stated = Object.entries(ext ?? {}).filter(([list]) => rec.ext?.[list] !== undefined);
  delete rec.ext;
  for (const [list, e] of stated) {
    const take = () => { rec.ext = { ...rec.ext, [list]: e.id }; reads.push(e.line); };
    if (!gate.usable(e.line)) { gate.hold(what, `the identifier ${list} ${e.id} is left out: its file cannot be read today`); continue; }
    const bytes = gate.look(e.line);
    if (!bytes) { if (old?.ext?.[list] === e.id) take(); continue; }
    const fits = identifierFits(jsonOf(e.line, bytes), e.id, names);
    if (fits) take();
    else gate.hold(what, `the identifier ${list} ${e.id} is left out: ${fits === undefined ? 'its file does not hold it' : 'its file gives it another name'}`);
  }

  const raw: string[] = [];
  // Every file in which an identifier stands may give a description, also when no row of `src` names the file.
  const told = new Set([...rec.src.flatMap((s, i) => (s.id === 'source/wikidata' ? kept[i]! : [])), ...Object.values(ext ?? {}).map((e) => e.line).filter((p) => gate.usable(p))]);
  for (const p of told) { const b = gate.look(p); if (b) raw.push(...descriptionsIn(jsonOf(p, b))); }
  const words = [...new Set(kept.flat())].map((p): FlagText => { const l = gate.line(p); return { ...(typeof l.title === 'string' ? { title: l.title } : {}), ...(typeof l.label === 'string' ? { name: l.label } : {}) }; });

  if (media) {
    const path = kept[0]![0]!;
    const line = gate.line(path);
    rec.page ??= line.source_url;
    rec.x = { ...rec.x, set, original: path };
    const { copy, cls, version } = gate.licence(path, 'picture');
    if (copy) {
      const bytes = gate.look(path);
      if (!bytes) {
        // Its file is away for the moment: the picture stays as it was imported.
        if (!old) return;
        if (old.file) rec.file = old.file; else rec.x = { ...rec.x, ...(old.x?.base ? { base: old.x.base } : {}) };
      } else {
        const m = await sharp(bytes).metadata().catch(() => undefined);
        if (!m?.width || !m.height) { gate.hold(what, `\`${path}\` is no picture that can be read`); return; }
        const [ow, oh] = (m.orientation ?? 1) >= 5 ? [m.height, m.width] : [m.width, m.height];
        if (Math.max(ow, oh) < MIN_SIDE) { gate.hold(what, `the picture has ${ow} × ${oh} pixels; the longer side needs ${MIN_SIDE}`); return; }
        rec.file = { base: baseOfMediaId(item.id), w: widthsFor(ow), ow, oh, fmt: FORMAT };
      }
      if (version && cls.startsWith('cc-by')) rec.facts = [...(rec.facts ?? []).filter((f) => f.k !== 'licence'), { k: 'licence', v: `${(schema('licences').classes[cls] as { label: string }).label} ${version}`, s: 0 }];
    }
  }
  gate.add(rec, { lines: kept, reads, words, raw, ...(terms ? { terms } : {}) });
}

export const importer: Importer = {
  v: V,
  inputs({ run, fileText }, step) {
    const text = fileText(listOf(step));
    // What the manifests say of the lines of the list; not when they said it.
    return [text, ...wanted(parse(text, listOf(step))).map((p) => {
      const found = run.harvest.find(p);
      if (!found) return `${p} ${run.harvest.isWithdrawn(p) ? 'withdrawn' : 'none'}`;
      return JSON.stringify({ ...found.line, timestamp_utc: undefined, finished: found.state === 'finished' });
    })];
  },
  says({ fileText }, step) {
    const { records } = parse(fileText(listOf(step)), listOf(step));
    const none = records.filter((r) => !r.src.some((s) => pathsOf(s).length));
    const open = none.filter((r) => r.unfiled === undefined);
    return [`${step.name}: ${open.length} records without a file${open.length ? ` (${open.slice(0, 10).map((r) => r.id).join(', ')}${open.length > 10 ? ', …' : ''})` : ''}; ${none.length - open.length} are the museum's own choice, with a reason`];
  },
  async run(run, step) {
    const file = listOf(step);
    const list = parse(readFileSync(join(ROOT, file), 'utf8'), file);
    const name = `selected-${step.list}`;
    const prov: Rec['prov'] = { by: `ingest/${name}`, v: V, ...(list.model ? { model: list.model } : {}) };
    const gate = new Gate(run, { by: prov.by, v: V, step: step.name, shard: name, whole: true });
    const { fresh, changed } = gate.want(wanted(list));
    // The bytes of every new or changed line are compared with its hash before anything rests on it.
    for (const p of [...fresh, ...changed]) gate.look(p);
    const faults = list.records.map((r) => fileFault(gate, run, r));
    const stop = faults.filter((f): f is string => typeof f === 'string');
    if (stop.length) throw new Error(`${file}: nothing was written.\n  ${stop.join('\n  ')}`);
    for (const [i, item] of list.records.entries()) if (faults[i] !== false) await make(gate, run, item, name, prov);
    return [gate.finish()];
  },
};

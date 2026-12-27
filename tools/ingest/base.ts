// The records that come from the schema files of the museum: the chapters, the areas, the sources and the holders. Run
// it first; every other ingest tool points to these records.
//
//   museum ingest base --on <day>, or alone: node .engine/tools/ingest/base.ts [--on <day>]
import { CHAPTERS, chapterPrecision, yearText, type BoundarySource } from './lib/chronology.ts';
import { Gate, ImportRun } from './lib/gate.ts';
import type { Importer } from './run.ts';
import { country } from '../lib/config.mjs';
import { museumSchema } from '../lib/schema.ts';
import type { Rec, Src } from './lib/types.ts';

const PROV = { by: 'ingest/base', v: 2 };
/** The record of the museum itself, for what is its own choice. schema/sources.json must hold it. */
const OWN = `source/${country().slug}-museum`;

/**
 * The sources of the two boundary years of a chapter, as sources of the record. Each says in one sentence which
 * year it gives. When one period or one state gives both years, it is one source with one sentence.
 */
function boundaries(c: { shown_start?: string; src: { start?: BoundarySource; end?: BoundarySource } }): Src[] {
  const key = (b?: BoundarySource) => b?.periodo ?? b?.wikidata;
  const name = (b: BoundarySource) => `“${b.label}”${b.authority ? ` (${b.authority})` : ''}`;
  const more = (b: BoundarySource) => (b.note ? ` ${b.note}${/[.!?]$/.test(b.note) ? '' : '.'}` : '');
  const src = (b: BoundarySource, note: string): Src[] =>
    (b.periodo ? [{ id: 'source/periodo', loc: b.periodo, url: `http://n2t.net/ark:/99152/${b.periodo}`, note }]
      : b.wikidata ? [{ id: 'source/wikidata', loc: b.wikidata, url: `https://www.wikidata.org/wiki/${b.wikidata}`, note }] : []);
  const { start, end } = c.src;
  if (start && end && key(start) && key(start) === key(end)) {
    return src(start, `The first and the last year of the chapter are those of ${name(start)}.${more(start)}${end.note !== start.note ? more(end) : ''}`);
  }
  // A first chapter can show no first year ("to about 9,000 years ago"): its page must not say that it has one.
  const first = (b: BoundarySource) => (c.shown_start
    ? `The museum gives this chapter no first year. To keep the chapters in order, its record carries the first year of ${name(b)}.${more(b)}`
    : `The first year of the chapter is taken from ${name(b)}.${more(b)}`);
  return [...(start ? src(start, first(start)) : []),
    ...(end ? src(end, `The last year of the chapter is taken from ${name(end)}.${more(end)}`) : [])];
}

const periods: Rec[] = CHAPTERS.map((c, i) => {
  const src: Src[] = [{ id: OWN, note: 'The cut of the story into chapters is the museum\'s own.' }];
  src.push(...boundaries(c));
  // With sources for the years, every statement says which one it has: the first year, the last year, the rest is the museum's own.
  const many = src.length > 1;
  const from = (b?: BoundarySource) => { const i = src.findIndex((s) => s.loc !== undefined && s.loc === (b?.periodo ?? b?.wikidata)); return many ? { s: Math.max(i, 0) } : {}; };
  const first = c.shown_start ?? (c.start < -10000 ? `about ${(-c.start).toLocaleString('en-US')} years before our era` : yearText(c.start));
  return {
    id: c.id, kind: 'chapter', label: c.label, desc: c.long,
    start: { y: c.start, p: c.deep ? 'millennium' : chapterPrecision(c.start), ...from(c.src.start) },
    ...(c.end !== null ? { end: { y: c.end, p: c.deep ? 'millennium' : chapterPrecision(c.end), ...from(c.src.end) } } : {}),
    rel: i > 0 ? [many ? ['follows', CHAPTERS[i - 1]!.id, { s: 0 }] : ['follows', CHAPTERS[i - 1]!.id]] : [],
    facts: [{ k: 'years', v: `${first} to ${c.end === null ? 'the present' : yearText(c.end)}`, s: 0 }],
    x: { n: c.n, ...(c.deep ? { deep: true } : {}), ...(many ? { s: { desc: 0 } } : {}) },
    src, prov: PROV, imp: 1,
  } satisfies Rec;
});

type AreaRow = { id: string; order: number; label: string; units: string[]; note?: string; flags?: string[] };
const areas: Rec[] = museumSchema<{ areas: AreaRow[] }>('areas').areas.map((a) => ({
  id: a.id, kind: 'area', label: a.label, ...(a.note ? { desc: a.note } : {}),
  x: { order: a.order, units: a.units },
  ...(a.flags ? { flags: a.flags } : {}),
  src: [{ id: OWN, note: 'The areas and their edges are a choice of the museum.' }],
  prov: PROV, imp: 1,
}) satisfies Rec);

const sources: Rec[] = museumSchema<{ sources: any[] }>('sources').sources.map((s) => ({
  id: s.id, kind: s.kind, label: s.label, desc: s.desc, lic: s.lic, page: s.url,
  facts: [...(s.facts ?? []).map(([k, v]: [string, string | number]) => ({ k, v })), ...(s.publisher ? [{ k: 'publisher', v: s.publisher }] : [])],
  // The exact licence, as the source states it, where the museum has read it (schema/sources.json, "terms").
  // `inside`: the traditions from whose own hands the source comes (docs/decisions.md): it opens their pages to search engines.
  ...(s.terms || s.inside ? { x: { ...(s.terms ? { terms: s.terms } : {}), ...(s.inside ? { inside: s.inside } : {}) } } : {}),
  src: [{ id: s.id, url: s.url }], prov: PROV, imp: 2,
}) satisfies Rec);

const holders: Rec[] = museumSchema<{ holders: any[] }>('holders', { holders: [] }).holders.map((h) => ({
  id: h.id, kind: h.kind ?? 'museum', label: h.label, desc: `${h.city}, ${h.country}`, page: h.url,
  ...(h.geo ? { geo: h.geo as [number, number] } : {}),
  facts: [{ k: 'city', v: h.city }, { k: 'country', v: h.country }],
  ...(h.wikidata ? { ext: { wikidata: h.wikidata } } : {}),
  src: [{ id: h.source }], prov: PROV, imp: 2,
}) satisfies Rec);

/** Records whose source is a book of the library (schema/book-records.json). They stand in shards of their own. */
const books: Rec[] = museumSchema<{ records: Omit<Rec, 'prov'>[] }>('book-records', { records: [] }).records.map((r) => ({ ...r, prov: PROV }));

/** The files that this tool reads. */
const READS = ['periods', 'areas', 'sources', 'holders', 'book-records'];
export const importer: Importer = {
  v: PROV.v,
  inputs: ({ fileText }) => READS.map((f) => fileText(`schema/${f}.json`)),
  run(run, step) {
    const parts: [shard: string, recs: Rec[]][] = [['schema', [...periods, ...areas, ...sources, ...holders]], ['books', books]];
    return parts.map(([shard, recs]) => {
      const gate = new Gate(run, { by: PROV.by, v: PROV.v, step: step.name, shard, whole: true });
      for (const r of recs) gate.add(r);
      return gate.finish();
    });
  },
};

if (import.meta.main) {
  const at = process.argv.indexOf('--on');
  const on = at < 0 ? undefined : process.argv[at + 1];
  const step = { name: 'base', run: 'base', stage: 'base' } as const;
  // Whether a day is needed is known before the first byte is written.
  const plan = await importer.run(new ImportRun({ plan: true }), step);
  if (!on && plan.some((r) => r.removed.length || r.left)) {
    console.error(`${plan.reduce((n, r) => n + r.removed.length + r.left, 0)} record(s) would be removed, and the report of that names the day: say which (--on 2026-12-27). Nothing was changed.`);
    process.exit(2);
  }
  const run = new ImportRun(on ? { on } : {});
  const results = await importer.run(run, step);
  run.keepBlocked();
  console.log(`periods ${periods.length}, areas ${areas.length}, sources ${sources.length}, holders ${holders.length}, records from books ${books.length}; ${results.flatMap((r) => r.written).length} written`);
}

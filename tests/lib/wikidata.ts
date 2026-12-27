// Made-up items of Testland for the tests of Wikidata, in the shape of its API. No real person or place stands here. The maker of the items comes from the engine of the
// country museums (tests/lib/places.ts there); what belongs to its importer of places stayed behind.
import { gzipSync } from 'node:zlib';
import type { RawItem } from '../../tools/ingest/wikidata-compact.ts';

export const LAND = 'Q90000900', OTHER = 'Q90000901';
export const LANGUAGES = { en: ['Latn'], ar: ['Arab'], he: ['Hebr'], syc: ['Syrc'], akk: ['Xsux'], grc: ['Grek'], fr: ['Latn'] };
export const PART = 'wikidata/entities/part-00000.jsonl.gz';
/** Types of the engine's own table. */
export const T = { town: 'Q3957', village: 'Q532', human: 'Q5', mosque: 'Q32815', church: 'Q16970', monastery: 'Q44613', guarded: 'Q473972', war: 'Q198', film: 'Q11424' };

type Value = string | number | [number, number] | { t: string; p?: number } | { mt: string; l: string };
type More = { rank?: 'preferred' | 'normal' | 'deprecated'; q?: Record<string, Value | 'unknown'>; unit?: string; precision?: number; refs?: string[]; globe?: string };
export type Said = Value | [Value, More];
const isMore = (x: Said): x is [Value, More] => Array.isArray(x) && x.length === 2 && typeof x[1] === 'object' && !Array.isArray(x[1]);
function snak(v: Value | 'unknown', more: More = {}): object {
  if (v === 'unknown') return { snaktype: 'somevalue' };
  const is = (type: string, value: unknown) => ({ snaktype: 'value', datavalue: { type, value } });
  if (typeof v === 'number') return is('quantity', { amount: `${v < 0 ? '' : '+'}${v}`, unit: more.unit ? `http://www.wikidata.org/entity/${more.unit}` : '1' });
  if (typeof v === 'string') return /^Q\d+$/.test(v) ? is('wikibase-entityid', { id: v }) : is('string', v);
  if (Array.isArray(v)) return is('globecoordinate', { latitude: v[0], longitude: v[1], precision: more.precision ?? 0.0001, globe: more.globe ?? 'http://www.wikidata.org/entity/Q2' });
  if ('t' in v) return is('time', { time: `${v.t}T00:00:00Z`, precision: v.p ?? 9, calendarmodel: 'http://www.wikidata.org/entity/Q1985727' });
  return is('monolingualtext', { text: v.mt, language: v.l });
}
export type Made = { l?: Record<string, string>; al?: Record<string, string[]>; c?: Record<string, Said[]>; wikis?: number; en?: string; den?: string; modified?: string };
/** One item as the API gives it. */
export function item(id: string, { l = {}, al = {}, c = {}, wikis = 0, en, den, modified = '2026-12-01T00:00:00Z' }: Made): RawItem {
  return {
    id, modified, labels: Object.fromEntries(Object.entries(l).map(([k, value]) => [k, { value }])), aliases: Object.fromEntries(Object.entries(al).map(([k, of]) => [k, of.map((value) => ({ value }))])),
    ...(den ? { descriptions: { en: { value: den } } } : {}),
    claims: Object.fromEntries(Object.entries(c).map(([p, of]) => [p, of.map((x) => { const [v, more] = isMore(x) ? x : [x, {} as More];
      return { rank: more.rank ?? 'normal', mainsnak: snak(v, more), qualifiers: Object.fromEntries(Object.entries(more.q ?? {}).map(([k, y]) => [k, [snak(y)]])), ...(more.refs ? { references: [{ snaks: Object.fromEntries(more.refs.map((r) => [r, []])) }] } : {}) }; })])) as RawItem['claims'],
    sitelinks: { ...(en ? { enwiki: { title: en } } : {}), ...Object.fromEntries(Array.from({ length: wikis }, (_, i) => [`t${i}wiki`, { title: 'Test' }])) },
  } as RawItem;
}
export const packed = (items: readonly RawItem[]): Buffer => gzipSync(items.map((i) => JSON.stringify(i) + '\n').join(''));
/** An item of the land, with a type, a label and a point. */
export const place = (n: number, type: string, label: string, more: Made = {}): RawItem => item(`Q${90000000 + n}`, { ...more, l: { en: label, ...more.l }, c: { P31: [type], P17: [LAND], ...more.c } });

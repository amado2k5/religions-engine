// The terms of the open data. The museum's own work on a record is CC0. A record that is made from a dataset
// which asks for credit keeps that duty, a record from OpenStreetMap stays under the ODbL, and a record with a text
// from a source under CC BY-SA stays under CC BY-SA (contracts/inscriptions.md, section 1a). So the terms of a
// data file follow from the data sources that its records name: nothing here is written by hand, and a new
// source changes the statement on the day its records arrive.
import { config } from '../../tools/lib/config.mjs';
import { withheldOf } from '../../tools/media/lib/withheld.ts';
import { ruleOf } from './rule.ts';
import type { R, Store } from './store.ts';
import { t } from './strings.ts';

/** The licence of the museum's own texts and of its own data, as museum.json states them. */
export const textLicence = (): string => config().text_licence ?? 'CC BY-SA 4.0';
export const dataLicence = (): string => config().data_licence ?? 'CC0 1.0';

/** Sources that give data (a dataset, the open data of a museum). A book or an article that a record cites is not one. */
const DATA_KINDS = new Set(['dataset', 'museum-collection']);

export type Terms = 'cc0' | 'by' | 'by-sa' | 'odbl';
/** The licence class of the texts and data that are published in files of their own under CC BY-SA. */
export const SHARE_ALIKE = 'cc-by-sa';

/** The sources of which a record says that it takes facts alone (`x.facts_only`). Facts are free: such a source does not count for the terms. `museum check` proves it. */
export const factsOnly = (r: Pick<R, 'x'>): string[] => (Array.isArray(r.x?.facts_only) ? r.x.facts_only.filter((x): x is string => typeof x === 'string') : []);

/** The sources from which a text of the record is copied (`x.text`, `x.texts`, and `x.ds`, the text of its description), each by the `s` beside the text. */
export function textSources(r: Pick<R, 'x' | 'src'>): Set<string> {
  const of = (s: unknown): string[] => (Array.isArray(s) ? s : [s ?? 0]).flatMap((n) => r.src[n as number]?.id ?? []);
  const lists = (['text', 'texts'] as const).flatMap((k) => (Array.isArray(r.x?.[k]) ? (r.x[k] as { s?: unknown }[]) : []));
  return new Set([...lists.flatMap((x) => of(x?.s)), ...(r.x?.ds === undefined ? [] : of(r.x.ds))]);
}

/** The sources of a record that count for its terms: every data source, but those under CC BY-SA from which it takes facts alone, and whatever its kind the source of a text that the record holds: an edition can be a book. */
export function dataSources(store: Store, r: R): R[] {
  const out: R[] = [];
  const facts = factsOnly(r);
  const texts = textSources(r);
  for (const s of r.src) {
    const x = store.byId.get(s.id);
    // The record that describes a source names itself; it is the museum's own text, not data of that source.
    if (x && x !== r && (DATA_KINDS.has(x.kind) || texts.has(x.id)) && !out.includes(x) && !(x.lic === SHARE_ALIKE && facts.includes(x.id))) out.push(x);
  }
  return out;
}

/** The page of an exact licence. A name that is not here is shown without a link. */
const EXACT_URL: Record<string, string> = {
  'CC BY 2.5': 'https://creativecommons.org/licenses/by/2.5/',
  'CC BY 3.0': 'https://creativecommons.org/licenses/by/3.0/',
  'CC BY 3.0 IGO': 'https://creativecommons.org/licenses/by/3.0/igo/',
  'CC BY 4.0': 'https://creativecommons.org/licenses/by/4.0/',
  'CC BY-SA 2.0': 'https://creativecommons.org/licenses/by-sa/2.0/',
  'CC BY-SA 3.0': 'https://creativecommons.org/licenses/by-sa/3.0/',
  'CC BY-SA 3.0 IGO': 'https://creativecommons.org/licenses/by-sa/3.0/igo/',
  'CC BY-SA 4.0': 'https://creativecommons.org/licenses/by-sa/4.0/',
  'ODbL 1.0': 'https://opendatacommons.org/licenses/odbl/1-0/',
};

/** The licence of a source with the page of that licence, for a link. */
export function licenceOf(store: Store, source: R): { label: string; url?: string } | undefined {
  const exact = (source.x as { terms?: string } | undefined)?.terms;
  if (exact) return { label: exact, url: EXACT_URL[exact] };
  const cls = source.lic ? store.schema.licences[source.lic] : undefined;
  return cls ? { label: cls.label, url: cls.url } : undefined;
}

/** The licence of a source in words: the exact one where the museum has read it (`x.terms`), else the class. */
export function licenceName(store: Store, source: R): string {
  const exact = (source.x as { terms?: string } | undefined)?.terms;
  return exact ?? (source.lic ? store.schema.licences[source.lic]?.label : undefined) ?? '';
}

/** The terms that a record carries: share-alike (ODbL, CC BY-SA) before credit (CC BY and the like) before none (CC0). */
export function termsOf(store: Store, r: R): Terms {
  const sources = dataSources(store, r);
  const lics = sources.map((s) => (s.lic ? store.schema.licences[s.lic] : undefined));
  // The data files have a rule for two share-alike licences, the ODbL and CC BY-SA. Another one must not pass as credit only.
  const other = sources.find((s) => s.lic && s.lic !== 'odbl' && s.lic !== SHARE_ALIKE && store.schema.licences[s.lic]?.share_alike);
  if (other) throw new Error(`${r.id}: the data source ${other.id} is under a share-alike licence (${other.lic}) that the data files have no rule for`);
  const [open, shared] = [sources.find((s) => s.lic === 'odbl'), sources.find((s) => s.lic === SHARE_ALIKE)];
  if (open && shared) throw new Error(`${r.id}: ${shared.id} is under CC BY-SA and ${open.id} under the ODbL, and one file cannot stand under both. When the record takes facts alone from ${shared.id}, its importer says so ("x.facts_only")`);
  if (open) return 'odbl';
  if (shared) return 'by-sa';
  if (lics.some((l) => l?.attribution)) return 'by';
  return 'cc0';
}

export type DataFile = {
  cls: string;
  /** The name of the file under /data/. */
  name: string;
  terms: Terms;
  /** The licence in words: "CC0 1.0", "ODbL 1.0", or the licences of the sources to credit ("CC BY 3.0 and CC BY 4.0"), or of the sources under CC BY-SA. */
  licence: string;
  ids: Set<string>;
  /** The data sources that ask for credit, with the number of records of this file that name each. */
  credit: { source: R; records: number }[];
};

const filesOf = new WeakMap<Store, DataFile[]>();
const lineOf = new WeakMap<Store, string>();

/**
 * The data files of the museum: for each class one file, and files of their own for its records under CC BY-SA and under the ODbL. A file under such a
 * licence has it in its name (`object.cc-by-sa-4.0.jsonl.gz`), so that who holds the file alone knows it; records under two versions stand in two files.
 * A file with a record that asks for credit has the licences of those sources; the credit list names each source.
 */
export function dataFiles(store: Store): DataFile[] {
  const known = filesOf.get(store);
  if (known) return known;
  const files: DataFile[] = [];
  filesOf.set(store, files);
  // A picture that no page shows is no line of the open data: the line would give its id, the name of its files and its address.
  const withheld = withheldOf(store.byId.values(), ruleOf(store));
  for (const cls of [...store.byClass.keys()].sort()) {
    // A story is a text file of content/, and not a line of data/: the data files do not hold it.
    if (cls === 'story') continue;
    const main: DataFile = { cls, name: `${cls}.jsonl.gz`, terms: 'cc0', licence: 'CC0 1.0', ids: new Set(), credit: [] };
    const named = (terms: Terms, licence: string): DataFile => ({ cls, name: `${cls}.${licence.toLowerCase().replace(/[^a-z0-9.]+/g, '-')}.jsonl.gz`, terms, licence, ids: new Set(), credit: [] });
    const odbl = named('odbl', 'ODbL 1.0');
    const shared = new Map<string, DataFile>();
    const count = new Map<DataFile, Map<R, number>>([[main, new Map()], [odbl, new Map()]]);
    for (const r of store.byClass.get(cls)!) {
      if (withheld.has(r.id)) continue;
      const terms = termsOf(store, r);
      const sources = dataSources(store, r);
      let f = terms === 'odbl' ? odbl : main;
      if (terms === 'by-sa') {
        const licence = [...new Set(sources.filter((s) => s.lic === SHARE_ALIKE).map((s) => licenceName(store, s)))].sort().join(' and ');
        f = shared.get(licence) ?? named('by-sa', licence);
        if (!shared.has(licence)) { shared.set(licence, f); count.set(f, new Map()); }
      }
      f.ids.add(r.id);
      if (terms === 'by') main.terms = 'by';
      for (const s of sources) {
        const l = s.lic ? store.schema.licences[s.lic] : undefined;
        if (l?.attribution) count.get(f)!.set(s, (count.get(f)!.get(s) ?? 0) + 1);
      }
    }
    for (const f of [main, ...[...shared.values()].sort((a, b) => (a.name < b.name ? -1 : 1)), odbl]) {
      f.credit = [...count.get(f)!].map(([source, records]) => ({ source, records })).sort((a, b) => b.records - a.records || (a.source.id < b.source.id ? -1 : 1));
      if (f.terms === 'by') f.licence = [...new Set(f.credit.map((c) => licenceName(store, c.source)))].sort().join(' and ');
      if (f.ids.size) files.push(f);
    }
  }
  return files;
}

/** One sentence that is true today: which terms the data files have. */
export function dataTermsLine(store: Store): string {
  const known = lineOf.get(store);
  if (known) return known;
  const line = termsLine(store);
  lineOf.set(store, line);
  return line;
}

/** The parts of the sentence, in their order. Each says what is true of one kind of file; none stands alone for a mixture of them. */
const PARTS = ['by', 'by-sa', 'odbl'] as const;
function termsLine(store: Store): string {
  const files = dataFiles(store);
  return `${[t('data.terms.cc0'), ...PARTS.filter((p) => files.some((f) => f.terms === p)).map((p) => t(`data.terms.${p}`))].join('; ')}.`;
}

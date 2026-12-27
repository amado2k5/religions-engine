// The pictures of which nothing leaves the museum: no file goes to the bucket, and the open data, the search, the sitemap and llms.txt name neither the
// record of the picture nor the base or the address of its files. Which pictures these are is the question of the rule of the pictures
// (tools/safety/pictures/rule.ts): every picture whose state is `never`, `waiting` or `none`, with or without a flag. Pure functions: the caller reads the files.
//
// The record of what the picture shows keeps its text everywhere.
import { pictureRule, type Context, type One as Ruled, type PictureRule, type Verdict } from '../../safety/pictures/rule.ts';
import { baseOf, baseOfKey, keysOfRecord } from './published.ts';

type One = Ruled;
export type Withheld = Map<string, { why: NonNullable<Verdict['why']>; says: string; rec: One }> & { rule?: PictureRule };

/** A rule that is given, or the rule over these records with what the caller knows of the lines of the readers. */
const ruleOf = (all: One[], by: PictureRule | Context): PictureRule => ('of' in by && typeof by.of === 'function' ? (by as PictureRule) : pictureRule(all, by as Context));

/** The withheld media records by their id, each with the reason. `img` of a record holds the picture links too, where the caller has added them. */
export function withheldOf(records: Iterable<One>, by: PictureRule | Context = {}): Withheld {
  const all = [...records];
  const rule = ruleOf(all, by);
  const out: Withheld = new Map();
  out.rule = rule;
  for (const m of all) {
    const v = m.id.startsWith('media/') ? rule.held.get(m.id) : undefined;
    if (v && v.state !== 'veiled') out.set(m.id, { why: v.why ?? 'flag', says: v.says, rec: m });
  }
  return out;
}

const fileNames = (m: One): string[] => (m.src ?? []).map((s) => s.loc ?? '').filter((l) => l.startsWith('File:'));
/** One form of a file name at Wikimedia Commons: decoded, with spaces, with a capital in front. */
const fileKey = (name: string): string => {
  let n = name.replace(/^File:/i, '');
  try { n = decodeURIComponent(n); } catch { /* The name stays as it is written. */ }
  n = n.replaceAll('_', ' ').trim();
  return n.charAt(0).toUpperCase() + n.slice(1);
};
const FILE = /File:[^"\n<>|\\]+?\.(?:jpe?g|png|tiff?|gif|svg|webp|webm|pdf|djvu)(?![\p{L}\p{N}])/giu;
const ADDRESS = /[\p{L}\p{N}_][\p{L}\p{N}_.%~-]*(?:\/[\p{L}\p{N}_.%~-]+)+/gu;

/** Finds the names of withheld pictures in a text: the id, the base of the files, an address of one, the preview card of a person who is never shown, the file name at Wikimedia Commons. */
export function namer(withheld: Withheld, records: Iterable<One> = []): (text: string) => string | undefined {
  const names = new Set<string>();
  const files = new Set<string>();
  for (const [id, { rec }] of withheld) {
    names.add(id);
    const base = baseOf(rec);
    if (base) names.add(base);
    if (rec.play) names.add(rec.play.key);
    for (const f of fileNames(rec)) files.add(fileKey(f));
  }
  // The card of a record that is never shown in a picture, or that shows such a record: a person, an object, an event or a topic.
  for (const r of records) if (!r.id.startsWith('media/') && withheld.rule?.noCard(r.id)) names.add(`cards/${r.id}`);
  const isOne = (path: string) => {
    for (let p = path; ;) {
      if (names.has(p) || names.has(baseOfKey(p)) || names.has(p.replace(/\.jpg$/, ''))) return true;
      const at = p.indexOf('media/');
      if (at < 0) return false;
      p = p.slice(at + 'media/'.length);
    }
  };
  return (text) => {
    for (const [path] of text.replaceAll('\\/', '/').replace(/%2f/gi, '/').matchAll(ADDRESS)) if (isOne(path.replace(/[.%~-]+$/, '')) || (files.size && files.has(fileKey(path.slice(path.lastIndexOf('/') + 1))))) return path;
    if (files.size) for (const [f] of text.matchAll(FILE)) if (files.has(fileKey(f))) return f;
    return undefined;
  };
}

/** What the open data says of a picture of human remains that stands behind its notice, in the field `notice` of its line. */
export const VEILED_NOTICE = 'This picture shows human remains. The museum shows it only behind a notice, so this line gives no address of its files.';
/** An address of a file itself. The page of a file at Wikimedia Commons ("File:….jpg") is a page. */
const FILE_ADDRESS = /^(?!.*\/(?:wiki\/)?File:)https?:\/\/\S+\.(?:jpe?g|png|tiff?|gif|webp|avif|jp2|svg|pdf|mp4|webm|m4a|mp3|glb)(?:[?#]\S*)?$/i;
/**
 * The line of a veiled picture for the open data: the words, the sources and the page at the holder stay, as inside the notice on the page of the
 * museum; `file`, `play`, the base, the name of the original and every address of a file go; and `notice` says why. Pure.
 */
function veiledRecord<T extends { id: string }>(rec: T): T {
  const m = rec as T & One & { file?: unknown; play?: unknown };
  const base = baseOf(m);
  const names = (v: string) => FILE_ADDRESS.test(v) || Boolean(base && v.replaceAll('\\/', '/').includes(base)) || Boolean(m.play && v.includes(m.play.key));
  const clean = (v: unknown): unknown => {
    if (typeof v === 'string') return names(v) ? undefined : v;
    if (Array.isArray(v)) return v.map((x) => clean(x) ?? null);
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clean(x)]).filter(([, x]) => x !== undefined));
    return v;
  };
  const { file: _file, play: _play, ...rest } = m;
  const { base: _base, original: _original, ...x } = (rest.x ?? {}) as Record<string, unknown>;
  const facts = m.facts?.filter((f) => !names(String(f.v ?? '')));
  return { ...(clean({ ...rest, ...(rest.x ? { x } : {}), ...(facts ? { facts } : {}) }) as object), notice: VEILED_NOTICE } as unknown as T;
}

/** A record for the open data: every value that names a withheld picture is taken out, and all the other words stay. Undefined for the record of such a picture. The line of a veiled picture loses the addresses of its files (`veiledRecord`). Pure. */
export function openRecord<T extends { id: string }>(rec: T, withheld: Withheld, named: (text: string) => string | undefined): T | undefined {
  if (withheld.has(rec.id)) return undefined;
  const clean = (v: unknown, key = ''): unknown => {
    if (typeof v === 'string') return named(v) ? undefined : v;
    if (Array.isArray(v)) {
      // An edge and a fact are one statement: it goes as a whole. A source keeps its place, because other fields count the sources.
      if (key === 'rel') return v.filter((e) => !(Array.isArray(e) && typeof e[1] === 'string' && named(e[1]))).map((e) => clean(e));
      if (key === 'facts') return v.filter((f) => !named(String((f as { v?: unknown }).v ?? ''))).map((f) => clean(f));
      const left = v.map((x) => clean(x)).filter((x) => x !== undefined);
      return left.length || !v.length ? left : undefined;
    }
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === 'id' || k === 'label' ? x : clean(x, k)]).filter(([, x]) => x !== undefined));
    return v;
  };
  const open = clean(rec) as T;
  return isVeiled(rec.id, withheld) ? veiledRecord(open) : open;
}
/** True for a picture of human remains that stands behind its notice: its line in the open data is never the line of data/. */
export const isVeiled = (id: string, withheld: Withheld): boolean => id.startsWith('media/') && withheld.rule?.of(id).state === 'veiled';

/**
 * Which files of the museum may be uploaded. Returns the reason why a key of the index may not, or nothing: a file goes to the bucket only when a
 * media record names it, the licence class of that record may be copied and the rule of the pictures shows the picture (`shown`, or `veiled` for human
 * remains behind their notice); a preview card only when its record has one. `by` is the rule, or what the caller knows of the lines of the readers;
 * `unread` what waits for its second reader (unread.ts). Pure.
 */
export function uploadRule(records: Iterable<One>, licences: Record<string, { copy?: boolean }>, by: PictureRule | Context = {}, unread: Pick<ReadonlySet<string>, 'has'> = new Set()): (key: string) => string | undefined {
  const all = [...records];
  const byId = new Map(all.map((r) => [r.id, r]));
  const rule = ruleOf(all, by);
  const no = (m: One): string | undefined => {
    if (unread.has(m.id)) return `${m.id}: only a page that waits for its second reader uses it`;
    const v = rule.of(m.id);
    if (v.state !== 'shown' && v.state !== 'veiled') return `${m.id}: ${v.says}`;
    return licences[m.lic ?? '']?.copy ? undefined : `${m.id}: the licence class "${m.lic ?? ''}" does not allow copying`;
  };
  const why = new Map<string, string | undefined>();
  const bases = new Map<string, One>();
  for (const m of all) {
    if (!m.id.startsWith('media/')) continue;
    const base = baseOf(m);
    if (base) bases.set(base, m);
    if (m.play) bases.set(m.play.key, m);
    for (const k of keysOfRecord(m)) why.set(k, no(m));
  }
  for (const r of all) {
    const key = r.id.startsWith('media/') ? undefined : rule.card(r);
    if (key) { const n = no(byId.get(r.img![0]!)!); why.set(key, n && `the card of ${r.id} shows ${n}`); }
  }
  return (key) => {
    if (why.has(key)) return why.get(key);
    const m = bases.get(key) ?? bases.get(baseOfKey(key));
    if (m) return no(m) ?? `${m.id} publishes no file of this name`;
    const card = /^cards\/(.+)\.jpg$/.exec(key)?.[1];
    return card ? `${card} has no preview card` : 'no media record names it';
  };
}

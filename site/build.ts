// Builds the whole site of a museum. A build is a function of the commit: no clock, no random number, sorted output.
// The engine loads the records, writes the assets, asks the museum's module for every page, and writes what every
// museum has in the same form: the search, the redirects, the sitemaps, the open data, the report and the manifest.
import { ruleOf } from './lib/rule.ts';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { config } from '../tools/lib/config.mjs';
import { ENGINE, ROOT } from '../tools/lib/paths.ts';
import type { Ctx, Museum } from './kit/museum.ts';
import { hasApi, setApiRecords } from './lib/api-address.ts';
import { apiIds } from './lib/api.ts';
import { buildAssets } from './lib/assets.ts';
import { withFootLinks } from './lib/foot-links.ts';
import { hasPage } from './lib/floor.ts';
import { firstNames, guideFile, guides } from './lib/guides.ts';
import { useStandsFor } from './lib/address.ts';
import { takeAllAsRead } from './lib/frames.ts';
import { setHonPages } from './lib/honorific.ts';
import { emitMeta } from './lib/meta.ts';
import { Out } from './lib/out.ts';
import { emitIds, emitSearch, nameGroups } from './lib/search.ts';
import { byImportance, load, type R, type Store } from './lib/store.ts';
import { longViewFaults, LONG_VIEW } from './lib/story.ts';
import { emitLines } from './lib/lines.ts';
import { emitTexts } from './lib/texts.ts';

export type BuildOptions = {
  out?: string;
  /** Record pages of these classes only, and no search, for work on one page family. */
  only?: string[];
  limit?: number;
  /** Every page family, with the n most important records of each class. Links to the others lead nowhere. */
  sample?: number;
  /** Records that a sample makes in any case. */
  with?: string[];
  /** Writes the styles, the scripts and the static files again on top of the last build. */
  assets?: boolean;
};

/** The museum's own module: the default export of its site/museum.ts. */
export async function loadMuseum(root: string = ROOT): Promise<Museum> {
  const file = join(root, 'site', 'museum.ts');
  if (!existsSync(file)) throw new Error(`the museum has no site/museum.ts (${file})`);
  const museum = (await import(pathToFileURL(file).href) as { default?: Museum }).default;
  if (!museum) throw new Error(`${file} has no default export`);
  for (const key of ['styles', 'firstFonts', 'engineScripts', 'themeColour', 'pages'] as const) if (museum[key] === undefined) throw new Error(`${file}: the museum does not say "${key}" (site/kit/museum.ts)`);
  useStandsFor(museum.standsFor);
  return museum;
}

/** Stories that follow one subject through all ages keep the museum's own rule; without the rule such a story stops the build. */
function checkLongViews(store: Store, museum: Museum): void {
  const start = new Map(store.chapters.map((c) => [c.id, c.start]));
  const long = [...store.stories.values()].filter((s) => s.kind === LONG_VIEW);
  if (long.length && !museum.longView) throw new Error(`site/museum.ts must state "longView" (max_share, min_chapters): the museum has ${long.length} stories of the kind ${LONG_VIEW}`);
  const faults = long.flatMap((s) => longViewFaults(s, (id) => start.get(id), museum.longView!));
  if (faults.length) throw new Error(faults.join('\n'));
}

/** Runs one build. Returns the counts of the page families. */
export async function build(o: BuildOptions = {}): Promise<{ pages: number; files: number; counts: Record<string, number> }> {
  const museum = await loadMuseum();
  const outDir = resolve(o.out ?? join(ROOT, 'dist'));
  if (o.assets) {
    const out = new Out(outDir, true);
    buildAssets(museum, out);
    console.log(`assets: ${out.files.size} files`);
    return { pages: 0, files: out.files.size, counts: {} };
  }
  const timings: [string, number][] = [];
  let mark = performance.now();
  const lap = (name: string) => { const now = performance.now(); timings.push([name, Math.round(now - mark)]); mark = now; };

  const store = load();
  // The record pages of people that islam.museum owns: a link to one of them can take an honorific after it.
  setHonPages((store.byClass.get('person') ?? []).filter((r) => typeof r.ext?.im === 'string').map((r) => [r.url, r.ext!.im as string]));
  checkLongViews(store, museum);
  museum.derive?.(store);
  lap('load and derive');

  const out = new Out(outDir);
  buildAssets(museum, out);
  // A museum with the open API (`api` in registry/countries.json): each page leads to it at its foot, and the page of a record names the file of that record in its head.
  if (hasApi()) out.finish = withFootLinks;
  setApiRecords(hasApi() ? apiIds(store).map((id) => store.byId.get(id)!).filter((r) => hasPage(store, r)) : []);
  lap('assets');

  const counts: Record<string, number> = {};
  const count = (name: string, n = 1) => { counts[name] = (counts[name] ?? 0) + n; };
  const partial = Boolean(o.only || o.limit !== undefined || o.sample !== undefined);
  const also = new Set(o.with ?? []);
  const cut = (list: R[]): R[] => {
    if (o.sample === undefined) return o.limit === undefined ? list : list.slice(0, o.limit);
    const s = list.slice().sort(byImportance);
    return [...s.slice(0, o.sample), ...s.slice(o.sample).filter((r) => also.has(r.id))];
  };
  const ctx: Ctx = {
    store, museum, config: config(), out, count, partial,
    page(url, html, info) {
      out.page(url, html);
      count(`page:${info.family}`);
      if (info.text) store.texts.push({ url, ...info.text });
    },
    notFound(html) { out.write('404.html', html); },
    records: (cls) => (o.only && !o.only.includes(cls) ? [] : cut((store.byClass.get(cls) ?? []).filter((r) => hasPage(store, r)))),
  };
  await museum.pages(ctx);
  for (const file of ['index.html', '404.html']) if (!out.has(file)) throw new Error(`site/museum.ts wrote no ${file}: every museum has a page at / and a file 404.html`);
  lap('pages');

  if (!o.only) {
    const groups = museum.sharedNames ? nameGroups(store.byClass.get('object') ?? [], museum.sharedNames) : new Map();
    for (const g of groups.values()) if (!out.has(`${g.url.slice(1)}index.html`)) throw new Error(`site/museum.ts names "sharedNames" and wrote no list at ${g.url} (nameGroups in site/lib/search.ts gives the lists)`);
    out.write('search/guides.json', guideFile(guides(store), firstNames(store)));
    const idx = emitSearch(store, out, groups);
    console.log(`search index: ${idx.names} names of ${idx.records} records in ${idx.files} files, ${idx.bytes} bytes; ${idx.groups} shared names of objects`);
    console.log(`search by number: ${emitIds(store, out)} identifiers`);
    const tx = emitTexts(store, out);
    console.log(`text index: ${tx.passages} passages of ${tx.pages} pages, ${tx.words} different words, in ${tx.files} files, ${tx.bytes} bytes`);
    const ln = emitLines(store, out);
    console.log(`words of the sacred texts: ${ln.lines} lines, ${ln.words} different words, in ${ln.files} files, ${ln.bytes} bytes; the largest has ${ln.largest}`);
    lap('search');
  }
  const pages = [...out.files.keys()].filter((f) => f.endsWith('/index.html') || f === 'index.html').length;
  emitMeta(store, out, { counts, pages, partial, ...(museum.formerAddress ? { formerAddress: museum.formerAddress } : {}), ...(museum.classIndex ? { classIndex: museum.classIndex } : {}), ...(museum.rowOf ? { rowOf: museum.rowOf } : {}), ...(museum.llms ? { llms: museum.llms(store) } : {}) });
  lap('sitemaps, open data and report');

  // The manifest is the inventory of the publisher (tools/deploy/). It belongs to the deploy tools, and they own its form.
  const tool = join(ENGINE, 'tools', 'deploy', 'manifest.mjs');
  await (await import(pathToFileURL(tool).href) as { writeManifest(dir: string): Promise<unknown> }).writeManifest(outDir);
  lap('manifest');

  console.log(timings.map(([k, ms]) => `${String(ms).padStart(7)} ms  ${k}`).join('\n'));
  console.log(`${pages} pages, ${out.files.size} files, ${Math.round(timings.reduce((n, [, ms]) => n + ms, 0) / 100) / 10} s`);
  // The rule of the pictures (tools/safety/pictures/rule.ts) has held back every picture that the checks would refuse, whatever its flags say. A picture
  // that it held back without a flag is a fault of the data: the pages are written without it, and the build ends with an error.
  const rule = ruleOf(store);
  const held = [...rule.held.values()].filter((v) => v.state !== 'veiled').length;
  console.log(`pictures: ${held} withheld by the rule (${rule.waiting} of them wait for a look), ${rule.unflagged} withheld without a flag that says so`);
  if (rule.unflagged) throw new Error(`${rule.unflagged} pictures are withheld by the rule of the pictures and carry no flag that says so. No page shows them. Run "museum check": the check "depiction" names each.`);
  return { pages, files: out.files.size, counts };
}

/** The addresses that the museum has when every page counts as read. It writes no file, and it changes what this process takes as read: only tools/check/waiting.ts calls it, in a process of its own. */
export async function addressesAsRead(): Promise<string[]> {
  takeAllAsRead();
  const museum = await loadMuseum();
  const store = load();
  setHonPages((store.byClass.get('person') ?? []).filter((r) => typeof r.ext?.im === 'string').map((r) => [r.url, r.ext!.im as string]));
  museum.derive?.(store);
  const out = new Names(ROOT, true);
  await museum.pages({
    store, museum, config: config(), out, count: () => {}, partial: false,
    page: (url, html) => out.page(url, html), notFound: () => {},
    records: (cls) => (store.byClass.get(cls) ?? []).filter((r) => hasPage(store, r)),
  });
  return [...out.files.keys()].filter((f) => f === 'index.html' || f.endsWith('/index.html')).map((f) => `/${f.slice(0, -'index.html'.length)}`);
}
/** An output that keeps the names of the files and writes none. */
class Names extends Out {
  override write(path: string): void { this.files.set(path, { h: '', n: 0 }); }
}

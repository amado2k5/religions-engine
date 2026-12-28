// What the build writes beside the pages: robots.txt, the sitemaps, llms.txt, the redirect table, the open data, the open API,
// and the build report. The manifest is made after this, by tools/deploy/manifest.mjs.
import { isVeiled, namer, openRecord, withheldOf } from '../../tools/media/lib/withheld.ts';
import { ruleOf } from './rule.ts';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { config, family, hosting } from '../../tools/lib/config.mjs';
import { ROOT } from '../../tools/lib/paths.ts';
import { museumSchema } from '../../tools/lib/schema.ts';
import { classAddress, pathOf } from './address.ts';
import { num } from './html.ts';
import type { Out } from './out.ts';
import { capital } from './labels.ts';
import type { R, Store } from './store.ts';
import { rowAddress } from './ways.ts';
import { openTensions, withoutUnread } from './frames.ts';
import { dataFiles, dataLicence, dataTermsLine, holdsImText, IM_TEXT_LICENCE, licenceName, textLicence } from './licence.ts';
import { TEXTS_FILE, writings } from './writings.ts';
import { API_PAGE, apiRobots, hasApi } from './api-address.ts';
import { apiFiles, apiLines, apiRedirects } from './api.ts';
import type { Rec } from '../../tools/ingest/lib/types.ts';

const SITEMAP_MAX = 45000;

/** The address of the museum in production: the only one that a page, a sitemap or a citation names. */
export const origin = (): string => hosting().environments.production.origin;

/** What the build hands in: the counts of the page families, the number of pages, the list page of each class (`classIndex` of site/museum.ts) and the museum's own lines for llms.txt. */
export type MetaInfo = { formerAddress?: (id: string) => string | undefined; counts: Record<string, number>; pages: number; partial?: boolean; classIndex?: Record<string, string>; rowOf?: (store: Store, r: R) => string; llms?: string };

export function emitMeta(store: Store, out: Out, info: MetaInfo): void {
  const at = origin();
  const index = info.classIndex ?? {};
  // Every page goes into exactly one sitemap, except the "not found" page and a page that asks search engines to wait.
  const urls = [...out.files.keys()].filter((f) => (f === 'index.html' || f.endsWith('/index.html')) && !out.unlisted.has(f))
    .map((f) => '/' + f.slice(0, -'index.html'.length)).sort();
  const maps: string[] = [];
  for (let i = 0; i < urls.length; i += SITEMAP_MAX) {
    const name = `sitemaps/pages-${String(maps.length + 1).padStart(2, '0')}.xml`;
    out.write(name, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${
      urls.slice(i, i + SITEMAP_MAX).map((u) => `<url><loc>${at}${u}</loc></url>`).join('\n')}\n</urlset>\n`);
    maps.push(name);
  }
  out.write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${
    maps.map((m) => `<sitemap><loc>${at}/${m}</loc></sitemap>`).join('\n')}\n</sitemapindex>\n`);
  out.write('robots.txt', `# Every crawler is welcome, search engines, AI crawlers and AI agents included.\nUser-agent: *\nAllow: /\nContent-Signal: ai-train=yes, search=yes, ai-input=yes\n\nSitemap: ${at}/sitemap.xml\n${hasApi() ? apiRobots(at) : ''}`);

  const n = (cls: string) => store.byClass.get(cls)?.length ?? 0;
  const { title, tagline } = config();
  const kin = family();
  const classes = Object.entries(store.schema.classes).filter(([cls, c]) => c.page && n(cls));
  // The classes that have records at addresses of their own (`standsFor` of the museum), each with the first of them.
  const moved = [...store.byId.values()].filter((r) => !r.low && r.url !== classAddress(r.id));
  const placed = new Map(moved.toReversed().map((r) => [r.cls, r]));
  // A class can have records at both: it leaves the list of the classes only when every one of its pages has moved.
  const stays = new Set([...store.byId.values()].filter((r) => !r.low && r.url === classAddress(r.id)).map((r) => r.cls));
  // A page is named only where the build made it: a museum decides which pages it has.
  const has = (url: string) => out.has(`${url.slice(1)}index.html`);
  const about = ([['/about/data/', 'Download the records'], ['/about/cite/', 'How to cite'], ['/about/sources/', 'Sources'], ['/about/licences/', 'Licences and credits'],
    ['/about/method/', 'How it was made']] as const).filter(([url]) => has(url)).map(([url, label]) => `- [${label}](${at}${url})`);
  out.write('llms.txt', `# ${title}

> ${tagline} It is a museum of the ${kin.parent.name} family (${kin.parent.url}). Every record names its sources. The text is ${textLicence()}. ${dataTermsLine(store)} Each picture keeps the licence named beside it.

## What the museum holds

${info.llms ? `${info.llms.trim()}\n` : classes.map(([cls, c]) => `- ${index[cls] ? `[${capital(c.plural)}](${at}${index[cls]})` : capital(c.plural)}: ${num(n(cls))}`).join('\n') + '\n'}
## Addresses

- A record is at \`${at}/<class>/<slug>/\`. Classes: ${classes.filter(([cls]) => stays.has(cls) || !placed.has(cls)).map(([cls]) => pathOf(cls)).join(', ')}.
${[...placed].map(([cls, r]) => `- ${stays.has(cls) ? 'Some records' : 'The records'} of the class ${pathOf(cls)} have addresses of their own, such as ${at}${r.url}; \`${at}${classAddress(r.id)}\` leads there.\n`).join('')}
${hasApi() ? `${apiLines(at, has(API_PAGE))}\n` : ''}## Open data

- The records are JSON Lines, one file for each class; the terms of each file are in ${at}/data/index.json.
${about.length ? about.join('\n') + '\n' : ''}- Source code and data: https://github.com/${hosting().repository}
`);

  // Former ids and the bare class addresses go to their new place.
  const redirects: Record<string, string> = {};
  for (const [cls, base] of Object.entries(index)) for (const first of new Set([cls, pathOf(cls)])) if (!out.has(`${first}/index.html`)) redirects[`/${first}/`] = base;
  const heir = new Map<string, string>();
  for (const r of store.byId.values()) for (const a of r.aliases ?? []) { redirects[classAddress(a)] = r.url; heir.set(a, r.url); }
  // A record with an own address has one page. The address under its class leads there for good.
  for (const r of moved) {
    const from = classAddress(r.id);
    if (has(from)) throw new Error(`the museum wrote a page at ${from}, and ${r.id} has its page at ${r.url} (standsFor in site/museum.ts): a record has one page`);
    if (!has(r.url) && !info.partial) throw new Error(`the museum wrote no page at ${r.url}, the address that standsFor gives to ${r.id}`);
    redirects[from] = r.url;
  }
  // A record below the floor has no page. Its address, which the search names, leads to its row in the list of its class.
  for (const r of store.byId.values()) {
    if (!r.low) continue;
    if (!index[r.cls]) throw new Error(`site/museum.ts must name the A–Z list of the class "${r.cls}" in classIndex: ${r.id} has no page of its own (the floor), and its address must lead to its row`);
    const to = info.rowOf ? info.rowOf(store, r) : rowAddress(store, r, index[r.cls]!);
    if (!has(to) && !info.partial) throw new Error(`${r.id} has no page of its own, and the museum wrote no list at ${to}, where its row should stand`);
    redirects[r.url] = to;
  }
  // The records that left when two were joined (tools/ingest/former.ts). In a part build the heir may be missing.
  const { former } = museumSchema<{ former: Record<string, string> }>('former', { former: {} });
  for (const [from, to] of Object.entries(former)) {
    // A record that was withdrawn with its source, and has no place and no holder, leads to the list of its class ("object").
    const url = store.byId.get(to)?.url ?? heir.get(to) ?? index[to];
    if (!url && !to.includes('/') && !info.partial) throw new Error(`schema/former.json leads ${from} to the list of the class "${to}", and site/museum.ts names no list of it in classIndex`);
    if (!url) continue;
    redirects[classAddress(from)] = url;
    const previous = info.formerAddress?.(from);
    if (previous && !has(previous) && !Object.hasOwn(redirects, previous)) redirects[previous] = url;
  }
  if (hasApi()) Object.assign(redirects, Object.fromEntries(Object.entries(apiRedirects(store)).filter(([from]) => !(from in redirects) && !out.has(`${from.slice(1)}index.html`))));
  out.write('_meta/redirects.json', JSON.stringify({ v: 1, map: Object.fromEntries(Object.entries(redirects).sort()) }));

  // The open data: the records of each class as one gzipped file, and files of their own for the records under
  // CC BY-SA and under the ODbL. The terms of each file come from the data sources of its records (site/lib/licence.ts).
  const files = dataFiles(store);
  const lineOf = new Map<string, string>();
  for (const cls of new Set(files.map((f) => f.cls))) {
    const dir = join(ROOT, 'data', cls);
    for (const f of readdirSync(dir).filter((x) => x.endsWith('.jsonl')).sort()) {
      for (const line of readFileSync(join(dir, f), 'utf8').split('\n')) if (line) lineOf.set((JSON.parse(line) as { id: string }).id, line);
    }
  }
  const withheld = withheldOf(store.byId.values(), ruleOf(store));
  const named = namer(withheld, store.byId.values());
  /** A line of data/ as it is, or without the values that name a picture which is withheld; the line of a veiled picture without the addresses of its files. */
  const openLine = (line: string, id: string) => {
    const read = [...store.unread.keys()].some((id) => line.includes(`"${id}"`)) ? JSON.stringify(withoutUnread(JSON.parse(line) as Rec, store.unread)) : line;
    return named(read) || isVeiled(id, withheld) ? JSON.stringify(openRecord(JSON.parse(read) as { id: string }, withheld, named)) : read;
  };
  const open = new Map(files.flatMap((f) => [...f.ids].sort()).map((id) => [id, openLine(lineOf.get(id)!, id)]));
  const data = files.map((f) => {
    const text = [...f.ids].sort().map((id) => open.get(id)! + '\n').join('');
    const gz = gzipSync(Buffer.from(text, 'utf8'), { level: 9 });
    out.write(`data/${f.name}`, gz);
    return {
      class: f.cls, file: `/data/${f.name}`, records: f.ids.size, bytes: gz.length,
      terms: f.terms === 'by' ? 'credit' : f.terms, licence: f.licence,
      im_text: [...f.ids].filter((id) => holdsImText(store.byId.get(id)!)).length,
      credit: f.credit.map((c) => ({ source: c.source.id, name: c.source.label, licence: licenceName(store, c.source), page: c.source.page ?? '', records: c.records })),
    };
  });
  const texts = writings(store);
  const textsGz = gzipSync(Buffer.from(texts.map((w) => JSON.stringify(w) + '\n').join(''), 'utf8'), { level: 9 });
  out.write(`data/${TEXTS_FILE}`, textsGz);
  out.write('data/index.json', JSON.stringify({
    v: 2,
    about: `The work of the museum on a record is ${dataLicence()}. "terms" of a file is "cc0", "credit", "by-sa" or "odbl". A file with "credit" has records made from sources that ask for credit: credit the sources in "credit", each under its own licence. Records with texts from sources under CC BY-SA are in files of their own, one for each exact licence, which stands in the name (<class>.cc-by-sa-4.0.jsonl.gz) and in "licence": whoever changes them and passes them on does so under the same licence, with the credit. Records from OpenStreetMap are in files of their own under the ODbL 1.0. The descriptions and the summaries of the records kept by islam.museum (the fields desc and x.summary of a record with own = "im") are text of islam.museum, under ${IM_TEXT_LICENCE}: credit "islam.museum contributors" with the address of the page; "im_text" is the number of such records in a file. The description of a record with x.ds is the text of the source at that index of its src list, under the licence of that source.`,
    files: data,
    texts: { file: `/data/${TEXTS_FILE}`, texts: texts.length, bytes: textsGz.length, licence: textLicence(), about: 'The accounts, chapters and stories written for this museum by AI models: by, written, revised, the sources in cites, and the Markdown in text.' },
  }, null, 1) + '\n');
  // The same once more in words, for who opens the folder and no JSON.
  out.write('data/LICENCES.txt', [
    `${title}: the licences of the files in this folder`, '',
    ...data.flatMap((f) => [`${f.file.slice('/data/'.length)}: ${f.licence}`, ...f.credit.map((c) => `  credit: ${c.name}${c.licence ? `, ${c.licence}` : ''}${c.page ? `, ${c.page}` : ''}`)]),
    `${TEXTS_FILE}: ${textLicence()}`, '',
    `The museum's own work on the records is ${dataLicence()}. A file with a licence that asks to share alike has it in its name. index.json says the same for programs.`, '',
  ].join('\n'));

  // The same records once more as the open API, one file for each: from the lines above and from nothing else.
  const leads = (url: string) => has(url) || url in redirects || Boolean(info.partial);
  if (hasApi()) for (const [path, body] of apiFiles({ store, origin: at, leads, cards: new Set(openTensions().keys()), lines: new Map([...open].map(([id, line]) => [id, JSON.parse(line) as Rec])) })) out.write(path, body);

  // The build report holds counts only. Times change from run to run and are printed, not written.
  const records: Record<string, number> = {};
  for (const cls of [...store.byClass.keys()].sort()) records[cls] = n(cls);
  out.write('_meta/build.json', JSON.stringify({
    v: 1, pages: info.pages, records: [...store.byId.values()].length, by_class: records,
    page_families: Object.fromEntries(Object.entries(info.counts).sort()),
  }, null, 1) + '\n');

  // The manifest (_meta/manifest.json) is made by tools/deploy/manifest.mjs, the last step of `museum build`.
}

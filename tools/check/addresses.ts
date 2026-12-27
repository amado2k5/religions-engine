// The check `addresses`: no address of the published version is lost. An id of the museum is permanent, because it is an
// address on the web (docs/engineering/02-architecture.md, section 5). A record that leaves gives its id to another record as an
// alias, or stands in schema/former.json with the record that took its place or the reason why it is gone.
//
// A record is one half. The other half are the pages that are no record: the museum's own structures, its landing pages, the first page of
// every list, the pages about the museum. Their addresses stand in site/addresses.lock, one on a line. `museum check:built` compares the
// file with the build, and `museum addresses:lock` writes it, so a pull request shows every address that comes or goes.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DIST, records, ROOT, type Check, type Problem } from './lib.ts';
import { openLines } from './lost.ts';
import { classAddressFaults } from './museum.ts';
import { waitingPages } from './second-reader.ts';
import { waitingAddresses } from './waiting.ts';
import { addressOf, classAddress } from '../../site/lib/address.ts';
import { loadStories } from '../../site/lib/story.ts';
import { schema } from '../lib/schema.ts';

/** The published version: the main branch as GitHub has it. A workflow names another commit here. */
const BASE = process.env.MUSEUM_BASE_REF || 'origin/main';

const git = (...args: string[]) => execFileSync('git', args, { cwd: ROOT, maxBuffer: 1 << 30, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });

/** The ids and the aliases that stand in the lines of a shard. */
export function idsOf(text: string): { ids: string[]; aliases: string[] } {
  const ids: string[] = [];
  const aliases: string[] = [];
  for (const line of text.split('\n')) {
    const id = /^\{"id":"([^"]+)"/.exec(line)?.[1];
    if (!id) continue;
    ids.push(id);
    // Few records have former ids: only their lines are read as a whole.
    if (line.includes('"aliases":[')) aliases.push(...((JSON.parse(line) as { aliases?: string[] }).aliases ?? []));
  }
  return { ids, aliases };
}

export type Former = { former: Record<string, string>; gone: Record<string, string>; /** How many published addresses are closed, of which no row says which (tools/ingest/lib/ledger.ts). */ closed?: number };

/** The list of former addresses (schema/former.json). */
export function loadFormer(): Former {
  const f = join(ROOT, 'schema', 'former.json');
  return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) as Former : { former: {}, gone: {} };
}

/** The addresses of the old version that lead nowhere today. */
export function lostIds(before: Iterable<string>, today: Set<string>, list: Former): string[] {
  return [...new Set(before)].filter((id) => !today.has(id) && !today.has(list.former[id] ?? '') && !list.gone[id]?.trim()).sort();
}

/** The ids of today with the names of the classes, and the lines of the published version that hold an id that is lost. Null: the version is not in this clone. */
export function compare(base = BASE): { today: Set<string>; lost: { file: string; id: string; line: string }[] } | null {
  try { git('rev-parse', '--verify', '--quiet', `${base}^{commit}`); } catch { return null; }
  const classes = schema('classes').classes as Record<string, { page?: boolean }>;
  const list = loadFormer();
  // The list of a class is an address too: a withdrawn record without a place and a holder leads there (tools/ingest/lib/ledger.ts).
  const today = new Set<string>(Object.keys(classes).filter((c) => classes[c]!.page !== false));
  for (const cls of readdirSync(join(ROOT, 'data'))) {
    for (const f of readdirSync(join(ROOT, 'data', cls))) {
      if (!f.endsWith('.jsonl')) continue;
      const { ids, aliases } = idsOf(readFileSync(join(ROOT, 'data', cls, f), 'utf8'));
      for (const id of [...ids, ...aliases]) today.add(id);
    }
  }
  const lost: { file: string; id: string; line: string }[] = [];
  // Only the shards that differ from the published version can have lost an id.
  const changed = git('diff', '--relative', '--name-only', '--no-renames', '-z', base, '--', 'data').split('\0').filter((f) => f.endsWith('.jsonl') && classes[f.split('/')[1]]?.page !== false);
  for (const file of changed) {
    let old = '';
    // A shard that is new has no older version.
    try { old = git('show', `${base}:./${file}`); } catch { continue; }
    const { ids, aliases } = idsOf(old);
    const missing = new Set(lostIds([...ids, ...aliases], today, list));
    if (!missing.size) continue;
    for (const line of old.split('\n')) {
      if (!line) continue;
      const one = idsOf(line);
      for (const id of [...one.ids, ...one.aliases]) if (missing.has(id)) lost.push({ file, id, line });
    }
  }
  return { today, lost };
}

export function addressProblems(base = BASE): Problem[] {
  const list = loadFormer();
  const file = 'schema/former.json';
  const problems: Problem[] = [];
  const got = compare(base);
  if (!got) return [{ file: 'data/', message: `the published version "${base}" is not in this clone; run: git fetch origin main:refs/remotes/origin/main` }];
  // Addresses that were closed since the published version: the table says how many, and no message says which.
  let before = 0;
  try { before = (JSON.parse(git('show', `${base}:./${file}`)) as Former).closed ?? 0; } catch { /* The published version has no table. */ }
  const shut = (list.closed ?? 0) - before;
  const lost = new Set(got.lost.map((x) => x.id)).size;
  // The two are the same number, or somebody deleted a record beside those that were closed, or wrote the number by hand.
  if (shut < 0) problems.push({ file, message: `the table counts ${list.closed ?? 0} closed addresses, and the published version counts ${before}: the number never goes under it; bring in the published version first` });
  // The lock and the stamps go back too: with the marks of a later import, the next one says "nothing new" and counts nothing.
  const back = ['schema/flags.lock.json', 'ingest/stamps.json'].filter((f) => { try { git('cat-file', '-e', `${base}:./${f}`); return true; } catch { return false; } });
  if (shut > 0 && lost !== shut) problems.push({ file, message: `${lost} addresses of the published version lead nowhere, and the table counts ${shut} that were closed. Bring back what somebody deleted by hand (git checkout ${base} -- ${['data', file, ...back].join(' ')}) and run "museum ingest" again, which counts anew` });
  // A row for a person of a private list would say who it is. So the tool that asks the lists comes first, and the screen names no lost address (lost.ts).
  if (lost !== shut) for (const { file: f, id } of got.lost) problems.push({ file: f, lost: true, message: `the address ${addressOf(id)} of the published version leads nowhere; run "node .engine/tools/ingest/former.ts" on the machine that has the private lists; for a record that no list holds, the reason can stand in ${file}` });
  for (const [from, to] of Object.entries(list.former)) {
    if (got.today.has(from)) problems.push({ file, message: `${from} is a living id, and is also listed as a former one` });
    if (!got.today.has(to)) problems.push({ file, message: `${from} leads to ${to}, which is no record` });
  }
  // The address of a story is the name of its file.
  for (const f of git('diff', '--relative', '--name-only', '--no-renames', '--diff-filter=D', '-z', base, '--', 'content/en/story').split('\0').filter((x) => x.endsWith('.md'))) {
    const id = `story/${f.split('/').pop()!.replace(/\.md$/, '')}`;
    if (!list.gone[id]?.trim() && !list.former[id]) problems.push({ file: f, message: `the story ${id} of the published version is gone; write the reason in ${file}` });
  }
  return problems;
}

export const LOCK = 'site/addresses.lock';
export const readLock = (): string | undefined => { const f = join(ROOT, LOCK); return existsSync(f) ? readFileSync(f, 'utf8') : undefined; };
export const lockLines = (text: string): string[] => text.split('\n').filter(Boolean);
/** The text of the file for a list of addresses: sorted, each once. */
export const lockText = (addresses: Iterable<string>): string => [...new Set(addresses)].sort().map((a) => `${a}\n`).join('');

/** What is wrong with the file itself, which needs no build. */
export function lockFormFaults(text: string | undefined): string[] {
  if (text === undefined || !text.trim()) return ['the museum has no list of the addresses of its own pages: build it and run "museum addresses:lock"'];
  const wrong = lockLines(text).filter((a) => !/^\/(?:[a-z0-9]+(?:-[a-z0-9]+)*\/)*$/.test(a));
  if (wrong.length) return wrong.map((a) => `"${a}" is no address: one address on a line, from "/" to "/"`);
  return text === lockText(lockLines(text)) ? [] : ['the addresses are not sorted, or one stands there twice; run "museum addresses:lock"'];
}

/**
 * The addresses to lock: every page that does not stand at the address of a class (`/place/x/`), less the later pages of a list (`/all/place/t/2/`), which come and go with the
 * number of its records. A later page has a number of 2 or more, the page before it exists, and it links back (`rel="prev"`).
 * A record that the museum shows at an address of its own (`standsFor`) is locked: the class gives that address no permanence.
 */
export function ownAddresses(pages: readonly string[], ofRecord: (url: string) => boolean, linksBack: (url: string) => boolean): { addresses: string[]; later: number } {
  const all = new Set(pages);
  let later = 0;
  const addresses = pages.filter((url) => {
    if (ofRecord(url)) return false;
    const [, base, n] = /^(.*\/)([1-9]\d*)\/$/.exec(url) ?? [];
    if (!base || Number(n) < 2 || !all.has(base) || (Number(n) > 2 && !all.has(`${base}${Number(n) - 1}/`)) || !linksBack(url)) return true;
    later++;
    return false;
  }).sort();
  return { addresses, later };
}

/** The locked addresses without a page and without a redirect. */
export const missingOf = (locked: readonly string[], pages: ReadonlySet<string>, redirects: Readonly<Record<string, string>>): string[] => locked.filter((a) => !pages.has(a) && !Object.hasOwn(redirects, a));
/** The locked addresses that lead nowhere, and the pages that the file does not name yet. `waits` are the addresses that come back when their pages have been read: they are not lost. */
export function lockFaults(locked: readonly string[], own: readonly string[], pages: ReadonlySet<string>, redirects: Readonly<Record<string, string>>, waits: ReadonlySet<string> = new Set()): string[] {
  const known = new Set(locked);
  return [
    ...missingOf(locked, pages, redirects).filter((a) => !waits.has(a)).map((a) => `the address ${a} is not in the build and has no row in the redirect table: an address is permanent`),
    ...own.filter((a) => !known.has(a)).map((a) => `the page ${a} is not in the file; run "museum addresses:lock"`),
  ];
}

/** Writes the file from the build in dist/, and says what came and what went. A build of a part of the museum is refused: its missing pages would leave the file. */
export function writeLock(print: (line: string) => void = console.log): number {
  if (!existsSync(join(DIST, 'index.html'))) { print('The site is not built; run `museum build` first.'); return 2; }
  const pages: string[] = [];
  const walk = (dir: string) => {
    for (const e of readdirSync(join(DIST, dir), { withFileTypes: true })) {
      if (e.isDirectory()) walk(`${dir}${e.name}/`);
      else if (e.name === 'index.html') pages.push(`/${dir}`);
    }
  };
  walk('');
  const redirects = (JSON.parse(readFileSync(join(DIST, '_meta', 'redirects.json'), 'utf8')) as { map: Record<string, string> }).map;
  const classes = schema('classes').classes as Record<string, { page?: boolean }>;
  const waiting = waitingPages();
  const ids = [...[...records()].map((r) => r.rec.id).filter((id) => classes[id.slice(0, id.indexOf('/'))]?.page !== false), ...loadStories().map((s) => `story/${s.slug}`)].filter((id) => !waiting.has(id));
  const built = new Set(pages);
  const missing = classAddressFaults(ids, built, redirects);
  if (missing.length) { print(`dist/ holds a part of the museum only: ${missing.length} records have no page (first: ${missing[0]}). Build the whole museum first.`); return 1; }
  const atClass = new Set(ids.map(classAddress));
  const { addresses } = ownAddresses(pages, (url) => atClass.has(url), (url) => /\srel="prev"/.test(readFileSync(join(DIST, url, 'index.html'), 'utf8')));
  const before = new Set(lockLines(readLock() ?? ''));
  const waits = waitingAddresses(missingOf([...before], built, redirects));
  for (const a of waits) print(`= ${a} (stays: its pages wait for a second reader)`);
  const now = new Set([...addresses, ...waits]);
  for (const a of addresses) if (!before.has(a)) print(`+ ${a}`);
  const gone = [...before].filter((a) => !now.has(a));
  for (const a of gone) if (Object.hasOwn(redirects, a)) print(`- ${a} (redirects to ${redirects[a]})`);
  for (const l of openLines('museum addresses:lock', gone.filter((a) => !Object.hasOwn(redirects, a)).map((a) => ({ file: LOCK, lost: true, message: `- ${a} (leads nowhere now: a published address needs a redirect)` })))) print(l);
  writeFileSync(join(ROOT, LOCK), lockText(now));
  print(`${LOCK}: ${now.size} addresses`);
  return 0;
}

export const addressesCheck: Check = {
  name: 'addresses',
  about: `every address of the published version still leads to a page, and ${LOCK} lists the pages that are not of a record`,
  run: () => [...addressProblems(), ...lockFormFaults(readLock()).map((message) => ({ file: LOCK, message }))],
};

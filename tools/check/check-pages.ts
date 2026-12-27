// site/check-pages.json of a museum: one address of every page family that its build makes, and the parts of its pages that a script
// fills. The check of the built site reads it (is every such part named, with its three states?), and the browser check opens
// the pages (browser.ts).
//
// Every element that a script fills with an answer of a service carries `data-fills="<name>"`: the results of a search, a list
// from the graph. A label that a script changes (the switch of the theme) is no such element.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './lib.ts';

/** The services that a script asks, and the addresses that belong to each. */
export const SERVICES: Record<string, RegExp> = { search: /^\/search\/.*\.json$/, texts: /^\/search\/text\/.*\.json$/, graph: /^\/api\/graph(?:\/|$)/ };

/** A part of a page that a script fills. */
export type Scripted = {
  /** The name of the part: the value of `data-fills` of its element. */
  fills: string;
  /** The address with a question that has an answer. */
  page: string;
  /** Which service the script asks: a key of `SERVICES`. */
  service: string;
  /** What is in the page when the script has finished, in every state (a CSS selector). */
  ready: string;
  /** The part of the page that the script fills: it must hold words in every state (a CSS selector). */
  region: string;
  /** The address with a question that has no answer. A service that is no file of the site is answered with `reply.empty`. */
  empty?: string;
  /** The answers that the check gives in the place of a service that does not run beside it: the body of the JSON. */
  reply?: { answer?: unknown; empty?: unknown };
};
export type CheckPages = {
  /** One address of every page family of the build (`page_families` of _meta/build.json). The family `method` is the page that says how the museum was made. */
  families: Record<string, string>;
  scripted?: Scripted[];
  /** Further addresses: long records, many scripts, a notice. */
  also?: string[];
  /** Pages whose script sends the visitor on, each with the form of the address of arrival (a regular expression). */
  sends_on?: Record<string, string>;
};

export const CHECK_PAGES = 'site/check-pages.json';
export function readCheckPages(root = ROOT): CheckPages | undefined {
  const file = join(root, CHECK_PAGES);
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) as CheckPages : undefined;
}
export const pathOfUrl = (u: string): string => u.split(/[?#]/)[0]!;

/** What is wrong with the list of the museum: a family of the build without an address, an address that is no page. */
export function pageListFaults(list: CheckPages, built: readonly string[], urls: ReadonlySet<string>): string[] {
  const out: string[] = [];
  for (const f of built) if (!list.families[f]) out.push(`the build made pages of the family "${f}", and the list names no address of it`);
  for (const [f, u] of Object.entries(list.families)) if (!urls.has(pathOfUrl(u))) out.push(`the address ${u} of the family "${f}" is no page of the build`);
  for (const u of [...(list.also ?? []), ...Object.keys(list.sends_on ?? {})]) if (!urls.has(pathOfUrl(u))) out.push(`the address ${u} is no page of the build`);
  for (const s of list.scripted ?? []) out.push(...scriptedFaults(s, urls));
  return out;
}

/** What is missing in one entry: the check needs to know how to bring about an answer, an empty answer and a service that is away. */
function scriptedFaults(s: Scripted, urls: ReadonlySet<string>): string[] {
  const out: string[] = [];
  if (!s.page || !urls.has(pathOfUrl(s.page))) out.push(`the scripted page ${s.page} is no page of the build`);
  if (s.empty !== undefined && !urls.has(pathOfUrl(s.empty))) out.push(`the scripted page ${s.empty} is no page of the build`);
  if (!SERVICES[s.service]) out.push(`${s.page}: "${s.service}" is no service; they are ${Object.keys(SERVICES).join(', ')}`);
  if (!s.ready || !s.region) out.push(`${s.page}: "ready" and "region" must say how the check knows that the script has finished, and where`);
  if (s.empty === undefined && s.reply?.empty === undefined) out.push(`${s.page}: the state without an answer needs "empty" (an address) or "reply.empty"`);
  return out;
}

/** The names of the parts of a page that a script fills. */
export const fillsOf = (html: string): string[] => (html.includes('data-fills') ? [...new Set([...html.matchAll(/<[a-z][^>]*?\sdata-fills(?:="([^"]*)")?(?=[\s>/])/g)].map((m) => m[1] ?? ''))] : []);

/**
 * The parts that a script fills and that nobody tests. `found` is each name of the build with the first page that has it; `fillsAt`
 * gives the names of one page. The page of the family `search` is filled by a script in every museum, so it must have such a part.
 */
export function fillsFaults(found: ReadonlyMap<string, string>, list: CheckPages, urls: ReadonlySet<string>, fillsAt: (url: string) => readonly string[]): string[] {
  const out: string[] = [];
  const entries = list.scripted ?? [];
  for (const [name, page] of found) {
    if (!name) out.push(`${page} has an element with data-fills and no name`);
    else if (!entries.some((s) => s.fills === name)) out.push(`${page} has a part that a script fills, data-fills="${name}", and "scripted" has no entry with "fills": "${name}" (an answer, an empty answer, the service away)`);
  }
  for (const s of entries) {
    if (!s.fills) out.push(`${s.page}: the entry does not say which part it tests ("fills": the value of data-fills)`);
    else if (!found.has(s.fills)) out.push(`${s.page}: no page of the build has data-fills="${s.fills}"`);
    else if (s.page && urls.has(pathOfUrl(s.page)) && !fillsAt(pathOfUrl(s.page)).includes(s.fills)) out.push(`${s.page}: this page has no part with data-fills="${s.fills}"`);
    out.push(...scriptedFaults(s, urls));
  }
  const search = list.families?.search;
  if (search && urls.has(pathOfUrl(search)) && !fillsAt(pathOfUrl(search)).length) out.push(`${search}: a script fills the search page, and no element of it carries data-fills`);
  return out;
}

const MAKERS = /\bAI (?:agents?|models?)\b|\bAI\b[^.!?]*\b(?:agents|models)\b|\b(?:agents|models)\b[^.!?]*\bAI\b/;
const MADE = /\b(?:buil[dt]|builds|wr[io]tes?|written|made|makes?|created?)\b/i;
const DENIED = /\b(?:no|not|never|nor|without|none)\s+(?:\w+\s+){0,3}AI\b|\bAI (?:agents?|models?) (?:\w+ )?(?:not|never)\b|n[’']t\b|\bnot (?:been )?(?:built|written|made|created)\b/i;
/** True when the page says in one sentence that AI agents or AI models built or wrote the museum. The header and the footer do not count. */
export function saysWhoBuilt(html: string): boolean {
  const main = /<main\b[\s\S]*<\/main>/.exec(html)?.[0] ?? '';
  const text = main.replace(/<\/(?:p|li|h[1-6]|dd|dt|td|div|section|figcaption|blockquote)>/g, '.\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
  return text.split(/(?<=[.!?])\s+/).some((s) => MAKERS.test(s) && MADE.test(s) && /\bmuseum\b/i.test(s) && !DENIED.test(s));
}

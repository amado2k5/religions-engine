// The check `closed`: the museum cites no web page of a site that is closed to it. The list is schema/closed-sites.json: host, reason, day, and for some a fourth word.
// - Three words in the row: the site is closed to everybody who works here (a bot check, a refusal, a decision of the museum). No page of it is a source.
// - The fourth word "programs": only its robots.txt says no. No script opens it, but a page may be read in Chrome on the founder's Mac (docs/decisions.md, E32 and E33).
//   Then the source says so itself in schema/sources.json: "read": "chrome", "read_on": "<day>". Without both it is a problem.
// Sources that come from islam.museum's own records are not ours to judge: they are copied read-only.
import { ROOT, type Check, type Problem } from './lib.ts';
import { museumSchema } from '../lib/schema.ts';

interface Closed { sites: string[][] }
interface Source { id: string; url?: string; kind?: string; lic?: string; read?: string; read_on?: string }

/** The licences under which a museum gives its data out for everybody to use. */
const OPEN = new Set(['cc0', 'cc-by', 'cc-by-sa', 'public-domain']);

/** The fourth word of a row whose site turns away programs, and nobody else. */
const PROGRAMS = 'programs';
/** A day that the calendar has, and that has come (somewhere on earth it is already tomorrow). */
const isDay = (d?: string): boolean => /^\d{4}-\d\d-\d\d$/.test(d ?? '') && !Number.isNaN(Date.parse(d!)) && new Date(d!).toISOString().startsWith(d!) && Date.parse(d!) <= Date.now() + 86_400_000;

/** The row of the site that a URL belongs to, or undefined. A host stands for its subdomains. Of several rows the strictest speaks: one that is closed to everybody goes before one that is closed to programs alone. */
export function closedSite(url: string, sites: string[][]): string[] | undefined {
  let host: string;
  try { host = new URL(url).hostname.toLowerCase(); } catch { return undefined; }
  const rows = sites.filter(([h]) => host === h || host.endsWith(`.${h}`));
  return rows.find((r) => r[3] !== PROGRAMS) ?? rows[0];
}

export function closedProblems(sources: Source[], sites: string[][]): string[] {
  const out: string[] = [];
  for (const [host, why, day] of sites) if (!host || !why || !/^\d{4}-\d\d-\d\d$/.test(day ?? '')) out.push(`a row without a host, a reason or a day: ${host}`);
  for (const [host, , , word] of sites) if (word !== undefined && word !== PROGRAMS) out.push(`the row of ${host} has the word "${word}"; the only word there is "${PROGRAMS}"`);
  for (const s of sources) {
    if (s.read !== undefined && s.read !== 'chrome') out.push(`${s.id}: "read" is "${s.read}"; the only word there is "chrome"`);
    if ((s.read !== undefined || s.read_on !== undefined) && !(s.read && isDay(s.read_on))) out.push(`${s.id}: "read" and the day "read_on" (2026-12-27) stand together`);
    // The data file that a museum gives out under an open licence is no page that we read: its source names the museum.
    if (s.kind === 'museum-collection' && OPEN.has(s.lic ?? '')) continue;
    const row = s.url ? closedSite(s.url, sites) : undefined;
    if (!row) continue;
    if (row[3] !== PROGRAMS) out.push(`${s.id} is a page of ${row[0]}, which is closed to the museum (${row[1]}). Take another source.`);
    else if (!(s.read === 'chrome' && isDay(s.read_on))) out.push(`${s.id} is a page of ${row[0]}, which is closed to programs (${row[1]}). If the page was read in Chrome, its row says so: "read": "chrome", "read_on": "<day>". Else take another source.`);
  }
  return out;
}

export const closedCheck: Check = {
  name: 'closed',
  about: 'no source of the museum is a page of a closed site (schema/closed-sites.json); a page of a site that is closed to programs alone says that it was read in Chrome, and when',
  run: (): Problem[] => {
    const closed = museumSchema('closed-sites') as Closed;
    const { sources } = museumSchema('sources') as { sources: Source[] };
    return closedProblems(sources, closed.sites).map((message) => ({ file: 'schema/sources.json', message }));
  },
};

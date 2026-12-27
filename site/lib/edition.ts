// The day of the state of the museum: the day of the commit that the site is built from, so a build stays a function
// of the commit. It stands on one page and in one small file, never in the pages of the records.
import { execFileSync } from 'node:child_process';
import { ROOT } from '../../tools/lib/paths.ts';
import { dayWords } from './dates.ts';

/** Where the script of a page finds the day. */
export const EDITION_FILE = 'about/cite/edition.json';

let known: { day: string; words: string } | undefined;

export function editionDay(): { day: string; words: string } {
  if (known) return known;
  let day = '';
  try { day = execFileSync('git', ['log', '-1', '--format=%cs'], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { /* no git here */ }
  // A copy of the source without its history has no commit to ask. A build reads no clock, so the caller states the day.
  if (!/^\d{4}-\d\d-\d\d$/.test(day)) day = process.env.MUSEUM_EDITION_DAY ?? '';
  if (!/^\d{4}-\d\d-\d\d$/.test(day)) throw new Error(`${ROOT} is no git repository with a commit: set MUSEUM_EDITION_DAY to the day of the source, as 2026-12-26`);
  known = { day, words: dayWords(day) };
  return known;
}

/** The year of the state of the museum: "this year" of every page. */
export const editionYear = (): number => Number(editionDay().day.slice(0, 4));

// The tables of feast days: calendars/<id>.json. The days are computed beforehand, by a program that is named, by a rule that is written down, and tested against
// something else; nothing on a page and nothing in the build computes a feast. A community that counts differently has a line of its own (`for`).
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './paths.ts';

export const TABLES = 'calendars';
export type FeastDay = {
  feast: string;
  /** The day of the common calendar, and the last day where the feast has several. */
  on: string; until?: string;
  /** The same day in the words of its own calendar: "15 Nisan 5787". */
  local?: string;
  /** The community that keeps it on this day. Without it the line stands for the rule of the table. */
  for?: string;
  /** Where the day is kept on this date, when that differs from land to land: "Israel". */
  where?: string;
};
export type FeastTable = {
  v: 1; id: string; calendar: string; title: string;
  /** The rule in words that a visitor understands, and the source that states it. */
  rule: string; source: string;
  /** Who computed the days. */
  maker: { name: string; url: string; terms: string };
  /** What the days were compared with. An untested table is no table. */
  tested: string[];
  /** What the table does not know. Shown beside the days. */
  limits: string[];
  days: FeastDay[];
};

export function feastTables(root = ROOT): FeastTable[] {
  const at = join(root, TABLES);
  if (!existsSync(at)) return [];
  return readdirSync(at).filter((f) => f.endsWith('.json') && !f.startsWith('.')).sort().map((f) => {
    try { return JSON.parse(readFileSync(join(at, f), 'utf8')) as FeastTable; } catch (e) { throw new Error(`${TABLES}/${f}: ${(e as Error).message}`); }
  });
}

/** True for a day that exists: 2027-02-30 does not. */
export const isDay = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s;

/** What is wrong with a table. Pure. */
export function tableFaults(t: FeastTable, known: (id: string) => boolean, calendars: Readonly<Record<string, unknown>>): string[] {
  const out: string[] = [];
  const filled = (x: unknown): boolean => typeof x === 'string' && x.trim() !== '';
  if (!Object.hasOwn(calendars, t.calendar)) out.push(`"calendar": "${t.calendar}" is not in schema/calendars.json`);
  for (const k of ['title', 'rule'] as const) if (!filled(t[k])) out.push(`"${k}" is missing`);
  if (!known(t.source)) out.push('"source" must be the source record that states the rule');
  if (!filled(t.maker?.name) || !/^https:\/\//.test(t.maker?.url ?? '') || !filled(t.maker?.terms)) out.push('"maker" must say who computed the days: name, url, terms');
  if (!Array.isArray(t.tested) || !t.tested.some(filled)) out.push('"tested" must say what the days were compared with; an untested table is not shown');
  if (!Array.isArray(t.limits)) out.push('"limits" is a list of what the table does not know');
  if (!Array.isArray(t.days) || !t.days.length) return [...out, '"days" is empty'];
  const seen = new Map<string, string>();
  for (const [i, d] of t.days.entries()) {
    const at = `days[${i}] (${d.feast})`;
    if (!filled(d.feast) || !d.feast.startsWith('feast/') || !known(d.feast)) out.push(`${at}: there is no such feast`);
    if (!isDay(d.on)) out.push(`${at}: "${d.on}" is no day`);
    if (d.until !== undefined && (!isDay(d.until) || d.until <= d.on)) out.push(`${at}: "until" must be a later day`);
    if (d.for !== undefined && !known(d.for)) out.push(`${at}: there is no record ${d.for}`);
    // Two days for one feast in one year, and nothing that tells them apart, would leave the visitor to guess.
    const key = [d.feast, d.on?.slice(0, 4), d.for ?? '', d.where ?? '', d.local ?? ''].join('|');
    if (seen.has(key)) out.push(`${at}: ${seen.get(key)} and ${d.on} stand for one feast in one year; say for whom ("for") or where ("where") each is kept`);
    seen.set(key, d.on);
  }
  return out;
}

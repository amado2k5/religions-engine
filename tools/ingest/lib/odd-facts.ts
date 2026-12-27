// Statements of Wikidata that are true for the database and say nothing, or something wrong, to a visitor.
//
// "Part of: list of World Heritage in Danger" names a list and no thing. "Period: late modern period" says less than the
// date beside it. An institute has no height above the sea, a tale no occupation, a library no citizenship: such a row
// comes from a statement on the office, the author or the building of the subject. A single wrong statement is no
// matter for a rule: it stands in schema/record-fixes.json (`leftOut`) with its evidence.
import { museumSchema } from '../../lib/schema.ts';
import type { Fact } from './types.ts';

/** Facts that only some classes can have. A class that is not named here keeps every fact. */
const ONLY: Record<string, ReadonlySet<string>> = {
  occupation: new Set(['person', 'object']),
  citizenship: new Set(['person']),
  title: new Set(['person', 'object', 'work']),
  population: new Set(['place', 'state', 'group']),
  elevation: new Set(['place', 'monument']),
};
const LIST = /\blist\b/i;
/**
 * The language of a country today, put on people of its past. Which language that is, and from which year people of the
 * country spoke it, only the museum knows (`later_languages` in schema/periods.json: the words of the source and the
 * year, `[["Arabic", 640]]`). A museum that states nothing has no such rule: in some countries of the family the
 * language of today is as old as the first inscriptions.
 */
type Later = { later_languages?: [language: string, from: number][]; public_life_from?: number };
const said = museumSchema<Later>('periods', {});
const laterFrom = (language: string): number | undefined => /^(?:Old|Ancient|Archaic|Proto)\b/i.test(language) ? undefined : (said.later_languages ?? []).find(([word]) => language === word || language.endsWith(` ${word}`))?.[1];
/**
 * The wife of a king did not rule, and no more did a king's daughter who was a priestess: the source uses
 * one word for all of them, and its description tells them apart.
 */
const RULED = new Set(['queen regnant', 'sovereign', 'king']);
const DID_NOT_RULE = /\bqueen consort\b|\bprincess\b.{0,20}\bpriest(?:ess)?\b/i;
/** Words for a public life of today, which the source puts on kings, their wives and their viziers. Its description names the few who had one. */
const OF_TODAY = new Set(['politician', 'statesperson']);
/** The year from which a word of today can stand for a public life in this country (`public_life_from` in schema/periods.json); without it the rule asks the description alone. */
export const PUBLIC_LIFE_FROM = said.public_life_from;
const PUBLIC_LIFE = /\b(?:politicians?|states(?:man|men|woman|person)|senators?|consuls?|dictator|triumvir|tribune|minister|prefect|governor|general|orator|usurper)\b/i;
/** Words of a description that put a person in antiquity, for a person whose years the record does not know. */
const ANCIENT = /\b[Aa]ncient \p{Lu}\p{L}+|\bBCE?\b/u;
const NO_PERIOD = /one-year-period$|^(?:newest history|late modern period|contemporary history)$/;

/**
 * Why a fact is not printed, or nothing when it is. `lastYear` is the last year of a life that the record knows, and
 * `desc` the description of the source.
 */
export function oddFact(cls: string, fact: Pick<Fact, 'k' | 'v'>, lastYear?: number, desc?: string): string | undefined {
  const only = ONLY[fact.k];
  if (only && !only.has(cls)) return `${fact.k}: no ${cls} has one`;
  if (fact.k === 'part of' && LIST.test(String(fact.v))) return 'part of: a list and no thing';
  if (cls === 'person' && fact.k === 'language' && lastYear !== undefined && lastYear < (laterFrom(String(fact.v)) ?? -Infinity)) return `language: ${fact.v} before ${laterFrom(String(fact.v))}`;
  if (cls === 'person' && desc !== undefined && RULED.has(String(fact.v)) && DID_NOT_RULE.test(desc)) return `${fact.v}: the source describes a queen consort, or a princess and priestess`;
  if (cls === 'person' && fact.k === 'occupation' && OF_TODAY.has(String(fact.v)) && !PUBLIC_LIFE.test(desc ?? '')
    && (lastYear !== undefined ? PUBLIC_LIFE_FROM !== undefined && lastYear < PUBLIC_LIFE_FROM : ANCIENT.test(desc ?? ''))) return `${fact.v}: a word of today for a person of the past`;
  if (fact.k === 'period' && NO_PERIOD.test(String(fact.v))) return 'period: words that say less than the date';
  return undefined;
}

/** A year that the source knows as a year, and not as a century or about. */
const SURE = new Set(['day', 'month', 'year']);
/** A statement on an office or a team that lies outside a life speaks of a namesake; a marriage is real and its year is not. */
const OF_A_NAMESAKE = new Set(['held_office', 'member_of']);
const LIFE = new Set([...OF_A_NAMESAKE, 'spouse_of']);

interface Day { y: number; p?: string }
type Statement = readonly [string, string, Record<string, unknown>?];

/**
 * Whether the first year of a statement lies outside the life of the person: 'statement' when all of it goes, 'year'
 * when only its years go. 'end' when it began in the life and its last year lies after the death: that year goes. One
 * year after the death is allowed, because two sources count the years in two ways.
 */
export function outsideLife(rel: Statement, start?: Day, end?: Day): 'statement' | 'year' | 'end' | undefined {
  const { from, to } = rel[2] ?? {};
  if (!LIFE.has(rel[0]) || typeof from !== 'number') return undefined;
  // Before our era one king has the years of two chronologies: that he "reigned after his death" says nothing.
  if (from < 0 || (start?.y ?? 0) < 0 || (end?.y ?? 0) < 0) return undefined;
  const before = start !== undefined && SURE.has(start.p ?? '') && from < start.y;
  const after = end !== undefined && SURE.has(end.p ?? '') && from > end.y + 1;
  // A wedding at nine years: the marriage stays, and one of the two years is wrong. A child can be a caliph, so an office stays.
  if (rel[0] === 'spouse_of' && start !== undefined && SURE.has(start.p ?? '') && from < start.y + 12) return 'year';
  if (!before && !after) return typeof to === 'number' && end !== undefined && SURE.has(end.p ?? '') && to > end.y + 1 ? 'end' : undefined;
  return OF_A_NAMESAKE.has(rel[0]) ? 'statement' : 'year';
}

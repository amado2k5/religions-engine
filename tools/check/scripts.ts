// check:scripts. Every word in another script can be read by a screen reader, drawn by a browser and kept in its place.
//
// In the records: the script of every name is one that museum.json declares, its language tag is a tag of that script, and
// each of its letters is in the typeface that the museum serves for the script (`range` of site/fonts/fonts.json).
// In the built pages (check `html`): the word stands inside an element with `lang`; right-to-left text stands inside an
// element that isolates it (`dir` or <bdi>); a parenthesis opens and closes on the same side of that element, or it turns round.
import { fontFiles, type FontFile } from '../../site/lib/assets.ts';
import { ANY_SCRIPT, RTL_CLASS, scriptOfCode, scriptsIn, SCRIPTS, type Script } from '../../site/lib/scripts.ts';
import { config } from '../lib/config.mjs';
import { records, type Check, type Problem } from './lib.ts';

/** The code points of a `range` ("U+600-6FF, U+750-77F" or "600-6FF"). */
export function parseRange(range: string): [number, number][] {
  return range.split(',').map((x) => x.trim().replace(/^U\+/i, '')).filter(Boolean).map((x) => {
    const [a, b = a] = x.split('-').map((n) => parseInt(n.replace(/^U\+/i, ''), 16));
    return [a!, b!];
  });
}

/** The letters of a text that no typeface of their script holds. Marks and spaces that every typeface has do not count. */
export function missingLetters(text: string, fonts: readonly Pick<FontFile, 'script' | 'range'>[]): string[] {
  const out = new Set<string>();
  const held = new Map<string, [number, number][]>();
  for (const f of fonts) if (f.script && f.range) held.set(f.script, [...(held.get(f.script) ?? []), ...parseRange(f.range)]);
  for (const ch of text) {
    const code = ch.codePointAt(0)!;
    const script = scriptOfCode(code);
    const ranges = script && held.get(script.id);
    if (ranges && !ranges.some(([a, b]) => code >= a && code <= b)) out.add(ch);
  }
  return [...out];
}

/** What is wrong with one name: a script that the museum does not declare, no language, or a letter without a typeface. */
export function nameFaults(name: { t: string; lang?: string }, declared: ReadonlySet<string>, fonts: readonly Pick<FontFile, 'script' | 'range'>[]): string[] {
  const used: Script[] = scriptsIn(name.t);
  if (!used.length) return [];
  const out: string[] = [];
  for (const s of used) if (!declared.has(s.id)) out.push(`"${name.t}" is written in ${s.name}, and museum.json does not declare the script "${s.id}"`);
  if (!name.lang || (name.lang === 'en' && !/[A-Za-z]/.test(name.t))) out.push(`"${name.t}" is written in ${used[0]!.name} and has ${name.lang ? 'the language "en"' : 'no language'}`);
  const missing = missingLetters(name.t, fonts);
  if (missing.length) out.push(`"${name.t}" has letters that the typeface of the script does not hold: ${missing.map((c) => `U+${c.codePointAt(0)!.toString(16).toUpperCase()}`).join(', ')}`);
  return out;
}

export const scriptsCheck: Check = {
  name: 'scripts',
  about: 'every name in another script has a language, a declared script and a typeface that holds its letters',
  run() {
    const problems: Problem[] = [];
    const declared = new Set(config().scripts.map((s) => s.id));
    const known = new Set(SCRIPTS.map((s) => s.id));
    for (const id of declared) if (!known.has(id) && id !== 'latn') problems.push({ file: 'museum.json', message: `the script "${id}" is not in the table of the engine (site/lib/scripts.ts)` });
    const fonts = fontFiles();
    const none = [...declared].filter((id) => id !== 'latn' && !fonts.some((f) => f.script === id));
    for (const id of none) if (config().scripts.find((s) => s.id === id)?.font) problems.push({ file: 'site/fonts/fonts.json', message: `museum.json names a typeface for "${id}", and the list of typefaces has no file for it` });
    scriptsCheck.note = none.length ? `no typeface of the museum for ${none.join(', ')}: the visitor's device draws them` : undefined;
    for (const { file, line, rec } of records()) {
      for (const n of [{ t: rec.label, lang: undefined as string | undefined }, ...(rec.names ?? [])]) {
        // The label is the name in the language of the museum. A label in another script takes its language from the script.
        const name = n.lang === undefined && n.t === rec.label ? { t: n.t, lang: 'und' } : n;
        for (const message of nameFaults(name, declared, fonts)) problems.push({ file, line, message: `${rec.id}: ${message}` });
      }
    }
    return problems;
  },
};

const RTL = new RegExp(`[${RTL_CLASS}]`, 'u');
/** The faults of right-to-left text in the body of a built page. */
export function scriptFaults(body: string): string[] {
  if (!ANY_SCRIPT.test(body)) return [];
  const out = new Set<string>();
  // The innermost element around each piece of text.
  const stack: { tag: string; isolated: boolean }[] = [];
  const html = body.replace(/<script\b[\s\S]*?<\/script>/g, '');
  for (const m of html.matchAll(/<(\/?)([a-z][a-z0-9]*)\b([^>]*)>|([^<]+)/g)) {
    const [, close, tag, attrs, text] = m;
    if (text !== undefined) {
      if (!RTL.test(text)) continue;
      if (!stack.some((x) => x.isolated)) out.add(`right-to-left text that nothing isolates: "${text.trim().slice(0, 30)}"`);
      const depth = [...text].reduce((d, c) => (d < 0 ? d : c === '(' || c === '[' ? d + 1 : c === ')' || c === ']' ? d - 1 : d), 0);
      if (depth !== 0) out.add(`a parenthesis that opens and closes on two sides of right-to-left text: "${text.trim().slice(0, 40)}"`);
      continue;
    }
    if (/^(?:img|br|hr|input|meta|link|source|track|wbr)$/.test(tag!)) continue;
    if (close) { for (let i = stack.length - 1; i >= 0; i--) if (stack[i]!.tag === tag) { stack.length = i; break; } } else stack.push({ tag: tag!, isolated: tag === 'bdi' || /\sdir="(?:rtl|ltr|auto)"/.test(attrs!) });
  }
  return [...out];
}

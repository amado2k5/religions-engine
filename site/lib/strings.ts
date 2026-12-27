// The interface strings. Every fixed word of the interface comes from site/strings/<lang>.json, so that a second
// language can be added without a change to the templates. The engine holds the words that its own parts print; a
// museum adds its words in its own site/strings/en.json, and may say any of the engine's in its own way.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ENGINE, ROOT } from '../../tools/lib/paths.ts';

const read = (root: string): Record<string, string> => {
  const file = join(root, 'site', 'strings', 'en.json');
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) as Record<string, string> : {};
};
const table: Record<string, string> = { ...read(ENGINE), ...read(ROOT) };

/** Every string as the museum prints it, for the checks. */
export const strings: Readonly<Record<string, string>> = table;

/** The string for a key, with `{0}`, `{1}` replaced. A missing key stops the build. */
export function t(key: string, ...args: (string | number)[]): string {
  const s = table[key];
  if (s === undefined) throw new Error(`No interface string for "${key}" in site/strings/en.json`);
  return args.length ? s.replace(/\{(\d)\}/g, (_m, i) => String(args[Number(i)] ?? '')) : s;
}

export function hasString(key: string): boolean {
  return key in table;
}

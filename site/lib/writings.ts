// The texts that were written for this museum as open data: the accounts of the records, the chapters and the stories, one line
// for each, with the model that wrote it, the day, the sources that it cites, and its Markdown. The records are in the files of their
// classes; without this file the museum's own best work could be read here and not taken away.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from '../../tools/lib/paths.ts';
import { openMarkdown } from './prose.ts';
import { ruleOf } from './rule.ts';
import type { Store } from './store.ts';

export const TEXTS_FILE = 'texts.jsonl.gz';
export type Writing = { id: string; url: string; title: string; by: string; written: string; revised?: string; cites: string[]; text: string };

/** Splits a prose file into its front part and its Markdown. */
export function frontOf(file: string): { meta: Record<string, string>; body: string } {
  const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(file);
  if (!m) throw new Error('a prose file needs a front part between two lines of ---');
  const meta: Record<string, string> = {};
  for (const line of m[1]!.split('\n')) { const i = line.indexOf(':'); if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim(); }
  return { meta, body: m[2]!.trim() };
}

/** The sources that a text cites, in the order of their first use: "source/a-chronicle v.2 p.139". */
export const citesOf = (body: string): string[] => [...new Set([...body.matchAll(/\{cite:([^"}]+?)\s*(?:"[^"]*")?\}/g)].map((m) => `source/${m[1]!.trim()}`))];

/** The Markdown without the directives (`:: see`, `:: place`, `:: period`, `:: picture`) that name a record which is left out of the build. */
export function withoutWaiting(body: string, unread: { has: (id: string) => boolean; size: number }): string {
  if (!unread.size) return body;
  return body.replace(/^::[ \t]*(see|place|period|picture)[ \t]+(.*?)[ \t]*\n(\n?)/gm, (whole, name: string, value: string, gap: string) => {
    const ids = value.split(',').map((x) => x.trim()).filter(Boolean);
    const open = ids.filter((id) => !unread.has(id));
    return open.length === ids.length ? whole : open.length ? `:: ${name} ${open.join(', ')}\n${gap}` : '';
  });
}

/** The Markdown without the `:: picture` of a picture that no page shows: the text file names no picture that the page leaves out. */
export function withoutWithheld(body: string, shown: (id: string) => boolean): string {
  return body.replace(/^::[ \t]*picture[ \t]+(.*?)[ \t]*\n(\n?)/gm, (whole, value: string) => (value.split(',').map((x) => x.trim()).filter(Boolean).every(shown) ? whole : ''));
}

const cache = new WeakMap<Store, Writing[]>();
/** Every text whose page is in this build, ordered by id. */
export function writings(store: Store): Writing[] {
  const known = cache.get(store);
  if (known) return known;
  const out: Writing[] = [];
  const rule = ruleOf(store);
  const shown = (id: string) => { const s = rule.of(id).state; return s === 'shown' || s === 'veiled'; };
  const base = join(ROOT, 'content', 'en');
  if (!existsSync(base)) return out;
  for (const cls of readdirSync(base).sort()) {
    // The pages about the museum are not texts about the history, and `av` holds the captions of the films.
    if (cls === 'pages' || cls.startsWith('.') || !store.byClass.has(cls)) continue;
    const dir = join(base, cls);
    if (!existsSync(dir)) continue;
    for (const f of readdirSync(dir).filter((x) => x.endsWith('.md') && !x.startsWith('.')).sort()) {
      const slug = f.slice(0, -3);
      const r = store.byId.get(`${cls}/${slug}`);
      if (!r) continue;
      const { meta, body } = frontOf(readFileSync(join(dir, f), 'utf8'));
      if (!meta.by || !meta.written) continue;
      out.push({ id: r.id, url: r.url, title: meta.title ?? r.label, by: meta.by, written: meta.written, ...(meta.revised ? { revised: meta.revised } : {}), cites: citesOf(body), text: openMarkdown(withoutWithheld(withoutWaiting(body, store.unread), shown)) });
    }
  }
  cache.set(store, out);
  return out;
}

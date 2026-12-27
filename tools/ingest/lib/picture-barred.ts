// The holders whose pictures no importer copies, also when the file is in the harvest and its licence looks open. Taken over from the
// engine that ours was copied from (its tools/ingest/lib/picture.ts, commit 551bff6); the importer of chosen records asks it.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ENGINE } from '../../lib/paths.ts';
import type { ManifestLine } from './manifest.ts';

export type BarredRow = { source?: string; hosts: string[]; why: string };
export const NO_PICTURES_FILE = 'schema/no-pictures-from.json';
let barred: BarredRow[] | undefined;
/** The engine's own list: a museum has no file of this name and cannot change it. */
export function noPicturesFrom(): BarredRow[] {
  return barred ??= (JSON.parse(readFileSync(join(ENGINE, NO_PICTURES_FILE), 'utf8')) as { no_pictures_from: BarredRow[] }).no_pictures_from;
}

/** A host of the list covers its subdomains; one that begins with `www.` covers itself alone. */
const covers = (listed: string, host: string): boolean => host === listed || (!listed.startsWith('www.') && host.endsWith(`.${listed}`));

/** Every host that an address names: its own, and that of an address inside it (a copy in an archive of the web). Nothing when the address cannot be read. */
function hostsOf(address: unknown): string[] | undefined {
  if (typeof address !== 'string' || !address.trim()) return undefined;
  let text = address.trim();
  // "//ids.si.edu/x.jpg" and "ids.si.edu/x.jpg" name their host too.
  if (text.startsWith('//')) text = `https:${text}`; else if (!/^[a-z][a-z0-9+.-]*:/i.test(text)) text = `https://${text}`;
  if (!URL.canParse(text)) return undefined;
  const url = new URL(text);
  const own = url.hostname.replace(/\.$/, '');
  if (!/^https?:$/.test(url.protocol) || !own.includes('.')) return undefined;
  let rest = `${url.pathname}${url.search}`;
  for (let i = 0; i < 2; i++) try { rest = decodeURIComponent(rest); } catch { break; }
  const inside = rest.toLowerCase().split(/[/?&=#\s]+/).map((x) => x.replace(/^[^@]*@/, '').replace(/:\d*$/, '').replace(/\.$/, '')).filter((x) => /^(?:[a-z0-9-]+\.)+[a-z]{2,}$/.test(x));
  return [own, ...inside];
}

/** Whether no picture of this line is copied: by its `source`, by a host of its `source_url`, or because that address cannot be read. */
export function pictureBarred(line: Pick<ManifestLine, 'source' | 'source_url'>, rows: readonly BarredRow[] = noPicturesFrom()): boolean {
  if (rows.some((r) => r.source === line.source)) return true;
  const hosts = hostsOf(line.source_url);
  return !hosts || hosts.some((host) => rows.some((r) => r.hosts.some((h) => covers(h, host))));
}

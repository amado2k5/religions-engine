// The source of a holder has the id that the museum gave it: one museum says `source/met`, another `source/met-open-access`, and judged pages cite both. So
// no tool of the engine writes such an id. It asks the museum: the `source` of the holder's row in schema/holders.json, found by the host of the
// holder; where no row has the host, the rows of schema/sources.json with it.
import { museumSchema } from './schema.ts';

type Row = { id: string; url?: string; source?: string };
export type HolderFiles = { holders: readonly Row[]; sources: readonly Row[] };
export const holderFiles = (): HolderFiles => ({
  holders: museumSchema<{ holders: Row[] }>('holders', { holders: [] }).holders, sources: museumSchema<{ sources: Row[] }>('sources', { sources: [] }).sources,
});
const at = (url: string | undefined, host: string): boolean => {
  if (!url || !URL.canParse(url)) return false;
  const h = new URL(url).hostname;
  return h === host || h.endsWith(`.${host}`);
};
/** The ids of the sources of the holder at a host ("metmuseum.org"), as this museum calls them. Pure with `files`. */
export function sourcesOfHost(host: string, files: HolderFiles = holderFiles()): ReadonlySet<string> {
  const own = files.holders.flatMap((h) => (h.source && at(h.url, host) ? [h.source] : []));
  return new Set(own.length ? own : files.sources.filter((s) => at(s.url, host)).map((s) => s.id));
}

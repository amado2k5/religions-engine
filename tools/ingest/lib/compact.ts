// What the compact file of Wikidata was made of, for the tool that writes it (../wikidata-compact.ts) and for the importers that read it. Nothing is written here.
import type { Harvest } from './harvest.ts';
import type { ManifestLine } from './manifest.ts';
import type { NameLanguages } from './names-in.ts';

/** Goes up when the tool makes other lines of the same parts: then the importers ask for a new run. */
export const COMPACT_V = 1;
export type CompactMeta = { v: number; about: string; quals: string[]; name_languages: NameLanguages; items: number; parts: { path: string; sha256: string }[] };
/** The parts of a harvest lie in `entities/` and in the folders of the later rounds beside it: `entities-extra/`, `entities-low/`, `entities-low2/`. */
const PART = /^wikidata\/entities(?:-[a-z0-9]+)?\/part-\d+\.jsonl\.gz$/;
/** The lines of the part files of a harvest, in the order of their paths. */
export const partLines = (harvest: Harvest): Map<string, ManifestLine> =>
  new Map(harvest.parts.flatMap((p) => [...p.read.lines].filter(([path, l]) => l.source === 'wikidata' && PART.test(path))).sort((a, b) => (a[0] < b[0] ? -1 : 1)));

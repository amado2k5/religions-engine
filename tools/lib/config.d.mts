// The types of tools/lib/config.mjs, for the TypeScript tools.

/** One script that a museum shows as text. `id` is the ISO 15924 code in lower case (site/lib/scripts.ts), or `latn`. `letters`: for `latn` alone, the letters that the museum sets in a second Latin typeface. */
export type ScriptUse = { id: string; lang: string; font?: string; letters?: string; note?: string; device?: true };

export type Country = { slug: string; name: string; wikidata: string };

/** museum.json. A museum's templates may read keys of their own from it; the engine reads only these. */
export type MuseumConfig = {
  about?: string;
  country: Country;
  engine: { ref: string; sha?: string };
  lang: 'en';
  title: string;
  short_title: string;
  tagline: string;
  themes: { dark: string; light: string };
  scripts: ScriptUse[];
  map: { frame: [number, number, number, number]; known?: { north_of?: [string, string]; east_of?: [string, string] }; /** Records that lie outside the frame because they are abroad. */ outside?: string[] };
  graph?: { budget?: Record<string, number> };
  /** The numbers that only the museum can state; the names are those of FLOORS. */
  floors?: Record<string, number>;
  /**
   * How the museum shows human remains: "behind-notice" (the default: a notice and a blurred preview, after the review mark of two readers) or
   * "none" (no picture flagged `human-remains` is shown, linked, uploaded or put on a card, whatever review lines exist; the record keeps its text).
   */
  pictures?: { human_remains?: 'behind-notice' | 'none'; /** Whom the museum never shows (tools/safety/figures.ts); absent: every prophet of Islam. */ never_shown?: 'prophets' | 'muhammad-and-companions' };
  /** The folder of the harvest, where it is not on the drive of the harvest. */
  raw?: string;
  /** Whether a year of the Islamic calendar is computed beside a date. Absent: no. */
  hijri?: boolean;
  data_licence?: string;
  text_licence?: string;
  [key: string]: unknown;
};

export type Environment = {
  name: 'production' | 'uat';
  bucket: string;
  prefix: string;
  host: string;
  origin: string;
  worker: string;
  graphWorker: string;
  robots: 'allow' | 'noindex';
  /** The namespace of the graph Worker's rate limit: a number of the Cloudflare account, one per museum and environment. */
  rateLimitNamespace: string;
  /** The daily trigger of the graph Worker's heartbeat. */
  heartbeatCron: string;
};

export type Hosting = {
  slug: string;
  prefix: string;
  /** What the sync writes into the graph database of the museum. */
  stamp: string;
  /** Whether the museum has the open API and the MCP server (docs/decisions.md, S71). */
  api: boolean;
  repository: string;
  mediaRelease: string;
  indexnowSecret: string;
  environments: { production: Environment; uat: Environment };
};

export const ENGINE: string;
export const USER_AGENT: string;
export const ZONE: string;
export const OWNER: string;
export const BUCKETS: Readonly<{ production: string; uat: string }>;
export const CLOSED_ENVIRONMENTS: Readonly<Record<string, { since: string; by: string }>>;
export const CLOSED_PREFIXES: readonly string[];
export const MUSEUMS: Readonly<Record<string, Readonly<Country & { order?: number; live?: boolean; api?: boolean }>>>;
export const FLOORS: Readonly<Record<string, 'count' | 'share'>>;
export function museumRoot(from?: string): string;
export function checkConfig(raw: unknown): MuseumConfig;
export function config(): MuseumConfig;
export function country(): Country;
export function hosting(slug?: string): Hosting;
export function environment(name: string, slug?: string): Environment;
export function ownsKey(key: unknown, slug?: string): boolean;
export function family(slug?: string): { parent: { name: string; url: string }; sisters: { slug: string; name: string; url: string; order: number }[]; /** The museums that are not open yet. */ closed: { slug: string; name: string; order: number }[] };

export const ENGINE_REPOSITORY: string;

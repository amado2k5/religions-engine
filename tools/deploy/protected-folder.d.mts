import type { Check } from '../check/lib.ts';

type Options = { fetch?: typeof fetch; pause?: (ms: number) => Promise<unknown>; buckets?: readonly string[] };
export const CLEANUP: string;
export const OWN_BUCKETS: readonly string[];
export function sharesBuckets(buckets?: readonly string[]): boolean;
export function protectedFolders(source: string): string[];
export function assertProtected(slug: string, options?: Options): Promise<string>;
export function main(argv: readonly string[], options?: Options & { log?: (line: string) => void }): Promise<void>;
export const protectedFolderCheck: Check;

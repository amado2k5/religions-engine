import type { Check } from '../check/lib.ts';

type Options = { fetch?: typeof fetch; pause?: (ms: number) => Promise<unknown> };
export const CLEANUP: string;
export function protectedFolders(source: string): string[];
export function assertProtected(slug: string, options?: Options): Promise<string>;
export function main(argv: readonly string[], options?: Options & { log?: (line: string) => void }): Promise<void>;
export const protectedFolderCheck: Check;

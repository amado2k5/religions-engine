// The types of tools/deploy/lib/args.mjs, for the TypeScript tools.
export function parseArgs(argv: string[], options?: { values?: string[]; flags?: string[] }): Record<string, string | true | undefined>;
export function wholeNumber(value: string | undefined, name: string, options?: { fallback?: number; min?: number }): number | undefined;
export function isMain(metaUrl: string): boolean;

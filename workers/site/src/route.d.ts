// The part of route.js that the build and the checks read: how the records of a large museum lie in packs.
export const PACKS: number;
export const PACK_FROM: number;
export function packOf(id: string): string;
export function fromPack(text: string, id: string): string | null;

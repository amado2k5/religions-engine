// The addresses of the scanned pages that the citation checker found. It imports nothing, so the tools without packages can read them too.

/** The address of the scanned page of each checked citation: "source id|locator" to the address. */
export type Leaves = Map<string, string>;

/**
 * Reads the result file of the citation checker (`<slug>.cites.json`, the text of it) and gives the address of
 * the scanned page for each marker that the checker found on a page. A result with the offset 0 comes first: its
 * address is the page that the marker names.
 */
export function leavesOf(stored: string | null): Leaves {
  const out: Leaves = new Map();
  if (!stored) return out;
  const entries = (JSON.parse(stored) as { cites?: { s?: string; loc?: string; leaf?: string; offset?: number; status?: string }[] }).cites ?? [];
  for (const e of [...entries].sort((a, b) => Math.abs(a.offset ?? 0) - Math.abs(b.offset ?? 0))) {
    if (!e.s || !e.leaf || e.status !== 'verified') continue;
    const key = `${e.s}|${e.loc ?? ''}`;
    if (!out.has(key)) out.set(key, e.leaf);
  }
  return out;
}

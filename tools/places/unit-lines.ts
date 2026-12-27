// `museum unit-lines`: a table of the administrative units by age, with the number of records that the museum holds there and what its page says, so that a writer
// sees where a line can be written (contracts/places.md, section 3.6). It proposes a record for each unit that has none.
//
//   museum unit-lines           prints the table and writes nothing
//   museum unit-lines --fill    writes { "none": true } where the museum holds no record of that age in that unit and no line stands, and takes such an entry
//                               away where it holds one now. It touches no line that a person wrote. `museum ingest` then puts it on the records.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { records } from '../check/lib.ts';
import { CHAPTERS } from '../ingest/lib/chronology.ts';
import { LINES, readOwnWords, type Line, type OwnWords } from '../ingest/lib/own-words.ts';
import type { Rec } from '../ingest/lib/types.ts';
import { ROOT } from '../lib/paths.ts';
import { ADMIN, holdings, proposals, unitOf, type Holdings } from '../lib/units.ts';

type Lines = Record<string, Record<string, Line>>;
/** The entries as `--fill` leaves them, and what it did. Lines of a person stay as they are. Pure. */
export function filled(own: OwnWords, recs: readonly Rec[], held: Holdings, chapters: readonly string[]): { lines: Lines; added: number; removed: string[] } {
  const lines: Lines = {};
  const removed: string[] = [];
  let added = 0;
  const of = new Map(recs.flatMap((r) => { const u = unitOf(r, own.admin); return u ? [[u.unit, r] as const] : []; }));
  for (const u of own.admin.units ?? []) {
    const now = own.lines.get(u.unit);
    // A line that an importer gave stands on the record already.
    const theirs = (of.get(u.unit)?.x?.chapter_lines ?? {}) as Record<string, string>;
    const next: Record<string, Line> = {};
    for (const c of chapters) {
      const had = now?.get(c);
      const n = held.of(u.unit, c).length;
      if (had && 'line' in had) next[c] = had;
      else if (n) { if (had) removed.push(`${u.name}, ${c}: the museum holds ${n} record(s) there now`); } else if (had) next[c] = had;
      else if (!theirs[c]?.trim()) { next[c] = { none: true }; added++; }
    }
    if (Object.keys(next).length) lines[u.unit] = next;
  }
  return { lines, added, removed };
}

/** The table and the proposals, line by line. Pure. */
export function unitTable(own: OwnWords, recs: readonly Rec[], held: Holdings, chapters: readonly { id: string; label: string }[]): string[] {
  const units = own.admin.units ?? [];
  const of = new Map(recs.flatMap((r) => { const u = unitOf(r, own.admin); return u ? [[u.unit, r] as const] : []; }));
  const out = ['The records that the museum holds in each unit for each age, and what the page says: "line", "nothing yet", or "-" for no word.', ''];
  const wide = Math.max(...units.map((u) => u.name.length), 4);
  for (const [i, c] of chapters.entries()) out.push(`  ${i + 1}  ${c.label} (${c.id})`);
  out.push('', `${'unit'.padEnd(wide)}  ${chapters.map((_, i) => String(i + 1).padStart(16)).join('')}`);
  for (const u of units) {
    const said = (of.get(u.unit)?.x?.chapter_lines ?? {}) as Record<string, string>;
    const cells = chapters.map((c) => { const l = own.lines.get(u.unit)?.get(c.id); return `${held.of(u.unit, c.id).length} ${(l && 'line' in l) || said[c.id]?.trim() ? 'line' : l ? 'nothing yet' : '-'}`.padStart(16); });
    out.push(`${u.name.padEnd(wide)}  ${cells.join('')}`);
  }
  const without = units.filter((u) => !of.has(u.unit));
  if (without.length) {
    out.push('', `${without.length} unit(s) have no record. Name it in ${ADMIN} ("record": "place/…"). A name proposes; a person or an order decides:`);
    for (const u of without) { const p = proposals(u, recs, own.admin); out.push(`  ${u.name} (${u.kind} ${u.unit}): ${u.record ? `it names ${u.record}, which is not there; ` : ''}${p.length ? p.slice(0, 6).map((r) => `${r.id} (${r.kind}, "${r.label}")`).join('; ') : 'no place has this name'}`); }
  }
  return out;
}

export function unitLines({ fill = false, say = console.log }: { fill?: boolean; say?: (line: string) => void } = {}): number {
  const own = readOwnWords();
  if (!own.admin.unit_key || !own.admin.units?.length) throw new Error(`${ADMIN} names no units: "units" holds every unit of the country as { unit, kind, name, record }, and "unit_key" the key of \`x\` that names it on a place`);
  const recs = [...records()].map(({ rec }) => rec);
  const held = holdings(recs, own.admin);
  if (fill) {
    const { lines, added, removed } = filled(own, recs, held, CHAPTERS.map((c) => c.id));
    for (const x of removed) say(`taken away: ${x}. Write a line`);
    const at = join(ROOT, LINES);
    const text = `${JSON.stringify({ v: 1, lines }, null, 1)}\n`;
    if (!existsSync(at) || readFileSync(at, 'utf8') !== text) writeFileSync(at, text);
    say(`${LINES}: ${added} entries { "none": true } added, ${removed.length} taken away. Run museum ingest: it puts them on the records.`);
    return 0;
  }
  for (const line of unitTable(own, recs, held, CHAPTERS)) say(line);
  return 0;
}

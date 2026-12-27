// Fonts that a test makes: every character of the list has a glyph without a form. No file of a real typeface is needed.
import { brotliCompressSync } from 'node:zlib';

const u16 = (...n: number[]) => { const b = Buffer.alloc(n.length * 2); n.forEach((x, i) => b.writeUInt16BE(x & 0xffff, i * 2)); return b; };
const u32 = (...n: number[]) => { const b = Buffer.alloc(n.length * 4); n.forEach((x, i) => b.writeUInt32BE(x >>> 0, i * 4)); return b; };
const sorted = (text: string) => [...new Set([...text].map((c) => c.codePointAt(0)!))].sort((a, b) => a - b);

/** A character map with one table of format 12 (all of Unicode), or of format 4 (the first plane). */
function cmap(codes: readonly number[], format: 4 | 12): Buffer {
  if (format === 12) return Buffer.concat([u16(0, 1, 3, 10), u32(12), u16(12, 0), u32(16 + codes.length * 12, 0, codes.length), ...codes.map((c, i) => u32(c, c, i + 1))]);
  const n = codes.length + 1;
  const [ends, starts, deltas] = [[...codes, 0xffff], [...codes, 0xffff], [...codes.map((c, i) => i + 1 - c), 1]];
  return Buffer.concat([u16(0, 1, 3, 1), u32(12), u16(4, 16 + n * 8, 0, n * 2, 0, 0, 0), u16(...ends), u16(0), u16(...starts), u16(...deltas), u16(...ends.map(() => 0))]);
}

const base128 = (n: number): Buffer => { const out = [n & 127]; for (let x = n >> 7; x; x >>= 7) out.unshift((x & 127) | 128); return Buffer.from(out); };
/** A table of names with one name. */
const nameTable = (text: string, id = 1): Buffer => { const b = Buffer.from(text, 'utf16le').swap16(); return Buffer.concat([u16(0, 1, 18, 3, 1, 0x409, id, b.length, 0), b]); };
/** A WOFF2 file with a character map, and with a name when one is given: enough for a check that reads the two. */
export function tinyWoff2(text: string, format: 4 | 12 = 12, name?: string, id?: number): Buffer {
  // Another table stands first, so that the reader must find the place of the map.
  const [other, map] = [name === undefined ? Buffer.alloc(7, 1) : nameTable(name, id), cmap(sorted(text), format)];
  const directory = Buffer.concat([Buffer.from([name === undefined ? 6 : 5]), base128(other.length), Buffer.from([0]), base128(map.length)]);
  const data = brotliCompressSync(Buffer.concat([other, map]));
  return Buffer.concat([Buffer.from('wOF2'), u32(0x00010000, 48 + directory.length + data.length), u16(2, 0), u32(0, data.length), u16(1, 0), u32(0, 0, 0, 0, 0), directory, data]);
}

/** A whole TrueType file that fonttools can cut. Each glyph is the same square. */
export function tinyTtf(text: string, family = 'Tiny'): Buffer {
  const codes = sorted(text);
  const glyphs = codes.length + 1;
  const square = Buffer.concat([u16(1, 0, 0, 500, 500, 3, 0), Buffer.from([1, 1, 1, 1]), u16(0, 0, 500, 0), u16(0, 500, 0, -500), Buffer.alloc(2)]);
  const tables: Record<string, Buffer> = {
    'OS/2': Buffer.concat([u16(4, 500, 400, 5, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0), Buffer.alloc(10), u32(0, 0, 0, 0), Buffer.from('NONE'), u16(0x40, codes[0]!, Math.min(codes.at(-1)!, 0xffff), 800, -200, 0, 800, 200), u32(0, 0), u16(500, 700, 0, 32, 0)]),
    cmap: cmap(codes, 12),
    glyf: Buffer.concat(Array.from({ length: glyphs }, () => square)),
    head: Buffer.concat([u32(0x00010000, 0x00010000, 0, 0x5f0f3cf5), u16(3, 1000), Buffer.alloc(16), u16(0, 0, 500, 500, 0, 8, 2, 1, 0)]),
    hhea: Buffer.concat([u32(0x00010000), u16(800, -200, 0, 600, 0, 0, 500, 1, 0, 0, 0, 0, 0, 0, 0, glyphs)]),
    hmtx: Buffer.concat(Array.from({ length: glyphs }, () => u16(600, 0))),
    loca: u32(...Array.from({ length: glyphs + 1 }, (_, i) => i * square.length)),
    maxp: Buffer.concat([u32(0x00010000), u16(glyphs, 4, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0)]),
    name: nameTable(family),
    post: u32(0x00030000, 0, 0, 0, 0, 0, 0, 0),
  };
  const names = Object.keys(tables).sort();
  let at = 12 + names.length * 16;
  const rows: Buffer[] = [];
  const bodies: Buffer[] = [];
  for (const n of names) { const t = tables[n]!; rows.push(Buffer.concat([Buffer.from(n), u32(0, at, t.length)])); const whole = Buffer.concat([t, Buffer.alloc((4 - (t.length % 4)) % 4)]); bodies.push(whole); at += whole.length; }
  return Buffer.concat([u32(0x00010000), u16(names.length, 128, 3, names.length * 16 - 128), ...rows, ...bodies]);
}

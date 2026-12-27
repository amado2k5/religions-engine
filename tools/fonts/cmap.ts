// The character map and the names of a font file (TrueType, OpenType, WOFF2), read without a package. The font lab used fontkit, which is no
// dependency of the engine: a check needs two tables of the file, and Node opens the Brotli stream of a WOFF2 itself.
import { brotliDecompressSync } from 'node:zlib';

/** The table tags of WOFF2 by their number (W3C WOFF2, section 4.1). */
const TAGS = ('cmap head hhea hmtx maxp name OS/2 post cvt  fpgm glyf loca prep CFF  VORG EBDT EBLC gasp hdmx kern LTSH PCLT VDMX vhea vmtx BASE GDEF GPOS GSUB EBSC JSTF MATH CBDT CBLC COLR CPAL SVG  sbix '
  + 'acnt avar bdat bloc bsln cvar fdsc feat fmtx fvar gvar hsty just lcar mort morx opbd prop trak Zapf Silf Glat Gloc Feat Sill').match(/.{4} ?/g)!.map((t) => t.slice(0, 4));

function woff2Table(file: Buffer, wanted: string): Buffer | undefined {
  if (file.toString('latin1', 4, 8) === 'ttcf') throw new Error('a collection of fonts is not read');
  const count = file.readUInt16BE(12);
  let at = 48;
  const base128 = (): number => {
    let n = 0;
    for (let i = 0; i < 5; i++) { const byte = file.readUInt8(at++); n = n * 128 + (byte & 127); if (!(byte & 128)) return n; }
    throw new Error('a length in the directory of the font is broken');
  };
  let offset = 0;
  let found: [number, number] | undefined;
  for (let i = 0; i < count; i++) {
    const flags = file.readUInt8(at++);
    let tag = TAGS[flags & 63];
    if ((flags & 63) === 63) { tag = file.toString('latin1', at, at + 4); at += 4; }
    const version = flags >> 6;
    const length = base128();
    // glyf and loca are transformed at version 0, every other table at a version that is not 0.
    const stored = (tag === 'glyf' || tag === 'loca' ? version !== 3 : version !== 0) ? base128() : length;
    if (tag === wanted) found = [offset, stored];
    offset += stored;
  }
  if (!found) return undefined;
  const data = brotliDecompressSync(file.subarray(at, at + file.readUInt32BE(20)));
  return data.subarray(found[0], found[0] + found[1]);
}

function sfntTable(file: Buffer, wanted: string): Buffer | undefined {
  for (let i = 0; i < file.readUInt16BE(4); i++) {
    const at = 12 + i * 16;
    if (file.toString('latin1', at, at + 4) === wanted) { const from = file.readUInt32BE(at + 8); return file.subarray(from, from + file.readUInt32BE(at + 12)); }
  }
  return undefined;
}

function tableOf(file: Buffer, wanted: string): Buffer | undefined {
  const kind = file.toString('latin1', 0, 4);
  if (kind !== 'wOF2' && kind !== 'OTTO' && kind !== 'true' && file.readUInt32BE(0) !== 0x00010000) throw new Error('the file is no TrueType, OpenType or WOFF2 font');
  return kind === 'wOF2' ? woff2Table(file, wanted) : sfntTable(file, wanted);
}

/** The numbers of the names by which a program calls a font: family, unique name, full name, PostScript name, and the later forms of them. The copyright line (0) is none of them. */
const CALLED = new Set([1, 3, 4, 6, 16, 18, 21, 25]);
/** The names by which a program calls the font. None when the file has no table of names. */
export function readNames(file: Buffer): string[] {
  const t = tableOf(file, 'name');
  if (!t) return [];
  const out = new Set<string>();
  const strings = t.readUInt16BE(4);
  for (let i = 0; i < t.readUInt16BE(2); i++) {
    const [platform, , , id, length, offset] = [0, 2, 4, 6, 8, 10].map((x) => t.readUInt16BE(6 + i * 12 + x)) as [number, number, number, number, number, number];
    if (!CALLED.has(id)) continue;
    const bytes = t.subarray(strings + offset, strings + offset + length);
    out.add(platform === 1 ? bytes.toString('latin1') : Buffer.from(bytes.subarray(0, bytes.length & ~1)).swap16().toString('utf16le'));
  }
  return [...out];
}

/** The code points of a font that have a glyph. */
export function readCmap(file: Buffer): Set<number> {
  const t = tableOf(file, 'cmap');
  if (!t) throw new Error('the font has no table "cmap"');
  const out = new Set<number>();
  let read = 0;
  for (let i = 0; i < t.readUInt16BE(2); i++) {
    const [platform, encoding, at] = [t.readUInt16BE(4 + i * 8), t.readUInt16BE(6 + i * 8), t.readUInt32BE(8 + i * 8)];
    // Unicode alone: platform 0, and platform 3 with the encodings 1 and 10. The encoding 5 of platform 0 holds variation sequences.
    if (!((platform === 0 && encoding !== 5) || (platform === 3 && (encoding === 1 || encoding === 10)))) continue;
    const format = t.readUInt16BE(at);
    if (format === 4) {
      const n = t.readUInt16BE(at + 6) / 2;
      const [ends, starts, deltas, offsets] = [at + 14, at + 16 + n * 2, at + 16 + n * 4, at + 16 + n * 6];
      for (let s = 0; s < n; s++) {
        const [first, last, delta, offset] = [t.readUInt16BE(starts + s * 2), t.readUInt16BE(ends + s * 2), t.readUInt16BE(deltas + s * 2), t.readUInt16BE(offsets + s * 2)];
        for (let c = first; c <= last && c < 0xffff; c++) {
          let glyph = c;
          if (offset) { const where = offsets + s * 2 + offset + (c - first) * 2; glyph = where + 2 <= t.length ? t.readUInt16BE(where) : 0; if (!glyph) continue; }
          if ((glyph + delta) & 0xffff) out.add(c);
        }
      }
    } else if (format === 6) {
      const first = t.readUInt16BE(at + 6);
      for (let k = 0; k < t.readUInt16BE(at + 8); k++) if (t.readUInt16BE(at + 10 + k * 2)) out.add(first + k);
    } else if (format === 12) {
      for (let g = 0; g < t.readUInt32BE(at + 12); g++) {
        const [first, last, glyph] = [t.readUInt32BE(at + 16 + g * 12), t.readUInt32BE(at + 20 + g * 12), t.readUInt32BE(at + 24 + g * 12)];
        if (last > 0x10ffff) throw new Error('the character map of the font is broken');
        for (let c = first; c <= last; c++) if (glyph + c - first) out.add(c);
      }
    } else continue;
    read++;
  }
  if (!read) throw new Error('the font has no character map for Unicode that can be read');
  return out;
}

// What a font licence says of names. The SIL Open Font License 1.1 calls every cut file a "Modified Version": one made by "deleting [...] any of the components of the Original
// Version" or "by changing formats". Its condition 3 (the reserved font names) says that no such version may bear a reserved name as the name that its users see, unless the
// holder of the copyright allows it in writing. The reserved names stand after the copyright lines at the head of the licence file. Condition 2 asks that
// the copyright lines and the licence go with every copy.

/** The head of a licence file: the copyright lines, before the text that every such licence shares (which defines the words "Reserved Font Name" and would be read as a statement). */
const headOf = (licence: string): string => licence.replace(/\r\n?/g, '\n').split(/^\s*PREAMBLE\s*$|^\W*SIL OPEN FONT LICENSE Version|^\s*"Reserved Font Name" refers/m)[0]!;

/** A row of bare names with its last "and": "Kef and Lom", "Kef, Lom or Tin". */
const LIST = /^(?:\p{Lu}[\p{L}\p{N}_-]*(?: \p{Lu}[\p{L}\p{N}_-]*)*\s*,\s*)*\p{Lu}[\p{L}\p{N}_-]*(?: \p{Lu}[\p{L}\p{N}_-]*)*,?\s+(?:and|or|&)\s+\p{Lu}/u;
const QUOTED = /^["'“”‘’«»]([^"'“”‘’«»]+)["'“”‘’«»]/;
/**
 * The names that a licence reserves: `with Reserved Font Name "A".`, `with the Reserved Font Names 'A' and 'B'`, or a bare word (`with Reserved Font Name EURM10.`).
 * `unread` quotes a statement that is not read to its end, or that writes the condition in another way ("RFN"): the caller stops there, because a name that is not known cannot be kept out.
 */
export function reservedNames(licence: string): { names: string[]; unread?: string } {
  const names = new Set<string>();
  // The Greek Font Society writes its names between angle brackets: "with Reserved Font Name <GFS Didot>."
  const head = headOf(licence).replace(/(Reserved\s+Font\s+Name\s+)<([^<>\n]+)>/gi, '$1"$2"');
  const quote = (from: number) => head.slice(from, from + 80).replace(/\s+/g, ' ').trim();
  const other = /\bRFNs?\b/.exec(head);
  if (other) return { names: [], unread: quote(other.index) };
  for (const m of head.matchAll(/(\b(?:no|without(?:\s+any)?)\s+)?\bReserved\s+Font\s+Names?\b[\s:]*/gi)) {
    if (m[1]) continue;
    let rest = head.slice(m.index + m[0].length);
    let found = false;
    for (;;) {
      const got = QUOTED.exec(rest) ?? /^([\p{L}\p{N}][\p{L}\p{N}_-]*(?: (?!and\b|or\b)[\p{L}\p{N}][\p{L}\p{N}_-]*)*)/u.exec(rest);
      if (!got) break;
      found = true;
      names.add(got[1]!.trim().replace(/[.,;]$/, ''));
      rest = rest.slice(got[0].length);
      const next = /^[.,;]?\s*(?:,|and|or|&)\s*(?=["'“‘«\p{L}])/u.exec(rest);
      if (!next) break;
      const behind = rest;
      rest = rest.slice(next[0].length);
      // After a comma may stand another part of the sentence: a bare word goes on alone where a list of names follows ("Zubar, Kef and Lom").
      if (!/and|or|&/.test(next[0]) && !QUOTED.test(rest) && !LIST.test(rest)) { rest = behind; break; }
    }
    // What stands behind the names, up to the end of the line or the sentence, says something else. Another name there, in quotes or in the row of names, was not read. A small letter behind a comma begins a remark (", a trademark of …").
    if (!found || /^\s*["'“‘«]/.test(rest) || /^[^\S\n]*(?:[,;&][^\S\n]*[\p{Lu}\p{N}"'“‘«]|[\p{L}\p{N}])/u.test(rest)) return { names: [...names], unread: quote(m.index) };
  }
  return { names: [...names] };
}

/** The copyright lines of a licence, as one line: what a colophon prints beside the name of the face. */
export const copyrightOf = (licence: string): string =>
  headOf(licence).split(/\n\s*\n/).filter((p) => /^\s*(?:Copyright|©|\(c\))/i.test(p) || /Reserved\s+Font\s+Name/i.test(p)).map((p) => p.replace(/\s+/g, ' ').trim()).join(' ');

/** The words of a name: "IBMPlexSans-Regular" and "IBM Plex Sans" have the same first three. */
const wordsOf = (name: string): string[] => (name.match(/\p{Lu}+(?=\p{Lu}\p{Ll})|\p{Lu}?\p{Ll}+|\p{Lu}+|\p{Lo}+|\p{N}+/gu) ?? []).map((w) => w.toLowerCase());
/** The first reserved name that stands in a name, word by word. "Silver Text" does not hold "SIL". */
export function holdsReserved(name: string, reserved: readonly string[]): string | undefined {
  const words = wordsOf(name);
  return reserved.find((r) => { const w = wordsOf(r); return w.length > 0 && words.some((_, i) => w.every((x, k) => words[i + k] === x)); });
}

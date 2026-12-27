// The links of a text to a page that is left out of the build (site/lib/frames.ts). Markdown writes a link in many forms, so it is found after
// Markdown has read the text and never by a pattern: on a page the words of the link stay and the link goes; an address that stands as its own
// words goes whole. The open data holds the Markdown itself (writings.ts), and there the same reading says which part of the source goes.
import type Reader from 'markdown-it';
import { anyClosed, leadsToClosed } from './address.ts';

type MarkdownIt = InstanceType<typeof Reader>;
type Token = ReturnType<MarkdownIt['parse']>[number];
type Rule = Parameters<MarkdownIt['inline']['ruler']['at']>[1];
/** One closed link of a source: how it is written there, and the words that stay. */
type Found = { written: string; words: string };
let found: Found[] | undefined;

/** Teaches a Markdown reader to leave closed links out. */
export function leaveOutClosed(md: MarkdownIt): void {
  md.core.ruler.push('closed_links', (state) => {
    if (!anyClosed()) return;
    for (const t of state.tokens) if (t.children) t.children = without(t.children);
  });
  // The rules of the reader stay as they are; this one only looks at what they took.
  for (const name of ['link', 'autolink'] as const) {
    const rule = (md.inline.ruler as unknown as { __rules__: { name: string; fn: Rule }[] }).__rules__.find((r) => r.name === name)!.fn;
    md.inline.ruler.at(name, (state, silent) => {
      const [from, tokens] = [state.pos, state.tokens.length];
      const took = rule(state, silent);
      if (took && !silent && found) {
        const open = state.tokens.slice(tokens).find((t) => t.type === 'link_open');
        if (open && leadsToClosed(String(open.attrGet('href') ?? ''))) {
          const end = name === 'link' ? state.md.helpers.parseLinkLabel(state, from) : -1;
          found.push({ written: state.src.slice(from, state.pos), words: end > 0 ? state.src.slice(from + 1, end) : '' });
        }
      }
      return took;
    });
  }
}

function without(tokens: Token[]): Token[] {
  const out: Token[] = [];
  let skip: 'link' | 'auto' | undefined;
  for (const t of tokens) {
    if (t.type === 'link_open' && leadsToClosed(String(t.attrGet('href') ?? ''))) { skip = t.markup === 'autolink' ? 'auto' : 'link'; continue; }
    if (t.type === 'link_close' && skip) { skip = undefined; continue; }
    if (skip !== 'auto') out.push(t);
  }
  return out;
}

const literal = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** The Markdown of a text without its links to pages that are left out, and without the definitions of such links. */
export function openText(md: MarkdownIt, text: string): string {
  if (!anyClosed()) return text;
  const env: Parameters<MarkdownIt['parse']>[1] & { references?: Record<string, { href: string }> } = {};
  found = [];
  let links: Found[];
  try { md.parse(text, env); } finally { links = found; found = undefined; }
  let out = text;
  // The definitions first, and long links before short ones: "[a]" may stand in both.
  for (const [label, { href }] of Object.entries(env.references ?? {})) {
    if (!leadsToClosed(href)) continue;
    out = out.replace(/^[ \t>]*\[((?:[^\]\\]|\\.)+)\]:[ \t]*(?:\n[ \t>]*)?\S+(?:[ \t]*(?:\n[ \t>]*)?(?:"[^"]*"|'[^']*'|\([^)]*\)))?[ \t]*(?:\n|$)/gm, (whole, name: string) => (md.utils.normalizeReference(name) === label ? '' : whole));
  }
  // A line of a quotation or a list begins with signs that the reader has taken away.
  for (const { written, words } of links.sort((x, y) => y.written.length - x.written.length)) out = out.replace(new RegExp(written.split(/\n/).map((l) => literal(l.trim())).join('[ \\t]*\\n[ \\t>]*'), 'g'), () => words);
  return out;
}

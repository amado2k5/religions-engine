// The part of a selector that says which text a font stack reaches. Only this much of CSS is read: the last compound of each selector (its
// element, classes, id, language and direction) and whether something stands before it. Everything else is `more`: the rule may mean fewer elements.

/** An element that can change the typeface of the text in it. `lang` is its own attribute, `spoken` the language that holds there. */
export type Setting = { tag: string; lang?: string; spoken: string; dir?: string };
type Element = Setting & { id?: string; classes?: readonly string[] };
type Language = { kind: 'attribute' | 'spoken'; op: string; value: string };
export type Compound = { selector: string; tag?: string; ids: string[]; classes: string[]; languages: Language[]; dir?: string; /** Something stands before the last compound, besides the root of the page. */ prefix: boolean; /** The compound asks for more than this reader knows. */ more: boolean; specificity: number };

/** Cuts at the character that stands in no bracket. */
function cut(s: string, at: RegExp): string[] {
  const out = [''];
  let depth = 0;
  for (const c of s) { if (c === '(' || c === '[') depth++; if (c === ')' || c === ']') depth--; if (!depth && at.test(c)) out.push(''); else out[out.length - 1] += c; }
  return out.map((x) => x.trim()).filter(Boolean);
}
/** `:is(a, b) c` is `a c` and `b c`. */
function spread(selector: string): string[] {
  const m = /:(?:is|where|matches|-webkit-any)\(/i.exec(selector);
  if (!m) return [selector];
  let end = m.index + m[0].length;
  for (let open = 1; open && end < selector.length; end++) { if (selector[end] === '(') open++; if (selector[end] === ')') open--; }
  const inside = cut(selector.slice(m.index + m[0].length, end - 1), /,/);
  const before = selector.slice(0, m.index);
  // An element name goes before what stands beside it: `.x:is(em)` is `em.x`.
  const beside = /[^\s>+~]*$/.exec(before)![0];
  return inside.flatMap((x) => spread((/^[a-z]/i.test(x) ? before.slice(0, before.length - beside.length) + x + beside : before + x) + selector.slice(end)));
}

const PAGE = /^(?:html|body|:root|\*)?(?:\[data-[\w-]+(?:=[^\]]*)?\]|:not\(\[data-[^\]]*\]\))*$/i;
/** The last compound of each selector of a list. */
export function rightmost(list: string): Compound[] {
  return cut(list, /,/).flatMap(spread).map((selector) => {
    const parts = cut(selector.replace(/\s*[>+~]\s*/g, ' '), /\s/);
    let last = parts.pop() ?? '';
    const out: Compound = { selector, ids: [], classes: [], languages: [], prefix: parts.some((x) => !PAGE.test(x)), more: false, specificity: 0 };
    const take = (re: RegExp, use: (m: RegExpMatchArray) => void) => { last = last.replace(re, (...a) => { use(a as unknown as RegExpMatchArray); return ''; }); };
    take(/\[lang(?:\s*([|^]?=)\s*["']?([^"'\]\s]*)["']?\s*[is]?)?\]/gi, (m) => { out.languages.push({ kind: 'attribute', op: m[1] ?? '', value: (m[2] ?? '').toLowerCase() }); out.specificity += 10; });
    take(/:lang\(([^)]*)\)/gi, (m) => { out.languages.push({ kind: 'spoken', op: '|=', value: m[1]!.replace(/["'\s]/g, '').toLowerCase() }); out.specificity += 10; });
    take(/\[dir\s*=\s*["']?(\w+)["']?\s*[is]?\]|:dir\((\w+)\)/gi, (m) => { out.dir = (m[1] ?? m[2])!.toLowerCase(); out.specificity += 10; });
    take(/#([\w-]+)/g, (m) => { out.ids.push(m[1]!); out.specificity += 100; });
    take(/\.([\w-]+)/g, (m) => { out.classes.push(m[1]!); out.specificity += 10; });
    take(/^([a-z][\w-]*)/i, (m) => { out.tag = m[1]!.toLowerCase(); out.specificity += 1; });
    if (/^:root/i.test(last)) { out.tag = 'html'; out.specificity += 10; last = last.slice(5); }
    out.more = last !== '' && last !== '*';
    return out;
  });
}
/** True for the page itself: `html`, `body`, `:root`. */
export const isRoot = (c: Compound): boolean => !c.prefix && !c.more && !c.languages.length && !c.dir && !c.ids.length && !c.classes.length && (c.tag === 'html' || c.tag === 'body');
/** True when a rule reaches text by its script: a language, a direction, or the `<bdi>` that the kit puts around a script from right to left. */
export const byScript = (c: Compound): boolean => c.languages.length > 0 || c.dir !== undefined || c.tag === 'bdi';

const speaks = (l: Language, e: Setting): boolean => {
  const tag = (l.kind === 'spoken' ? e.spoken : e.lang)?.toLowerCase();
  if (tag === undefined) return false;
  const one = (value: string) => { const v = value.replace(/^\*-/, ''); return tag === v || tag.startsWith(`${v}-`); };
  if (l.op === '|=') return l.value.split(',').some(one);
  return l.op === '' || (l.op === '^=' ? l.value !== '' && tag.startsWith(l.value) : tag === l.value);
};
/** True when the last compound means this element. */
export function matches(c: Compound, e: Element): boolean {
  return !c.more && (c.tag === undefined || c.tag === e.tag) && c.languages.every((l) => speaks(l, e)) && (c.dir === undefined || c.dir === e.dir?.toLowerCase())
    && c.ids.every((x) => x === e.id) && c.classes.every((x) => e.classes?.includes(x) ?? false);
}

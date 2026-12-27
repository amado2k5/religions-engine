// The two links to the open API at the foot of every page (docs/decisions.md, E36). The founder, 27 December 2026: "mention the API and mcp on the landing
// page bottom navigation".
//
// The engine puts them in at one place, the writer of the files (out.ts), so no museum changes a template. They go into the list of the museum's own footer
// that holds the link to the open data, right after it (or, in a museum without that link, at the end of the list that holds the link to the page about
// the museum). There they are two more entries of that list, and the museum's own rules for its footer give them their look. A museum that wants them
// elsewhere writes a link to /about/api/ into its footer itself: then nothing is added. The words are the strings `foot.api` and `foot.mcp`.
import { API_PAGE } from './api-address.ts';
import { h } from './html.ts';
import { t } from './strings.ts';

const FOOT = '<footer class="site-foot">';
/** The addresses beside which the links stand, in the order in which they are looked for. */
const BESIDE = ['/about/data/', '/about/'] as const;

export const footLinks = (): string => h`<li><a href="${API_PAGE}">${t('foot.api')}</a></li><li><a href="${API_PAGE}#mcp">${t('foot.mcp')}</a></li>`.s;

/** Puts the two links into the footer of one page. A footer without a list to put them in stops the build: no page may be silent about them. */
export function withFootLinks(path: string, html: string): string {
  const from = html.lastIndexOf(FOOT);
  const to = html.indexOf('</footer>', from);
  // A page without the footer of the engine's checks is reported by the check `shell`.
  if (from < 0 || to < 0) return html;
  const foot = html.slice(from, to);
  if (foot.includes(`href="${API_PAGE}`)) return html;
  for (const beside of BESIDE) {
    const link = foot.indexOf(`href="${beside}"`);
    if (link < 0 || foot.lastIndexOf('<li', link) < 0 || foot.lastIndexOf('<li', link) < foot.lastIndexOf('</li>', link)) continue;
    const end = beside === '/about/' ? foot.indexOf('</ul>', link) : foot.indexOf('</li>', link) + '</li>'.length;
    if (end < '</li>'.length) continue;
    return `${html.slice(0, from)}${foot.slice(0, end)}${footLinks()}${foot.slice(end)}${html.slice(to)}`;
  }
  throw new Error(`${path}: the footer has no list with a link to /about/data/ or /about/, so the links to the open API have no place in it. Write a link to ${API_PAGE} into the footer of the museum`);
}

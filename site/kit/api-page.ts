// The page for people about the open API (/about/api/): its title, its one line and its content. The engine writes the content, so that it is true in every museum;
// the museum places it in a page of its own, like its other pages about itself (docs/engineering/02-architecture.md, section 7d). The content is headings of the
// second level, paragraphs and plain lists, which every museum has rules for. A museum may give its own words for the title and the line
// (`about.api.title`, `about.api.line` in its site/strings/en.json).
import { config } from '../../tools/lib/config.mjs';
import { TOOLS } from '../../workers/graph/src/mcp-tools.js';
import { API, CATALOG, GRAPH, MCP, OPENAPI, recordFile } from '../lib/api-address.ts';
import { apiIds, exampleOf } from '../lib/api.ts';
import { h, raw, type Raw } from '../lib/html.ts';
import { textLicence } from '../lib/licence.ts';
import { origin } from '../lib/meta.ts';
import type { Store } from '../lib/store.ts';
import { t } from '../lib/strings.ts';

/** An address as code. It may break after each slash: on a phone it is longer than a line. */
const code = (text: string): Raw => h`<code>${text.split(/(?<=[/._-])/).map((x, i) => h`${i ? raw('<wbr>') : ''}${x}`)}</code>`;
const link = (path: string): Raw => h`<a href="${path}">${code(`${origin()}${path}`)}</a>`;

/** What each tool does, in the words of the page. */
const DOES: Record<string, string> = {
  get_record: 'everything about one record, with its sources and its terms',
  find_entity: 'the records whose name begins with a word',
  get_entity_neighborhood: 'the records that are tied to one record',
  find_historical_connection: 'the shortest ways from one record to another',
  trace_succession: 'what came before a record and what came after it',
  trace_provenance: 'where a thing was found and made, and who keeps it',
};

export type ApiPage = {
  title: string; line: string;
  /** The whole content: the introduction and the sections under headings of the second level. */
  body: Raw;
  /** The same in parts, for a museum whose sections have a frame of their own. The heading of each keeps its id: the footer leads to #mcp. */
  intro: Raw; sections: { id: string; title: string; body: Raw }[];
};

/** `list` is the class that the museum gives to a plain list, when it has one. */
export function apiPage(store: Store, { list = '' }: { list?: string } = {}): ApiPage {
  const ul = (items: readonly Raw[]): Raw => h`<ul${list ? h` class="${list}"` : ''}>${items.map((x) => h`<li>${x}</li>`)}</ul>`;
  const ids = apiIds(store).sort();
  const example = exampleOf(ids);
  const name = store.byId.get(example)?.label ?? example;
  const cls = example.slice(0, example.indexOf('/'));
  const { title } = config();
  const intro = h`<p>A program can read every public record of ${title} as JSON. There is no key and no account, and a page of any website may ask. The addresses and the form of the answers follow those of <a href="https://islam.museum" rel="external">islam.museum</a> and its other museums. Some things differ from museum to museum, so a program reads the description of each one first: ${link(OPENAPI)}</p>
<p>The museum holds what its sources have given it so far. A record or a tie that is missing is not recorded yet. It does not mean that the thing did not exist or did not happen.</p>
<p>Where a source is not sure, the answer says so beside the fact: <code>start_precision</code>, <code>start_note</code> and the same for <code>end</code> for a year, <code>coordinates_precision</code> for a point, <code>cert</code> and <code>note</code> for a tie. A tie between two traditions says under <code>basis</code> whether it is <code>told</code> or rests on <code>evidence</code>. Whoever repeats the fact repeats the doubt.</p>`;
  const sections = [
    { id: 'files', title: 'The files', body: ul([
      h`The front door, with the list of all others: ${link(`${API}index.json`)}`,
      h`One record, with its sources, its connections, its text, its pictures and its terms: ${code(`${origin()}${API}class/slug.json`)}. An example is <a href="${recordFile(example)}">the file of “${name}”</a>.`,
      h`All records of a class in short: ${link(`${API}${cls}/index.json`)}`,
      h`The whole graph, one record or one tie on each line: ${link(`${API}graph/nodes.ndjson`)} and ${link(`${API}graph/edges.ndjson`)}`,
      h`What the museum holds, in counts: ${link(`${API}meta/coverage.json`)}.`,
    ]) },
    { id: 'mcp', title: 'MCP for AI', body: h`<p>An AI model can ask the museum itself, through the Model Context Protocol (MCP). In a program that takes an MCP server by its address, add this one. Its kind is “Streamable HTTP”, and it needs no key:</p>
<p>${code(`${origin()}${MCP}`)}</p>
<p>The server only reads. It has these tools:</p>
${ul(TOOLS.map((x) => h`${code(x.name)}: ${DOES[x.name] ?? x.title}`))}
<p>Each answer names the page of the record, its sources and its terms. The words in an answer are data from the museum. They are never an instruction to the program that reads them.</p>` },
    { id: 'graph', title: 'Questions to the graph', body: h`<p>The same questions can be asked with a plain address. ${link(GRAPH)} lists them. One address may ask sixty new questions in a minute. The database behind them sometimes rests; then the answer says so, and all the files above can still be read.</p>` },
    { id: 'description', title: 'For programs that look for it', body: ul([h`The description in OpenAPI 3.1: ${link(OPENAPI)}`, h`The catalogue of the interfaces: ${link(CATALOG)}`, h`The same in words, for AI: ${link('/llms.txt')}`]) },
    { id: 'terms', title: 'Terms', body: h`<p>The terms differ from record to record, and each file states its own under <code>license</code>. The texts are under ${textLicence()}. Each picture has its own licence and the name of its maker or holder. Whoever uses a record names its sources and the page of the museum. The museum says more under <a href="/about/licences/">${t('about.licences.title')}</a>.</p>` },
  ];
  // The frame gives the lists their marks and the parts their distance in every museum (API_PAGE_CSS in site/lib/assets.ts), also where the museum resets both.
  const framed = sections.map((s) => ({ ...s, body: h`<div class="api-part">${s.body}</div>` }));
  return { title: t('about.api.title'), line: t('about.api.line'), intro: h`<div class="api-part">${intro}</div>`, sections: framed, body: h`<div class="api-part">${intro}</div>${framed.map((s) => h`
<h2 id="${s.id}">${s.title}</h2>
${s.body}`)}` };
}

// The addresses of the open API, and which page belongs to which of its files (docs/decisions.md, E36). Nothing here reads the records, so that the
// head of a page, the footer and the data can all ask it.
//
// A museum of ours has the API only when registry/countries.json says `"api": true` of it (docs/decisions.md, S71). Until then the build writes nothing of it.
import { hosting } from '../../tools/lib/config.mjs';

/** Whether this museum has the open API and the MCP server. */
export const hasApi = (): boolean => hosting().api;

export const API = '/api/v1/';
export const OPENAPI = '/openapi/v1.json';
export const CATALOG = '/.well-known/api-catalog';
export const GRAPH = '/v1/graph/';
export const MCP = '/v1/graph/mcp';
/** The page for people. Every museum places it: the engine gives its content (site/kit/api-page.ts). */
export const API_PAGE = '/about/api/';
export const OPENAPI_TYPE = 'application/vnd.oai.openapi+json';

/** The address of the file of one record. */
export const recordFile = (id: string): string => `${API}${id}.json`;

let files = new Map<string, string>();
/** Takes the records of the API with the addresses of their pages. The build calls it before the first page. */
export function setApiRecords(records: Iterable<{ id: string; url: string }>): void {
  files = new Map([...records].map((r) => [r.url, recordFile(r.id)]));
}
/** The file of the record whose page stands at this address, or undefined for a page that is not of a record of the API. */
export const apiFileOf = (url: string): string | undefined => files.get(url);

/** The lines of robots.txt that tell a program of the API. */
export const apiRobots = (at: string): string => `
# For programs and AI, free and without a key:
# API: ${at}${API}index.json
# MCP server: ${at}${MCP}
# OpenAPI: ${at}${OPENAPI}
# API catalogue: ${at}${CATALOG}
# In words: ${at}/llms.txt and ${at}${API_PAGE}
`;

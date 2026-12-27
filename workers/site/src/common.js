// One Worker, four museums (decision 3). The host alone says which museum answers: this file turns the host into the
// variables that the handler of one museum takes (handler.js), and gives it nothing of the other three.
// An unknown host gets nothing. tests/religions/common-worker.test.js holds every promise of this file.
import { answer } from './handler.js';

/** The museums. tests/religions/common-worker.test.js compares them with registry/countries.json. */
export const MUSEUMS = Object.freeze(['christianity', 'judaism', 'hinduism', 'buddhism']);
const STAGES = Object.freeze({ production: '', uat: 'uat-' });

/** The museum of a host in an environment, or null. Exact names only. */
export function museumOfHost(host, environment) {
  if (!Object.hasOwn(STAGES, environment ?? '')) return null;
  return MUSEUMS.find((m) => host === `${STAGES[environment]}${m}.islam.museum`) ?? null;
}

/** What the handler of one museum may see: the bucket, its own folder, host, graph and key, and no value of another museum. */
export function envOf(museum, env) {
  const up = museum.toUpperCase();
  return {
    SITE_BUCKET: env.SITE_BUCKET,
    PREFIX: `${museum}/`,
    HOST: `${STAGES[env.ENVIRONMENT]}${museum}.islam.museum`,
    // Only the exact word "allow" opens a museum to search engines, each one by itself, and never a test address.
    ROBOTS: env.ENVIRONMENT === 'production' ? env[`${up}_ROBOTS`] : 'noindex',
    GRAPH: env[`${up}_GRAPH`],
    // Whether this museum has the open API and the MCP server. Each by itself, like the search engines.
    API: env[`${up}_API`],
    INDEXNOW_KEY: env.ENVIRONMENT === 'production' ? env[`${up}_INDEXNOW_KEY`] : undefined,
  };
}

const nothing = (request) => new Response(request.method === 'HEAD' ? null : 'Not found\n', {
  status: 404, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow', 'x-content-type-options': 'nosniff' },
});

export async function answerForAll(request, env, ctx) {
  const museum = museumOfHost(new URL(request.url).hostname, env.ENVIRONMENT);
  return museum ? answer(request, envOf(museum, env), ctx) : nothing(request);
}

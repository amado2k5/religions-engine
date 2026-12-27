#!/usr/bin/env node
// Writes the Wrangler configuration of one Worker of one museum in one environment, from the template of the Worker
// (workers/<worker>/wrangler.template.toml) and from hosting(slug). No configuration file of a museum is in git: a
// file that somebody copied would carry the names, the timers and the counters of the museum it was copied from.
//
//   node tools/deploy/wrangler-config.mjs --environment <production|uat> --worker common [--graphs <slug,slug>] --out <file>
//   node tools/deploy/wrangler-config.mjs --environment <production|uat> --worker graph --out <file>
//        [--country <slug>]
//
// The museum is the one of museum.json, or --country; when both are there they must agree. Every value of the file is
// computed from the slug. The connection to the graph database is in the secrets of the Worker and nowhere else: a
// museum.json that names an instance of a database is refused, because a part of an address is a part of a secret.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { BUCKETS, ENGINE, MUSEUMS, ZONE } from '../lib/config.mjs';
import { isMain, parseArgs } from './lib/args.mjs';
import { assertOpenEnvironment, hosting, museumOf } from './lib/environments.mjs';

export const WORKERS = Object.freeze(['site', 'graph']);
const usage = (message) => Object.assign(new Error(message), { usage: true });

/** Refuses a museum.json that names a database. The message does not repeat the value. */
export function assertNoInstance(config) {
  if (config?.graph && Object.hasOwn(config.graph, 'instance')) throw new Error('museum.json holds graph.instance, which is a part of a secret address (decision E14): remove it, and commit the file without it');
}

/** The text of the configuration file. `main` of the file is the full path of the Worker in this engine. */
export function wranglerConfig({ slug, environmentName, worker }) {
  if (!WORKERS.includes(worker)) throw usage(`--worker is ${WORKERS.join(' or ')}, not "${worker}"`);
  const museum = hosting(slug);
  if (!Object.hasOwn(museum.environments, environmentName)) throw usage(`--environment is ${Object.keys(museum.environments).join(' or ')}, not "${environmentName}"`);
  // A configuration for one museum alone would carry the name of the common Worker and one host, and its deploy would take the other three offline.
  if (worker === 'site' && MUSEUMS[slug].order !== undefined) throw usage(`${slug} is answered by the common Worker of the four museums: --worker common`);
  const env = museum.environments[environmentName];
  const values = {
    SLUG: slug,
    ENVIRONMENT: env.name,
    WORKFLOW: env.name === 'uat' ? 'deploy-uat.yml' : 'deploy.yml',
    ZONE,
    HOST: env.host,
    PREFIX: env.prefix,
    BUCKET: env.bucket,
    ROBOTS: env.robots,
    API: museum.api ? 'open' : 'none',
    WORKER: env.worker,
    GRAPH_WORKER: env.graphWorker,
    STAMP: museum.stamp,
    CRON: env.heartbeatCron,
    RATE_LIMIT_NAMESPACE: env.rateLimitNamespace,
    ORIGINS: Object.values(museum.environments).map((e) => e.origin).join(','),
    MAIN: join(ENGINE, 'workers', worker, 'src', 'index.js'),
  };
  const template = readFileSync(join(ENGINE, 'workers', worker, 'wrangler.template.toml'), 'utf8');
  return template.replace(/\{\{([A-Z_]+)\}\}/g, (_, name) => {
    if (!Object.hasOwn(values, name)) throw new Error(`workers/${worker}/wrangler.template.toml asks for {{${name}}}, which nothing gives`);
    // A quote, a backslash or a line end would leave the string of the TOML file.
    if (/["\\\n\r]/.test(values[name])) throw new Error(`the value of ${name} cannot stand in a configuration file`);
    return values[name];
  });
}

const USAGE = 'usage: node tools/deploy/wrangler-config.mjs --environment <production|uat> --worker <site|graph> --out <file> [--country <slug>]';

/**
 * The configuration of the common Worker, which answers for all four museums (decision 3). `graphs` names the museums whose graph Worker
 * exists: a binding to a Worker that does not exist makes the deploy fail. The test museum is never among them.
 */
export function commonConfig({ environmentName, graphs = [] }) {
  const slugs = Object.values(MUSEUMS).filter((m) => m.order !== undefined).sort((a, b) => a.order - b.order).map((m) => m.slug);
  for (const g of graphs) if (!slugs.includes(g)) throw usage(`--graphs names "${g}", which is no museum of this engine`);
  const envs = slugs.map((slug) => { const all = hosting(slug).environments; if (!Object.hasOwn(all, environmentName)) throw usage(`--environment is ${Object.keys(all).join(' or ')}, not "${environmentName}"`); return { slug, ...all[environmentName] }; });
  const values = {
    ENVIRONMENT: environmentName, WORKER: envs[0].worker, BUCKET: BUCKETS[environmentName],
    MAIN: join(ENGINE, 'workers', 'site', 'src', 'common-index.js'),
    ROUTES: envs.map((e) => `  { pattern = "${e.host}", custom_domain = true },`).join('\n'),
    ROBOTS_LINES: envs.map((e) => `${e.slug.toUpperCase()}_ROBOTS = "${e.robots}"\n${e.slug.toUpperCase()}_API = "${hosting(e.slug).api ? 'open' : 'none'}"`).join('\n'),
    GRAPH_BINDINGS: envs.filter((e) => graphs.includes(e.slug)).map((e) => `[[services]]\nbinding = "${e.slug.toUpperCase()}_GRAPH"\nservice = "${e.graphWorker}"`).join('\n\n'),
  };
  return readFileSync(join(ENGINE, 'workers', 'site', 'wrangler.common.template.toml'), 'utf8').replace(/\{\{([A-Z_]+)\}\}/g, (_, name) => {
    if (!Object.hasOwn(values, name)) throw new Error(`the template of the common Worker asks for {{${name}}}, which nothing gives`);
    return values[name];
  });
}

export function main(argv, { log = console.log } = {}) {
  const options = parseArgs(argv, { values: ['country', 'environment', 'worker', 'out', 'graphs'] });
  for (const name of ['environment', 'worker', 'out']) if (!options[name]) throw usage(`--${name} is needed`);
  if (options.worker === 'common') {
    assertOpenEnvironment(options.environment, 'the common Worker');
    writeFileSync(options.out, commonConfig({ environmentName: options.environment, graphs: options.graphs ? options.graphs.split(',') : [] }));
    log(`${options.out}: the common Worker of the four museums, ${options.environment}`);
    return;
  }
  const { slug, config } = museumOf(options.country);
  assertNoInstance(config);
  assertOpenEnvironment(options.environment, slug);
  writeFileSync(options.out, wranglerConfig({ slug, environmentName: options.environment, worker: options.worker }));
  log(`${options.out}: the ${options.worker} Worker of ${slug}, ${options.environment}`);
}

if (isMain(import.meta.url)) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(error.usage ? `${error.message}\n${USAGE}` : `::error::${error.message}`);
    process.exit(error.usage ? 2 : 1);
  }
}

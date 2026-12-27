#!/usr/bin/env node
// Says which museum a workflow run is about, and stops the run when three things do not agree: museum.json, the
// input `country` of the run, and the repository that was checked out. A museum.json that was copied from a sister
// would otherwise publish one museum over another.
//
//   node tools/deploy/facts.mjs --repository <owner/name> [--country <slug>] [--environment <production|uat>]
//
// It writes the facts to the step's outputs (GITHUB_OUTPUT) and prints them: country, upper (the slug as the names of
// secrets have it), host, origin, uat_origin.
// With --environment it stops for an environment that the founder has closed, before anything is built or uploaded.
import { appendFileSync } from 'node:fs';
import { isMain, parseArgs } from './lib/args.mjs';
import { assertOpenEnvironment, environment, hosting, museumOf } from './lib/environments.mjs';
import { TEST_MUSEUM } from './lib/guard.mjs';

const USAGE = 'usage: node tools/deploy/facts.mjs --repository <owner/name> [--country <slug>] [--environment <production|uat>]';

/** The facts of the museum `slug`, once its repository is the one that was checked out. */
export function factsOf(slug, repository) {
  const museum = hosting(slug);
  if (slug === TEST_MUSEUM) throw new Error(`${slug} is the test museum of the engine: no workflow runs for it`);
  if (repository !== museum.repository) throw new Error(`museum.json names the museum "${slug}", whose repository is ${museum.repository}, and this checkout is ${repository}`);
  const { production, uat } = museum.environments;
  return { country: slug, upper: slug.toUpperCase(), host: production.host, origin: production.origin, uat_origin: uat.origin };
}

export function main(argv, { env = process.env, log = console.log } = {}) {
  const options = parseArgs(argv, { values: ['repository', 'country', 'environment'] });
  if (!options.repository) throw Object.assign(new Error('--repository is needed'), { usage: true });
  const museum = museumOf(options.country);
  if (!museum.config) throw new Error(`${options.repository} has no museum.json: write it before the first run (docs/runbook.md)`);
  const facts = factsOf(museum.slug, options.repository);
  if (options.environment !== undefined) assertOpenEnvironment(environment(options.environment, museum.slug).name, museum.slug);
  const lines = Object.entries(facts).map(([name, value]) => `${name}=${value}`);
  for (const line of lines) log(line);
  if (env.GITHUB_OUTPUT) appendFileSync(env.GITHUB_OUTPUT, `${lines.join('\n')}\n`);
  return facts;
}

if (isMain(import.meta.url)) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(error.usage ? `${error.message}\n${USAGE}` : `::error::${error.message}`);
    process.exit(error.usage ? 2 : 1);
  }
}

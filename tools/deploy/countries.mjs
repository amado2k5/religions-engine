#!/usr/bin/env node
// Turns the list of museums that a person typed into the matrix of .github/workflows/deploy-countries.yml.
// Every slug must be a museum of registry/countries.json. One wrong name stops the whole list: a run that quietly
// left one museum out would look finished.
//
//   node tools/deploy/countries.mjs --countries turkey,iraq [--environment <production|uat>]
//   node tools/deploy/countries.mjs --country turkey --indexnow-secret TURKEY_INDEXNOW_KEY
//
// With --environment it stops for an environment that the founder has closed, before any job of the list starts.
//
// The output `matrix` (GITHUB_OUTPUT) is a JSON list of { country, upper, repository }. With --country it is one museum,
// for the check of the secrets: the output is `country`, and the name of the secret must be that museum's own.
import { appendFileSync } from 'node:fs';
import { MUSEUMS } from '../lib/config.mjs';
import { isMain, parseArgs } from './lib/args.mjs';
import { assertOpenEnvironment, environment, hosting } from './lib/environments.mjs';
import { TEST_MUSEUM } from './lib/guard.mjs';

/** The matrix of a list such as "turkey, iraq". */
export function matrixOf(text) {
  const slugs = String(text ?? '').split(',').map((word) => word.trim()).filter(Boolean);
  const known = Object.keys(MUSEUMS).filter((slug) => slug !== TEST_MUSEUM);
  if (!slugs.length) throw new Error(`name at least one museum: ${known.join(', ')}`);
  const wrong = slugs.filter((slug) => !known.includes(slug));
  if (wrong.length) throw new Error(`not a museum of this engine: ${wrong.map((slug) => JSON.stringify(slug)).join(', ')}. The museums are ${known.join(', ')}`);
  const twice = slugs.filter((slug, i) => slugs.indexOf(slug) !== i);
  if (twice.length) throw new Error(`named twice: ${[...new Set(twice)].join(', ')}`);
  return slugs.map((slug) => ({ country: slug, upper: slug.toUpperCase(), repository: hosting(slug).repository }));
}

/** The slug of one museum of the registry, spelled exactly, with the name of its own IndexNow secret. */
export function oneMuseum(slug, indexnowSecret) {
  const [one, ...more] = matrixOf(slug);
  if (more.length || one.country !== slug) throw new Error(`name one museum by its slug, not ${JSON.stringify(slug)}`);
  const own = hosting(slug).indexnowSecret;
  if (indexnowSecret !== own) throw new Error(`the IndexNow secret of ${slug} is ${own}: no other secret is read`);
  return slug;
}

export function main(argv, { env = process.env, log = console.log } = {}) {
  const options = parseArgs(argv, { values: ['countries', 'country', 'environment', 'indexnow-secret'] });
  if (options.country !== undefined) {
    const country = oneMuseum(options.country, options['indexnow-secret']);
    log(`museum: ${country}`);
    if (env.GITHUB_OUTPUT) appendFileSync(env.GITHUB_OUTPUT, `country=${country}\n`);
    return country;
  }
  const matrix = matrixOf(options.countries);
  if (options.environment !== undefined) for (const { country } of matrix) assertOpenEnvironment(environment(options.environment, country).name, country);
  log(`${matrix.length} museum(s): ${matrix.map((one) => one.repository).join(', ')}`);
  if (env.GITHUB_OUTPUT) appendFileSync(env.GITHUB_OUTPUT, `matrix=${JSON.stringify(matrix)}\n`);
  return matrix;
}

if (isMain(import.meta.url)) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(`::error::${error.message}`);
    process.exit(error.usage ? 2 : 1);
  }
}

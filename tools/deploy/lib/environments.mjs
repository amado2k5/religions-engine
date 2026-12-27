// Which museum a deploy tool works on, and where that museum is hosted. This file holds no fact of its own: the
// hosting is computed from the slug by tools/lib/config.mjs, so no option can point a tool at another museum's
// bucket, folder or host.
//
// The country comes from the museum.json of the museum that the tool runs in (MUSEUM_ROOT may name the folder), or
// from --country when the tool is started from the engine for a museum that is not checked out. When both are there
// they must agree: a tool that is told one museum and stands in another stops.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { BUCKETS as BY_NAME, MUSEUMS, checkConfig, environment as environmentOf, hosting as hostingOf, museumRoot } from '../../lib/config.mjs';

export { USER_AGENT } from '../../lib/config.mjs';

/**
 * hosting() and environment() of tools/lib/config.mjs, for a slug that must be named. Only a slug that the registry lists
 * passes: a word that every JavaScript object knows ("constructor") is no museum, and a slug left out is never filled in.
 */
export function hosting(slug) {
  if (typeof slug !== 'string' || !Object.hasOwn(MUSEUMS, slug)) throw new Error(`The engine serves no museum with the slug "${slug}"`);
  return hostingOf(slug);
}
export const environment = (name, slug) => environmentOf(name, hosting(slug).slug);

/** The names of the two shared buckets. */
export const BUCKETS = Object.freeze(Object.values(BY_NAME));

const usage = (message) => Object.assign(new Error(message), { usage: true });

/** True when a museum is at hand: MUSEUM_ROOT is set, or a folder from `from` upward holds museum.json. */
function hasMuseum(from) {
  if (process.env.MUSEUM_ROOT) return true;
  for (let dir = resolve(from); ; dir = dirname(dir)) {
    if (existsSync(join(dir, 'museum.json'))) return true;
    if (dirname(dir) === dir) return false;
  }
}

/**
 * The museum of a run: { slug, root, config }. `root` and `config` are null when only --country names the museum.
 * `country` is the value of --country, or undefined.
 */
export function museumOf(country, from = process.cwd()) {
  const root = hasMuseum(from) ? museumRoot(from) : null;
  const config = root ? checkConfig(JSON.parse(readFileSync(join(root, 'museum.json'), 'utf8'))) : null;
  if (!config && !country) throw usage('which museum? Run the tool inside a museum repository (a folder with museum.json), set MUSEUM_ROOT, or name it with --country <slug>');
  if (config && country && config.country.slug !== country) throw usage(`--country says "${country}", and ${join(root, 'museum.json')} is the museum "${config.country.slug}": they must agree`);
  const slug = config ? config.country.slug : country;
  hosting(slug); // refuses an unknown slug and a closed one
  return { slug, root, config };
}

/** One environment of the museum of a run. */
export const targetOf = (name, museum) => environment(name, museum.slug);

/**
 * A number that belongs to the museum and that the engine never guesses: the option of the command line, else
 * `floors` of museum.json, else null. missingNumber() says what to do about a null.
 */
export function numberOf(option, floor, museum) {
  if (option !== undefined && option !== null) return option;
  const value = museum.config?.floors?.[floor];
  if (value === undefined) return null;
  if (!Number.isSafeInteger(value) || value < 0) throw new Error(`museum.json: floors.${floor} must be a whole number, got ${JSON.stringify(value)}`);
  return value;
}

/** The sentence for a number that nobody gave. It names the option, the key of museum.json and the museum. */
export const missingNumber = (floor, slug) => `the number ${floor} is not known for ${slug}: give --${floor.replaceAll('_', '-')}, or write "floors": { "${floor}": … } in its museum.json. The engine has no number of its own, because a number of one museum is wrong for another`;

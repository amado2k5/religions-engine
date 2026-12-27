#!/usr/bin/env node
// Asks whether islam.museum's cleanup of the shared buckets leaves the folder of this museum alone.
//
//   node tools/deploy/protected-folder.mjs [--country <slug>]
//
// The museums share two buckets with islam.museum. Its cleanup (scripts/r2-cleanup.mjs in its repository) deletes old
// objects that its own manifest does not name, and spares the folders of the list SEPARATE. A museum that is not on that
// list would lose its files some weeks after its deploy. So this is asked before every write to a bucket and before the
// launch. The script is read from the main branch on GitHub; it is not run.
//
// It fails closed: when the script cannot be fetched, or the list cannot be found in it, the answer is no.
import { isMain, parseArgs } from './lib/args.mjs';
import { BUCKETS, USER_AGENT, hosting, museumOf } from './lib/environments.mjs';
import { TEST_MUSEUM } from './lib/guard.mjs';
import { sleep, withRetry } from './lib/pool.mjs';

export const CLEANUP = 'https://raw.githubusercontent.com/amado2k5/islam-museum/main/scripts/r2-cleanup.mjs';
/** Our own two buckets, which islam.museum's cleanup does not know. */
export const OWN_BUCKETS = Object.freeze(['religion-museums', 'religion-museums-test']);
/** True when a museum of this engine lies in any other bucket (registry/countries.json): then the question is asked. */
export const sharesBuckets = (buckets = BUCKETS) => buckets.length === 0 || buckets.some((b) => !OWN_BUCKETS.includes(b));
const USAGE = 'usage: node tools/deploy/protected-folder.mjs [--country <slug>]';

/** The folders that the cleanup spares: the texts of `const SEPARATE = new Set([ … ])`. Throws when it is not plainly there. */
export function protectedFolders(source) {
  // A folder in a comment is not on the list.
  const code = String(source).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"])\/\/.*$/gm, '$1');
  const lists = [...code.matchAll(/^const SEPARATE = new Set\(\[([^\]]*)\]\)/gm)];
  if (lists.length !== 1) throw new Error(`the list of protected folders (SEPARATE) was not found in ${CLEANUP}: the script has changed, so look at it before anything is written`);
  const items = lists[0][1].split(',').map((item) => item.trim()).filter(Boolean);
  const folders = items.map((item) => /^(['"])([A-Za-z0-9_-]+)\1$/.exec(item)?.[2]);
  if (!folders.length || folders.includes(undefined)) throw new Error(`the list of protected folders (SEPARATE) in ${CLEANUP} cannot be read: look at it before anything is written`);
  return folders;
}

/** Resolves with the folder of the museum, or throws one sentence. `fetch` and `pause` are replaced in tests. */
export async function assertProtected(slug, { fetch: get = globalThis.fetch, pause = sleep } = {}) {
  const folder = hosting(slug).prefix.replace(/\/$/, '');
  let source;
  try {
    source = await withRetry('the cleanup script of islam.museum', async () => {
      const response = await get(CLEANUP, { headers: { 'user-agent': USER_AGENT }, signal: AbortSignal.timeout(20_000) });
      if (!response.ok) { await response.body?.cancel(); throw new Error(`HTTP ${response.status}`); }
      return response.text();
    }, { attempts: 3, backoffMs: 2000, pause });
  } catch (error) {
    throw new Error(`${CLEANUP} could not be read (${error.message}), so it is not known whether the folder ${folder}/ is safe from the cleanup: start again later`);
  }
  if (!protectedFolders(source).includes(folder)) throw new Error(`the folder ${folder}/ is not on the list SEPARATE of ${CLEANUP}: the cleanup of islam.museum would delete the files of this museum. Add it there first`);
  return folder;
}

export async function main(argv, { log = console.log, fetch, pause, buckets = BUCKETS } = {}) {
  const { slug } = museumOf(parseArgs(argv, { values: ['country'] }).country);
  if (!sharesBuckets(buckets)) { log(`The files of ${slug} lie in our own bucket, and the cleanup of islam.museum does not read it.`); return; }
  const folder = await assertProtected(slug, { ...(fetch ? { fetch } : {}), ...(pause ? { pause } : {}) });
  log(`The cleanup of islam.museum spares the folder ${folder}/.`);
}

/** The same question among the launch checks. The test museum of the engine has no folder in a real bucket. */
export const protectedFolderCheck = {
  name: 'protected-folder',
  about: "islam.museum's cleanup of the shared buckets spares the folder of this museum, where the buckets are shared with it",
  async run(options = {}) {
    const { slug } = museumOf();
    if (slug === TEST_MUSEUM || !sharesBuckets(options.buckets)) return [];
    try { await assertProtected(slug, options); return []; } catch (error) { return [{ message: error.message }]; }
  },
};

if (isMain(import.meta.url)) {
  try {
    await main(process.argv.slice(2));
  } catch (error) {
    console.error(error.usage ? `${error.message}\n${USAGE}` : `::error::${error.message}`);
    process.exit(error.usage ? 2 : 1);
  }
}

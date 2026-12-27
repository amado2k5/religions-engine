#!/usr/bin/env node
// Publishes the land under the atlas to R2: the PMTiles archives that the atlas page reads with range requests.
// The archives are too large for git. They are assets of the release "media-packs" of the
// museum's repository, next to the media packs, but each one is a file of its own: no tar, no member. The list of them, with
// size and SHA-256, is in git: derived/tiles/tiles.json (the maps step of the museum writes it).
// Run only by .github/workflows/media.yml, which the founder starts; the deploy workflows run it with
// --require-complete, which writes nothing. The tests use an S3 held in memory.
//
//   node tools/deploy/publish-tiles.mjs --environment <production|uat> [--country <slug>] [--list derived/tiles/tiles.json]
//        [--plan-only] [--require-complete] [--max-writes <n>] [--commit <sha>] [--time <ISO time>]
//   Environment variables: CLOUDFLARE_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY.
//
// The most Class A operations of one run have no default, as in publish-media.mjs: they come from --max-writes or from
// `floors.max_writes` of museum.json, and an upload stops without the number.
//
// A museum without a land has no list and says `"atlas": false` in site/promises.json: then there is nothing to do, and the
// run ends well without one request. Every other museum without a list stops.
//
// What it does, in order: reads the list and, from the bucket, <slug>/_meta/tiles-manifest.json (one read); finds the
// archives that are not there; prints the plan; downloads each of them, checks its size and its SHA-256, and uploads
// it to <slug>/tiles/<name>; saves the manifest of the tiles last. It never deletes.
//
// A name never means other bytes. A browser keeps the parts of an archive for a year, and an archive is read by
// position: old and new parts of two archives with one name would mix on the visitor's map. So the tool refuses a
// changed archive under a name that the bucket has already. The new archive gets a new name, in the list and in
// the template of the atlas.
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { contentType, layout } from '../../workers/site/src/route.js';
import { isMain, parseArgs, wholeNumber } from './lib/args.mjs';
import { hosting, missingNumber, museumOf, numberOf, targetOf } from './lib/environments.mjs';
import { assertKey } from './lib/guard.mjs';
import { createS3, r2Endpoint } from './lib/s3.mjs';
import { classAOf, createStore } from './lib/store.mjs';
import { byCodeUnit } from './manifest.mjs';
import { hashOf, releaseDownloader } from './publish-media.mjs';
import { CLASS_A_DOLLARS_PER_MILLION } from './publish.mjs';

/** The key of the manifest of the tiles of a museum: which archives the bucket holds. */
export const tilesManifestKey = (slug) => `${layout(hosting(slug).prefix).meta}tiles-manifest.json`;
/** Where the list is, unless --list says otherwise. */
export const TILES_LIST = 'derived/tiles/tiles.json';
const HEX64 = /^[0-9a-f]{64}$/;
const ARCHIVE_NAME = /^[a-z0-9][a-z0-9-]{0,80}\.pmtiles$/;
function assertName(name) {
  if (typeof name !== 'string' || !ARCHIVE_NAME.test(name)) throw new Error(`refusing "${name}": an archive is named <lower-case letters, digits and dashes>.pmtiles`);
  return name;
}

/** The key of an archive in the bucket: <slug>/tiles/<name>, and nothing else. */
export function tileKey(name, slug) {
  return assertKey(`${layout(hosting(slug).prefix).tiles}${assertName(name)}`, slug);
}

/** Checks a parsed list and returns its archives as [{ name, sha256, bytes }], in the order of their names. */
export function parseTileList(value, where = TILES_LIST) {
  if (value?.v !== 1 || !Array.isArray(value.archives) || value.archives.length === 0) throw new Error(`${where} is not {"v":1,"archives":[...]} with at least one archive`);
  const seen = new Set();
  const archives = value.archives.map((a) => {
    if (!a || !HEX64.test(a.sha256 ?? '') || !Number.isSafeInteger(a.bytes) || a.bytes <= 0) throw new Error(`${where}: an archive is {"name":"<name>.pmtiles","sha256":"<hex>","bytes":N}, got ${JSON.stringify(a)}`);
    assertName(a.name);
    if (seen.has(a.name)) throw new Error(`${where} names ${a.name} twice`);
    seen.add(a.name);
    return { name: a.name, sha256: a.sha256, bytes: a.bytes };
  });
  return archives.sort((a, b) => byCodeUnit(a.name, b.name));
}

export async function loadTileList(file = TILES_LIST) {
  let value;
  try {
    value = JSON.parse(await readFile(file, 'utf8'));
  } catch (error) {
    throw new Error(`${file} cannot be read as JSON (${error.code ?? error.name})`);
  }
  return parseTileList(value, file);
}

const PROMISES = 'site/promises.json';
const NO_LAND = `This museum has no land under its map: ${TILES_LIST} is not in the commit, and ${PROMISES} says "atlas": false. Nothing to do.`;
/** For a museum without the list: true when its promises say that it has no atlas. Everything else stops the run, with the reason. */
function hasNoLand() {
  const stop = (why) => { throw new Error(`${TILES_LIST} is not in the commit, and ${why}`); };
  if (!existsSync(PROMISES)) stop(`${PROMISES} is not in the commit`);
  let promises;
  try { promises = JSON.parse(readFileSync(PROMISES, 'utf8')); } catch { stop(`${PROMISES} cannot be read as JSON`); }
  if (promises?.atlas === false) return true;
  return stop(promises?.atlas ? `${PROMISES} promises an atlas` : `${PROMISES} does not say "atlas": false`);
}

/** What to upload (pure). `live` is the manifest of the tiles in the bucket ({ files: { name: { h, n } } }) or null. */
export function makeTilePlan({ archives, live = null, classA = classAOf }) {
  const held = live?.files ?? {};
  const missing = archives.filter((a) => !Object.hasOwn(held, a.name));
  const changed = archives.filter((a) => Object.hasOwn(held, a.name) && held[a.name].h !== a.sha256);
  const names = new Set(archives.map((a) => a.name));
  const classAOps = missing.length ? missing.reduce((sum, a) => sum + classA(a.bytes), 0) + 1 : 0;
  return {
    archives, missing, changed,
    held: archives.length - missing.length - changed.length,
    extra: Object.keys(held).filter((name) => !names.has(name)).sort(byCodeUnit),
    bytes: missing.reduce((sum, a) => sum + a.bytes, 0),
    classA: classAOps,
    dollars: (classAOps / 1e6) * CLASS_A_DOLLARS_PER_MILLION,
  };
}

const megabytes = (n) => `${(n / 1048576).toFixed(2)} MB`;

export function formatTilePlan(plan, { slug, environmentName, bucket } = {}) {
  const lines = [`Tiles plan for ${slug}, ${environmentName} (bucket ${bucket}, folder ${layout(hosting(slug).prefix).tiles})`];
  for (const a of plan.archives) {
    const state = plan.missing.includes(a) ? 'to upload' : plan.changed.includes(a) ? 'CHANGED under the same name' : 'in the bucket';
    lines.push(`  ${a.name.padEnd(24)} ${megabytes(a.bytes).padStart(10)}  ${state}`);
  }
  lines.push(`  to upload: ${plan.missing.length} of ${plan.archives.length} archives, ${megabytes(plan.bytes)}`);
  lines.push(`  Class A operations: ${plan.classA} (about $${plan.dollars.toFixed(2)} at $${CLASS_A_DOLLARS_PER_MILLION.toFixed(2)} for a million, before the free million of the month)`);
  if (plan.extra.length) lines.push(`  note: ${plan.extra.join(', ')} left the list and stay(s) in the bucket: this tool never deletes`);
  return lines;
}

/** The guards: other bytes under a name that the bucket has already, and more writes than the budget. One sentence each. */
export function tileRefusals(plan, { slug, maxWrites = null } = {}) {
  const out = changedArchives(plan);
  if (maxWrites === null) out.push(`${missingNumber('max_writes', slug)} (this upload needs ${plan.classA})`);
  else if (plan.classA > maxWrites) out.push(`this upload needs ${plan.classA} Class A operations, more than max_writes (${maxWrites}): if that number is expected, start again with max_writes of at least ${plan.classA}`);
  return out;
}

/** One sentence for each archive that has other bytes under a name that the bucket has already. */
function changedArchives(plan) {
  return plan.changed.map((a) => `${a.name} is in the bucket with other bytes: browsers keep the old parts for a year, so give the new archive a new name in ${TILES_LIST} and in the template of the atlas`);
}

/**
 * One run against `store`. `download(archive, file)` writes a release asset to `file`. Returns { published, plan,
 * refused }. With `requireComplete`, nothing is written and the run fails when an archive is not in the bucket.
 */
export async function publishTiles({
  store, archives, download, environmentName = 'production', planOnly = false, requireComplete = false, maxWrites = null, commit = null,
  time = new Date().toISOString(), workDir = null, log = console.log,
}) {
  const { slug } = store;
  // A name of the list becomes a file on this machine and a key in the bucket: every name is checked before either.
  for (const archive of archives) tileKey(archive.name, slug);
  const manifestKey = tilesManifestKey(slug);
  const live = await store.readJson(manifestKey);
  if (live !== null && (live.v !== 1 || !live.files || typeof live.files !== 'object' || Array.isArray(live.files))) {
    throw new Error(`${manifestKey} is in the bucket and is not a manifest of version 1: look at it before publishing over it`);
  }
  const plan = makeTilePlan({ archives, live });
  for (const line of formatTilePlan(plan, { slug, environmentName, bucket: store.bucket })) log(line);
  if (requireComplete) {
    const changed = changedArchives(plan);
    if (plan.missing.length || changed.length) throw new Error(`the land under the atlas is not complete in the bucket (${[...plan.missing.map((a) => `${a.name} is missing`), ...changed].join('; ')}). The atlas would show places on an empty ground: run the Media workflow for ${environmentName} first, then start this again`);
    log('Every archive of the land is in the bucket.');
    return { published: false, plan, refused: [] };
  }
  const refused = tileRefusals(plan, { slug, maxWrites });
  if (planOnly) {
    if (refused.length) for (const r of refused) log(`A real run would be REFUSED: ${r}.`);
    else log('A real run would pass every guard.');
    log('Plan only: nothing was downloaded and nothing was written.');
    return { published: false, plan, refused };
  }
  if (refused.length) throw new Error(`refused: ${refused.join('; ')}`);
  if (plan.missing.length === 0) {
    log('Nothing to upload: the bucket holds every archive of the list.');
    return { published: true, plan, refused: [] };
  }

  const files = { ...(live?.files ?? {}) };
  let uploaded = 0;
  const save = () => store.writeJson(manifestKey, { v: 1, commit, time, files: Object.fromEntries(Object.keys(files).sort(byCodeUnit).map((name) => [name, files[name]])) });
  const folder = workDir ?? await mkdtemp(join(tmpdir(), 'museum-tiles-'));
  try {
    for (const archive of plan.missing) {
      const file = join(folder, archive.name);
      try {
        await download(archive, file);
        const got = await hashOf(file);
        if (got.bytes !== archive.bytes || got.sha256 !== archive.sha256) throw new Error(`${archive.name} in the release is not the archive that the list describes (${got.bytes} bytes, the list gives ${archive.bytes}; ${got.sha256 === archive.sha256 ? 'the SHA-256 agrees' : 'the SHA-256 differs'}): it is not uploaded`);
        await store.uploadFile(tileKey(archive.name, slug), { file, size: archive.bytes, sha256: archive.sha256 }, { contentType: contentType(archive.name) });
      } finally {
        await rm(file, { force: true });
      }
      files[archive.name] = { h: archive.sha256, n: archive.bytes };
      uploaded += 1;
      log(`  ${archive.name} uploaded: ${megabytes(archive.bytes)}`);
    }
    await save();
  } catch (error) {
    // An archive that arrived is recorded, so the next run sends only the rest.
    if (uploaded > 0 && uploaded < plan.missing.length) await save().catch((e) => log(`the manifest of the tiles could not be saved (${e.message})`));
    throw new Error(`${error.message}. ${uploaded} of ${plan.missing.length} archives were uploaded. Start the workflow again: it sends only what is still missing.`, { cause: error });
  } finally {
    if (!workDir) await rm(folder, { recursive: true, force: true });
  }
  log(`tiles published: ${uploaded} archive(s), ${store.classA} Class A operations.`);
  return { published: true, plan, refused: [] };
}

const USAGE = `usage: node tools/deploy/publish-tiles.mjs --environment <production|uat> [--country <slug>] [--list ${TILES_LIST}] [--plan-only] [--require-complete] [--max-writes <n>] [--commit <sha>] [--time <ISO time>]`;

/** The command line. `makeStore`, `download` and `env` are replaced in tests. */
export async function main(argv, { env = process.env, log = console.log, makeStore = null, download = null } = {}) {
  const options = parseArgs(argv, { values: ['environment', 'country', 'list', 'max-writes', 'commit', 'time'], flags: ['plan-only', 'require-complete'] });
  if (!options.environment) throw Object.assign(new Error('--environment is needed'), { usage: true });
  const museum = museumOf(options.country);
  const target = targetOf(options.environment, museum);
  // Only the list of the museum itself: another file that --list names and that is not there is a slip of the hand.
  if ((options.list ?? TILES_LIST) === TILES_LIST && !existsSync(TILES_LIST) && hasNoLand()) {
    log(NO_LAND);
    if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, `\n### The land under the atlas (${museum.slug}, ${target.name})\n\n${NO_LAND}\n`);
    return { published: false, plan: null, refused: [] };
  }
  const maxWrites = numberOf(wholeNumber(options['max-writes'], 'max-writes'), 'max_writes', museum);
  if (maxWrites === null && !options['plan-only'] && !options['require-complete']) throw new Error(missingNumber('max_writes', museum.slug));
  const archives = await loadTileList(options.list ?? TILES_LIST);
  const store = makeStore
    ? makeStore(target, museum.slug)
    : createStore(createS3({
      endpoint: r2Endpoint(env.CLOUDFLARE_ACCOUNT_ID), bucket: target.bucket,
      accessKeyId: env.R2_ACCESS_KEY_ID, secretAccessKey: env.R2_SECRET_ACCESS_KEY,
      onRetry: ({ what, attempt, attempts, wait, error }) => log(`${what}: attempt ${attempt} of ${attempts} failed (${error.message}); trying again in ${wait / 1000} s`),
    }), { slug: museum.slug });
  const result = await publishTiles({
    store, archives, download: download ?? releaseDownloader({ slug: museum.slug, log }), environmentName: target.name,
    planOnly: Boolean(options['plan-only']), requireComplete: Boolean(options['require-complete']), maxWrites,
    commit: options.commit ?? null, time: options.time ?? new Date().toISOString(), log,
  });
  if (env.GITHUB_STEP_SUMMARY) {
    const verdict = result.published ? 'Published.' : result.refused.length ? `A real run would be **refused**: ${result.refused.join('; ')}.` : 'Nothing was written.';
    appendFileSync(env.GITHUB_STEP_SUMMARY, `\n### The land under the atlas (${museum.slug}, ${target.name})\n\n\`\`\`\n${formatTilePlan(result.plan, { slug: museum.slug, environmentName: target.name, bucket: target.bucket }).join('\n')}\n\`\`\`\n\n${verdict}\n`);
  }
  return result;
}

if (isMain(import.meta.url)) {
  try {
    await main(process.argv.slice(2));
  } catch (error) {
    console.error(error.usage ? `${error.message}\n${USAGE}` : `::error::${error.message}`);
    process.exit(error.usage ? 2 : 1);
  }
}

// The guard that keeps a museum inside its own folder of a bucket that it shares with islam.museum and with every
// other museum. Every call the deploy tools make to the bucket passes through assertKey (see store.mjs), whatever the
// code above it asks for: a read, a write or a delete.
import { isServableFile } from '../../../workers/site/src/route.js';
import { CLOSED_PREFIXES, ownsKey } from '../../lib/config.mjs';
import { BUCKETS, hosting } from './environments.mjs';

/** The museum of the tests. It has no place in a real bucket. */
export const TEST_MUSEUM = 'testland';

/** Refuses any bucket but the two that the museums share. The name must match exactly: no prefix, no look-alike. */
export function assertBucket(bucket) {
  if (!BUCKETS.includes(bucket)) throw new Error(`refusing the bucket "${bucket}": a museum publishes only to ${BUCKETS.join(' or ')}`);
  return bucket;
}

/** The folders of a museum that the tools write to. */
export const FOLDERS = Object.freeze(['site', 'media', 'tiles', '_meta']);

/**
 * Refuses any key that is not plainly inside one of the folders of the museum `slug`: <slug>/site/, <slug>/media/,
 * <slug>/tiles/ or <slug>/_meta/. After the folder, a key is letters, digits, dot, dash, underscore, tilde and slash;
 * it has no empty part, no "." or ".." part and no hidden part. So a key can neither leave the folder nor name an
 * object that the Worker could not serve. The folders of the museums with an engine of their own are refused by name,
 * before anything else is asked.
 */
export function assertKey(key, slug) {
  if (typeof slug !== 'string' || slug === '') throw new Error(`refusing to touch "${key}": no museum is named`);
  for (const closed of CLOSED_PREFIXES) {
    if (closed === `${slug}/` || (typeof key === 'string' && key.startsWith(closed))) throw new Error(`refusing to touch "${key}": the folder ${closed} belongs to a museum with an engine of its own`);
  }
  const { prefix } = hosting(slug);
  const ok = ownsKey(key, slug) && key.length <= 1000
    && FOLDERS.some((folder) => key.startsWith(`${prefix}${folder}/`) && isServableFile(key.slice(prefix.length + folder.length + 1)));
  if (!ok) throw new Error(`refusing to touch "${key}": it is not a plain key under ${prefix}`);
  return key;
}

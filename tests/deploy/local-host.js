// The host of the test museum on this machine: the engine's own local server and bucket (tools/dev/), for the museum that
// the tests of the deploy tools and of the Workers use. Nothing here is a test.
import { listen as start } from '../../tools/dev/serve.mjs';
import { SLUG } from './helpers.js';

export { memoryBucket } from '../../tools/dev/bucket.mjs';

/** Starts the host on 127.0.0.1, on a free port. Resolves with { server, origin, close }. */
export const listen = (options) => start({ slug: SLUG, ...options });

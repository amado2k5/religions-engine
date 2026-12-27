// The host of a museum, <slug>.islam.museum (and, as its UAT twin, uat-<slug>.islam.museum): one Worker that answers
// the whole host from objects under <slug>/ in the environment's R2 bucket. It runs none of the museum's logic: a path
// comes in, one object goes out, with the headers the host decides. One code base serves every museum; the variables
// PREFIX, HOST and ROBOTS, which tools/deploy/wrangler-config.mjs writes, say which museum this Worker is.
//
// This file is the Worker's entry, and it exports only the fetch handler. The Workers runtime takes every export of
// the entry file for a handler, and refuses to start a Worker that exports anything else (a constant, a helper).
// The handler is in handler.js, the pure rules are in route.js.
import { answer } from './handler.js';

export default { fetch: answer };

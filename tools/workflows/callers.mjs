// The thin caller workflows of a museum repository, written from the one per-country configuration.
//
// A museum repository holds no workflow logic. Each of its workflow files only names the museum and calls the
// reusable workflow of the same name in the engine. This module writes those files, so that the slug, the name
// of the IndexNow secret and the minute of each timer cannot be typed wrongly in eight places.
//
// This file writes the three callers that need no build: the two read-only checks and the keep-awake job.
// They follow the engine's `main`, not a tag: they hold no build logic, and a repair of a check must reach
// every museum at once. The build and deploy callers are pinned to the engine tag in `museum.json`.
//
//   node tools/workflows/callers.mjs <slug> <folder of the museum repository>

import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { MUSEUMS, OWNER, hosting } from '../lib/config.mjs';

const ENGINE_REPOSITORY = `${OWNER}/museum-engine`;
const MADE_BY = '# Written by the engine (tools/workflows/callers.mjs). Change the engine, not this file.';

/** The minute and hour of a museum's daily question: twelve hours from its graph Worker's own heartbeat. */
export function keepAwakeCron(slug) {
  const [minute] = hosting(slug).environments.production.heartbeatCron.split(' ');
  return `${minute} 16 * * *`;
}

/** The caller workflows that need no build, as { path: text }. */
export function checkCallers(slug) {
  const h = hosting(slug);
  const name = MUSEUMS[slug].name;
  const uses = (file) => `${ENGINE_REPOSITORY}/.github/workflows/${file}@main`;
  return {
    '.github/workflows/keep-awake.yml': `# Asks ${name}'s graph database one read-only question a day, so that the free database is not paused
# (it pauses after 72 hours without a query and is deleted after 30 days paused). It writes nothing.
${MADE_BY}
name: Keep the graph database awake
on:
  schedule:
    - cron: "${keepAwakeCron(slug)}"
  workflow_dispatch:
permissions:
  contents: read
jobs:
  ask:
    uses: ${uses('keep-awake.yml')}
    with:
      museum: ${slug}
    secrets: inherit
`,
    '.github/workflows/neo4j-check.yml': `# Checks that the four Neo4j secrets reach ${name}'s graph database, and says how full it is.
# Started by hand only. It runs read queries and prints no secret.
${MADE_BY}
name: Neo4j connection check
on:
  workflow_dispatch:
permissions:
  contents: read
jobs:
  check:
    uses: ${uses('neo4j-check.yml')}
    with:
      museum: ${slug}
    secrets: inherit
`,
    '.github/workflows/cloudflare-check.yml': `# Checks that the Cloudflare, R2 and IndexNow secrets work, without changing anything in Cloudflare.
# Started by hand only. Every call is a read; no secret is printed.
${MADE_BY}
name: Cloudflare secrets check
on:
  workflow_dispatch:
permissions:
  contents: read
jobs:
  check:
    uses: ${uses('cloudflare-check.yml')}
    with:
      museum: ${slug}
      indexnow_secret: ${h.indexnowSecret}
    secrets: inherit
`,
  };
}

if (import.meta.filename === resolve(process.argv[1] ?? '')) {
  const [slug, folder] = process.argv.slice(2);
  if (!slug || !folder) {
    console.error('usage: node tools/workflows/callers.mjs <slug> <folder of the museum repository>');
    process.exit(2);
  }
  for (const [path, text] of Object.entries(checkCallers(slug))) {
    const file = join(resolve(folder), path);
    mkdirSync(join(file, '..'), { recursive: true });
    writeFileSync(file, text);
    console.log(`wrote ${file}`);
  }
}

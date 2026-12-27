// The thin callers of every museum name the right museum, the right secret and a minute of their own.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { ENGINE, MUSEUMS, hosting } from '../tools/lib/config.mjs';
import { checkCallers, keepAwakeCron } from '../tools/workflows/callers.mjs';

const slugs = Object.keys(MUSEUMS);

test('every museum gets the three callers, and each names only that museum', () => {
  for (const slug of slugs) {
    const files = checkCallers(slug);
    assert.deepEqual(Object.keys(files).sort(), [
      '.github/workflows/cloudflare-check.yml',
      '.github/workflows/keep-awake.yml',
      '.github/workflows/neo4j-check.yml',
    ]);
    for (const [path, text] of Object.entries(files)) {
      assert.match(text, new RegExp(`museum: ${slug}\\n`), `${slug} ${path}`);
      for (const other of slugs.filter((s) => s !== slug)) {
        assert.ok(!text.includes(`museum: ${other}\n`), `${slug} ${path} names ${other}`);
        assert.ok(!text.includes(other.toUpperCase()), `${slug} ${path} names a secret of ${other}`);
      }
      assert.match(text, /secrets: inherit\n/);
      assert.match(text, /permissions:\n {2}contents: read\n/);
      assert.ok(!/egypt|morocco/i.test(text), `${slug} ${path} names a sister with an engine of its own`);
    }
    assert.match(files['.github/workflows/cloudflare-check.yml'], new RegExp(`indexnow_secret: ${hosting(slug).indexnowSecret}\\n`));
  }
});

test('each caller calls a reusable workflow that exists in the engine and takes its inputs', () => {
  for (const [path, text] of Object.entries(checkCallers(slugs[0]))) {
    const uses = text.match(/uses: amado2k5\/religions-engine\/(\.github\/workflows\/[a-z0-9-]+\.yml)@main\n/);
    assert.ok(uses, `${path} calls no engine workflow`);
    const reusable = readFileSync(join(ENGINE, 'docs', 'upstream', 'workflows', uses[1].split('/').pop()), 'utf8');
    assert.match(reusable, /\n {2}workflow_call:\n/, `${uses[1]} is not reusable`);
    const given = [...text.matchAll(/^ {6}([a-z_]+): /gm)].map((m) => m[1]);
    for (const input of given) assert.match(reusable, new RegExp(`\\n {6}${input}:\\n`), `${uses[1]} takes no input "${input}"`);
  }
});

test('no two museums ask their databases in the same minute, and none in the minute of its own Worker', () => {
  const crons = slugs.map(keepAwakeCron);
  assert.equal(new Set(crons).size, slugs.length);
  for (const slug of slugs) {
    const env = hosting(slug).environments;
    assert.match(keepAwakeCron(slug), /^\d{1,2} 16 \* \* \*$/);
    assert.notEqual(keepAwakeCron(slug), env.production.heartbeatCron);
    assert.notEqual(keepAwakeCron(slug), env.uat.heartbeatCron);
  }
});

test('the reusable checks print no secret and ask for nothing the founder\'s token cannot do', () => {
  for (const file of ['neo4j-check.yml', 'keep-awake.yml', 'cloudflare-check.yml']) {
    const text = readFileSync(join(ENGINE, 'docs', 'upstream', 'workflows', file), 'utf8');
    assert.ok(!/purge_cache|dns_records|\/purge\b/.test(text), `${file} asks for a purge or a DNS record`);
    assert.ok(!/echo\s+"?\$\{?(CF_TOKEN|CF_ACCOUNT|AWS_SECRET_ACCESS_KEY|AWS_ACCESS_KEY_ID|INDEXNOW|NEO4J_[A-Z]+)\}?"?\s*$/m.test(text), `${file} prints a secret`);
    assert.ok(!/\b(CREATE|MERGE|DELETE|SET|REMOVE|DROP)\b\s*[({]/.test(text), `${file} writes to the graph`);
    assert.ok(!/s3api (put|delete|create|copy)|s3 (cp|rm|mv|sync)/.test(text), `${file} writes to the bucket`);
  }
});

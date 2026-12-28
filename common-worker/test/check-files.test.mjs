import test from 'node:test';
import assert from 'node:assert/strict';
import { checkFiles } from '../tools/check-files.mjs';

test('a file that arrives late must pass its whole check', async () => {
  let attempts = 0;
  const file = errors => { if (++attempts === 1) errors.push('404'); };
  file.retryAfterPropagation = true;
  const faults = await checkFiles([file], { retry: true, pause: async () => {} });
  assert.deepEqual(faults, []);
  assert.equal(attempts, 2);
});

test('persistent failures and wrong-host responses stop a release', async () => {
  const file = errors => errors.push('404');
  file.retryAfterPropagation = true;
  const options = { retry: true, pause: async () => {} };
  assert.deepEqual(await checkFiles([file], options), ['404']);
  assert.deepEqual(await checkFiles([file], { retry: false }), ['404']);
  const wrong = errors => errors.push('wrong host');
  assert.deepEqual(await checkFiles([wrong], options), ['wrong host']);
});

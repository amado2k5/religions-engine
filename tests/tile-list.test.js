// The list of the map archives (tools/maps/tile-list.mjs): what it writes, the publisher reads.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { loadTileList } from '../tools/deploy/publish-tiles.mjs';
import { PMTILES_MAGIC, tileList } from '../tools/maps/tile-list.mjs';

const TOOL = join(import.meta.dirname, '..', 'tools', 'maps', 'tile-list.mjs');
const archive = (text) => Buffer.concat([PMTILES_MAGIC, Buffer.from(text)]);
function folder(t, files) {
  const dir = mkdtempSync(join(tmpdir(), 'tiles-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const [name, bytes] of Object.entries(files)) writeFileSync(join(dir, name), bytes);
  return dir;
}

test('the list holds the name, the size and the hash of every archive, in the order of the names, and the publisher reads it', async (t) => {
  const files = { 'night.pmtiles': archive('night'), 'day.pmtiles': archive('the day'), '._day.pmtiles': 'a side file of macOS', 'notes.txt': 'no archive' };
  const dir = folder(t, files);
  const out = join(dir, 'derived', 'tiles', 'tiles.json');
  execFileSync(process.execPath, [TOOL, '--from', dir, '--out', out], { stdio: 'pipe' });
  const row = (name) => ({ name, sha256: createHash('sha256').update(files[name]).digest('hex'), bytes: files[name].length });
  assert.deepEqual(JSON.parse(readFileSync(out, 'utf8')), { v: 1, archives: [row('day.pmtiles'), row('night.pmtiles')] });
  assert.deepEqual(await loadTileList(out), [row('day.pmtiles'), row('night.pmtiles')]);
});

test('a file that is no archive of version 3, a name that the publisher refuses and an empty folder stop the tool', async (t) => {
  for (const bytes of ['', 'PMTiles', 'PMTiles\x02 old', '<html>not found</html>']) await assert.rejects(tileList(folder(t, { 'land.pmtiles': bytes })), /land\.pmtiles is not a PMTiles archive of version 3/);
  await assert.rejects(tileList(folder(t, { 'Land One.pmtiles': archive('x') })), /refusing "Land One\.pmtiles"/);
  await assert.rejects(tileList(folder(t, {})), /at least one archive/);
  assert.equal(spawnSync(process.execPath, [TOOL], { stdio: 'pipe' }).status, 2, 'without --from the tool shows its use');
});

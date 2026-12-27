// A work folder of its own for one test file, outside every repository. Import it before anything of the engine: the paths are read from the environment once.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const folder = mkdtempSync(join(tmpdir(), 'museum-work-'));
process.env.MUSEUM_WORK = folder;
process.on('exit', () => rmSync(folder, { recursive: true, force: true }));

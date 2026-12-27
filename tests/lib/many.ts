// Points the tools at the second test museum (tests/fixtures/many). Import it before any module of the engine: the
// folder of the museum is read once, when tools/lib/paths.ts is loaded. Each test file runs in a process of its own.
import { join } from 'node:path';
process.env.MUSEUM_ROOT = join(import.meta.dirname, '..', 'fixtures', 'many');

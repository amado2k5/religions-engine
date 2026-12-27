// The checks that a load of the graph waits for: `museum check:records`. They are checks of `museum check`, the same ones, and
// each of them needs Node alone. The job that loads the graph installs no package, because it holds the connection of a
// database; `museum check` as a whole needs the packages of the site builder (tests/graph/records-only.test.ts holds both).
import { closedCheck } from './closed-sites.ts';
import { depictionCheck } from './depiction.ts';
import { encoding } from './encoding.ts';
import { graphCheck } from './graph.ts';
import { honorificsCheck } from './honorifics.ts';
import type { Check } from './lib.ts';
import { livesCheck } from './lives.ts';
import { reviewed } from './media-review.ts';
import { classPathsCheck, enginePinCheck, registryCheck } from './museum.ts';
import { positionsCheck } from './positions.ts';
import { quranCheck } from './quran.ts';
import { idsCheck, safetyCheck, schemaCheck, sourcesCheck } from './records.ts';
import { runList } from './runner.ts';
import { rawCheck, valuesCheck } from './words.ts';

export const RECORD_CHECKS: Check[] = [encoding, enginePinCheck, safetyCheck, honorificsCheck, quranCheck, idsCheck, closedCheck, schemaCheck, sourcesCheck, valuesCheck,
  rawCheck, livesCheck, depictionCheck, reviewed, positionsCheck, classPathsCheck, registryCheck, graphCheck];

/** Runs them all. Returns the exit code. */
export const runRecordChecks = (say: (line: string) => void = console.log): Promise<number> => runList(RECORD_CHECKS, [], say, 'museum check:records');

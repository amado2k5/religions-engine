// The checks of a museum, in three sets: `museum check` (the records, the sources and the texts), `museum check:built`
// (the built site) and `museum check:launch` (is the museum full enough to open). The browser check is a program of its
// own (browser.ts). A check passes when it reports no problem. Checks are never weakened to pass: fix the cause.
import { apiCheck } from './api.ts';
import { accounts, textlinks } from './accounts.ts';
import { addressesCheck } from './addresses.ts';
import { flagsCheck } from '../safety/pictures/flags-lock.ts';
import { privateListsCheck } from '../safety/private/check.ts';
import { BUILT } from './built.ts';
import { cites } from './cites.ts';
import { claimsCheck } from './claims.ts';
import { closedCheck } from './closed-sites.ts';
import { contrastCheck } from './contrast.ts';
import { depictionCheck } from './depiction.ts';
import { doclinks } from './doclinks.ts';
import { encoding } from './encoding.ts';
import { feastDaysCheck, insideCheck, ownLayoutCheck, passagesCheck, saidCheck, uncheckedCheck } from './faith.ts';
import { fingerprintCheck } from './fingerprint.ts';
import { floorCheck, ledesCheck } from './floor.ts';
import { fontsCheck } from './fonts.ts';
import { framesCheck } from './frames.ts';
import { gapsCheck, mustHaveCheck } from './gaps.ts';
import { graphCheck } from './graph.ts';
import { honorificsCheck } from './honorifics.ts';
import { hygiene } from './hygiene.ts';
import { LAUNCH } from './launch.ts';
import type { Check, Problem } from './lib.ts';
import { openLines, readAgain } from './lost.ts';
import { livesCheck } from './lives.ts';
import { licences } from './media.ts';
import { reviewed } from './media-review.ts';
import { classPathsCheck, enginePinCheck, ownDesignCheck, registryCheck } from './museum.ts';
import { originalsCheck } from './originals.ts';
import { ownVoiceCheck } from './own-voice.ts';
import { paintedCheck } from './painted.ts';
import { positionsCheck } from './positions.ts';
import { quranCheck } from './quran.ts';
import { idsCheck, safetyCheck, schemaCheck, sourcesCheck } from './records.ts';
import { scriptsCheck } from './scripts.ts';
import { secondReaderCheck } from './second-reader.ts';
import { lineCheck, searchCheck, textCheck } from './search.ts';
import { rawCheck, valuesCheck } from './words.ts';
import { writtenBuiltCheck, writtenCheck } from './written.ts';
import { redacted, runList } from './runner.ts';

export type CheckSet = 'sources' | 'built' | 'launch';
/** Fast checks first, so that a defect is reported in seconds. */
export const CHECKS: Record<CheckSet, Check[]> = {
  sources: [hygiene, encoding, enginePinCheck, ownDesignCheck, safetyCheck, privateListsCheck, honorificsCheck, quranCheck, idsCheck, addressesCheck, gapsCheck, closedCheck,
    schemaCheck, sourcesCheck, valuesCheck, rawCheck, livesCheck, licences, originalsCheck, depictionCheck, flagsCheck, reviewed, cites, accounts, writtenCheck, textlinks, doclinks,
    contrastCheck, fingerprintCheck, scriptsCheck, positionsCheck, floorCheck, ledesCheck, claimsCheck, classPathsCheck, registryCheck, ownVoiceCheck,
    framesCheck, secondReaderCheck, passagesCheck, feastDaysCheck, saidCheck, graphCheck],
  built: [...BUILT, apiCheck, insideCheck, uncheckedCheck, writtenBuiltCheck, paintedCheck, fontsCheck, searchCheck, textCheck, lineCheck],
  launch: [...LAUNCH, ownLayoutCheck, mustHaveCheck],
};

/** Runs the checks of one set, or the named ones of it, and prints the result. Returns the exit code: 0 passed, 1 failed, 2 no such check. */
export const runChecks = (set: CheckSet, names: readonly string[] = [], say: (line: string) => void = console.log): Promise<number> => runList(CHECKS[set], names, say, set === 'sources' ? 'museum check' : `museum check:${set}`);

/** Prints what the launch checks find, one point on a line, for the summary of a workflow. It says how far the museum is; it does not judge, so nothing here fails. */
export async function listLaunchPoints(say: (line: string) => void = console.log, checks: readonly Check[] = CHECKS.launch): Promise<number> {
  const print = redacted(say);
  let points = 0;
  readAgain();
  for (const check of checks) {
    let problems: Problem[];
    try { problems = await check.run(); } catch (e) { problems = [{ file: 'museum', message: `the check "${check.name}" stopped: ${(e as Error).message}` }]; }
    points += problems.length;
    for (const l of openLines(`museum check:launch ${check.name}`, problems)) print(`- ${l}`);
  }
  print(points ? `\n${points} point${points > 1 ? 's' : ''} between this museum and its launch.` : 'Nothing stands between this museum and its launch.');
  return points;
}

// Where things are. Two roots, never mixed:
//   ENGINE  the engine checkout (code, base schema, reference theme);
//   ROOT    the museum repository that the tool works on (museum.json, schema/, data/, content/, site/, derived/).
// The harvested material of a country is read-only on the LaCie; work files live in the APFS build image.
import { join } from 'node:path';
import { outsideRaw } from './raw-guard.ts';
import { ENGINE, config, country, museumRoot } from './config.mjs';

export { ENGINE };
/** The museum repository. */
export const ROOT = museumRoot();
/** The records in git. */
export const DATA = join(ROOT, 'data');
/** The harvested material of the country (read-only): `--raw` or MUSEUM_RAW, else "raw" in museum.json, else the drive of the harvest. */
export const RAW = process.env.MUSEUM_RAW ?? config().raw ?? `/Volumes/LaCie/${country().slug}-museum-raw`;
/** The folder that several museums share (read-only): MUSEUM_RAW_SHARED, else "raw_shared" in museum.json. A museum without one has only its own. A run on another `raw` (a test) never reads the shared folder of museum.json. */
export const RAW_SHARED: string | undefined = process.env.MUSEUM_RAW_SHARED ?? (process.env.MUSEUM_RAW ? undefined : config().raw_shared as string | undefined);
/** The register of shared subjects: ours, or the made-up one of the test museum, so that the rules are tried while ours is empty. */
export const SUBJECTS_FILE = country().slug === 'testland' ? join(ENGINE, 'tests', 'fixtures', 'subjects.json') : join(ENGINE, 'registry', 'subjects.json');
/** Intermediate files that are not in git. The images of the country museums are never written. */
export const WORK = process.env.MUSEUM_WORK ?? `/Volumes/religions-build/_work/${country().slug}`;

// Never write scratch data into either harvest, even through a link.
outsideRaw(WORK, RAW);
if (RAW_SHARED) outsideRaw(WORK, RAW_SHARED);

// Where things are. Two roots, never mixed:
//   ENGINE  the engine checkout (code, base schema, reference theme);
//   ROOT    the museum repository that the tool works on (museum.json, schema/, data/, content/, site/, derived/).
// The harvested material of a country is read-only on the LaCie; work files live in the APFS build image.
import { join } from 'node:path';
import { ENGINE, config, country, museumRoot } from './config.mjs';

export { ENGINE };
/** The museum repository. */
export const ROOT = museumRoot();
/** The records in git. */
export const DATA = join(ROOT, 'data');
/** The harvested material of the country (read-only): `--raw` or MUSEUM_RAW, else "raw" in museum.json, else the drive of the harvest. */
export const RAW = process.env.MUSEUM_RAW ?? config().raw ?? `/Volumes/LaCie/${country().slug}-museum-raw`;
/** Intermediate files that are not in git. */
export const WORK = process.env.MUSEUM_WORK ?? `/Volumes/country-build/work/${country().slug}`;

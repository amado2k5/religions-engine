// The shared subjects of the family (docs/engineering/06-registry.md): which of their pages are public at the home museum.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ENGINE } from '../../tools/lib/paths.ts';

let live: ReadonlySet<string> | undefined;
/** The ids of the subjects whose home says that the page is public (`live` of the subject in registry/subjects.json). Only these get a link from another museum. */
export function liveSubjects(): ReadonlySet<string> {
  live ??= new Set((JSON.parse(readFileSync(join(ENGINE, 'registry', 'subjects.json'), 'utf8')) as { subjects: { id: string; live: boolean }[] }).subjects.filter((s) => s.live).map((s) => s.id));
  return live;
}

// Finds the derived files of the pictures that the rule of the pictures never shows, and removes them when asked.
//   node tools/media/hidden-files.ts            lists the files and changes nothing
//   node tools/media/hidden-files.ts --remove   removes the files of the first list from `$MUSEUM_WORK/media/`
//
// Two lists. The first holds every file of a picture that is `never` shown, or that shows human remains in a museum that shows `none`
// (tools/safety/pictures/rule.ts: a flag, what the picture shows, its words, a refusal), and of every picture of Wikimedia Commons that the list of looks
// (schema/media-review/) flags as never shown or drops, also where no record is left. The second holds the files of the pictures that wait for a look or
// for a review mark. They stay on the disk, because the reader needs them; they may not leave the museum either, and the tool never removes them.
//
// When a picture comes under the rule after its files were made, the files are still on the disk: no pack holds them (`pack.ts` packs only what the rule
// shows), but the local server answers for every file of the folder, and the check `reviewed` fails. This tool names exactly those files;
// `pack.ts --prune` removes every file that no record publishes, which is far more.
//
// The publisher of the media bucket never deletes: a file that was uploaded before its picture came under the rule stays in the bucket. The keys of BOTH
// lists are the keys to look for there, and to delete by hand.
import { existsSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { MediaReview } from '../ingest/lib/media-review.ts';
import { WORK } from '../lib/paths.ts';
import { museumRule, mustRead } from '../safety/pictures/read.ts';
import { isNeverFlag, type One, type PictureRule } from '../safety/pictures/rule.ts';
import { baseOf, baseOfKey } from './lib/published.ts';

/** The bases of the pictures whose files may not leave the museum, and the keys of their films and sounds: those of pictures that are never shown, and those of pictures that wait. Pure. */
export function filesToList(recs: Iterable<One>, rule: Pick<PictureRule, 'of'>, entries: readonly { id: string; list: string; flag?: string }[]): { never: Set<string>; waiting: Set<string> } {
  const never = new Set<string>();
  const waiting = new Set<string>();
  for (const m of recs) {
    if (!m.id.startsWith('media/')) continue;
    const { state } = rule.of(m.id);
    const list = state === 'never' || state === 'none' ? never : state === 'waiting' ? waiting : undefined;
    const base = baseOf(m);
    if (base) list?.add(base);
    if (m.play) list?.add(m.play.key);
  }
  for (const e of entries) {
    const n = /^media\/commons-(\d+)$/.exec(e.id)?.[1];
    if (n && (e.list === 'drop' || (e.list === 'flag' && isNeverFlag(e.flag ?? '')))) never.add(`commons/${n}`);
  }
  for (const b of never) waiting.delete(b);
  return { never, waiting };
}

/** The keys of the files on the disk that belong to one of these bases, sorted. */
function onDisk(bases: ReadonlySet<string>, root: string): string[] {
  return [...new Set([...bases].map((b) => dirname(b)))].flatMap((dir) => (existsSync(join(root, dir)) ? readdirSync(join(root, dir)) : []).map((f) => `${dir}/${f}`))
    .filter((key) => bases.has(key) || bases.has(baseOfKey(key))).sort();
}

function main(): void {
  const remove = process.argv.includes('--remove');
  const { rule, recs } = mustRead(museumRule());
  const { never, waiting } = filesToList(recs, rule, MediaReview.load().entries);
  const root = join(WORK, 'media');
  const files = onDisk(never, root);
  for (const key of files) {
    console.log(key);
    if (remove) rmSync(join(root, key));
  }
  console.log(`${never.size} pictures are never shown or left out; ${files.length} of their files ${remove ? 'were removed from' : 'are in'} ${root}${remove || !files.length ? '' : ' (--remove removes them)'}`);
  const held = onDisk(waiting, root);
  if (held.length) console.log('');
  for (const key of held) console.log(`waits: ${key}`);
  console.log(`${waiting.size} pictures wait for a look; ${held.length} of their files are in ${root}: they stay for the reader, and none may be uploaded`);
}

if (import.meta.main) main();

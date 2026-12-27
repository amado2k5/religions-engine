// A part of the check `images` of the built site: nothing of a withheld picture leaves the museum. The pages are read by built.ts and never-shown.ts. This
// part reads every other text file of the build: the open data (packed too), the index files of the search, the sitemaps, llms.txt, the scripts.
import { gunzipSync } from 'node:zlib';

const TEXT = /\.(?:json|jsonl|ndjson|xml|txt|js|mjs|css|svg|webmanifest|csv|md)(?:\.gz)?$|^\.well-known\/[a-z-]+$/;

/** What a file of the build says of a withheld picture. `named` finds the names of such pictures in a text (`namer` of tools/media/lib/withheld.ts). Pure. */
export function leaksIn(file: string, bytes: Buffer, named: (text: string) => string | undefined): string[] {
  if (!TEXT.test(file)) return [];
  let text: string;
  try { text = (file.endsWith('.gz') ? gunzipSync(bytes) : bytes).toString('utf8'); } catch { return ['the packed file cannot be read, so nobody can say what it names']; }
  // Line by line, so that the message names the record.
  const out = new Set<string>();
  for (const line of text.split('\n')) {
    const said = named(line);
    if (said) out.add(`it names ${said}, a picture that is withheld or that is one of a person who is never shown${/^\{"id":"([^"]+)"/.exec(line)?.[1] ? ` (in the record ${/^\{"id":"([^"]+)"/.exec(line)![1]})` : ''}`);
    if (out.size >= 20) break;
  }
  return [...out];
}

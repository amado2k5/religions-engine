// check:originals. Every imported picture has its derived files, and its original is still the file that was imported. A machine
// without the harvest (the CI) cannot read the originals: the check says how many it did not compare, and still asks for every derived file.
// A picture that only an unread framed page uses has none yet: like the derive tool and the packs, the check leaves it out (openMedia).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { ledgerOriginals, madeFrom, originalFaults } from '../media/lib/ledger-originals.ts';
import { readIndex } from '../media/lib/pack-index.ts';
import { MEDIA_WORK } from '../media/lib/probe.ts';
import { openMedia } from '../media/lib/unread.ts';
import { museumRule } from '../safety/pictures/read.ts';
import { ROOT, type Check } from './lib.ts';

/** A disk of originals is slow: a file that was read once is not read again while its size and time are the same. */
const SEEN = join(MEDIA_WORK, 'originals-seen.json');

export const originalsCheck: Check = {
  name: 'originals',
  about: 'every imported picture has its derived files, made from the original that the ledger names',
  run() {
    const seen = new Map<string, string>(existsSync(SEEN) ? Object.entries(JSON.parse(readFileSync(SEEN, 'utf8')) as Record<string, string>) : []);
    const before = seen.size;
    const packed = new Set(readIndex(join(ROOT, 'derived', 'media')).lines.map((l) => l.k));
    const { faults, compared, away } = originalFaults(openMedia(), ledgerOriginals(), packed, madeFrom(), seen, museumRule().rule.of);
    if (seen.size > before) try { mkdirSync(dirname(SEEN), { recursive: true }); writeFileSync(SEEN, JSON.stringify(Object.fromEntries(seen)) + '\n'); } catch { /* Without the work folder every original is read again. */ }
    originalsCheck.note = away ? `${compared} originals compared, ${away} not compared: their files are not on this machine` : `${compared} originals compared`;
    return faults.map((f) => ({ file: 'data/media', message: `${f.id}: ${f.message}` }));
  },
};

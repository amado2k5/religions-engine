// The addresses that have no page today only because every page behind them waits for its second reader: the list of a kind with one framed event,
// the page of the tension cards. Such an address is not lost. To know them, the pages of the museum are counted a second time in a process of its
// own that takes everything as read. That process writes no file, prints addresses alone, and runs only when an address is missing while something waits.
import { execFileSync } from 'node:child_process';
import { waitingCards } from '../../site/lib/frames.ts';
import { ROOT } from '../lib/paths.ts';
import { waitingPages } from './second-reader.ts';

/** The addresses of a list that only wait. */
export function waitingAddresses(missing: readonly string[]): Set<string> {
  if (!missing.length || (!waitingPages().size && !waitingCards().size)) return new Set();
  const said = execFileSync(process.execPath, [import.meta.filename], { env: { ...process.env, MUSEUM_ROOT: ROOT }, encoding: 'utf8', maxBuffer: 1 << 30, stdio: ['ignore', 'pipe', 'inherit'] });
  const all = new Set(JSON.parse(said.trim().split('\n').at(-1)!) as string[]);
  return new Set(missing.filter((a) => all.has(a)));
}

if (import.meta.main) {
  const { addressesAsRead } = await import('../../site/build.ts');
  console.log(JSON.stringify(await addressesAsRead()));
}

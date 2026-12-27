// The part `opens` of check:browser. The other parts measure a page as it loads. This one opens what a visitor can open: at
// Pakistan's museum a note opened outside the window of every laptop, and no check saw it, because none had opened it.
//
// On a phone, a tablet and a laptop it takes a few controls of each kind that say that they open something
// (aria-expanded="false", and a closed <details>), opens one at a time and measures again: something is seen, it lies inside
// the width of the page, the page has no new problem of layout, and no script stops with an error. Then it closes the
// control. The code that runs in the page is in what-opens-in-page.js.
//
// Not opened: a field with suggestions (it opens when a visitor types), a control that is switched off, and a control that
// is itself inside something closed.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from 'playwright';

/** The sizes at which the controls are opened: a phone, a tablet and a laptop. */
export const OPEN_SIZES: readonly (readonly [label: string, width: number, height: number])[] = [['phone', 390, 844], ['tablet', 768, 1024], ['laptop', 1440, 900]];
/** So many controls of one kind on one page: the first, the one nearest to the right edge, and the last. */
export const FEW = 3;

const CODE = readFileSync(join(import.meta.dirname, 'what-opens-in-page.js'), 'utf8');
const LAYOUT = readFileSync(join(import.meta.dirname, 'in-page.js'), 'utf8');
const run = <T>(page: Page, step: 'find' | 'open' | 'close', arg: unknown): Promise<T> => page.evaluate(`${CODE.trim()}(${JSON.stringify(step)}, ${JSON.stringify(arg)})`) as Promise<T>;

export type Opened = { size: string; message: string };
/** Opens the controls of the page that is loaded, and says what is wrong, with the control and the size. The page is as before when it ends. */
export async function openingFaults(page: Page, sizes = OPEN_SIZES): Promise<{ faults: Opened[]; opened: number }> {
  const faults: Opened[] = [];
  let opened = 0;
  const errors: string[] = [];
  const hear = (e: Error) => { errors.push(e.message.split('\n')[0]!); };
  const address = page.url();
  /** The page as it was loaded, for a control that no second click and no Escape closes (a window with a button of its own). */
  const again = async (few: number) => {
    await page.goto('about:blank');
    await page.goto(address, { waitUntil: 'load' });
    return run<string[]>(page, 'find', { few });
  };
  page.on('pageerror', hear);
  try {
    for (const [label, width, height] of sizes) {
      await page.setViewportSize({ width, height });
      const names = await run<string[]>(page, 'find', { few: FEW });
      if (!names.length) continue;
      const before = new Set(await page.evaluate(LAYOUT) as string[]);
      for (const [i, name] of names.entries()) {
        const add = (message: string) => { faults.push({ size: `${width}×${height} (${label})`, message: `${name}: ${message}` }); };
        errors.length = 0;
        let left = false;
        try {
          for (const message of await run<string[]>(page, 'open', i)) add(message);
          for (const message of await page.evaluate(LAYOUT) as string[]) if (!before.has(message)) add(`when it is open, ${message}`);
          left = !await run<boolean>(page, 'close', i);
        } catch (e) {
          // The page went away under the check: a control that opens something is no link to another page.
          if (page.isClosed()) throw e;
          const here = new URL(address).pathname;
          const gone = await page.waitForURL((u) => u.pathname !== here, { timeout: 3000 }).then(() => true, () => false);
          add(!gone ? `the check could not finish: ${String(e).split('\n')[0]}` : `it leads to ${new URL(page.url()).pathname}, and says that it opens something on this page`);
          left = true;
        }
        for (const message of new Set(errors)) add(`the script stops with an error: ${message}`);
        opened++;
        if (left && i < names.length - 1) await again(FEW);
        else if (left) { await page.goto('about:blank'); await page.goto(address, { waitUntil: 'load' }); }
      }
    }
  } finally { page.off('pageerror', hear); }
  return { faults, opened };
}

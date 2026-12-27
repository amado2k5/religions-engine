// The numbers that only a museum can state: how much it must hold before it opens, and how much a record must hold
// before it gets a page (`floors` in museum.json, measured from the museum's own build). The engine has no default for
// any of them (docs/decisions.md): a number that was right for one country passed for a rule in the next.
import { config } from './config.mjs';

/** The floor of this name, or a stop that names what is missing and what it means. */
export function floorNumber(name: string, meaning: string, floors: Record<string, number> | undefined = config().floors): number {
  const n = floors?.[name];
  if (typeof n !== 'number' || !Number.isFinite(n) || n < 0) {
    throw new Error(`museum.json must state "floors.${name}" (${meaning}). The engine has no default: measure it from this museum's own build.`);
  }
  return n;
}

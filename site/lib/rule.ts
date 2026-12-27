// The rule of the pictures for the pages: one rule for one store. Every template, list, card, text and data file of the build asks here whether a
// picture is shown, and so asks the same function as the gate, the checks, the packer and the upload (tools/safety/pictures/rule.ts).
import { pictureRule, type PictureRule } from '../../tools/safety/pictures/rule.ts';
import type { Store } from './store.ts';

const rules = new WeakMap<object, PictureRule>();
/** The rule that `load()` read with the lines of the readers and the pack index of the museum. */
export function setRule(store: Pick<Store, 'byId'>, rule: PictureRule): void {
  rules.set(store.byId, rule);
}
/** The rule of a store. A store that was built by hand (a test) gets the rule over its records alone: no reader has answered for any picture. */
export function ruleOf(store: Pick<Store, 'byId'>): PictureRule {
  let rule = rules.get(store.byId);
  if (!rule) { rule = pictureRule(store.byId.values()); rules.set(store.byId, rule); }
  return rule;
}

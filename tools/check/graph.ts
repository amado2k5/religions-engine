// The check `graph`: the records of the museum fit into its graph database, and every name that a question of the graph
// Worker uses is one that the sync writes. The stored plan (derived/graph-plan.json), whose count pages print, is as new as the records. It counts the projection (tools/graph/) and asks no database.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { graphSchema } from '../graph/project.ts';
import { PLAN_FILE, planData, planFaults, storedFault } from '../graph/plan.ts';
import { questionFaults } from '../graph/questions.ts';
import { read, ROOT, trackedFiles, type Check } from './lib.ts';

export const graphCheck: Check = {
  name: 'graph',
  about: 'the records fit into the graph database, its questions name only what is there, and the stored plan is as new as the records',
  run() {
    const file = 'schema/graph.json';
    const names = questionFaults(graphSchema());
    const { plan } = planData();
    const left = plan.left_out.cut + plan.left_out.no_step;
    graphCheck.note = `${plan.nodes} nodes, ${plan.relationships} relationships${left ? `, ${left} records left out` : ''}`;
    const there = existsSync(join(ROOT, PLAN_FILE));
    const reads = there ? undefined : trackedFiles().find((f) => /^site\/.*\.(?:ts|js|mjs|json)$/.test(f) && read(f).includes('graph-plan.json'));
    const old = storedFault(there ? read(PLAN_FILE).toString('utf8') : undefined, plan, reads);
    return [...[...names, ...planFaults(plan)].map((message) => ({ file, message })), ...(old ? [{ file: PLAN_FILE, message: old }] : [])];
  },
};

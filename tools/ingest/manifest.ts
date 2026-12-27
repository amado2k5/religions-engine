// Says what the reader makes of the manifests of a harvest. It writes nothing.
//
//   node tools/ingest/manifest.ts [--raw <folder>] [--walk]
//
// Without --raw it reads the harvest of the museum. With --walk it also counts the files that no line names; that opens
// every folder of the harvest and takes minutes.
import { readManifest } from './lib/manifest.ts';
import { RAW } from '../lib/paths.ts';

const args = process.argv.slice(2);
const at = args.indexOf('--raw');
const raw = at < 0 ? RAW : args[at + 1];
if (!raw) { console.error('--raw needs a folder'); process.exit(2); }
const { counts } = readManifest(raw, { walk: args.includes('--walk') });
console.log(JSON.stringify({ raw, ...counts }, null, 1));

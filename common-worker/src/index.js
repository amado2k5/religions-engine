import { FILES, VERSION, SCRIPT_HASHES } from './files.generated.js';
import { makeHandler } from './handler.js';

export default { fetch: makeHandler({ files: FILES, version: VERSION, scriptHashes: SCRIPT_HASHES }) };

// The entry of the common Worker of the four museums. It exports only the fetch handler: the Workers runtime takes every
// export of the entry file for a handler. What it does is in common.js.
import { answerForAll } from './common.js';

export default { fetch: answerForAll };

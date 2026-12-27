// The one place where the output of a tool leaves the engine. Every string that a program of the engine writes to its output
// or its error output, and the text of an error that nothing caught, goes through `redact` first: a name of the list becomes
// `[blocked entry N]`. So no check, no build and no tool can print a name, whatever its own message says.
//
// The import alone sets it up. tools/lib/config.mjs imports it, and with it every program that knows its museum; a program that
// does not read config.mjs imports this file itself (tests/redact.test.ts holds that).
import { inspect } from 'node:util';
import { redact } from './blocked.ts';

type Write = typeof process.stdout.write;
const DONE = Symbol.for('religions-engine.output-guard');

/** Puts the redactor before the writer of a stream. Bytes that are no text (the reports of the test runner) pass as they are. */
export function guard(stream: { write: Write; [DONE]?: true }): void {
  if (stream[DONE]) return;
  const write = stream.write.bind(stream) as (...args: unknown[]) => boolean;
  stream.write = ((chunk: unknown, ...rest: unknown[]) => write(typeof chunk === 'string' ? redact(chunk) : chunk, ...rest)) as Write;
  stream[DONE] = true;
}

/** What the runtime would print of an error that nothing caught. */
export const lastWords = (error: unknown): string => redact(`${inspect(error)}\n`);

guard(process.stdout);
guard(process.stderr);
// The runtime prints an uncaught error past the streams. The test runner has a listener of its own.
if (!process.env.NODE_TEST_CONTEXT && !(process as { [DONE]?: true })[DONE]) {
  (process as { [DONE]?: true })[DONE] = true;
  process.on('uncaughtException', (error) => {
    process.stderr.write(lastWords(error));
    process.exit(1);
  });
}

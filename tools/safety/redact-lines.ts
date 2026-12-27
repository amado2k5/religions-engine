// The redactor for the tools in Python: reads a JSON list of texts, writes the list without the names (tools/lib/museum.py).
import { readFileSync, writeSync } from 'node:fs';
import { redact } from './blocked.ts';

writeSync(1, JSON.stringify((JSON.parse(readFileSync(0, 'utf8')) as string[]).map(redact)));

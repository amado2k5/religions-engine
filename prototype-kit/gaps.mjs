#!/usr/bin/env node
// Every placeholder of a prototype, by page and with its reason, as a document a person can read.
//   node prototype-kit/gaps.mjs <museum folder>
import { readFileSync, writeFileSync } from 'node:fs';
const dir = process.argv[2]; const list = JSON.parse(readFileSync(`${dir}/prototype/placeholders.json`, 'utf8'));
const plain = (s) => String(s).replace(/<[^>]+>/g, '').replace(/\|/g, '/').replace(/\s+/g, ' ').trim();
const pages = new Map();
for (const p of list) { if (!pages.has(p.page)) pages.set(p.page, new Map()); const m = pages.get(p.page), k = `${plain(p.what)}\u0000${plain(p.why)}`; m.set(k, (m.get(k) || 0) + 1); }
let out = `# Every placeholder in the prototype\n\nMade by \`prototype-kit/gaps.mjs\` from \`prototype/placeholders.json\`: ${list.length} places on ${pages.size} pages. Everything else on the pages has a source.\n`;
for (const [page, m] of [...pages].sort()) out += `\n## \`${page}\`\n\n| Missing | Why |\n|---|---|\n` + [...m].map(([k, n]) => { const [a, b] = k.split('\u0000'); return `| ${a}${n > 1 ? ` (${n} times)` : ''} | ${b || 'not collected yet'} |`; }).join('\n') + '\n';
writeFileSync(`${dir}/docs/engineering/07-placeholders.md`, out); console.log(dir, list.length, 'placeholders,', pages.size, 'pages');

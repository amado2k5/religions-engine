// A copy of the test museum in a folder of its own, with a harvest of its own, for the tests of whole imports. The copy is a git
// repository: what it holds at the start is its "published version". Nothing of the real museum or of a real harvest is touched.
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import type { SelectedList } from '../../tools/ingest/selected.ts';
import type { Rec } from '../../tools/ingest/lib/types.ts';

export const ENGINE = join(import.meta.dirname, '..', '..');
const OWN = join(ENGINE, 'tests', 'fixtures', 'ingest', 'own');
type Line = Record<string, unknown> & { local_path: string };

export class TestMuseum {
  readonly dir = mkdtempSync(join(tmpdir(), 'museum-ingest-'));
  readonly root = join(this.dir, 'museum');
  readonly raw = join(this.dir, 'raw');
  readonly out = join(this.dir, 'blocked.json');
  /** The private lists of the test: made-up numbers, as in tests/fixtures/private/. No test ever reads the real folder. */
  readonly private = join(this.dir, 'private');

  /** `fresh`: as before the first import. The lines of the museum's own manifest become a harvest, whose files a test can change. */
  constructor(t: { after(f: () => void): void }, { fresh = true } = {}) {
    t.after(() => rmSync(this.dir, { recursive: true, force: true }));
    cpSync(join(ENGINE, 'fixture'), this.root, { recursive: true, filter: (f) => !f.startsWith(join(ENGINE, 'fixture', 'dist')) });
    cpSync(join(ENGINE, 'tests', 'fixtures', 'private'), this.private, { recursive: true });
    // The test museum shows the reference theme, which its site/museum.ts names beside its own folder.
    symlinkSync(join(ENGINE, 'site'), join(this.dir, 'site'));
    if (fresh) {
      for (const f of ['ingest/ledger', 'ingest/reports', 'ingest/stamps.json', 'data/object/selected-first-00.jsonl', 'data/media/selected-first-00.jsonl']) rmSync(join(this.root, f), { recursive: true });
      cpSync(OWN, this.raw, { recursive: true });
      const lines = this.read('ingest/own-manifest.jsonl');
      rmSync(join(this.root, 'ingest/own-manifest.jsonl'));
      mkdirSync(join(this.raw, 'manifests'));
      writeFileSync(join(this.raw, 'manifests', 'harvest_manifest-test.jsonl'), lines);
    }
    this.git('init', '-q', '-b', 'main');
    this.publish();
  }

  git(...args: string[]): void { execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.org', '-c', 'commit.gpgsign=false', ...args], { cwd: this.root, stdio: 'ignore' }); }
  /** The museum as it stands is the published version. */
  publish(): void { this.git('add', '-A'); this.git('commit', '-q', '--allow-empty', '-m', 'Published'); this.git('tag', '-f', 'published'); }

  read(file: string): string { return readFileSync(join(this.root, file), 'utf8'); }
  has(file: string): boolean { return existsSync(join(this.root, file)); }
  json<T>(file: string): T { return JSON.parse(this.read(file)) as T; }
  write(file: string, value: unknown): void { mkdirSync(dirname(join(this.root, file)), { recursive: true }); writeFileSync(join(this.root, file), typeof value === 'string' ? value : JSON.stringify(value, null, 1) + '\n'); }
  record(id: string): Rec | undefined {
    const dir = join(this.root, 'data', id.slice(0, id.indexOf('/')));
    for (const f of readdirSync(dir)) for (const l of readFileSync(join(dir, f), 'utf8').split('\n')) if (l.startsWith(`{"id":"${id}"`)) return JSON.parse(l) as Rec;
    return undefined;
  }
  ledger(): Record<string, unknown>[] {
    const dir = join(this.root, 'ingest', 'ledger');
    return (existsSync(dir) ? readdirSync(dir) : []).sort().flatMap((f) => readFileSync(join(dir, f), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as Record<string, unknown>));
  }
  list(change: (l: SelectedList) => void): void { const l = this.json<SelectedList>('ingest/selected/first.json'); change(l); this.write('ingest/selected/first.json', l); }

  /** The line of a path as the harvest wrote it first. */
  lineOf(path: string): Line { return readFileSync(join(this.raw, 'manifests', 'harvest_manifest-test.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as Line).find((l) => l.local_path === path)!; }
  /** Adds lines in a manifest of their own. */
  harvest(name: string, ...lines: object[]): void { writeFileSync(join(this.raw, 'manifests', name), lines.map((l) => JSON.stringify(l) + '\n').join('')); }
  /** Puts a file into the harvest and gives its line. */
  file(path: string, content: string, more: object = {}): Line {
    mkdirSync(dirname(join(this.raw, path)), { recursive: true });
    writeFileSync(join(this.raw, path), content);
    return { ...this.lineOf('objects/cup.json'), local_path: path, sha256: createHash('sha256').update(content).digest('hex'), file_size_bytes: Buffer.byteLength(content), ...more };
  }

  /** Runs a command of the museum. */
  museum(args: string[], env: Record<string, string> = {}): { code: number; text: string } {
    const r = spawnSync(process.execPath, [join(ENGINE, 'bin', 'museum.ts'), ...args], { cwd: this.root, encoding: 'utf8',
      env: { ...process.env, MUSEUM_ROOT: this.root, MUSEUM_RAW: this.raw, MUSEUM_OWN_RAW: OWN, MUSEUM_PRIVATE: this.private, MUSEUM_WORK: join(this.dir, 'work'), MUSEUM_BASE_REF: 'published', ...env } });
    return { code: r.status ?? -1, text: `${r.stdout}${r.stderr}` };
  }
  /** Runs a tool of the engine that is no command of the museum. */
  tool(file: string, ...args: string[]): { code: number; text: string } {
    const r = spawnSync(process.execPath, [join(ENGINE, file), ...args], { cwd: this.root, encoding: 'utf8',
      env: { ...process.env, MUSEUM_ROOT: this.root, MUSEUM_RAW: this.raw, MUSEUM_OWN_RAW: OWN, MUSEUM_PRIVATE: this.private, MUSEUM_WORK: join(this.dir, 'work'), MUSEUM_BASE_REF: 'published' } });
    return { code: r.status ?? -1, text: `${r.stdout}${r.stderr}` };
  }
  /** Runs `museum ingest`. `check` is the text of the result without the lines of the checks that passed. */
  ingest(args: string[] = ['--on', '2026-12-27'], env: Record<string, string> = {}): { code: number; text: string } {
    const r = spawnSync(process.execPath, [join(ENGINE, 'bin', 'museum.ts'), 'ingest', ...args], { cwd: this.root, encoding: 'utf8',
      env: { ...process.env, MUSEUM_ROOT: this.root, MUSEUM_RAW: this.raw, MUSEUM_OWN_RAW: OWN, MUSEUM_PRIVATE: this.private, MUSEUM_WORK: join(this.dir, 'work'), MUSEUM_BASE_REF: 'published', ...env } });
    return { code: r.status ?? -1, text: `${r.stdout}${r.stderr}`.split('\n').filter((l) => !l.startsWith('ok ')).join('\n') };
  }
  /** The steps of the museum after "base". */
  steps(...steps: object[]): void { this.write('ingest/order.json', { steps: [{ name: 'base', run: 'base', stage: 'base' }, ...steps] }); }
  /**
   * An importer of the museum itself that gives the new and the changed records alone. What it gives stands in
   * `ingest/<name>.json`: `want`, the paths that it asks for, and `give`, the records with the options of the gate.
   */
  partial(name: string, give: { rec: object; lines?: string[][]; reads?: string[] }[], more: { want?: string[]; all?: boolean; code?: string; whole?: boolean } = {}): object {
    const want = more.want ?? [...new Set(give.flatMap((g) => [...(g.lines ?? []).flat(), ...(g.reads ?? [])]))];
    this.write(`ingest/${name}.json`, { want, give });
    this.write(`tools/ingest/${name}.ts`, `import { readFileSync } from 'node:fs';
import { Gate } from ${JSON.stringify(join(ENGINE, 'tools', 'ingest', 'lib', 'gate.ts'))};
const file = ${JSON.stringify(join(this.root, 'ingest', `${name}.json`))};
export const importer = {
  v: 1,
  inputs: ({ run }) => [readFileSync(file, 'utf8'), ...JSON.parse(readFileSync(file, 'utf8')).want.map((p) => { const f = run.harvest.find(p); return f ? JSON.stringify(f.line) + f.state : String(run.harvest.isWithdrawn(p)); })],
  run(run, step) {
    const { want, give } = JSON.parse(readFileSync(file, 'utf8'));
    const gate = new Gate(run, { by: 'ingest/${name}', v: 1, step: step.name, shard: '${name}', whole: ${more.whole ?? false} });
    const { fresh, changed } = gate.want(want);
    const now = new Set([...fresh, ...changed]);
    for (const p of now) gate.look(p);
    for (const g of give) {
      const of = [...(g.lines ?? []).flat(), ...(g.reads ?? [])];
      if (${more.all ?? false} || (of.some((p) => now.has(p)) && of.every((p) => gate.usable(p)))) gate.add({ prov: { by: 'ingest/${name}', v: 1 }, ...g.rec }, { lines: g.lines, reads: g.reads });
    }
    ${more.code ?? ''}
    return [gate.finish()];
  },
};
`);
    return { name, run: `tools/ingest/${name}.ts`, stage: 'objects' };
  }
  /** The rows that name what the museum does not hold, as the last commands wrote them outside the repository. */
  lost(): string { return readFileSync(join(this.dir, 'work', 'ingest', 'lost-rows.json'), 'utf8'); }
  /** Every file of the museum with its text. */
  snapshot(): Record<string, string> {
    const out: Record<string, string> = {};
    for (const f of (readdirSync(this.root, { recursive: true, withFileTypes: true }))) { const p = join(f.parentPath, f.name); if (f.isFile() && !p.includes('/.git/')) out[p.slice(this.root.length + 1)] = readFileSync(p, 'utf8'); }
    return out;
  }
}

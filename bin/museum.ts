#!/usr/bin/env node
// The one command of a museum. It works on the museum that MUSEUM_ROOT names, or on the nearest folder with a museum.json.
import '../tools/safety/guard.ts';

const HELP = `museum <command>

  build            builds the site into dist/
      --out <folder>          another folder
      --only <class>[,…]      record pages of these classes only, without the search
      --limit <n>             the first n records of each class
      --sample <n>            every page family, with the n most important records of each class
      --with <id>[,…]         records that a sample makes in any case
      --assets                only the styles, scripts and static files, on top of the last build
  check [name …]   checks the records, the sources and the texts (all, or the named checks)
  check:records    the checks of the records that need no package: what a load of the graph waits for
  check:built      checks the built site in dist/ (--dist <folder> for another)
  check:browser    opens one page of every family in a browser (needs a build)
  check:launch     checks that the museum is full enough to open (--list: prints the open points and never fails)
  ingest [step …]  runs the steps of ingest/order.json that have something new, and ends with "check"
      --on <day>              the day that the ledger and the reports name (2026-12-27); an import needs it
      --plan                  says what would be imported, changed and removed, and writes nothing but ingest/reports/manifest.md
      --quick                 does not compare every line of the manifests with its file (minutes on a slow disk)
      --raw <folder>          the harvest of the country, in the place of "raw" in museum.json
      --blocked-report <file> a file outside every repository for the count of what the content-safety rule held back
  private:check    asks the private lists for every Wikidata number of the museum, prints only how many stand in one, and writes the mark that CI reads
      --on <day>              the day that a new mark names (2026-12-27)
  unit-lines       a table of the administrative units by age: what the museum holds there, and what the page of the unit says
      --fill                  writes { "none": true } into ingest/unit-lines.json where it holds nothing yet and no line stands
  shared           a table of the shared subjects that this museum tells: the id, the home, whether the record is there, and what is missing
  texts:import     writes texts/ from the harvest, by ingest/texts.json; no letter is changed (--raw <folder>)
  texts:compare    reads the harvest again and compares every letter of texts/ with it (--raw <folder>)
  graph:plan       counts what the graph database would hold, and writes derived/graph-plan.json (no network)
      --summary <file>        adds the plan to this file
  design:copy      copies site/design.json into registry/designs/ of a working copy of the engine (MUSEUM_ENGINE_DEV=1)
  fonts:subset     cuts the typefaces of site/fonts/src/ to the characters of the built pages (needs a build)
      --whole                 without a build: every character of the ranges of each face, for the first build
      --dist <folder>         the built pages, when they are not in dist/
  addresses:lock   writes site/addresses.lock from the build: the addresses of all pages that are not of a record
  flags:lock       writes schema/flags.lock.json: every record with each protective flag that it carries (the file only grows)
  publish:plan     says what a first publish of dist/ would send and what would stop it (no key, no network, nothing is uploaded)
      --dist <folder>         another build
      --environment <name>    uat (without the option) or production
      --max-writes <n>, --min-pages <n>   in the place of "floors" in museum.json
  serve            shows the built site on this machine (--port, --media, --tiles; see tools/dev/serve.mjs)

Work on the engine and a museum at once: MUSEUM_ENGINE_DEV=1. Install the browser of check:browser with
PLAYWRIGHT_SKIP_BROWSER_GC=1 npx playwright install chromium (without the variable, the installer removes the
browsers of other projects).`;

const [command, ...rest] = process.argv.slice(2);

function fail(message: string): never { console.error(message); process.exit(2); }

/** Reads `--name value` and `--flag`. A flag that the command does not know stops it: a mistyped flag must not run the whole build. */
function flags(args: string[], withValue: string[], alone: string[] = []): { values: Record<string, string>; on: Set<string>; words: string[] } {
  const values: Record<string, string> = {};
  const on = new Set<string>();
  const words: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i]!;
    if (!a.startsWith('--')) { words.push(a); continue; }
    const name = a.slice(2);
    if (alone.includes(name)) on.add(name);
    else if (withValue.includes(name)) { const v = args[++i]; if (v === undefined || v.startsWith('--')) fail(`--${name} needs a value`); values[name] = v; }
    else fail(`Unknown flag ${a}. Run "museum" for the list.`);
  }
  return { values, on, words };
}
const whole = (name: string, v: string | undefined): number | undefined => {
  if (v === undefined) return undefined;
  if (!/^[1-9]\d*$/.test(v)) fail(`--${name} must be a whole number above 0, not "${v}"`);
  return Number(v);
};
const list = (v: string | undefined) => v?.split(',').filter(Boolean);

try {
  switch (command) {
    case 'build': {
      const { values: v, on, words } = flags(rest, ['out', 'only', 'limit', 'sample', 'with'], ['assets']);
      if (words.length) fail(`"build" takes no word: ${words.join(' ')}`);
      const only = list(v.only);
      const also = list(v.with);
      const limit = whole('limit', v.limit);
      const sample = whole('sample', v.sample);
      const { build } = await import('../site/build.ts');
      await build({ ...(v.out ? { out: v.out } : {}), ...(only ? { only } : {}), ...(also ? { with: also } : {}), ...(limit ? { limit } : {}), ...(sample ? { sample } : {}), assets: on.has('assets') });
      break;
    }
    case 'check': case 'check:built': case 'check:launch': {
      const { values, on, words } = flags(rest, command === 'check:built' ? ['dist'] : [], command === 'check:launch' ? ['list'] : []);
      if (values.dist) process.env.MUSEUM_DIST = values.dist;
      const { listLaunchPoints, runChecks } = await import('../tools/check/run.ts');
      if (on.has('list')) {
        if (words.length) fail(`"check:launch --list" takes no name: ${words.join(' ')}`);
        await listLaunchPoints();
        break;
      }
      process.exitCode = await runChecks(command === 'check' ? 'sources' : command === 'check:built' ? 'built' : 'launch', words);
      break;
    }
    case 'check:records': {
      if (rest.length) fail(`"check:records" takes no word and no option: ${rest.join(' ')}`);
      const { runRecordChecks } = await import('../tools/check/records-only.ts');
      process.exitCode = await runRecordChecks();
      break;
    }
    case 'check:browser': {
      const { runBrowser } = await import('../tools/check/browser.ts');
      process.exitCode = await runBrowser(rest);
      break;
    }
    case 'ingest': {
      const { values, on, words } = flags(rest, ['on', 'blocked-report', 'raw'], ['plan', 'quick']);
      if (values.raw) process.env.MUSEUM_RAW = values.raw;
      const { ingest } = await import('../tools/ingest/run.ts');
      process.exitCode = await ingest({ plan: on.has('plan'), quick: on.has('quick'), only: words, ...(values.on ? { on: values.on } : {}), ...(values['blocked-report'] ? { blockedReport: values['blocked-report'] } : {}) });
      break;
    }
    case 'private:check': {
      const { values, words } = flags(rest, ['on']);
      if (words.length) fail(`"private:check" takes no word: ${words.join(' ')}`);
      const { privateCheck } = await import('../tools/safety/private/check.ts');
      process.exitCode = privateCheck(values);
      break;
    }
    case 'unit-lines': {
      const { on, words } = flags(rest, [], ['fill']);
      if (words.length) fail(`"unit-lines" takes no word: ${words.join(' ')}`);
      const { unitLines } = await import('../tools/places/unit-lines.ts');
      process.exitCode = unitLines({ fill: on.has('fill') });
      break;
    }
    case 'shared': {
      const { words } = flags(rest, []);
      if (words.length) fail(`"shared" takes no word: ${words.join(' ')}`);
      const { sharedTable } = await import('../tools/check/museum.ts');
      for (const line of sharedTable()) console.log(line);
      break;
    }
    case 'texts:import':
    case 'texts:compare': {
      const { values, words } = flags(rest, ['raw']);
      if (words.length) fail(`"${command}" takes no word: ${words.join(' ')}`);
      if (values.raw) process.env.MUSEUM_RAW = values.raw;
      const { RAW } = await import('../tools/lib/paths.ts');
      const { compareTexts, importTexts } = await import('../tools/ingest/passages.ts');
      const said = command === 'texts:import' ? importTexts(RAW) : compareTexts(RAW);
      for (const line of said) console.log(line);
      if (command === 'texts:compare') { console.log(said.length ? `${said.length} differences` : 'Every letter of texts/ is the letter of the harvest.'); process.exitCode = said.length ? 1 : 0; }
      break;
    }
    case 'graph:plan': {
      const { values, words } = flags(rest, ['summary']);
      if (words.length) fail(`"graph:plan" takes no word: ${words.join(' ')}`);
      const { run } = await import('../tools/graph/plan.ts');
      process.exitCode = run(values.summary ? ['--summary', values.summary] : []);
      break;
    }
    case 'design:copy': {
      if (rest.length) fail(`"design:copy" takes no word: ${rest.join(' ')}`);
      const { copyDesign } = await import('../tools/check/fingerprint.ts');
      process.exitCode = copyDesign();
      break;
    }
    case 'fonts:subset': {
      const { values, on, words } = flags(rest, ['dist'], ['whole']);
      if (words.length) fail(`"fonts:subset" takes no word: ${words.join(' ')}`);
      if (values.dist) process.env.MUSEUM_DIST = values.dist;
      const { subsetFonts } = await import('../tools/fonts/subset.ts');
      process.exitCode = await subsetFonts({ whole: on.has('whole') });
      break;
    }
    case 'addresses:lock': {
      if (rest.length) fail(`"addresses:lock" takes no word: ${rest.join(' ')}`);
      const { writeLock } = await import('../tools/check/addresses.ts');
      process.exitCode = writeLock();
      break;
    }
    case 'flags:lock': {
      if (rest.length) fail(`"flags:lock" takes no word: ${rest.join(' ')}`);
      const { writeFlagsLock } = await import('../tools/safety/pictures/flags-lock.ts');
      process.exitCode = writeFlagsLock();
      break;
    }
    case 'publish:plan': {
      const { values, words } = flags(rest, ['dist', 'environment', 'max-writes', 'min-pages']);
      if (words.length) fail(`"publish:plan" takes no word: ${words.join(' ')}`);
      const { join } = await import('node:path');
      const { ROOT } = await import('../tools/lib/paths.ts');
      // @ts-expect-error The tools of the deploy are plain JavaScript and have no types.
      const { main } = await import('../tools/deploy/publish.mjs');
      const { dist = join(ROOT, 'dist'), ...more } = values;
      const got = await main(['--offline', '--plan-only', '--dist', dist, ...Object.entries(more).flatMap(([k, v]) => [`--${k}`, v])]);
      process.exitCode = got.refused.length ? 1 : 0;
      break;
    }
    case 'serve': {
      const { join } = await import('node:path');
      const { ENGINE, ROOT } = await import('../tools/lib/paths.ts');
      const args = rest.includes('--dist') ? rest : ['--dist', join(ROOT, 'dist'), ...rest];
      // In this process, so that the server stops with the command.
      const { pathToFileURL } = await import('node:url');
      await (await import(pathToFileURL(join(ENGINE, 'tools', 'dev', 'serve.mjs')).href) as { main(argv: string[]): Promise<void> }).main(args);
      break;
    }
    case undefined: case 'help': case '--help':
      console.log(HELP);
      break;
    default:
      fail(`Unknown command "${command}".\n\n${HELP}`);
  }
} catch (error) {
  // The import asks the private lists before it says anything. Every other command can stop at a text that names a record which is not there (tools/check/lost.ts).
  let message = (error as Error).message;
  // Where there is no museum there is no record either, and the first error is the one to read.
  if (command !== 'ingest') try { message = (await import('../tools/check/lost.ts')).openText(`museum ${command}`, message); } catch { /* As it is. */ }
  console.error(process.env.MUSEUM_DEBUG ? error : message);
  process.exitCode = 1;
}

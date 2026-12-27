// The check that keeps the eight designs apart: what it finds, what a ruling allows, and the eight copies against each other.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { copyFault, designFaults, fingerprintFaults, readRegistry, rulingFaults, rulingFor, sharedValues, FIRST, type DesignFile, type Ruling } from '../tools/check/fingerprint.ts';
import { MUSEUMS } from '../tools/lib/config.mjs';

const ENGINE = join(import.meta.dirname, '..');
const { designs, rulings, faults, waiting } = readRegistry();
const OURS = Object.keys(MUSEUMS).filter((s) => s !== 'testland');
/** The eight country museums, whose designs came with the copy. */
const EIGHT = ['algeria', 'indonesia', 'iraq', 'pakistan', 'sudan', 'syria', 'turkey', 'yemen'];
const theme = (ground: string, link: string, ground2: string, ring: string): DesignFile['themes']['light'] => ({
  ground, link, tokens: { ground, link, ground2, focus_on_accent: ring },
  surfaces: [{ name: 'ground', ground, text: ['#111111', link], ui: [] }, { name: 'ground2', ground: ground2, text: ['#111111'], ui: [] }],
});
/** A made-up design that shares nothing with a museum. */
const made = (): DesignFile => ({
  museum: 'testland', name: 'Nu', title: '<page> · Nu', header: ['Alpha'], moves: ['Beta'], own: ['/gamma/<slug>/'], lists: '/delta/', graph: '/epsilon/', field: 'Zeta', words: { kept: 'Eta <holder>' },
  faces: { reading: 'Theta Serif', interface: 'Iota Sans', arabic: ['Kappa Arabic'] }, type: { base: 11, scale: 1.1, measure: 51, leading: 1.1, steps: { 1600: 12, 1920: 13 } },
  radius: { control: 77, panel: 78, figure: 79 }, layout: { kind: 'lambda' }, motion: { mu: { ms: 777, easing: 'cubic-bezier(.9,.1,.9,.1)' } },
  themes: { light: theme('#00FF00', '#FF00FF', '#00FFFF', '#010203'), dark: theme('#0000FF', '#FFFF00', '#FF0000', '#040506') },
});
const against = (change: (d: DesignFile) => void, allowed: readonly Ruling[] = rulings) => { const d = made(); change(d); return fingerprintFaults('testland', d, designs, allowed).faults; };
/** What a changed design shares with one museum, by kind. */
const kinds = (other: string, change: (d: DesignFile) => void) => { const d = made(); change(d); return sharedValues(d, designs[other]!).map((s) => s.kind); };

/**
 * What the designs share today and nobody has ruled on. The check fails for each of these in the museum that is named first, and this
 * list allows nothing: it says what is open, so that a new likeness is seen at once. A line goes when the design is changed or a ruling is made.
 */
const OPEN: string[] = [];

test('fingerprint: the fourteen copies are whole, and what the designs share is the 62 values that were ruled on and the open list', () => {
  assert.deepEqual(faults, []);
  assert.equal(EIGHT.length, 8);
  assert.deepEqual(Object.keys(designs).sort(), [...EIGHT, ...FIRST, ...OURS.filter((s) => !waiting.includes(s))].sort());
  assert.ok(waiting.every((s) => OURS.includes(s)));
  // Each of ours that has stated its design is compared with every other, and shares nothing that was not ruled on.
  for (const a of OURS.filter((s) => designs[s])) assert.deepEqual(fingerprintFaults(a, designs[a]!, designs, rulings).faults, [], a);
  const open: string[] = [];
  let ruled = 0;
  const used = new Set<Ruling>();
  EIGHT.forEach((a, i) => {
    for (const b of [...EIGHT.slice(i + 1), ...FIRST]) for (const s of sharedValues(designs[a]!, designs[b]!)) {
      const ruling = rulingFor(s, a, b, rulings);
      if (ruling) { ruled++; used.add(ruling); } else open.push([a, b, s.kind, s.value === s.other ? s.value : `${s.value} ~ ${s.other}`, ...(s.distance === undefined ? [] : [s.distance.toFixed(1)])].join(' | '));
    }
  });
  assert.deepEqual(open.sort(), OPEN);
  assert.equal(ruled, 62);
  for (const a of OURS) for (const b of Object.keys(designs)) if (a !== b && designs[a]) for (const s of sharedValues(designs[a]!, designs[b]!)) { const ruling = rulingFor(s, a, b, rulings); if (ruling) used.add(ruling); }
  // A ruling that nothing needs would allow a value before anybody ruled on it.
  assert.equal(used.size, rulings.length);
});

test('fingerprint: Egypt and Morocco are compared, and a ruling for all museums does not open their values', () => {
  for (const s of FIRST) assert.match((designs[s] as unknown as { from: { commit: string } }).from.commit, /^[0-9a-f]{40}$/);
  const own = (d: DesignFile) => { d.header = ['People']; };
  const said = against(own).filter((x) => /egypt|morocco/.test(x));
  assert.deepEqual(said, ['egypt', 'morocco'].map((m) => `header word: "People" is also in the design of ${m}, and no ruling allows it`));
  assert.equal(against(own, [...rulings, { kind: 'header word', value: 'People', museums: ['testland', 'egypt'], why: 'a test' }]).filter((x) => /egypt|morocco/.test(x)).length, 1);
  assert.deepEqual(kinds('egypt', (d) => { d.moves = ['Upstream']; d.motion = { x: { ms: 120, easing: 'linear' } }; d.title = '<page> · Nu: The Whole Story'; }), ['move word', 'title', 'duration of a movement']);
  assert.deepEqual(kinds('egypt', (d) => { d.header = ['Today', 'Later']; d.lists = '/year/'; d.faces.reading = 'Amiri'; d.words.footer = ['Open data']; }), ['header word and move word', 'list address and own address', 'Arabic-script face and reading face', 'footer word', 'word of the home page']);
  assert.deepEqual(kinds('morocco', (d) => { d.motion = { x: { ms: 260, easing: 'cubic-bezier(.2,.7,.2,1)' } }; d.themes.dark = theme('#101521', '#FFFF00', '#0B0F18', '#040506'); }), ['curve of a movement', 'dark ground', 'dark second ground']);
});

test('fingerprint: a small rewrite is the same value', () => {
  assert.deepEqual(kinds('algeria', (d) => { d.faces = { reading: '"eb garamond", Georgia, serif', interface: "'INTER'", arabic: ['Mada , serif'] }; }), ['reading face', 'interface face', 'Arabic-script face']);
  assert.deepEqual(kinds('algeria', (d) => { d.radius = { control: '2px', panel: '.125rem', figure: '0' }; }), ['corners (control, panel, figure)']);
  assert.deepEqual(kinds('sudan', (d) => { d.radius = { control: '9999px', panel: '20px 20px 20px 20px', figure: 12.2 }; }), ['corners (control, panel, figure)']);
  assert.deepEqual(kinds('algeria', (d) => { d.type = { base: 20.2, scale: 1.26, measure: 65, leading: 1.52, steps: { 1600: 21.2, 1920: 22.3, 2560: 32.4, 3840: 46.5 } }; }), ['type (size, scale, measure, line height)', 'type sizes on large screens']);
  assert.deepEqual(kinds('algeria', (d) => { d.type = { base: 20, scale: 1.25, measure: 66, leading: 1.5, steps: { 1600: 21, 1920: 24 } }; }), []);
  assert.deepEqual(kinds('pakistan', (d) => { d.motion = { x: { ms: 400, easing: 'cubic-bezier(0, 0, .57, 1)' } }; }), ['curve of a movement']);
  assert.deepEqual(kinds('yemen', (d) => { d.motion = { x: { ms: '.3s', easing: 'steps(4)' } }; }), ['curve of a movement']);
  assert.deepEqual(kinds('egypt', (d) => { d.motion = { x: { ms: '.12s', easing: 'linear' } }; }), ['duration of a movement']);
  assert.deepEqual(kinds('syria', (d) => { d.header = ['WALL!']; d.words.kept = 'Shown at: <city>, <holder>'; }), ['header word', 'caption of the holder']);
});

test('fingerprint: words and addresses are compared across their kinds', () => {
  assert.deepEqual(kinds('turkey', (d) => { d.header = ['Down']; }), ['header word and move word']);
  assert.deepEqual(kinds('turkey', (d) => { d.moves = ['Dig']; }), ['header word and move word']);
  assert.deepEqual(kinds('turkey', (d) => { d.own = ['/ties/<slug>/']; d.graph = '/list/'; }), ['graph address and own address', 'graph address and list address']);
  // A ruling on a header word is none for the pair of kinds.
  assert.match(against((d) => { d.moves = ['Things']; }).join(), /header word and move word: "Things" is also in the design of iraq/);
});

test('fingerprint: a colour that is stated twice must be the same colour', () => {
  const said = (change: (d: DesignFile) => void) => { const d = structuredClone(designs.turkey!); change(d); return designFaults(d, 'turkey').join('\n'); };
  assert.equal(said(() => {}), '');
  assert.match(said((d) => { d.themes.light.ground = '#D0E0F0'; }), /"themes\.light\.tokens\.ground" is #E6ECEF, and "themes\.light\.ground" is #D0E0F0/);
  assert.match(said((d) => { d.themes.light.ground = d.themes.light.tokens.ground = '#D0E0F0'; }), /the surface "ground" of themes\.light is #E6ECEF/);
  assert.match(said((d) => { d.themes.dark.tokens.ground2 = '#000000'; }), /the surface "ground2" of themes\.dark is #20262A/);
  assert.match(said((d) => { d.themes.dark.link = d.themes.dark.tokens.link = '#FFFFFF'; }), /does not name the link #FFFFFF among its text/);
  assert.match(said((d) => { d.themes.dark.surfaces = []; }), /has no surface with the name "ground2"/);
});

test('fingerprint: a design with nothing in common passes', () => assert.deepEqual(against(() => {}), []));

test('fingerprint: a twin ground is found, and a link is held to a wider distance', () => {
  assert.match(against((d) => { d.themes.light.ground = '#E6ECF0'; }).find((x) => x.includes('turkey'))!, /^light ground: #E6ECF0 is too near to #E6ECEF of turkey: the distance is 0\.\d, and it must be 4 or more$/);
  assert.match(against((d) => { d.themes.dark.link = '#62CBD1'; }).join(), /^dark link: #62CBD1 is too near to #62CBD1 of turkey/);
  // Light is not compared with dark.
  assert.deepEqual(against((d) => { d.themes.light.ground = designs.turkey!.themes.dark.ground; }), []);
  // A blue that CIE76 set 13.5 from Indonesia's link.
  assert.match(against((d) => { d.themes.light.link = '#1430B4'; }).join('\n'), /light link: #1430B4 is too near to #2433A0 of indonesia: the distance is 2\.9/);
});

test('fingerprint: a twin second ground is found, in both themes and against second grounds only', () => {
  for (const theme of ['light', 'dark'] as const) {
    const twin = designs.yemen!.themes[theme].tokens.ground2!;
    assert.deepEqual(against((d) => { d.themes[theme].tokens.ground2 = twin; }), [`${theme} second ground: ${twin} is too near to ${twin} of yemen: the distance is 0.0, and it must be 4 or more`]);
    assert.deepEqual(against((d) => { d.themes[theme].tokens.ground2 = designs.algeria!.themes[theme].ground; }).filter((x) => x.includes('algeria')), []);
  }
});

test('fingerprint: a shared header word fails without a ruling and passes with one', () => {
  const dig = (d: DesignFile) => { d.header = ['Alpha', 'dig ']; };
  assert.deepEqual(against(dig), ['header word: "dig " is also in the design of turkey as "Dig", and no ruling allows it']);
  assert.deepEqual(against(dig, [...rulings, { kind: 'header word', value: 'Dig', why: 'a test' }]), []);
  assert.deepEqual(against((d) => { d.header = ['Things']; }), []);
  assert.equal(against((d) => { d.header = ['Things']; }, []).length, 5);
  // A ruling on a header word is none on a move word, and one for two museums is none for a third.
  assert.equal(against((d) => { d.moves = ['Down']; }, [{ kind: 'header word', value: 'Down', why: 'a test' }]).length, 1);
  assert.equal(against(dig, [{ kind: 'header word', value: 'Dig', museums: ['turkey', 'iraq'], why: 'a test' }]).length, 1);
});

test('fingerprint: the ruling on two near colours holds for those colours only', () => {
  const own = structuredClone(designs.iraq!);
  own.themes.light.link = '#1F1B16';
  assert.match(fingerprintFaults('iraq', own, designs, rulings).faults.join(), /^light link: #1F1B16 is too near to #1F1B16 of algeria/);
});

test('fingerprint: a shared typeface pairing, equal numbers, addresses and fields are found', () => {
  assert.deepEqual(against((d) => { d.faces = { reading: 'Spectral', interface: 'commissioner', arabic: ['Kappa Arabic'] }; }).map((x) => x.split(':')[0]), ['reading face', 'interface face']);
  assert.deepEqual(kinds('sudan', (d) => { d.motion = { x: { ms: 500, easing: 'cubic-bezier(0.40, 0, 0.2, 1.0)' } }; }), ['curve of a movement']);
  assert.equal(against((d) => { d.motion = { x: { ms: 500, easing: 'cubic-bezier(.42,0,.58,1)' } }; }).length, 1);
  // One duration that two of the eight have in common says nothing.
  assert.deepEqual(kinds('syria', (d) => { d.motion = { x: { ms: 240, easing: 'cubic-bezier(.9,.1,.9,.1)' } }; }), []);
  assert.match(against((d) => { d.radius = { control: 2, panel: 2, figure: 0 }; }).join(), /corners .*algeria/);
  assert.match(against((d) => { d.type = { ...d.type, base: 20, scale: 1.25, measure: 64, leading: 1.5 }; }).join(), /^type .*algeria/);
  assert.match(against((d) => { d.own = ['/level/x/']; }).join(), /^own address: "level" .*turkey/);
  for (const [k, v, who] of [['lists', '/ledger/', 'algeria'], ['graph', '/stair/', 'yemen'], ['field', 'Type a name', 'pakistan']] as const) assert.match(against((d) => { d[k] = v; }).join(), new RegExp(who));
});

test('fingerprint: a stale copy fails on a release of the engine, and the message names the command', () => {
  const [own, copy] = [{ a: 1, b: [2] }, { b: [2], a: 1 }];
  assert.equal(copyFault(own, copy, 'v1.2.3'), undefined);
  assert.match(copyFault(own, { a: 2 }, 'v1.2.3')!, /holds another version of this design.*museum\.ts design:copy/);
  assert.match(copyFault(own, undefined, 'v1.2.3')!, /has no copy of this design/);
  assert.equal(copyFault(own, { a: 2 }, 'main'), undefined);
});

test('fingerprint: a design with a hole and a ruling without a reason are refused', () => {
  assert.deepEqual(designFaults(made(), 'testland'), []);
  assert.deepEqual(designFaults({ ...made(), moves: [], themes: { light: made().themes.light } }, 'testland'), ['"moves" must be a list of words', '"themes.dark.ground" must be a six-digit colour', '"themes.dark.link" must be a six-digit colour', '"themes.dark.tokens.ground2" must be a six-digit colour', '"themes.dark.tokens.focus_on_accent" must be a six-digit colour']);
  const slugs = new Set(['iraq', 'algeria']);
  assert.match(rulingFaults({ rulings: [{ kind: 'header word', value: 'X' }] }, slugs).join(), /no reason/);
  assert.match(rulingFaults({ rulings: [{ kind: 'dark ground', value: '#000000', why: 'x' }] }, slugs).join(), /between named museums/);
  assert.match(rulingFaults([], slugs).join(), /must hold/);
});

test('fingerprint: the command and the check work in a museum, and the test museum is exempt', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'design-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const run = (museum: string, words: string[], env: Record<string, string> = {}) => spawnSync(process.execPath, [join(ENGINE, 'bin', 'museum.ts'), ...words], { env: { ...process.env, MUSEUM_ROOT: museum, MUSEUM_ENGINE_DEV: '', ...env }, encoding: 'utf8' });
  assert.match(run(join(ENGINE, 'fixture'), ['check', 'fingerprint']).stdout, /^ok .*skipped: the test museum/);
  const { country: _, ...rest } = JSON.parse(readFileSync(join(ENGINE, 'fixture', 'museum.json'), 'utf8'));
  writeFileSync(join(root, 'museum.json'), JSON.stringify({ ...rest, country: { slug: 'judaism', name: 'Judaism', wikidata: 'Q9268' }, engine: { ref: 'v0.1.0', sha: '0'.repeat(40) } }));
  mkdirSync(join(root, 'site'));
  cpSync(join(ENGINE, 'fixture', 'schema'), join(root, 'schema'), { recursive: true });
  const own = { ...made(), museum: 'judaism' };
  const design = (more: object = {}) => writeFileSync(join(root, 'site', 'design.json'), JSON.stringify({ ...own, ...more }));
  design();
  // A design that is like no other: the check names only that the engine has no copy of it.
  const now = run(root, ['check', 'fingerprint']);
  assert.equal(now.status, 1, now.stdout + now.stderr);
  assert.equal(now.stdout.split('\n').filter((x) => /no ruling allows it|is too near to/.test(x)).length, 0, now.stdout);
  assert.match(now.stdout, /has no copy of this design|holds another version of this design/);
  design({ field: 'Find a name' });
  const bad = run(root, ['check', 'fingerprint']);
  assert.equal(bad.status, 1);
  assert.match(bad.stdout, /"Find a name" is also in the design of iraq/);
  // Without a working copy of the engine nothing is written.
  const refused = run(root, ['design:copy']);
  assert.equal(refused.status, 1);
  assert.match(refused.stdout, /working copy of the engine/);
});

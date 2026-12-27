// The colours of the design against the paint of the built styles.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { designFaults, type DesignFile } from '../tools/check/fingerprint.ts';
import { paintedFaults } from '../tools/check/painted.ts';

const ENGINE = join(import.meta.dirname, '..');
const design = JSON.parse(readFileSync(join(ENGINE, 'registry/designs/turkey.json'), 'utf8')) as DesignFile;
const kebab = (s: string) => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`).replaceAll('_', '-');
const set = (t: 'light' | 'dark', change: Record<string, string> = {}) => Object.entries({ ...design.themes[t].tokens, ...change }).map(([k, v]) => `--${kebab(k)}:${v.toLowerCase()}`).join(';');
const sheet = ({ light = {}, device = {}, choice = {}, rest = 'body{background:var(--ground)}a{color:var(--link)}.panel{background:var(--ground2)}' }: { light?: Record<string, string>; device?: Record<string, string>; choice?: Record<string, string>; rest?: string } = {}) =>
  `:root{${set('light', light)}}@media screen and (prefers-color-scheme:dark){:root:not([data-theme="light"]){${set('dark', device)}}}:root[data-theme="dark"]{${set('dark', choice)}}${rest}`;
const said = (o: Parameters<typeof sheet>[0], extra = '') => paintedFaults(sheet(o) + extra, design).join('\n');

test('painted: a sheet that holds the colours of the design passes', () => {
  assert.equal(said({}), '');
  assert.equal(said({ rest: 'html{background-color:var(--paper,var(--ground))}:where(a){color:var(--link)}.x{background:var(--ground2) none}' }), '');
});

test('painted: a design that says one colour while the styles hold another is found, in every set of a theme', () => {
  assert.match(said({ light: { ground: '#D0E0F0' } }), /^light: "ground" is #E6ECEF in the design, and --ground is #d0e0f0 in the built styles\nlight: the page is painted #d0e0f0 by the rule "body", and the design says #E6ECEF$/);
  assert.match(said({ device: { link: '#ffffff' } }), /dark: "link" is #62CBD1 in the design, and --link is #ffffff/);
  assert.match(said({ choice: { ground2: '#000000' } }), /dark: "ground2" is #20262A in the design, and --ground2 is #000000/);
  // A later rule replaces the first one.
  assert.match(said({}, 'body{--ground:#ffffff}'), /light: "ground" is #E6ECEF in the design, and --ground is #ffffff/);
  assert.match(paintedFaults(sheet().replaceAll('--mat-tile', '--other'), design).join('\n'), /the colour "matTile" \(#0A6770\), and the built styles have no custom property/);
});

test('painted: true custom properties that no rule paints with do not pass', () => {
  assert.match(said({ rest: 'body{background:var(--ink)}a{color:var(--link)}.p{background:var(--ground2)}' }), /light: the page is painted #1b1d1f by the rule "body", and the design says #E6ECEF/);
  assert.match(said({ rest: 'body{background:var(--ground)}a{color:var(--accent)}.p{background:var(--ground2)}' }), /dark: a link is painted #f07a5e by the rule "a"/);
  assert.match(said({ rest: 'main{color:var(--ink)}' }), /light: no rule of the built styles paints the page.*\nlight: no rule of the built styles paints a link.*\nlight: no rule of the built styles paints the second ground #DBDFDB/);
  assert.match(said({}, ':root[data-theme="dark"] body{background:#000}'), /dark: the page is painted #000000 by the rule "body"/);
});

test('painted: a design may say that its page lies on the second ground, and then both grounds are asked for', () => {
  const on2: DesignFile = { ...design, page: 'ground2' };
  const table = sheet({ rest: 'body{background:var(--ground2)}a{color:var(--link)}.tablet{background:var(--ground)}' });
  assert.deepEqual(paintedFaults(table, on2), []);
  assert.match(paintedFaults(table, design).join('\n'), /light: the page is painted #dbdfdb by the rule "body", and the design says #E6ECEF/);
  assert.match(paintedFaults(sheet(), on2).join('\n'), /light: the page is painted #e6ecef by the rule "body", and the design says #DBDFDB/);
  assert.match(paintedFaults(sheet({ rest: 'body{background:var(--ground2)}a{color:var(--link)}' }), on2).join('\n'), /light: no rule of the built styles paints the ground #E6ECEF/);
  assert.deepEqual(designFaults({ ...design, page: 'accent' }, 'turkey'), ['"page" must be "ground" or "ground2", or absent']);
});

test('painted: the test museum is exempt, and the check is in the set of the built site', () => {
  const r = spawnSync(process.execPath, [join(ENGINE, 'bin/museum.ts'), 'check:built', 'painted'], { env: { ...process.env, MUSEUM_ROOT: join(ENGINE, 'fixture') }, encoding: 'utf8' });
  assert.match(r.stdout, /^ok .*painted.*skipped: the test museum/);
});

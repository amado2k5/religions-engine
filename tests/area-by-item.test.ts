// The area of a place by the items of the units (contracts/places.md, sections 3.4 and 3.6). Every item here is made up.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { areaByItem, areasAbove, ownAreas, type AdminList } from '../tools/lib/units.ts';

const admin: AdminList = { unit_key: 'unit', units: [{ unit: 'tn', kind: 'province', name: 'North', item: 'Q11' }, { unit: 'ts', kind: 'province', name: 'South' }] };
const areas = (...units: string[][]) => units.map((u, i) => ({ id: `area/${'abc'[i]!}`, label: 'ABC'[i]!, units: u }));

test('a unit of an area is an item or a key that leads to its item, and both may stand in one list', () => {
  assert.deepEqual([...areaByItem(areas(['tn', 'Q12'], ['Q13']), admin)], [['Q11', 'area/a'], ['Q12', 'area/a'], ['Q13', 'area/b']]);
  assert.equal(areaByItem(areas([], []), admin).size, 0);
  assert.deepEqual([...areaByItem(areas(['tn', 'Q11', 'Q11']), admin)], [['Q11', 'area/a']], 'one unit twice in one area is no fault');
});

test('the table stops, and names the value and the area', () => {
  const twice: AdminList = { units: [...admin.units!, { unit: 'tn', kind: 'district', name: 'North again', item: 'Q14' }] };
  const shared: AdminList = { units: [...admin.units!, { unit: 'tx', kind: 'district', name: 'X', item: 'Q11' }] };
  for (const [list, file, says] of [
    [areas(['zz']), admin, /the unit zz of area\/a has no row/], [areas([], ['ts']), admin, /the unit ts of area\/b has no "item"/], [areas(['tn']), twice, /the unit tn of area\/a has 2 rows/], [areas(['tn']), shared, /has the item Q11 of another row/], [areas(['Q11']), shared, /the unit Q11 of area\/a is the "item" of 2 rows/],
    [areas(['tn'], ['tn']), admin, /the unit tn \(Q11\) of area\/b stands in area\/a too/], [areas(['Q12'], ['Q12']), admin, /the unit Q12 of area\/b stands in area\/a too/], [areas(['tn'], ['Q11']), admin, /the unit Q11 of area\/b stands in area\/a too/],
  ] as const) assert.throws(() => areaByItem(list, file), says);
});

test('the nearest unit wins at any level, and two ways to two areas are both given', () => {
  const table = new Map([['Q1', 'area/a'], ['Q2', 'area/b'], ['Q3', 'area/c']]);
  // Q2 is a district of the province Q1. Q20 and Q21 are towns of each, and Q22 lies two levels below the district.
  const up: Record<string, string[]> = { Q2: ['Q1'], Q20: ['Q1'], Q21: ['Q2'], Q22: ['Q23'], Q23: ['Q2'], Q30: ['Q31'], Q31: ['Q30'], Q40: ['Q1', 'Q3'], Q41: ['Q20', 'Q1'] };
  for (let i = 100; i < 109; i++) up[`Q${i}`] = [`Q${i + 1}`];
  const of = (q: string, more: Record<string, string> = {}) => areasAbove(q, (x) => up[x] ?? [], new Map([...table, ...Object.entries(more)]));
  assert.deepEqual([of('Q2'), of('Q20'), of('Q21'), of('Q22')], [['area/b'], ['area/a'], ['area/b'], ['area/b']]);
  assert.deepEqual([of('Q30'), of('Q99')], [[], []], 'a circle, and an item without a statement');
  assert.deepEqual([of('Q40'), of('Q41')], [['area/a', 'area/c'], ['area/a']]);
  assert.deepEqual([of('Q100', { Q108: 'area/a' }), of('Q100', { Q109: 'area/a' })], [['area/a'], []], 'eight steps and no more');
});

test('one place says its own area, alone', () => {
  const row = { wikidata: 'Q50', label: 'Town', pred: 'in_area', target: 'area/a', targetLabel: 'A', alone: true };
  const read = (...rows: object[]) => ownAreas(rows as (typeof row)[], areas([], []), (q) => (q === 'Q50' ? 'Town' : undefined));
  assert.equal(read(row, { ...row, pred: 'located_in', alone: undefined }).get('Q50'), row);
  for (const [rows, says] of [[[{ ...row, alone: undefined }], /has no "alone"/], [[row, row], /has two rows/], [[{ ...row, wikidata: 'Q51' }], /is no place/], [[{ ...row, label: 'Village' }], /has the label "Town"/],
    [[{ ...row, target: 'area/z' }], /no such area/], [[{ ...row, targetLabel: 'B' }], /whose label is "A"/]] as const) assert.throws(() => read(...rows), says);
});

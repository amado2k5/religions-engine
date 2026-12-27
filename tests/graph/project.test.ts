// The projection and its plan: what becomes a node, a relationship and a property, in which order, and what is left out.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { readPageReviews, type PageReview } from '../../site/lib/frames.ts';
import { load } from '../../site/lib/store.ts';
import { PLAN_FILE, planData, planFaults, planOf, planText } from '../../tools/graph/plan.ts';
import { budgetOf, graphSchema, placedRecords, project, projectData, readGraphSchema, type GraphSchema, type Placed, type Step } from '../../tools/graph/project.ts';
import { ENGINE, ROOT } from '../../tools/lib/paths.ts';
import { schema } from '../../tools/lib/schema.ts';

const CLASSES = Object.keys(schema('classes').classes);
const PREDICATES = Object.keys(schema('predicates').predicates);
const BASE = JSON.parse(readFileSync(join(ENGINE, 'schema', 'graph.json'), 'utf8'));
const withSteps = (...steps: Step[]): GraphSchema => readGraphSchema({ ...BASE, steps }, CLASSES, PREDICATES);
const ALL = withSteps({ name: 'all', where: { imp: [1, 2, 3] } });
const FREE = { nodes: 1000, relationships: 1000 };
const rec = (id: string, more: Partial<Placed> = {}): Placed => ({ id, kind: 'x', label: `The ${id}`, src: [{ id: 'source/s' }], prov: { by: 'test', v: 1 }, ...more });

test('the test museum: the records of every class but pictures and sources, in the order that the museum states', () => {
  const p = projectData();
  assert.deepEqual([p.records, p.nodes.length, p.rels.length], [68, 52, 78]);
  assert.deepEqual(p.left, { never: { media: 9, source: 7 }, no_step: 0, cut: 0, cut_by: null, relationships: 0 });
  assert.deepEqual(p.steps.map((s) => [s.name, s.records, s.loaded]), [['first rank', 14, 14], ['people, states, events', 23, 23], ['objects with a find-spot', 5, 5], ['towns', 1, 1],
    ['other objects', 3, 3], ['villages', 5, 5], ['roads', 1, 1]]);
  const coin = p.nodes.find((n) => n.id === 'object/test-coin')!;
  const { h, ...props } = coin.props;
  assert.match(String(h), /^[0-9a-f]{16}$/);
  assert.deepEqual(props, { id: 'object/test-coin', cls: 'object', kind: 'coin', label: 'Test Coin', key: 'test coin', imp: 3, start: 210, end: 220, period: 'period/test-chapter-one' });
});

test('a framed record that waits for its second reader is in no node and no relationship, and with its review line it is', () => {
  const id = 'event/test-expulsion';
  const of = (read?: PageReview[]) => project(placedRecords(read), graphSchema(), FREE);
  const names = (p: ReturnType<typeof of>) => ({ node: p.nodes.some((n) => n.id === id), rels: p.rels.filter((r) => r.a === id || r.b === id).length, text: JSON.stringify([p.nodes, p.rels]).includes(id) });
  assert.deepEqual(names(of([])), { node: false, rels: 0, text: false });
  const line = readPageReviews().entries.find((e) => e.id === id)!;
  assert.deepEqual(names(of([{ ...line, saw: '0'.repeat(64) }])), { node: false, rels: 0, text: false }, 'a stale line counts as none');
  assert.deepEqual(names(of([line])), { node: true, rels: 1, text: true });
  assert.equal(of([]).left.relationships, 0, 'an edge to it is no edge to nothing');
});

test('the chapter and the area of a node are those of the page of the record', () => {
  const store = load();
  let placed = 0;
  for (const { id, props } of projectData().nodes) {
    const r = store.byId.get(id)!;
    const other = (v?: string) => (v === id ? undefined : v);
    assert.deepEqual([props.period, props.area], [other(r.chapter), other(r.area)], id);
    if (props.period && props.area) placed++;
  }
  assert.ok(placed > 10, String(placed));
});

test('the same records give the same bytes, in whatever order they come', () => {
  const records = placedRecords();
  const a = JSON.stringify(project(records, graphSchema(), FREE));
  assert.equal(JSON.stringify(project(placedRecords(), graphSchema(), FREE)), a);
  const b = project([...records].reverse(), graphSchema(), FREE);
  assert.equal(JSON.stringify([b.nodes, b.rels, b.rev]), JSON.stringify([JSON.parse(a).nodes, JSON.parse(a).rels, JSON.parse(a).rev]));
  // Another order of the steps is another order of loading and no other content: the revision stays.
  assert.equal(project(records, ALL, FREE).rev, b.rev);
  assert.notEqual(project(records.map((r) => (r.id === 'object/test-coin' ? { ...r, label: 'Another' } : r)), ALL, FREE).rev, b.rev);
});

test('a row holds no source, no description, no picture and no media: only the properties that the schema names', () => {
  const r = rec('person/a', { desc: 'A description', img: ['media/m'], names: [{ t: 'اسم', lang: 'ar' }], facts: [{ k: 'k', v: 'v' }], ext: { wikidata: 'Q1' }, x: { a: 1 }, flags: ['contested'], own: 'im', start: { y: -30, note: 'a note' }, geo: [1.5, 2],
    rel: [['related_to', 'person/b', { s: 0, cert: 'probable', from: 1, to: { y: 2 }, role: 'friend', note: 'the years are disputed', by: 'text' }]] });
  const p = project([r, rec('person/b')], ALL, FREE);
  assert.deepEqual(Object.keys(p.nodes[0]!.props), ['id', 'cls', 'kind', 'label', 'key', 'imp', 'start', 'lat', 'lon', 'own', 'h']);
  const { h: _h, ...edge } = p.rels[0]!.props;
  assert.deepEqual(edge, { from: 1, to: 2, role: 'friend', cert: 'probable', note: 'the years are disputed' }, 'the doubt goes with the tie');
  for (const n of projectData().nodes) for (const k of Object.keys(n.props)) assert.ok(BASE.node.includes(k), k);
});

test('a fact that every record has is a property: the chapter, the area, the material and "example of"', () => {
  const p = project([rec('object/a', { rel: [['in_period', 'period/p'], ['in_area', 'area/x'], ['made_of', 'topic/silver'], ['made_of', 'topic/gold'], ['example_of', 'topic/dinar'], ['held_by', 'holder/m']] }),
    ...['period/p', 'area/x', 'topic/silver', 'topic/gold', 'topic/dinar', 'holder/m'].map((id) => rec(id))], ALL, FREE);
  const { period, area, material, example_of } = p.nodes.find((n) => n.id === 'object/a')!.props;
  assert.deepEqual({ period, area, material, example_of }, { period: 'period/p', area: 'area/x', material: ['topic/gold', 'topic/silver'], example_of: ['topic/dinar'] });
  assert.deepEqual(p.rels.map((r) => r.type), ['HELD_BY']);
  assert.deepEqual(p.properties, { in_period: 1, in_area: 1, made_of: 2, example_of: 1 });
});

test('a rough year of a tie keeps its precision and its note', () => {
  const p = project([rec('person/a', { rel: [['related_to', 'person/b', { from: { y: 820, p: 'circa', note: 'disputed' }, to: 856 }]] }), rec('person/b')], ALL, FREE);
  const { h: _h, ...props } = p.rels[0]!.props;
  assert.deepEqual(props, { from: 820, from_precision: 'circa', from_note: 'disputed', to: 856 });
});

test('one edge that is written twice is one relationship, two terms of one office are two, and an edge to nothing is counted', () => {
  const p = project([rec('person/a', { rel: [['held_office', 'topic/o', { from: 1 }], ['held_office', 'topic/o', { from: 5 }], ['held_office', 'topic/o', { from: 5, s: 0 }], ['depicts', 'media/m'], ['near', 'place/none']] }), rec('topic/o'), rec('media/m')], ALL, FREE);
  assert.deepEqual(p.rels.map((r) => r.props.from).sort(), [1, 5]);
  assert.equal(p.left.relationships, 2);
});

const chain = ['a', 'b', 'c', 'd', 'e'].map((x, i, l) => rec(`person/${x}`, { rel: i ? [['child_of', `person/${l[i - 1]}`], ['related_to', 'person/a']] : [] }));

test('a limit cuts whole nodes from the end of the order, and a node that stays keeps every relationship to another that stays', () => {
  const ids = (nodes: number, relationships: number) => { const p = project(chain, ALL, { nodes, relationships }); return [p.nodes.map((n) => n.id.slice(7)).join(''), p.rels.length, p.left.cut, p.left.cut_by]; };
  assert.deepEqual(ids(5, 8), ['abcde', 8, 0, null]);
  assert.deepEqual(ids(3, 8), ['abc', 4, 2, 'nodes']);
  assert.deepEqual(ids(5, 7), ['abcd', 6, 1, 'relationships']);
  // Five relationships would fit; the third node brings two and the fourth two more, and no node is taken with half of them.
  assert.deepEqual(ids(5, 5), ['abc', 4, 2, 'relationships']);
  assert.deepEqual(ids(5, 0), ['a', 0, 4, 'relationships']);
  for (let most = 0; most <= 8; most++) {
    const p = project(chain, ALL, { nodes: 5, relationships: most });
    const kept = new Set(p.nodes.map((n) => n.id));
    const full = project(chain, ALL, FREE).rels.filter((r) => kept.has(r.a) && kept.has(r.b));
    assert.deepEqual(p.rels, full, String(most));
    assert.ok(p.rels.length <= most);
  }
});

test('the steps decide what goes first, then the importance, then the id; what no step selects is left out and counted', () => {
  const s = withSteps({ name: 'found', where: { cls: ['object'], has: ['found_at'] } }, { name: 'towns', where: { cls: ['place'], kind: ['town'] } }, { name: 'objects', where: { cls: ['object'] } });
  const p = project([rec('object/z', { rel: [['found_at', 'place/t']] }), rec('object/b'), rec('object/a', { imp: 3 }), rec('object/y', { imp: 1 }), rec('place/t', { kind: 'town' }), rec('place/v', { kind: 'village' }), rec('person/p', { imp: 1 })], s, { nodes: 4, relationships: 9 });
  assert.deepEqual(p.nodes.map((n) => n.id), ['object/z', 'place/t', 'object/y', 'object/a']);
  assert.deepEqual(p.steps, [{ name: 'found', records: 1, loaded: 1, left_out: 0 }, { name: 'towns', records: 1, loaded: 1, left_out: 0 }, { name: 'objects', records: 3, loaded: 2, left_out: 1 }]);
  assert.deepEqual([p.left.no_step, p.left.cut, p.left.cut_by], [2, 1, 'nodes']);
});

test('a schema that cannot be meant is refused', () => {
  assert.throws(() => readGraphSchema(BASE, CLASSES, PREDICATES), /must state "steps"/);
  assert.throws(() => withSteps({ name: 'a', where: {} }), /selects nothing/);
  assert.throws(() => withSteps({ name: 'a', where: { cls: ['persn'] } }), /"persn", which is no class/);
  assert.throws(() => withSteps({ name: 'a', where: { has: ['found'] } }), /no predicate/);
  assert.throws(() => withSteps({ name: 'a', where: { imp: [4] } }), /no imp/);
  assert.throws(() => withSteps({ name: 'a', where: { slug: ['x'] } as never }), /asks for "slug"/);
  assert.throws(() => withSteps({ name: 'a', where: { imp: [1] } }, { name: 'a', where: { imp: [2] } }), /a name of its own/);
  // A class or a predicate of a museum stands inside a statement: only one plain form gets there.
  assert.throws(() => readGraphSchema({ ...BASE, steps: [{ name: 'a', where: { imp: [1] } }] }, [...CLASSES, 'x) DETACH DELETE (n'], PREDICATES), /cannot be a label/);
  assert.throws(() => readGraphSchema({ ...BASE, steps: [{ name: 'a', where: { imp: [1] } }] }, CLASSES, [...PREDICATES, 'a]-(b) DELETE b']), /cannot be a type/);
  assert.throws(() => project([rec('person/a'), rec('person/a')], ALL, FREE), /there twice/);
  assert.throws(() => project([rec('person/a', { rel: [['no_such', 'person/a']] })], ALL, FREE), /no predicate/);
});

test('the budget is 85% of each limit; a museum may set a lower one and no higher one', () => {
  const { limits } = ALL;
  assert.deepEqual(limits, { nodes: 200_000, relationships: 400_000, share: 0.85 });
  assert.deepEqual(budgetOf(limits, undefined), { nodes: 170_000, relationships: 340_000 });
  assert.deepEqual(budgetOf(limits, { nodes: 100 }), { nodes: 100, relationships: 340_000 });
  assert.throws(() => budgetOf(limits, { nodes: 170_001 }), /not a higher one/);
  assert.throws(() => budgetOf(limits, { relationships: 0 }), /whole number above 0/);
  assert.throws(() => budgetOf(limits, { rels: 5 }), /is no limit/);
  assert.ok(projectData({ nodes: 5 }).nodes.length === 5);
});

test('the plan counts by label and by type, says what is left out, and fails above the share', () => {
  const { plan } = planData();
  assert.deepEqual([plan.museum, plan.nodes, plan.relationships, plan.used_percent], ['testland', 52, 78, { nodes: 0.03, relationships: 0.02 }]);
  assert.equal(Object.values(plan.labels).reduce((a, b) => a + b, 0), 52);
  assert.equal(Object.values(plan.types).reduce((a, b) => a + b, 0), 78);
  assert.deepEqual(planFaults(plan), []);
  assert.match(planFaults({ ...plan, nodes: 170_001 })[0]!, /170001 nodes; at most 170000 may be loaded \(85% of 200000/);
  assert.match(planFaults({ ...plan, relationships: 340_001 })[0]!, /340001 relationships/);
  assert.match(planFaults({ ...plan, nodes: 0 })[0]!, /no node/);
  assert.match(planText(plan), /^### The graph of testland: 52 of 68 records\n/);
  const cut = planText(planOf(project(chain, ALL, { nodes: 3, relationships: 9 }), ALL, 'x'));
  assert.match(cut, /Left out: 2 records from the end of the order, at the limit of nodes;/);
  assert.match(cut, /\| all \| 5 \| 3 \| 2 \|/);
});

test('the plan in git is the plan of the records in git', () => {
  assert.ok(existsSync(join(ROOT, PLAN_FILE)));
  assert.deepEqual(JSON.parse(readFileSync(join(ROOT, PLAN_FILE), 'utf8')), JSON.parse(JSON.stringify(planData().plan)));
});

test('the edges that became a property are counted after the cut, like everything that is loaded', () => {
  const beads: Placed[] = ['a', 'b', 'c'].map((n) => ({ id: `object/bead-${n}`, kind: 'bead', label: n, src: [], prov: { by: 't', v: 1 }, rel: [['made_of', 'material/clay'], ['made_of', 'material/glass']] }));
  assert.deepEqual(project(beads, ALL, { nodes: 9, relationships: 9 }).properties, { made_of: 6 });
  assert.deepEqual(project(beads, ALL, { nodes: 1, relationships: 9 }).properties, { made_of: 2 });
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { createChartFlowController, tryCreateChartFlowController } from '../../.verification-dist/flow.js';
import { cloneChartProjection } from '../../.verification-dist/projection.js';
import { hitTestChartProjection } from '../../.verification-dist/query.js';

const stages = [
  { id: 'intake', nodes: [{ id: 'source', label: 'Source' }] },
  { id: 'processing', nodes: [{ id: 'first' }, { id: 'second' }] },
  { id: 'publication', nodes: [{ id: 'target', label: 'Target' }] },
];
const links = [
  { id: 'split-a', source: 'source', target: 'first', weight: 6 },
  { id: 'split-b', source: 'source', target: 'second', weight: 4 },
  { id: 'merge-a', source: 'first', target: 'target', weight: 2 },
  { id: 'merge-b', source: 'second', target: 'target', weight: 4 },
  { id: 'direct', source: 'source', target: 'target', weight: 1 },
  { id: 'direct-2', source: 'source', target: 'target', weight: 1 },
];
const viewport = { width: 400, height: 200 };

test('flow preserves stage order and the same thickness at both ends of each ribbon', () => {
  const chart = createChartFlowController({ stages, links });
  const frame = chart.controller.project({ viewport }).value;
  const [ribbons, nodes] = frame.batches;
  assert.deepEqual(frame.identities, ['source', 'first', 'second', 'target', ...links.map(({ id }) => id)]);
  assert.equal(ribbons.type, 'polygon');
  assert.equal(nodes.type, 'rectangle');
  assert.deepEqual(Array.from(nodes.rectangles.slice(0, 4)), [0, 0, 18, 200]);
  assert.ok(Math.abs(nodes.rectangles[9] - (nodes.rectangles[5] + nodes.rectangles[7]) - 8) < 1e-5);
  const [sourceTop, sourceBottom] = [ribbons.positions[1], ribbons.positions[7]];
  const [targetTop, targetBottom] = [ribbons.positions[6 * 8 + 3], ribbons.positions[6 * 8 + 5]];
  assert.equal(sourceBottom - sourceTop, 100);
  assert.ok(Math.abs(targetBottom - targetTop - 100) < 1e-5);
  assert.equal(chart.getDatum('first').weight, 6);
  assert.equal(chart.getDatum('first').outgoingWeight, 2);
  assert.deepEqual(chart.getDatum('direct-2'), { kind: 'link', id: 'direct-2', source: 'source', target: 'target', weight: 1, label: 'Source → Target, 1' });
  assert.equal(hitTestChartProjection(frame, { x: 100, y: 55 })[0].id, 'split-a');
  assert.equal(hitTestChartProjection(frame, { x: nodes.rectangles[4], y: nodes.rectangles[5] + 20 })[0].id, 'first');
  const copy = cloneChartProjection(frame);
  assert.equal(hitTestChartProjection(copy, { x: 100, y: 55 })[0].id, 'split-a');
  assert.notEqual(copy.batches[0].triangles.buffer, ribbons.triangles.buffer);
  chart.controller.dispatch({ type: 'set-cursor', id: 'direct-2' });
  assert.ok(chart.replace({ stages, links: links.slice(0, -1) }).ok);
  assert.equal(chart.controller.getSnapshot().state.cursor, 'source');
  chart.controller.dispose();
  assert.equal(chart.getDatum('source'), null);
});

test('flow validates endpoints, preflight capacities and checked totals atomically', () => {
  const chart = createChartFlowController({ stages, links });
  const snapshot = chart.controller.getSnapshot();
  const overflow = [{ ...links[0], weight: Number.MAX_VALUE }, { ...links[1], weight: Number.MAX_VALUE }];
  for (const invalid of [
    { stages, links: [{ ...links[0], source: 'target' }] },
    { stages, links: [{ ...links[0], target: 'missing' }] },
    { stages, links: [links[0], links[0]] },
    { stages, links: overflow },
    { stages, links: [{ ...links[0], id: 'target' }] },
    { stages: Array.from({ length: 65 }, (_, id) => ({ id, nodes: [] })), links: [] },
  ]) {
    assert.equal(chart.replace(invalid).ok, false);
    assert.equal(chart.controller.getSnapshot(), snapshot);
  }
  const massOverflow = tryCreateChartFlowController({ stages: [
    { id: 'left', nodes: [{ id: 'a' }, { id: 'b' }] }, { id: 'right', nodes: [{ id: 'c' }, { id: 'd' }] },
  ], links: [{ id: 'a-c', source: 'a', target: 'c', weight: Number.MAX_VALUE }, { id: 'b-d', source: 'b', target: 'd', weight: Number.MAX_VALUE }] });
  assert.equal(massOverflow.ok, false);
  assert.equal(tryCreateChartFlowController({ stages, links, limits: { maxDatums: 9 } }).ok, false);
  assert.equal(chart.controller.project({ viewport, maximumRepresentatives: 9 }).ok, false);
  chart.controller.dispose();
});

test('flow handles zero, subnormal weights and packing ceilings', () => {
  const chart = createChartFlowController({ stages, links: [{ ...links[0], weight: 0 }] });
  assert.equal(chart.getDatum('split-a').weight, 0);
  assert.deepEqual(chart.controller.project({ viewport }).value.batches, []);
  assert.ok(chart.replace({ stages, links: [{ ...links[0], weight: Number.MIN_VALUE }] }).ok);
  const tiny = chart.controller.project({ viewport }).value;
  assert.equal(tiny.batches[1].rectangles[3], 200);
  assert.ok(tiny.batches[0].positions.every(Number.isFinite));
  const many = Array.from({ length: 9_363 }, (_, index) => ({ ...links[0], id: index, weight: 1 }));
  assert.ok(chart.replace({ stages, links: many }).ok);
  const limited = chart.controller.project({ viewport });
  assert.equal(limited.ok, false);
  assert.equal(limited.error.code, 'chart-projection-ceiling-exceeded');
  chart.controller.dispose();
});

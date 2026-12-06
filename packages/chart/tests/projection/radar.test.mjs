import assert from 'node:assert/strict';
import test from 'node:test';
import { createChartRadarController, tryCreateChartRadarController } from '../../.verification-dist/radar.js';
import { cloneChartProjection } from '../../.verification-dist/projection.js';
import { hitTestChartProjection } from '../../.verification-dist/query.js';

const spokes = ['Top', 'Right', 'Bottom', 'Left'].map((label) => ({ id: label.toLowerCase(), label }));
const domain = { minimum: 0, maximum: 100 };
const viewport = { width: 240, height: 200 };
function series(id, values, fill = false) {
  return { id, fill, values: spokes.map((spoke, index) => ({ id: `${id}-${spoke.id}`, spokeID: spoke.id, value: values[index] })).reverse() };
}

test('radar shares a scale, orders observations by spoke, and closes against the original endpoint', () => {
  const outline = series('a', [100, 50, 75, 100]);
  const chart = createChartRadarController({ spokes, domain, series: [outline] });
  const frame = chart.controller.project({ viewport }).value;
  assert.deepEqual(frame.identities, ['a-top', 'a-right', 'a-bottom', 'a-left']);
  assert.deepEqual(frame.radialGuides.ticks.map(({ value, position }) => [value, position]), [[0, 0], [25, 20], [50, 40], [75, 60], [100, 80]]);
  const [batch] = frame.batches;
  assert.deepEqual([...batch.positions], [120, 20, 160, 100, 120, 160, 40, 100]);
  assert.deepEqual([...batch.draw.endpoints.slice(-2)], [3, 0]);
  assert.deepEqual([...batch.draw.segments.slice(-4)], [40, 100, 120, 20]);
  assert.equal(hitTestChartProjection(frame, { x: 100, y: 40, radius: 0 })[0].id, 'a-top');
  assert.equal(hitTestChartProjection(frame, { x: 60, y: 80, radius: 0 })[0].id, 'a-left');
  const resized = chart.controller.project({ viewport: { width: 480, height: 320 } }).value;
  assert.deepEqual(resized.radialGuides.center, { x: 240, y: 160 });
  assert.equal(resized.radialGuides.radius, 140);
  assert.equal(chart.getDatum('a-right').label, 'a, Right: 50');
  chart.controller.dispose();
});

test('radar fan resolves angular provenance and real center observations win in drawn series and spoke order', () => {
  const chart = createChartRadarController({ spokes, domain, series: [series('one', [100, 100, 100, 100], true)] });
  const frame = chart.controller.project({ viewport }).value;
  const [fan, outline] = frame.batches;
  assert.deepEqual([...fan.identityIndices], [0, 1, 2, 3]);
  assert.deepEqual([...fan.otherIdentityIndices], [1, 2, 3, 0]);
  assert.equal(hitTestChartProjection(frame, { x: 128, y: 63 })[0].id, 'one-top');
  assert.equal(hitTestChartProjection(frame, { x: 158, y: 91 })[0].id, 'one-right');
  assert.equal(hitTestChartProjection(frame, { x: 120, y: 20 })[0].id, 'one-top');
  const clone = cloneChartProjection(frame);
  assert.equal(hitTestChartProjection(clone, { x: 158, y: 91 })[0].id, 'one-right');
  assert.notEqual(clone.batches[0].otherIdentityIndices.buffer, fan.otherIdentityIndices.buffer);
  assert.equal(clone.batches[1].colors, clone.batches[1].draw.colors);
  assert.notEqual(clone.batches[1].colors, outline.colors);

  assert.ok(chart.replace({ spokes, domain, series: [series('one', [0, 75, 0, 50], true), series('two', [0, 0, 10, 20], true)] }).ok);
  const center = chart.controller.project({ viewport }).value;
  assert.deepEqual(hitTestChartProjection(center, { x: 120, y: 100, maximumHits: 4 }).map(({ id }) => id),
    ['two-top', 'two-right', 'one-top', 'one-bottom']);
  chart.controller.dispose();
});

test('radar rejects incomplete, duplicate, outside-domain and over-limit input atomically', () => {
  const input = series('baseline', [0, 25, 50, 100], true);
  const chart = createChartRadarController({ spokes, domain, series: [input] });
  const snapshot = chart.controller.getSnapshot();
  for (const values of [
    input.values.slice(1), [...input.values.slice(1), input.values[1]],
    input.values.map((value, index) => index === 0 ? { ...value, value: -1 } : value),
    input.values.map((value, index) => index === 0 ? { ...value, id: input.values[1].id } : value),
  ]) {
    assert.equal(chart.replace({ spokes, domain, series: [{ ...input, values }] }).ok, false);
    assert.equal(chart.controller.getSnapshot(), snapshot);
  }
  assert.equal(tryCreateChartRadarController({ spokes, domain, series: [input], limits: { maxDatums: 3 } }).ok, false);
  assert.equal(tryCreateChartRadarController({ spokes, domain: { minimum: 0, maximum: 0 }, series: [] }).ok, false);
  assert.equal(chart.controller.project({ viewport, maximumRepresentatives: 3 }).ok, false);
  chart.controller.dispose();
});

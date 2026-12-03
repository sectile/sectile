import assert from 'node:assert/strict';
import test from 'node:test';
import { createCandlestickSeries, projectCandlesticks, tryCreateCandlestickSeries, tryProjectCandlesticks } from '../../.verification-dist/candlestick.js';
import { createLinearScale } from '../../.verification-dist/scale.js';

const record = (id, x) => ({ id, x, open: 100, high: 110, low: 90, close: 104 });
const yScale = createLinearScale({ minimum: 0, maximum: 200 }, { start: 100, end: 0 });

test('candlesticks retain distinct prices and IDs at a shared projected coordinate', () => {
  const xDomain = { minimum: 0, maximum: 2 };
  const x = createLinearScale(xDomain, { start: 0, end: 800 });
  const xScale = { ...x, normalize: value => Math.fround(x.normalize(value)) };
  const later = { ...record('later', 1 + 2 ** -30), open: 104, close: 108 };
  const series = createCandlestickSeries([later, record('earlier', 1)]);
  later.close = 111;
  const result = projectCandlesticks(series, { xDomain, xScale, yScale });
  assert.deepEqual(result.map(mark => mark.datum.id), ['earlier', 'later']);
  assert.deepEqual(result.map(mark => mark.datum.close), [104, 108]);
  assert.equal(result[0].x, result[1].x);
  assert.notEqual(result[0].close, result[1].close);
  assert.equal(result[0].datum, series.candles[0]);
  assert.ok(result[0].high < result[0].low);
});

test('admission rejects duplicate identity and invalid prices while preserving equal x order', () => {
  assert.equal(tryCreateCandlestickSeries([record('first', 0), record('first', 1)]).error.code, 'chart-datum-duplicate');
  assert.equal(tryCreateCandlestickSeries([{ ...record('a', 0), high: 103 }]).error.code, 'chart-datum-invalid');
  assert.equal(tryCreateCandlestickSeries([{ ...record('a', 0), x: Infinity }]).error.code, 'chart-datum-invalid');
  assert.deepEqual(createCandlestickSeries([record('b', 1), record('a', 0), record('c', 1)]).candles.map(row => row.id), ['a', 'b', 'c']);
});

test('unreadable candlestick input is rejected through the result API', () => {
  const { proxy, revoke } = Proxy.revocable([record('a', 0)], {});
  revoke();
  assert.equal(tryCreateCandlestickSeries(proxy).error.code, 'chart-datum-invalid');
});

test('projection evaluates scales only for the bounded x window', () => {
  const series = createCandlestickSeries(Array.from({ length: 4096 }, (_, index) => record(index, index)));
  const xDomain = { minimum: 50, maximum: 52 };
  const x = createLinearScale(xDomain, { start: 0, end: 100 });
  let projectedX = 0;
  const xScale = { ...x, normalize(value) { projectedX += 1; return x.normalize(value); } };
  assert.equal(tryProjectCandlesticks(series, { xDomain, xScale, yScale, maximumRepresentatives: 2 }).error.code, 'chart-projection-ceiling-exceeded');
  assert.equal(projectedX, 0);
  const marks = projectCandlesticks(series, { xDomain, xScale, yScale, maximumRepresentatives: 3 });
  assert.deepEqual(marks.map(mark => mark.datum.id), [50, 51, 52]);
  assert.equal(projectedX, 3);
});

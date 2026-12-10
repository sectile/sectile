import { validateStableID, type StableID } from '@sectile/core/identity';
import { unwrap } from '@sectile/core/result';
import { DEFAULT_CHART_LIMITS } from './internal/model/model.limits.js';
import { DEFAULT_MAXIMUM_CHART_REPRESENTATIVES, MAXIMUM_CHART_REPRESENTATIVES } from './internal/projection/projection.input.js';
import { chartFail, chartOK } from './internal/chart.result.js';
import type { ChartResult } from './result.js';
import type { ChartNumericDomain, ChartScale } from './scale.js';

export interface ChartCandlestick<ID extends StableID = StableID> {
  readonly id: ID;
  readonly x: number;
  readonly open: number;
  readonly high: number;
  readonly low: number;
  readonly close: number;
}

declare const seriesBrand: unique symbol;

export interface ChartCandlestickSeries<ID extends StableID = StableID> {
  readonly [seriesBrand]: true;
  /** Source candles ordered by x, with ties retaining the input order. */
  readonly candles: readonly ChartCandlestick<ID>[];
}

export interface ChartCandlestickProjectionInput {
  /** Inclusive window in the original x coordinates. */
  readonly xDomain: ChartNumericDomain;
  readonly xScale: ChartScale<number>;
  readonly yScale: ChartScale<number>;
  readonly maximumRepresentatives?: number;
}

export interface ChartCandlestickMark<ID extends StableID = StableID> {
  readonly datum: ChartCandlestick<ID>;
  /** Projected coordinates. The high value can map to a smaller y coordinate than the low value. */
  readonly x: number;
  readonly open: number;
  readonly high: number;
  readonly low: number;
  readonly close: number;
}

const admittedSeries = /* @__PURE__ */ new WeakSet<object>();

export function createCandlestickSeries<ID extends StableID>(input: readonly ChartCandlestick<ID>[]): ChartCandlestickSeries<ID> {
  return unwrap(tryCreateCandlestickSeries(input));
}

export function tryCreateCandlestickSeries<ID extends StableID>(input: readonly ChartCandlestick<ID>[]): ChartResult<ChartCandlestickSeries<ID>> {
  try {
    if (!Array.isArray(input)) return chartFail('construction', 'chart-model-invalid', 'Candlestick series requires an array of price records.');
    const count = input.length;
    if (!Number.isSafeInteger(count) || count < 0) return chartFail('construction', 'chart-model-invalid', 'Candlestick series length must be a non-negative safe integer.');
    if (count > DEFAULT_CHART_LIMITS.maxDatums) {
      return chartFail('resource-rejection', 'chart-datum-ceiling-exceeded', 'Candlestick series exceeds the datum ceiling.', { count, ceiling: DEFAULT_CHART_LIMITS.maxDatums });
    }
    const ids = new Set<StableID>();
    const candles: ChartCandlestick<ID>[] = [];
    let sorted = true;
    for (let index = 0; index < count; index += 1) {
      const source = input[index];
      if (source === undefined || source === null || typeof source !== 'object') {
        return chartFail('construction', 'chart-datum-invalid', 'Candlestick data must be a price record.', { index });
      }
      const { id, x, open, high, low, close } = source;
      const error = validateStableID(id, DEFAULT_CHART_LIMITS.maxIDCodeUnits);
      if (error !== null) return { ok: false, error };
      if (ids.has(id)) return chartFail('construction', 'chart-datum-duplicate', 'Candlestick IDs must be unique.', { id });
      if (!finite(x) || !finite(open) || !finite(high) || !finite(low) || !finite(close)
        || low > Math.min(open, close) || high < Math.max(open, close)) {
        return chartFail('construction', 'chart-datum-invalid', 'Candlestick prices must be finite, with open and close between low and high.', { id });
      }
      if (index > 0 && candles[index - 1]!.x > x) sorted = false;
      ids.add(id);
      candles.push(Object.freeze({ id, x, open, high, low, close }));
    }
    if (!sorted) candles.sort((left, right) => left.x - right.x);
    const series = Object.freeze({ candles: Object.freeze(candles) }) as ChartCandlestickSeries<ID>;
    admittedSeries.add(series);
    return chartOK(series);
  } catch {
    return chartFail('construction', 'chart-datum-invalid', 'Candlestick source data could not be read.');
  }
}

export function projectCandlesticks<ID extends StableID>(
  series: ChartCandlestickSeries<ID>,
  input: ChartCandlestickProjectionInput,
): readonly ChartCandlestickMark<ID>[] {
  return unwrap(tryProjectCandlesticks(series, input));
}

export function tryProjectCandlesticks<ID extends StableID>(
  series: ChartCandlestickSeries<ID>,
  input: ChartCandlestickProjectionInput,
): ChartResult<readonly ChartCandlestickMark<ID>[]> {
  if (!admittedSeries.has(series)) return chartFail('construction', 'chart-model-invalid', 'Candlestick series must be created by createCandlestickSeries.');
  try {
    const { xDomain, xScale, yScale, maximumRepresentatives = DEFAULT_MAXIMUM_CHART_REPRESENTATIVES } = input;
    const { minimum, maximum } = xDomain;
    if (!finite(minimum) || !finite(maximum) || minimum > maximum) {
      return chartFail('construction', 'chart-domain-invalid', 'Candlestick x domain must have finite ordered bounds.');
    }
    if (typeof xScale?.normalize !== 'function' || typeof yScale?.normalize !== 'function' || xScale.kind === 'categorical' || yScale.kind === 'categorical') {
      return chartFail('construction', 'chart-scale-invalid', 'Candlestick projection requires numeric scales.');
    }
    if (!Number.isSafeInteger(maximumRepresentatives) || maximumRepresentatives < 0 || maximumRepresentatives > MAXIMUM_CHART_REPRESENTATIVES) {
      return chartFail('resource-rejection', 'chart-projection-ceiling-exceeded', 'Candlestick projection ceiling is outside the supported range.', { ceiling: MAXIMUM_CHART_REPRESENTATIVES });
    }

    const { candles } = series;
    const start = boundary(candles, minimum, false);
    const end = boundary(candles, maximum, true);
    const count = end - start;
    if (count > maximumRepresentatives) {
      return chartFail('resource-rejection', 'chart-projection-ceiling-exceeded', 'Visible candles exceed the projection ceiling.', { count, ceiling: maximumRepresentatives });
    }
    const marks: ChartCandlestickMark<ID>[] = [];
    for (let index = start; index < end; index += 1) {
      const datum = candles[index]!;
      const x = xScale.normalize(datum.x);
      const open = yScale.normalize(datum.open);
      const high = yScale.normalize(datum.high);
      const low = yScale.normalize(datum.low);
      const close = yScale.normalize(datum.close);
      if (!finite(x) || !finite(open) || !finite(high) || !finite(low) || !finite(close)) {
        return chartFail('transition-rejection', 'chart-projection-invalid', 'Candlestick cannot be projected by the supplied scales.', { id: datum.id });
      }
      marks.push(Object.freeze({ datum, x, open, high, low, close }));
    }
    return chartOK(Object.freeze(marks));
  } catch {
    return chartFail('construction', 'chart-projection-invalid', 'Candlestick projection input could not be read.');
  }
}

function finite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function boundary(candles: readonly ChartCandlestick[], value: number, afterEqual: boolean): number {
  let low = 0;
  let high = candles.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    const x = candles[middle]!.x;
    if (x < value || (afterEqual && x === value)) low = middle + 1;
    else high = middle;
  }
  return low;
}

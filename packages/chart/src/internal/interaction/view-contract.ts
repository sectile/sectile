import type { ChartAxisView, ChartAxisViewWindow, ChartTrailingViewWindow, ChartViewState } from '../../contract.js';
import type { ChartScaleKind } from '../../scale.js';
import type { StableID } from '@sectile/core';

export function normalizeTrailingView(value: unknown, scale: ChartScaleKind): ChartTrailingViewWindow | null {
  if (value === null || typeof value !== 'object') return null;
  const input = value as Record<string, unknown>;
  if (input['kind'] === 'duration' && scale === 'temporal') {
    const milliseconds = input['milliseconds'] as number;
    if (Number.isFinite(milliseconds) && milliseconds > 0) {
      return Object.freeze({ kind: 'duration', milliseconds });
    }
  }
  if (input['kind'] === 'categories' && scale === 'categorical') {
    const count = input['count'] as number;
    if (Number.isSafeInteger(count) && count > 0) return Object.freeze({ kind: 'categories', count });
  }
  return null;
}

export function sameTrailingView(left: ChartTrailingViewWindow | undefined, right: ChartTrailingViewWindow | undefined): boolean {
  return left === right || (left !== undefined && right !== undefined && left.kind === right.kind && trailingSpan(left) === trailingSpan(right));
}

export function trailingSpan(window: ChartTrailingViewWindow): number {
  return window.kind === 'duration' ? window.milliseconds : window.count;
}

export function windowStart(window: ChartAxisViewWindow): number {
  return window.kind === 'continuous' ? window.minimum : window.start;
}

export function windowEnd(window: ChartAxisViewWindow): number {
  return window.kind === 'continuous' ? window.maximum : window.end;
}

export function sameWindow(left: ChartAxisViewWindow | undefined, right: ChartAxisViewWindow | undefined): boolean {
  return left === right || (left !== undefined && right !== undefined && left.kind === right.kind
    && windowStart(left) === windowStart(right) && windowEnd(left) === windowEnd(right));
}

export function sameAxisBase<ID extends StableID>(left: ChartAxisView<ID>, right: ChartAxisView<ID>): boolean {
  return left === right || (left.axisID === right.axisID && left.orientation === right.orientation && left.scale === right.scale
    && sameWindow(left.base, right.base) && sameWindow(left.initial ?? left.visible, right.initial ?? right.visible)
    && left.minimumSpan === right.minimumSpan && left.maximumSpan === right.maximumSpan && left.update === right.update
    && sameTrailingView(left.trailing, right.trailing) && sameViewIDs(left.categories, right.categories));
}

export function sameViewIDs(left: readonly StableID[] | undefined, right: readonly StableID[] | undefined): boolean {
  if (left === right) return true;
  if (left === undefined || right === undefined || left.length !== right.length) return false;
  for (let index = 0; index < left.length; index += 1) if (left[index] !== right[index]) return false;
  return true;
}

export function sameAxisView<ID extends StableID>(left: ChartAxisView<ID>, right: ChartAxisView<ID>): boolean {
  return left === right || (left.revision === right.revision && left.followingEnd === right.followingEnd
    && sameWindow(left.visible, right.visible) && sameAxisBase(left, right));
}

export function sameChartView<ID extends StableID>(left: ChartViewState<ID> | null, right: ChartViewState<ID> | null): boolean {
  return left?.revision === right?.revision && sameViewDomain(left, right, sameAxisView);
}

export function sameViewDomain<ID extends StableID>(
  left: ChartViewState<ID> | null,
  right: ChartViewState<ID> | null,
  compare: (left: ChartAxisView<ID>, right: ChartAxisView<ID>) => boolean = sameAxisBase,
): boolean {
  if (left === right) return true;
  if (left === null || right === null || left.axes.length !== right.axes.length) return false;
  for (let index = 0; index < left.axes.length; index += 1) {
    const a = left.axes[index];
    const b = right.axes[index];
    if (!a || !b || !compare(a, b)) return false;
  }
  return true;
}

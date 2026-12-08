import type { ChartTrailingViewWindow } from '../../contract.js';
import type { ChartScaleKind } from '../../scale.js';

export function normalizeTrailingView(value: unknown, scale: ChartScaleKind): ChartTrailingViewWindow | null {
  if (value === null || typeof value !== 'object' || !('kind' in value)) return null;
  if (value.kind === 'duration' && scale === 'temporal' && 'milliseconds' in value) {
    const milliseconds = value.milliseconds;
    if (typeof milliseconds === 'number' && Number.isFinite(milliseconds) && milliseconds > 0) {
      return Object.freeze({ kind: 'duration', milliseconds });
    }
  }
  if (value.kind === 'categories' && scale === 'categorical' && 'count' in value) {
    const count = value.count;
    if (typeof count === 'number' && Number.isSafeInteger(count) && count > 0) return Object.freeze({ kind: 'categories', count });
  }
  return null;
}

export function sameTrailingView(left: ChartTrailingViewWindow | undefined, right: ChartTrailingViewWindow | undefined): boolean {
  return left === right || (left?.kind === 'duration' && right?.kind === 'duration' && left.milliseconds === right.milliseconds)
    || (left?.kind === 'categories' && right?.kind === 'categories' && left.count === right.count);
}

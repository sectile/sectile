import { rectanglesIntersect } from '@sectile/core/geometry';
import type { VirtualInsets, VirtualMeasurementShrink, VirtualQueryInput, VirtualRect } from './layout.js';

interface PrefetchBounds {
  readonly prefetch?: { readonly baseBounds: VirtualRect; readonly maxItems: number };
}

/** Expansions are all-or-nothing so the reported render bounds stay complete. */
export function prepareVirtualPrefetch(input: PrefetchBounds): ((rect: VirtualRect, outsideBase?: boolean) => boolean) | undefined {
  const prefetch = input.prefetch;
  if (prefetch === undefined) return undefined;
  let extra = 0;
  return (rect, outsideBase) => (!outsideBase && rectanglesIntersect(rect, prefetch.baseBounds)) || ++extra <= prefetch.maxItems;
}

export function largestMeasurementShrink(
  current: VirtualMeasurementShrink | undefined, previous: number, measured: number,
): VirtualMeasurementShrink | undefined {
  if (previous <= 0 || measured < 0 || previous < 2 * measured) return current;
  const sample = measured || 1;
  if (current !== undefined && previous / sample <= current.previous / current.measured) return current;
  return { previous, measured: sample };
}

const repairItemBudget = 128;

/** A contraction can expose a run of still-estimated items after the anchor.
 * Reserve them through the ordinary speculative-work gate. */
export function measurementPrefetch(
  repair: VirtualQueryInput['measurementRepair'],
  viewport: VirtualRect, overscan: VirtualInsets, rows: number, columns: number,
): VirtualQueryInput['prefetch'] {
  const right = measurementLead(repair?.x, viewport.x, viewport.width, overscan.right, rows);
  const bottom = measurementLead(repair?.y, viewport.y, viewport.height, overscan.bottom, columns);
  return right === 0 && bottom === 0 ? undefined : { overscan: { right, bottom }, maxItems: repairItemBudget };
}

function measurementLead(
  sample: VirtualMeasurementShrink | undefined, start: number, viewport: number, overscan: number, crossTracks: number,
): number {
  if (sample === undefined || viewport <= 0 || crossTracks <= 0
    || !Number.isFinite(sample.previous) || !Number.isFinite(sample.measured) || sample.measured <= 0) return 0;
  const count = Math.min(64, Math.floor(repairItemBudget / crossTracks), Math.ceil(viewport / sample.measured) + 2);
  const lead = count * sample.previous - viewport;
  return lead > overscan && Number.isFinite(start + viewport + lead) ? lead : 0;
}

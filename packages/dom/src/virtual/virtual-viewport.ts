import type { VirtualInsets, VirtualQueryInput, VirtualRect } from '@sectile/virtual/layout';
import { createVirtualSurfaceFrame } from '@sectile/virtual/surface';

export function normalizeViewportInsets(
  viewportInsets: number | Partial<VirtualInsets> | undefined,
): VirtualInsets {
  return createVirtualSurfaceFrame({
    ...(viewportInsets === undefined ? {} : { viewportInsets }),
  }).viewportInsets;
}

export function sameRect(left: VirtualRect, right: VirtualRect): boolean {
  return left.x === right.x
    && left.y === right.y
    && left.width === right.width
    && left.height === right.height;
}

export function sameInsets(left: VirtualInsets, right: VirtualInsets): boolean {
  return left.top === right.top
    && left.right === right.right
    && left.bottom === right.bottom
    && left.left === right.left;
}

export function sameOverscan(
  left: number | Partial<VirtualInsets> | undefined,
  right: number | Partial<VirtualInsets> | undefined,
): boolean {
  if (Object.is(left, right)) return true;
  return overscanSide(left, 'top') === overscanSide(right, 'top')
    && overscanSide(left, 'right') === overscanSide(right, 'right')
    && overscanSide(left, 'bottom') === overscanSide(right, 'bottom')
    && overscanSide(left, 'left') === overscanSide(right, 'left');
}

export function scrollPrefetch(
  previous: VirtualRect,
  current: VirtualRect,
  overscan: number | Partial<VirtualInsets> | undefined,
): VirtualQueryInput['prefetch'] {
  if (current.width === 0 || current.height === 0 || overscan === undefined || overscan === 0) return undefined;
  // A thumb jump already points at its destination.
  if (isScrollJump(previous, current)) return undefined;
  const dx = current.x - previous.x;
  const dy = current.y - previous.y;
  const horizontalLimit = 8 * current.width;
  const verticalLimit = 8 * current.height;
  const horizontalSide = dx < 0 ? 'left' : 'right';
  const verticalSide = dy < 0 ? 'top' : 'bottom';
  const baseX = overscanSide(overscan, horizontalSide);
  const baseY = overscanSide(overscan, verticalSide);
  const leadX = Math.min(2 * Math.abs(dx), horizontalLimit);
  const leadY = Math.min(2 * Math.abs(dy), verticalLimit);
  const growX = baseX > 0 && leadX > baseX;
  const growY = baseY > 0 && leadY > baseY;
  return growX || growY ? { overscan: {
    ...(growX ? { [horizontalSide]: leadX } : {}),
    ...(growY ? { [verticalSide]: leadY } : {}),
  }, maxItems: 128 } : undefined;
}

export function isScrollJump(previous: VirtualRect, current: VirtualRect): boolean {
  return current.width > 0 && current.height > 0
    && (Math.abs(current.x - previous.x) > 8 * current.width || Math.abs(current.y - previous.y) > 8 * current.height);
}

function overscanSide(
  overscan: number | Partial<VirtualInsets> | undefined,
  side: keyof VirtualInsets,
): number {
  if (typeof overscan === 'number') return overscan;
  return overscan?.[side] ?? 0;
}

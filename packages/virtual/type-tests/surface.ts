import type { VirtualPoint, VirtualQueryInput, VirtualRect } from '@sectile/virtual/layout';
import { createLinearLayout, linearLayoutStrategy } from '@sectile/virtual/linear-layout';
import { createSequence } from '@sectile/core/sequence';
import { createUniformExtentIndex } from '@sectile/virtual/extent-index';
import {
  createVirtualSurfaceFrame,
  surfaceFrameScrollDelta,
  toScrollportPoint,
  toVirtualViewport,
  type VirtualSurfaceFrame,
  type VirtualSurfaceFrameInput,
} from '@sectile/virtual/surface';

const input = {
  origin: { y: 120 },
  viewportInsets: { top: 16, left: 8 },
} satisfies VirtualSurfaceFrameInput;

const frame = createVirtualSurfaceFrame(input);
frame satisfies VirtualSurfaceFrame;
frame.origin satisfies VirtualPoint;

toVirtualViewport(
  { x: 0, y: 40, width: 320, height: 240 },
  frame,
) satisfies VirtualRect;

toScrollportPoint({ x: 10, y: 20 }, frame) satisfies VirtualPoint;
surfaceFrameScrollDelta(frame, createVirtualSurfaceFrame()) satisfies VirtualPoint;

const query = {
  viewport: { x: 0, y: 48, width: 320, height: 240 },
  overscan: 48,
  prefetch: { overscan: { bottom: 144 }, maxItems: 32 },
  measurementRepair: { y: { previous: 450, measured: 20 } },
} satisfies VirtualQueryInput;
const state = createLinearLayout(createSequence([1, 2]), createUniformExtentIndex(2, { kind: 'exact', value: 48 }));
linearLayoutStrategy.tryQuery(state, query);
linearLayoutStrategy.tryAnchor?.(state, query.viewport);

// @ts-expect-error Surface frame values are immutable.
frame.origin.x = 1;

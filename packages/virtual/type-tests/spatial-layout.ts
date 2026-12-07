import { createSequence, type Sequence } from '@sectile/core/sequence';
import { createUniformExtentIndex } from '@sectile/virtual/extent-index';
import { createMasonryLayout, restoreMasonryLayout, snapshotMasonryLayout } from '@sectile/virtual/masonry-layout';
import {
  createSpatialLayout,
  type SpatialItem,
  type SpatialLayoutInput,
} from '@sectile/virtual/spatial-layout';

const items = [
  { id: 'alpha', rect: { x: 0, y: 0, width: 10, height: 10 } },
  { id: 'beta', rect: { x: 20, y: 0, width: 10, height: 10 } },
] as const satisfies readonly SpatialItem<'alpha' | 'beta'>[];
const domain = createSequence(items.map(({ id }) => id));
const input = {
  maxItems: 2,
  domain,
} satisfies SpatialLayoutInput<'alpha' | 'beta'>;
const state = createSpatialLayout(items, input);

state.domain satisfies Sequence<'alpha' | 'beta'>;

const unrelatedDomain = createSequence<'gamma'>(['gamma'] as const);
// @ts-expect-error A prepared domain must use the same identity type as the spatial items.
createSpatialLayout<'alpha' | 'beta'>(items, { domain: unrelatedDomain });

const extents = createUniformExtentIndex(2, { kind: 'estimated', value: 32 });
const legacy = createMasonryLayout(domain, extents, { laneCount: 2, laneExtent: 75 });
snapshotMasonryLayout(legacy).schemaVersion satisfies 1;
const stable = createMasonryLayout(domain, extents, { laneCount: 2, laneExtent: 75, measurementPolicy: 'preserve-lanes' });
const stableSnapshot = snapshotMasonryLayout(stable);
stableSnapshot.schemaVersion satisfies 2;
restoreMasonryLayout(stableSnapshot).measurementPolicy satisfies 'preserve-lanes';

import { VirtualSpatial, type VirtualSpatialPublicProps } from "@sectile/vue/virtual/spatial";
import { VirtualizerRoot } from "@sectile/vue/virtual/core";
import type { StableID } from "@sectile/core";
import { withForwardedComponentEvents, type ComponentWithEventListeners } from "../../component-events";
import { virtualEventRoutes, type VirtualEventListeners, type VirtualEventProps, type VirtualEvents } from "./virtual-events";
import type { ExtentIndex } from "@sectile/virtual/extent-index";
import { createDenseTrackGridLayout as createSectileDenseTrackGridLayout, type TrackGridLayoutInput } from "@sectile/virtual/track-grid-layout";

export { UIVirtualList, UIVirtualGrid, UIVirtualMasonry } from "./collection-props";
type SpatialProps<Value, ID extends StableID> = VirtualEventProps<VirtualSpatialPublicProps<Value, ID>>;
type Spatial = new <Value = unknown, ID extends StableID = StableID>(props: SpatialProps<Value, ID>) =>
  Omit<InstanceType<typeof VirtualSpatial<Value, ID>>, "$props"> & { $props: SpatialProps<Value, ID> };
export const UIVirtualSpatial = withForwardedComponentEvents(VirtualSpatial, virtualEventRoutes, [
  "scrollport", "surface", "state", "plan", "phase", "scrollToID", "refresh", "flush",
]) as unknown as Spatial;

type VirtualizerEvents = VirtualEvents<InstanceType<typeof VirtualizerRoot>["$props"]>;
type Virtualizer = ComponentWithEventListeners<typeof VirtualizerRoot, VirtualEventListeners, VirtualizerEvents>;
export const UIVirtualizer: Virtualizer = withForwardedComponentEvents<
  typeof VirtualizerRoot, VirtualEventListeners, VirtualizerEvents
>(VirtualizerRoot, virtualEventRoutes, [
  "state", "plan", "placements", "scrollTo", "measure", "mutate", "refresh", "flush", "scrollport", "surface",
]);

export {
  VirtualizerSurface as UIVirtualizerSurface,
  VirtualizerItem as UIVirtualizerItem,
  VirtualizerHeader as UIVirtualizerHeader,
  VirtualizerFooter as UIVirtualizerFooter,
  useVirtualizer,
} from "@sectile/vue/virtual/core";
export { createUniformExtentIndex } from "@sectile/virtual/extent-index";
export { trackGridLayoutStrategy } from "@sectile/virtual/track-grid-layout";

export interface DenseTrackGridLayoutOptions<ID extends StableID> extends TrackGridLayoutInput {
  readonly rows: ExtentIndex;
  readonly columns: ExtentIndex;
  readonly ids: readonly ID[];
}

export function createDenseTrackGridLayout<ID extends StableID>({ rows, columns, ids, ...layout }: DenseTrackGridLayoutOptions<ID>) {
  return createSectileDenseTrackGridLayout(rows, columns, ids, layout);
}

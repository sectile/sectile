import { VirtualSpatial, type VirtualSpatialComponent } from "@sectile/vue/virtual/spatial";
import type { StableID } from "@sectile/core";
import type { ExtentIndex } from "@sectile/virtual/extent-index";
import { createDenseTrackGridLayout as createSectileDenseTrackGridLayout, type TrackGridLayoutInput } from "@sectile/virtual/track-grid-layout";

export { UIVirtualList, UIVirtualGrid, UIVirtualMasonry } from "./collection-props";
export const UIVirtualSpatial: VirtualSpatialComponent = VirtualSpatial;

export {
  VirtualizerRoot as UIVirtualizer,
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

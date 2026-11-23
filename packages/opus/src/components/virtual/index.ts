import { VirtualSpatial, type VirtualSpatialComponent } from "@sectile/vue/virtual/spatial";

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
export { createDenseTrackGridLayout, trackGridLayoutStrategy } from "@sectile/virtual/track-grid-layout";

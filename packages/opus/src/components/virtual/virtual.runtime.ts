import { VirtualSpatial, type VirtualSpatialItemRequirement, type VirtualSpatialPublicProps } from '@sectile/vue/virtual/spatial'
import { VirtualizerRoot } from '@sectile/vue/virtual/core'
import type { StableID } from '@sectile/core'
import type { VirtualCollectionItemID } from '@sectile/virtual/collection'
import type { ExtentIndex } from '@sectile/virtual/extent-index'
import { createDenseTrackGridLayout as createSectileDenseTrackGridLayout, type TrackGridLayoutInput } from '@sectile/virtual/track-grid-layout'

export { UIVirtualList, UIVirtualGrid, UIVirtualMasonry } from './virtual.components'
type SpatialProps<Value, ID extends StableID> = VirtualSpatialPublicProps<Value, ID> & VirtualSpatialItemRequirement<Value, ID>
type Spatial = new <Value = unknown, ID extends StableID = VirtualCollectionItemID<Value>>(props: SpatialProps<Value, ID>) =>
  Omit<InstanceType<typeof VirtualSpatial<Value, ID>>, '$props'> & { $props: SpatialProps<Value, ID> }
// The roots project named scrollport regions and forward their events unchanged.
export const UIVirtualSpatial = VirtualSpatial as unknown as Spatial

export const UIVirtualizer: typeof VirtualizerRoot = VirtualizerRoot

export { useTabularVirtual, type TabularVirtual, type UseTabularVirtualOptions } from '@sectile/vue/virtual/tabular'

export {
  VirtualizerSurface as UIVirtualizerSurface,
  VirtualizerItem as UIVirtualizerItem,
  VirtualizerHeader as UIVirtualizerHeader,
  VirtualizerFooter as UIVirtualizerFooter,
  useVirtualizer,
} from '@sectile/vue/virtual/core'
export { createUniformExtentIndex } from '@sectile/virtual/extent-index'
export { trackGridLayoutStrategy } from '@sectile/virtual/track-grid-layout'

export interface DenseTrackGridLayoutOptions<ID extends StableID> extends TrackGridLayoutInput {
  readonly rows: ExtentIndex
  readonly columns: ExtentIndex
  readonly ids: readonly ID[]
}

export function createDenseTrackGridLayout<ID extends StableID>({ rows, columns, ids, ...layout }: DenseTrackGridLayoutOptions<ID>) {
  return createSectileDenseTrackGridLayout(rows, columns, ids, layout)
}

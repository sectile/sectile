import type { StableID } from '@sectile/core'
import { VirtualList, type VirtualCollectionIDRequirement, type VirtualListPublicProps } from '@sectile/vue/virtual/list'
import { VirtualGrid, type VirtualGridPublicProps } from '@sectile/vue/virtual/grid'
import { VirtualMasonry, type VirtualMasonryPublicProps } from '@sectile/vue/virtual/masonry'
import type { VirtualCollectionItemID, VirtualLanePolicy, VirtualSizePolicy } from '@sectile/virtual/collection'
import { computed, defineComponent, h, type Component, type PropType } from 'vue'
import { forwardExposed } from '../shared/exposed-members'

type Estimate<Value> = Extract<VirtualSizePolicy<Value>, { kind: 'estimated' }>['estimate']
type SizeProps<Value> =
  | { itemSize?: number; estimateItemSize?: never }
  | { itemSize?: never; estimateItemSize: Estimate<Value> }
type LaneProps =
  | { lanes?: number; minLaneSize?: never; maxLanes?: never; laneGap?: number }
  | { lanes?: never; minLaneSize: number; maxLanes: number; laneGap?: number }

type ListProps<Value, ID extends StableID> = Omit<VirtualListPublicProps<Value, ID>, 'sizePolicy'> & SizeProps<Value>
  & VirtualCollectionIDRequirement<Value, ID>
type GridProps<Value, ID extends StableID> = Omit<VirtualGridPublicProps<Value, ID>, 'sizePolicy' | 'lanePolicy'> & SizeProps<Value> & LaneProps
  & VirtualCollectionIDRequirement<Value, ID>
type MasonryProps<Value, ID extends StableID> = Omit<VirtualMasonryPublicProps<Value, ID>, 'sizePolicy' | 'lanePolicy' | 'placementPolicy'> & SizeProps<Value> & LaneProps & {
  placement?: 'shortest' | 'round-robin'
} & VirtualCollectionIDRequirement<Value, ID>

type List = new <Value = unknown, ID extends StableID = VirtualCollectionItemID<Value>>(props: ListProps<Value, ID>) =>
  Omit<InstanceType<typeof VirtualList<Value, ID>>, '$props'> & { $props: ListProps<Value, ID> }
type Grid = new <Value = unknown, ID extends StableID = VirtualCollectionItemID<Value>>(props: GridProps<Value, ID>) =>
  Omit<InstanceType<typeof VirtualGrid<Value, ID>>, '$props'> & { $props: GridProps<Value, ID> }
type Masonry = new <Value = unknown, ID extends StableID = VirtualCollectionItemID<Value>>(props: MasonryProps<Value, ID>) =>
  Omit<InstanceType<typeof VirtualMasonry<Value, ID>>, '$props'> & { $props: MasonryProps<Value, ID> }

function withCollectionProps(root: Component, hasLanes: boolean, masonry = false) {
  return defineComponent({
    inheritAttrs: false,
    props: {
      itemSize: Number,
      estimateItemSize: Function as PropType<Estimate<unknown>>,
      lanes: Number,
      minLaneSize: Number,
      maxLanes: Number,
      laneGap: Number,
      placement: String as PropType<MasonryProps<unknown, StableID>['placement']>,
    },
    setup(props, { attrs, slots, expose }) {
      const instance = forwardExposed(expose, [
        'scrollport', 'surface', 'state', 'plan', 'phase', 'scrollToID', 'refresh', 'flush', ...(masonry ? ['repack'] : []),
      ])
      const sizePolicy = computed<VirtualSizePolicy<unknown>>(() => {
        if (props.itemSize !== undefined) return { kind: 'fixed', extent: props.itemSize }
        if (props.estimateItemSize) return { kind: 'estimated', estimate: props.estimateItemSize }
        return { kind: 'measured' }
      })
      const lanePolicy = computed<VirtualLanePolicy>(() => {
        const gap = props.laneGap === undefined ? {} : { gap: props.laneGap }
        if (props.minLaneSize !== undefined && props.maxLanes !== undefined) {
          return { kind: 'responsive', minExtent: props.minLaneSize, maxCount: props.maxLanes, ...gap }
        }
        return { kind: 'fixed', count: props.lanes ?? 1, ...gap }
      })
      return () => {
        const { sizePolicy: _size, 'size-policy': _sizeKebab, lanePolicy: _lane, 'lane-policy': _laneKebab,
          placementPolicy: _placement, 'placement-policy': _placementKebab, ...bindings } = attrs
        // The frame keeps the lane gap between its edge and the outer items as well.
        const edge = hasLanes && props.laneGap !== undefined ? { '--opus-virtual-edge': `${props.laneGap}px` } : undefined
        return h(root, {
          // The root's planChange, stateChange and error events reach the author unchanged.
          ...bindings, ...(edge ? { style: [bindings.style, edge] } : {}), sizePolicy: sizePolicy.value,
          ...(hasLanes ? { lanePolicy: lanePolicy.value } : {}),
          ...(masonry ? { placementPolicy: props.placement } : {}),
          ref: instance,
        }, slots)
      }
    },
  })
}

export const UIVirtualList = withCollectionProps(VirtualList, false) as unknown as List
export const UIVirtualGrid = withCollectionProps(VirtualGrid, true) as unknown as Grid
export const UIVirtualMasonry = withCollectionProps(VirtualMasonry, true, true) as unknown as Masonry

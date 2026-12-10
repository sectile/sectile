import type { StableID } from '@sectile/core'
import { VirtualList, type VirtualListPublicProps } from '@sectile/vue/virtual/list'
import { VirtualGrid, type VirtualGridPublicProps } from '@sectile/vue/virtual/grid'
import { VirtualMasonry, type VirtualMasonryPublicProps } from '@sectile/vue/virtual/masonry'
import type { VirtualLanePolicy, VirtualSizePolicy } from '@sectile/virtual/collection'
import { computed, defineComponent, h, shallowRef, type Component, type PropType } from 'vue'
import type { TransitionHandler } from '../../component-transitions'
import { bindVirtualTransitions, namedVirtualScrollport, type RuntimeVirtualTransitions, type VirtualTransitionProps } from './virtual.events'

type Estimate<Value> = Extract<VirtualSizePolicy<Value>, { kind: 'estimated' }>['estimate']
type SizeProps<Value> =
  | { itemSize?: number; estimateItemSize?: never }
  | { itemSize?: never; estimateItemSize: Estimate<Value> }
type LaneProps =
  | { lanes?: number; minLaneSize?: never; maxLanes?: never; laneGap?: number }
  | { lanes?: never; minLaneSize: number; maxLanes: number; laneGap?: number }

type ListProps<Value, ID extends StableID> = Omit<VirtualTransitionProps<VirtualListPublicProps<Value, ID>>, 'sizePolicy'> & SizeProps<Value>
type GridProps<Value, ID extends StableID> = Omit<VirtualTransitionProps<VirtualGridPublicProps<Value, ID>>, 'sizePolicy' | 'lanePolicy'> & SizeProps<Value> & LaneProps
type MasonryProps<Value, ID extends StableID> = Omit<VirtualTransitionProps<VirtualMasonryPublicProps<Value, ID>>, 'sizePolicy' | 'lanePolicy' | 'placementPolicy'> & SizeProps<Value> & LaneProps & {
  placement?: 'shortest' | 'round-robin'
}

type List = new <Value = unknown, ID extends StableID = StableID>(props: ListProps<Value, ID>) =>
  Omit<InstanceType<typeof VirtualList<Value, ID>>, '$props' | '$emit'> & { $props: ListProps<Value, ID> }
type Grid = new <Value = unknown, ID extends StableID = StableID>(props: GridProps<Value, ID>) =>
  Omit<InstanceType<typeof VirtualGrid<Value, ID>>, '$props' | '$emit'> & { $props: GridProps<Value, ID> }
type Masonry = new <Value = unknown, ID extends StableID = StableID>(props: MasonryProps<Value, ID>) =>
  Omit<InstanceType<typeof VirtualMasonry<Value, ID>>, '$props' | '$emit'> & { $props: MasonryProps<Value, ID> }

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
      transition: Function as PropType<TransitionHandler<RuntimeVirtualTransitions>>,
    },
    setup(props, { attrs, slots, expose }) {
      const forward = bindVirtualTransitions(() => props.transition)
      const instance = shallowRef<Record<string, unknown>>()
      const exposed = {}
      const exposedKeys = ['scrollport', 'surface', 'state', 'plan', 'phase', 'scrollToID', 'refresh', 'flush']
      if (masonry) exposedKeys.push('repack')
      for (const key of exposedKeys) {
        Object.defineProperty(exposed, key, { enumerable: true, get: () => instance.value?.[key] })
      }
      expose(exposed)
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
        return h(root, {
          ...forward(bindings), ...namedVirtualScrollport(bindings), sizePolicy: sizePolicy.value,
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

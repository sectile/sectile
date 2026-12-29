import type { StableID } from '@sectile/core'
import type { ShallowRef } from 'vue'
import type { VirtualSizePolicy, VirtualLanePolicy } from '@sectile/virtual/collection'
import type { VirtualLayoutPlan, VirtualScrollport } from '@sectile/dom/virtual'
import { VirtualList } from '@sectile/vue/virtual/list'
import { VirtualGrid } from '@sectile/vue/virtual/grid'
import { VirtualMasonry } from '@sectile/vue/virtual/masonry'
import { VirtualSpatial } from '@sectile/vue/virtual/spatial'
import type {
  VirtualCollectionExpose,
  VirtualCollectionItemSlotProps,
  VirtualCollectionLanePolicyProps,
  VirtualCollectionPhase,
  VirtualCollectionSizePolicyProps,
  VirtualListExpose,
  VirtualListPublicProps,
  VirtualListSlotProps,
} from '@sectile/vue/virtual/list'
import type {
  VirtualGridPublicProps,
  VirtualGridSlotProps,
} from '@sectile/vue/virtual/grid'
import type {
  VirtualMasonryPublicProps,
  VirtualMasonrySlotProps,
} from '@sectile/vue/virtual/masonry'
import type {
  VirtualSpatialPublicProps,
  VirtualSpatialSizeOwnership,
  VirtualSpatialSlotProps,
} from '@sectile/vue/virtual/spatial'

type NumberValue = Readonly<{ id: number; label: string }>
type StringValue = Readonly<{ id: string; label: string }>

declare const numberItems: readonly NumberValue[]
declare const stringItems: readonly StringValue[]
declare const elementScrollport: HTMLElement
declare const documentScrollport: Document
declare const browserWindow: Window

const numberList: VirtualListPublicProps<NumberValue, number> = {
  items: numberItems,
  getId:(value) => value.id,
  sizePolicy: { kind: 'fixed', extent: 24 },
  scrollport: 'document',
}
numberList.getId?.(numberItems[0]!) satisfies number | undefined
numberList.sizePolicy satisfies VirtualSizePolicy<NumberValue>

const stringList: VirtualListPublicProps<StringValue, string> = {
  items: stringItems,
  getId:(value) => value.id,
  sizePolicy: { kind: 'estimated', estimate: 24 },
  deferInitialLayout: true,
}
stringList.getId?.(stringItems[0]!) satisfies string | undefined
stringList.sizePolicy satisfies VirtualSizePolicy<StringValue>

const measuredList: VirtualListPublicProps<NumberValue, number> = {
  items: numberItems,
  getId:(value) => value.id,
  sizePolicy: { kind: 'measured' },
}
void measuredList

const numberGrid: VirtualGridPublicProps<NumberValue, number> = {
  items: numberItems,
  getId:(value) => value.id,
  sizePolicy: { kind: 'fixed', extent: 24 },
  lanePolicy: { kind: 'fixed', count: 2 },
  deferInitialLayout: true,
  scrollport: elementScrollport,
}
void numberGrid

const numberMasonry: VirtualMasonryPublicProps<NumberValue, number> = {
  items: numberItems,
  getId:(value) => value.id,
  sizePolicy: { kind: 'estimated', estimate: 24 },
  lanePolicy: { kind: 'fixed', count: 2 },
  scrollport: documentScrollport,
}
numberMasonry.sizePolicy satisfies VirtualSizePolicy<NumberValue>
numberMasonry.lanePolicy satisfies VirtualLanePolicy

const numberSpatial: VirtualSpatialPublicProps<NumberValue, number> = {
  items: numberItems,
  getId:(value) => value.id,
  getRect: (_value, index) => ({ x: 0, y: index * 20, width: 20, height: 20 }),
  sizeOwnership: 'declared',
  deferInitialLayout: true,
  scrollport: null,
}
numberSpatial.sizeOwnership satisfies VirtualSpatialSizeOwnership | undefined

const fixed = { kind: 'fixed', extent: 24 } as const
const lanes = { kind: 'fixed', count: 2 } as const
declare const texts: readonly ('left' | 'right')[]
declare const nameless: readonly Readonly<{ label: string }>[]
declare const nodes: readonly Readonly<{ id: 'a' | 'b'; x: number; y: number; width: number; height: number; label: string }>[]

// Items with an `id`, and items that are IDs, need no function; the IDs keep their type.
new VirtualList({ items: numberItems, sizePolicy: fixed }).scrollToID(1)
new VirtualList({ items: texts, sizePolicy: fixed }).scrollToID('left')
new VirtualGrid({ items: stringItems, sizePolicy: fixed, lanePolicy: lanes }).scrollToID('a')
new VirtualMasonry({ items: stringItems, sizePolicy: fixed, lanePolicy: lanes }).scrollToID('a')
new VirtualSpatial({ items: nodes }).scrollToID('b')
// @ts-expect-error The IDs of the items are texts.
new VirtualList({ items: texts, sizePolicy: fixed }).scrollToID(1)
// @ts-expect-error The IDs of the items are the ones that they carry.
new VirtualSpatial({ items: nodes }).scrollToID('c')

// The function decides over the `id`, and its item is typed without an annotation.
new VirtualList({ items: numberItems, getId: item => item.label, sizePolicy: fixed })
new VirtualList({ items: nameless, getId: item => item.label, sizePolicy: fixed })
// @ts-expect-error Items without an ID need the function.
new VirtualList({ items: nameless, sizePolicy: fixed })
// @ts-expect-error Items without an ID need the function.
new VirtualGrid({ items: nameless, sizePolicy: fixed, lanePolicy: lanes })
// @ts-expect-error Items without an ID need the function.
new VirtualMasonry({ items: nameless, sizePolicy: fixed, lanePolicy: lanes })
// @ts-expect-error Items without a rectangle need the function that gives it.
new VirtualSpatial({ items: numberItems })
new VirtualSpatial({ items: numberItems, getRect: (item, index) => ({ x: item.id, y: index * 20, width: 20, height: 20 }) })
// @ts-expect-error A rectangle is not an ID.
new VirtualSpatial({ items: [{ x: 0, y: 0, width: 10, height: 10 }] })

'root' satisfies VirtualListPublicProps<NumberValue, number>['scrollport']
'document' satisfies VirtualGridPublicProps<NumberValue, number>['scrollport']
elementScrollport satisfies VirtualMasonryPublicProps<NumberValue, number>['scrollport']
documentScrollport satisfies VirtualSpatialPublicProps<NumberValue, number>['scrollport']
null satisfies VirtualListPublicProps<NumberValue, number>['scrollport']
// @ts-expect-error Window is not a supported physical scrollport target.
browserWindow satisfies VirtualGridPublicProps<NumberValue, number>['scrollport']

declare const commonSlot: VirtualCollectionItemSlotProps<NumberValue, number>
commonSlot.id satisfies number

declare const listSlot: VirtualListSlotProps<NumberValue, number>
listSlot.id satisfies number

declare const gridSlot: VirtualGridSlotProps<NumberValue, number>
gridSlot.id satisfies number

declare const masonrySlot: VirtualMasonrySlotProps<NumberValue, number>
masonrySlot.id satisfies number

declare const spatialSlot: VirtualSpatialSlotProps<NumberValue, number>
spatialSlot.id satisfies number

declare const commonExpose: VirtualCollectionExpose<object, StableID>
commonExpose.scrollport satisfies ShallowRef<VirtualScrollport | null | undefined>
commonExpose.surface satisfies ShallowRef<HTMLElement | null | undefined>
commonExpose.plan satisfies VirtualLayoutPlan<StableID> | null
commonExpose.phase satisfies VirtualCollectionPhase
commonExpose.scrollToID(1)
commonExpose.scrollToID('one')

declare const listExpose: VirtualListExpose<number>
listExpose.scrollToID(1)
listExpose.plan satisfies VirtualLayoutPlan<number> | null

const fixedSize: VirtualSizePolicy<NumberValue> = { kind: 'fixed', extent: 24 }
const responsiveLanes: VirtualLanePolicy = {
  kind: 'responsive',
  minExtent: 160,
  maxCount: 6,
}
const sizePolicyProps: VirtualCollectionSizePolicyProps<NumberValue> = {
  sizePolicy: fixedSize,
}
const lanePolicyProps: VirtualCollectionLanePolicyProps = {
  lanePolicy: responsiveLanes,
}
void sizePolicyProps
void lanePolicyProps

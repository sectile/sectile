---
title: Vue connection
description: Virtualize lists, responsive grids, masonry cards, and spatial surfaces with root, page, or external scrolling.
---

# Vue connection

The declarative Virtual components accept an item collection whose items have a stable ID, and an explicit sizing policy. `VirtualList`, `VirtualGrid`, `VirtualMasonry`, and `VirtualSpatial` can use their rendered root, the owning document, or an external element/document as the physical scrollport while keeping layout coordinates local to the Virtual surface.

## Install

```sh
pnpm add vue @sectile/vue @sectile/virtual
```

## List with root-owned scrolling

Omit `scrollport` or set it to `'root'` for root-owned scrolling. `VirtualList`, `VirtualGrid`, `VirtualMasonry`, and `VirtualSpatial` supply `overflow: auto` in this mode. Give the root a bounded size to establish its viewport. Your `style` overrides take precedence; Sectile does not supply viewport dimensions or visual styling.

```vue
<script setup lang="ts">
import { VirtualList } from '@sectile/vue/virtual/list'

const rows = Array.from({ length: 50_000 }, (_, index) => ({
  id: `row-${index}`,
  text: `Row ${index + 1}`,
}))
</script>

<template>
  <VirtualList
    :items="rows"
    :size-policy="{ kind: 'estimated', estimate: 40 }"
    class="list"
  >
    <template #item="{ value: row }">
      <p>{{ row.text }}</p>
    </template>
    <template #empty>No rows</template>
  </VirtualList>
</template>

<style scoped>
.list { height: 24rem; }
</style>
```

`sizePolicy` makes main-axis size ownership explicit. Use `{ kind: 'fixed', extent }` when every item has the same exact size, `{ kind: 'estimated', estimate }` when mounted elements should refine an initial estimate, or `{ kind: 'measured' }` when the first rendered sample must establish the initial estimate. Measured bootstrap uses the effective projected viewport, regardless of which scrollport is selected.

`VirtualGrid` and `VirtualMasonry` accept `sizePolicy` changes while mounted. They preserve the current scroll anchor across an accepted change. Changing the estimate preserves valid measurements at the current item width. Entering measured mode keeps the current layout visible while fresh samples determine the estimate. Invalid policies emit `error` and keep the current layout and sizing active. Choose the `VirtualList` size policy at construction and remount to change it.

## Use page scrolling

Set `scrollport="document"` when the collection should participate in ordinary page flow instead of creating a nested scroll container.

```vue
<VirtualMasonry
  scrollport="document"
  :items="cards"
  :size-policy="{ kind: 'measured' }"
  :lane-policy="{ kind: 'responsive', minExtent: 180, maxCount: 4, gap: 12 }"
  :viewport-insets="{ top: 64 }"
>
  <template #item="{ value: card }">
    <article>{{ card.title }}</article>
  </template>
</VirtualMasonry>
```

Here `viewportInsets.top` accounts for a 64 px fixed or sticky page header. Sectile does not discover that occlusion from CSS. None of the four components inject root overflow in document, external-element, or explicit `null` mode.

The selected document's own browser realm is used. Page-level virtualization therefore works with an iframe-owned `Document` through the same low-level host contract.

When `initialViewport` is omitted or too narrow for the lane gaps, Masonry renders its root and surface while it measures the scrollport. Once the viewport is wide enough, Masonry initializes the layout and renders any samples needed for `sizePolicy`. If the viewport later becomes too narrow, Masonry keeps the last usable lane geometry until the width recovers.

## Use an external element

Pass an element when scrolling is owned by a container outside the Virtual component root.

```vue
<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { VirtualList } from '@sectile/vue/virtual/list'

const panel = useTemplateRef<HTMLElement>('panel')
</script>

<template>
  <section ref="panel" class="panel">
    <VirtualList
      :scrollport="panel"
      :items="rows"
      :size-policy="{ kind: 'fixed', extent: 40 }"
    >
      <template #item="{ value: row }">{{ row.text }}</template>
    </VirtualList>
  </section>
</template>

<style scoped>
.panel { height: 24rem; overflow: auto; }
</style>
```

The accepted target forms are `'root'`, `'document'`, `HTMLElement`, `Document`, and `null`. Explicit `null` means no physical target is connected; it does not fall back to root mode. Changed items are still laid out and rendered for the last viewport, or for `initialViewport` before the first connection. Omitting the prop keeps the default `'root'` behavior.

## Declarative components

| Component | Surface | Layout-specific input |
| --- | --- | --- |
| `VirtualList` | Vertical or horizontal list | `sizePolicy`, `axis`, `gap` |
| `VirtualGrid` | Dense vertically flowing grid | `sizePolicy`, `lanePolicy`, `rowGap` |
| `VirtualMasonry` | Variable-height masonry cards | `sizePolicy`, `lanePolicy`, `itemGap`, `placementPolicy`, `measurementPolicy` |
| `VirtualSpatial` | Application-positioned canvas | `getRect`, `getZIndex`, `sizeOwnership` |

Grid and Masonry accept either a fixed lane policy such as `{ kind: 'fixed', count: 4, gap: 12 }` or a responsive policy such as `{ kind: 'responsive', minExtent: 180, maxCount: 6, gap: 12 }`. Their responsive geometry comes from the projected surface-local viewport, so vertical page movement alone does not repack lanes. Spatial rectangles also remain surface-local when the page or external scrollport moves.

### What an item says by itself

An item with an `id` that is a string or a number needs no `getId`, and neither does a string or a number that is its own ID. Other items need the function, and TypeScript asks for it:

```vue
<VirtualList :items="files" :get-id="file => file.path" :size-policy="{ kind: 'fixed', extent: 40 }" />
```

`getId` receives the item alone, because an ID names the item and not its place. No component takes the position in place of a missing ID, since an insertion would then hand the state of an item to its neighbor.

`VirtualSpatial` reads the `x`, `y`, `width`, and `height` of an item in the same way, and needs `getRect` when the item does not have them. `sizeOwnership` is `'declared'` by default. `getRect` and `getZIndex` also receive the index, and are asked again for every later item when an insertion or a removal moves the indexes.

Keep the functions that you pass the same between renders when the collection is large. A new function reads every item again, while the defaults never change.

### What the components share

All four high-level components use `items`, `getId`, the same `scrollport` target vocabulary, and the named `header`, `item`, `empty`, and `footer` slots. Their exposed contract is shared: `scrollport`, `surface`, `state`, `plan`, `phase`, `scrollToID()`, `refresh()`, and `flush()`. `scrollToID()` delegates physical scrolling to the selected host; applications do not translate page coordinates themselves.

## Refresh after external page-flow changes

Normal scroll, viewport resize, item measurement, and registered frame changes are observed by the host. If unrelated page content moves the Virtual surface without one of those signals, call the exposed `refresh()` method.

```vue
<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { VirtualMasonry } from '@sectile/vue/virtual/masonry'

const masonry = useTemplateRef<{ refresh(): void }>('masonry')

function afterExternalLayoutChange() {
  masonry.value?.refresh()
}
</script>
```

Do not forward `window` scroll events or add a second anchor-correction layer. The DOM host owns document scrolling, browser clamping, and measurement correction.

## Scope of document mode

Document scrolling uses the layout viewport. `Window` is not a parallel target type, and the contract does not cover `VisualViewport`, pinch-zoom, or virtual-keyboard semantics. One Virtual connection selects one physical scrollport rather than auto-discovering a nested scroll chain. Browser physical scroll-range limits for extremely large logical surfaces are a separate concern.

## A grid large on both axes

`VirtualGrid` derives a dense lane layout and flows along the main axis. For a table or schedule with hundreds of independent rows and columns, connect `VirtualizerRoot` to `trackGridLayoutStrategy`. The [300 × 300 grid example](layouts.md#track-grid) contains the complete code.

## Defer the first layout

Set `deferInitialLayout` on `VirtualSpatial`, `VirtualList`, or `VirtualGrid` to resolve item IDs and build the first layout after mount. While waiting, the server and the first client render produce the same root, surface, and any header or footer. An empty collection still renders the `empty` slot.

Choose this option when creating the component. Item validation also moves to mount. A supplied `initialViewport` takes precedence. List and Grid still render their first measurement samples when the size policy needs them to determine the initial size.

## Low-level building blocks

Use `@sectile/vue/virtual/core` when you need a custom layout strategy, merged cells, custom measurements, or manual mutations.

Unlike the high-level components, `VirtualizerRoot` leaves scroll-container styling to you. In root mode, supply both a bounded viewport size and `overflow: auto`.

- `VirtualizerRoot`: resolve and connect the selected physical scrollport
- `VirtualizerHeader`: render an optional leading frame region
- `VirtualizerSurface`: establish the layout coordinate surface and apply plan size
- `VirtualizerItem`: project one placement and, when configured, measure it
- `VirtualizerFooter`: render an optional trailing frame region

Provide a deterministic `initialViewport` when the first visible range is rendered during SSR. `scrollport="document"` does not require a browser global during server rendering; the physical target is resolved after the root mounts during hydration.

Choose the strategy, `measure`, and `measureBatch` when constructing `VirtualizerRoot`. Remount to replace those callbacks. A custom wrapper can set the initial item observation mode with `measureItems` and pass `{ measureItems }` to an accepted `mutate` operation to change the mode with the layout.

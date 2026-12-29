---
title: Grid, masonry, and spatial layouts
description: Virtualize large two-axis grids, variable-height cards, and wide coordinate spaces.
---

# Grid, masonry, and spatial layouts

Choose the layout that matches the structure already present in the surface.

## Track grid

Use a track grid when rows and columns are both independently large. Scrolling in either direction keeps only the cells inside the viewport and overscan in the DOM.

A track grid manages row heights and column widths separately. Spanning regions can occupy multiple tracks in the same coordinate system. In Vue, connect `trackGridLayoutStrategy` to `VirtualizerRoot`.

The partitioned track grid in `@sectile/virtual/partitioned-track-grid-layout` adds tracks pinned to the start and the end of each axis. A pinned track follows the viewport the way a sticky element does and stays within the grid, so the end tracks of a grid shorter than its viewport lie directly after the last center track. The anchor is a cell between the pinned tracks, and a scroll target is placed beside them and not beneath them. `replace-row-tracks` and `replace-column-tracks` keep what was measured for a track that remains and take an exact extent when the new track carries one.

For a product-card grid that only flows vertically, `VirtualGrid` is the smaller API. Give it a responsive `lanePolicy`, for example `{ kind: 'responsive', minExtent: 180, maxCount: 6, gap: 12 }`, to derive lane geometry from the effective surface width.

## Masonry

Masonry places variable-height cards across lanes while reducing empty space. It can measure the actual DOM height of each card and create only those around the viewport.

Vue Masonry keeps each card in its assigned lane when measurements refine card heights. Changing the lane count or calling the component's `repack()` method redistributes the cards. Set `measurementPolicy="repack"` at construction for the earlier Vue behavior. The low-level layout retains the `repack` default and accepts `measurementPolicy: 'preserve-lanes'` for stable lanes. Stable snapshots use schema version 2 and include the lane assignment, and the restore API also accepts version 1 snapshots.

`VirtualMasonry` uses the same `lanePolicy` model as Grid. Pair it with an estimated or measured `sizePolicy` when mounted card heights should refine the layout; fixed-size cards can use a fixed size policy instead.

## Spatial

Use spatial layout when a diagram or editor already owns each item's x-y coordinates and size. With no row-column rule or fixed node size, moving in either direction queries only nodes intersecting the viewport.

`VirtualSpatial` reads the `x`, `y`, `width`, and `height` of each item. Pass `getRect` when the items keep them elsewhere. With the default `sizeOwnership`, `'declared'`, those dimensions remain authoritative. Use `'mounted'` when DOM measurement should replace width and height while preserving the application's x-y position. Surface movement itself does not rewrite application rectangles.

## Choose by data shape

| Structure already present in the data | Layout |
| --- | --- |
| Order and item size | [Linear](linear.md) |
| Independent rows and columns | Track grid |
| Order and variable card heights | Masonry |
| Existing x-y rectangles | Spatial |

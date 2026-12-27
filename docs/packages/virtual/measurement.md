---
title: Measurement and anchoring
description: Apply real sizes, accept only current measurements, and preserve the anchor's screen position.
---

# Measurement and anchoring

DOM-dependent sizes such as wrapped text, image ratios, and expanded content become known after rendering. Sectile's DOM and Vue connections collect those changes with `ResizeObserver` and apply them to layout in one batch.

## Update order

1. Render placements for the current viewport.
2. Read the sizes of rendered elements together.
3. Apply measurements from the same layout generation as one batch.
4. Update coordinates from the changed range.
5. Apply `scrollDelta` before the next screen is painted.

`generation` identifies the layout that produced a measurement. State accepts measurements whose generation matches the current layout.

A measured size stays with its ID until the element is measured again, also when the value behind the ID or the size policy changes. `createAxisMeasurementResolver()` says nothing about an element without extent, such as a row inside a hidden panel, so a list that is hidden and shown again keeps its sizes. The DOM connection also keeps the viewport while its surface has no box, so a list in a closed dialog keeps the reader's place, and a `scrollTo()` meanwhile takes effect once the list is shown. An owner that sets another state keeps the sizes the observer has already told and the layout has not read yet.

A size is that of the layout, without transforms. A dialog that grows as it opens shows its rows smaller for a moment, and `getBoundingClientRect()` tells that smaller size. An application with its own `measure` reads the element with `readLayoutSize(element, entry)`, as `createAxisMeasurementResolver()` does.

## Anchor and `scrollDelta`

The anchor contains a stable ID and its relative viewport position. If a row before the viewport changes size or a new item is inserted, Sectile compares that ID's old and new coordinates. The difference becomes `scrollDelta`, which the DOM connection applies to the actual scroll position.

Vue's `VirtualList`, `VirtualGrid`, `VirtualMasonry`, and `VirtualSpatial` include this flow. With the low-level API, process `measure()` and the returned state and `scrollDelta` in the same visual update.

A low-level caller that applies patches one after another carries the returned `anchor` into the next call. When a patch replaces the anchor with an entry that survives, `scrollDelta` is measured against that entry and the result's `anchor` is that entry (its `id` and its own position in the viewport). When the result has no `anchor`, the one passed in stayed; `null` means no entry survives above the replaced slot, physically upward from it (entries below may survive), or that the anchor was not in the previous layout; either way there is nothing to correct against. Keep passing `null` to the next patch until the viewport moves or the frame settles: asking the layout for the anchor again would pick an entry the earlier patches never measured against, and the same change could end at another position than one whole replacement. The DOM connection does this for the patches of one frame.

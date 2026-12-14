---
title: Linear lists
description: Measure variable-height rows and preserve the reading position after collection changes.
---

# Linear lists

Use linear layout for feeds, messages, search results, and other surfaces ordered along one axis. It supports vertical and horizontal flow, gaps, variable sizes, and ID-based scrolling. The placement cross extent comes from the effective virtual surface rather than from a CSS-only width correction.

Vue and DOM environments can refine item extents from mounted elements. Core and Terminal environments query the same layout state directly.

## Choose a size policy

| Available information | Vue `sizePolicy` | Behavior |
| --- | --- | --- |
| One exact size for every item | `{ kind: 'fixed', extent }` | Skip DOM measurement for the main axis |
| A useful starting estimate | `{ kind: 'estimated', estimate }` | Start from the estimate and refine mounted items |
| DOM must establish the initial estimate | `{ kind: 'measured' }` | Bootstrap from rendered items, then continue measuring mounted changes |

For the low-level DOM connection, pass `createAxisMeasurementResolver('vertical')` or `'horizontal'` to `createVirtualizer`. Core expresses the same state with exact, estimated, or unknown extents.

## Collection changes

Keep stable IDs when inserting, removing, or moving items. Sectile retains measurements for IDs that remain and corrects the anchor position by the amount that changed before the viewport. When the anchor itself is replaced, for example a placeholder range that a loaded block takes over, the viewport keeps its offset from the surviving entry that lies physically above the replaced slot (the one before it, or the one after it in a reverse flow) and is not moved by what the new entries add. With no surviving entry above the slot, at the physical top end of the list, no correction is applied.

This rule has two limits, because the layout sees only opaque IDs. When the viewport lies inside a placeholder range and the arriving block replaces the part of that range above the viewport, the range is the anchor. Entries that survive above it do not move, or, for a range at the top of the list, nothing survives above it, so either way the correction is zero: the viewport keeps its scroll offset and the rows on screen shift by the total extent of the new entries minus the extent the range had. A placeholder range that lies wholly above the viewport is not affected: the anchor is a row on screen, which survives, and the usual correction applies. Entries removed between the surviving entry above and the anchor in the same splice are not compensated either, because the layout cannot tell them from the replaced slot. A plain removal of the anchor still keeps the entry after it where it was.

Use Vue's `scrollToID()`, the DOM connection's `scrollTo()`, or Core's `linearScrollTarget()` to move to an item by ID.

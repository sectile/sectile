---
title: Decisions
description: Accepted public-boundary, coordinate, and migration decisions.
---

# Decisions

Accepted decisions are derived from Sectile ownership, invariants, and cost contracts rather than the previous repository layout.

- [Core geometry consumer-bundle baseline repair](core-geometry-bundle-baseline.md) records the bundle reference already shipped by `@sectile/core@0.14.5` after finite derived-rectangle validation was added.
- [DOM Tabular consumer-bundle baseline ratchet](dom-tabular-bundle-baseline-ratchet.md) advances the focused Tabular fixture reference to the already-published `@sectile/dom@0.17.0` artifact.
- [DOM date-range-picker consumer-bundle baseline ratchet](dom-date-range-picker-bundle-baseline-ratchet.md) advances the focused Temporal fixture reference to the already-published `@sectile/dom@0.18.0` artifact.
- [DOM range-calendar consumer-bundle baseline ratchet](dom-range-calendar-bundle-baseline-ratchet.md) advances the focused Temporal fixture reference to the already-published `@sectile/dom@0.18.0` artifact.
- [Tabular Virtual consumer-bundle baseline ratchet](tabular-virtual-bundle-baseline-ratchet.md) advances the focused Virtual fixture reference to the already-published `@sectile/tabular@0.15.2` package combination.
- [Tabular async-first contracts](tabular-async-first-contracts.md) fixes layer ownership and contract shapes for asynchronous data, server-side processing, sorting, filtering, text matching, editing, selection, keyboard, columns, merging, borders, virtualization, rows and interchange across the Tabular profiles. It is implemented; the checks and measurements listed under its open items remain.
- [Tabular async-first budgets](tabular-async-first-budgets.md) records the package ceilings each implementation unit of the async-first contracts raises, with measured deltas and alternatives.
- [Tabular package and Vue grid bundle budgets](tabular-source-and-vue-grid-budgets.md) records the delivery cost of range materialization and granular grid updates.
- [Text field family](text-field-family.md) records the research and the layer ownership, API shapes, accessibility, form, bundle and migration decisions for `PasswordField`, `EmailField`, `UrlField`, `TelField` and `SearchField`, and for removing the `type` prop of the plain text control, which is now named `TextField` (formerly `Input`).
- [Terminal publication baseline repair](terminal-source-map-baseline.md) repairs the source-map publication reference against the already-published `@sectile/terminal@0.14.7` artifact.
- [Virtual surface framing](virtual-surface-framing.md) defines the coordinate and host-composition contract for headers, footers, sticky insets, empty content, and virtual item surfaces. Its runtime migration is pending.
- [Virtual publication baseline repair](virtual-source-map-baseline.md) records the publication-footprint baseline repair against the already-published `@sectile/virtual@0.15.2` artifact.
- [Vue collection consumer-bundle baseline ratchet](vue-collection-bundle-baseline-ratchet.md) advances only the root namespace and Listbox direct/root named fixture references to the already-published `@sectile/vue@0.18.0` artifact after #170 item-slot invalidation compaction.
- [Vue consumer-install baseline ratchet](vue-install-baseline-ratchet.md) records the install-footprint reference advanced to the already-published `@sectile/vue@0.17.0` artifact after the approved Presence work.
- [Vue Virtual Grid consumer-bundle baseline ratchet](vue-virtual-grid-bundle-baseline-ratchet.md) accepts the focused bundle cost of bounded sparse-region overlap validation.
- [Vue virtualization measurement bundle reference](virtual-measurement-bundle-baseline.md) records the measured size cost of stable measurement and scroll correction.
- [Opus style prefix consumer cost](opus-prefix-bundle-cost.md) records the bundle cost of renaming the Opus style prefix from `ui` to `opus` before its first release.
- [One overlay model](overlay-model.md) records why every popup shares one overlay with a separate placement, why each layer has its own sheet contract, and what stays outside.
- [Opus panels open through one path](opus-panel-opening.md) records why the Opus dialogs, drawers, sheets and popovers have no `open` and no `inline`, how a controller treats a request during an exit, and what the library cannot prevent.
- [Overlay host consumer cost](overlay-host-bundle-cost.md) records the bundle cost of splitting the popup connection into one overlay host and its capabilities, above the planned budget for dialog, alert dialog, drawer and popover and below it for tooltip.
- [Public migration](public-migration.md) records the completed replacement of the previous broad structure names and boundaries.

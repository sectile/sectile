---
title: Packages
description: Choose the semantic domain and host adapter that own each part of an interaction.
---

# Packages

Sectile separates **what an interaction means** from **where it runs**. Core, Form, Temporal, Tabular, Virtual, and Chart are renderer-neutral domains. DOM, Terminal, and Vue are host adapters, although Form and Chart intentionally integrate only with DOM and Vue.

## Semantic domains

| Package | Owns | Does not own |
| --- | --- | --- |
| [`@sectile/core`](core.md) | interaction state, transitions, identity, commands, bounded geometry algebra | dates, collection layout state, platform measurement, rendering |
| [`@sectile/form`](form.md) | accessible field composition, errors, validation, submission, and reset | control values, visual styling, Terminal forms |
| [`@sectile/temporal`](temporal.md) | civil dates, wall-clock time, calendar and picker rules | time zones, formatting, rendering |
| [`@sectile/tabular`](tabular.md) | tabular identity, data access, columns, selection, grouping, grid interaction | transport, rendering, loading/error UI |
| [`@sectile/virtual`](virtual.md) | collection extents, viewport queries, dynamic measurement state, placements, virtual repair, anchor correction | collection identity, data loading, platform measurement |
| [`@sectile/chart`](chart.md) | immutable chart data, scales, packed geometry, queries, chart interaction | visual styling, DOM resources, Vue reactivity |

Choose a semantic package from the value your application needs to reason about. A calendar uses Core composition and Temporal date rules. A virtualized list uses Core identity and Virtual geometry. A chart uses Core identity and revision contracts with Chart projection and interaction. None of these packages needs to know how the result is rendered.

## Host adapters

| Package | Connects |
| --- | --- |
| [`@sectile/dom`](dom.md) | native events, focus, attributes, browser measurement, scrolling |
| [`@sectile/terminal`](terminal.md) | keyboard input, terminal commands, text projection |
| [`@sectile/vue`](vue.md) | Vue ownership, reactivity, slots, headless parts |

Packages communicate only through public exports. Application code should keep the same boundary: domain state in semantic packages, platform effects at the host edge, visual styling in the application.

Geometry follows the same boundary. Core supplies bounded geometry values, anchored placement, and a generic metric index. Virtual turns collection extents and viewport state into layouts and applies measurement evidence. DOM, Terminal, or another host obtains the real platform measurements.

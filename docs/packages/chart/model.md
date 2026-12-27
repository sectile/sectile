---
title: Chart data and scales
description: Map application records to chart axes, choose scales, keep IDs stable, and update data safely.
---

# Data and scales

A chart definition tells Sectile which records to draw and which fields belong on each axis. This example plots weekly revenue from the `date` and `amount` fields.

```ts
import type { ChartDefinition } from '@sectile/chart/definition'

const revenue = [
  { id: 271, date: new Date('2026-07-06'), amount: 128_000 },
  { id: 272, date: new Date('2026-07-13'), amount: 142_000 },
  { id: 273, date: new Date('2026-07-20'), amount: 137_000 },
]

const definition = {
  coordinate: { kind: 'cartesian', axes: [
    { id: 'date', orientation: 'x', scale: 'temporal', field: 'date', label: 'Week' },
    { id: 'amount', orientation: 'y', scale: 'linear', field: 'amount', label: 'Revenue' },
  ] },
  layers: [{
    kind: 'line', id: 'weekly-revenue', data: revenue,
    xAxis: 'date', yAxis: 'amount', label: 'Revenue',
  }],
} satisfies ChartDefinition<(typeof revenue)[number]>
```

The `field` values refer to properties on each record. The line layer then names the two axes it uses. For a temporal axis, pass a valid `Date` or an epoch-millisecond number a `Date` can hold. Parse date strings in your application so its time-zone rules stay explicit.

## Give each record a stable ID

Every plotted record needs a string or safe-integer ID. When a record already has an `id` field, Sectile uses it automatically. Keep that value unchanged while the record represents the same real item; selection and hover state can then survive a data refresh.

Use `getID`, `getX`, or `getY` only when the required value is nested or computed. For example:

```ts
const layer = {
  kind: 'scatter',
  id: 'service-health',
  data: services,
  getID: service => service.key,
  getX: service => service.deployments.last30Days,
  getY: service => service.slo.successRate,
  xAxis: 'deployments',
  yAxis: 'stability',
} as const
```

Axis IDs must be unique within one chart. Layer IDs and record IDs must also be unique across all layers in that chart.

Look up values for a tooltip or detail panel with `getChartDatumInfo(controller.getModel(), id)` from `@sectile/chart/model`. It returns the layer ID, layer kind, and applicable normalized source values, or `null` when the model has no definition metadata for that ID. Temporal values are epoch milliseconds. Bar values retain their original sign.

For radial charts, records with `id`, `value`, and `label` fields work without accessors. Use `valueField` and `labelField` when your property names differ.

## Compare parts of a whole

Use a pie chart when the slices are the primary comparison. This quarterly budget example keeps the four departments visible as shares of one total.

Use a donut when the same part-to-whole comparison benefits from a quieter center and a stronger outer ring. The interaction remains focused on inspecting or selecting one segment rather than adding axis controls that do not apply to radial data.

## Draw hierarchies, flows, and radar series

Treemaps and sunbursts share a weighted tree. Use `@sectile/chart/hierarchy` and assign a weight to each leaf. Choose `layout: 'sunburst'` to display depth as rings, or use the default treemap to display it as nested rectangles. `setRoot(id)` drills down from the current tree, and `getPath(id)` provides the breadcrumb IDs.

```ts
import { createChartHierarchyController } from '@sectile/chart/hierarchy'

const hierarchy = createChartHierarchyController({
  layout: 'sunburst',
  nodes: [
    { id: 'budget', parentID: null },
    { id: 'research', parentID: 'budget', weight: 45 },
    { id: 'operations', parentID: 'budget', weight: 55 },
  ],
})
```

Use `@sectile/chart/flow` for a Sankey diagram. Declare `stages` in display order, with a `nodes` array for each stage. Give each link a distinct ID, a `source` node, a `target` node in a later stage, and a `weight`. `getDatum(id)` returns the link endpoints or the node totals.

Use `@sectile/chart/radar` to compare measurements along labeled spokes. Set the shared `domain` and supply a complete `values` array for each series. Each value has its own `id`, a `spokeID`, and a numeric `value`. Set `fill: true` to shade a series.

Pass the factory's `controller` to `createDOMChart` or `createChartComponents` in Vue. Supply `getAccessibleDatumLabel` using the factory's `getDatum(id)?.label`. Use the factory's `replace` method to refresh its source.

## Choose a scale for the field

| Scale | Accepted values | Use it for |
| --- | --- | --- |
| `linear` | Finite numbers | Amounts, counts, percentages, and other numeric ranges |
| `logarithmic` | Positive finite numbers | Positive values spread across several orders of magnitude |
| `temporal` | `Date` or epoch milliseconds | Dates and times |
| `categorical` | Strings or numbers | Named groups in a fixed order |

A temporal axis gives time the room it takes, so prices that are quoted on trading days leave a gap at every weekend. Set `categories: 'temporal'` on a categorical axis to give each moment the same room instead. The axis then reads `Date` or epoch values, puts them in order, and writes its ticks as dates that stay on the same moments while a window rolls on. A `candlestick` layer accepts both axes, and all of its bodies share one width. In Vue, set `scale="categorical" categories="temporal"` on `ChartXAxis`.

By default, Sectile finds the minimum and maximum from the plotted records. This range is called the axis domain. Bar charts also include zero on the value axis. Set a domain yourself when several charts must use the same range for a fair comparison.

Set `placement: { stack: 'total' }` on bar layers that share categorical and value axes. In Vue, pass `:placement="{ stack: 'total' }"` to each `ChartBar`. For the same category, positive contributions accumulate above zero and negative contributions accumulate below it. Each layer may supply at most one bar per category. The original values and IDs are available for tooltips and selection.

Set `placement: 'grouped'` to give a bar layer its own slot within every category. A stack occupies one slot alongside grouped layers on the same axes. Slots follow layer declaration order, so a missing datum leaves a vacancy and does not move the other bars. In Vue, use `placement="grouped"`.

Use `side: 'right'` on a secondary Y axis when series share an X axis and use different units. Set `yAxis` on each layer to the ID of its value axis. In Vue, pass `side="right"` to `ChartYAxis`. When plot insets are omitted, the layout reserves 48 CSS pixels on the right for that axis.

Use an `interval` layer with a temporal X axis and a categorical Y axis for a timeline. Each record supplies `id`, `start`, `end`, and `lane`, or you can supply `getStart`, `getEnd`, and `getLane` accessors. A record with matching start and end is a one-pixel milestone. In Vue, declare the same layer with `ChartInterval`.

Use a `waterfall` layer or Vue `ChartWaterfall` to show how a balance changes. Supply `openingValue` and list the records in category order. Each `change` row supplies a signed `delta`. A `subtotal` or `total` row draws the running balance from zero. Panning into the middle of the chart preserves balances from the earlier rows.

Use `missing: 'break'` on a line, or `missing="break"` on `ChartLine`, to show gaps for explicit `null` Y values. Keep those records in X order. Their X values contribute to the axis, while the drawn segments and keyboard navigation use the available observations.

Use `interpolation: 'step-after'` to hold each value until the following X position. In Vue, set `interpolation="step-after"`. Combine it with break mode to keep steps within observed runs. The projection returns an error when the visible steps exceed its representative limit.

Use a `band` layer to show a range along a continuous or temporal X axis and a linear Y axis. Each knot supplies `lower` and `upper` values. A `null` bound breaks the band. `ChartBand` is the Vue declaration, and `getChartDatumInfo` exposes the bounds of the original knot returned by a hit.

The ticks of a logarithmic axis are powers of ten. Where fewer than two of them lie in the visible range, the axis also shows 2 and 5 times each power, and closer still round values. Cells of a heatmap on such an axis meet halfway as the axis draws them.

Use a `box` layer or Vue `ChartBoxPlot` to display precomputed five-number summaries. Supply `[lowerWhisker, q1, median, q3, upperWhisker]` as each record's `summary`. The box, median and whiskers share one ID. For outliers, add a scatter layer on the same axes with separate IDs.

Set `size` on an exact scatter layer or `ChartScatter` to draw bubbles. Pass `getValue` and optionally `maximumRadius` (24 CSS pixels by default) and `domainMaximum`. Radius grows with the square root of the normalized value, so bubble area tracks size. Values above the domain maximum saturate, and zero values produce no visible circle.

## Replace the array when data changes

Sectile watches the array reference, not every property on every record. Replace the array when a request or subscription returns new values.

```ts
revenue.value = response.points
```

In Vue, keep large record collections in a `shallowRef`. If a chart has several layers, preserve the array reference for layers whose data did not change.

Outside Vue, call `controller.replaceDefinition(nextDefinition)` after replacing a layer's data. The method returns a result so the application can keep the previous chart when the new data is invalid.

When the application also holds a selection, a cursor, or a view, pass its present values with the data: `controller.replaceDefinition(nextDefinition, { controlled: { selection, view } })`. Values that name a removed record are reduced to what is left instead of holding back the data. A categorical axis may lose all its categories and get them back later.

The limits given to `createChartController` or `createChartDefinition` stay with the chart. `replaceChartDefinition` keeps them.

`ChartModel` and `ChartPatch` are advanced APIs for systems that already produce incremental chart operations. Most applications should use definitions so Sectile can recalculate axes when values change.

`controller.applyPatch()` is accepted only by a controller created from a raw `model`. A controller that owns a declarative definition rejects raw patches; update it with `replaceDefinition()` so axes, resolved layers, diagnostics, and projection state are recomputed as one accepted generation.

Raw model limits are checked from layer and operation metadata before Sectile reads datum elements or allocates packed geometry. Patch operations are evaluated in declaration order, and every intermediate datum count must remain within `maxDatums`; a later removal does not make an earlier over-ceiling insert valid.

## Handle invalid data before showing it

Sectile rejects duplicate IDs, incompatible axes, invalid dates, non-finite numbers, and data above configured limits. A failed replacement leaves the current chart unchanged.

Use `createChartController` when invalid input is a programming error. Use `tryCreateChartController` or inspect the result from `replaceDefinition` when data came from a network or user-controlled source and the application needs to show an error.

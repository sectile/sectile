---
title: Chart series types
description: Candlestick, treemap and sunburst, Sankey, and radar series, and the polygon batches renderers receive.
---

# Series types

These focused entries prepare specialized series before drawing. Pass their controllers to the DOM or Vue chart host as described in [Chart](../chart.md).

## Candlestick

Use `@sectile/chart/candlestick` to prepare open, high, low, and close values
before drawing. Each record keeps its stable ID, including when several candles
map to the same horizontal coordinate. Project an inclusive x window with the
scales used by the surrounding chart.

```ts
import { createCandlestickSeries, projectCandlesticks } from '@sectile/chart/candlestick'
import { createLinearScale, createTemporalScale } from '@sectile/chart/scale'

const day = Date.UTC(2026, 0, 2)
const series = createCandlestickSeries([
  { id: 'opening-day', x: day, open: 100, high: 108, low: 98, close: 104 },
])
const xDomain = { minimum: day - 43_200_000, maximum: day + 43_200_000 }
const marks = projectCandlesticks(series, {
  xDomain,
  xScale: createTemporalScale(xDomain, { start: 0, end: 320 }),
  yScale: createLinearScale({ minimum: 90, maximum: 110 }, { start: 180, end: 0 }),
})
```

Each mark exposes the source record as `datum` and the projected `x`, `open`,
`high`, `low`, and `close` coordinates. A renderer chooses candle width and can
clip prices outside the plot. `maximumRepresentatives` bounds the visible result
and reports a failure if the window contains more candles.

## Treemap and sunburst

Use `@sectile/chart/hierarchy` for a weighted treemap.

- Give each leaf a finite non-negative weight. Branch sizes follow the sum of
  their leaves.
- Pass the returned `controller` to the DOM or Vue chart host.
- Use `getDatum` for labels and `getPath` for breadcrumbs. Call `setRoot` from
  your drill-down or breadcrumb controls to change the visible subtree.

Pass `layout: 'sunburst'` to display the same hierarchy in rings. Each ring
shows another level of descendants. The tree, navigation, and labels use the
same source IDs in both layouts.

## Sankey

Use `@sectile/chart/flow` for a staged Sankey diagram.

- Declare stages and nodes in display order.
- A link has its own ID, `source` and `target` node IDs, and a non-negative
  `weight`. Targets must belong to later stages.
- Use `getDatum` to read node totals or link endpoints and provide accessible
  labels to your host.

## Radar

Use `@sectile/chart/radar` for a radar chart.

- Declare three to 64 labeled spokes and one shared numeric `domain`.
- Each series provides a stable observation ID and an in-domain value for each
  `spokeID`. Set `fill: true` on a series to shade its outline.
- `getDatum` returns the series, dimension, and original value.

## Polygon batches

Renderer integrations that switch on `ChartProjectionBatch.type` can receive
`polygon` batches for range bands, Sankey ribbons, and filled radar series. Draw
their indexed triangles from `positions` and `triangles`. A radar projection
also exposes `radialGuides` for hosts that render the axes or grid themselves.

---
title: Chart drawing and hit testing
description: Turn a chart into draw-ready shapes and find the value under a pointer.
---

# Drawing and hit testing

The DOM and Vue integrations handle drawing automatically. Use the APIs on this page only when you are building a custom renderer, exporting chart graphics, or placing your own tooltip or annotation.

## Create shapes for one chart size

A projection is a structurally read-only snapshot of the shapes needed for a particular width and height. Creating one does not draw anything.

```ts
import { createChartController } from '@sectile/chart/controller'

const controller = createChartController({ definition })
const projection = controller.project({
  viewport: { width: 960, height: 540, devicePixelRatio: 2 },
  maximumRepresentatives: 50_000,
})

if (!projection.ok) {
  showChartError(projection.error)
} else {
  drawBatches(projection.value.batches)
}
```

A successful result contains batches of points, lines, rectangles, cells, or arcs. Its typed arrays are borrowed, read-only binary storage owned by the controller or an immutable layer cache. Do not modify them with indexed writes or `set()`, and do not transfer or otherwise detach their backing buffers. Eligible controller calls may return the same projection object, and separate projections may share data-space geometry buffers.

When a line batch includes `draw`, paint its clipped `segments`. The `endpoints` array links both ends of each segment back to the batch's original positions and identities. For candles and box plots, `roles` tells what each segment is: 0 is the median, 1 and 2 are the wick or whisker below and above the body, and 3 and 4 are the caps at their ends. A singleton run is a point batch.

Filled shapes use `polygon` batches with packed vertex `positions` and groups of three vertex indices in `triangles`. Custom renderers should include this case when switching on batch type. Paint `batches` in order and use a corresponding `dataBatches` entry only for the screen slot it describes.

Use `cloneChartProjection` when a renderer, exporter, or debugger needs mutable binary storage:

```ts
import { cloneChartProjection } from '@sectile/chart/projection'

const mutable = cloneChartProjection(projection.value)
const first = mutable.batches[0]
if (first?.type === 'point') {
  first.positions[0] += 8
}
```

The clone owns every public typed-array backing buffer and can be mutated or transferred without changing the source projection. Immutable metadata such as identities, representatives, layout, and revisions remains shared. Finish geometry mutations before calling `prepareChartProjectionQueries` or the first hit test on that clone; changing geometry after its query index has been prepared leaves that clone's index stale.

`maximumRepresentatives` limits how many draw-ready items the projection may return. The limit prevents an unexpectedly large data set from creating unbounded drawing work.

Sectile does not silently drop marks to fit the limit. Line charts can preserve visible high and low points with fewer line points. Density scatter plots and aggregated heatmaps can return summary cells. Other built-in modes return an error when every visible mark does not fit. See [Large datasets](./performance.md) before choosing a limit.

## Find what the pointer is over

```ts
import { hitTestChartProjection } from '@sectile/chart/query'

const [hit] = hitTestChartProjection(projection.value, {
  x: pointerX,
  y: pointerY,
  radius: 8,
  maximumHits: 1,
})

if (hit?.kind === 'datum') {
  showDatumTooltip(hit.id)
} else if (hit?.kind === 'aggregate') {
  showAggregateTooltip({
    count: hit.representative.count,
    bounds: hit.representative.bounds,
    reduction: hit.representative.reduction,
  })
}
```

For a normal mark, the result contains the record ID. A summary cell represents several records, so it returns a count, source-value bounds, and reduction instead of inventing one ID. Show that distinction in the tooltip.

Hits are ordered from nearest to farthest; a later layer wins a distance tie, and within a layer of marks that cover each other, such as bubbles, the one painted last does. One query returns at most 256 hits.

In a chart that mixes marks, a dot or a density cell is found first when the pointer is within 8 pixels of it. Otherwise the area of a bar, a slice, or a cell answers, then the nearest observation of a line. A line and a bar of an ordinary bar layer answer for the whole column they stand for, whatever `radius` you pass. A slice whose value is zero is never found.

For a tooltip that follows a column, call `queryChartColumn(projection.value, { x, y, previousLayerIndex })`. It picks the observation of a line nearest in X and then the series nearest to the pointer, including an observation between two gaps.

Sectile prepares its lookup structure on the first query. If the first hover must respond with no setup delay, call `prepareChartProjectionQueries(projection.value)` after a successful projection.

## Leave room around bars

A bar fills its category slot. Set `body` on a bar layer when the bars should be narrower: `ratio` is the share of the slot, `maximum` a width in CSS pixels, and `gap` the space between neighbouring grouped bars. The projected rectangles, the picture, and the hit area all follow it. In Vue, pass `:body="{ ratio: 0.8, maximum: 32 }"` to `ChartBar`.

## Write axis texts that differ

`chartTickPrecision(axis, ticks)` from `@sectile/chart/layout` says how much of a value the text of an axis has to show so that no two neighbouring ticks read the same. For numbers it returns the decimals and the step between the ticks; for moments, whether the day belongs to the text and the finest part of the clock that differs. Format the ticks with your own `Intl` formatter from there. `chartMomentExtent(axis)` returns the first and the last moment in view on a temporal axis or on temporal categories, and `null` on any other axis, so it also tells whether the values of an axis are dates.

## Draw reference lines and bands

Use the current projection's `layout` for application-owned guides. Find each axis by ID and check its visible `axis.domain` before calling `scale.normalize`. A numeric axis returns a Y position for a threshold. A temporal axis returns X positions in CSS pixels for epoch-millisecond endpoints.

For a deployment band, intersect its time range with the visible domain first. Draw from the normalized start to the normalized end across `layout.plot.height`. Omit an empty intersection and a threshold that falls outside its axis. Recompute guides after pan or zoom and pair the SVG with text that conveys the threshold and deployment dates.

The [SVG drawing and reference guides example](/vue/chart/projected-svg) includes a delivery target and deployment band. Zoom around Wednesday to see the band clipped, then pan earlier to move it out of view.

## Draw the frames between two projections

`createDOMChart` plays a motion for you when you pass [`motion`](./dom.md#move-marks-to-their-new-places). In a host of your own, ask a planner how to get from one projection to the next. The planner owns no clock and no frame: you pass the time and draw what it returns.

```ts
import { createChartMotionPlanner, type ChartMotion } from '@sectile/chart/motion'

const plan = createChartMotionPlanner({
  duration: kind => kind === 'categories' ? 320 : 220,
})
let motion: ChartMotion | null = null
let frame = 0

function show(previous, next) {
  motion = plan(previous, next, { now: performance.now(), running: motion })
  cancelAnimationFrame(frame)
  if (motion) frame = requestAnimationFrame(draw)
  else drawFrame(next)
}

function draw() {
  const now = performance.now()
  if (now >= motion.end) return drawFrame(motion.target)
  drawFrame(motion.at(now))
  frame = requestAnimationFrame(draw)
}
```

`null` means that the change shows at once. That is the answer when the chart has another size than before, when the duration is zero, and while a person is still moving the view, which you state with `view: 'moving'`. State `view: 'settled'` when the person lets go. When nothing has changed, the planner returns the running motion, so a pointer frame does not restart it. Skip the planner for a person who asks for reduced motion.

A frame has the fields of a projection and says with `progress` how far it has come. Draw its `batches` in their order, whose colors you multiply by `batchOpacity` and by the `markOpacity` of each mark, and clip them to the plot. Its axis ticks may have an `opacity`, and one that goes away has `leaving`. Keep the label it had, because your current data may no longer name its value. `getChartFrameDatumID`, `getChartFrameLayerID` and `getChartFrameDefinition` from `@sectile/chart/frame` give the record, the layer and the definition of a mark, also while it leaves. Read what a mark means, such as its role in a waterfall, from that definition.

Place names and guides from the frame as well, not from the projection, or they arrive before the marks they belong to. The names of tiles, slices, and nodes follow from the geometry of their marks in `batches`. The spokes and ticks in `radialGuides` turn with the series of a radar chart, and one that joins or leaves has an `opacity`. A slice or a treemap tile that joins opens between its neighbors, and one that leaves closes there. The `holders` of a tile batch say which tile lies around each one.

A candle that changes direction closes at its open and grows on the other side of it. A bar does the same at zero, and a bar of a waterfall at the balance it starts from. While that happens, `turning` tells by index whether the mark rises at the moment. Use it for the color.

If you color the cells of a heatmap by their value, ask `getChartFrameValueRange` for the values that the lightest and the darkest color stand for. It moves from the range of one projection to that of the other, so no cell changes its color at once when the greatest one leaves.

Every frame of one motion writes the same typed arrays, so draw a frame before you ask for the next one. Use the projection, not a frame, for hit tests and descriptions.

## Supply a custom renderer only when needed

Implement the public `ChartRenderer` interface when the built-in mark style is insufficient or you need another graphics API. Read only public batches and revision values so the renderer remains compatible with future releases. For ordinary axes, legends, accessible interaction, and Canvas drawing, use [DOM rendering](./dom.md) or [Vue composition](./vue.md).

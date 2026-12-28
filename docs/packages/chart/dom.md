---
title: DOM chart rendering
description: Render a chart in existing HTML, label it for assistive technology, and clean it up safely.
---

# DOM rendering

Use `@sectile/dom/chart` when your application owns the HTML and does not need Vue components. It measures the chart container, draws into a Canvas element, updates when the container size changes, and adds the elements needed for keyboard and screen-reader access.

## Install

```sh
pnpm add @sectile/chart @sectile/dom
```

## Connect existing elements

Start with the `definition` and `revenue` records from [Data and scales](./model.md). The container needs an explicit height; the Canvas can then fill it.

```html
<div data-chart>
  <canvas></canvas>
</div>
```

```css
[data-chart] {
  position: relative;
  height: 24rem;
}

[data-chart] canvas {
  display: block;
  width: 100%;
  height: 100%;
}
```

```ts
import { createChartController } from '@sectile/chart/controller'
import { createDOMChart } from '@sectile/dom/chart'

const root = document.querySelector('[data-chart]')
const canvas = root?.querySelector('canvas')

if (!(root instanceof HTMLElement) || !(canvas instanceof HTMLCanvasElement)) {
  throw new Error('Chart container is missing')
}

const controller = createChartController({
  definition,
  viewCapabilities: [{ axisID: 'date', minimumSpan: 86_400_000 }],
})
const revenueLabels = new Map(revenue.map(point => [
  point.id,
  `${point.date.toLocaleDateString()}: ${point.amount.toLocaleString()}`,
]))

const chart = createDOMChart({
  root,
  canvas,
  controller,
  renderer: 'auto',
  accessibilityLabel: 'Weekly revenue',
  getAccessibleDatumLabel: id => revenueLabels.get(id) ?? String(id),
  navigation: { wheel: 'native', keyboard: true },
})

window.addEventListener('pagehide', () => {
  chart.disconnect()
  controller.dispose()
}, { once: true })
```

In a single-page application, run the same two cleanup calls when the route or owning component unmounts instead of waiting for `pagehide`.

`onCommand` runs after the command's required render scheduling, focus, or announcement effect. `onProjectionChange` runs after renderer, navigation, and accessibility publication. A callback error does not roll back committed controller state or skip the remaining required host work; the first synchronous error is rethrown after those phases finish.

Projection failures use a separate failure contract. If the initial projection fails, `tryCreateDOMChart()` returns the typed Chart error and the connection rolls back its acquired resources; `createDOMChart()` throws that result error. After a successful projection exists, a later failure keeps the last successful visual projection in place. Set `onProjectionError` to receive the typed error and handle that state. Without that callback, an explicit `refresh()` or `flush()` that encounters the failure throws it instead of silently discarding it.

## Choose a renderer

`auto` uses WebGL2 when available and falls back to Canvas2D. It is the right default for most applications. Choose `canvas2d` when diagnosing compatibility, or `webgl2` when the application must fail instead of using the slower fallback.

```ts
import { createChartRenderer } from '@sectile/dom/chart'

const renderer = createChartRenderer(canvas, {
  mode: 'auto',
  style: {
    color: [0.18, 0.42, 0.86, 1],
    pointRadius: 4,
    lineWidth: 2,
  },
})
```

Pass this renderer object as the `renderer` option of `createDOMChart`. Because your code created it, your code must also call `renderer.disconnect()`. When you pass the string `'auto'`, `'canvas2d'`, or `'webgl2'` instead, the chart connection creates and cleans up the renderer.

The chart draws `axes`, `grid`, and `legend` as SVG by default. If your renderer draws the grid and legend, pass `overlay: { grid: 'renderer', legend: 'renderer' }` when connecting. Your renderer receives the full projection, and the chart still owns hover and selection indicators and the accessible data list.

## Keep page input predictable

By default, the chart leaves wheel scrolling to the page and disables drag, pinch, and keyboard navigation. Enable only the inputs the chart needs. Drag or pinch also requires `controlAlternative: 'built-in'` or `'external'`, which ensures the same action is available through visible controls.

## Move marks to their new places

By default a change of data or range shows at once. Pass a motion planner to move the marks, the axis ticks, the spokes of a radar with their names, and the hover and selection indicators there instead.

```ts
import { createChartMotionPlanner } from '@sectile/chart/motion'

const chart = createDOMChart({
  root,
  canvas,
  controller,
  motion: createChartMotionPlanner({ duration: 240 }),
})
```

Marks move by record ID: a kept record slides to its new value, a new one appears, and a removed one leaves. A window of time or categories that moves on rolls as one picture. A change during a motion starts from what is on screen.

The chart shows a change at once for a person who asks for reduced motion, and while a person drags or pinches the visible range. Hit tests, selection, the accessible data list, and `getProjection()` use the new data from the start. `flush()` ends a motion at its target, and `disconnect()` stops it.

The planner is a separate import, so a chart without `motion` does not load its code. `motion` is read when the chart connects. A renderer of your own receives the frames on the way; see [Draw the frames between two projections](./projection.md#draw-the-frames-between-two-projections).

## Limit drawing work per frame

```ts
renderPolicy: {
  type: 'adaptive',
  minimumRenderScale: 0.5,
  maximumRenderScale: 1,
  frameBudgetMs: 12,
  maximumRepresentatives: 100_000,
}
```

The item limit follows the detail rules in [Large datasets](./performance.md). Adaptive rendering may lower Canvas resolution to meet the frame budget, but it does not change values, IDs, selection, or visible axis ranges.

## Load only what the chart uses

`createChartController` and `createDOMChart` accept every kind of chart, so they load the code of all of them. When you know what a chart shows, name it. This line chart with axes loads about two thirds of the code.

```ts
import { composeChartController } from '@sectile/chart/controller'
import { chartLineFeature } from '@sectile/chart/features'
import { composeDOMChart, domChartGuidesFeature, domChartRendererFeature } from '@sectile/dom/chart'

const controller = composeChartController({ definition, features: [chartLineFeature] })
const chart = composeDOMChart({
  root,
  canvas,
  controller,
  features: [domChartRendererFeature, domChartGuidesFeature],
})
```

| What the chart needs | Feature |
| --- | --- |
| A kind of layer | `chartLineFeature`, `chartScatterFeature`, `chartBandFeature`, `chartBarFeature`, `chartIntervalFeature`, `chartBoxFeature`, `chartCandlestickFeature`, `chartWaterfallFeature`, `chartHeatmapFeature`, or `chartPieFeature`, which also draws donuts |
| `viewCapabilities`, to pan and zoom | `chartViewFeature` |
| A `renderer` given by its name | `domChartRendererFeature` |
| Axes, a grid, or a legend that DOM draws | `domChartGuidesFeature` |
| `navigation` | `domChartNavigationFeature` |

Without `domChartRendererFeature`, pass a renderer object. A definition or an option that needs a missing feature is refused with an error that names what is missing, and nothing of the chart changes. A later definition may bring features of its own: `controller.replaceDefinition(nextDefinition, { features: [chartBarFeature] })` adds them to those the chart has. A composed controller always takes a definition, not a raw `model`.

## Clean up

```ts
chart.disconnect()
controller.dispose()
renderer.disconnect() // only for an application-owned renderer
```

`chart.disconnect()` removes event listeners and resize observers, cancels pending frames, removes accessibility elements, and releases graphics resources created by the connection. Calling it more than once is safe.

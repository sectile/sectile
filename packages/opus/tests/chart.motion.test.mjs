import assert from 'node:assert/strict'
import test from 'node:test'
import { createChartController } from '@sectile/chart/controller'
import { createChartMotionPlanner } from '@sectile/chart/motion'
import { chartRevealProgress } from '../dist/components/chart/chart.motion.js'
import { createUIChartRenderer } from '../dist/components/chart/chart-renderer.js'
import { everyChartPainter } from '../dist/components/chart/painters/every-painter.js'
import { chartBarSpan, chartStylePresentation } from '../dist/components/chart/chart.style.js'
import { useCartesianSeries } from '../dist/components/chart/cartesian-series.js'

const viewport = { width: 800, height: 250 }
const startTime = Date.UTC(2026, 0, 1)
const seconds = value => startTime + value * 1_000
// Without a temporal provider, axis labels use the English and UTC default.
const clockLabel = new Intl.DateTimeFormat('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'UTC' }).format(seconds(100))
const hourLabel = hour => `${hour}:00`

function definition(kind, x, data) {
  return {
    coordinate: { kind: 'cartesian', axes: [
      { id: 'x', orientation: 'x', field: 'x', ...x },
      { id: 'y', orientation: 'y', field: 'y', scale: 'linear', domain: { kind: 'numeric', minimum: 0, maximum: 100 } },
    ] },
    layers: [{ id: 'readings', kind, data, xAxis: 'x', yAxis: 'y' }],
  }
}

function timeSeries(last, revision = 0) {
  const data = Array.from({ length: 41 }, (_, index) => {
    const id = last - 40 + index
    return { id, x: seconds(id), y: 50 + id % 18 + (id === last ? revision : 0) }
  })
  return definition('line', {
    scale: 'temporal', ticks: 6,
    domain: { kind: 'temporal', minimum: seconds(last - 39), maximum: seconds(last) },
  }, data)
}

function hourlyBars(last, current = 18) {
  const data = Array.from({ length: 8 }, (_, index) => {
    const id = last - 7 + index
    return { id, x: hourLabel(id), y: id === last ? current : 40 + id }
  })
  return definition('bar', { scale: 'categorical', ticks: 8 }, data)
}

function projections(t, first, ...updates) {
  const controller = createChartController({ definition: first })
  t.after(() => controller.dispose())
  return [first, ...updates].map((next, index) => {
    if (index) assert.ok(controller.replaceDefinition(next).ok)
    const result = controller.project({ viewport })
    assert.ok(result.ok)
    return result.value
  })
}

function axisTick(frame, value) {
  const tick = frame.layout.axes[0].ticks.find(tick => tick.value === value)
  assert.ok(tick, `Expected a tick for ${value}`)
  return tick
}

function barHeight(frame) {
  return frame.batches[0].rectangles.at(-1)
}

function assertAligned(first, second) {
  assert.ok(Math.abs(first - second) < 0.001, `Expected ${first} to align with ${second}`)
}

// Where a painted vertical bar's category sits across the plot.
function barRevealOffset(projection) {
  const { plot } = projection.layout
  return bar => (bar.x + bar.width / 2 - plot.x) / plot.width
}

// A bar that has not started rising yet is not painted.
function paintedHeight(bars, bar) {
  return bars.find(item => item.x === bar.x)?.height ?? 0
}

function canvasRenderer(t, { observe = false, enterDelay, threshold, leave = false, animateUpdates = true, chartStyles, controller,
  isPointerNavigating, isHoverSuspended, formatting, formatTick, emphasis, grid = () => 'auto' } = {}) {
  const labels = new Map()
  const lineVertices = []
  const bars = []
  const radii = []
  const frames = new Map()
  const timers = new Map()
  const motionListeners = new Set()
  const preference = {
    matches: false,
    addEventListener(_type, listener) { motionListeners.add(listener) },
    removeEventListener(_type, listener) { motionListeners.delete(listener) },
  }
  let time = 0
  let requests = 0
  let lastTimer = 0
  let paints = 0
  let closedPaths = 0
  let font = '10px sans-serif'
  let fontWrites = 0
  let notify
  let observerThreshold
  const fills = []
  const strokes = []
  const customPoints = []
  let dash = []
  let pathStart = [0, 0]
  let pathEnd = [0, 0]
  const saved = []
  const noop = () => {}
  const context = {
    canvas: { clientHeight: viewport.height },
    get font() { return font },
    set font(value) { font = value; fontWrites++ },
    arc(_x, _y, radius) { radii.push(radius) },
    closePath() { closedPaths++ },
    lineDashOffset: 0,
    globalAlpha: 1,
    moveTo(x, y) { pathStart = [x, y] },
    beginPath: noop, clip: noop, rect: noop,
    save() { saved.push([this.lineDashOffset, this.globalAlpha]) },
    restore() { [this.lineDashOffset, this.globalAlpha] = saved.pop() ?? [0, 1] },
    fill() {
      fills.push(this.fillStyle)
      if (bars.length) Object.assign(bars.at(-1), { fill: this.fillStyle, alpha: this.globalAlpha })
    },
    setLineDash(value) { dash = value }, setTransform: noop,
    stroke() {
      strokes.push({ color: this.strokeStyle, width: this.lineWidth, dash, dashStart: pathStart[0] - this.lineDashOffset, cap: this.lineCap,
        alpha: this.globalAlpha, from: pathStart, to: pathEnd })
    },
    createLinearGradient: () => ({ addColorStop: noop }),
    clearRect() {
      paints++; labels.clear(); lineVertices.length = 0; bars.length = 0; radii.length = 0
      fills.length = 0; strokes.length = 0; customPoints.length = 0; closedPaths = 0
    },
    fillText(label, x) { labels.set(label, x) },
    measureText(text) { return { width: text.length * 6 } },
    lineTo(x, y) {
      pathEnd = [x, y]
      if (this.lineWidth === 2.5) lineVertices.push([x, y])
    },
    roundRect(x, y, width, height, corners) { bars.push({ x, y, width, height, corners }) },
  }
  const view = {
    performance: { now: () => time },
    matchMedia: () => preference,
    requestAnimationFrame(callback) { frames.set(++requests, callback); return requests },
    cancelAnimationFrame(id) { frames.delete(id) },
    setTimeout(callback, delay) { timers.set(++lastTimer, { callback, due: time + delay }); return lastTimer },
    clearTimeout(id) { timers.delete(id) },
    IntersectionObserver: observe ? class {
      constructor(callback, options) { notify = callback; observerThreshold = options?.threshold }
      observe() {}
      disconnect() { notify = undefined }
    } : undefined,
  }
  const canvas = {
    ...viewport, ownerDocument: { defaultView: view }, addEventListener: noop, removeEventListener: noop,
    closest: () => null, getContext: () => context, toggleAttribute: noop,
  }
  const globals = {
    Path2D: class {
      constructor(path) { this.path = path }
      rect() {}
      addPath(path, transform) { customPoints.push({ path: path.path, transform }) }
    },
    getComputedStyle: () => ({
      fontSize: '12px', fontWeight: '500', fontFamily: 'sans-serif',
      getPropertyValue: name => chartStyles?.().style[name] ?? (name === '--opus-chart-leave-duration' ? '140ms' : '220ms'),
    }),
  }
  for (const [name, value] of Object.entries(globals)) {
    const original = Object.getOwnPropertyDescriptor(globalThis, name)
    Object.defineProperty(globalThis, name, { configurable: true, writable: true, value })
    t.after(() => {
      if (original) Object.defineProperty(globalThis, name, original)
      else delete globalThis[name]
    })
  }
  const renderer = createUIChartRenderer({
    painters: everyChartPainter,
    getCanvas: () => canvas,
    getController: () => controller,
    shouldAnimate: () => animateUpdates,
    getMotionPlanner: () => createChartMotionPlanner,
    getGrid: grid,
    getTickFormatter: () => formatTick,
    motion: { enterDelay: () => enterDelay, threshold: () => threshold ?? 0, leave: () => leave },
    getStyles: chartStyles,
    isPointerNavigating,
    isHoverSuspended,
    emphasis,
    getFormatting: formatting && (() => formatting),
  })
  t.after(() => renderer.disconnect())
  return {
    renderer, labels, lineVertices, bars, radii, preference, fills, strokes, customPoints,
    get closedPaths() { return closedPaths },
    get requests() { return requests },
    get paints() { return paints },
    get fontWrites() { return fontWrites },
    get pendingFrames() { return frames.size },
    get pendingTimers() { return timers.size },
    get observerThreshold() { return observerThreshold },
    resetFont() { font = '10px sans-serif' },
    setTime(now) { time = now },
    frame(now) {
      time = now
      for (const [id, timer] of timers) {
        if (timer.due > now) continue
        timers.delete(id)
        timer.callback()
      }
      const callbacks = [...frames.values()]
      frames.clear()
      for (const callback of callbacks) callback(now)
    },
    setVisible(isIntersecting, intersectionRatio = isIntersecting ? 1 : 0) {
      notify?.([{ target: canvas, isIntersecting, intersectionRatio }])
    },
    setReducedMotion(matches) {
      preference.matches = matches
      for (const listener of motionListeners) listener()
    },
  }
}

test('the highlight band glides to new marks on one frame chain and stops once it lands or fades', t => {
  const [frame] = projections(t, hourlyBars(12, 18))
  let band
  const canvas = canvasRenderer(t, { animateUpdates: false, emphasis: { band: () => band } })
  canvas.renderer.render(frame)
  const painted = () => canvas.bars.filter(bar => bar.corners === 6)
  // The first band appears in place and fades in.
  band = { x: 40, y: 60, width: 24, height: 80 }
  canvas.setTime(1000)
  canvas.renderer.refreshEmphasis()
  assert.equal(painted()[0]?.x, 40 - 6 + 0.5)
  assert.equal(canvas.pendingFrames, 1)
  // Moving to another bar glides there; each frame schedules exactly one more.
  band = { x: 140, y: 40, width: 24, height: 100 }
  canvas.renderer.refreshEmphasis()
  let now = 1000
  const positions = []
  for (let step = 0; step < 60 && canvas.pendingFrames; step++) {
    assert.equal(canvas.pendingFrames, 1)
    canvas.frame(now += 16)
    positions.push(painted()[0]?.x)
  }
  assert.equal(canvas.pendingFrames, 0)
  assert.ok(positions[0] > 40 - 6 && positions[0] < 140 - 6)
  assert.equal(positions.at(-1), 140 - 6 + 0.5)
  // Clearing the band fades it out and then stops repainting.
  band = undefined
  canvas.renderer.refreshEmphasis()
  for (let step = 0; step < 60 && canvas.pendingFrames; step++) canvas.frame(now += 16)
  assert.equal(canvas.pendingFrames, 0)
  assert.equal(painted().length, 0)
})

test('live data paints immediately during pointer navigation and animates again after release', t => {
  const frames = projections(t, hourlyBars(12, 18), hourlyBars(12, 31), hourlyBars(12, 55), hourlyBars(12, 70))
  let navigating = false
  const canvas = canvasRenderer(t, { isPointerNavigating: () => navigating })
  canvas.renderer.render(frames[0])
  const initialHeight = canvas.bars.at(-1).height
  canvas.renderer.render(frames[1])
  assert.equal(canvas.pendingFrames, 1)

  navigating = true
  canvas.renderer.refreshAppearance()
  assert.equal(canvas.pendingFrames, 0)
  const heightAtStart = canvas.bars.at(-1).height
  assert.ok(heightAtStart > initialHeight)
  canvas.renderer.render(frames[2])
  assert.equal(canvas.pendingFrames, 0)
  assert.ok(canvas.bars.at(-1).height > heightAtStart)

  navigating = false
  canvas.renderer.render(frames[3])
  assert.equal(canvas.pendingFrames, 1)
})

test('grid lines keep fading by themselves while the marks stay or move', t => {
  const frames = projections(t, hourlyBars(12, 18), hourlyBars(12, 60))
  let grid = 'both'
  const canvas = canvasRenderer(t, { grid: () => grid })
  canvas.renderer.render(frames[0])
  const height = canvas.bars.at(-1).height
  grid = 'none'
  canvas.renderer.refreshAppearance()
  assert.equal(canvas.pendingFrames, 1)
  canvas.frame(110)
  const { paints } = canvas
  canvas.renderer.render(frames[0])
  assert.equal(canvas.pendingFrames, 1, 'a pointer over the marks does not cut the fade')
  assert.ok(canvas.paints > paints)
  assert.equal(canvas.bars.at(-1).height, height)

  canvas.renderer.render(frames[1])
  grid = 'both'
  canvas.setTime(200)
  canvas.renderer.refreshAppearance()
  canvas.frame(250)
  const moving = canvas.bars.at(-1).height
  assert.ok(moving > height && moving < barHeight(frames[1]), 'the marks keep their clock')
  canvas.frame(331)
  assertAligned(canvas.bars.at(-1).height, barHeight(frames[1]))
  assert.equal(canvas.pendingFrames, 1, 'the grid ends on its own clock')
  canvas.frame(421)
  assert.equal(canvas.pendingFrames, 0)
})

test('chart pointer navigation hides stale hover while keeping committed selection visible', t => {
  const input = definition('scatter', { scale: 'linear' }, [
    { id: 'hovered', x: 1, y: 30 },
    { id: 'selected', x: 2, y: 45 },
    { id: 'other', x: 3, y: 60 },
  ])
  const controller = createChartController({ definition: input })
  t.after(() => controller.dispose())
  assert.ok(controller.dispatch({ type: 'pointer-candidate', id: 'hovered' }).ok)
  assert.ok(controller.dispatch({ type: 'set-selection', selection: { type: 'points', ids: ['selected'] } }).ok)
  const frame = controller.project({ viewport }).value
  let navigating = false
  let suspended = false
  const canvas = canvasRenderer(t, { controller, isPointerNavigating: () => navigating, isHoverSuspended: () => suspended })
  const hasHighlight = width => canvas.strokes.some(stroke => stroke.width === width)
  canvas.renderer.render(frame)
  assert.ok(hasHighlight(1.25))
  assert.ok(hasHighlight(4.5))

  navigating = suspended = true
  canvas.renderer.refreshAppearance()
  assert.equal(hasHighlight(1.25), false)
  assert.ok(hasHighlight(4.5))

  navigating = false
  canvas.renderer.refreshAppearance()
  assert.equal(hasHighlight(1.25), false)

  assert.ok(controller.dispatch({ type: 'pointer-candidate', id: 'other' }).ok)
  suspended = false
  canvas.renderer.refreshAppearance()
  assert.ok(hasHighlight(1.25))
  assert.ok(hasHighlight(4.5))
})

test('a bar row color takes precedence over its series palette and repaints when the palette changes', t => {
  const series = useCartesianSeries({
    label: 'Requests',
    data: [{ id: 1, category: 'A', count: 30 }, { id: 2, category: 'B', count: 70 }],
    series: [{ field: 'count' }],
    styles: { palette: ['#385999'], byID: new Map([[2, { bar: { fill: '#b66629' } }]]) },
  }, () => 'category', () => 'bar')
  const points = series.layers.value[0].data.map(({ id, axis, value }) => ({ id, x: axis, y: value }))
  const [frame] = projections(t, definition('bar', { scale: 'categorical' }, points))
  let settings = chartStylePresentation(series.styles.value)
  const canvas = canvasRenderer(t, { chartStyles: () => settings })
  canvas.renderer.render(frame)
  assert.deepEqual(canvas.fills, ['#385999', '#b66629'])

  settings = chartStylePresentation({ palette: ['#62509c'] })
  canvas.renderer.refreshAppearance()
  assert.deepEqual(canvas.fills, ['#62509c', '#62509c'])
})

test('mark styles override widths, line dashes and point shapes through one chart configuration', t => {
  const input = definition('bar', { scale: 'categorical' }, [
    { id: 'orders-a', x: 'A', y: 40 }, { id: 'orders-b', x: 'B', y: 50 },
  ])
  input.layers.push({ kind: 'line', id: 'target', xAxis: 'x', yAxis: 'y',
    data: [{ id: 'target-a', x: 'A', y: 60 }, { id: 'target-b', x: 'B', y: 65 }] })
  const controller = createChartController({ definition: input })
  t.after(() => controller.dispose())
  const projection = controller.project({ viewport })
  assert.ok(projection.ok)
  let settings = chartStylePresentation({
    bar: { widthRatio: 0.6, maxWidth: 28, cornerRadius: 8 },
    line: { width: 2, cap: 'square' },
    bySeries: new Map([['target', {
      line: { stroke: '#8a5426', width: 4, dash: [7, 5] },
      point: { shape: 'diamond' },
    }]]),
    byID: new Map([['orders-b', { bar: { cornerRadius: 0 } }]]),
  })
  const canvas = canvasRenderer(t, { controller, chartStyles: () => settings })
  canvas.renderer.render(projection.value)
  assert.deepEqual(canvas.bars.map(({ width, corners }) => [width, corners]), [[28, 8], [28, 0]])
  assert.ok(canvas.strokes.some(({ color, width, dash, cap }) => color === '#8a5426' && width === 4 && dash.join() === '7,5' && cap === 'square'))
  assert.equal(canvas.closedPaths, 2)
  assert.deepEqual(canvas.radii, [])

  settings = chartStylePresentation({ bar: { maxWidth: 20 }, point: { radius: 7 } })
  canvas.renderer.refreshAppearance()
  assert.deepEqual(canvas.bars.map(({ width, corners }) => [width, corners]), [[20, 4], [20, 4]])
  assert.deepEqual(canvas.radii, [7, 7])
  assert.equal(canvas.pendingFrames, 0)

  const path = 'M0 -1 L1 1 L-1 1 Z'
  settings = chartStylePresentation({ point: { radius: 5, shape: { path } } })
  canvas.renderer.refreshAppearance()
  const [line] = projection.value.batches.filter(batch => batch.type === 'polyline')
  assert.deepEqual(canvas.customPoints, [0, 2].map(index => ({
    path, transform: { a: 5, d: 5, e: line.positions[index], f: line.positions[index + 1] },
  })))
})

test('a line has the same dashes on its way as at rest', t => {
  const forecast = (shift, last) => {
    const lines = definition('line', { scale: 'temporal', domain: { kind: 'temporal', minimum: seconds(last - 8), maximum: seconds(last) } }, [])
    const data = series => Array.from({ length: 10 }, (_, index) => ({ id: `${series}:${last - 9 + index}`, x: seconds(last - 9 + index), y: 40 + shift }))
    return { ...lines, layers: ['actual', 'target'].map(id => ({ ...lines.layers[0], id, missing: 'break', data: data(id) })) }
  }
  const controller = createChartController({ definition: forecast(0, 20) })
  t.after(() => controller.dispose())
  let settings = chartStylePresentation({ palette: ['#385999', '#b66629'] })
  const canvas = canvasRenderer(t, { controller, chartStyles: () => settings })
  const show = () => {
    const { value } = controller.project({ viewport })
    canvas.renderer.render(value)
    return value.layout.plot.x
  }
  const seriesLines = () => canvas.strokes.filter(({ color }) => color === '#385999' || color === '#b66629')
  show()
  canvas.frame(1_000)
  // Without a dash of its own a line is solid, also where a motion draws it from its points.
  for (const now of [1_000, 1_100, 3_000]) {
    if (now === 1_000) {
      assert.ok(controller.replaceDefinition(forecast(10, 20)).ok)
      show()
    }
    canvas.frame(now)
    assert.deepEqual(seriesLines().map(({ dash }) => dash), [[], []], `${now}`)
  }

  // The first dash begins at the edge of the plot while the window rolls on, because it begins there at rest.
  settings = chartStylePresentation({ palette: ['#385999', '#b66629'], line: { dash: [7, 5] } })
  assert.ok(controller.replaceDefinition(forecast(10, 21)).ok)
  const edge = show()
  for (const now of [3_000, 3_050, 3_120, 6_000]) {
    canvas.frame(now)
    assert.deepEqual(seriesLines().map(({ dash }) => dash.join()), ['7,5', '7,5'])
    for (const { dashStart } of seriesLines()) assert.ok(Math.abs(dashStart - edge) < 0.01, `${now}: ${dashStart} ${edge}`)
  }
})

test('a line keeps the dots of its points while a motion draws more of them', t => {
  const rolling = last => definition('line', {
    scale: 'temporal', domain: { kind: 'temporal', minimum: seconds(last - 15), maximum: seconds(last) },
  }, Array.from({ length: 16 }, (_, index) => ({ id: last - 15 + index, x: seconds(last - 15 + index), y: 40 })))
  const canvas = canvasRenderer(t)
  const [projection, ...updates] = projections(t, rolling(20), rolling(21), rolling(22))
  canvas.renderer.render(projection)
  canvas.frame(1_000)
  assert.equal(canvas.radii.length, 16)
  // The second motion begins on the way of the first, so it also has the points that the first one lets go.
  for (const [index, now] of [1_000, 1_100].entries()) {
    canvas.renderer.render(updates[index])
    for (const at of [now, now + 50, now + 90]) {
      canvas.frame(at)
      assert.ok(canvas.radii.length >= 15, `${at}: ${canvas.radii.length}`)
    }
  }
  canvas.frame(6_000)
  assert.equal(canvas.radii.length, 16)
})

test('an individual scatter accent keeps runs of points with a shared fill batched', t => {
  const [projection] = projections(t, definition('scatter', { scale: 'linear' },
    Array.from({ length: 128 }, (_, id) => ({ id, x: id, y: 20 + id % 10 }))))
  const styles = chartStylePresentation({
    palette: ['#285f78'],
    byID: new Map([[64, { point: { fill: '#a75d26' } }]]),
  })
  const canvas = canvasRenderer(t, { chartStyles: () => styles })
  canvas.renderer.render(projection)
  assert.equal(canvas.radii.length, 128)
  assert.deepEqual(canvas.fills, ['#285f78', '#a75d26', '#285f78'])
})

function candles(rows, first) {
  return {
    coordinate: { kind: 'cartesian', axes: [
      { id: 'x', orientation: 'x', scale: 'linear', domain: { kind: 'numeric', minimum: first, maximum: first + 10 } },
      { id: 'y', orientation: 'y', scale: 'linear', domain: { kind: 'numeric', minimum: 0, maximum: 20 } },
    ] },
    layers: [{ id: 'price', kind: 'candlestick', xAxis: 'x', yAxis: 'y', data: rows.map(([id, open, close]) => ({ id, x: id, open, close, high: 18, low: 2 })) }],
  }
}

test('a candle has the color of the body it shows, while it turns and while it leaves', t => {
  const styles = chartStylePresentation({ rise: '#1a7f37', fall: '#cf222e' })
  const controller = createChartController({ definition: candles([[2, 12, 6], [5, 6, 12], [8, 6, 12]], 0) })
  t.after(() => controller.dispose())
  const canvas = canvasRenderer(t, { controller, chartStyles: () => styles })
  canvas.renderer.render(controller.project({ viewport }).value)
  canvas.frame(1_000)
  const [falls, rises] = ['#cf222e', '#1a7f37']
  assert.deepEqual(canvas.fills, [falls, rises, rises])
  assert.deepEqual(canvas.strokes.map(({ color }) => color).filter(color => color === falls || color === rises), [falls, falls, rises, rises, rises, rises])

  // The first candle leaves and the last one turns. Neither takes the color of a candle in its old place.
  assert.ok(controller.replaceDefinition(candles([[5, 6, 12], [8, 6, 3]], 1)).ok)
  canvas.renderer.render(controller.project({ viewport }).value)
  canvas.frame(1_000)
  assert.deepEqual(canvas.fills, [rises, rises, falls])
  canvas.frame(1_200)
  assert.deepEqual(canvas.fills, [rises, falls, falls])
  canvas.frame(3_000)
  assert.deepEqual(canvas.fills, [rises, falls])
})

test('a bar that leaves a waterfall keeps its color and its connectors, also when the motion is interrupted', t => {
  const waterfall = rows => ({
    coordinate: { kind: 'cartesian', axes: [
      { id: 'x', orientation: 'x', scale: 'categorical' },
      { id: 'y', orientation: 'y', scale: 'linear', domain: { kind: 'numeric', minimum: 0, maximum: 100 } },
    ] },
    layers: [{ id: 'balance', kind: 'waterfall', openingValue: 40, xAxis: 'x', yAxis: 'y', data: [
      ...rows.map(([id, delta]) => ({ id, category: id, role: 'change', delta })), { id: 'total', category: 'total', role: 'total' },
    ] }],
  })
  const [rises, falls, total] = ['#1a7f37', '#cf222e', '#0969da']
  const styles = chartStylePresentation({ rise: rises, fall: falls, total, bySeries: new Map([['balance', { line: { stroke: '#57606a' } }]]) })
  const controller = createChartController({ definition: waterfall([['sales', 40], ['rent', -30], ['food', -10]]) })
  t.after(() => controller.dispose())
  const canvas = canvasRenderer(t, { controller, chartStyles: () => styles })
  const show = () => canvas.renderer.render(controller.project({ viewport }).value)
  const connectors = () => canvas.strokes.filter(({ color }) => color === '#57606a').length
  show()
  canvas.frame(1_000)
  assert.deepEqual(canvas.fills, [rises, falls, falls, total])
  assert.equal(connectors(), 3)

  assert.ok(controller.replaceDefinition(waterfall([['sales', 40], ['food', -10]])).ok)
  show()
  canvas.frame(1_000)
  canvas.frame(1_060)
  assert.deepEqual(canvas.fills, [rises, falls, falls, total])
  assert.equal(connectors(), 3)

  assert.ok(controller.replaceDefinition(waterfall([['sales', 40]])).ok)
  show()
  canvas.frame(1_100)
  assert.deepEqual(canvas.fills, [rises, falls, falls, total])
  canvas.frame(3_000)
  assert.deepEqual(canvas.fills, [rises, total])
  assert.equal(connectors(), 1)
})

test('a waterfall and a heatmap look the same before and after a motion as at its two ends', t => {
  const styles = chartStylePresentation({ rise: '#1a7f37', fall: '#cf222e', total: '#0969da', bySeries: new Map([['balance', { line: { stroke: '#57606a' } }]]) })
  const waterfall = rows => ({
    coordinate: { kind: 'cartesian', axes: [
      { id: 'x', orientation: 'x', scale: 'categorical' },
      { id: 'y', orientation: 'y', scale: 'linear', domain: { kind: 'numeric', minimum: 0, maximum: 100 } },
    ] },
    layers: [{ id: 'balance', kind: 'waterfall', openingValue: 40, xAxis: 'x', yAxis: 'y', data: [
      ...rows.map(([id, delta]) => ({ id, category: id, role: 'change', delta })), { id: 'total', category: 'total', role: 'total' },
    ] }],
  })
  const heatmap = rows => ({
    coordinate: { kind: 'cartesian', axes: ['x', 'y'].map(id => ({ id, orientation: id, scale: 'categorical' })) },
    layers: [{ id: 'heat', kind: 'heatmap', xAxis: 'x', yAxis: 'y', data: rows.map(([id, value]) => ({ id, x: id, y: 'row', value })) }],
  })
  for (const [chart, ...steps] of [
    // A bar of a change of nothing is drawn too, and it joins and leaves like the others.
    [waterfall, [['sales', 40], ['rent', -30]], [['sales', 40], ['bonus', 10], ['none', 0], ['rent', -30]], [['sales', 40], ['rent', -30]]],
    [heatmap, [['a', 0], ['b', 5], ['c', 40]], [['a', 0], ['b', 5]], [['a', 0], ['b', 5], ['d', 20]]],
  ]) {
    const controller = createChartController({ definition: chart(steps[0]) })
    t.after(() => controller.dispose())
    const canvas = canvasRenderer(t, { controller, chartStyles: () => styles, grid: () => 'none' })
    const round = value => Math.round(value * 10) / 10
    // Every bar, cell and connector that can be seen.
    const picture = () => [
      ...canvas.bars.filter(({ alpha }) => alpha > 0.02).map(({ x, y, width, height, fill }) => [fill, x, y, width, height]),
      ...canvas.strokes.filter(({ color, alpha }) => color === '#57606a' && alpha > 0.02).map(({ color, from, to }) => [color, ...from, ...to]),
    ].map(mark => mark.map(value => typeof value === 'number' ? round(value) : value).join()).sort()
    canvas.renderer.render(controller.project({ viewport }).value)
    canvas.frame(1_000)
    let now = 1_000
    for (const [index, step] of steps.slice(1).entries()) {
      const before = picture()
      assert.ok(controller.replaceDefinition(chart(step)).ok)
      canvas.renderer.render(controller.project({ viewport }).value)
      canvas.frame(now)
      assert.deepEqual(picture(), before, `${chart.name} ${index} starts`)
      canvas.frame(now + 219.99)
      const last = picture()
      canvas.frame(now += 1_000)
      assert.deepEqual(last, picture(), `${chart.name} ${index} ends`)
    }
  }
})

test('a tick that leaves keeps its text, which the app may no longer know', t => {
  const names = new Map([[14, 'two'], [15, 'three']])
  const canvas = canvasRenderer(t, { formatTick: value => names.get(Number.parseInt(value)) ?? value })
  const [first, second] = projections(t, hourlyBars(14), hourlyBars(15))
  names.set(7, 'first')
  canvas.renderer.render(first)
  canvas.frame(1_000)
  assert.ok(canvas.labels.has('first'), [...canvas.labels.keys()].join())
  names.delete(7)
  canvas.renderer.render(second)
  canvas.frame(1_000)
  canvas.frame(1_040)
  assert.ok(canvas.labels.has('first') && !canvas.labels.has(hourLabel(7)), [...canvas.labels.keys()].join())
  canvas.frame(3_000)
  assert.ok(!canvas.labels.has('first'))
})

test('a composed interval uses interval styles without the data-first wrapper', t => {
  const controller = createChartController({ definition: {
    coordinate: { kind: 'cartesian', axes: [
      { id: 'time', orientation: 'x', scale: 'temporal' },
      { id: 'lane', orientation: 'y', scale: 'categorical' },
    ] },
    layers: [{
      id: 'schedule', kind: 'interval', xAxis: 'time', yAxis: 'lane',
      data: [{ id: 'review', start: seconds(0), end: seconds(15), lane: 'Review' }],
      getStart: row => row.start, getEnd: row => row.end, getLane: row => row.lane,
    }],
  } })
  t.after(() => controller.dispose())
  const projection = controller.project({ viewport })
  assert.ok(projection.ok)
  const styles = chartStylePresentation({ bySeries: new Map([
    ['schedule', { interval: { maxWidth: 14, cornerRadius: 2, fill: '#7959ae' } }],
  ]) })
  const canvas = canvasRenderer(t, { controller, chartStyles: () => styles })
  canvas.renderer.render(projection.value)
  assert.deepEqual(canvas.bars.map(({ height, corners }) => [height, corners]), [[14, 2]])
  assert.deepEqual(canvas.fills, ['#7959ae'])
})

test('a combo chart animates its bars and packed secondary-axis line together', t => {
  const categories = ['Search', 'Checkout', 'Notifications']
  const chart = (requests, errors) => {
    const input = definition('bar', { scale: 'categorical', domain: { kind: 'categorical', values: categories } },
      categories.map((x, index) => ({ id: `requests-${index}`, x, y: requests[index] })))
    input.coordinate.axes[1].domain.maximum = 200
    input.coordinate.axes.push({ id: 'errors', orientation: 'y', side: 'right', scale: 'linear', field: 'y',
      domain: { kind: 'numeric', minimum: 0, maximum: 3 } })
    input.layers.push({ id: 'error-rate', kind: 'line', xAxis: 'x', yAxis: 'errors', missing: 'break',
      data: categories.map((x, index) => ({ id: `errors-${index}`, x, y: errors[index] })) })
    return input
  }
  const [before, after] = projections(t, chart([34, 31, 41], [0.2, 0.3, 0.4]), chart([164, 87, 53], [1.4, 0.7, 0.3]))
  const [bars, line] = after.batches
  assert.ok(line.draw?.segments.length > 0)
  const canvas = canvasRenderer(t)
  canvas.renderer.render(before)
  const firstHeight = canvas.bars[0].height
  const firstLineY = canvas.lineVertices[0][1]
  canvas.renderer.render(after)
  assert.equal(canvas.pendingFrames, 1)

  canvas.frame(110)
  assert.ok(canvas.bars[0].height > firstHeight && canvas.bars[0].height < bars.rectangles[3])
  assert.ok(canvas.lineVertices[0][1] < firstLineY && canvas.lineVertices[0][1] > line.draw.segments[3])

  canvas.frame(220)
  assertAligned(canvas.bars[0].height, bars.rectangles[3])
  assertAligned(canvas.lineVertices[0][1], line.draw.segments[3])
})

for (const orientation of ['vertical', 'horizontal']) {
  test(`${orientation} stacked bars square only touching corners during updates`, t => {
    const horizontal = orientation === 'horizontal'
    const categoryAxis = horizontal ? 'y' : 'x'
    const valueAxis = horizontal ? 'x' : 'y'
    function input(debit, credit, adjustment) {
      const layers = [
        { id: 'debit', value: debit, placement: { stack: 'balance' } },
        { id: 'credit', value: credit, isolatedValue: 0, placement: { stack: 'balance' } },
        { id: 'adjustment', value: adjustment, isolatedValue: 12, placement: { stack: 'balance' } },
        { id: 'target', value: 8, placement: 'grouped' },
      ]
      return {
        coordinate: { kind: 'cartesian', axes: [
          { id: categoryAxis, orientation: categoryAxis, field: categoryAxis, scale: 'categorical' },
          { id: valueAxis, orientation: valueAxis, field: valueAxis, scale: 'linear',
            domain: { kind: 'numeric', minimum: -50, maximum: 100 } },
        ] },
        layers: layers.map(({ id, value, isolatedValue, placement }) => ({
          id, kind: 'bar', orientation, placement, xAxis: 'x', yAxis: 'y',
          data: [
            { id: `${id}-mixed`, [categoryAxis]: 'Mixed', [valueAxis]: value },
            ...(isolatedValue === undefined ? [] : [{ id: `${id}-isolated`, [categoryAxis]: 'Isolated', [valueAxis]: isolatedValue }]),
          ],
        })),
      }
    }

    const controller = createChartController({ definition: input(-18, 28, 14) })
    t.after(() => controller.dispose())
    const styles = chartStylePresentation({
      bar: { cornerRadius: 7, maxWidth: 30 },
      bySeries: new Map([['credit', { bar: { maxWidth: 12 } }]]),
    })
    const canvas = canvasRenderer(t, { controller, chartStyles: () => styles })
    function render() {
      const result = controller.project({ viewport })
      assert.ok(result.ok)
      canvas.renderer.render(result.value)
    }

    function checkCorners() {
      const crossAxis = horizontal ? 'y' : 'x'
      const lengthAxis = horizontal ? 'x' : 'y'
      const size = horizontal ? 'width' : 'height'
      const stack = canvas.bars.filter(bar => bar[crossAxis] === canvas.bars[0][crossAxis])
        .sort((a, b) => a[lengthAxis] - b[lengthAxis])
      assert.equal(canvas.bars.length, 5)
      assert.equal(stack.length, 3)
      assertAligned(stack[0][lengthAxis] + stack[0][size], stack[1][lengthAxis])
      assertAligned(stack[1][lengthAxis] + stack[1][size], stack[2][lengthAxis])
      assert.deepEqual(stack.map(bar => bar[horizontal ? 'height' : 'width']), [30, 30, 30])
      assert.deepEqual(stack.map(bar => bar.corners), horizontal
        ? [[7, 0, 0, 7], [0, 0, 0, 0], [0, 7, 7, 0]]
        : [[7, 7, 0, 0], [0, 0, 0, 0], [0, 0, 7, 7]])
      assert.deepEqual(canvas.bars.filter(bar => !stack.includes(bar)).map(bar => bar.corners), [7, 7])
      return stack[1][size]
    }

    render()
    const first = checkCorners()
    assert.ok(controller.replaceDefinition(input(-26, 49, 20)).ok)
    render()
    canvas.frame(110)
    const during = checkCorners()
    canvas.frame(220)
    assert.ok(first < during && during < checkCorners())
  })
}

test('grouped bars close up within a category so each group stays apart from the next', t => {
  const series = ['web', 'app', 'partner']
  const definitionFor = orientation => {
    const [categoryAxis, valueAxis] = orientation === 'horizontal' ? ['y', 'x'] : ['x', 'y']
    return {
      coordinate: { kind: 'cartesian', axes: [
        { id: categoryAxis, orientation: categoryAxis, field: categoryAxis, scale: 'categorical' },
        { id: valueAxis, orientation: valueAxis, field: valueAxis, scale: 'linear', domain: { kind: 'numeric', minimum: 0, maximum: 10 } },
      ] },
      layers: series.map((id, slot) => ({
        id, kind: 'bar', orientation, placement: 'grouped', xAxis: 'x', yAxis: 'y',
        data: ['April', 'May'].map(month => ({ id: `${id}-${month}`, [categoryAxis]: month, [valueAxis]: slot + 3 })),
      })),
    }
  }
  for (const orientation of ['vertical', 'horizontal']) {
    const controller = createChartController({ definition: definitionFor(orientation) })
    t.after(() => controller.dispose())
    const projection = controller.project({ viewport }).value
    const { layers } = controller.getDefinition()
    const horizontal = orientation === 'horizontal'
    const axis = projection.layout.axes.find(({ axis }) => axis.id === (horizontal ? 'y' : 'x')).geometryScale
    const ascending = axis.normalize(1) >= axis.normalize(0)
    const spans = projection.batches.flatMap(batch => {
      const layer = layers[batch.layerIndex]
      assert.deepEqual(layer.barSlot, { index: series.indexOf(layer.id), count: 3 })
      return Array.from(batch.identityIndices, (_, mark) => {
        const offset = mark * 4 + (horizontal ? 1 : 0)
        const size = batch.rectangles[offset + 2]
        const [start, thickness] = chartBarSpan(batch.rectangles[offset], size, undefined, { adjoining: false, slot: layer.barSlot, ascending })
        // A grouped bar keeps the thickness it had in its own slot.
        assertAligned(thickness, Math.min(size * 0.66, 48))
        return [start, start + thickness]
      })
    }).sort((left, right) => left[0] - right[0])
    const gaps = spans.slice(1).map(([start], index) => start - spans[index][1])
    assert.deepEqual(gaps.map(gap => Math.round(gap * 1000) / 1000), [2, 2, gaps[2], 2, 2].map(gap => Math.round(gap * 1000) / 1000))
    assert.ok(gaps[2] > 10 * 2, `${orientation} groups stay apart`)
  }
})

test('chart frames reuse the axis font until the bitmap resets its drawing state', t => {
  const [before, after] = projections(t, timeSeries(119), timeSeries(120))
  const canvas = canvasRenderer(t)
  canvas.renderer.render(before)
  canvas.renderer.render(after)
  canvas.frame(100)
  assert.equal(canvas.fontWrites, 1)
  assert.ok(canvas.labels.size > 0)

  canvas.resetFont()
  canvas.frame(200)
  assert.equal(canvas.fontWrites, 2)
})

test('a value revision during a rolling window preserves its frame and scroll deadline', t => {
  const [before, after, revised] = projections(t, timeSeries(119), timeSeries(120), timeSeries(120, 8))
  const canvas = canvasRenderer(t)
  canvas.renderer.render(before)
  canvas.renderer.render(after)
  canvas.frame(100)
  canvas.setTime(125)
  const requests = canvas.requests
  canvas.renderer.render(revised)
  assert.equal(canvas.requests, requests)

  canvas.frame(150)
  const from = axisTick(before, seconds(100)).position
  const to = axisTick(after, seconds(100)).position
  assertAligned(canvas.labels.get(clockLabel), to + (from - to) * (1 - 150 / 220) ** 3)
  canvas.frame(220)
  assertAligned(canvas.labels.get(clockLabel), to)
  assert.equal(canvas.pendingFrames, 0)
})

test('axis labels follow the provided temporal locale and time zone', t => {
  const [projection] = projections(t, timeSeries(119))
  const canvas = canvasRenderer(t, { formatting: { locale: 'ko-KR-u-hc-h23', timeZone: 'Asia/Seoul' } })
  canvas.renderer.render(projection)
  canvas.renderer.paintPending()
  canvas.frame(0)
  const label = new Intl.DateTimeFormat('ko-KR-u-hc-h23', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Asia/Seoul' }).format(seconds(100))
  assert.equal(label.startsWith('09:'), true)
  assert.equal(canvas.labels.has(label), true)
  assert.equal(canvas.labels.has(clockLabel), false)
})

test('an axis writes temporal categories as dates, with the year where they cross one', t => {
  const day = 86_400_000
  const labelsOf = (moments, formatTick) => {
    const [projection] = projections(t, {
      coordinate: { kind: 'cartesian', axes: [
        { id: 'x', orientation: 'x', scale: 'categorical', categories: 'temporal' }, { id: 'y', orientation: 'y', scale: 'linear', ticks: 2 },
      ] },
      layers: [{ id: 'readings', kind: 'line', data: moments.map((x, id) => ({ id, x, y: 1 })), xAxis: 'x', yAxis: 'y' }],
    })
    const canvas = canvasRenderer(t, { formatting: { locale: 'en-US', timeZone: 'UTC' }, ...(formatTick ? { formatTick } : {}) })
    canvas.renderer.render(projection)
    canvas.renderer.paintPending()
    return [...canvas.labels].filter(([, at]) => at >= projection.layout.plot.x).map(([label]) => label)
  }
  const friday = Date.UTC(2026, 8, 4)
  assert.deepEqual(labelsOf([friday, friday + 3 * day, friday + 4 * day]), ['9/4', '9/7', '9/8'])
  assert.deepEqual(labelsOf([Date.UTC(2025, 11, 31), Date.UTC(2026, 0, 2)]), ['12/31/2025', '1/2/2026'])
  assert.deepEqual(labelsOf([friday, friday + 1_800_000].map(moment => moment + 9 * 3_600_000)), ['09:00 AM', '09:30 AM'])
})

test('no two ticks of an axis read the same', t => {
  const labelsOf = (x, y, first, last) => {
    const [projection] = projections(t, {
      coordinate: { kind: 'cartesian', axes: [
        { id: 'x', orientation: 'x', field: 'x', ...x }, { id: 'y', orientation: 'y', field: 'y', ...y },
      ] },
      layers: [{ id: 'readings', kind: 'line', data: [{ id: 1, ...first }, { id: 2, ...last }], xAxis: 'x', yAxis: 'y' }],
    })
    const canvas = canvasRenderer(t, {})
    canvas.renderer.render(projection)
    canvas.renderer.paintPending()
    const [horizontal, vertical] = projection.layout.axes
    const { plot } = projection.layout
    const written = side => [...canvas.labels].filter(([, at]) => side === 'x' ? at >= plot.x : at < plot.x).map(([label]) => label)
    return { x: written('x'), y: written('y'), ticks: { x: horizontal.ticks.length, y: vertical.ticks.length } }
  }
  const temporal = { scale: 'temporal', ticks: 5 }
  const linear = { scale: 'linear', ticks: 5 }
  const hour = 3_600_000
  const cases = [
    // Small steps far from zero, tiny steps and steps in a shortened number.
    [linear, linear, { x: 1, y: 1_000_000 }, { x: 2, y: 1_000_004 }],
    [linear, linear, { x: 1, y: 0.00001 }, { x: 2, y: 0.00005 }],
    [linear, linear, { x: 1, y: 1_234_000 }, { x: 2, y: 1_238_000 }],
    // Hours over several days, days of several years, and parts of a second.
    [temporal, linear, { x: startTime, y: 1 }, { x: startTime + 40 * hour, y: 2 }],
    [temporal, linear, { x: startTime, y: 1 }, { x: startTime + 24 * 365 * 4 * hour, y: 2 }],
    [temporal, linear, { x: startTime, y: 1 }, { x: startTime + 800, y: 2 }],
  ]
  for (const [index, given] of cases.entries()) {
    const labels = labelsOf(...given)
    assert.equal(labels.x.length, labels.ticks.x, `${index}: ${labels.x.join(' | ')}`)
    assert.equal(labels.y.length, labels.ticks.y, `${index}: ${labels.y.join(' | ')}`)
  }
})

test('offscreen charts defer painting and use the latest projection for bitmap reads and reentry', t => {
  const [before, after, revised] = projections(t, timeSeries(119), timeSeries(120), timeSeries(121))
  const canvas = canvasRenderer(t, { observe: true })
  canvas.renderer.render(before)
  canvas.renderer.render(after)
  assert.equal(canvas.paints, 0)
  assert.equal(canvas.pendingFrames, 0)
  canvas.renderer.paintPending()
  assert.equal(canvas.paints, 1)
  assertAligned(canvas.labels.get(clockLabel), axisTick(after, seconds(100)).position)
  canvas.setVisible(true)
  assert.equal(canvas.paints, 1)

  canvas.renderer.render(revised)
  assert.equal(canvas.pendingFrames, 1)
  canvas.setVisible(false)
  assert.equal(canvas.pendingFrames, 0)
  canvas.renderer.render(before)
  assert.equal(canvas.paints, 1)
  canvas.setVisible(true)
  assert.equal(canvas.paints, 2)
  assertAligned(canvas.labels.get(clockLabel), axisTick(before, seconds(100)).position)

  canvas.preference.matches = true
  canvas.renderer.render(after)
  assert.equal(canvas.pendingFrames, 0)
  assertAligned(canvas.labels.get(clockLabel), axisTick(after, seconds(100)).position)
})

test('first visible marks wait for the enter delay while axes stay visible', t => {
  const chart = hourlyBars(18)
  const x = { scale: 'categorical', domain: { kind: 'categorical', values: chart.layers[0].data.map(row => row.x) } }
  const [empty, projection] = projections(t, definition('bar', x, []), chart)
  const canvas = canvasRenderer(t, { observe: true, enterDelay: 120, animateUpdates: false })
  canvas.renderer.render(empty)
  canvas.setVisible(true)
  assert.equal(canvas.pendingTimers, 0)
  canvas.setVisible(false)
  canvas.renderer.render(projection)
  assert.equal(canvas.pendingTimers, 0)
  canvas.setVisible(true)
  assert.ok(canvas.labels.has('18:00'))
  assert.equal(canvas.bars.length, 0)

  canvas.frame(80)
  canvas.setVisible(false)
  assert.equal(canvas.pendingTimers, 0)
  canvas.frame(150)
  canvas.setVisible(true)
  canvas.frame(269)
  assert.equal(canvas.bars.length, 0)
  canvas.frame(270)
  const paintedAt = time => {
    canvas.frame(time)
    return [...canvas.bars]
  }
  const samples = [[paintedAt(325), 0.25], [paintedAt(380), 0.5], [paintedAt(435), 0.75]]
  const finals = paintedAt(490)
  const final = finals.at(-1)
  const offset = barRevealOffset(projection)
  // Each bar eases up from its own start, so the first category rises ahead of the last.
  for (const [bars, progress] of samples) {
    for (const bar of [finals[0], final]) assertAligned(paintedHeight(bars, bar), bar.height * chartRevealProgress(progress, offset(bar)))
  }
  assert.ok(paintedHeight(samples[1][0], finals[0]) > paintedHeight(samples[1][0], final))
  const partial = samples[1][0].find(bar => bar.x === final.x)
  assertAligned(partial.y + partial.height, final.y + final.height)

  canvas.setVisible(false)
  canvas.renderer.render(projection)
  canvas.setVisible(true)
  assert.deepEqual(canvas.bars.at(-1), final)
  assert.equal(canvas.pendingTimers, 0)
  assert.equal(canvas.pendingFrames, 0)
})

test('enabling reduced motion during the enter delay paints the marks immediately', t => {
  const [projection] = projections(t, hourlyBars(18))
  const canvas = canvasRenderer(t, { enterDelay: 120 })
  canvas.renderer.render(projection)
  assert.equal(canvas.bars.length, 0)
  assert.equal(canvas.pendingTimers, 1)

  canvas.setReducedMotion(true)
  assert.ok(canvas.bars.length > 0)
  assert.equal(canvas.pendingTimers, 0)
  assert.equal(canvas.pendingFrames, 0)
})

test('crossing the mark threshold runs enter and leave without changing axes or remounting', t => {
  const [projection, revised] = projections(t, hourlyBars(18), hourlyBars(18, 32))
  const canvas = canvasRenderer(t, { observe: true, threshold: 0.2, enterDelay: 80, leave: true })
  canvas.renderer.render(projection)
  assert.deepEqual(canvas.observerThreshold, [0, 0.2])
  assert.equal(canvas.paints, 0)
  canvas.setVisible(true, 0.19)
  const axes = new Map(canvas.labels)
  assert.ok(axes.has('18:00'))
  assert.equal(canvas.pendingTimers, 0)
  assert.equal(canvas.bars.length, 0)

  canvas.setVisible(true, 0.2)
  assert.equal(canvas.pendingTimers, 1)
  canvas.frame(80)
  canvas.frame(300)
  const full = canvas.bars.at(-1)
  assert.ok(full.height > 0)
  assert.deepEqual(canvas.labels, axes)

  canvas.setVisible(true, 0.19)
  const offset = barRevealOffset(projection)(full)
  canvas.frame(335)
  assertAligned(canvas.bars.at(-1).height, full.height * chartRevealProgress(0.75, offset))
  canvas.frame(370)
  const leaving = canvas.bars.at(-1)
  assertAligned(leaving.height, full.height * chartRevealProgress(0.5, offset))
  assertAligned(leaving.y + leaving.height, full.y + full.height)
  canvas.setVisible(true, 0.25)
  assert.deepEqual(canvas.bars.at(-1), leaving)
  assert.equal(canvas.pendingTimers, 0)
  canvas.frame(630)
  assert.deepEqual(canvas.bars.at(-1), full)

  canvas.setVisible(true, 0.19)
  canvas.frame(770)
  assert.deepEqual(canvas.labels, axes)
  assert.equal(canvas.bars.length, 0)
  assert.equal(canvas.pendingFrames, 0)
  canvas.setVisible(true, 0.25)
  assert.equal(canvas.pendingTimers, 1)
  assert.equal(canvas.bars.length, 0)
  canvas.frame(850)
  canvas.frame(1070)
  assert.deepEqual(canvas.bars.at(-1), full)

  canvas.renderer.render(revised)
  assert.equal(canvas.pendingFrames, 1)
  canvas.frame(1180)
  assert.ok(canvas.bars.at(-1).height > full.height)
  canvas.frame(1290)
  assert.equal(canvas.pendingFrames, 0)
  assert.deepEqual(canvas.labels, axes)
})

test('leaving the viewport cancels drawing and reduced motion settles the current marks', t => {
  const [projection] = projections(t, hourlyBars(18))
  const canvas = canvasRenderer(t, { observe: true, threshold: 0.2, enterDelay: 80, leave: true })
  canvas.renderer.render(projection)
  canvas.setVisible(true, 0.5)
  canvas.frame(80)
  canvas.frame(190)
  assert.ok(canvas.bars.length > 0)
  const paints = canvas.paints
  canvas.setVisible(false)
  canvas.frame(300)
  assert.equal(canvas.paints, paints)
  assert.equal(canvas.pendingFrames, 0)

  canvas.setVisible(true, 0.5)
  canvas.setReducedMotion(true)
  assert.ok(canvas.bars.length > 0)
  assert.equal(canvas.pendingTimers, 0)
  canvas.setReducedMotion(false)
  canvas.setVisible(true, 0.1)
  assert.equal(canvas.pendingFrames, 1)
  canvas.setReducedMotion(true)
  assert.equal(canvas.pendingFrames, 0)
  assert.equal(canvas.bars.length, 0)
  assert.ok(canvas.labels.has('18:00'))
})

test('line painting keeps boundary crossings and skips segments outside the plot', t => {
  const [projection] = projections(t, timeSeries(119))
  const { x, y, width } = projection.layout.plot
  const [batch] = projection.batches
  const row = y + 20
  const positions = Float32Array.of(x - 30, row, x - 15, row, x + 20, row, x + width + 15, row, x + width + 30, row)
  const canvas = canvasRenderer(t)
  canvas.renderer.render({ ...projection, batches: [{ ...batch, positions, offsets: Uint32Array.of(0, 5) }] })
  assert.deepEqual(canvas.lineVertices, [[x + 20, row], [x + width + 15, row]])
})

test('the themed renderer paints native step segments without bridging a missing value', t => {
  const input = definition('line', { scale: 'linear' }, [
    { id: 1, x: 1, y: 20 }, { id: 2, x: 2, y: 40 }, { id: 3, x: 3, y: null },
    { id: 4, x: 4, y: 30 }, { id: 5, x: 5, y: 60 },
  ])
  Object.assign(input.layers[0], { interpolation: 'step-after', missing: 'break' })
  const [projection] = projections(t, input)
  const [series] = projection.batches
  const canvas = canvasRenderer(t)
  canvas.renderer.render(projection)
  assert.equal(series.draw.segments.length, 16)
  assert.deepEqual(canvas.lineVertices, [[series.positions[2], series.positions[1]], [series.positions[2], series.positions[3]],
    [series.positions[6], series.positions[5]], [series.positions[6], series.positions[7]]])
})

test('a filled line uses the zero of its own Y axis', t => {
  const input = definition('line', { scale: 'linear' }, [{ id: 1, x: 1, y: 20 }, { id: 2, x: 2, y: 40 }])
  input.coordinate.axes.push({ id: 'secondary', orientation: 'y', side: 'right', scale: 'linear', field: 'y',
    domain: { kind: 'numeric', minimum: -100, maximum: 100 } })
  input.layers[0].yAxis = 'secondary'
  const [projection] = projections(t, input)
  const zero = projection.layout.axes.find(({ axis }) => axis.id === 'secondary').scale.normalize(0)
  const styles = chartStylePresentation({ area: {} })
  const canvas = canvasRenderer(t, { chartStyles: () => styles })
  canvas.renderer.render(projection)
  const areaEdge = canvas.lineVertices.slice(-2)
  assert.equal(areaEdge.length, 2)
  for (const [, y] of areaEdge) assertAligned(y, zero)
})

test('native range bands and bubble sizes reach the themed renderer', t => {
  const input = definition('band', { scale: 'linear' }, [
    { id: 'first', x: 1, lower: 20, upper: 50 }, { id: 'next', x: 2, lower: 35, upper: 75 },
  ])
  input.layers.push({
    kind: 'scatter', id: 'bubble', xAxis: 'x', yAxis: 'y',
    size: { getValue: row => row.size, maximumRadius: 24 },
    data: [{ id: 'small', x: 1, y: 40, size: 1 }, { id: 'large', x: 2, y: 60, size: 4 }],
  })
  const [projection] = projections(t, input)
  const [band] = projection.batches
  const canvas = canvasRenderer(t)
  canvas.renderer.render(projection)
  assert.ok(band.triangles.length > 0)
  assert.equal(canvas.closedPaths, band.triangles.length / 3)
  assert.deepEqual(canvas.radii, [12, 24])
})

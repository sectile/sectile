import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import test from 'node:test'
import { Window } from 'happy-dom'
import { createChartController } from '@sectile/chart/controller'
import { createChartMotionPlanner } from '@sectile/chart/motion'
import { createChartRadarController } from '@sectile/chart/radar'
import { createDOMChart, tryCreateDOMChart } from '../.verification-dist/chart.js'

const rows = (first, count, value = id => 10 * id) => Array.from({ length: count }, (_, index) => ({ id: first + index, x: `c${first + index}`, y: value(first + index) }))
const bars = data => ({
  coordinate: { kind: 'cartesian', axes: [
    { id: 'x', orientation: 'x', scale: 'categorical' },
    { id: 'y', orientation: 'y', scale: 'linear', domain: { kind: 'numeric', minimum: 0, maximum: 100 } },
  ] },
  layers: [{ id: 'values', kind: 'bar', xAxis: 'x', yAxis: 'y', data }],
})
const linear = createChartMotionPlanner({ duration: 100, easing: progress => progress })

/** A page whose clock and animation frames move only when the test says so. */
function fixture(t, { definition = bars(rows(1, 3)), viewCapabilities, motion = linear, reducedMotion = false, renderPolicy,
  controller = createChartController({ definition, ...(viewCapabilities ? { viewCapabilities } : {}) }), ...options } = {}) {
  const window = new Window({ url: 'https://sectile.dev/chart' })
  const root = window.document.createElement('div')
  const canvas = window.document.createElement('canvas')
  root.append(canvas)
  window.document.body.append(root)
  const box = { x: 0, y: 0, left: 0, top: 0, right: 400, bottom: 200, width: 400, height: 200, toJSON() {} }
  let measures = 0
  root.getBoundingClientRect = () => box
  canvas.getBoundingClientRect = () => { measures += 1; return box }
  let now = 0
  Object.defineProperty(window, 'performance', { configurable: true, value: { now: () => now } })
  const media = { matches: reducedMotion }
  window.matchMedia = () => media
  let pending = null
  let handle = 0
  window.requestAnimationFrame = (callback) => { assert.equal(pending, null, 'one frame at a time'); pending = { callback, handle: ++handle }; return handle }
  window.cancelAnimationFrame = (id) => { if (pending?.handle === id) pending = null }
  const frames = []
  const renderer = {
    capabilities: { canvas2d: true, webgl2: false, asynchronousGPUTiming: false },
    render: (frame) => {
      frames.push({ frame, progress: frame.progress, rectangles: frame.batches.map(batch => Array.from(batch.rectangles ?? [])) })
    },
    getDiagnostics: () => ({ mode: 'canvas2d', uploadedBytes: 0, drawCalls: 1, liveResources: 1 }),
    flush() {},
    disconnect() {},
  }
  const published = []
  const connection = createDOMChart({ root, canvas, controller, renderer, ...(motion ? { motion } : {}), ...(renderPolicy ? { renderPolicy } : {}),
    onProjectionChange: projection => published.push(projection), ...options })
  t.after(() => { connection.disconnect(); controller.dispose(); window.close() })
  return {
    window, root, canvas, controller, connection, frames, published, media, renderer,
    get measures() { return measures },
    get pending() { return pending !== null },
    /** Moves the clock and runs the frame that waits. */
    advance(milliseconds) {
      now += milliseconds
      const next = pending
      pending = null
      assert.ok(next, 'a frame waits')
      next.callback(now)
    },
    wait(milliseconds) { now += milliseconds },
    update: data => assert.ok(controller.replaceDefinition(bars(data)).ok),
  }
}

const heights = ({ rectangles: [values] }) => values.filter((_, index) => index % 4 === 3)
const overlay = chart => chart.root.querySelector('svg').innerHTML

test('a chart moves to a new projection on its own frames and rests on the projection itself', (t) => {
  const chart = fixture(t)
  assert.equal(chart.frames.length, 1)
  assert.equal(chart.frames[0].progress, undefined)
  const before = heights(chart.frames[0])
  chart.update(rows(1, 3, id => 60 + id))
  chart.advance(0)
  assert.equal(chart.published.length, 2)
  const target = chart.connection.getProjection()
  const after = Array.from(target.batches[0].rectangles).filter((_, index) => index % 4 === 3)
  assert.equal(chart.frames.at(-1).progress, 0)
  heights(chart.frames.at(-1)).forEach((height, index) => assert.ok(Math.abs(height - before[index]) < 0.01))
  const measured = chart.measures
  chart.advance(50)
  heights(chart.frames.at(-1)).forEach((height, index) => assert.ok(height > before[index] && height < after[index]))
  assert.equal(chart.connection.getProjection(), target)
  assert.equal(chart.connection.getLifecycleDiagnostics().frames, 1)
  chart.advance(50)
  assert.equal(chart.frames.at(-1).frame, target)
  assert.equal(chart.pending, false)
  assert.equal(chart.published.length, 2, 'a motion publishes its projection once')
  assert.equal(chart.measures, measured, 'a motion measures the page once')
})

test('a chart without a motion, or for a person who wants none, shows a change at once', (t) => {
  for (const options of [{ motion: null }, { reducedMotion: true }]) {
    const chart = fixture(t, options)
    chart.update(rows(1, 3, id => 60 + id))
    chart.advance(0)
    assert.equal(chart.frames.length, 2)
    assert.equal(chart.frames.at(-1).frame, chart.connection.getProjection())
    assert.equal(chart.pending, false)
  }
  const chart = fixture(t)
  chart.update(rows(1, 3, id => 60 + id))
  chart.advance(0)
  chart.media.matches = true
  chart.advance(10)
  assert.equal(chart.frames.at(-1).frame, chart.connection.getProjection())
  assert.equal(chart.pending, false)
})

test('a change on the way starts from what is on screen', (t) => {
  const chart = fixture(t)
  chart.update(rows(1, 3, id => 60 + id))
  chart.advance(0)
  chart.advance(40)
  const onScreen = heights(chart.frames.at(-1))
  chart.update(rows(1, 3, id => 5 * id))
  chart.advance(0)
  heights(chart.frames.at(-1)).forEach((height, index) => assert.ok(Math.abs(height - onScreen[index]) < 0.01))
  chart.advance(99)
  assert.equal(chart.pending, true)
  chart.advance(1)
  assert.equal(chart.frames.at(-1).frame, chart.connection.getProjection())
})

test('a pointer frame during a motion keeps the motion and its clock', (t) => {
  const chart = fixture(t)
  chart.update(rows(1, 3, id => 60 + id))
  chart.advance(0)
  chart.canvas.dispatchEvent(new chart.window.PointerEvent('pointermove', { clientX: 60, clientY: 150 }))
  chart.advance(50)
  assert.equal(chart.frames.at(-1).progress, 0.5)
  assert.equal(chart.controller.getSnapshot().state.activeDatum !== null, true)
  chart.advance(50)
  assert.equal(chart.frames.at(-1).frame, chart.connection.getProjection())
})

test('flush ends a motion, and disconnect leaves no frame and draws nothing more', (t) => {
  const flushed = fixture(t)
  flushed.update(rows(1, 3, id => 60 + id))
  flushed.connection.flush()
  assert.equal(flushed.frames.at(-1).frame, flushed.connection.getProjection())
  assert.equal(flushed.pending, false)
  const removed = fixture(t)
  removed.update(rows(1, 3, id => 60 + id))
  removed.advance(0)
  const drawn = removed.frames.length
  removed.connection.disconnect()
  assert.equal(removed.pending, false)
  assert.equal(removed.frames.length, drawn)
  assert.equal(removed.connection.getLifecycleDiagnostics().frames, 0)
})

test('the view follows a hand without a delay and glides once it lets go', (t) => {
  const definition = bars(rows(1, 12))
  const chart = fixture(t, { definition, viewCapabilities: [{ axisID: 'x', initial: { kind: 'categorical', start: 0, end: 6 } }] })
  const pan = (phase, fraction) => assert.ok(chart.controller.dispatch({ type: 'pan-axis-view', axisID: 'x', fraction, phase }).ok)
  pan('start', 0.2)
  chart.advance(0)
  assert.equal(chart.frames.at(-1).progress, undefined)
  pan('update', 0.2)
  chart.advance(16)
  assert.equal(chart.frames.at(-1).progress, undefined)
  pan('settled', 0.2)
  chart.advance(16)
  assert.equal(chart.frames.at(-1).progress, 0)
})

test('ticks and markers travel with the marks and rest where a chart without a motion has them', (t) => {
  const chart = fixture(t)
  const still = fixture(t, { motion: null })
  const texts = () => [...chart.root.querySelectorAll('[data-chart-overlay="axis-value"]')].map(node => [node.textContent, Number(node.getAttribute('x')), Number(node.getAttribute('opacity') ?? 1)])
  const at = (label) => texts().find(([text]) => text === label)
  for (const { controller } of [chart, still]) assert.ok(controller.dispatch({ type: 'set-cursor', id: 2 }).ok)
  chart.advance(0)
  still.advance(0)
  const marker = () => Number(chart.root.querySelector('[data-chart-overlay="interaction-cursor"]').getAttribute('x'))
  const from = [at('c2')[1], marker()]
  chart.update(rows(2, 3))
  chart.advance(0)
  chart.advance(50)
  const middle = [at('c2')[1], marker()]
  for (const label of ['c1', 'c4']) assert.equal(at(label)[2], 0.5, `${label} fades`)
  chart.advance(50)
  const to = [at('c2')[1], marker()]
  middle.forEach((value, index) => assert.ok(Math.abs(value - (from[index] + to[index]) / 2) < 0.01, `${from[index]} ${value} ${to[index]}`))
  still.update(rows(2, 3))
  still.advance(0)
  assert.equal(overlay(chart), overlay(still))
})

test('the spokes of a radar and their names travel with the series', (t) => {
  const radar = (spokes, maximum = 100) => ({
    spokes: spokes.map(id => ({ id, label: id })), domain: { minimum: 0, maximum },
    series: [{ id: 'a', label: 'a', values: spokes.map(spokeID => ({ id: `a:${spokeID}`, spokeID, value: 50 })) }],
  })
  const chartOf = (options) => {
    const { controller, replace } = createChartRadarController(radar(['north', 'east', 'south', 'west']))
    return { ...fixture(t, { controller, ...options }), replace: definition => assert.ok(replace(definition).ok) }
  }
  const chart = chartOf()
  const still = chartOf({ motion: null })
  const names = () => new Map([...chart.root.querySelectorAll('[data-chart-overlay="radial-spoke-label"]')]
    .map(node => [node.textContent, { x: Number(node.getAttribute('x')), y: Number(node.getAttribute('y')), opacity: Number(node.getAttribute('opacity') ?? 1) }]))
  const from = names()
  const next = radar(['north', 'east', 'southeast', 'south'], 200)
  chart.replace(next)
  chart.advance(0)
  for (const [name, { x, y, opacity }] of names()) {
    const before = from.get(name)
    assert.equal(opacity, before ? 1 : 0, `${name} at the start`)
    if (before) assert.ok(Math.abs(x - before.x) < 0.01 && Math.abs(y - before.y) < 0.01, `${name} starts where it was`)
  }
  chart.advance(50)
  const middle = names()
  chart.advance(50)
  for (const [name, { x, y }] of names()) {
    const before = from.get(name)
    if (!before) continue
    assert.ok(Math.abs(middle.get(name).x - (before.x + x) / 2) < 0.01 && Math.abs(middle.get(name).y - (before.y + y) / 2) < 0.01, `${name} is half way`)
  }
  assert.deepEqual(['southeast', 'west'].map(name => middle.get(name).opacity), [0.5, 0.5])
  still.replace(next)
  still.advance(0)
  assert.equal(overlay(chart), overlay(still))
})

test('a mark that leaves loses its marker at once', (t) => {
  const chart = fixture(t)
  assert.ok(chart.controller.dispatch({ type: 'set-selection', selection: { type: 'points', ids: [1, 2] } }).ok)
  chart.advance(0)
  const markers = () => chart.root.querySelectorAll('[data-chart-overlay="interaction-selection"]').length
  assert.equal(markers(), 2)
  chart.update(rows(2, 3))
  chart.advance(0)
  chart.advance(30)
  assert.equal(markers(), 1)
})

test('a renderer that fails on the way ends the motion, and the next refresh draws the target', (t) => {
  const chart = fixture(t)
  chart.update(rows(1, 3, id => 60 + id))
  chart.advance(0)
  const { render } = chart.renderer
  chart.renderer.render = () => { throw new Error('lost') }
  assert.throws(() => chart.advance(20), /lost/u)
  assert.equal(chart.pending, false)
  chart.renderer.render = render
  chart.connection.refresh()
  assert.equal(chart.frames.at(-1).frame, chart.connection.getProjection())
})

test('an adaptive chart keeps its scale for the length of a motion', (t) => {
  const chart = fixture(t, { renderPolicy: { type: 'adaptive', minimumRenderScale: 0.5, maximumRenderScale: 1, frameBudgetMs: 8 } })
  const { render } = chart.renderer
  let slow = 0
  chart.renderer.render = (frame) => { chart.wait(slow); render(frame) }
  slow = 20
  chart.update(rows(1, 3, id => 60 + id))
  chart.advance(0)
  chart.advance(10)
  assert.ok(chart.frames.at(-1).progress > 0)
  assert.equal(new Set(chart.frames.map(({ frame }) => frame.viewport.devicePixelRatio)).size, 1)
  while (chart.pending && chart.frames.length < 40) chart.advance(30)
  assert.equal(chart.pending, false)
  assert.equal(chart.frames.at(-1).frame.viewport.devicePixelRatio, 0.5)
})

test('no DOM module loads the planner, so a chart without a motion does not carry it', async () => {
  const folder = new URL('../.verification-dist/', import.meta.url)
  const modules = (await readdir(folder, { recursive: true })).filter(name => name.endsWith('.js'))
  assert.ok(modules.length > 0)
  for (const name of modules) assert.doesNotMatch(await readFile(new URL(name, folder), 'utf8'), /@sectile\/chart\/motion/u, name)
})

test('a chart in the way of an invalid motion is refused, and a planner that throws leaves the target on screen', (t) => {
  const chart = fixture(t, { motion: () => { throw new Error('no plan') } })
  const refused = tryCreateDOMChart({ root: chart.root, canvas: chart.canvas, controller: chart.controller, renderer: chart.renderer, motion: 240 })
  assert.equal(refused.ok, false)
  assert.match(refused.error.message, /motion planner/u)
  chart.update(rows(1, 3, id => 60 + id))
  assert.throws(() => chart.advance(0), /no plan/u)
  assert.equal(chart.frames.at(-1).frame, chart.connection.getProjection())
  assert.equal(chart.pending, false)
})

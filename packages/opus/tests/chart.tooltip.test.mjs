import assert from 'node:assert/strict'
import test from 'node:test'
import { createChartController } from '@sectile/chart/controller'
import { queryChartColumn } from '@sectile/chart/query'
import { createChartRadarController } from '@sectile/chart/radar'
import { effectScope, shallowRef } from 'vue'
import { useOverlayLayoutMotion } from '../dist/components/overlay/overlay-layout.motion.js'
import { followChartBounds } from '../dist/components/chart/chart.motion.js'
import { chartPolylineIdentities, createSharedChartTooltip, placeChartTooltipHorizontally, placeChartTooltipNearPoint, resolveChartTooltip, useChartTooltipHoverKey } from '../dist/components/chart/chart-tooltip.js'

const bounds = { start: 8, end: 392, gap: 8 }

test('radar tooltip exposes the spoke and series as well as the observation value', t => {
  const radar = createChartRadarController({
    domain: { kind: 'numeric', minimum: 0, maximum: 100 },
    spokes: [{ id: 'speed', label: 'Speed' }, { id: 'quality', label: 'Quality' }, { id: 'stability', label: 'Stability' }],
    series: [{ id: 'current', label: 'Current', values: [
      { id: 'speed-value', spokeID: 'speed', value: 82 },
      { id: 'quality-value', spokeID: 'quality', value: 65 },
      { id: 'stability-value', spokeID: 'stability', value: 77 },
    ] }],
  })
  const { controller } = radar
  t.after(() => controller.dispose())
  const result = controller.project({ viewport: { width: 400, height: 260 } })
  assert.ok(result.ok)
  const scope = { controller, projection: result.value, definition: controller.getDefinition() }
  const { datum } = resolveChartTooltip(scope, 'speed-value', () => 'Current, Speed, 82', id => {
    const value = radar.getDatum(id)
    return { title: value.spokeLabel, series: value.seriesLabel, value: value.value }
  })
  assert.equal(datum.title, 'Speed')
  assert.equal(datum.series, 'Current')
  assert.equal(datum.value, 82)
  assert.equal(datum.description, '82')
})

test('stacked tooltips show the signed contribution instead of the projected stack endpoint', t => {
  const controller = createChartController({ definition: {
    coordinate: { kind: 'cartesian', axes: [
      { id: 'x', orientation: 'x', scale: 'categorical', field: 'category' },
      { id: 'y', orientation: 'y', scale: 'linear', field: 'amount' },
    ] },
    layers: [
      { id: 'base', kind: 'bar', label: 'Base', xAxis: 'x', yAxis: 'y', placement: { stack: 'net' },
        data: [{ id: 'base-a', category: 'A', amount: 30 }, { id: 'base-b', category: 'B', amount: -20 }] },
      { id: 'extra', kind: 'bar', label: 'Extra', xAxis: 'x', yAxis: 'y', placement: { stack: 'net' },
        data: [{ id: 'extra-a', category: 'A', amount: 12 }, { id: 'extra-b', category: 'B', amount: -5 }] },
    ],
  } })
  t.after(() => controller.dispose())
  const result = controller.project({ viewport: { width: 400, height: 260 } })
  assert.ok(result.ok)
  const scope = { controller, projection: result.value, definition: controller.getDefinition() }
  assert.equal(resolveChartTooltip(scope, 'extra-a').datum.value, 12)
  assert.equal(resolveChartTooltip(scope, 'extra-b').datum.value, -5)
  const shared = createSharedChartTooltip(scope)
  assert.deepEqual(shared.byID.get('extra-b').datum.items.map(({ value }) => value), [-20, -5])
  // Each category owns the plot up to the midpoint between categories.
  const { plot } = result.value.layout
  const first = shared.byID.get('extra-a')
  const second = shared.byID.get('extra-b')
  const midpoint = (first.group.position + second.group.position) / 2
  assert.equal(shared.at({ x: plot.x + 1, y: plot.y + 1 }), first)
  assert.equal(shared.at({ x: midpoint - 1, y: plot.y + 1 }), first)
  assert.equal(shared.at({ x: midpoint + 1, y: plot.y + 1 }), second)
  assert.equal(shared.at({ x: plot.x + plot.width - 1, y: plot.y + 1 }), second)
  assert.equal(shared.at({ x: plot.x - 1, y: plot.y + 1 }), undefined)
  // The renderer marks the group's bars in place, without a guide or a covering band.
  assert.deepEqual([...first.group.ids], ['base-a', 'extra-a'])
  assert.equal(first.group.guide, false)
  assert.equal(first.group.horizontal, false)
  assert.equal(first.anchor.x, first.group.position)
  // The tooltip keeps clear of the painted stack, which is at most 48px wide, rather than its whole slot.
  const base = resolveChartTooltip(scope, 'base-a').bounds
  const extra = resolveChartTooltip(scope, 'extra-a').bounds
  assert.ok(Math.abs(first.bounds.width - 48) < 1e-3)
  assert.ok(first.bounds.x < first.anchor.x && first.anchor.x < first.bounds.x + first.bounds.width)
  assert.ok(Math.abs(first.bounds.y - Math.min(base.y, extra.y)) < 1e-3)
  assert.ok(Math.abs(first.bounds.y + first.bounds.height - Math.max(base.y + base.height, extra.y + extra.height)) < 1e-3)
  assert.equal(first.reach, undefined)
})

function lineTooltip(t, data, groupValue) {
  const controller = createChartController({ definition: {
    coordinate: { kind: 'cartesian', axes: [
      { id: 'x', orientation: 'x', scale: 'temporal', field: 'when' },
      { id: 'y', orientation: 'y', scale: 'linear', field: 'amount', unit: 'KRW' },
    ] },
    layers: [{ id: 'sales', kind: 'line', label: 'Sales', xAxis: 'x', yAxis: 'y',
      data: data.map(([when, amount], index) => ({ id: index, when: Date.parse(when), amount })) }],
  } })
  t.after(() => controller.dispose())
  const result = controller.project({ viewport: { width: 600, height: 260 } })
  assert.ok(result.ok)
  const scope = { controller, projection: result.value, definition: controller.getDefinition() }
  const shared = createSharedChartTooltip(scope, groupValue)
  return data.map((_, id) => {
    const single = resolveChartTooltip(scope, id).datum
    const group = shared.byID.get(id).datum
    if (!groupValue) assert.equal(group.title, single.title)
    return [group.title, single.description]
  })
}

test('a tooltip writes the values of the data whole', t => {
  assert.deepEqual(lineTooltip(t, [['2026-01-05T00:00Z', 1_234_567.25], ['2026-01-06T00:00Z', 0.1 + 0.2]]), [
    ['1/5', '1,234,567.25 KRW'], ['1/6', '0.3 KRW'],
  ])
})

test('a tooltip writes a moment with what tells it from the others of its axis', t => {
  const titles = data => lineTooltip(t, data).map(([title]) => title)
  // Hours over several days say the time, days do not, and days of two years say the year.
  assert.deepEqual(titles([['2026-01-05T09:00Z', 1], ['2026-01-05T15:30Z', 2], ['2026-01-07T09:00Z', 3]]),
    ['1/5, 09:00 AM', '1/5, 03:30 PM', '1/7, 09:00 AM'])
  assert.deepEqual(titles([['2026-01-05T00:00Z', 1], ['2026-01-07T00:00Z', 3]]), ['1/5', '1/7'])
  assert.deepEqual(titles([['2025-12-31T00:00Z', 1], ['2026-12-31T00:00Z', 3]]), ['12/31/2025', '12/31/2026'])
  // Within a day the date is the same for all of them.
  assert.deepEqual(titles([['2026-01-05T09:00Z', 1], ['2026-01-05T09:00:30.250Z', 2]]), ['09:00:00 AM', '09:00:30.250 AM'])
  // Hours gathered into days are titled as those days.
  const day = value => Math.floor(value / 86_400_000) * 86_400_000
  assert.deepEqual(lineTooltip(t, [['2026-01-05T09:00Z', 1], ['2026-01-05T15:30Z', 2], ['2026-01-07T09:00Z', 3]], day).map(([title]) => title),
    ['1/5', '1/5', '1/7'])
})

test('a tooltip writes temporal categories as the moments they are', t => {
  const titles = moments => {
    const controller = createChartController({ definition: {
      coordinate: { kind: 'cartesian', axes: [
        { id: 'x', orientation: 'x', scale: 'categorical', categories: 'temporal' }, { id: 'y', orientation: 'y', scale: 'linear' },
      ] },
      layers: [{ id: 'sales', kind: 'line', xAxis: 'x', yAxis: 'y', data: moments.map((when, index) => ({ id: index, x: Date.parse(when), y: index })) }],
    } })
    t.after(() => controller.dispose())
    const result = controller.project({ viewport: { width: 600, height: 260 } })
    assert.ok(result.ok)
    const scope = { controller, projection: result.value, definition: controller.getDefinition() }
    const shared = createSharedChartTooltip(scope)
    return moments.map((_, id) => {
      // A tick is written for its axis alone, so its text does not name the moment.
      const { title } = resolveChartTooltip(scope, id, () => 'tick').datum
      assert.equal(shared.byID.get(id).datum.title, title)
      return title
    })
  }
  assert.deepEqual(titles(['2026-09-04T00:00Z', '2026-09-07T00:00Z']), ['9/4', '9/7'])
  assert.deepEqual(titles(['2025-12-31T00:00Z', '2026-01-02T00:00Z']), ['12/31/2025', '1/2/2026'])
  assert.deepEqual(titles(['2026-09-04T00:00Z']), ['9/4'])
  assert.deepEqual(titles(['2026-09-04T09:30Z', '2026-09-04T09:35Z']), ['09:30:00 AM', '09:35:00 AM'])
  assert.deepEqual(titles(['2026-09-04T15:55Z', '2026-09-07T09:30Z']), ['9/4, 03:55 PM', '9/7, 09:30 AM'])
})

test('a bar tooltip measures the painted bar inside its slot and honors bar width styles', t => {
  const controller = createChartController({ definition: {
    coordinate: { kind: 'cartesian', axes: [
      { id: 'x', orientation: 'x', scale: 'categorical', field: 'category' },
      { id: 'y', orientation: 'y', scale: 'linear', field: 'amount' },
    ] },
    layers: [{ id: 'requests', kind: 'bar', label: 'Requests', xAxis: 'x', yAxis: 'y',
      data: [{ id: 'web', category: 'Web', amount: 18 }, { id: 'app', category: 'App', amount: 28 }] }],
  } })
  t.after(() => controller.dispose())
  const result = controller.project({ viewport: { width: 600, height: 260 } })
  assert.ok(result.ok)
  const scope = { controller, projection: result.value, definition: controller.getDefinition() }
  const slot = result.value.batches.find(batch => batch.type === 'rectangle').rectangles
  const painted = resolveChartTooltip(scope, 'web').bounds
  assert.ok(slot[2] > 100)
  assert.ok(Math.abs(painted.width - 48) < 1e-3)
  assert.ok(Math.abs(painted.x + painted.width / 2 - (slot[0] + slot[2] / 2)) < 1e-3)
  const styled = resolveChartTooltip(scope, 'web', undefined, undefined, undefined, undefined,
    { options: { bar: { widthRatio: 0.5 } } }).bounds
  assert.ok(Math.abs(styled.width - slot[2] / 2) < 1e-3)
  const adjoining = resolveChartTooltip(scope, 'web', undefined, undefined, undefined, undefined, { adjoining: true }).bounds
  assert.ok(Math.abs(adjoining.width - (slot[2] - 1.5)) < 1e-3)
})

test('a shared line tooltip draws a guide through the vertices of its column', t => {
  const controller = createChartController({ definition: {
    coordinate: { kind: 'cartesian', axes: [
      { id: 'x', orientation: 'x', scale: 'categorical', field: 'day' },
      { id: 'y', orientation: 'y', scale: 'linear', field: 'value' },
    ] },
    layers: ['web', 'app'].map((series, offset) => ({ id: series, kind: 'line', label: series, xAxis: 'x', yAxis: 'y',
      data: ['mon', 'tue', 'wed'].map((day, index) => ({ id: `${series}-${day}`, day, value: 10 + index * 5 + offset * 3 })) })),
  } })
  t.after(() => controller.dispose())
  const result = controller.project({ viewport: { width: 400, height: 260 } })
  assert.ok(result.ok)
  const shared = createSharedChartTooltip({ projection: result.value, definition: controller.getDefinition() })
  const target = shared.byID.get('app-tue')
  assert.deepEqual([...target.group.ids].sort(), ['app-tue', 'web-tue'])
  assert.equal(target.group.guide, true)
  assert.equal(target.reach, undefined)
  assert.equal(target.bounds, undefined)
  assert.deepEqual(target.datum.items.map(({ series }) => series), ['web', 'app'])
})

test('a box plot tooltip resolves a whisker or median hit to the box it belongs to', t => {
  const controller = createChartController({ definition: {
    coordinate: { kind: 'cartesian', axes: [
      { id: 'x', orientation: 'x', scale: 'categorical', field: 'category' },
      { id: 'y', orientation: 'y', scale: 'linear' },
    ] },
    layers: [{ id: 'spread', kind: 'box', label: 'Latency', xAxis: 'x', yAxis: 'y', data: [
      { id: 'store', category: 'Store', summary: [80, 115, 142, 201, 300] },
      { id: 'search', category: 'Search', summary: [46, 89, 131, 164, 236] },
    ] }],
  } })
  t.after(() => controller.dispose())
  const result = controller.project({ viewport: { width: 400, height: 260 } })
  assert.ok(result.ok)
  const projection = result.value
  const scope = { controller, projection, definition: controller.getDefinition() }
  const strokes = projection.batches.findIndex(batch => batch.type === 'polyline')
  const body = projection.batches.findIndex(batch => batch.type === 'rectangle')
  assert.ok(strokes >= 0 && body >= 0)
  // The last box's upper cap is a late segment, past the number of box vertices.
  const segment = projection.batches[strokes].draw.endpoints.length / 2 - 1
  const hit = { kind: 'datum', id: 'search', identityIndex: projection.identities.indexOf('search'),
    layerIndex: 0, batchIndex: strokes, primitiveIndex: segment, distanceSquared: 0 }
  const fromHit = resolveChartTooltip(scope, hit)
  const fromID = resolveChartTooltip(scope, 'search')
  assert.ok(Number.isFinite(fromHit.anchor.x) && Number.isFinite(fromHit.anchor.y))
  assert.deepEqual(fromHit.anchor, fromID.anchor)
  assert.equal(fromHit.datum.markKind, 'box')
  const rectangles = projection.batches[body].rectangles
  // A box body is painted at its projected size.
  assert.deepEqual(fromHit.bounds, { x: rectangles[4], y: rectangles[5], width: rectangles[6], height: rectangles[7] })
})

const at = position => ({ start: position, end: position })

test('a chart tooltip beside a wide mark keeps the mark uncovered where it fits', () => {
  assert.deepEqual(placeChartTooltipHorizontally({ start: 160, end: 240 }, 80, bounds, 'right'), { side: 'right', x: 248 })
  assert.deepEqual(placeChartTooltipHorizontally({ start: 300, end: 380 }, 80, bounds, 'right'), { side: 'left', x: 212 })
})

test('a chart tooltip keeps its side as its content changes near the canvas edge', () => {
  const wide = placeChartTooltipHorizontally(at(300), 100, bounds, 'right')
  const narrow = placeChartTooltipHorizontally(at(300), 76, bounds, wide.side)
  const wider = placeChartTooltipHorizontally(at(300), 104, bounds, narrow.side)
  const oppositeEdge = placeChartTooltipHorizontally(at(42), 104, bounds, wider.side)

  assert.deepEqual(wide, { side: 'left', x: 192 })
  assert.deepEqual(narrow, { side: 'left', x: 216 })
  assert.deepEqual(wider, { side: 'left', x: 188 })
  assert.deepEqual(oppositeEdge, { side: 'right', x: 50 })
})

test('a chart tooltip stays inside the canvas when neither side can fit its full width', () => {
  assert.deepEqual(placeChartTooltipHorizontally(at(200), 320, bounds, 'left'), { side: 'left', x: 8 })
  assert.deepEqual(placeChartTooltipHorizontally(at(200), 320, bounds, 'right'), { side: 'right', x: 72 })
})

test('a passing hit on an overlapping chart mark keeps the presented tooltip target', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const scope = effectScope()
  t.after(() => scope.stop())
  const hit = shallowRef('line')
  const presented = scope.run(() => useChartTooltipHoverKey(hit, () => true))

  hit.value = 'bar'
  t.mock.timers.tick(16)
  assert.equal(presented.value, 'line')
  hit.value = 'line'
  t.mock.timers.tick(32)
  assert.equal(presented.value, 'line')
})

test('chart tooltip pointer retargeting follows continuous movement and yields to keyboard focus', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const scope = effectScope()
  t.after(() => scope.stop())
  const hit = shallowRef()
  const pointer = shallowRef(true)
  const presented = scope.run(() => useChartTooltipHoverKey(hit, () => pointer.value))

  hit.value = 'first'
  assert.equal(presented.value, 'first')
  hit.value = 'second'
  t.mock.timers.tick(16)
  hit.value = 'third'
  t.mock.timers.tick(16)
  assert.equal(presented.value, 'third')

  hit.value = 'fourth'
  pointer.value = false
  assert.equal(presented.value, 'fourth')
  pointer.value = true
  hit.value = 'fifth'
  hit.value = undefined
  t.mock.timers.tick(32)
  assert.equal(presented.value, undefined)
})

test('style-positioned chart overlays start moving before the next paint', t => {
  const scope = effectScope()
  t.after(() => scope.stop())
  const noop = () => {}
  const media = { matches: false, addEventListener: noop, removeEventListener: noop }
  let pendingFrame
  let notify
  let x = 20
  const played = []
  const view = {
    matchMedia: () => media,
    MutationObserver: class {
      constructor(callback) { notify = callback }
      observe() {}
      disconnect() {}
    },
    requestAnimationFrame(callback) { pendingFrame = callback; return 1 },
    cancelAnimationFrame() { pendingFrame = undefined },
    addEventListener: noop,
    removeEventListener: noop,
    getComputedStyle: () => ({
      position: 'absolute', visibility: 'visible', transform: 'none', width: '80px', height: '40px',
      getPropertyValue: name => name === '--opus-motion-standard' ? '220ms' : 'ease-out',
    }),
  }
  const document = { defaultView: view, timeline: { currentTime: 16 }, addEventListener: noop }
  const outer = {
    ownerDocument: document, offsetParent: null, dataset: { state: 'open' }, isConnected: true,
    hasAttribute: () => false,
  }
  const surface = {
    parentElement: outer, offsetWidth: 80, offsetHeight: 40, isConnected: true,
    getBoundingClientRect: () => ({ x, y: 0, width: 80, height: 40 }),
    setAttribute: noop,
    removeAttribute: noop,
    animate(keyframes, options) {
      played.push({ keyframes, options })
      return { cancel: noop, playState: 'running' }
    },
  }
  scope.run(() => useOverlayLayoutMotion(() => outer, () => surface, { retargetOnStyleChange: true }))
  const paint = pendingFrame
  pendingFrame = undefined
  paint()
  assert.equal(pendingFrame, undefined)
  assert.equal(played.length, 0)

  x = 120
  notify([{ target: outer, attributeName: 'style' }])
  assert.equal(played.length, 1)
  assert.equal(played[0].keyframes[0].translate, '-100px 0px')
  assert.equal(played[0].options.duration, 220)

  media.matches = true
  x = 220
  notify([{ target: outer, attributeName: 'style' }])
  assert.equal(played.length, 1)
})

test('line tooltips pick the x column first and keep the series until another is clearly closer', t => {
  const controller = createChartController({ definition: {
    coordinate: { kind: 'cartesian', axes: [
      { id: 'x', orientation: 'x', scale: 'linear', field: 'day' },
      { id: 'y', orientation: 'y', scale: 'linear', field: 'value', domain: { kind: 'numeric', minimum: 0, maximum: 100 } },
    ] },
    layers: [
      { id: 'high', kind: 'line', label: 'High', xAxis: 'x', yAxis: 'y',
        data: [0, 1, 2, 3, 4].map(day => ({ id: `high-${day}`, day, value: 60 })) },
      { id: 'low', kind: 'line', label: 'Low', xAxis: 'x', yAxis: 'y',
        data: [0, 1, 2, 3, 4].map(day => ({ id: `low-${day}`, day, value: 40 })) },
    ],
  } })
  t.after(() => controller.dispose())
  const result = controller.project({ viewport: { width: 400, height: 260 } })
  assert.ok(result.ok)
  const projection = result.value
  const scope = { controller, projection, definition: controller.getDefinition() }
  const high = resolveChartTooltip(scope, 'high-2').anchor
  const low = resolveChartTooltip(scope, 'low-2').anchor
  const middle = (high.y + low.y) / 2

  assert.deepEqual(chartPolylineIdentities(projection).has('low-4'), true)
  // The tooltip takes the owner's column query with its default slack and hysteresis.
  assert.equal(queryChartColumn(projection, { x: high.x + 10, y: high.y - 40 })?.id, 'high-2')
  // Slightly nearer the lower line: a fresh pointer takes it, the current series is kept.
  const nearLow = { x: high.x, y: middle + 5 }
  const previousLayerIndex = queryChartColumn(projection, { x: high.x, y: high.y }).layerIndex
  assert.equal(queryChartColumn(projection, nearLow)?.id, 'low-2')
  assert.equal(queryChartColumn(projection, { ...nearLow, previousLayerIndex })?.id, 'high-2')
  assert.equal(queryChartColumn(projection, { x: high.x, y: low.y })?.id, 'low-2')
  assert.equal(queryChartColumn(projection, { x: -50, y: high.y }), null)
})

test('a point tooltip sits diagonally off the mark and moves with every mark it describes', () => {
  const area = { left: 8, top: 8, right: 392, bottom: 252, offset: 16 }
  const size = { width: 120, height: 60 }
  const start = { side: 'right', vertical: 'below' }

  assert.deepEqual(placeChartTooltipNearPoint({ x: 100, y: 50 }, size, area, start),
    { x: 116, y: 66, side: 'right', vertical: 'below' })
  assert.deepEqual(placeChartTooltipNearPoint({ x: 100, y: 220 }, size, area, start),
    { x: 116, y: 144, side: 'right', vertical: 'above' })
  // Near the middle the previous vertical side holds.
  assert.equal(placeChartTooltipNearPoint({ x: 100, y: 140 }, size, area, { side: 'right', vertical: 'above' }).vertical, 'above')
  // A nearby mark still moves the panel by the same offset, rather than leaving it where it was.
  assert.deepEqual(placeChartTooltipNearPoint({ x: 150, y: 50 }, size, area, start),
    { x: 166, y: 66, side: 'right', vertical: 'below' })
  assert.deepEqual(placeChartTooltipNearPoint({ x: 240, y: 60 }, size, area, start),
    { x: 256, y: 76, side: 'right', vertical: 'below' })
  assert.deepEqual(placeChartTooltipNearPoint({ x: 360, y: 50 }, size, area, start),
    { x: 224, y: 66, side: 'left', vertical: 'below' })
})

test('a chart tooltip follows its target faster from farther away and lands exactly', () => {
  const at = x => ({ x, y: 0, width: 100, height: 40 })
  const far = followChartBounds(at(0), at(100), 16).bounds.x
  const near = followChartBounds(at(90), at(100), 16).bounds.x - 90
  assert.ok(far > 10 && far < 15)
  assert.ok(Math.abs(far / near - 10) < 1e-9)
  assert.deepEqual(followChartBounds(at(99.9), at(100), 16), { bounds: at(100), settled: true })
  // A stalled frame does not jump the whole way.
  assert.ok(followChartBounds(at(0), at(100), 1_000).bounds.x < 50)
})

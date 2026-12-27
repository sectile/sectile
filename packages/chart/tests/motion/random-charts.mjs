import assert from 'node:assert/strict'
import { createChartController } from '../../.verification-dist/controller.js'
import { createChartFlowController } from '../../.verification-dist/flow.js'
import { createChartHierarchyController } from '../../.verification-dist/hierarchy.js'
import { createChartRadarController } from '../../.verification-dist/radar.js'

export const viewport = { width: 640, height: 320 }
const day = 86_400_000

/** A small repeatable source of random numbers. */
export function createRandom(seed) {
  let state = seed >>> 0
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0
    let value = Math.imul(state ^ (state >>> 15), 1 | state)
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296
  }
  return {
    next,
    integer: (minimum, maximum) => minimum + Math.floor(next() * (maximum - minimum + 1)),
    chance: share => next() < share,
    pick: values => values[Math.floor(next() * values.length)],
  }
}

const cartesian = (x, y, layers) => ({
  coordinate: { kind: 'cartesian', axes: [{ id: 'x', orientation: 'x', ...x }, { id: 'y', orientation: 'y', ...y }] },
  layers: layers.map(layer => ({ xAxis: 'x', yAxis: 'y', ...layer })),
})

/** Rows of a window that rolls on, grows, shrinks and loses rows in its middle. */
function createWindow(random) {
  let first = random.integer(0, 5)
  let count = random.integer(2, 14)
  return () => {
    const change = random.integer(0, 5)
    if (change < 3) first += change
    else if (change === 3) count = Math.max(1, count + random.integer(-3, 3))
    const drop = random.chance(0.25) ? first + random.integer(0, count - 1) : null
    const rows = Array.from({ length: count }, (_, index) => first + index).filter(row => row !== drop)
    return rows.length ? rows : [first]
  }
}

function position(scale, row) {
  if (scale === 'categorical') return `c${row}`
  return scale === 'temporal' || scale === 'dates' ? row * day : row
}

function rollingDomain(random, scale, rows) {
  if (scale === 'dates') return { scale: 'categorical', categories: 'temporal' }
  if (scale === 'categorical' || random.chance(0.3)) return { scale }
  const [minimum, maximum] = [rows[0], rows[0] + 10].map(row => position(scale, row))
  return { scale, domain: { kind: scale === 'temporal' ? 'temporal' : 'numeric', minimum, maximum } }
}

const linear = { scale: 'linear' }
const cartesianCharts = {
  line: (random) => {
    const broken = random.chance(0.3)
    return { kind: 'line', interpolation: random.chance(0.6) ? 'linear' : 'step-after', ...(broken ? { missing: 'break' } : {}),
      row: () => ({ y: broken && random.chance(0.15) ? null : random.integer(0, 90) }) }
  },
  scatter: random => ({ kind: 'scatter', ...(random.chance(0.5) ? { size: { getValue: ({ size }) => size, maximumRadius: 18 } } : {}),
    row: () => ({ y: random.integer(0, 90), size: random.integer(1, 9) }) }),
  band: random => ({ kind: 'band', row: () => ({ lower: random.integer(0, 30), upper: random.integer(30, 90) }) }),
  candlestick: random => ({ kind: 'candlestick', row: () => ({ low: random.integer(0, 9), open: random.integer(10, 40), close: random.integer(10, 40), high: random.integer(41, 60) }) }),
  box: random => ({ kind: 'box', row: () => ({ summary: Array.from({ length: 5 }, () => random.integer(0, 90)).sort((a, b) => a - b) }) }),
}

function cartesianChart(kind, random) {
  const window = createWindow(random)
  const scale = kind === 'box' ? 'categorical' : random.pick(kind === 'band' ? ['linear', 'temporal'] : ['linear', 'temporal', 'categorical', 'dates'])
  return () => {
    const rows = window()
    const layers = Array.from({ length: random.integer(1, 2) }, (_, index) => {
      const { row, ...layer } = cartesianCharts[kind](random)
      return { ...layer, id: `s${index}`, data: rows.map(at => ({ id: `s${index}:${at}`, x: position(scale, at), ...row() })) }
    })
    return cartesian(rollingDomain(random, scale, rows), linear, random.chance(0.2) ? layers.toReversed() : layers)
  }
}

function barChart(random) {
  const window = createWindow(random)
  const horizontal = random.chance(0.5)
  const placement = random.pick([undefined, 'grouped', { stack: 'all' }])
  return () => {
    const rows = window()
    const layers = Array.from({ length: placement === undefined ? 1 : random.integer(1, 3) }, (_, index) => ({
      id: `s${index}`, kind: 'bar', ...(horizontal ? { orientation: 'horizontal' } : {}), ...(placement === undefined ? {} : { placement }),
      ...(random.chance(0.5) ? { body: { ratio: 0.7, maximum: 40 } } : {}),
      data: rows.map((at) => {
        const [category, value] = [`c${at}`, random.integer(placement?.stack ? 0 : -40, 90)]
        return { id: `s${index}:${at}`, x: horizontal ? value : category, y: horizontal ? category : value }
      }),
    }))
    const category = { scale: 'categorical' }
    return cartesian(horizontal ? linear : category, horizontal ? category : linear, layers)
  }
}

function intervalChart(random) {
  const window = createWindow(random)
  return () => {
    const rows = window()
    return cartesian(rollingDomain(random, 'temporal', rows), { scale: 'categorical' }, [{ id: 'jobs', kind: 'interval',
      data: rows.map(at => ({ id: at, start: at * day, end: (at + random.integer(1, 3)) * day, lane: `lane ${at % 3}` })) }])
  }
}

function waterfallChart(random) {
  const window = createWindow(random)
  return () => cartesian({ scale: 'categorical' }, linear, [{ id: 'balance', kind: 'waterfall', openingValue: random.integer(0, 60),
    data: [...window().map(at => ({ id: at, category: `c${at}`, role: 'change', delta: random.integer(-20, 30) })), { id: 'total', category: 'total', role: 'total' }] }])
}

function heatmapChart(random) {
  const window = createWindow(random)
  const scale = random.pick(['categorical', 'linear'])
  const projection = random.chance(0.3) ? { kind: 'aggregate', reduction: 'mean' } : 'raw'
  return () => cartesian({ scale }, { scale }, [{ id: 'heat', kind: 'heatmap', projection,
    data: window().flatMap(at => [0, 1, 2].map(row => ({ id: `${at}:${row}`, x: position(scale, at), y: position(scale, row), value: random.integer(0, 99) }))) }])
}

function shareChart(random) {
  const window = createWindow(random)
  const kind = random.pick(['pie', 'donut'])
  return () => ({ coordinate: { kind: 'radial' }, layers: [{ id: 'share', kind, data: window().map(id => ({ id, value: random.integer(1, 40), label: `${id}` })) }] })
}

function flowDefinition(random) {
  const sources = ['a', 'b', 'c'].slice(0, random.integer(1, 3))
  const targets = ['x', 'y', 'z'].slice(0, random.integer(1, 3))
  return {
    stages: [{ id: 'from', nodes: sources.map(id => ({ id })) }, { id: 'to', nodes: targets.map(id => ({ id })) }],
    links: sources.flatMap((source, row) => targets.filter((_, column) => row === column % sources.length || random.chance(0.6))
      .map(target => ({ id: `${source}-${target}`, source, target, weight: random.integer(1, 60) }))),
  }
}

function radarDefinition(random) {
  const names = ['speed', 'range', 'cost', 'weight', 'comfort', 'noise', 'reach']
  const dropped = random.integer(0, 4)
  while (names.length > 7 - dropped) names.splice(random.integer(0, names.length - 1), 1)
  const spokes = names.map(id => ({ id, label: id }))
  return { spokes, domain: { minimum: 0, maximum: random.pick([100, 100, 160]) }, series: ['a', 'b', 'c'].slice(0, random.integer(1, 3)).map(id => ({
    id, fill: id !== 'b', values: spokes.map(spoke => ({ id: `${id}:${spoke.id}`, spokeID: spoke.id, value: random.integer(0, 100) })) })) }
}

function hierarchyDefinition(random, layout) {
  const some = values => values.filter((_, index) => index === values.length - 1 || random.chance(0.7))
  return { layout, nodes: [{ id: 'root', parentID: null }, ...some(['a', 'b', 'c', 'd']).flatMap(id => [{ id, parentID: 'root' },
    ...some([0, 1, 2, 3]).map(index => ({ id: `${id}${index}`, parentID: id, weight: random.integer(1, 30) }))])] }
}

function specialChart(create, define) {
  let chart
  return {
    next() {
      const definition = define()
      if (!chart) chart = create(definition)
      else assert.ok(chart.replace(definition).ok)
      return chart.controller
    },
    dispose: () => chart?.controller.dispose(),
  }
}

function plainChart(define) {
  let controller
  return {
    next() {
      const definition = define()
      if (!controller) controller = createChartController({ definition })
      else {
        const result = controller.replaceDefinition(definition)
        assert.ok(result.ok, result.ok ? '' : result.error.message)
      }
      return controller
    },
    dispose: () => controller?.dispose(),
  }
}

export const chartKinds = {
  ...Object.fromEntries(Object.keys(cartesianCharts).map(kind => [kind, random => plainChart(cartesianChart(kind, random))])),
  bar: random => plainChart(barChart(random)),
  interval: random => plainChart(intervalChart(random)),
  waterfall: random => plainChart(waterfallChart(random)),
  heatmap: random => plainChart(heatmapChart(random)),
  share: random => plainChart(shareChart(random)),
  flow: random => specialChart(createChartFlowController, () => flowDefinition(random)),
  radar: random => specialChart(createChartRadarController, () => radarDefinition(random)),
  treemap: random => specialChart(createChartHierarchyController, () => hierarchyDefinition(random, 'treemap')),
  sunburst: random => specialChart(createChartHierarchyController, () => hierarchyDefinition(random, 'sunburst')),
}

/** The projections of one chart whose data changes `updates` times. */
export function randomProjections(kind, seed, updates) {
  const random = createRandom(seed)
  const chart = chartKinds[kind](random)
  try {
    return Array.from({ length: updates + 1 }, () => {
      const controller = chart.next()
      const result = controller.project({ viewport })
      assert.ok(result.ok, result.ok ? '' : `${kind} ${seed}: ${result.error.message}`)
      const definition = controller.getDefinition()
      return { projection: result.value, frame: definition ? { ...result.value, definition } : result.value }
    })
  } finally {
    chart.dispose()
  }
}

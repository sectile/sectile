import assert from 'node:assert/strict'
import test from 'node:test'
import { createChartDefinition, replaceChartDefinition } from '../../.verification-dist/definition.js'
import { getChartDatumInfo } from '../../.verification-dist/model.js'
import {
  cloneChartProjection,
  createChartProjection,
  tryCreateChartProjection,
} from '../../.verification-dist/projection.js'
import { hitTestChartProjection } from '../../.verification-dist/query.js'
import { createChartAxisViewState } from '../../.verification-dist/view.js'

const axes = [
  { id: 'x', orientation: 'x', scale: 'linear' },
  { id: 'y', orientation: 'y', scale: 'linear' },
]

test('grouped bars leave fixed slots next to stacks as categories enter and leave the view', () => {
  const makeLayer = (id, placement, categories) => ({ id, kind: 'bar', placement, xAxis: 'x', yAxis: 'y',
    data: categories.map((x) => ({ id: `${id}-${x}`, x, y: 5 })) })
  const source = createChartDefinition({
    coordinate: { kind: 'cartesian', axes: [
      { id: 'x', orientation: 'x', scale: 'categorical' }, { id: 'y', orientation: 'y', scale: 'linear' },
    ] },
    layers: [
      makeLayer('observed', 'grouped', ['A', 'B']), makeLayer('base', { stack: 'total' }, ['A', 'B']),
      makeLayer('adjusted', { stack: 'total' }, ['A', 'B']), makeLayer('forecast', 'grouped', ['B']),
    ],
  })
  const [observed, base, adjusted, forecast] = source.model.toModel().layers
  const categorySpan = ({ x1, x2 }) => [x1, x2]
  assert.deepEqual(observed.data.map(categorySpan), [[0, 1 / 3], [1, 1 + 1 / 3]])
  assert.deepEqual(base.data.map(categorySpan), adjusted.data.map(categorySpan))
  assert.deepEqual(forecast.data.map(categorySpan), [[1 + 2 / 3, 2]])
  const view = createChartAxisViewState(source.axes, [{ axisID: 'x', initial: { kind: 'categorical', start: 1, end: 2 } }])
  for (const width of [300, 660]) {
    const frame = createChartProjection(source, { viewport: { width, height: 240 }, view })
    assert.deepEqual(frame.layout.axes[0].axis.domain.values, ['B'])
    const batch = frame.batches.find(({ layerIndex }) => layerIndex === 3)
    const [x, y, w, h] = batch.rectangles
    const point = { x: x + w / 2, y: y + h / 2, maximumHits: 1 }
    assert.equal(hitTestChartProjection(frame, point)[0].id, 'forecast-B')
  }
})

test('temporal intervals retain a crossing range, overlap order and one-pixel milestones', () => {
  const definition = {
    coordinate: { kind: 'cartesian', axes: [
      { id: 'time', orientation: 'x', scale: 'temporal' }, { id: 'lane', orientation: 'y', scale: 'categorical' },
    ] },
    layers: [{ id: 'builds', kind: 'interval', xAxis: 'time', yAxis: 'lane', data: [
      { id: 'crossing', start: new Date(0), end: 100, lane: 'Build' },
      { id: 'front', start: 40, end: new Date(55), lane: 'Build' },
      { id: 'milestone', start: 45, end: 45, lane: 'Review' },
      { id: 'offscreen', start: 90, end: 99, lane: 'Review' },
    ] }],
  }
  const chart = createChartDefinition(definition)
  assert.deepEqual(chart.axes[0].domain, { kind: 'temporal', minimum: 0, maximum: 100 })
  const view = createChartAxisViewState(chart.axes, [{ axisID: 'time', initial: { kind: 'continuous', minimum: 44, maximum: 63 } }])
  const viewport = { width: 400, height: 240 }
  const projection = createChartProjection(chart, { viewport, view })
  const { plot, axes } = projection.layout
  const batch = projection.batches[0]
  assert.equal(batch.hit, 'exact')
  assert.deepEqual(batch.representatives.map(({ id }) => id), ['crossing', 'front', 'milestone'])
  assert.equal(batch.rectangles[0], plot.x)
  assert.equal(batch.rectangles[2], plot.width)
  assert.equal(batch.rectangles[10], 1)
  const query = (time, lane, radius) => hitTestChartProjection(projection, { x: axes[0].scale.normalize(time),
    y: axes[1].scale.normalize(lane), ...(radius === undefined ? {} : { radius }), maximumHits: 1 })[0]?.id
  assert.equal(query(50, 'Build'), 'front')
  assert.equal(query(60, 'Build'), 'crossing')
  assert.equal(query(45, 'Review'), 'milestone')
  assert.equal(query(46, 'Review', 40), undefined)
  assert.equal(tryCreateChartProjection(chart, { viewport, view, maximumRepresentatives: 2 }).ok, false)
  for (const end of [-1, new Date(NaN)]) {
    assert.throws(() => createChartDefinition({ ...definition, layers: [{ ...definition.layers[0], data: [
      { ...definition.layers[0].data[0], end },
    ] }] }))
  }
})

test('waterfalls compute signed prefix balances and retain them in a narrowed viewport', () => {
  const data = [{ id: 'down', category: 'A', role: 'change', delta: -15 }, { id: 'up', category: 'B', role: 'change', delta: 5 },
    { id: 'total', category: 'C', role: 'total' }, { id: 'zero', category: 'D', role: 'change', delta: 0 }]
  const definition = { coordinate: { kind: 'cartesian', axes: [
    { id: 'x', orientation: 'x', scale: 'categorical', domain: { kind: 'categorical', values: ['A', 'B', 'C', 'D'] } },
    { id: 'y', orientation: 'y', scale: 'linear' },
  ] }, layers: [{ id: 'balance', kind: 'waterfall', xAxis: 'x', yAxis: 'y', openingValue: 100, data }] }
  const source = createChartDefinition(definition)
  const ranges = ({ model }) => model.toModel().layers[0].data.map(({ y1, y2 }) => [y1, y2])
  assert.deepEqual(ranges(source), [[100, 85], [85, 90], [0, 90], [90, 90]])
  assert.deepEqual(source.axes[1].domain, { kind: 'numeric', minimum: 0, maximum: 100 })
  assert.deepEqual(getChartDatumInfo(source.model, 'down'), { id: 'down', layerID: 'balance', kind: 'waterfall', x: 'A', y: 85,
    start: 100, end: 85, role: 'change', balance: 85, delta: -15 })
  const view = createChartAxisViewState(source.axes, [{ axisID: 'x', initial: { kind: 'categorical', start: 1, end: 3 } }])
  const frame = createChartProjection(source, { viewport: { width: 400, height: 240 }, view })
  const visible = frame.batches[0]
  const at = visible.representatives.findIndex(({ id }) => id === 'up') * 4
  const [x, y, width, height] = visible.rectangles.subarray(at, at + 4)
  assert.equal(hitTestChartProjection(frame, { x: x + width / 2, y: y + height / 2 })[0].id, 'up')
  assert.ok(Math.abs(frame.layout.axes[1].scale.invert(y) - 90) < 0.0001)
  const update = (rows) => replaceChartDefinition(source, { ...definition, layers: [{ ...definition.layers[0], data: rows }] })
  const changed = update([{ ...data[0], delta: -35 }, ...data.slice(1)])
  assert.deepEqual(ranges(changed), [[100, 65], [65, 70], [0, 70], [70, 70]])
  const subtotal = update([data[0], data[1], { ...data[2], role: 'subtotal' }, data[3]])
  assert.deepEqual(ranges(subtotal), ranges(source))
  assert.equal(getChartDatumInfo(subtotal.model, 'total').role, 'subtotal')
  assert.throws(() => update([data[1], data[0]]), /order/u)
  assert.throws(() => update([data[0], { ...data[0], id: 'duplicate' }]), /one datum/u)
  assert.throws(() => update(data.slice(0, 2).map((row) => ({ ...row, delta: Number.MAX_VALUE }))), /finite/u)
})

test('explicit null breaks preserve disconnected runs, singleton identities and bounded envelopes', () => {
  const input = (data, missing) => ({ coordinate: { kind: 'cartesian', axes }, layers: [
    { id: 'broken', kind: 'line', missing, xAxis: 'x', yAxis: 'y', data },
  ] })
  const data = [
    { id: 'leading', x: -1, y: null }, { id: 'start', x: 0, y: 3 }, { id: 'same-x', x: 0, y: 2 },
    { id: 'crest', x: 1, y: 5 }, { id: 'left', x: 2, y: 3 }, { id: 'gap', x: 7, y: null }, { id: 'gap-2', x: 8, y: null },
    { id: 'right', x: 14, y: 3 }, { id: 'finish', x: 16, y: 3 }, { id: 'gap-3', x: 17, y: null },
    { id: 'singleton', x: 18, y: 4 }, { id: 'trailing', x: 20, y: null },
  ]
  const chart = createChartDefinition(input(data, 'break'))
  assert.deepEqual(chart.model.identities, ['start', 'same-x', 'crest', 'left', 'right', 'finish', 'singleton'])
  assert.deepEqual(chart.axes[0].domain, { kind: 'numeric', minimum: -5, maximum: 20 })
  const viewport = { width: 600, height: 240 }
  const frame = createChartProjection(chart, { viewport })
  assert.deepEqual(frame.batches.map(({ type }) => type), ['polyline', 'point'])
  assert.deepEqual([...frame.batches[0].offsets], [0, 4, 6])
  assert.deepEqual([...frame.batches[0].draw.endpoints], [0, 1, 1, 2, 2, 3, 4, 5])
  const [x, y] = frame.layout.axes
  for (const radius of [undefined, 4]) {
    assert.deepEqual(hitTestChartProjection(frame, { x: x.scale.normalize(8), y: y.scale.normalize(3),
      ...(radius === undefined ? {} : { radius }) }), [])
  }
  assert.equal(hitTestChartProjection(frame, { x: x.scale.normalize(18), y: y.scale.normalize(4), radius: .001 })[0].id, 'singleton')
  const reduced = createChartProjection(chart, { viewport, maximumRepresentatives: 5 })
  assert.deepEqual([...reduced.batches[0].offsets], [0, 2, 4])
  assert.equal(tryCreateChartProjection(chart, { viewport, maximumRepresentatives: 4 }).ok, false)
  const view = createChartAxisViewState(chart.axes, [{ axisID: 'x', initial: { kind: 'continuous', minimum: 5, maximum: 11 } }])
  assert.deepEqual(createChartProjection(chart, { viewport, view }).batches, [])
  const clippedView = createChartAxisViewState(chart.axes, [{ axisID: 'x', initial: { kind: 'continuous', minimum: 0.5, maximum: 1.5 } }])
  const clipped = createChartProjection(chart, { viewport, view: clippedView })
  const draw = clipped.batches[0].draw.segments
  assert.equal(draw[0], clipped.layout.plot.x)
  assert.equal(draw[6], clipped.layout.plot.x + clipped.layout.plot.width)
  assert.throws(() => createChartDefinition(input(data)), /finite/u)
  const empty = createChartDefinition(input([{ id: 'null', x: 4, y: null }], 'break'))
  assert.deepEqual(createChartProjection(empty, { viewport }).batches, [])
})

test('step-after clips both legs independently and maps generated corners to source endpoints', () => {
  const definition = { coordinate: { kind: 'cartesian', axes }, layers: [{ id: 'steps', kind: 'line', xAxis: 'x', yAxis: 'y',
    interpolation: 'step-after', missing: 'break', data: [
      { id: 'a', x: 0, y: 2 }, { id: 'b', x: 10, y: 8 }, { id: 'equal', x: 10, y: 6 },
      { id: 'gap', x: 11, y: null }, { id: 'c', x: 12, y: 4 },
    ] }] }
  const chart = createChartDefinition(definition)
  const viewport = { width: 440, height: 236 }
  const full = createChartProjection(chart, { viewport })
  const line = full.batches[0]
  assert.deepEqual(line.representatives.map(({ id }) => id), ['a', 'b', 'equal'])
  assert.deepEqual([...line.draw.endpoints], [0, 1, 0, 1, 1, 2])
  const segments = line.draw.segments
  assert.equal(segments[1], segments[3])
  assert.equal(segments[4], segments[6])
  assert.equal(segments[8], segments[10])
  assert.deepEqual([segments[2], segments[3]], [segments[4], segments[5]])
  const cloned = cloneChartProjection(full).batches[0]
  assert.notEqual(cloned.draw.segments.buffer, line.draw.segments.buffer)
  assert.notEqual(cloned.draw.endpoints.buffer, line.draw.endpoints.buffer)
  assert.notEqual(cloned.draw.colors.buffer, line.draw.colors.buffer)

  const clippedView = createChartAxisViewState(chart.axes, [{ axisID: 'x', initial: { kind: 'continuous', minimum: 4, maximum: 6 } }])
  const clipped = createChartProjection(chart, { viewport, view: clippedView })
  const { plot, axes: layouts } = clipped.layout
  assert.deepEqual([...clipped.batches[0].draw.segments], [plot.x, plot.y + plot.height, plot.x + plot.width, plot.y + plot.height])
  assert.equal(hitTestChartProjection(clipped, { x: layouts[0].scale.normalize(4.25), y: layouts[1].scale.normalize(2), radius: 0 })[0].id, 'a')
  assert.equal(tryCreateChartProjection(chart, { viewport, view: clippedView, maximumRepresentatives: 1 }).ok, false)
  const verticalView = createChartAxisViewState(chart.axes, [
    { axisID: 'x', initial: { kind: 'continuous', minimum: 9, maximum: 11 } },
    { axisID: 'y', initial: { kind: 'continuous', minimum: 3, maximum: 6 } },
  ])
  const vertical = createChartProjection(chart, { viewport, view: verticalView })
  const [left, bottom, right, top] = vertical.batches[0].draw.segments
  assert.equal(left, right)
  assert.equal(bottom, vertical.layout.plot.y + vertical.layout.plot.height)
  assert.equal(top, vertical.layout.plot.y)
  assert.ok(['a', 'b', 'equal'].includes(hitTestChartProjection(vertical, { x: left, y: (top + bottom) / 2, radius: 0 })[0].id))
  const ordinary = createChartDefinition({ ...definition, layers: [{ ...definition.layers[0], missing: undefined, interpolation: undefined,
    data: definition.layers[0].data.slice(0, 3) }] })
  assert.equal(createChartProjection(ordinary, { viewport }).batches[0].draw, undefined)
})

test('clipped bands contain exact triangles, retain paired source knots and preserve gaps', () => {
  const definition = { coordinate: { kind: 'cartesian', axes }, layers: [
    { id: 'band', kind: 'band', xAxis: 'x', yAxis: 'y', data: [
      { id: 'a', x: 0, lower: 1, upper: 5 }, { id: 'b', x: 4, lower: 2, upper: 6 },
      { id: 'gap', x: 6, lower: null, upper: 12 }, { id: 'c', x: 8, lower: 1, upper: 1 }, { id: 'd', x: 10, lower: 0, upper: 4 },
    ] },
    { id: 'line', kind: 'line', xAxis: 'x', yAxis: 'y', data: [{ id: 'line-a', x: 0, y: 2 }, { id: 'line-b', x: 10, y: 2 }] },
  ] }
  const chart = createChartDefinition(definition)
  assert.deepEqual(chart.axes[1].domain, { kind: 'numeric', minimum: 0, maximum: 6 })
  assert.deepEqual(chart.model.identities, ['a', 'b', 'c', 'd', 'line-a', 'line-b'])
  assert.equal(getChartDatumInfo(chart.model, 'b').upper, 6)
  const viewport = { width: 460, height: 280 }
  const view = createChartAxisViewState(chart.axes, [{ axisID: 'x', initial: { kind: 'continuous', minimum: 1, maximum: 9 } }])
  const frame = createChartProjection(chart, { viewport, view })
  assert.deepEqual(frame.batches.map(({ type }) => type), ['polygon', 'polyline'])
  assert.equal(frame.dataBatches[0].screenBatchIndex, 1)
  const band = frame.batches[0]
  assert.equal(frame.diagnostics.filledVertices, band.positions.length / 2)
  assert.equal(frame.diagnostics.filledIndices, band.triangles.length)
  const [x, y] = frame.layout.axes
  const hits = (cx, cy) => hitTestChartProjection(frame, { x: x.scale.normalize(cx), y: y.scale.normalize(cy), radius: 0, maximumHits: 8 })
  assert.deepEqual(hits(3.5, 4).map(({ id }) => id), ['b'])
  assert.deepEqual(hits(1.5, 3).map(({ id }) => id), ['a'])
  assert.ok(hits(6.5, 3).every(({ id }) => id.startsWith('line-')))
  const clone = cloneChartProjection(frame).batches[0]
  for (const key of ['positions', 'triangles', 'identityIndices', 'otherIdentityIndices', 'knotX']) assert.notEqual(clone[key].buffer, band[key].buffer)
  assert.equal(tryCreateChartProjection(chart, { viewport, view, maximumRepresentatives: 2 }).ok, false)
  const invalid = (data) => createChartDefinition({ ...definition, layers: [{ ...definition.layers[0], data }] })
  assert.throws(() => invalid([{ id: 1, x: 0, lower: 4, upper: 2 }]), /lower/u)
  assert.throws(() => invalid([{ id: 1, x: 0, lower: 1, upper: 2 }, { id: 2, x: 0, lower: 1, upper: 2 }]), /distinct/u)
})

test('rectangular band runs reject a projection-wide filled vertex overflow', () => {
  const source = createChartDefinition({ coordinate: { kind: 'cartesian', axes }, layers: [
    { id: 'large', kind: 'band', xAxis: 'x', yAxis: 'y', data: Array.from({ length: 65_538 }, (_, x) => ({ id: x, x, lower: 0, upper: 1 })) },
  ] })
  const projected = tryCreateChartProjection(source, { viewport: { width: 500, height: 200 } })
  assert.equal(projected.ok, false)
  assert.match(projected.error.message, /filled geometry/u)
})

test('each box keeps one source identity across its body, median and clipped whiskers', () => {
  const definition = { coordinate: { kind: 'cartesian', axes: [{ id: 'x', orientation: 'x', scale: 'categorical' }, axes[1]] }, layers: [
    { id: 'distribution', kind: 'box', xAxis: 'x', yAxis: 'y', data: [
      { id: 'sample', x: 'A', summary: [0, 2, 3, 6, 8] }, { id: 'coincident', x: 'B', summary: [4, 4, 4, 4, 4] },
    ] },
    { id: 'outliers', kind: 'scatter', xAxis: 'x', yAxis: 'y', data: [{ id: 'outlier', x: 'A', y: 9 }] },
  ] }
  const chart = createChartDefinition(definition)
  const viewport = { width: 500, height: 450 }
  const frame = createChartProjection(chart, { viewport })
  assert.deepEqual(frame.batches.map(({ type, layerIndex, part }) => [type, layerIndex, part]), [
    ['rectangle', 0, undefined], ['polyline', 0, 1], ['point', 1, undefined],
  ])
  assert.equal(frame.diagnostics.representedDatums, 3)
  assert.deepEqual(chart.axes[1].domain, { kind: 'numeric', minimum: 0, maximum: 10 })
  assert.deepEqual(getChartDatumInfo(chart.model, 'sample').summary, [0, 2, 3, 6, 8])
  const [x, y] = frame.layout.axes
  for (const value of [0, 1, 3, 5, 7, 8]) {
    const hits = hitTestChartProjection(frame, { x: x.scale.normalize('A'), y: y.scale.normalize(value), radius: .001, maximumHits: 8 })
    assert.deepEqual(hits.map(({ id }) => id), ['sample'])
  }
  assert.equal(hitTestChartProjection(frame, { x: x.scale.normalize('B'), y: y.scale.normalize(4), radius: .001 })[0].id, 'coincident')
  const clone = cloneChartProjection(frame)
  assert.notEqual(clone.batches[1].draw.segments.buffer, frame.batches[1].draw.segments.buffer)
  assert.equal(tryCreateChartProjection(chart, { viewport, maximumRepresentatives: 2 }).ok, false)
  assert.throws(() => replaceChartDefinition(chart, { ...definition, layers: [{ ...definition.layers[0], data: [
    { id: 'sample', x: 'A', summary: [0, 4, 3, 5, 9] },
  ] }] }), /nondecreasing/u)
})

test('each candle is one datum whose body spans open to close and whose wicks reach the high and low', () => {
  const definition = { coordinate: { kind: 'cartesian', axes: axes.map((axis) => ({ ...axis, domain: { kind: 'numeric', minimum: 0, maximum: 20 } })) },
    layers: [{ id: 'prices', kind: 'candlestick', xAxis: 'x', yAxis: 'y', body: { ratio: 0.5, maximum: 100 }, data: [
      { id: 'rise', x: 5, open: 8, high: 14, low: 6, close: 12 },
      { id: 'fall', x: 10, open: 12, high: 12, low: 2, close: 4 },
      { id: 'flat', x: 18, open: 9, high: 9, low: 9, close: 9 },
    ] }] }
  const chart = createChartDefinition(definition)
  const frame = createChartProjection(chart, { viewport: { width: 500, height: 450 } })
  assert.deepEqual(frame.batches.map(({ type, layerIndex, part }) => [type, layerIndex, part]), [['rectangle', 0, undefined], ['polyline', 0, 1]])
  assert.equal(frame.diagnostics.representedDatums, 3)
  assert.deepEqual(getChartDatumInfo(chart.model, 'fall').prices, [12, 12, 2, 4])
  assert.equal(getChartDatumInfo(chart.model, 'fall').y, 4)
  const [x, y] = frame.layout.axes
  const [body, wicks] = frame.batches
  const rectangle = (index) => Array.from(body.rectangles.slice(index * 4, index * 4 + 4))
  // Every body is half the smallest distance between two candles, the 5 units between the first two.
  const unit = x.scale.normalize(1) - x.scale.normalize(0)
  const [left, top, width, height] = rectangle(0)
  assert.ok(Math.abs(width - unit * 2.5) < 1e-3)
  assert.ok(Math.abs(left + width / 2 - x.scale.normalize(5)) < 1e-3)
  assert.ok(Math.abs(top - y.scale.normalize(12)) < 1e-3 && Math.abs(top + height - y.scale.normalize(8)) < 1e-3)
  assert.ok(Math.abs(rectangle(2)[2] - unit * 2.5) < 1e-3)
  assert.equal(rectangle(2)[3], 0)
  // The rising candle has two wicks, the falling one only a lower wick and the flat one none.
  assert.equal(wicks.draw.segments.length / 4, 3)
  // A wick has the color of its body. A renderer reads the colors of segments from what is drawn.
  assert.deepEqual([...wicks.draw.colors], [0, 1, 2].flatMap(() => [...body.colors.subarray(0, 4)]))
  for (const value of [6.5, 10, 13.5]) {
    const hits = hitTestChartProjection(frame, { x: x.scale.normalize(5), y: y.scale.normalize(value), radius: .001, maximumHits: 8 })
    assert.deepEqual(hits.map(({ id }) => id), ['rise'])
  }
  assert.equal(hitTestChartProjection(frame, { x: x.scale.normalize(10), y: y.scale.normalize(3), radius: .001 })[0].id, 'fall')

  const [rise, fall] = definition.layers[0].data
  for (const [data, message] of [[[fall, { ...rise, x: 10 }], /increase/u], [[{ ...rise, low: 13 }, fall], /between/u]]) {
    assert.throws(() => createChartDefinition({ ...definition, layers: [{ ...definition.layers[0], data }] }), message)
  }
  assert.throws(() => createChartDefinition({ ...definition, layers: [{ ...definition.layers[0], body: { ratio: 2 } }] }), /ratio/u)
  assert.throws(() => createChartDefinition({ coordinate: { kind: 'cartesian', axes: [{ ...axes[0], scale: 'logarithmic' }, axes[1]] },
    layers: definition.layers }), /linear, temporal or categorical/u)
})

test('candles on temporal categories stand one slot apart whatever time lies between them', () => {
  const day = 86_400_000
  const friday = Date.UTC(2026, 8, 4)
  const project = (days, x = {}) => createChartProjection(createChartDefinition({
    coordinate: { kind: 'cartesian', axes: [{ id: 'x', orientation: 'x', scale: 'categorical', categories: 'temporal', ...x }, { ...axes[1] }] },
    layers: [{ id: 'prices', kind: 'candlestick', xAxis: 'x', yAxis: 'y', body: { ratio: 0.5, maximum: 100 },
      data: days.map((at) => ({ id: at, x: new Date(friday + at * day), open: 4, high: 8, low: 2, close: 6 })) }],
  }), { viewport: { width: 500, height: 300 }, insets: { top: 0, right: 0, bottom: 0, left: 0 } })
  const bodies = (frame) => frame.batches[0].identityIndices.length === 0 ? []
    : Array.from({ length: frame.batches[0].identityIndices.length }, (_, index) => {
      const [left, , width] = frame.batches[0].rectangles.subarray(index * 4)
      return [left + width / 2, width]
    })
  // Friday, Monday to Thursday, and again after a holiday.
  assert.deepEqual(bodies(project([0, 3, 4, 5, 7])), [[50, 50], [150, 50], [250, 50], [350, 50], [450, 50]])
  assert.deepEqual(bodies(project([3])), [[250, 100]])
  // A domain can keep room for candles to come, and their absence changes no width.
  const domain = { kind: 'categorical', values: [0, 3, 4, 5, 6].map((at) => new Date(friday + at * day)) }
  assert.deepEqual(bodies(project([0, 5], { domain })), [[50, 50], [350, 50]])
  assert.throws(() => project([3, 0]), /increase/u)
})

test('sized scatter uses CSS area, saturates, retains zero IDs and hits a disk across the plot edge', () => {
  const data = [{ id: 'small', x: 3, y: 2, v: 1 }, { id: 'large', x: 6, y: 5, v: 4 },
    { id: 'zero', x: 5, y: 4, v: 0 }, { id: 'partial', x: -.25, y: 8, v: 16 }]
  const definition = (rows = data, mode = 'raw') => ({ coordinate: { kind: 'cartesian', axes: axes.map((axis) => ({
    ...axis, domain: { kind: 'numeric', minimum: 0, maximum: 10 },
  })) }, layers: [{ id: 'sizes', kind: 'scatter', xAxis: 'x', yAxis: 'y', projection: mode,
    size: { getValue: ({ v }) => v, domainMaximum: 4, maximumRadius: 24 }, data: rows }] })
  const chart = createChartDefinition(definition())
  const viewport = { width: 420, height: 300 }
  const frame = createChartProjection(chart, { viewport: { ...viewport, devicePixelRatio: 2 } })
  const batch = frame.batches[0]
  const index = (id) => batch.representatives.findIndex((record) => record.id === id)
  assert.equal(batch.radii[index('small')], 12)
  assert.equal(batch.radii[index('large')], 24)
  assert.equal(batch.radii[index('partial')], 24)
  assert.equal(index('zero'), -1)
  assert.equal(chart.model.indexOf('zero') >= 0, true)
  assert.equal(getChartDatumInfo(chart.model, 'partial').size, 16)
  assert.equal(frame.dataBatches.length, 0)
  const cx = batch.positions[index('partial') * 2], cy = batch.positions[index('partial') * 2 + 1]
  assert.ok(cx < frame.layout.plot.x)
  assert.equal(hitTestChartProjection(frame, { x: cx + 23, y: cy })[0].id, 'partial')
  assert.deepEqual(hitTestChartProjection(frame, { x: cx + 25, y: cy }), [])
  assert.equal(hitTestChartProjection(frame, { x: cx + 25, y: cy, radius: 2 })[0].id, 'partial')
  assert.deepEqual(hitTestChartProjection(frame, { x: cx, y: cy }), [])
  const clone = cloneChartProjection(frame).batches[0]
  assert.notEqual(clone.radii.buffer, batch.radii.buffer)
  assert.throws(() => createChartDefinition(definition([{ ...data[0], v: -1 }])), /non-negative/u)
  assert.throws(() => createChartDefinition(definition(data, 'density')), /exact/u)
  assert.deepEqual(createChartProjection(createChartDefinition(definition([data[2]])), { viewport }).batches, [])
})

function projectionTypedArrays(projection) {
  const output = new Map()
  for (let index = 0; index < projection.batches.length; index += 1) {
    const batch = projection.batches[index]
    if (batch.type === 'point' || batch.type === 'polyline') output.set(`batch:${index}:positions`, batch.positions)
    else if (batch.type === 'rectangle') output.set(`batch:${index}:rectangles`, batch.rectangles)
    else if (batch.type === 'cell') output.set(`batch:${index}:cells`, batch.cells)
    else output.set(`batch:${index}:arcs`, batch.arcs)
    if (batch.type === 'polyline') output.set(`batch:${index}:offsets`, batch.offsets)
    output.set(`batch:${index}:identity-indices`, batch.identityIndices)
    if (batch.colors !== undefined) output.set(`batch:${index}:colors`, batch.colors)
  }
  for (let index = 0; index < (projection.dataBatches?.length ?? 0); index += 1) {
    const batch = projection.dataBatches[index]
    const geometry = batch.geometry
    if (geometry.type === 'point' || geometry.type === 'polyline') output.set(`data:${index}:positions`, geometry.positions)
    else if (geometry.type === 'rectangle') output.set(`data:${index}:segments`, geometry.segments)
    else if (geometry.type === 'cell') output.set(`data:${index}:bounds`, geometry.bounds)
    else output.set(`data:${index}:arcs`, geometry.arcs)
    if (geometry.type === 'polyline' && geometry.offsets !== undefined) output.set(`data:${index}:offsets`, geometry.offsets)
    if (batch.values !== undefined) output.set(`data:${index}:values`, batch.values)
    output.set(`data:${index}:identity-indices`, batch.identityIndices)
    if (batch.colors !== undefined) output.set(`data:${index}:colors`, batch.colors)
  }
  return output
}

function assertProjectionCloneIsolation(source) {
  const clone = cloneChartProjection(source)
  const independent = cloneChartProjection(source)
  assert.notEqual(clone, source)
  assert.notEqual(clone.batches, source.batches)
  assert.notEqual(clone.dataBatches, source.dataBatches)
  assert.deepEqual(clone, source)
  assert.equal(Object.isFrozen(clone), true)
  assert.equal(clone.batches.every(Object.isFrozen), true)
  assert.equal(clone.dataBatches?.every(Object.isFrozen) ?? true, true)

  const sourceViews = projectionTypedArrays(source)
  const cloneViews = projectionTypedArrays(clone)
  const independentViews = projectionTypedArrays(independent)
  assert.deepEqual([...cloneViews.keys()], [...sourceViews.keys()])
  for (const [path, sourceView] of sourceViews) {
    const cloneView = cloneViews.get(path)
    const independentView = independentViews.get(path)
    assert.notEqual(cloneView, sourceView, path)
    assert.notEqual(cloneView.buffer, sourceView.buffer, path)
    assert.notEqual(independentView.buffer, cloneView.buffer, path)
    assert.deepEqual(cloneView, sourceView, path)
    assert.deepEqual(independentView, sourceView, path)
  }

  const sourceEntries = [...sourceViews.entries()]
  for (let left = 0; left < sourceEntries.length; left += 1) {
    for (let right = left + 1; right < sourceEntries.length; right += 1) {
      const [leftPath, leftView] = sourceEntries[left]
      const [rightPath, rightView] = sourceEntries[right]
      const leftClone = cloneViews.get(leftPath)
      const rightClone = cloneViews.get(rightPath)
      assert.equal(leftClone === rightClone, leftView === rightView, `${leftPath} / ${rightPath} view alias`)
      assert.equal(leftClone.buffer === rightClone.buffer, leftView.buffer === rightView.buffer, `${leftPath} / ${rightPath} buffer alias`)
    }
  }

  const sourceValues = new Map([...sourceViews].map(([path, view]) => [path, [...view]]))
  const independentValues = new Map([...independentViews].map(([path, view]) => [path, [...view]]))
  for (const view of new Set(cloneViews.values())) {
    if (view.length === 0) continue
    view[0] = view[0] === 255 ? 0 : view[0] + 1
  }
  for (const [path, view] of sourceViews) assert.deepEqual([...view], sourceValues.get(path), path)
  for (const [path, view] of independentViews) assert.deepEqual([...view], independentValues.get(path), path)

  const transferable = [...new Set([...cloneViews.values()].map((view) => view.buffer))][0]
  const sourceBuffer = sourceViews.values().next().value.buffer
  structuredClone(transferable, { transfer: [transferable] })
  assert.equal(transferable.byteLength, 0)
  assert.ok(sourceBuffer.byteLength > 0)
  return clone
}

test('CHT-10: projection clones isolate every borrowed binary buffer', () => {
  const cartesianSource = createChartDefinition({
    coordinate: { kind: 'cartesian', axes: [
      { id: 'x', orientation: 'x', scale: 'linear', field: 'x' },
      { id: 'category', orientation: 'x', scale: 'categorical', field: 'category' },
      { id: 'y', orientation: 'y', scale: 'linear', field: 'y' },
    ] },
    layers: [
      { id: 'line', kind: 'line', xAxis: 'x', yAxis: 'y', data: [
        { id: 'line-0', x: 0, y: 0 }, { id: 'line-1', x: 2, y: 3 },
      ] },
      { id: 'scatter', kind: 'scatter', projection: 'raw', xAxis: 'x', yAxis: 'y', data: [
        { id: 'point-0', x: 7, y: 8 }, { id: 'point-1', x: 9, y: 6 },
      ] },
      { id: 'bars', kind: 'bar', xAxis: 'category', yAxis: 'y', data: [
        { id: 'bar-0', category: 'A', y: 4 }, { id: 'bar-1', category: 'B', y: 5 },
      ] },
      { id: 'heat', kind: 'heatmap', xAxis: 'x', yAxis: 'y', data: [
        { id: 'cell-0', x: 3, y: 4, value: 2 }, { id: 'cell-1', x: 4, y: 5, value: 9 },
      ] },
    ],
  })
  const cartesian = createChartProjection(cartesianSource, { viewport: { width: 320, height: 180 } })
  assert.deepEqual(cartesian.batches.map((batch) => batch.type), ['polyline', 'point', 'rectangle', 'cell'])
  assert.deepEqual(cartesian.dataBatches.map((batch) => batch.geometry.type), ['polyline', 'point', 'rectangle', 'cell'])
  const point = cartesian.batches.find((batch) => batch.type === 'point')
  const beforeHits = hitTestChartProjection(cartesian, { x: point.positions[0], y: point.positions[1], radius: 1 })
  assertProjectionCloneIsolation(cartesian)
  assert.deepEqual(
    hitTestChartProjection(cartesian, { x: point.positions[0], y: point.positions[1], radius: 1 }),
    beforeHits,
  )
  const resized = createChartProjection(cartesianSource, { viewport: { width: 640, height: 360 } })
  for (const batch of cartesian.dataBatches) {
    assert.equal(resized.dataBatches.find((candidate) => candidate.layerIndex === batch.layerIndex)?.geometry, batch.geometry)
  }

  const radialSource = createChartDefinition({
    coordinate: { kind: 'radial' },
    layers: [{ id: 'share', kind: 'donut', innerRadius: 0.4, data: [
      { id: 'slice-0', value: 1 }, { id: 'slice-1', value: 3 },
    ] }],
  })
  const radial = createChartProjection(radialSource, { viewport: { width: 200, height: 200 } })
  assert.equal(radial.batches[0].type, 'arc')
  assert.equal(radial.dataBatches[0].geometry.type, 'arc')
  assertProjectionCloneIsolation(radial)
})

test('uses a bounded retained envelope for ordered series without fabricated identities', () => {
  const data = Array.from({ length: 4_096 }, (_, id) => ({ id, x: id, y: Math.sin(id / 8) * 100 }))
  const source = createChartDefinition({
    coordinate: { kind: 'cartesian', axes },
    layers: [{ id: 'line', kind: 'line', xAxis: 'x', yAxis: 'y', data }],
  })
  const projection = createChartProjection(source, {
    viewport: { width: 80, height: 180 }, insets: { top: 8, right: 8, bottom: 24, left: 24 }, maximumRepresentatives: 192,
  })
  assert.ok(projection.batches[0].identityIndices.length <= 192)
  assert.ok(projection.diagnostics.visitedIndexNodes > 0)
  assert.equal(projection.diagnostics.fullSourceScans, 0)
  assert.ok(projection.batches[0].representatives.every((representative) => representative.kind === 'datum'))
  const exact = createChartProjection(source, {
    viewport: { width: 80, height: 180 }, insets: { top: 8, right: 8, bottom: 24, left: 24 }, maximumRepresentatives: data.length,
  })
  assert.deepEqual(rasterEnvelope(projection.batches[0].positions, 80), rasterEnvelope(exact.batches[0].positions, 80))
})

test('allocates exact representative ceilings from current-view demand across layers', () => {
  const offscreen = (count) => Array.from({ length: count }, (_, index) => ({
    id: `off-${index}`, x: 100 + index, y: index % 10,
  }))
  const visible = Array.from({ length: 10 }, (_, index) => ({ id: `visible-${index}`, x: index, y: index }))
  const scatterProjection = (offscreenCount) => {
    const source = createChartDefinition({
      coordinate: { kind: 'cartesian', axes },
      layers: [
        { id: 'offscreen', kind: 'scatter', xAxis: 'x', yAxis: 'y', data: offscreen(offscreenCount) },
        { id: 'visible', kind: 'scatter', xAxis: 'x', yAxis: 'y', data: visible },
      ],
    })
    const view = createChartAxisViewState(source.axes, [{
      axisID: 'x', initial: { kind: 'continuous', minimum: 0, maximum: 10 },
    }])
    return createChartProjection(source, { viewport: { width: 300, height: 200 }, view, maximumRepresentatives: 10 })
  }

  const scatter = scatterProjection(90)
  assert.equal(scatter.batches.find((batch) => batch.layerIndex === 1)?.identityIndices.length, 10)
  assert.equal(scatter.diagnostics.emittedPrimitives, 10)
  assert.equal(scatter.diagnostics.fullSourceScans, 0)

  const categories = Array.from({ length: 10 }, (_, index) => `C${index}`)
  const bars = createChartDefinition({
    coordinate: { kind: 'cartesian', axes: [
      { id: 'x', orientation: 'x', scale: 'linear', field: 'x', domain: { kind: 'numeric', minimum: 0, maximum: 200 } },
      { id: 'category', orientation: 'x', scale: 'categorical', field: 'category', domain: { kind: 'categorical', values: categories } },
      { id: 'y', orientation: 'y', scale: 'linear', field: 'y' },
    ] },
    layers: [
      { id: 'offscreen', kind: 'scatter', xAxis: 'x', yAxis: 'y', data: offscreen(90) },
      { id: 'bars', kind: 'bar', xAxis: 'category', yAxis: 'y', data: categories.map((category, index) => ({ id: `bar-${index}`, category, y: index + 1 })) },
    ],
  })
  const barView = createChartAxisViewState(bars.axes, [{
    axisID: 'x', initial: { kind: 'continuous', minimum: 0, maximum: 10 },
  }])
  const barProjection = createChartProjection(bars, { viewport: { width: 300, height: 200 }, view: barView, maximumRepresentatives: 10 })
  assert.equal(barProjection.batches.find((batch) => batch.layerIndex === 1)?.identityIndices.length, 10)
  assert.equal(barProjection.diagnostics.emittedPrimitives, 10)

  const heatmap = createChartDefinition({
    coordinate: { kind: 'cartesian', axes },
    layers: [
      { id: 'offscreen', kind: 'scatter', xAxis: 'x', yAxis: 'y', data: offscreen(90) },
      { id: 'heat', kind: 'heatmap', xAxis: 'x', yAxis: 'y', data: visible.map((datum, index) => ({ ...datum, value: index + 1 })) },
    ],
  })
  const heatView = createChartAxisViewState(heatmap.axes, [{
    axisID: 'x', initial: { kind: 'continuous', minimum: 0, maximum: 10 },
  }])
  const heatProjection = createChartProjection(heatmap, { viewport: { width: 300, height: 200 }, view: heatView, maximumRepresentatives: 10 })
  assert.equal(heatProjection.batches.find((batch) => batch.layerIndex === 1)?.identityIndices.length, 10)
  assert.equal(heatProjection.diagnostics.emittedPrimitives, 10)

  const small = scatterProjection(1_024)
  const large = scatterProjection(65_536)
  assert.equal(large.diagnostics.fullSourceScans, 0)
  assert.equal(large.diagnostics.emittedPrimitives, 10)
  assert.ok(large.diagnostics.visitedIndexNodes <= small.diagnostics.visitedIndexNodes + 4)
})

test('keeps reducible line and aggregate detail independent of offscreen source cardinality', () => {
  const offscreen = Array.from({ length: 8_192 }, (_, index) => ({ id: `off-${index}`, x: 10_000 + index, y: index % 16 }))

  const lineAxes = [
    { id: 'x', orientation: 'x', scale: 'linear', domain: { kind: 'numeric', minimum: 0, maximum: 20_000 } },
    { id: 'y', orientation: 'y', scale: 'linear', domain: { kind: 'numeric', minimum: -120, maximum: 120 } },
  ]
  const lineData = Array.from({ length: 4_096 }, (_, index) => ({ id: `line-${index}`, x: index, y: Math.sin(index / 8) * 100 }))
  const lineSource = (mixed) => createChartDefinition({
    coordinate: { kind: 'cartesian', axes: lineAxes },
    layers: [
      ...(mixed ? [{ id: 'offscreen', kind: 'scatter', xAxis: 'x', yAxis: 'y', data: offscreen }] : []),
      { id: 'line', kind: 'line', xAxis: 'x', yAxis: 'y', data: lineData },
    ],
  })
  const projectLine = (source) => createChartProjection(source, {
    viewport: { width: 80, height: 180 }, insets: { top: 8, right: 8, bottom: 24, left: 24 },
    view: createChartAxisViewState(source.axes, [
      { axisID: 'x', initial: { kind: 'continuous', minimum: 0, maximum: 1_024 } },
      { axisID: 'y', initial: { kind: 'continuous', minimum: -120, maximum: 120 } },
    ]),
    maximumRepresentatives: 192,
  })
  const lineOnly = projectLine(lineSource(false)).batches.find((batch) => batch.type === 'polyline')
  const lineMixedProjection = projectLine(lineSource(true))
  const lineMixed = lineMixedProjection.batches.find((batch) => batch.type === 'polyline')
  assert.deepEqual(lineMixed?.positions, lineOnly?.positions)
  assert.equal(lineMixedProjection.diagnostics.fullSourceScans, 0)

  const densityAxes = [
    { id: 'x', orientation: 'x', scale: 'linear', domain: { kind: 'numeric', minimum: 0, maximum: 20_000 } },
    { id: 'y', orientation: 'y', scale: 'linear', domain: { kind: 'numeric', minimum: 0, maximum: 32 } },
  ]
  const densityData = Array.from({ length: 1_024 }, (_, index) => ({ id: `density-${index}`, x: index % 32, y: Math.floor(index / 32) }))
  const densitySource = (mixed) => createChartDefinition({
    coordinate: { kind: 'cartesian', axes: densityAxes },
    layers: [
      ...(mixed ? [{ id: 'offscreen', kind: 'scatter', xAxis: 'x', yAxis: 'y', data: offscreen }] : []),
      { id: 'density', kind: 'scatter', projection: 'density', xAxis: 'x', yAxis: 'y', data: densityData },
    ],
  })
  const projectDensity = (source) => createChartProjection(source, {
    viewport: { width: 320, height: 180 },
    view: createChartAxisViewState(source.axes, [
      { axisID: 'x', initial: { kind: 'continuous', minimum: 0, maximum: 32 } },
      { axisID: 'y', initial: { kind: 'continuous', minimum: 0, maximum: 32 } },
    ]),
    maximumRepresentatives: 32,
  })
  const densityOnly = projectDensity(densitySource(false)).batches.find((batch) => batch.reduction === 'density')
  const densityMixed = projectDensity(densitySource(true)).batches.find((batch) => batch.reduction === 'density')
  assert.deepEqual(densityMixed?.cells, densityOnly?.cells)

  const heatAxes = [
    { id: 'x', orientation: 'x', scale: 'linear', domain: { kind: 'numeric', minimum: 0, maximum: 20_000 } },
    { id: 'y', orientation: 'y', scale: 'linear', domain: { kind: 'numeric', minimum: 0, maximum: 16 } },
  ]
  const heatData = Array.from({ length: 256 }, (_, index) => ({ id: `heat-${index}`, x: index % 16, y: Math.floor(index / 16), value: index + 1 }))
  const heatSource = (mixed) => createChartDefinition({
    coordinate: { kind: 'cartesian', axes: heatAxes },
    layers: [
      ...(mixed ? [{ id: 'offscreen', kind: 'scatter', xAxis: 'x', yAxis: 'y', data: offscreen }] : []),
      { id: 'heat', kind: 'heatmap', xAxis: 'x', yAxis: 'y', projection: { kind: 'aggregate', reduction: 'sum' }, data: heatData },
    ],
  })
  const projectHeat = (source) => createChartProjection(source, {
    viewport: { width: 240, height: 160 },
    view: createChartAxisViewState(source.axes, [
      { axisID: 'x', initial: { kind: 'continuous', minimum: 0, maximum: 16 } },
      { axisID: 'y', initial: { kind: 'continuous', minimum: 0, maximum: 16 } },
    ]),
    maximumRepresentatives: 16,
  })
  const heatOnly = projectHeat(heatSource(false)).batches.find((batch) => batch.reduction === 'sum')
  const heatMixed = projectHeat(heatSource(true)).batches.find((batch) => batch.reduction === 'sum')
  assert.deepEqual(heatMixed?.cells, heatOnly?.cells)
})

test('reserves exact visible demand and forwards unused reducible quota', () => {
  const source = createChartDefinition({
    coordinate: { kind: 'cartesian', axes: [
      { id: 'x', orientation: 'x', scale: 'linear', domain: { kind: 'numeric', minimum: 0, maximum: 255 } },
      { id: 'y', orientation: 'y', scale: 'linear', domain: { kind: 'numeric', minimum: 0, maximum: 255 } },
    ] },
    layers: [
      { id: 'line', kind: 'line', xAxis: 'x', yAxis: 'y', data: Array.from({ length: 256 }, (_, index) => ({ id: `line-${index}`, x: index, y: index % 2 === 0 ? 32 : 224 })) },
      { id: 'density', kind: 'scatter', projection: 'density', xAxis: 'x', yAxis: 'y', data: Array.from({ length: 256 }, (_, index) => ({ id: `density-${index}`, x: index % 16, y: Math.floor(index / 16) })) },
      { id: 'exact', kind: 'scatter', xAxis: 'x', yAxis: 'y', data: Array.from({ length: 10 }, (_, index) => ({ id: `exact-${index}`, x: 32 + index, y: 32 + index })) },
    ],
  })
  const projection = createChartProjection(source, {
    viewport: { width: 4, height: 256 },
    insets: { top: 0, right: 0, bottom: 0, left: 0 },
    maximumRepresentatives: 74,
  })
  const exact = projection.batches.find((batch) => batch.layerIndex === 2)
  const density = projection.batches.find((batch) => batch.reduction === 'density')
  assert.equal(exact?.identityIndices.length, 10)
  assert.ok((density?.representatives?.length ?? 0) > 32)
  assert.ok(projection.diagnostics.emittedPrimitives <= 74)
})

function rasterEnvelope(positions, width) {
  const minimum = new Float64Array(width).fill(Number.POSITIVE_INFINITY)
  const maximum = new Float64Array(width).fill(Number.NEGATIVE_INFINITY)
  for (let index = 0; index + 1 < positions.length / 2; index += 1) {
    const x1 = positions[index * 2]; const y1 = positions[index * 2 + 1]
    const x2 = positions[index * 2 + 2]; const y2 = positions[index * 2 + 3]
    const start = Math.max(0, Math.floor(Math.min(x1, x2)))
    const end = Math.min(width - 1, Math.floor(Math.max(x1, x2)))
    for (let column = start; column <= end; column += 1) {
      const left = Math.max(Math.min(x1, x2), column)
      const right = Math.min(Math.max(x1, x2), column + 1)
      const leftRatio = x1 === x2 ? 0 : (left - x1) / (x2 - x1)
      const rightRatio = x1 === x2 ? 1 : (right - x1) / (x2 - x1)
      const leftY = y1 + (y2 - y1) * leftRatio
      const rightY = y1 + (y2 - y1) * rightRatio
      minimum[column] = Math.min(minimum[column], leftY, rightY)
      maximum[column] = Math.max(maximum[column], leftY, rightY)
    }
  }
  return [...minimum].map((value, index) => [
    Number.isFinite(value) ? Number(value.toFixed(4)) : null,
    Number.isFinite(maximum[index]) ? Number(maximum[index].toFixed(4)) : null,
  ])
}

test('rejects over-ceiling raw scatter and exposes explicit density aggregates', () => {
  const data = Array.from({ length: 1_024 }, (_, id) => ({ id, x: id % 32, y: Math.floor(id / 32) }))
  const raw = createChartDefinition({
    coordinate: { kind: 'cartesian', axes },
    layers: [{ id: 'scatter', kind: 'scatter', xAxis: 'x', yAxis: 'y', projection: 'raw', data }],
  })
  assert.equal(tryCreateChartProjection(raw, {
    viewport: { width: 320, height: 180 }, maximumRepresentatives: 32,
  }).error.code, 'chart-projection-ceiling-exceeded')

  const density = createChartDefinition({
    coordinate: { kind: 'cartesian', axes },
    layers: [{ id: 'scatter', kind: 'scatter', xAxis: 'x', yAxis: 'y', projection: 'density', data }],
  })
  const projection = createChartProjection(density, { viewport: { width: 320, height: 180 }, maximumRepresentatives: 32 })
  assert.ok(projection.batches[0].representatives.every((representative) => representative.kind === 'aggregate'))
  const first = projection.batches[0].cells
  const hit = hitTestChartProjection(projection, { x: first[0], y: first[1], radius: 2 })[0]
  assert.equal(hit.kind, 'aggregate')
  assert.equal('id' in hit, false)
})

test('preserves heatmap data geometry while value colors and datum delta update', () => {
  const definition = (value) => ({
    coordinate: { kind: 'cartesian', axes: [
      { id: 'column', orientation: 'x', scale: 'categorical', field: 'column' },
      { id: 'row', orientation: 'y', scale: 'categorical', field: 'row' },
    ] },
    layers: [{ id: 'heat', kind: 'heatmap', xAxis: 'column', yAxis: 'row', data: [
      { id: 'minimum', column: 'A', row: 'R1', value: 0 },
      { id: 'cell', column: 'B', row: 'R1', value },
      { id: 'maximum', column: 'C', row: 'R1', value: 10 },
    ] }],
  })
  const initial = createChartDefinition(definition(1))
  const before = createChartProjection(initial, { viewport: { width: 240, height: 160 } })
  const next = replaceChartDefinition(initial, definition(9))
  const after = createChartProjection(next, { viewport: { width: 240, height: 160 }, previous: before })
  assert.equal(after.dataBatches[0].geometry, before.dataBatches[0].geometry)
  assert.notDeepEqual(after.batches[0].colors, before.batches[0].colors)
  assert.deepEqual(after.delta, { enter: [], update: ['cell'], exit: [] })
  assert.equal(after.diagnostics.reusedBatches, 1)
})

test('heatmap cells of a logarithmic axis stay positive and meet halfway as the axis draws them', () => {
  const definition = (columns) => ({
    coordinate: { kind: 'cartesian', axes: [
      { id: 'column', orientation: 'x', scale: 'logarithmic', field: 'column' },
      { id: 'row', orientation: 'y', scale: 'categorical', field: 'row' },
    ] },
    layers: [{ id: 'heat', kind: 'heatmap', xAxis: 'column', yAxis: 'row',
      data: columns.map((column, index) => ({ id: `cell-${index}`, column, row: 'R1', value: index })) }],
  })
  const viewport = { width: 240, height: 160 }
  const frame = createChartProjection(createChartDefinition(definition([1, 10, 100])), { viewport })
  const [x, , width] = frame.batches[0].cells
  const { plot } = frame.layout
  assert.ok(Math.abs(x - plot.x) < 0.01 && Math.abs(width - plot.width / 3) < 0.01, `${x} ${width}`)
  assert.equal(frame.batches[0].identityIndices.length, 3)
  const single = createChartProjection(createChartDefinition(definition([5])), { viewport })
  assert.ok(Math.abs(single.batches[0].cells[2] - single.layout.plot.width) < 0.01)
  const smallest = createChartProjection(createChartDefinition(definition([Number.MIN_VALUE, 1])), { viewport })
  assert.equal(smallest.batches[0].identityIndices.length, 2)
})

test('marks without extent stay in the picture at every place of the data and edge of the view', () => {
  const viewport = { width: 240, height: 160 }
  const bars = (values) => createChartProjection(createChartDefinition({
    coordinate: { kind: 'cartesian', axes: [
      { id: 'x', orientation: 'x', scale: 'categorical' }, { id: 'y', orientation: 'y', scale: 'linear' },
    ] },
    layers: [{ id: 'bar', kind: 'bar', xAxis: 'x', yAxis: 'y', data: values.map((y, index) => ({ id: index, x: `c${index}`, y })) }],
  }), { viewport })
  // A bar of zero lies on the lower edge of the view, wherever it stands among the others.
  for (const values of [[0, 5, 5, 5, 5], [5, 5, 0, 5, 5], [5, 5, 5, 5, 0], [0, 0, 0, 0, 0]]) {
    assert.deepEqual([...bars(values).batches[0].identityIndices], [0, 1, 2, 3, 4], String(values))
  }
  // A candle that did not move all day, at the edge of the prices in view.
  const candles = createChartProjection(createChartDefinition({
    coordinate: { kind: 'cartesian', axes: [
      { id: 'x', orientation: 'x', scale: 'linear' },
      { id: 'y', orientation: 'y', scale: 'linear', domain: { kind: 'numeric', minimum: 10, maximum: 20 } },
    ] },
    layers: [{ id: 'candle', kind: 'candlestick', xAxis: 'x', yAxis: 'y', data: [
      { id: 'moved', x: 1, open: 12, high: 18, low: 11, close: 15 }, { id: 'flat', x: 2, open: 10, high: 10, low: 10, close: 10 },
      { id: 'other', x: 3, open: 12, high: 18, low: 11, close: 15 },
    ] }],
  }), { viewport })
  assert.equal(candles.batches[0].identityIndices.length, 3)
})

test('a dense line reaches both edges of the plot while the view cuts it', () => {
  const chart = createChartDefinition({
    coordinate: { kind: 'cartesian', axes: [
      { id: 'x', orientation: 'x', scale: 'linear' }, { id: 'y', orientation: 'y', scale: 'linear' },
    ] },
    layers: [{ id: 'line', kind: 'line', xAxis: 'x', yAxis: 'y',
      data: Array.from({ length: 4_000 }, (_, index) => ({ id: index, x: index, y: index % 7 })) }],
  })
  const view = createChartAxisViewState(chart.axes, [{ axisID: 'x', initial: { kind: 'continuous', minimum: 100.5, maximum: 3_900.5 } }])
  const frame = createChartProjection(chart, { viewport: { width: 240, height: 160 }, view, maximumRepresentatives: 1_000 })
  const { plot } = frame.layout
  const xs = frame.batches.flatMap((batch) => [...batch.positions].filter((_, index) => index % 2 === 0))
  assert.ok(Math.min(...xs) <= plot.x, `${Math.min(...xs)}`)
  assert.ok(Math.max(...xs) >= plot.x + plot.width, `${Math.max(...xs)} of ${plot.x + plot.width}`)
})

test('the delta names the box and the candle whose whiskers alone moved', () => {
  const viewport = { width: 240, height: 160 }
  const axes = (scale) => [
    { id: 'x', orientation: 'x', scale },
    { id: 'y', orientation: 'y', scale: 'linear', domain: { kind: 'numeric', minimum: 0, maximum: 40 } },
  ]
  const candle = (high) => ({ coordinate: { kind: 'cartesian', axes: axes('linear') }, layers: [{ id: 'candle', kind: 'candlestick', xAxis: 'x', yAxis: 'y', data: [
    { id: 'a', x: 1, open: 12, high, low: 11, close: 15 }, { id: 'b', x: 2, open: 12, high: 18, low: 11, close: 15 },
  ] }] })
  const box = (median, maximum) => ({ coordinate: { kind: 'cartesian', axes: axes('categorical') }, layers: [{ id: 'box', kind: 'box', xAxis: 'x', yAxis: 'y', data: [
    { id: 'a', x: 'a', summary: [5, 10, median, 20, maximum] }, { id: 'b', x: 'b', summary: [5, 10, 15, 20, 25] },
  ] }] })
  for (const [first, second] of [[candle(18), candle(30)], [box(15, 25), box(15, 30)], [box(15, 25), box(12, 25)]]) {
    const initial = createChartDefinition(first)
    const before = createChartProjection(initial, { viewport })
    const after = createChartProjection(replaceChartDefinition(initial, second), { viewport, previous: before })
    assert.deepEqual(after.delta, { enter: [], update: ['a'], exit: [] })
  }
})

test('heatmap data geometry follows the coordinates of its cells', () => {
  const definition = (columns, scale = 'linear') => ({
    coordinate: { kind: 'cartesian', axes: [
      { id: 'column', orientation: 'x', scale, field: 'column' },
      { id: 'row', orientation: 'y', scale: 'categorical', field: 'row' },
    ] },
    layers: [{ id: 'heat', kind: 'heatmap', xAxis: 'column', yAxis: 'row',
      data: columns.map((column, index) => ({ id: `cell-${index}`, column, row: 'R1', value: index })) }],
  })
  const viewport = { width: 240, height: 160 }
  const initial = createChartDefinition(definition([1, 2, 3]))
  const before = createChartProjection(initial, { viewport })
  const after = createChartProjection(replaceChartDefinition(initial, definition([10, 20, 30])), { viewport, previous: before })
  const fresh = createChartProjection(createChartDefinition(definition([10, 20, 30])), { viewport })
  assert.deepEqual(after.dataBatches[0].geometry, fresh.dataBatches[0].geometry)
  assert.deepEqual([...after.dataBatches[0].geometry.bounds.subarray(0, 4)], [5, 0, 15, 1])
  assert.deepEqual(after.delta, { enter: [], update: ['cell-0', 'cell-1', 'cell-2'], exit: [] })
  assert.equal(after.diagnostics.reusedBatches, 0)
})

test('keeps retained data geometry collision-safe for distinct representative selections', () => {
  const data = Array.from({ length: 100_000 }, (_, index) => ({
    id: index,
    x: index === 1 || index === 99_999 ? -10 : index === 769 || index === 13_215 ? 10 : 0,
    y: index === 99_999 || index === 13_215 ? 2 : index === 1 || index === 769 ? 1 : 0,
  }))
  const definition = {
    coordinate: { kind: 'cartesian', axes: [
      { id: 'x', orientation: 'x', scale: 'linear', domain: { kind: 'numeric', minimum: -10, maximum: 10 } },
      { id: 'y', orientation: 'y', scale: 'linear', domain: { kind: 'numeric', minimum: 0, maximum: 2 } },
    ] },
    layers: [{ id: 'points', kind: 'scatter', xAxis: 'x', yAxis: 'y', projection: 'raw', data }],
  }
  const source = createChartDefinition(definition)
  const project = (owner, minimum, maximum) => createChartProjection(owner, {
    viewport: { width: 100, height: 100 },
    view: createChartAxisViewState(owner.axes, [{
      axisID: 'x', initial: { kind: 'continuous', minimum, maximum },
    }]),
    maximumRepresentatives: 2,
  })

  const first = project(source, -10, -9)
  const second = project(source, 9, 10)
  const fresh = project(createChartDefinition(definition), 9, 10)

  assert.deepEqual([...first.batches[0].identityIndices], [1, 99_999])
  assert.deepEqual([...second.batches[0].identityIndices], [769, 13_215])
  assert.deepEqual([...second.dataBatches[0].geometry.positions], [10, 1, 10, 2])
  assert.deepEqual(second.dataBatches[0].geometry.positions, fresh.dataBatches[0].geometry.positions)
  assert.notEqual(second.dataBatches[0].geometry, first.dataBatches[0].geometry)
  assert.notEqual(second.batches[0].colors, first.batches[0].colors)
})

test('ISSUE-151: compatible view projections retain exact color owners at large cardinalities', () => {
  for (const count of [1_000, 10_000, 100_000]) {
    const source = createChartDefinition({
      coordinate: { kind: 'cartesian', axes: [
        { id: 'x', orientation: 'x', scale: 'linear', domain: { kind: 'numeric', minimum: 0, maximum: count - 1 } },
        { id: 'y', orientation: 'y', scale: 'linear', domain: { kind: 'numeric', minimum: 0, maximum: 9 } },
      ] },
      layers: [{
        id: 'points', kind: 'scatter', xAxis: 'x', yAxis: 'y', projection: 'raw',
        data: Array.from({ length: count }, (_, index) => ({ id: index, x: index, y: index % 10 })),
      }],
    })
    const before = createChartProjection(source, {
      viewport: { width: 800, height: 600 }, maximumRepresentatives: count,
    })
    const after = createChartProjection(source, {
      viewport: { width: 801, height: 600 }, maximumRepresentatives: count, previous: before,
    })

    assert.equal(after.dataBatches[0].geometry, before.dataBatches[0].geometry, `geometry ${count}`)
    assert.equal(after.batches[0].colors, before.batches[0].colors, `projected colors ${count}`)
    assert.equal(after.dataBatches[0].colors, before.dataBatches[0].colors, `data colors ${count}`)
    assert.equal(after.batches[0].colors.byteLength, count * 4, `color bytes ${count}`)
  }
})

test('ISSUE-151: exact color ownership follows model and representative identity/order revisions', () => {
  const definition = (data) => ({
    coordinate: { kind: 'radial' },
    layers: [{ id: 'share', kind: 'pie', data }],
  })
  const initial = createChartDefinition(definition([
    { id: 'alpha', value: 1 },
    { id: 'beta', value: 2 },
    { id: 'gamma', value: 3 },
  ]))
  const before = createChartProjection(initial, { viewport: { width: 200, height: 200 } })

  const geometryDefinition = definition([
    { id: 'alpha', value: 3 },
    { id: 'beta', value: 2 },
    { id: 'gamma', value: 1 },
  ])
  const geometryOwner = replaceChartDefinition(initial, geometryDefinition)
  const geometryChanged = createChartProjection(geometryOwner, {
    viewport: { width: 200, height: 200 }, previous: before,
  })
  const freshGeometry = createChartProjection(createChartDefinition(geometryDefinition), {
    viewport: { width: 200, height: 200 },
  })
  assert.notEqual(geometryChanged.dataBatches[0].geometry, before.dataBatches[0].geometry)
  assert.notEqual(geometryChanged.batches[0].colors, before.batches[0].colors)
  assert.deepEqual(geometryChanged.batches[0].colors, freshGeometry.batches[0].colors)

  const reorderedDefinition = definition([
    { id: 'gamma', value: 3 },
    { id: 'beta', value: 2 },
    { id: 'alpha', value: 1 },
  ])
  const reorderedOwner = replaceChartDefinition(geometryOwner, reorderedDefinition)
  const reordered = createChartProjection(reorderedOwner, {
    viewport: { width: 200, height: 200 }, previous: geometryChanged,
  })
  const freshReordered = createChartProjection(createChartDefinition(reorderedDefinition), {
    viewport: { width: 200, height: 200 },
  })
  assert.equal(reordered.dataBatches[0].geometry, geometryChanged.dataBatches[0].geometry)
  assert.notEqual(reordered.batches[0].colors, geometryChanged.batches[0].colors)
  assert.deepEqual(reordered.batches[0].colors, freshReordered.batches[0].colors)

  const replacedDefinition = definition([
    { id: 'delta', value: 3 },
    { id: 'epsilon', value: 2 },
    { id: 'zeta', value: 1 },
  ])
  const replacedOwner = replaceChartDefinition(reorderedOwner, replacedDefinition)
  const replaced = createChartProjection(replacedOwner, {
    viewport: { width: 200, height: 200 }, previous: reordered,
  })
  const freshReplaced = createChartProjection(createChartDefinition(replacedDefinition), {
    viewport: { width: 200, height: 200 },
  })
  assert.equal(replaced.dataBatches[0].geometry, reordered.dataBatches[0].geometry)
  assert.notEqual(replaced.batches[0].colors, reordered.batches[0].colors)
  assert.deepEqual(replaced.batches[0].colors, freshReplaced.batches[0].colors)
})

test('requires explicit heatmap reduction and never samples exact bars or radial segments', () => {
  const heatData = Array.from({ length: 256 }, (_, id) => ({ id, x: id % 16, y: Math.floor(id / 16), value: id + 1 }))
  const reducedHeat = createChartDefinition({
    coordinate: { kind: 'cartesian', axes },
    layers: [{
      id: 'heat', kind: 'heatmap', xAxis: 'x', yAxis: 'y',
      projection: { kind: 'aggregate', reduction: 'sum' }, data: heatData,
    }],
  })
  const reduced = createChartProjection(reducedHeat, { viewport: { width: 240, height: 160 }, maximumRepresentatives: 16 })
  assert.equal(reduced.batches[0].reduction, 'sum')
  assert.ok(reduced.batches[0].representatives.every((representative) => representative.kind === 'aggregate'))

  const categories = Array.from({ length: 20 }, (_, id) => `C${id}`)
  const bars = createChartDefinition({
    coordinate: { kind: 'cartesian', axes: [
      { id: 'category', orientation: 'x', scale: 'categorical', field: 'category', domain: { kind: 'categorical', values: categories } },
      { id: 'value', orientation: 'y', scale: 'linear', field: 'value' },
    ] },
    layers: [{ id: 'bars', kind: 'bar', xAxis: 'category', yAxis: 'value', data: categories.map((category, id) => ({ id, category, value: id })) }],
  })
  assert.equal(tryCreateChartProjection(bars, {
    viewport: { width: 240, height: 160 }, maximumRepresentatives: 10,
  }).error.code, 'chart-projection-ceiling-exceeded')

  const pie = createChartDefinition({
    coordinate: { kind: 'radial' },
    layers: [{ id: 'share', kind: 'pie', data: categories.map((_, id) => ({ id, value: id + 1 })) }],
  })
  assert.equal(tryCreateChartProjection(pie, {
    viewport: { width: 200, height: 200 }, maximumRepresentatives: 10,
  }).error.code, 'chart-projection-ceiling-exceeded')
})

test('projects zero-total pie as a deterministic empty result', () => {
  const source = createChartDefinition({
    coordinate: { kind: 'radial' },
    layers: [{ id: 'share', kind: 'donut', innerRadius: 0.5, data: [{ id: 1, value: 0 }] }],
  })
  const projection = createChartProjection(source, { viewport: { width: 200, height: 200 } })
  assert.deepEqual(projection.batches, [])
  assert.deepEqual(projection.dataBatches, [])
})

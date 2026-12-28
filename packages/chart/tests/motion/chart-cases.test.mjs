import assert from 'node:assert/strict'
import test from 'node:test'
import { createChartController } from '../../.verification-dist/controller.js'
import { createChartFlowController } from '../../.verification-dist/flow.js'
import { createChartRadarController } from '../../.verification-dist/radar.js'
import { chartEaseOut, getChartFrameDatumID, getChartFrameValueRange } from '../../.verification-dist/frame.js'
import { createChartMotionPlanner } from '../../.verification-dist/motion.js'

const viewport = { width: 800, height: 250 }
const startTime = Date.UTC(2026, 0, 1)
const seconds = value => startTime + value * 1_000
const hourLabel = hour => `${hour}:00`

// A motion of one millisecond on a straight line, so a time is also the share of the way.
const plan = createChartMotionPlanner({ duration: 1, easing: progress => progress })
const tweenBetween = (before, after) => {
  const motion = plan(before, after, { now: 0 })
  assert.ok(motion)
  return motion.at
}

function definition(kind, x, data) {
  return {
    coordinate: { kind: 'cartesian', axes: [
      { id: 'x', orientation: 'x', field: 'x', ...x },
      { id: 'y', orientation: 'y', field: 'y', scale: 'linear', domain: { kind: 'numeric', minimum: 0, maximum: 100 } },
    ] },
    layers: [{ id: 'readings', kind, data, xAxis: 'x', yAxis: 'y' }],
  }
}

function timeSeries(last) {
  const data = Array.from({ length: 41 }, (_, index) => {
    const id = last - 40 + index
    return { id, x: seconds(id), y: 50 + id % 18 }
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

function markX(frame, id) {
  const [batch] = frame.batches
  const index = batch.identityIndices.findIndex(identity => frame.identities[identity] === id)
  assert.ok(index >= 0, `Expected a mark for ${id}`)
  if (batch.type === 'polyline') return batch.positions[index * 2]
  return batch.rectangles[index * 4] + batch.rectangles[index * 4 + 2] / 2
}

function barHeight(frame, id) {
  const batch = frame.batches.find(batch => batch.type === 'rectangle')
  const index = batch.identityIndices.findIndex((_, index) => getChartFrameDatumID(frame, batch, index) === id)
  assert.ok(index >= 0, `Expected a bar for ${id}`)
  return batch.rectangles[index * 4 + 3]
}

function assertAligned(first, second) {
  assert.ok(Math.abs(first - second) < 0.001, `Expected ${first} to align with ${second}`)
}

test('radar fills, vertices and drawn segments move together after a data update', (t) => {
  const spokes = ['speed', 'accuracy', 'stability'].map(id => ({ id, label: id }))
  const definition = value => ({
    spokes, domain: { minimum: 0, maximum: 100 },
    series: [{ id: 'score', fill: true, values: spokes.map(({ id: spokeID }, index) => ({ id: index, spokeID, value: value + index })) }],
  })
  const radar = createChartRadarController(definition(35))
  t.after(() => radar.controller.dispose())
  const before = radar.controller.project({ viewport }).value
  assert.ok(radar.replace(definition(80)).ok)
  const after = radar.controller.project({ viewport }).value
  const frame = tweenBetween(before, after)(0.5)
  for (const [index, batch] of frame.batches.entries()) {
    const old = before.batches[index]
    const latest = after.batches[index]
    assert.ok(old.positions.some((position, vertex) => position !== latest.positions[vertex]))
    batch.positions.forEach((position, vertex) => assertAligned(position, (old.positions[vertex] + latest.positions[vertex]) / 2))
    batch.draw?.segments.forEach((position, vertex) => assertAligned(position, (old.draw.segments[vertex] + latest.draw.segments[vertex]) / 2))
  }
})

test('repacking a flow moves retained ribbons and nodes while links enter and leave', (t) => {
  const stages = [{ id: 'origin', nodes: [{ id: 'west' }, { id: 'east' }] }, { id: 'destination', nodes: [{ id: 'parcel' }, { id: 'direct' }] }]
  const links = [
    { id: 'west-direct', source: 'west', target: 'direct', weight: 48 },
    { id: 'east-parcel', source: 'east', target: 'parcel', weight: 36 },
  ]
  const extra = { id: 'west-parcel', source: 'west', target: 'parcel', weight: 54 }
  const flow = createChartFlowController({ stages, links })
  t.after(() => flow.controller.dispose())
  const before = flow.controller.project({ viewport }).value
  assert.ok(flow.replace({ stages, links: [extra, ...links] }).ok)
  const after = flow.controller.project({ viewport }).value

  function ribbon(frame, id, departing = false) {
    const batch = frame.batches.find(batch => batch.type === 'polygon' && !!batch.departing === departing)
    const index = batch.identityIndices.findIndex((_, mark) => getChartFrameDatumID(frame, batch, mark) === id)
    assert.ok(index >= 0)
    return { y: batch.positions[batch.triangles[index * 3] * 2 + 1], opacity: (batch.batchOpacity ?? 1) * (batch.markOpacity?.[index] ?? 1) }
  }

  const running = plan(before, after, { now: 0 })
  const middle = running.at(0.5)
  const oldY = ribbon(before, 'east-parcel').y
  const newY = ribbon(after, 'east-parcel').y
  assert.notEqual(oldY, newY)
  assertAligned(ribbon(middle, 'east-parcel').y, (oldY + newY) / 2)
  assert.equal(ribbon(middle, 'west-parcel').opacity, 0.5)
  const nodeHeight = frame => frame.batches.find(batch => batch.type === 'rectangle').rectangles[3]
  assert.notEqual(nodeHeight(before), nodeHeight(after))
  assertAligned(nodeHeight(middle), (nodeHeight(before) + nodeHeight(after)) / 2)

  assert.ok(flow.replace({ stages, links }).ok)
  const back = plan(after, flow.controller.project({ viewport }).value, { now: 0.5, running })
  assert.equal(ribbon(back.at(0.5), 'west-parcel', true).opacity, 0.5)
  assert.equal(ribbon(back.at(1), 'west-parcel', true).opacity, 0.25)
  assert.equal(ribbon(back.at(1.5), 'west-parcel', true).opacity, 0)
  assertAligned(ribbon(back.at(1.5), 'east-parcel').y, oldY)
})

test('a candle is one owner datum whose body moves to its new close', (t) => {
  const candles = (close) => {
    const { coordinate } = definition('scatter', { scale: 'linear', domain: { kind: 'numeric', minimum: 0, maximum: 4 } }, [])
    return { coordinate, layers: [{ kind: 'candlestick', id: 'candles', xAxis: 'x', yAxis: 'y', data: [
      { id: 'first', x: 1, open: 40, high: 85, low: 15, close: 50 },
      { id: 'second', x: 2, open: 40, high: 85, low: 15, close },
    ] }] }
  }
  const [before, after] = projections(t, candles(55), candles(70))
  const body = frame => frame.batches.find(batch => batch.type === 'rectangle')
  assert.deepEqual(Array.from(body(after).identityIndices, index => after.identities[index]), ['first', 'second'])
  const y = after.layout.axes[1].scale
  const top = frame => body(frame).rectangles[5]
  assertAligned(top(after), y.normalize(70))
  const middle = tweenBetween(before, after)(0.5)
  assertAligned(top(middle), (y.normalize(55) + y.normalize(70)) / 2)
  assert.equal(middle.batches.find(batch => batch.type === 'polyline').draw.segments.length, 16)
})

function pricedChart(rows, [minimum, maximum] = [0, 10], prices = [0, 20]) {
  return {
    coordinate: { kind: 'cartesian', axes: [
      { id: 'x', orientation: 'x', scale: 'linear', domain: { kind: 'numeric', minimum, maximum } },
      { id: 'y', orientation: 'y', scale: 'linear', domain: { kind: 'numeric', minimum: prices[0], maximum: prices[1] } },
    ] },
    layers: [{ id: 'price', kind: 'candlestick', xAxis: 'x', yAxis: 'y', data: rows.map(([id, open, high, low, close]) => ({ id, x: id, open, high, low, close })) }],
  }
}

/** Each candle as prices on the axes of its frame: its body from low to high, its wicks, its place and its opacity. */
function readCandles(frame, scales = frame.layout.axes) {
  const [x, y] = scales.map(axis => axis.geometryScale)
  const near = value => Math.round(value * 100) / 100
  const candles = {}
  for (const batch of frame.batches) {
    const share = index => near((batch.batchOpacity ?? 1) * (batch.markOpacity?.[index] ?? 1))
    if (batch.type === 'rectangle') {
      for (let row = 0; row < batch.identityIndices.length; row += 1) {
        const [left, top, width, height] = batch.rectangles.subarray(row * 4, row * 4 + 4)
        candles[getChartFrameDatumID(frame, batch, row)] = { x: near(x.invert(left + width / 2)), body: [near(y.invert(top + height)), near(y.invert(top))], opacity: share(row), wicks: [],
          ...(batch.turning?.has(row) ? { rises: batch.turning.get(row) } : {}) }
      }
      continue
    }
    for (let segment = 0; segment < batch.draw.roles.length; segment += 1) {
      const candle = candles[getChartFrameDatumID(frame, batch, batch.draw.endpoints[segment * 2])]
      const [left, first, , second] = batch.draw.segments.subarray(segment * 4, segment * 4 + 4)
      assert.equal(near(x.invert(left)), candle.x)
      candle.wicks.push([near(y.invert(Math.max(first, second))), near(y.invert(Math.min(first, second)))])
    }
  }
  return candles
}

test('a candle that turns closes at its open and grows on the other side of it', (t) => {
  const [rising, falling] = projections(t, pricedChart([[2, 10, 14, 8, 12], [5, 5, 6, 4, 5]]), pricedChart([[2, 10, 14, 4, 6], [5, 5, 6, 4, 5]]))
  const at = tweenBetween(rising, falling)
  assert.deepEqual([0, 0.25, 0.5, 1].map(now => readCandles(at(now))[2]), [
    { x: 2, body: [10, 12], opacity: 1, wicks: [[8, 10], [12, 14]], rises: true },
    { x: 2, body: [10, 10.5], opacity: 1, wicks: [[7, 10], [10.5, 14]], rises: true },
    { x: 2, body: [9, 10], opacity: 1, wicks: [[6, 9], [10, 14]], rises: false },
    { x: 2, body: [6, 10], opacity: 1, wicks: [[4, 6], [10, 14]], rises: false },
  ])
  const back = plan(falling, rising, { now: 0.25, running: plan(rising, falling, { now: 0 }) })
  assert.deepEqual([0.25, 1.25].map(now => readCandles(back.at(now))[2].body), [[10, 10.5], [10, 12]])
})

test('a mark keeps the direction it shows when another one leaves and when it leaves itself in the middle of a turn', (t) => {
  // By id, whether each mark that a frame says is turning rises.
  const directions = frame => frame.batches.filter(batch => batch.type === 'rectangle').map(batch =>
    Object.fromEntries(Array.from(batch.turning ?? [], ([row, rises]) => [getChartFrameDatumID(frame, batch, row), rises])))
  const candle = (id, close) => [id, 10, 16, 4, close]
  const waterfall = rows => ({
    ...definition('waterfall', { scale: 'categorical' }, []),
    layers: [{ id: 'balance', kind: 'waterfall', openingValue: 50, xAxis: 'x', yAxis: 'y', data: rows.map(([id, delta]) => ({ id, x: `c${id}`, role: 'change', delta })) }],
  })
  for (const chart of [pricedChart, waterfall]) {
    const row = (id, value) => chart === pricedChart ? candle(id, 10 + value) : [id, value]
    const [first, second, third] = projections(t, chart([row(1, 2), row(2, 2), row(3, 2), row(4, 2)]),
      chart([row(2, 2), row(3, -2), row(4, -2)]), chart([row(4, -2)]))
    const motion = plan(first, second, { now: 0 })
    assert.deepEqual(directions(motion.at(0.25)).reduce((all, own) => ({ ...all, ...own })), { 3: true, 4: true })
    assert.deepEqual(directions(motion.at(0.75)).reduce((all, own) => ({ ...all, ...own })), { 3: false, 4: false })
    // The third one leaves while it still rises, and the fourth one goes on turning.
    const interrupted = plan(second, third, { now: 0.25, running: motion })
    for (const [now, fourth] of [[0.25, true], [0.5, true], [1.1, false]]) {
      assert.deepEqual(directions(interrupted.at(now)).reduce((all, own) => ({ ...all, ...own })), { 3: true, 4: fourth }, `${chart.name} ${now}`)
    }
  }
})

test('a box keeps its body when the plot shows none of its strokes', (t) => {
  const box = ([minimum, maximum], summary) => ({
    coordinate: { kind: 'cartesian', axes: [{ id: 'x', orientation: 'x', scale: 'categorical' },
      { id: 'y', orientation: 'y', scale: 'linear', domain: { kind: 'numeric', minimum, maximum } }] },
    layers: [{ id: 'boxes', kind: 'box', xAxis: 'x', yAxis: 'y', data: [{ id: 'a', x: 'a', summary }] }],
  })
  const [first, second] = projections(t, box([22, 28], [1, 10, 20, 30, 40]), box([22, 28], [1, 10, 25, 30, 40]))
  assert.equal(first.batches.find(batch => batch.draw).draw.roles.length, 0)
  const motion = plan(first, second, { now: 0 })
  const height = first.batches[0].rectangles[3]
  for (const now of [0, 0.5, 0.9]) assert.ok(Math.abs(motion.at(now).batches[0].rectangles[3] - height) < 1e-3, `${now}`)
})

test('candles without a wick keep their open too, and a first wick grows out of the body', (t) => {
  const [first, second] = projections(t, pricedChart([[2, 10, 12, 10, 12], [5, 8, 9, 8, 9]]), pricedChart([[2, 10, 10, 6, 6], [5, 8, 13, 8, 9]]))
  const at = tweenBetween(first, second)
  assert.deepEqual(readCandles(at(0.25))[2].body, [10, 10.5])
  assert.deepEqual([0, 0.5].map(now => readCandles(at(now))[5].wicks), [[[9, 9]], [[9, 11]]])
})

test('a window of candles rolls on as one: new ones come in with the axis and old ones go out with it', (t) => {
  const rows = [[1, 5, 9, 3, 8], [4, 8, 12, 6, 10], [7, 10, 14, 8, 12], [10, 12, 13, 7, 9]]
  const [first, second] = projections(t, pricedChart(rows.slice(0, 3), [0, 9]), pricedChart(rows.slice(1), [3, 12]))
  const motion = plan(first, second, { now: 0 })
  // The scales of the target, on which a window that is half way there shows each candle 1.5 further right.
  assert.deepEqual(Object.entries(readCandles(motion.at(0.5))).map(([id, { x, opacity, wicks }]) => [Number(id), x, opacity, wicks.length]),
    [[1, 2.5, 0.5, 2], [4, 5.5, 1, 2], [7, 8.5, 1, 2], [10, 11.5, 0.5, 2]])
  // Another update on the way takes the leaving candle further along instead of stopping it.
  const [, , third] = projections(t, pricedChart(rows.slice(0, 3), [0, 9]), pricedChart(rows.slice(1), [3, 12]), pricedChart(rows.slice(1).with(-1, [10, 12, 15, 7, 14]), [3, 12]))
  const interrupted = readCandles(plan(second, third, { now: 0.5, running: motion }).at(1.5 - 1e-9))
  assert.deepEqual([interrupted[1].x, interrupted[4].x, interrupted[10].x], [1, 4, 10])
})

/** Candles that each have a slot of a plot 1,000 wide, whatever time lies between them. */
function datedChart(days) {
  const chart = pricedChart(days.map(day => [day, 5, 9, 3, 8]))
  const [, y] = chart.coordinate.axes
  return { ...chart, coordinate: { kind: 'cartesian', axes: [{ id: 'x', orientation: 'x', scale: 'categorical', categories: 'temporal' }, y] } }
}

/** Where the candles of a frame stand, as [day, center, opacity] with the plot as 0 to 1,000. */
function placeCandles(frame) {
  const { x, width } = frame.layout.plot
  const near = value => Math.round(value * 100) / 100
  const batches = frame.batches.filter(batch => batch.type === 'rectangle')
  return batches.flatMap(batch => Array.from(batch.identityIndices, (_, row) => [getChartFrameDatumID(frame, batch, row),
    near((batch.rectangles[row * 4] + batch.rectangles[row * 4 + 2] / 2 - x) / width * 1000), near((batch.batchOpacity ?? 1) * (batch.markOpacity?.[row] ?? 1))]))
    .sort((first, second) => first[1] - second[1])
}

test('a candle on temporal categories that joins or leaves keeps its distance from the others', (t) => {
  // Two candles become four: the new ones come in from the right, each one slot of the narrowing axis further on.
  const [two, four] = projections(t, datedChart([0, 3]), datedChart([0, 3, 4, 5]))
  const grow = tweenBetween(two, four)
  assert.deepEqual(placeCandles(grow(0)), [[0, 250, 1], [3, 750, 1], [4, 1250, 0], [5, 1750, 0]])
  assert.deepEqual(placeCandles(grow(0.5)), [[0, 187.5, 1], [3, 562.5, 1], [4, 937.5, 0.5], [5, 1312.5, 0.5]])
  assert.deepEqual(placeCandles(grow(1)), [[0, 125, 1], [3, 375, 1], [4, 625, 1], [5, 875, 1]])
  // One that joins in between starts there and pushes its neighbors apart, and one that leaves lets them close up.
  const [gap, filled] = projections(t, datedChart([0, 5]), datedChart([0, 3, 5]))
  assert.deepEqual(placeCandles(tweenBetween(gap, filled)(0)), [[0, 250, 1], [3, 500, 0], [5, 750, 1]])
  assert.deepEqual(placeCandles(tweenBetween(filled, gap)(0.5)).map(([day, x]) => [day, x]), [[0, 208.33], [3, 500], [5, 791.67]])
  // A rolling window moves by one slot, over a weekend too.
  const [before, after] = projections(t, datedChart([0, 1, 4, 5]), datedChart([1, 4, 5, 6]))
  const roll = tweenBetween(before, after)
  assert.deepEqual(placeCandles(roll(0)).filter(([, , opacity]) => opacity > 0), [[0, 125, 1], [1, 375, 1], [4, 625, 1], [5, 875, 1]])
  assert.deepEqual(placeCandles(roll(1)).map(([day, x]) => [day, x]), [[0, -125], [1, 125], [4, 375], [5, 625], [6, 875]])
  // The ticks go the same way as their candles, also after an interruption.
  const motion = plan(before, after, { now: 0 })
  const [, , grown] = projections(t, datedChart([0, 1, 4, 5]), datedChart([1, 4, 5, 6]), datedChart([1, 4, 5, 6, 7]))
  const next = plan(after, grown, { now: 0.5, running: motion })
  for (const share of [0, 0.3, 0.9]) {
    const frame = next.at(next.start + (next.end - next.start) * share)
    const { x, width } = frame.layout.plot
    const ticks = new Map(frame.layout.axes[0].ticks.map(({ value, position }) => [value, (position - x) / width * 1000]))
    for (const [day, center] of placeCandles(frame)) if (ticks.has(day)) assert.ok(Math.abs(ticks.get(day) - center) < 0.02, `${share}: ${day}`)
  }
  assert.deepEqual(placeCandles(next.at(next.start)).map(([day, x]) => [day, x]), [[0, 0], [1, 250], [4, 500], [5, 750], [6, 1000], [7, 1250]])
})

test('a heatmap column that is still appearing when the window rolls on carries on', (t) => {
  const chart = columns => definition('heatmap', { scale: 'categorical' }, columns.map(column => ({ id: column, x: `c${column}`, y: 50, value: 1 })))
  const [first, grown, rolled] = projections(t, chart([1, 2, 3]), chart([1, 2, 3, 4]), chart([2, 3, 4, 5]))
  const motion = plan(first, grown, { now: 0 })
  const shown = frame => new Map(Array.from(frame.batches[0].identityIndices, (_, row) => [getChartFrameDatumID(frame, frame.batches[0], row),
    [Math.round(frame.batches[0].cells[row * 5]), frame.batches[0].markOpacity?.[row] ?? 1]]))
  const next = plan(grown, rolled, { now: 0.4, running: motion })
  const [before, after] = [shown(motion.at(0.4)), shown(next.at(0.4))]
  for (const column of [1, 2, 3, 4]) assert.deepEqual(after.get(column), before.get(column))
  assert.ok(before.get(4)[1] < 1)
  assert.equal(shown(next.at(1.4 - 1e-9)).get(4)[1] > 0.99, true)
})

test('marks that join or leave follow a value axis that changes its domain', (t) => {
  const chart = (kind, ids, maximum) => ({
    coordinate: { kind: 'cartesian', axes: [{ id: 'x', orientation: 'x', scale: 'linear', domain: { kind: 'numeric', minimum: 0, maximum: 10 } },
      { id: 'y', orientation: 'y', scale: 'linear', domain: { kind: 'numeric', minimum: 0, maximum } }] },
    layers: [{ id: 'marks', kind, xAxis: 'x', yAxis: 'y', data: ids.map(id => kind === 'scatter' ? { id, x: id, y: 5 } : { id, x: id, open: 5, close: 6, high: 7, low: 4 }) }],
  })
  for (const kind of ['scatter', 'candlestick']) {
    const [first, second] = projections(t, chart(kind, [2, 5], 10), chart(kind, [5, 8], 20))
    const at = tweenBetween(first, second)
    const heights = now => Object.fromEntries(at(now).batches.filter(batch => batch.positions).flatMap(batch =>
      Array.from(batch.identityIndices, (_, index) => [getChartFrameDatumID(at(now), batch, index), batch.positions[index * 2 + 1]])))
    for (const now of [0, 0.5, 1]) {
      const { 2: leaving, 5: staying, 8: joining } = heights(now)
      assert.ok(Math.abs(leaving - staying) < 1e-3 && Math.abs(joining - staying) < 1e-3, `${kind} ${now}: ${leaving} ${staying} ${joining}`)
    }
  }
})

test('a bar that crosses zero shrinks into it before it grows on the other side', (t) => {
  const bars = (values, horizontal, placement) => ({
    coordinate: { kind: 'cartesian', axes: [
      { id: 'category', orientation: horizontal ? 'y' : 'x', scale: 'categorical' },
      { id: 'value', orientation: horizontal ? 'x' : 'y', scale: 'linear', domain: { kind: 'numeric', minimum: -10, maximum: 10 } },
    ] },
    layers: [{ id: 'bars', kind: 'bar', xAxis: horizontal ? 'value' : 'category', yAxis: horizontal ? 'category' : 'value', ...(horizontal ? { orientation: 'horizontal' } : {}),
      ...(placement ? { placement } : {}), data: values.map((value, id) => horizontal ? { id, x: value, y: `c${id}` } : { id, x: `c${id}`, y: value }) }],
  })
  for (const horizontal of [false, true]) {
    for (const placement of [undefined, 'grouped', { stack: 'all' }]) {
      const [first, second] = projections(t, bars([8, -4], horizontal, placement), bars([-8, 4], horizontal, placement))
      const motion = createChartMotionPlanner({ duration: 1, easing: progress => progress })(first, second, { now: 0 })
      const scale = second.layout.axes.find(({ axis }) => axis.id === 'value').geometryScale
      const span = (now, row) => {
        const rectangle = motion.at(now).batches[0].rectangles.subarray(row * 4, row * 4 + 4)
        const start = rectangle[horizontal ? 0 : 1]
        return [scale.invert(start), scale.invert(start + rectangle[horizontal ? 2 : 3])].map(value => Math.round(value * 10) / 10 + 0).sort((a, b) => a - b)
      }
      const message = JSON.stringify([horizontal, placement])
      assert.deepEqual([span(0, 0), span(1, 0), span(0, 1), span(1, 1)], [[0, 8], [-8, 0], [-4, 0], [0, 4]], message)
      for (const now of [0.2, 0.4, 0.5, 0.6, 0.8]) for (const row of [0, 1]) assert.ok(span(now, row).includes(0), `${message} ${now}: ${span(now, row)}`)
      const halfway = span(0.5, 0)
      assert.ok(halfway[1] - halfway[0] < 0.1, `${message}: ${halfway}`)
    }
  }
})

test('a change of a waterfall that turns keeps the balance it starts from', (t) => {
  const waterfall = (delta) => {
    const chart = definition('waterfall', { scale: 'categorical' }, [
      { id: 'first', x: 'a', role: 'change', delta: 40 }, { id: 'turns', x: 'b', role: 'change', delta }, { id: 'sum', x: 'c', role: 'total' }])
    return { ...chart, layers: [{ ...chart.layers[0], openingValue: 0 }] }
  }
  const [first, second] = projections(t, waterfall(20), waterfall(-20))
  const at = tweenBetween(first, second)
  const scale = second.layout.axes[1].geometryScale
  const bar = now => {
    const [batch] = at(now).batches
    const [, y, , height] = batch.rectangles.subarray(4, 8)
    return [Math.round(scale.invert(y + height)), Math.round(scale.invert(y)), batch.turning.get(1)]
  }
  // Bars on an axis that rests start and end gently.
  assert.deepEqual([0, 0.25, 0.75, 1].map(bar), [[40, 60, true], [40, 54, true], [26, 40, false], [20, 40, false]])
})

test('a bar of a waterfall fades while it grows and closes, also when the motion is interrupted', (t) => {
  const waterfall = (...ids) => {
    const chart = definition('waterfall', { scale: 'categorical' }, [...ids.map(id => ({ id, x: id, role: 'change', delta: 10 })), { id: 'sum', x: 'sum', role: 'total' }])
    return { ...chart, layers: [{ ...chart.layers[0], openingValue: 10 }] }
  }
  const charts = [waterfall('a', 'b'), waterfall('a', 'c', 'b'), waterfall('a', 'b')]
  const [first, second, third] = projections(t, ...charts).map((projection, index) => ({ ...projection, definition: charts[index] }))
  const opacities = frame => Object.fromEntries(frame.batches.flatMap(batch => Array.from(batch.identityIndices,
    (_, index) => [getChartFrameDatumID(frame, batch, index), Math.round((batch.markOpacity?.[index] ?? 1) * 100) / 100])))
  const joins = plan(first, second, { now: 0 })
  assert.deepEqual([0, 0.5, 1].map(now => opacities(joins.at(now))), [0, 0.5, 1].map(c => ({ a: 1, b: 1, c, sum: 1 })))
  const leaves = plan(second, third, { now: 0.5, running: joins })
  assert.deepEqual([0.5, 1, 1.5].map(now => opacities(leaves.at(now))), [0.5, 0.25, 0].map(c => ({ a: 1, b: 1, c, sum: 1 })))
})

test('cells keep their colors when the greatest one leaves and take new ones on the way', (t) => {
  const chart = (...values) => definition('heatmap', { scale: 'categorical' }, values.map((value, index) => ({ id: index, x: `c${index}`, y: 50, value })))
  const [first, second] = projections(t, chart(0, 10, 20), chart(0, 10))
  const at = tweenBetween(first, second)
  const shades = frame => frame.batches.filter(batch => batch.batchOpacity !== 0).map((batch) => {
    const [minimum, maximum] = getChartFrameValueRange(batch)
    return Array.from({ length: batch.cells.length / 5 }, (_, index) => Math.round((batch.cells[index * 5 + 4] - minimum) / (maximum - minimum) * 100) / 100)
  })
  assert.deepEqual([shades(first), shades(second)], [[[0, 0.5, 1]], [[0, 1]]])
  assert.deepEqual([0, 0.5, 1].map(now => shades(at(now))), [[[0, 0.5], [1]], [[0, 0.67], [1]], [[0, 1]]])
  // One value alone lies in the middle, and it leaves the middle as others join.
  const [alone, together] = projections(t, chart(8), chart(8, 0))
  const joining = tweenBetween(alone, together)
  assert.deepEqual([0, 0.5, 1].map(now => shades(joining(now))[0][0]), [0.5, 0.75, 1])
})

test('a rolling time window carries readable clock ticks and line points through the same edges', (t) => {
  const [before, after] = projections(t, timeSeries(119), timeSeries(120))
  const tween = tweenBetween(before, after)
  const first = tween(0)
  const incoming = axisTick(first, seconds(120))
  assert.ok(incoming.position > before.layout.plot.x + before.layout.plot.width)
  assertAligned(incoming.position, markX(first, 120))

  const middle = tween(0.5)
  for (const time of [90, 100, 110].map(seconds)) {
    const tick = axisTick(middle, time)
    assert.equal(tick.opacity, 1)
    assert.ok(tick.position < axisTick(before, time).position)
    assert.ok(tick.position > axisTick(after, time).position)
    assertAligned(tick.position, markX(middle, (time - startTime) / 1_000))
  }
  assert.ok(axisTick(middle, seconds(80)).position < before.layout.plot.x)
})

test('an incoming category follows its bar from the right and keeps its position when interrupted', (t) => {
  const [before, after, revised] = projections(t, hourlyBars(17), hourlyBars(18), hourlyBars(18, 36))
  const running = plan(before, after, { now: 0 })
  const first = running.at(0)
  const labelX = axisTick(first, hourLabel(18)).position
  assert.ok(labelX > before.layout.plot.x + before.layout.plot.width)
  assertAligned(labelX, markX(first, 18))
  const middle = running.at(0.65)
  const current = axisTick(middle, hourLabel(18)).position
  const height = barHeight(middle, 18)
  assertAligned(current, markX(middle, 18))
  assert.ok(axisTick(middle, hourLabel(10)).position < axisTick(before, hourLabel(10)).position)

  const next = plan(after, revised, { now: 0.65, running })
  const resumed = next.at(0.65)
  assertAligned(axisTick(resumed, hourLabel(18)).position, current)
  assertAligned(markX(resumed, 18), current)
  assertAligned(barHeight(resumed, 18), height)
  assertAligned(axisTick(next.at(next.end), hourLabel(18)).position, axisTick(revised, hourLabel(18)).position)
})

// Line charts break at missing values, which projects the path as a segment list.
const hourlyLine = last => ({ ...hourlyBars(last), layers: [{ ...hourlyBars(last).layers[0], kind: 'line', missing: 'break' }] })
const lines = frame => frame.batches.filter(batch => batch.type === 'polyline')
/** The place of a point of the only line of a frame, also while the point leaves. */
function linePoint(frame, id) {
  const [path] = lines(frame)
  const index = Array.from(path.identityIndices.keys()).find(index => getChartFrameDatumID(frame, path, index) === id)
  assert.ok(index !== undefined, `Expected ${id} on the line`)
  return path.positions.slice(index * 2, index * 2 + 2)
}

test('a categorical line window slides its path and ends where a line at rest ends', (t) => {
  const [before, after] = projections(t, hourlyLine(17), hourlyLine(18))
  const tween = tweenBetween(before, after)
  const [start, end] = [markX(before, 10), markX(before, 17)]
  const first = tween(0)
  assert.equal(lines(first).length, 1)
  assert.ok(lines(first).every(batch => (batch.batchOpacity ?? 1) === 1))
  assert.ok(axisTick(first, hourLabel(18)).position > before.layout.plot.x + before.layout.plot.width)
  assertAligned(markX(first, 12), markX(before, 12))
  // The point that joins comes out of the last one, although its category is still beyond the plot.
  assert.deepEqual(linePoint(first, 18), linePoint(before, 17))

  const middle = tween(0.5)
  assert.equal(lines(middle).length, 1)
  const kept = markX(middle, 12)
  assert.ok(kept < markX(before, 12) && kept > markX(after, 12))
  assertAligned(kept, axisTick(middle, hourLabel(12)).position)
  // Both ends stay in the first and the last slot, on the path that slides through.
  assertAligned(linePoint(middle, 10)[0], start)
  assertAligned(linePoint(middle, 10)[1], (linePoint(before, 10)[1] + linePoint(before, 11)[1]) / 2)
  assertAligned(linePoint(middle, 18)[0], end)
  assert.deepEqual(linePoint(tween(1), 10), linePoint(after, 11))
  assert.deepEqual(linePoint(tween(1), 18), linePoint(after, 18))
})

test('a line that rolls on before it arrives keeps its points with their ticks and gives up those beyond the plot', (t) => {
  const steps = projections(t, ...Array.from({ length: 12 }, (_, index) => hourlyLine(17 + index)))
  let running = null
  for (let index = 1; index < steps.length; index += 1) {
    const now = index * 0.5
    const shown = running && { points: lines(running.at(now))[0].positions.slice(), last: linePoint(running.at(now), 16 + index) }
    running = plan(steps[index - 1], steps[index], { now, running })
    const resumed = running.at(now)
    if (shown) assertAligned(linePoint(resumed, 16 + index)[0], shown.last[0])
    assert.ok(lines(resumed)[0].identityIndices.length <= 11, `${lines(resumed)[0].identityIndices.length} points`)
    // The point that joined in the motion before is half a slot late and is inside the plot again by now.
    const later = running.at(now + 0.5)
    assertAligned(linePoint(later, 16 + index)[0], axisTick(later, hourLabel(16 + index)).position)
  }
})

test('a line on a time axis slides out with its points, with or without a break at missing values', (t) => {
  const series = missing => (last) => {
    const chart = timeSeries(last)
    return { ...chart, layers: [{ ...chart.layers[0], data: chart.layers[0].data.slice(1, -4), ...(missing ? { missing } : {}) }] }
  }
  for (const missing of [undefined, 'break']) {
    const line = series(missing)
    const [before, after] = projections(t, line(119), line(124))
    const tween = tweenBetween(before, after)
    const [lastBefore, lastAfter] = [markX(before, 115), markX(after, 120)]
    assertAligned(lastBefore, lastAfter)
    for (const share of [0, 0.5, 1]) {
      const frame = tween(share)
      assert.equal(lines(frame).length, 1, `${missing} ${share}`)
      const { positions } = lines(frame)[0]
      assertAligned(positions.at(-2), lastBefore)
      assert.ok(positions[0] <= frame.layout.plot.x + 0.001, `${missing} ${share}: the line reaches the edge of the plot`)
    }
  }
})

test('a line with more data than room slides although each window shows other points of it', (t) => {
  const dense = (from) => {
    const data = Array.from({ length: 20_000 }, (_, index) => ({ id: index, x: index, y: 50 + 40 * Math.sin(index * 1.7) }))
    return definition('line', { scale: 'linear', domain: { kind: 'numeric', minimum: from, maximum: from + 15_000 } }, data)
  }
  const controller = createChartController({ definition: dense(1_000) })
  t.after(() => controller.dispose())
  const before = controller.project({ viewport, maximumRepresentatives: 4_000 }).value
  assert.ok(controller.replaceDefinition(dense(1_500)).ok)
  const after = controller.project({ viewport, maximumRepresentatives: 4_000 }).value
  assert.ok(lines(after)[0].identityIndices.length < 15_000)
  const middle = plan(before, after, { now: 0, view: 'settled' }).at(0.5)
  assert.equal(lines(middle).length, 1)
  assert.equal(lines(middle)[0].batchOpacity ?? 1, 1)
})

test('categorical bars ease into and out of changes in height', (t) => {
  const [before, accumulated, advanced] = projections(t, hourlyBars(17), hourlyBars(17, 36), hourlyBars(18))
  const accumulate = tweenBetween(before, accumulated)
  const advance = tweenBetween(accumulated, advanced)
  const times = [0, 0.1, 0.2, 0.9, 1].map(chartEaseOut)
  const changes = [
    { name: 'accumulating bar', samples: times.map(progress => barHeight(accumulate(progress), 17)),
      from: barHeight(before, 17), to: barHeight(accumulated, 17) },
    { name: 'incoming bar', samples: times.map(progress => barHeight(advance(progress), 18)),
      from: 0, to: barHeight(advanced, 18) },
    { name: 'departing bar', samples: times.map(progress => -barHeight(advance(progress), 10)),
      from: -barHeight(accumulated, 10), to: 0 },
  ]
  for (const { name, samples, from, to } of changes) {
    const [start, first, second, late, finish] = samples
    assertAligned(start, from)
    assertAligned(finish, to)
    assert.ok(start < first && second < late && late < finish, name)
    assert.ok(first - start < second - first, `${name} accelerates from the start`)
    assert.ok(finish - late < second - first, `${name} slows toward its destination`)
  }
})

test('continuous heatmap playback releases cells and ticks once they leave the plot', (t) => {
  const columns = 12
  const regions = ['a', 'b', 'c', 'd', 'e']
  const updates = Array.from({ length: 100 }, (_, first) => {
    const data = Array.from({ length: columns }, (_, offset) => first + offset)
      .flatMap(column => regions.map(region => ({ id: `${column}-${region}`, x: `minute-${column}`, y: region, count: column % 20 })))
    return {
      coordinate: { kind: 'cartesian', axes: [
        { id: 'x', orientation: 'x', field: 'x', scale: 'categorical', ticks: columns },
        { id: 'y', orientation: 'y', field: 'y', scale: 'categorical' },
      ] },
      layers: [{ id: 'readings', kind: 'heatmap', data, xAxis: 'x', yAxis: 'y', valueField: 'count' }],
    }
  })
  let [previous, ...targets] = projections(t, ...updates)
  let running = null
  let now = 0
  for (const target of targets) {
    running = plan(previous, target, { now, running })
    previous = target
    now += 0.8
    const shown = running.at(now)
    assert.ok(shown.batches[0].identityIndices.length <= (columns + 2) * regions.length)
    assert.ok(shown.layout.axes[0].ticks.length <= columns + 2)
  }
})

test('an incompatible path in a mixed chart does not skip other layers', (t) => {
  const chart = (values) => {
    const rows = values.map((y, index) => ({ id: `orders-${index}`, x: index, y }))
    const input = definition('bar', { scale: 'categorical', domain: { kind: 'categorical', values: [0, 1, 2] } }, rows)
    // Revised forecasts replace the later points, so the path cannot move point by point.
    input.layers.push({ id: 'forecasts', kind: 'line', xAxis: 'x', yAxis: 'y', missing: 'break',
      data: rows.map(({ x, y }) => ({ id: rows.length > 2 && x > 0 ? `revised-${x}` : `target-${x}`, x, y })) })
    return input
  }
  const [before, after, back] = projections(t, chart([30, 60]), chart([80, 60, 45]), chart([30, 60]))
  const running = plan(before, after, { now: 0 })
  const middle = running.at(0.5)
  assertAligned(barHeight(middle, 'orders-0'), (barHeight(before, 'orders-0') + barHeight(after, 'orders-0')) / 2)
  const lines = middle.batches.filter(batch => batch.type === 'polyline')
  assert.equal(lines.length, 2)
  assert.ok(lines.every(batch => batch.batchOpacity === 0.5))
  assert.ok(lines[0].departing)
  assert.equal(getChartFrameDatumID(middle, lines[0], 0), 'target-0')
  const end = running.at(1)
  assert.equal(end.batches.find(batch => batch.departing).batchOpacity, 0)
  assert.deepEqual(end.batches.find(batch => batch.type === 'polyline' && !batch.departing).positions,
    after.batches.find(batch => batch.type === 'polyline').positions)
  const reversed = plan(after, back, { now: 0.5, running }).at(0.5)
  assert.deepEqual(reversed.batches.filter(batch => batch.type === 'polyline').map(batch => batch.batchOpacity).sort(), [0, 0.5, 0.5])
})

test('removing an interior observation moves the line on fixed axes', (t) => {
  const rows = [{ id: 'first', x: 0, y: 25 }, { id: 'invalid', x: 1, y: 90 }, { id: 'last', x: 2, y: 35 }]
  const axis = { scale: 'linear', domain: { kind: 'numeric', minimum: 0, maximum: 2 } }
  const [before, after] = projections(t, definition('line', axis, rows), definition('line', axis, [rows[0], rows[2]]))
  assert.equal(before.batches[0].draw, undefined)
  const middle = tweenBetween(before, after)(0.5)
  const [oldPath, newPath] = middle.batches
  assert.equal(oldPath.batchOpacity, 0.5)
  assert.equal(newPath.batchOpacity, 0.5)
  assert.equal(getChartFrameDatumID(middle, oldPath, 1), 'invalid')
  assert.equal(getChartFrameDatumID(middle, newPath, 1), 'last')
})

test('pie slices open and close their share so the ring never gaps or overlaps', (t) => {
  const pie = rows => ({ coordinate: { kind: 'radial' }, layers: [{ id: 'share', kind: 'pie', getValue: row => row.value,
    data: rows.map(([id, value]) => ({ id, value })) }] })
  const [before, after] = projections(t, pie([['a', 2], ['b', 1], ['c', 3]]), pie([['a', 2], ['c', 3], ['d', 1]]))
  const tween = tweenBetween(before, after)
  for (const progress of [0, 0.3, 0.6, 1]) {
    const frame = tween(progress)
    const slices = frame.batches.flatMap(batch => batch.type !== 'arc' ? [] : Array.from(batch.identityIndices, (_, index) => ({
      id: getChartFrameDatumID(frame, batch, index),
      start: batch.arcs[index * 6 + 4], end: batch.arcs[index * 6 + 5],
      opacity: batch.batchOpacity ?? 1,
    })))
    const byID = Object.fromEntries(slices.map(slice => [slice.id, slice]))
    // a, the closing b, c and the opening d tile the whole circle in order at every frame.
    const order = ['a', 'b', 'c', 'd'].filter(id => byID[id])
    assertAligned(byID[order[0]].start, 0)
    for (let index = 1; index < order.length; index++) assertAligned(byID[order[index]].start, byID[order[index - 1]].end)
    assertAligned(byID[order.at(-1)].end, Math.PI * 2)
    for (const slice of slices) assertAligned(slice.opacity, 1)
  }
})

test('point radius and membership move even when the axes stay fixed', (t) => {
  const chart = (x, size, ids) => {
    const input = definition('scatter', { scale: 'linear', domain: { kind: 'numeric', minimum: 0, maximum: 10 } },
      ids.map((id, index) => ({ id, x: x + index, y: 20, size: size + index })))
    input.layers[0].size = { getValue: row => row.size, maximumRadius: 20, domainMaximum: 20 }
    return input
  }
  const [before, after] = projections(t, chart(2, 4, ['kept', 'removed']), chart(5, 12, ['kept', 'added']))
  const tween = tweenBetween(before, after)
  const middle = tween(0.5)
  // A mark that leaves fades above those that stay, where it is not hidden by a parent that holds it.
  const [entering, leaving] = middle.batches
  assert.equal(getChartFrameDatumID(middle, leaving, 0), 'removed')
  assert.equal(leaving.batchOpacity, 0.5)
  assert.equal(entering.markOpacity[1], 0.5)
  const [first] = before.batches
  const [last] = after.batches
  assert.notEqual(first.radii[0], last.radii[0])
  assertAligned(entering.radii[0], (first.radii[0] + last.radii[0]) / 2)
  assert.deepEqual(tween(1).batches.find(batch => !batch.departing).radii, last.radii)
})

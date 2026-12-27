import assert from 'node:assert/strict'
import test from 'node:test'
import { createChartController } from '../../.verification-dist/controller.js'
import { createChartDefinition, tryCreateChartDefinition, tryReplaceChartDefinition } from '../../.verification-dist/definition.js'
import { createChartModel, getChartDatumInfo } from '../../.verification-dist/model.js'
import { chartMomentExtent, chartTickPrecision, tryCreateChartPlotLayout } from '../../.verification-dist/layout.js'
import { tryCreateChartProjection } from '../../.verification-dist/projection.js'
import { hitTestChartProjection } from '../../.verification-dist/query.js'
import { tryCreateLinearScale, tryCreateLogarithmicScale, tryCreateTemporalScale } from '../../.verification-dist/scale.js'

test('definition replacement resolves source values once and retains geometry on metadata-only changes', () => {
  const reads = { id: 0, x: 0, y: 0 }
  const definition = (category) => ({
    coordinate: { kind: 'cartesian', axes: [
      { id: 'x', orientation: 'x', scale: 'categorical' }, { id: 'y', orientation: 'y', scale: 'linear' },
    ] },
    layers: [{
      id: 'orders', kind: 'bar', xAxis: 'x', yAxis: 'y', data: [{ id: 1, category, total: 4 }],
      getID: (row) => { reads.id++; return row.id },
      getX: (row) => { reads.x++; return row.category },
      getY: (row) => { reads.y++; return row.total },
    }],
  })
  const initial = createChartDefinition(definition('A'))
  const viewport = { width: 400, height: 240 }
  const projected = tryCreateChartProjection(initial, { viewport }).value
  const next = tryReplaceChartDefinition(initial, definition('B')).value
  const updated = tryCreateChartProjection(next, { viewport, previous: projected }).value
  assert.deepEqual(reads, { id: 2, x: 2, y: 2 })
  assert.equal(next.model.diagnostics.reusedLayers, 1)
  assert.equal(next.model.diagnostics.rebuiltIndexEntries, 0)
  assert.equal(next.model.identities, initial.model.identities)
  assert.equal(updated.dataBatches[0].geometry, projected.dataBatches[0].geometry)
  assert.equal(updated.layerRevisions[0].semantic, projected.layerRevisions[0].semantic + 1)
  assert.deepEqual(getChartDatumInfo(initial.model, 1), { id: 1, layerID: 'orders', kind: 'bar', x: 'A', y: 4, value: 4 })
  assert.deepEqual(getChartDatumInfo(next.model, 1), { id: 1, layerID: 'orders', kind: 'bar', x: 'B', y: 4, value: 4 })
  assert.equal(getChartDatumInfo(next.model, '1'), null)
  assert.equal(getChartDatumInfo(createChartModel(next.model.toModel()), 1), null)
  assert.equal(tryReplaceChartDefinition(next, definition('B')).value, next)
})

test('automatic linear domains round outward so ticks can reach both edges', () => {
  const domain = (values, ticks) => createChartDefinition({
    coordinate: { kind: 'cartesian', axes: [
      { id: 'x', orientation: 'x', scale: 'categorical' },
      { id: 'y', orientation: 'y', scale: 'linear', ...(ticks === undefined ? {} : { ticks }) },
    ] },
    layers: [{ id: 'line', kind: 'line', xAxis: 'x', yAxis: 'y', data: values.map((y, index) => ({ id: `${index}`, x: index, y })) }],
  }).axes[1].domain
  assert.deepEqual(domain([62, 93]), { kind: 'numeric', minimum: 60, maximum: 100 })
  assert.deepEqual(domain([27, 76]), { kind: 'numeric', minimum: 20, maximum: 80 })
  assert.deepEqual(domain([0.12, 0.87]), { kind: 'numeric', minimum: 0, maximum: 1 })
  // An explicit count rounds to the step that count needs.
  assert.deepEqual(domain([62, 93], 3), { kind: 'numeric', minimum: 60, maximum: 100 })
  assert.deepEqual(domain([-30, 65], 5), { kind: 'numeric', minimum: -50, maximum: 100 })
})

test('stacked bars share signed accumulators and reserve independent category slots', () => {
  for (const orientation of ['vertical', 'horizontal']) {
    const horizontal = orientation === 'horizontal'
    const axes = [
      { id: 'x', orientation: 'x', scale: horizontal ? 'linear' : 'categorical' },
      { id: 'y', orientation: 'y', scale: horizontal ? 'categorical' : 'linear' },
    ]
    const bar = (id, stack, amounts) => ({ id, kind: 'bar', xAxis: 'x', yAxis: 'y', orientation,
      ...(stack === undefined ? {} : { placement: { stack } }),
      data: amounts.map(([category, value], index) => horizontal ? { id: `${id}-${index}`, x: value, y: category }
        : { id: `${id}-${index}`, x: category, y: value }) })
    const input = { coordinate: { kind: 'cartesian', axes }, layers: [
      bar('one', 'left', [['A', 40], ['B', -10]]), bar('two', 'left', [['A', 25], ['B', -20]]),
      bar('three', 'left', [['A', -12], ['B', 0]]), bar('other', 'right', [['A', 5]]), bar('default', undefined, [['A', 3]]),
    ] }
    const chart = createChartDefinition(input)
    // The stacked extent -30–65 rounds outward to a 25 step.
    assert.deepEqual(chart.axes[horizontal ? 0 : 1].domain, { kind: 'numeric', minimum: -50, maximum: 75 })
    const [one, two, three, other, ordinary] = chart.model.toModel().layers
    const values = ({ x1, y1, x2, y2 }) => horizontal ? [x1, x2, y1, y2] : [y1, y2, x1, x2]
    assert.deepEqual(one.data.map(values), [[0, 40, 0, .5], [0, -10, 1, 1.5]])
    assert.deepEqual(two.data.map(values), [[40, 65, 0, .5], [-10, -30, 1, 1.5]])
    assert.deepEqual(three.data.map(values), [[0, -12, 0, .5], [0, 0, 1, 1.5]])
    assert.deepEqual(values(other.data[0]), [0, 5, .5, 1])
    assert.deepEqual(values(ordinary.data[0]), [0, 3, 0, 1])
    // Renderers read each placed layer's slot to tell one category group from the next.
    assert.deepEqual(chart.layers.map(({ barSlot }) => barSlot),
      [{ index: 0, count: 2 }, { index: 0, count: 2 }, { index: 0, count: 2 }, { index: 1, count: 2 }, undefined])
    assert.equal(getChartDatumInfo(chart.model, 'two-1').value, -20)
    const clipped = createChartDefinition({ ...input, coordinate: { kind: 'cartesian', axes: axes.map((axis) =>
      axis.scale === 'linear' ? { ...axis, domain: { kind: 'numeric', minimum: 0, maximum: 50 } } : axis) } })
    const projection = tryCreateChartProjection(clipped, { viewport: { width: 400, height: 240 } }).value
    const segment = projection.batches.find((batch) => batch.layerIndex === 1)
    const [x, y, width, height] = segment.rectangles
    const { plot } = projection.layout
    assert.ok(Math.abs((horizontal ? x + width : y) - (horizontal ? plot.x + plot.width : plot.y)) < 0.0001)
    assert.equal(hitTestChartProjection(projection, { x: x + width / 2, y: y + height / 2, maximumHits: 1 })[0].id, 'two-0')

    const changed = { ...input, layers: [bar('one', 'left', [['A', 10], ['B', -10]]), ...input.layers.slice(1)] }
    const next = tryReplaceChartDefinition(chart, changed).value
    assert.deepEqual(values(next.model.toModel().layers[1].data[0]), [10, 35, 0, .5])
    assert.equal(next.model.diagnostics.reusedLayers, 3)
    const duplicate = { ...input, layers: [bar('one', 'left', [['A', 1], ['A', 2]])] }
    assert.equal(tryReplaceChartDefinition(chart, duplicate).ok, false)
    const overflow = { ...input, layers: [bar('one', 'left', [['A', Number.MAX_VALUE]]), bar('two', 'left', [['A', Number.MAX_VALUE]])] }
    assert.equal(tryReplaceChartDefinition(chart, overflow).ok, false)
    assert.deepEqual(values(chart.model.toModel().layers[1].data[0]), [40, 65, 0, .5])
  }
})

test('right axes use an independent scale and distinguish default insets from explicit legacy insets', () => {
  const input = (side) => ({
    coordinate: { kind: 'cartesian', axes: [
      { id: 'day', orientation: 'x', scale: 'categorical' },
      { id: 'count', orientation: 'y', scale: 'linear', domain: { kind: 'numeric', minimum: 0, maximum: 400 } },
      { id: 'rate', orientation: 'y', scale: 'linear', side, label: 'Conversion', unit: 'percent', domain: { kind: 'numeric', minimum: 0, maximum: 100 } },
    ] },
    layers: [
      { id: 'orders', kind: 'bar', xAxis: 'day', yAxis: 'count', data: [{ id: 1, x: 'A', y: 100 }, { id: 2, x: 'B', y: 200 }] },
      { id: 'conversion', kind: 'line', xAxis: 'day', yAxis: 'rate', data: [{ id: 3, x: 'A', y: 25 }, { id: 4, x: 'B', y: 50 }] },
    ],
  })
  const controller = createChartController({ definition: input('left') })
  const viewport = { width: 420, height: 240 }
  const left = controller.project({ viewport }).value
  const model = controller.getModel()
  assert.equal(controller.replaceDefinition(input('right')).ok, true)
  assert.equal(controller.getModel(), model)
  const right = controller.project({ viewport }).value
  assert.equal(right.layout.insets.right, 48)
  assert.equal(right.layout.axes[2].axis.side, 'right')
  assert.equal(right.layout.axes[2].axis.unit, 'percent')
  assert.equal(right.layout.axes[1].geometryScale.normalize(200), right.layout.axes[2].geometryScale.normalize(50))
  assert.equal(right.dataBatches[1].geometry, left.dataBatches[1].geometry)
  const explicit = controller.project({ viewport, insets: { top: 16, right: 16, bottom: 40, left: 48 } }).value
  assert.equal(explicit.layout.insets.right, 16)
  assert.equal(controller.project({ viewport }).value.layout.insets.right, 48)
  assert.equal(controller.project({ viewport: { width: 90, height: 240 } }).ok, false)
  const duplicate = input('right')
  duplicate.coordinate.axes[1].side = 'right'
  assert.equal(controller.replaceDefinition(duplicate).ok, false)
  const horizontal = input('right')
  horizontal.coordinate.axes[0].side = 'right'
  assert.equal(controller.replaceDefinition(horizontal).ok, false)
  assert.equal(controller.getDefinition().axes[2].side, 'right')
  controller.dispose()
})

test('resolves Date and epoch values into identical Cartesian domains and geometry', () => {
  const create = (observedAt) => createChartDefinition({
    coordinate: { kind: 'cartesian', axes: [
      { id: 1, orientation: 'x', scale: 'temporal', field: 'observedAt' },
      { id: 'revenue', orientation: 'y', scale: 'linear', field: 'revenue', unit: 'usd' },
    ] },
    layers: [{ id: 'series', kind: 'line', xAxis: 1, yAxis: 'revenue', data: [
      { id: 'a', observedAt: observedAt(0), revenue: 10 },
      { id: 'b', observedAt: observedAt(1_000), revenue: 20 },
    ] }],
  })
  const dates = create((value) => new Date(value))
  const epochs = create((value) => value)
  assert.deepEqual(dates.axes, epochs.axes)
  assert.deepEqual(dates.model.toModel(), epochs.model.toModel())
  assert.equal(dates.model.toModel().layers[0].data[1].x, 1_000)
})

test('temporal categories read Date and epoch values as the same moments and put them in order', () => {
  const [monday, tuesday, friday] = [7, 8, 4].map((day) => Date.UTC(2026, 8, day))
  const create = (moments, x = {}) => createChartDefinition({
    coordinate: { kind: 'cartesian', axes: [
      { id: 'x', orientation: 'x', scale: 'categorical', categories: 'temporal', ...x }, { id: 'y', orientation: 'y', scale: 'linear' },
    ] },
    layers: moments.map((values, index) => ({ id: index, kind: 'bar', xAxis: 'x', yAxis: 'y', placement: 'grouped',
      data: values.map((moment) => ({ id: `${index}:${Number(moment)}`, x: moment, y: 1 })) })),
  })
  const dates = create([[new Date(monday), new Date(tuesday)], [new Date(friday)]])
  const epochs = create([[monday, tuesday], [friday]])
  // The second layer brings an earlier moment, which goes first.
  assert.deepEqual(dates.axes[0].domain, { kind: 'categorical', values: [friday, monday, tuesday] })
  assert.deepEqual(dates.axes, epochs.axes)
  assert.deepEqual(dates.model.toModel(), epochs.model.toModel())
  // A domain can keep a slot for a moment without data.
  const declared = create([[monday]], { domain: { kind: 'categorical', values: [new Date(friday), monday] } })
  assert.deepEqual(declared.axes[0].domain.values, [friday, monday])
  assert.throws(() => create([[monday]], { domain: { kind: 'categorical', values: [monday, friday] } }), /increasing/u)
  assert.throws(() => create([['Monday']]), /finite|Date/u)
  assert.throws(() => create([[monday]], { categories: 'dates' }), /must be temporal/u)
  assert.throws(() => create([[monday]], { scale: 'temporal' }), /categorical axes/u)
  // The flag alone makes another axis, so nothing keeps the old one.
  const chart = (x) => ({ coordinate: { kind: 'cartesian', axes: [{ id: 'x', orientation: 'x', scale: 'categorical', ...x }, { id: 'y', orientation: 'y', scale: 'linear' }] },
    layers: [{ id: 0, kind: 'bar', xAxis: 'x', yAxis: 'y', data: [{ id: 1, x: monday, y: 1 }] }] })
  const dated = tryReplaceChartDefinition(createChartDefinition(chart()), chart({ categories: 'temporal' }))
  assert.equal(dated.ok && dated.value.axes[0].categories, 'temporal')
})

test('the ticks of temporal categories speak for days even where a weekend lies between them', () => {
  const layout = (moments) => tryCreateChartPlotLayout(createChartDefinition({
    coordinate: { kind: 'cartesian', axes: [{ id: 'x', orientation: 'x', scale: 'categorical', categories: 'temporal' }, { id: 'y', orientation: 'y', scale: 'linear' }] },
    layers: [{ id: 'l', kind: 'bar', xAxis: 'x', yAxis: 'y', data: moments.map((x) => ({ id: x, x, y: 1 })) }],
  }).axes, { width: 400, height: 240 }).value.axes[0]
  const days = [4, 7, 8].map((day) => Date.UTC(2026, 8, day))
  const daily = layout(days)
  assert.deepEqual(chartMomentExtent(daily), { minimum: days[0], maximum: days[2] })
  const day = { kind: 'temporal', date: true, clock: null }
  assert.deepEqual(chartTickPrecision(daily, daily.ticks), day)
  const one = layout(days.slice(0, 1))
  assert.deepEqual(chartTickPrecision(one, one.ticks), day)
  const minutes = layout([0, 5, 10].map((minute) => days[0] + 9 * 3_600_000 + minute * 60_000))
  assert.deepEqual(chartTickPrecision(minutes, minutes.ticks), { kind: 'temporal', date: false, clock: 'minute' })
})

test('singleton automatic domains remain finite, increasing, and scale-valid at numeric boundaries', () => {
  const createSingleton = (scale, value) => tryCreateChartDefinition({
    coordinate: { kind: 'cartesian', axes: [
      { id: 'x', orientation: 'x', scale, field: 'x' },
      { id: 'y', orientation: 'y', scale: 'linear', field: 'y' },
    ] },
    layers: [{ id: 'point', kind: 'scatter', xAxis: 'x', yAxis: 'y', data: [{ id: 'a', x: value, y: 1 }] }],
  })
  const scaleFor = (scale, domain) => scale === 'logarithmic'
    ? tryCreateLogarithmicScale(domain, { start: 0, end: 100 })
    : scale === 'temporal'
      ? tryCreateTemporalScale(domain, { start: 0, end: 100 })
      : tryCreateLinearScale(domain, { start: 0, end: 100 })

  for (const [scale, value] of [
    ['linear', 2 ** 53],
    ['linear', -(2 ** 53)],
    ['linear', Number.MAX_VALUE],
    ['linear', -Number.MAX_VALUE],
    ['temporal', 8.64e15],
    ['temporal', -8.64e15],
    ['logarithmic', Number.MIN_VALUE],
    ['logarithmic', Number.MAX_VALUE],
  ]) {
    const result = createSingleton(scale, value)
    assert.equal(result.ok, true)
    const domain = result.value.axes[0].domain
    assert.notEqual(domain.kind, 'categorical')
    assert.equal(Number.isFinite(domain.minimum), true)
    assert.equal(Number.isFinite(domain.maximum), true)
    assert.ok(domain.minimum < domain.maximum)
    assert.ok(domain.minimum <= value && domain.maximum >= value)
    if (scale === 'logarithmic') assert.ok(domain.minimum > 0)
    assert.equal(scaleFor(scale, domain).ok, true)
    const projected = tryCreateChartProjection(result.value, { viewport: { width: 320, height: 180 } })
    assert.equal(projected.ok, true)
    if (scale === 'temporal') assert.ok(!Number.isNaN(new Date(domain.minimum).getTime()) && !Number.isNaN(new Date(domain.maximum).getTime()))
  }
  // A number no Date stands for has no date to write below the axis.
  for (const value of [2 ** 53, -Number.MAX_VALUE]) assert.equal(createSingleton('temporal', value).error.code, 'chart-temporal-invalid')

  const ordinary = createSingleton('linear', 1e15)
  assert.equal(ordinary.ok, true)
  assert.deepEqual(ordinary.value.axes[0].domain, {
    kind: 'numeric', minimum: 999_999_999_999_999.5, maximum: 1_000_000_000_000_000.5,
  })

  const controller = createChartController({ definition: {
    coordinate: { kind: 'cartesian', axes: [
      { id: 'x', orientation: 'x', scale: 'linear', field: 'x' },
      { id: 'y', orientation: 'y', scale: 'linear', field: 'y' },
    ] },
    layers: [{ id: 'point', kind: 'scatter', xAxis: 'x', yAxis: 'y', data: [{ id: 'a', x: 2 ** 53, y: 1 }] }],
  } })
  const controllerDomain = controller.getDefinition().axes[0].domain
  assert.ok(controllerDomain.minimum < controllerDomain.maximum)
  assert.equal(controller.project({ viewport: { width: 320, height: 180 } }).ok, true)

  let defensive
  assert.doesNotThrow(() => {
    defensive = tryCreateChartPlotLayout([
      { id: 'x', orientation: 'x', scale: 'linear', domain: { kind: 'numeric', minimum: 1, maximum: 1 }, ticks: 0 },
    ], { width: 320, height: 180 })
  })
  assert.equal(defensive.ok, false)
  assert.equal(defensive.error.code, 'chart-scale-invalid')
})

test('compiles categorical bars with a zero baseline and time/category heatmap edges', () => {
  const state = createChartDefinition({
    coordinate: { kind: 'cartesian', axes: [
      { id: 'month', orientation: 'x', scale: 'temporal', field: 'month' },
      { id: 'team', orientation: 'y', scale: 'categorical', field: 'team' },
      { id: 'category', orientation: 'x', scale: 'categorical', field: 'category' },
      { id: 'amount', orientation: 'y', scale: 'linear', field: 'amount' },
    ] },
    layers: [
      { id: 'bars', kind: 'bar', xAxis: 'category', yAxis: 'amount', data: [{ id: 'b', category: 'A', amount: 12 }] },
      { id: 'heat', kind: 'heatmap', xAxis: 'month', yAxis: 'team', data: [
        { id: 'h1', month: new Date(0), team: 'A', value: 3 },
        { id: 'h2', month: new Date(1_000), team: 'B', value: 7 },
      ] },
    ],
  })
  assert.deepEqual(state.model.toModel().layers[0].data[0], { id: 'b', x1: 0, y1: 0, x2: 1, y2: 12 })
  assert.deepEqual([...state.layers[1].heatmap.xEdges], [-500, 500, 1_500])
  assert.deepEqual([...state.layers[1].heatmap.yEdges], [0, 1, 2])
})

test('keeps radial coordinates axis-free and rejects invalid radial values', () => {
  const pie = createChartDefinition({
    coordinate: { kind: 'radial' },
    layers: [{ id: 'share', kind: 'pie', data: [{ id: 1, value: 0 }, { id: 2, value: 0 }] }],
  })
  assert.equal(pie.axes.length, 0)
  assert.equal(pie.model.toModel().layers[0].data[0].innerRadius, 0)
  assert.equal(tryCreateChartDefinition({
    coordinate: { kind: 'radial' },
    layers: [{ id: 'share', kind: 'pie', data: [{ id: 1, value: -1 }] }],
  }).error.code, 'chart-definition-invalid')
})

test('CHT-08: contains accessor failures and rejects ceilings before observation', () => {
  const calls = { identity: 0, axis: 0, x: 0, y: 0 }
  const result = tryCreateChartDefinition({
    coordinate: { kind: 'cartesian', axes: [
      { id: 'x', orientation: 'x', scale: 'linear', getValue: (datum) => { calls.axis += 1; return datum.x } },
      { id: 'y', orientation: 'y', scale: 'linear', field: 'y' },
    ] },
    layers: [{
      id: 'series',
      kind: 'line',
      xAxis: 'x',
      yAxis: 'y',
      data: [{ id: 1, x: 0, y: 0 }, { id: 2, x: 1, y: 1 }],
      getID: (datum) => { calls.identity += 1; return datum.id },
      getX: (datum) => { calls.x += 1; return datum.x },
      getY: (datum) => { calls.y += 1; return datum.y },
    }],
  }, { maxDatums: 1 })
  assert.equal(result.error.code, 'chart-datum-ceiling-exceeded')
  assert.deepEqual(calls, { identity: 0, axis: 0, x: 0, y: 0 })

  const layerResult = tryCreateChartDefinition({
    coordinate: { kind: 'radial' },
    layers: [{
      id: 'share',
      kind: 'pie',
      data: [{ id: 1, value: 1 }],
      getID: (datum) => { calls.identity += 1; return datum.id },
      getValue: (datum) => { calls.x += 1; return datum.value },
    }],
  }, { maxLayers: 0 })
  assert.equal(layerResult.error.code, 'chart-layer-ceiling-exceeded')
  assert.deepEqual(calls, { identity: 0, axis: 0, x: 0, y: 0 })

  const acceptedCalls = { identity: 0, x: 0, y: 0 }
  const accepted = tryCreateChartDefinition({
    coordinate: { kind: 'cartesian', axes: [
      { id: 'x', orientation: 'x', scale: 'linear', getValue: (datum) => { acceptedCalls.x += 1; return datum.x } },
      { id: 'y', orientation: 'y', scale: 'linear', getValue: (datum) => { acceptedCalls.y += 1; return datum.y } },
    ] },
    layers: [{
      id: 'series',
      kind: 'line',
      xAxis: 'x',
      yAxis: 'y',
      data: [{ id: 1, x: 0, y: 0 }, { id: 2, x: 1, y: 1 }],
      getID: (datum) => { acceptedCalls.identity += 1; return datum.id },
    }],
  }, { maxLayers: 1, maxDatums: 2 })
  assert.equal(accepted.ok, true)
  assert.deepEqual(acceptedCalls, { identity: 2, x: 2, y: 2 })

  const growingData = [{ id: 'seed', value: 1 }]
  let growingDatumCalls = 0
  const datumGrowth = tryCreateChartDefinition({
    coordinate: { kind: 'radial' },
    layers: [{
      id: 'share',
      kind: 'pie',
      data: growingData,
      getID: (datum) => {
        growingDatumCalls += 1
        if (growingDatumCalls < 4) growingData.push({ id: `extra-${growingDatumCalls}`, value: 1 })
        return datum.id
      },
    }],
  }, { maxLayers: 1, maxDatums: 1 })
  assert.equal(datumGrowth.ok, true)
  assert.equal(growingDatumCalls, 1)
  assert.equal(growingData.length, 2)
  assert.equal(datumGrowth.value.diagnostics.resolvedDatums, 1)
  assert.equal(datumGrowth.value.model.toModel().layers[0].data.length, 1)

  const growingLayers = []
  let growingLayerCalls = 0
  const growLayers = (datum) => {
    growingLayerCalls += 1
    if (growingLayerCalls < 4) {
      const index = growingLayers.length
      growingLayers.push({
        id: `late-${index}`,
        kind: 'pie',
        data: [{ id: `late-datum-${index}`, value: 1 }],
        getID: growLayers,
      })
    }
    return datum.id
  }
  growingLayers.push({
    id: 'initial',
    kind: 'pie',
    data: [{ id: 'initial-datum', value: 1 }],
    getID: growLayers,
  })
  const layerGrowth = tryCreateChartDefinition({
    coordinate: { kind: 'radial' },
    layers: growingLayers,
  }, { maxLayers: 1, maxDatums: 4 })
  assert.equal(layerGrowth.ok, true)
  assert.equal(growingLayerCalls, 1)
  assert.equal(growingLayers.length, 2)
  assert.equal(layerGrowth.value.diagnostics.resolvedLayers, 1)
  assert.equal(layerGrowth.value.diagnostics.resolvedDatums, 1)

  let accessorFailure
  assert.doesNotThrow(() => {
    accessorFailure = tryCreateChartDefinition({
      coordinate: { kind: 'radial' },
      layers: [{
        id: 'share', kind: 'pie', data: [{ id: 1, value: 1 }],
        getID: () => { throw new Error('application accessor failed') },
      }],
    })
  })
  assert.equal(accessorFailure.ok, false)
  assert.equal(accessorFailure.error.code, 'chart-accessor-invalid')
})

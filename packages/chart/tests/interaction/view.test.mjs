import assert from 'node:assert/strict'
import test from 'node:test'
import { tryCreateChartViewState } from '../../.verification-dist/contract.js'
import { createChartDefinition } from '../../.verification-dist/definition.js'
import { createChartController } from '../../.verification-dist/controller.js'
import { createChartState, reduceChartEvent } from '../../.verification-dist/interaction.js'
import { createChartModel } from '../../.verification-dist/model.js'
import { createChartProjection, tryCreateChartProjection } from '../../.verification-dist/projection.js'
import {
  advanceChartCategoricalGesture,
  createChartAxisViewState,
  reconcileChartAxisViewState,
  reduceChartViewAction,
  tryCreateChartAxisViewState,
} from '../../.verification-dist/view.js'

const axes = [
  { id: 'linear', orientation: 'x', scale: 'linear', domain: { kind: 'numeric', minimum: 0, maximum: 100 }, ticks: 0 },
  { id: 'log', orientation: 'y', scale: 'logarithmic', domain: { kind: 'numeric', minimum: 1, maximum: 1_000 }, ticks: 0 },
  { id: 7, orientation: 'x', scale: 'categorical', domain: { kind: 'categorical', values: ['A', 'B', 'C', 'D'] }, ticks: 0 },
  { id: 'time', orientation: 'x', scale: 'temporal', domain: { kind: 'temporal', minimum: 0, maximum: 4_000 }, ticks: 0 },
]

test('categorical pointer intent accumulates sub-slot motion and drops boundary overshoot', () => {
  const axis = createChartAxisViewState(axes, [{ axisID: 7, initial: { kind: 'categorical', start: 1, end: 3 } }]).axes[0]
  let range = axis.visible
  let visible
  for (let step = 0; step < 6; step++) ({ range, visible } = advanceChartCategoricalGesture(axis, range, { fraction: 0.05 }))
  assert.deepEqual(visible, { kind: 'categorical', start: 2, end: 4 })
  ;({ range } = advanceChartCategoricalGesture(axis, range, { fraction: 10 }))
  ;({ visible } = advanceChartCategoricalGesture(axis, range, { fraction: -0.3 }))
  assert.deepEqual(visible, { kind: 'categorical', start: 1, end: 3 })
})

test('pinch admission and clamped movement preserve the exact view and following state', () => {
  const view = createChartAxisViewState(axes, [{
    axisID: 'linear', initial: { kind: 'continuous', minimum: 60, maximum: 100 }, minimumSpan: 40, update: 'follow-end',
  }])
  for (const action of [
    { type: 'zoom-axis-view', axisID: 'linear', factor: 1, anchor: 0.101, phase: 'start' },
    { type: 'zoom-axis-view', axisID: 'linear', factor: 2, anchor: 0.101, phase: 'update' },
    { type: 'pan-axis-view', axisID: 'linear', fraction: 1, phase: 'update' },
  ]) {
    const transition = reduceChartViewAction(view, action).value
    assert.equal(transition.changed, false)
    assert.equal(transition.state, view)
    assert.equal(transition.work.publishedAxes, 0)
  }
  const reversed = reduceChartViewAction(view, { type: 'zoom-axis-view', axisID: 'linear', factor: 0.8, anchor: 0.123 }).value
  assert.equal(reversed.changed, true)
  assert.ok(Math.abs(reversed.axis.visible.maximum - reversed.axis.visible.minimum - 50) < 1e-9)
})

test('one controlled pointer update proposes and accepts both axes together', () => {
  const view = createChartAxisViewState(axes, [
    { axisID: 'linear', initial: { kind: 'continuous', minimum: 20, maximum: 60 } },
    { axisID: 'time', initial: { kind: 'continuous', minimum: 1_000, maximum: 3_000 } },
  ])
  const owner = createChartController({ model: { layers: [] }, controlled: { view } })
  const commands = []
  owner.subscribeCommands(command => commands.push(command))
  const apply = () => owner.dispatch({ type: 'apply-axis-view-actions', actions: [
    { type: 'pan-axis-view', axisID: 'linear', fraction: 0.25, phase: 'update' },
    { type: 'pan-axis-view', axisID: 'time', fraction: 0.25, phase: 'update' },
  ] })
  const rejected = apply().value.commands[0]
  assert.equal(rejected.type, 'view-change-requested')
  owner.syncControlledValues({ view })
  assert.deepEqual(owner.getSnapshot().state.view.axes.map(axis => axis.visible.minimum), [20, 1_000])
  assert.ok(!commands.some(command => command.type === 'view-phase'))
  const accepted = apply().value.commands[0]
  assert.deepEqual(accepted.view.axes.map(axis => axis.visible.minimum), [30, 1_500])
  assert.equal(accepted.view.revision, view.revision + 1, 'one input publishes one view revision')
  owner.syncControlledValues({ view: accepted.view })
  assert.deepEqual(commands.filter(command => command.type === 'view-phase').map(command => command.axisID), ['linear', 'time'])
  owner.dispose()
})

test('declared trailing windows grow, pause for history, and restore their requested span', () => {
  const temporal = (maximum) => [{ ...axes[3], domain: { kind: 'temporal', minimum: 0, maximum } }]
  const capability = [{ axisID: 'time', trailing: { kind: 'duration', milliseconds: 600 }, minimumSpan: 300, update: 'follow-end' }]
  const small = createChartAxisViewState(temporal(200), capability)
  assert.deepEqual(small.axes[0].visible, { kind: 'continuous', minimum: 0, maximum: 200 })
  const grown = reconcileChartAxisViewState(small, temporal(1_200), capability).value
  assert.deepEqual(grown.axes[0].visible, { kind: 'continuous', minimum: 600, maximum: 1_200 })
  const history = reduceChartViewAction(grown, { type: 'zoom-axis-view', axisID: 'time', factor: 2 }).value.state
  const appended = reconcileChartAxisViewState(history, temporal(1_500), capability).value
  assert.deepEqual(appended.axes[0].visible, { kind: 'continuous', minimum: 750, maximum: 1_050 })
  const resumed = reduceChartViewAction(appended, { type: 'reset-axis-view', axisID: 'time', to: 'latest' }).value.axis
  assert.deepEqual(resumed.visible, { kind: 'continuous', minimum: 900, maximum: 1_500 })
  assert.equal(resumed.followingEnd, true)
  assert.deepEqual(resumed.trailing, capability[0].trailing)
})

test('trailing category windows honor slot limits and reject incompatible declarations', () => {
  const category = (values) => [{ ...axes[2], domain: { kind: 'categorical', values } }]
  const capability = [{ axisID: 7, trailing: { kind: 'categories', count: 3 }, maximumSpan: 2, update: 'follow-end' }]
  const small = createChartAxisViewState(category(['A']), capability)
  assert.deepEqual(small.axes[0].visible, { kind: 'categorical', start: 0, end: 1 })
  assert.deepEqual(reconcileChartAxisViewState(small, category(['A', 'B', 'C', 'D']), capability).value.axes[0].visible,
    { kind: 'categorical', start: 2, end: 4 })
  assert.equal(tryCreateChartAxisViewState(category(['A']), [{ ...capability[0], initial: small.axes[0].visible }]).ok, false)
  assert.equal(tryCreateChartAxisViewState(category(['A']), [{ ...capability[0], trailing: { kind: 'duration', milliseconds: 100 } }]).ok, false)
  assert.equal(tryCreateChartAxisViewState(category(['A']), [{ ...capability[0], trailing: { kind: 'categories', count: 1.5 } }]).ok, false)
})

test('pan and zoom use axis-domain algebra for every scale kind', () => {
  const initial = createChartAxisViewState(axes, [
    { axisID: 'linear', initial: { kind: 'continuous', minimum: 20, maximum: 60 }, minimumSpan: 10 },
    { axisID: 'log', initial: { kind: 'continuous', minimum: 10, maximum: 100 } },
    { axisID: 7, initial: { kind: 'categorical', start: 1, end: 3 }, minimumSpan: 1 },
    { axisID: 'time', initial: { kind: 'continuous', minimum: 1_000, maximum: 3_000 } },
  ])
  const linear = reduceChartViewAction(initial, { type: 'pan-axis-view', axisID: 'linear', fraction: 0.25 }).value
  assert.deepEqual(linear.axis.visible, { kind: 'continuous', minimum: 30, maximum: 70 })
  assert.deepEqual(linear.work, { indexedAxes: 0, axisLookups: 1, mathOperations: 10, publishedAxes: 4 })

  const logarithmic = reduceChartViewAction(initial, {
    type: 'zoom-axis-view', axisID: 'log', factor: 2, anchor: 0.5,
  }).value.axis.visible
  assert.ok(Math.abs(Math.log(logarithmic.minimum) - Math.log(10) * 1.25) < 1e-12)
  assert.ok(Math.abs(Math.log(logarithmic.maximum) - Math.log(10) * 1.75) < 1e-12)

  const categorical = reduceChartViewAction(initial, {
    type: 'zoom-axis-view', axisID: 7, factor: 2, anchor: 0.5,
  }).value.axis.visible
  assert.deepEqual(categorical, { kind: 'categorical', start: 2, end: 3 })

  const temporal = reduceChartViewAction(initial, {
    type: 'zoom-axis-view', axisID: 'time', factor: 2, anchor: 0.25,
  }).value.axis.visible
  assert.deepEqual(temporal, { kind: 'continuous', minimum: 1_250, maximum: 2_250 })
})

test('continuous pan and anchored zoom obey inverse laws without boundary clamping', () => {
  const initial = createChartAxisViewState(axes, [
    { axisID: 'linear', initial: { kind: 'continuous', minimum: 30, maximum: 70 } },
    { axisID: 'log', initial: { kind: 'continuous', minimum: 10, maximum: 100 } },
    { axisID: 'time', initial: { kind: 'continuous', minimum: 1_000, maximum: 3_000 } },
  ])
  for (const axisID of ['linear', 'log', 'time']) {
    const panned = reduceChartViewAction(initial, { type: 'pan-axis-view', axisID, fraction: 0.1 }).value
    const restoredPan = reduceChartViewAction(panned.state, { type: 'pan-axis-view', axisID, fraction: -0.1 }).value
    const original = initial.axes.find((axis) => axis.axisID === axisID).visible
    assert.ok(Math.abs(restoredPan.axis.visible.minimum - original.minimum) < 1e-9)
    assert.ok(Math.abs(restoredPan.axis.visible.maximum - original.maximum) < 1e-9)
    const zoomed = reduceChartViewAction(initial, { type: 'zoom-axis-view', axisID, factor: 2, anchor: 0.3 }).value
    const restoredZoom = reduceChartViewAction(zoomed.state, { type: 'zoom-axis-view', axisID, factor: 0.5, anchor: 0.3 }).value
    const expected = initial.axes.find((axis) => axis.axisID === axisID).visible
    assert.ok(Math.abs(restoredZoom.axis.visible.minimum - expected.minimum) < 1e-9)
    assert.ok(Math.abs(restoredZoom.axis.visible.maximum - expected.maximum) < 1e-9)
    assert.equal(panned.work.axisLookups, 1)
    assert.equal(panned.work.indexedAxes, 0)
  }
})

test('extreme finite pan and zoom preserve canonical view invariants', () => {
  const initial = createChartAxisViewState(axes, [
    { axisID: 'linear', initial: { kind: 'continuous', minimum: 20, maximum: 60 } },
    { axisID: 'log', initial: { kind: 'continuous', minimum: 10, maximum: 100 } },
    { axisID: 'time', initial: { kind: 'continuous', minimum: 1_000, maximum: 3_000 } },
  ])
  const expected = new Map([
    ['linear', [{ minimum: 60, maximum: 100 }, { minimum: 0, maximum: 40 }, { minimum: 0, maximum: 100 }]],
    ['log', [{ minimum: 100, maximum: 1_000 }, { minimum: 1, maximum: 10 }, { minimum: 1, maximum: 1_000 }]],
    ['time', [{ minimum: 2_000, maximum: 4_000 }, { minimum: 0, maximum: 2_000 }, { minimum: 0, maximum: 4_000 }]],
  ])
  const assertWindow = (actual, target) => {
    assert.equal(actual.kind, 'continuous')
    assert.equal(Number.isFinite(actual.minimum) && Number.isFinite(actual.maximum), true)
    const tolerance = (value) => Math.max(1e-9, Math.abs(value) * 1e-12)
    assert.ok(Math.abs(actual.minimum - target.minimum) <= tolerance(target.minimum))
    assert.ok(Math.abs(actual.maximum - target.maximum) <= tolerance(target.maximum))
  }
  for (const axisID of ['linear', 'log', 'time']) {
    const [positiveTarget, negativeTarget, zoomTarget] = expected.get(axisID)
    const positive = reduceChartViewAction(initial, { type: 'pan-axis-view', axisID, fraction: Number.MAX_VALUE })
    assert.equal(positive.ok, true)
    assertWindow(positive.value.axis.visible, positiveTarget)
    assert.equal(tryCreateChartViewState(positive.value.state.axes, positive.value.state.revision).ok, true)

    const negative = reduceChartViewAction(initial, { type: 'pan-axis-view', axisID, fraction: -Number.MAX_VALUE })
    assert.equal(negative.ok, true)
    assertWindow(negative.value.axis.visible, negativeTarget)
    assert.equal(tryCreateChartViewState(negative.value.state.axes, negative.value.state.revision).ok, true)

    const zoomedOut = reduceChartViewAction(initial, {
      type: 'zoom-axis-view', axisID, factor: Number.MIN_VALUE, anchor: 0.5,
    })
    assert.equal(zoomedOut.ok, true)
    assertWindow(zoomedOut.value.axis.visible, zoomTarget)
    assert.equal(tryCreateChartViewState(zoomedOut.value.state.axes, zoomedOut.value.state.revision).ok, true)
  }

  const underflow = reduceChartViewAction(initial, {
    type: 'zoom-axis-view', axisID: 'linear', factor: Number.MAX_VALUE, anchor: 0.5,
  })
  assert.equal(underflow.ok, false)
  assert.equal(underflow.error.code, 'chart-view-invalid')

  const bounded = createChartAxisViewState(axes, [{
    axisID: 'linear', initial: { kind: 'continuous', minimum: 20, maximum: 60 }, minimumSpan: 10,
  }])
  const minimumZoom = reduceChartViewAction(bounded, {
    type: 'zoom-axis-view', axisID: 'linear', factor: Number.MAX_VALUE, anchor: 0.5,
  })
  assert.equal(minimumZoom.ok, true)
  assert.deepEqual(minimumZoom.value.axis.visible, { kind: 'continuous', minimum: 35, maximum: 45 })
  assert.equal(tryCreateChartViewState(minimumZoom.value.state.axes, minimumZoom.value.state.revision).ok, true)

  const controller = createChartController({
    definition: {
      coordinate: { kind: 'cartesian', axes: [
        { id: 'x', orientation: 'x', scale: 'linear', domain: { kind: 'numeric', minimum: 0, maximum: 100 } },
        { id: 'y', orientation: 'y', scale: 'linear', domain: { kind: 'numeric', minimum: 0, maximum: 1 } },
      ] },
      layers: [{ id: 'line', kind: 'line', xAxis: 'x', yAxis: 'y', data: [
        { id: 0, x: 0, y: 0 }, { id: 1, x: 100, y: 1 },
      ] }],
    },
    viewCapabilities: [{ axisID: 'x', initial: { kind: 'continuous', minimum: 20, maximum: 60 } }],
  })
  const dispatched = controller.dispatch({
    type: 'pan-axis-view', axisID: 'x', fraction: Number.MAX_VALUE, phase: 'settled',
  })
  assert.equal(dispatched.ok, true)
  const committed = controller.getSnapshot().state.view
  assert.deepEqual(committed.axes[0].visible, { kind: 'continuous', minimum: 60, maximum: 100 })
  assert.equal(tryCreateChartViewState(committed.axes, committed.revision).ok, true)
  assert.equal(controller.project({ viewport: { width: 320, height: 180 } }).ok, true)

  const beforeRejectedZoom = controller.getSnapshot()
  const rejectedZoom = controller.dispatch({
    type: 'zoom-axis-view', axisID: 'x', factor: Number.MAX_VALUE, anchor: 0.5, phase: 'settled',
  })
  assert.equal(rejectedZoom.ok, false)
  assert.equal(rejectedZoom.error.code, 'chart-view-invalid')
  assert.equal(controller.getSnapshot(), beforeRejectedZoom)
})

test('limits produce semantic no-ops and reset-to-latest restores sticky follow-end', () => {
  const initial = createChartAxisViewState(axes, [{
    axisID: 'linear', initial: { kind: 'continuous', minimum: 60, maximum: 100 }, update: 'follow-end',
  }])
  const bounded = reduceChartViewAction(initial, { type: 'pan-axis-view', axisID: 'linear', fraction: 1, phase: 'update' }).value
  assert.equal(bounded.changed, false)
  assert.equal(bounded.phase, 'update')
  const manual = reduceChartViewAction(initial, { type: 'pan-axis-view', axisID: 'linear', fraction: -0.5 }).value.state
  assert.equal(manual.axes[0].followingEnd, false)
  const latest = reduceChartViewAction(manual, { type: 'reset-axis-view', axisID: 'linear', to: 'latest' }).value
  assert.deepEqual(latest.axis.visible, { kind: 'continuous', minimum: 60, maximum: 100 })
  assert.equal(latest.axis.followingEnd, true)
})

test('CHT-07: data replacement preserves bounds and applies the declared update policy', () => {
  const previous = createChartAxisViewState(axes, [
    { axisID: 7, initial: { kind: 'categorical', start: 1, end: 3 }, update: 'preserve' },
    { axisID: 'linear', initial: { kind: 'continuous', minimum: 60, maximum: 100 }, update: 'follow-end' },
    { axisID: 'time', initial: { kind: 'continuous', minimum: 1_000, maximum: 2_000 }, update: 'reset' },
  ])
  const nextAxes = [
    { ...axes[0], domain: { kind: 'numeric', minimum: 0, maximum: 120 } },
    axes[1],
    { ...axes[2], domain: { kind: 'categorical', values: ['X', 'A', 'B', 'C', 'D'] } },
    { ...axes[3], domain: { kind: 'temporal', minimum: 0, maximum: 8_000 } },
  ]
  const next = reconcileChartAxisViewState(previous, nextAxes, [
    { axisID: 7, initial: { kind: 'categorical', start: 1, end: 3 }, update: 'preserve' },
    { axisID: 'linear', initial: { kind: 'continuous', minimum: 80, maximum: 120 }, update: 'follow-end' },
    { axisID: 'time', initial: { kind: 'continuous', minimum: 2_000, maximum: 4_000 }, update: 'reset' },
  ]).value
  assert.deepEqual(next.axes[0].visible, { kind: 'categorical', start: 2, end: 4 })
  assert.deepEqual(next.axes[1].visible, { kind: 'continuous', minimum: 80, maximum: 120 })
  assert.deepEqual(next.axes[2].visible, { kind: 'continuous', minimum: 2_000, maximum: 4_000 })
})

test('span limits and initial windows are fitted to the data that is there', () => {
  const hour = 3_600_000
  const time = (hours) => [{ ...axes[3], domain: { kind: 'temporal', minimum: 0, maximum: hours * hour } }]
  // A day is asked for and six hours of data exist: they are shown whole.
  const day = [{ axisID: 'time', minimumSpan: 24 * hour }]
  assert.deepEqual(createChartAxisViewState(time(6), day).axes[0].visible, { kind: 'continuous', minimum: 0, maximum: 6 * hour })
  const month = createChartAxisViewState(time(720), [{ ...day[0], initial: { kind: 'continuous', minimum: 0, maximum: 48 * hour } }])
  for (const update of ['preserve', 'reset', 'follow-end']) {
    const next = reconcileChartAxisViewState(month, time(6), [{ ...day[0], update }])
    assert.equal(next.ok, true, update)
    assert.deepEqual(next.value.axes[0].visible, { kind: 'continuous', minimum: 0, maximum: 6 * hour }, update)
  }
  const categories = [{ ...axes[2], domain: { kind: 'categorical', values: Array.from({ length: 30 }, (_, index) => `c${index}`) } }]
  for (const [update, start] of [['preserve', 0], ['follow-end', 25]]) {
    const view = createChartAxisViewState(categories, [{ axisID: 7, maximumSpan: 5, update }])
    assert.deepEqual(view.axes[0].visible, { kind: 'categorical', start, end: start + 5 }, update)
  }
  const beyond = createChartAxisViewState([axes[0]], [{ axisID: 'linear', initial: { kind: 'continuous', minimum: 80, maximum: 140 } }])
  assert.deepEqual(beyond.axes[0].visible, { kind: 'continuous', minimum: 40, maximum: 100 })
  for (const limits of [{ minimumSpan: -1 }, { minimumSpan: 5, maximumSpan: 1 }, { maximumSpan: Number.NaN }]) {
    assert.equal(tryCreateChartAxisViewState([axes[0]], [{ axisID: 'linear', ...limits }]).ok, false)
  }
})

test('a view that covers the data is exactly the data on every scale', () => {
  for (const [scale, minimum, maximum] of [['linear', -48, 38.9], ['linear', 0.1, 0.7], ['logarithmic', 2.4, 1935], ['temporal', 1_700_000_000_123, 1_700_003_600_457]]) {
    const axis = { ...axes[0], scale, domain: { kind: scale === 'temporal' ? 'temporal' : 'numeric', minimum, maximum } }
    const initial = createChartAxisViewState([axis], [{ axisID: 'linear' }])
    const whole = { kind: 'continuous', minimum, maximum }
    assert.deepEqual(initial.axes[0].visible, whole)
    const set = reduceChartViewAction(initial, { type: 'set-axis-view', axisID: 'linear', visible: whole })
    assert.equal(set.ok, true, scale)
    let state = initial
    for (const factor of [1.7, 3.1, 0.4, 0.2]) state = reduceChartViewAction(state, { type: 'zoom-axis-view', axisID: 'linear', factor, anchor: 0.37 }).value.state
    assert.deepEqual(state.axes[0].visible, whole, scale)
  }
})

test('a categorical axis without categories is a chart without data', () => {
  const definition = (rows, domain) => ({
    coordinate: { kind: 'cartesian', axes: [
      { id: 'x', orientation: 'x', scale: 'categorical', field: 'x', ...(domain === undefined ? {} : { domain }) },
      { id: 'y', orientation: 'y', scale: 'linear', field: 'y' },
    ] },
    layers: [{ id: 'bars', kind: 'bar', xAxis: 'x', yAxis: 'y', data: rows }],
  })
  const rows = ['a', 'b', 'c'].map((x, index) => ({ id: x, x, y: index + 1 }))
  const controller = createChartController({ definition: definition(rows), viewCapabilities: [{ axisID: 'x' }] })
  assert.equal(controller.getSnapshot().state.view.axes.length, 1)
  for (const domain of [undefined, { kind: 'categorical', values: [] }]) {
    assert.equal(controller.replaceDefinition(definition([], domain)).ok, true)
    assert.equal(controller.getSnapshot().state.view?.axes.length ?? 0, 0)
    const empty = controller.project({ viewport: { width: 320, height: 180 } })
    assert.equal(empty.ok, true)
    assert.equal(empty.value.batches.reduce((count, batch) => count + batch.identityIndices.length, 0), 0)
    assert.equal(controller.replaceDefinition(definition(rows)).ok, true)
    assert.deepEqual(controller.getSnapshot().state.view.axes[0].visible, { kind: 'categorical', start: 0, end: 3 })
  }
  controller.dispose()
})

test('semantic projection consumes visible domains and reuses data geometry across resize and zoom', () => {
  const definition = createChartDefinition({
    coordinate: { kind: 'cartesian', axes: [
      { id: 'x', orientation: 'x', scale: 'linear' },
      { id: 'y', orientation: 'y', scale: 'linear' },
    ] },
    layers: [{ id: 'line', kind: 'line', xAxis: 'x', yAxis: 'y', data: [
      { id: 1, x: 0, y: 0 }, { id: 2, x: 50, y: 1 }, { id: 3, x: 100, y: 0 },
    ] }],
  })
  const view = createChartAxisViewState(definition.axes, [{
    axisID: 'x', initial: { kind: 'continuous', minimum: 0, maximum: 50 },
  }])
  const before = createChartProjection(definition, { viewport: { width: 320, height: 180 }, view })
  const resized = createChartProjection(definition, { viewport: { width: 640, height: 240 }, view, previous: before })
  assert.equal(resized.dataBatches[0].geometry, before.dataBatches[0].geometry)
  const zoomed = reduceChartViewAction(view, { type: 'zoom-axis-view', axisID: 'x', factor: 2, anchor: 0 }).value.state
  const after = createChartProjection(definition, { viewport: { width: 640, height: 240 }, view: zoomed, previous: resized })
  assert.deepEqual(after.layout.axes[0].descriptor.geometryDomain, { minimum: 0, maximum: 25 })
  assert.notEqual(after.batches[0].positions[2], before.batches[0].positions[2])
})

test('visible-domain hierarchy queries bound raw and aggregate Cartesian output', () => {
  const data = Array.from({ length: 100 }, (_, id) => ({ id, x: id % 10, y: Math.floor(id / 10) }))
  const definition = (projection) => createChartDefinition({
    coordinate: { kind: 'cartesian', axes: [
      { id: 'x', orientation: 'x', scale: 'linear', domain: { kind: 'numeric', minimum: 0, maximum: 9 } },
      { id: 'y', orientation: 'y', scale: 'linear', domain: { kind: 'numeric', minimum: 0, maximum: 9 } },
    ] },
    layers: [{ id: 'scatter', kind: 'scatter', projection, xAxis: 'x', yAxis: 'y', data }],
  })
  const raw = definition('raw')
  const view = createChartAxisViewState(raw.axes, [
    { axisID: 'x', initial: { kind: 'continuous', minimum: 0, maximum: 2 } },
    { axisID: 'y', initial: { kind: 'continuous', minimum: 0, maximum: 2 } },
  ])
  const exact = createChartProjection(raw, { viewport: { width: 240, height: 160 }, view, maximumRepresentatives: 9 })
  assert.equal(exact.batches[0].identityIndices.length, 9)
  assert.equal(tryCreateChartProjection(raw, {
    viewport: { width: 240, height: 160 }, view, maximumRepresentatives: 8,
  }).error.code, 'chart-projection-ceiling-exceeded')

  const density = createChartProjection(definition('density'), {
    viewport: { width: 240, height: 160 }, view, maximumRepresentatives: 16,
  })
  assert.equal(density.diagnostics.representedDatums, 9)
  assert.ok(density.batches[0].representatives.every((representative) => (
    representative.bounds.minimumX >= 0 && representative.bounds.maximumX <= 2
      && representative.bounds.minimumY >= 0 && representative.bounds.maximumY <= 2
  )))
})

test('visible heatmap edges and categorical bars retain exact profile meaning', () => {
  const heat = createChartDefinition({
    coordinate: { kind: 'cartesian', axes: [
      { id: 'x', orientation: 'x', scale: 'linear' },
      { id: 'y', orientation: 'y', scale: 'linear' },
    ] },
    layers: [{ id: 'heat', kind: 'heatmap', xAxis: 'x', yAxis: 'y', data: Array.from({ length: 16 }, (_, id) => ({
      id, x: id % 4, y: Math.floor(id / 4), value: id,
    })) }],
  })
  const heatView = createChartAxisViewState(heat.axes, [
    { axisID: 'x', initial: { kind: 'continuous', minimum: -0.5, maximum: 1.5 } },
    { axisID: 'y', initial: { kind: 'continuous', minimum: -0.5, maximum: 1.5 } },
  ])
  const heatProjection = createChartProjection(heat, {
    viewport: { width: 240, height: 160 }, view: heatView, maximumRepresentatives: 4,
  })
  assert.equal(heatProjection.batches[0].identityIndices.length, 4)

  const categories = Array.from({ length: 20 }, (_, index) => `C${index}`)
  const bars = createChartDefinition({
    coordinate: { kind: 'cartesian', axes: [
      { id: 'category', orientation: 'x', scale: 'categorical', field: 'category', domain: { kind: 'categorical', values: categories } },
      { id: 'value', orientation: 'y', scale: 'linear', field: 'value' },
    ] },
    layers: [{ id: 'bars', kind: 'bar', xAxis: 'category', yAxis: 'value', data: categories.map((category, id) => ({ id, category, value: id + 1 })) }],
  })
  const barView = createChartAxisViewState(bars.axes, [{
    axisID: 'category', initial: { kind: 'categorical', start: 5, end: 8 },
  }])
  const barProjection = createChartProjection(bars, {
    viewport: { width: 240, height: 160 }, view: barView, maximumRepresentatives: 3,
  })
  assert.deepEqual([...barProjection.batches[0].identityIndices], [5, 6, 7])
})

test('chart interaction preserves controlled view ownership and emits semantic phases', () => {
  const model = createChartModel({ layers: [{ id: 'series', profile: 'ordered-series', data: [
    { id: 1, x: 0, y: 0 }, { id: 2, x: 1, y: 1 },
  ] }] })
  const view = createChartAxisViewState(axes, [
    { axisID: 'linear', initial: { kind: 'continuous', minimum: 0, maximum: 50 } },
    { axisID: 'log', initial: { kind: 'continuous', minimum: 10, maximum: 100 } },
  ])
  const state = createChartState(model, { view })
  const transition = reduceChartEvent(model, state, {
    type: 'zoom-axis-view', axisID: 'linear', factor: 2, phase: 'end',
  }, { view: true }).value
  assert.equal(transition.state, state)
  assert.deepEqual(transition.commands.map((command) => command.type), ['view-change-requested'])
  assert.equal(transition.commands[0].phase, 'end')

  const regional = reduceChartEvent(model, state, {
    type: 'set-selection',
    selection: {
      type: 'domain-region', xAxisID: 'linear', xStart: 10, xEnd: 20,
      yAxisID: 'log', yStart: 10, yEnd: 100,
    },
  }).value
  assert.deepEqual(regional.state.selection, {
    type: 'domain-region', xAxisID: 'linear', xStart: 10, xEnd: 20,
    yAxisID: 'log', yStart: 10, yEnd: 100,
  })
})

test('controller view ownership converges only through controlled synchronization', () => {
  const view = createChartAxisViewState(axes, [{
    axisID: 'linear', initial: { kind: 'continuous', minimum: 0, maximum: 50 },
  }])
  const controller = createChartController({
    model: { layers: [{ id: 'series', profile: 'ordered-series', data: [
      { id: 1, x: 0, y: 0 }, { id: 2, x: 1, y: 1 },
    ] }] },
    controlled: { view },
  })
  const commands = []
  controller.subscribeCommands((command) => commands.push(command.type))
  const request = controller.dispatch({ type: 'zoom-axis-view', axisID: 'linear', factor: 2 }).value
  assert.equal(request.snapshot.revision, 0)
  assert.notEqual(request.snapshot.state.view, view)
  assert.deepEqual(request.snapshot.state.view, view)
  assert.deepEqual(commands, ['view-change-requested'])
  const requestedView = request.commands.find((command) => command.type === 'view-change-requested').view
  const synced = controller.syncControlledValues({ view: requestedView }).value
  assert.equal(synced.revision, 1)
  assert.notEqual(synced.state.view, requestedView)
  assert.deepEqual(synced.state.view, requestedView)
  assert.deepEqual(commands, ['view-change-requested', 'render-requested', 'view-phase'])
  assert.equal(controller.syncControlledValues({}).error.code, 'chart-controller-invalid')
})

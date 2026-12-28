import assert from 'node:assert/strict'
import test from 'node:test'
import {
  composeChartController, createChartController, tryComposeChartController, tryCreateChartController,
} from '../../.verification-dist/controller.js'
import * as features from '../../.verification-dist/features.js'
import { tryCreateChartState } from '../../.verification-dist/interaction.js'
import { cloneChartProjection } from '../../.verification-dist/projection.js'
import { createLinearScale } from '../../.verification-dist/scale.js'

const options = () => ({ model: { layers: [{ id: 'points', profile: 'point', data: [
  { id: 1, x: 0, y: 0 }, { id: '1', x: 1, y: 1 },
] }] } })

test('a value written as undefined is neither given nor controlled', () => {
  const controller = createChartController({ ...options(), viewCapabilities: { zoom: true },
    initialValues: { view: undefined, activeDatum: 1 }, controlled: { selection: undefined, cursor: undefined } })
  assert.equal(controller.getSnapshot().state.activeDatum, 1)
  assert.equal(controller.dispatch({ type: 'set-selection', selection: { type: 'points', ids: [1] } }).ok, true)
  assert.deepEqual(controller.getSnapshot().state.selection, { type: 'points', ids: [1] })
  assert.equal(controller.syncControlledValues({ selection: undefined }).ok, true)
  controller.dispose()
  const definition = { coordinate: { kind: 'cartesian', axes: [
    { id: 'x', orientation: 'x', scale: 'linear' }, { id: 'y', orientation: 'y', scale: 'linear' },
  ] }, layers: [{ id: 'line', kind: 'line', xAxis: 'x', yAxis: 'y', data: [{ id: 1, x: 0, y: 0 }, { id: 2, x: 9, y: 5 }] }] }
  for (const values of [{ initialValues: { view: undefined } }, { controlled: { view: undefined } }]) {
    const zoomable = createChartController({ definition, viewCapabilities: [{ axisID: 'x' }], ...values })
    assert.deepEqual(zoomable.getSnapshot().state.view?.axes.map(({ axisID }) => axisID), ['x'])
    zoomable.dispose()
  }
})

test('projection cache keys retain the same captured viewport and representative demand', () => {
  const controller = createChartController(options())
  let widthReads = 0
  let maximumReads = 0
  const first = controller.project({
    viewport: { get width() { widthReads += 1; return widthReads === 1 ? 100 : 200 }, height: 100 },
    get maximumRepresentatives() { maximumReads += 1; return maximumReads === 1 ? 1 : 2 },
  })
  assert.equal(first.ok, true)
  assert.equal(first.value.viewport.width, 100)
  assert.equal(first.value.diagnostics.representedDatums, 1)
  assert.equal(widthReads, 1)
  assert.equal(maximumReads, 1)
  assert.equal(controller.project({ viewport: { width: 100, height: 100 }, maximumRepresentatives: 1 }).value, first.value)
  const second = controller.project({ viewport: { width: 200, height: 100 }, maximumRepresentatives: 2 }).value
  assert.notEqual(second, first.value)
  assert.equal(second.viewport.width, 200)
  assert.equal(second.diagnostics.representedDatums, 2)
  controller.dispose()
})

test('controller serializes model and interaction transitions by revision', () => {
  const controller = createChartController(options())
  const initial = controller.getSnapshot()
  const noOp = controller.dispatch({ type: 'set-active', id: null }).value
  assert.equal(noOp.snapshot, initial)

  const focused = controller.dispatch({ type: 'move-focus', direction: 'next' }).value
  assert.equal(focused.snapshot.revision, 1)
  assert.equal(focused.snapshot.state.cursor, 1)
  assert.equal(controller.dispatch({ type: 'move-focus', direction: 'next' }, 0).error.code, 'stale-revision')

  const patched = controller.applyPatch({
    operations: [{ type: 'insert', layerID: 'points', index: 2, data: [{ id: 2, x: 2, y: 2 }] }],
  }).value
  assert.equal(patched.revision, 2)
  assert.equal(patched.state.generation, 1)
  assert.equal(controller.getModel().size, 3)
})

test('cached projections still observe mutable input fields once per request', () => {
  const controller = createChartController(options())
  let width = 100, xOffset = 0, top = 0
  let widthReads = 0, offsetReads = 0, topReads = 0
  const input = {
    viewport: { get width() { widthReads++; return width }, height: 100 },
    viewTransform: { xScale: 1, get xOffset() { offsetReads++; return xOffset }, yScale: 1, yOffset: 0 },
    insets: { get top() { topReads++; return top }, right: 0, bottom: 0, left: 0 },
  }
  const first = controller.project(input)
  assert.equal(first.ok, true)
  assert.equal(controller.project(input).value, first.value)
  assert.deepEqual([widthReads, offsetReads, topReads], [2, 2, 2])
  width = 200
  const resized = controller.project(input)
  assert.equal(resized.value.viewport.width, 200)
  assert.notEqual(resized.value, first.value)
  xOffset = 0.25
  const moved = controller.project(input)
  assert.notEqual(moved.value, resized.value)
  top = 10
  const inset = controller.project(input)
  assert.notEqual(inset.value, moved.value)
  assert.equal(controller.project(input).value, inset.value)
  assert.deepEqual([widthReads, offsetReads, topReads], [6, 6, 6])
  controller.dispose()
})

test('CHT-04: controlled ownership remains shape-stable and converges only through sync', () => {
  const controller = createChartController({ ...options(), controlled: { cursor: 1 } })
  const commands = []
  controller.subscribeCommands((command) => commands.push(command.type))
  const requested = controller.dispatch({ type: 'set-cursor', id: '1' }).value
  assert.equal(requested.snapshot.revision, 0)
  assert.equal(requested.snapshot.state.cursor, 1)
  assert.equal(requested.commands[0].type, 'cursor-change-requested')
  assert.deepEqual(commands, ['cursor-change-requested'])
  const synced = controller.syncControlledValues({ cursor: '1' }).value
  assert.equal(synced.revision, 1)
  assert.equal(synced.state.cursor, '1')
  assert.deepEqual(commands, [
    'cursor-change-requested', 'render-requested', 'focus-datum', 'announce-datum',
  ])
  assert.equal(controller.syncControlledValues({}).error.code, 'chart-controller-invalid')
})

test('controlled identity state reconciles to a new model domain and requests owner convergence', () => {
  const controller = createChartController({
    ...options(),
    controlled: {
      activeDatum: '1',
      cursor: '1',
      selection: { type: 'points', ids: ['1'] },
    },
  })
  const commands = []
  controller.subscribeCommands((command) => commands.push(command))

  const replaced = controller.replaceModel({
    layers: [{ id: 'points', profile: 'point', data: [{ id: 1, x: 0, y: 0 }] }],
  })
  assert.equal(replaced.ok, true)
  assert.equal(replaced.value.state.activeDatum, null)
  assert.equal(replaced.value.state.cursor, null)
  assert.deepEqual(replaced.value.state.selection, { type: 'points', ids: [] })
  assert.deepEqual(commands.map((command) => command.type), [
    'active-change-requested', 'cursor-change-requested', 'selection-change-requested', 'render-requested',
  ])

  const stale = controller.syncControlledValues({
    activeDatum: '1', cursor: '1', selection: { type: 'points', ids: ['1'] },
  })
  assert.equal(stale.ok, false)
  assert.equal(stale.error.code, 'chart-datum-missing')

  const accepted = controller.syncControlledValues({
    activeDatum: null, cursor: null, selection: { type: 'points', ids: [] },
  })
  assert.equal(accepted.ok, true)
  assert.equal(accepted.value, replaced.value)
})

const chartOf = (rows, scale = 'linear') => ({
  coordinate: { kind: 'cartesian', axes: [
    { id: 'x', orientation: 'x', scale, field: 'x' }, { id: 'y', orientation: 'y', scale: 'linear', field: 'y' },
  ] },
  layers: [{ id: 'series', kind: scale === 'categorical' ? 'bar' : 'line', xAxis: 'x', yAxis: 'y', data: rows }],
})
const rowsOf = (values) => values.map((x) => ({ id: `row-${x}`, x, y: 1 }))
const enabled = [{ axisID: 'x' }, { axisID: 'y' }]

test('a selected range keeps the part that new data still has', () => {
  const controller = createChartController({ definition: chartOf(rowsOf([0, 50, 100])), viewCapabilities: enabled })
  const select = (start, end) => controller.dispatch({ type: 'set-selection', selection: { type: 'axis-interval', axisID: 'x', start, end } })
  const replace = (rows, scale) => {
    const replaced = controller.replaceDefinition(chartOf(rows, scale))
    assert.equal(replaced.ok, true)
    return replaced.value.state.selection
  }
  assert.equal(select(40, 90).ok, true)
  assert.deepEqual(replace(rowsOf([0, 60])), { type: 'axis-interval', axisID: 'x', start: 40, end: 60 })
  assert.deepEqual(replace(rowsOf([0, 30])), { type: 'points', ids: [] })
  assert.equal(select(10, 40).ok, false)
  assert.equal(select(10, 20).ok, true)
  assert.deepEqual(replace(rowsOf(['a']), 'categorical'), { type: 'points', ids: [] })

  replace(rowsOf(['a', 'b', 'c', 'd']), 'categorical')
  assert.equal(select(1, 3).ok, true)
  assert.deepEqual(replace(rowsOf(['z', 'a', 'b', 'c', 'd']), 'categorical'), { type: 'axis-interval', axisID: 'x', start: 2, end: 4 })
  assert.deepEqual(replace(rowsOf(['c', 'd']), 'categorical'), { type: 'axis-interval', axisID: 'x', start: 0, end: 1 })
  assert.deepEqual(replace(rowsOf(['d']), 'categorical'), { type: 'points', ids: [] })
  controller.dispose()
})

test('an owner is asked to follow when new data cuts its range', () => {
  const selection = { type: 'axis-interval', axisID: 'x', start: 40, end: 90 }
  const controller = createChartController({ definition: chartOf(rowsOf([0, 50, 100])), viewCapabilities: enabled, controlled: { selection } })
  const commands = []
  controller.subscribeCommands((command) => commands.push(command))
  const replaced = controller.replaceDefinition(chartOf(rowsOf([0, 60])))
  assert.equal(replaced.ok, true)
  const proposal = commands.find(({ type }) => type === 'selection-change-requested')
  assert.deepEqual(proposal.selection, { ...selection, end: 60 })
  assert.equal(controller.syncControlledValues({ selection: proposal.selection }).ok, true)
  controller.dispose()
})

test('values that arrive with their data are taken together', () => {
  const data = (...ids) => ({ layers: [{ id: 'points', profile: 'point', data: ids.map((id, x) => ({ id, x, y: 0 })) }] })
  const controller = createChartController({ model: data('a', 'b'), controlled: { cursor: 'a', activeDatum: null } })
  const commands = []
  controller.subscribeCommands((command) => commands.push(command))
  const requests = () => commands.splice(0).filter(({ type }) => type.endsWith('-change-requested'))

  const arrived = controller.replaceModel(data('b', 'c'), { controlled: { cursor: 'c', activeDatum: 'b' } })
  assert.equal(arrived.ok, true)
  assert.equal(arrived.value.state.cursor, 'c')
  assert.equal(arrived.value.state.activeDatum, 'b')
  assert.deepEqual(requests(), [])

  // The new data has no such point: the owner is told what is left instead of keeping the old data on screen.
  const missing = controller.replaceModel(data('d'), { controlled: { cursor: 'c', activeDatum: 'd' } })
  assert.equal(missing.ok, true)
  assert.equal(missing.value.state.cursor, null)
  assert.equal(missing.value.state.activeDatum, 'd')
  assert.deepEqual(requests().map(({ type, id }) => [type, id]), [['cursor-change-requested', null]])

  const patched = controller.applyPatch({ operations: [{ type: 'insert', layerID: 'points', index: 1, data: [{ id: 'e', x: 1, y: 0 }] }] },
    { controlled: { cursor: 'e', activeDatum: null } })
  assert.equal(patched.ok, true)
  assert.equal(patched.value.state.cursor, 'e')
  assert.deepEqual(requests(), [])

  const { revision } = patched.value
  assert.equal(controller.replaceModel(data('a'), { controlled: { cursor: 'a' } }).ok, false)
  assert.equal(controller.replaceModel(data('a'), { controlled: { cursor: 'a', activeDatum: null }, expectedRevision: revision - 1 }).error.code, 'stale-revision')
  assert.equal(controller.getModel().size, 2)
  controller.dispose()
})

test('initial values seed state without claiming controlled ownership', () => {
  const controller = createChartController({ ...options(), initialValues: { cursor: 1 } })
  assert.equal(controller.getSnapshot().state.cursor, 1)
  const moved = controller.dispatch({ type: 'set-cursor', id: '1' }).value
  assert.equal(moved.snapshot.state.cursor, '1')
  assert.equal(moved.commands.some((command) => command.type === 'cursor-change-requested'), false)
})

test('command subscriptions release exactly once and dispose clears controller resources', () => {
  const controller = createChartController(options())
  const commands = []
  const unsubscribe = controller.subscribeCommands((command) => commands.push(command.type))
  controller.dispatch({ type: 'set-active', id: 1 })
  assert.deepEqual(commands, ['render-requested'])
  unsubscribe(); unsubscribe()
  controller.dispatch({ type: 'set-active', id: '1' })
  assert.deepEqual(commands, ['render-requested'])
  controller.dispose(); controller.dispose()
  assert.equal(controller.dispatch({ type: 'set-active', id: 1 }).error.code, 'chart-controller-disposed')
  assert.equal(controller.project({ viewport: { width: 100, height: 100 } }).error.code, 'chart-controller-disposed')
})

test('snapshot subscriptions publish committed state once and release idempotently', () => {
  const controller = createChartController(options())
  const revisions = []
  const unsubscribe = controller.subscribeSnapshots((snapshot) => revisions.push(snapshot.revision))
  controller.dispatch({ type: 'set-active', id: 1 })
  controller.dispatch({ type: 'set-active', id: 1 })
  controller.applyPatch({ operations: [{ type: 'insert', layerID: 'points', index: 2, data: [{ id: 2, x: 2, y: 2 }] }] })
  assert.deepEqual(revisions, [1, 2])
  unsubscribe(); unsubscribe()
  controller.dispatch({ type: 'set-active', id: '1' })
  assert.deepEqual(revisions, [1, 2])
})

test('CHT-06: publication records serialize reentrant transitions after the active record', () => {
  const controller = createChartController(options())
  const order = []
  controller.subscribeSnapshots((snapshot) => {
    order.push(`snapshot:${snapshot.revision}`)
    if (snapshot.revision === 1) {
      const nested = controller.applyPatch({
        operations: [{ type: 'insert', layerID: 'points', index: 2, data: [{ id: 2, x: 2, y: 2 }] }],
      })
      assert.equal(nested.ok, true)
      assert.equal(nested.value.revision, 2)
    }
  })
  controller.subscribeCommands((command) => order.push(`command:${command.type}:${command.generation}`))

  const outer = controller.dispatch({ type: 'set-active', id: 1 }).value
  assert.equal(outer.snapshot.revision, 1)
  assert.equal(controller.getSnapshot().revision, 2)
  assert.deepEqual(order, [
    'snapshot:1',
    'command:render-requested:0',
    'snapshot:2',
    'command:render-requested:1',
  ])
})

test('publication drains every captured listener and rethrows the first user error', () => {
  const controller = createChartController(options())
  const first = new Error('first snapshot failure')
  const second = new Error('later command failure')
  const calls = []
  controller.subscribeSnapshots(() => { calls.push('snapshot:first'); throw first })
  controller.subscribeSnapshots(() => calls.push('snapshot:second'))
  controller.subscribeCommands(() => { calls.push('command:first'); throw second })
  controller.subscribeCommands(() => calls.push('command:second'))

  assert.throws(() => controller.dispatch({ type: 'set-active', id: 1 }), (error) => error === first)
  assert.equal(controller.getSnapshot().revision, 1)
  assert.deepEqual(calls, ['snapshot:first', 'snapshot:second', 'command:first', 'command:second'])
})

test('publication rejects the 1,025th synchronous cascade before state commit', () => {
  const controller = createChartController(options())
  let rejection
  controller.subscribeCommands((command) => {
    if (command.type !== 'render-requested' || rejection !== undefined) return
    const active = controller.getSnapshot().state.activeDatum
    const nested = controller.dispatch({ type: 'set-active', id: active === 1 ? '1' : 1 })
    if (!nested.ok) rejection = nested.error
  })

  const outer = controller.dispatch({ type: 'set-active', id: 1 }).value
  assert.equal(outer.snapshot.revision, 1)
  assert.equal(controller.getSnapshot().revision, 1_024)
  assert.equal(rejection.code, 'chart-publication-ceiling-exceeded')
})

const definition = (data) => ({
  coordinate: { kind: 'cartesian', axes: [
    { id: 7, orientation: 'x', scale: 'temporal', field: 'recordedAt' },
    { id: 'value', orientation: 'y', scale: 'linear', field: 'amount' },
  ] },
  layers: [{ kind: 'line', id: 'series', data, xAxis: 7, yAxis: 'value' }],
})

function skewedControllerSelection(type, fields) {
  const reads = {}
  const selection = {}
  for (const [field, [first, later]] of Object.entries({ type: [type, 'points'], ...fields })) {
    Object.defineProperty(selection, field, {
      enumerable: true,
      get() {
        reads[field] = (reads[field] ?? 0) + 1
        return reads[field] === 1 ? first : later
      },
    })
  }
  return { selection, reads }
}

test('controller selection boundaries retain the fields that passed validation', () => {
  const data = [
    { id: 1, recordedAt: 0, amount: 4 },
    { id: 2, recordedAt: 1_000, amount: 8 },
  ]
  const viewCapabilities = [{ axisID: 7 }, { axisID: 'value' }]

  const initialSelection = skewedControllerSelection('axis-interval', {
    axisID: [7, 'missing'],
    start: [100, Number.NaN],
    end: [900, Number.NaN],
  })
  const created = tryCreateChartController({
    definition: definition(data),
    viewCapabilities,
    initialValues: { selection: initialSelection.selection },
  })
  assert.equal(created.ok, true)
  assert.deepEqual(initialSelection.reads, { type: 1, axisID: 1, start: 1, end: 1 })
  assert.deepEqual(created.value.getSnapshot().state.selection, {
    type: 'axis-interval', axisID: 7, start: 100, end: 900,
  })
  assert.equal(tryCreateChartState(created.value.getModel(), {
    view: created.value.getSnapshot().state.view,
    selection: created.value.getSnapshot().state.selection,
  }).ok, true)

  const region = skewedControllerSelection('domain-region', {
    xAxisID: [7, 'missing-x'],
    xStart: [100, Number.NaN],
    xEnd: [900, Number.NaN],
    yAxisID: ['value', 'missing-y'],
    yStart: [4, Number.NaN],
    yEnd: [8, Number.NaN],
  })
  const dispatched = created.value.dispatch({ type: 'set-selection', selection: region.selection })
  assert.equal(dispatched.ok, true)
  assert.deepEqual(region.reads, {
    type: 1, xAxisID: 1, xStart: 1, xEnd: 1, yAxisID: 1, yStart: 1, yEnd: 1,
  })
  assert.deepEqual(dispatched.value.snapshot.state.selection, {
    type: 'domain-region', xAxisID: 7, xStart: 100, xEnd: 900,
    yAxisID: 'value', yStart: 4, yEnd: 8,
  })
  assert.equal(tryCreateChartState(created.value.getModel(), {
    view: dispatched.value.snapshot.state.view,
    selection: dispatched.value.snapshot.state.selection,
  }).ok, true)

  const controlled = createChartController({
    definition: definition(data),
    viewCapabilities,
    controlled: { selection: { type: 'axis-interval', axisID: 7, start: 0, end: 500 } },
  })
  const syncedSelection = skewedControllerSelection('axis-interval', {
    axisID: [7, 'missing'],
    start: [200, Number.NaN],
    end: [800, Number.NaN],
  })
  const synced = controlled.syncControlledValues({ selection: syncedSelection.selection })
  assert.equal(synced.ok, true)
  assert.deepEqual(syncedSelection.reads, { type: 1, axisID: 1, start: 1, end: 1 })
  assert.deepEqual(synced.value.state.selection, {
    type: 'axis-interval', axisID: 7, start: 200, end: 800,
  })
  assert.equal(tryCreateChartState(controlled.getModel(), {
    view: synced.value.state.view,
    selection: synced.value.state.selection,
  }).ok, true)
})

test('controller owns declarative definitions and axis-domain view capabilities', () => {
  const controller = createChartController({
    definition: definition([
      { id: 1, recordedAt: new Date(0), amount: 4 },
      { id: '2', recordedAt: 1_000, amount: 8 },
    ]),
    viewCapabilities: [{ axisID: 7, minimumSpan: 1 }],
  })
  assert.equal(controller.getDefinition().axes[0].id, 7)
  assert.deepEqual(controller.getModel().identities, [1, '2'])
  assert.equal(controller.getSnapshot().state.view.axes[0].axisID, 7)

  const projection = controller.project({ viewport: { width: 320, height: 180 } }).value
  assert.equal(projection.layerRevisions[0].layerID, 'series')
  const explicitView = controller.getSnapshot().state.view
  const externalFirst = controller.project({ viewport: { width: 320, height: 180 }, view: explicitView }).value
  const externalSecond = controller.project({ viewport: { width: 320, height: 180 }, view: explicitView }).value
  assert.notEqual(externalSecond, externalFirst)
})

test('definition-backed controllers reject raw model patches without changing resolved semantics', () => {
  const controller = createChartController({
    definition: definition([
      { id: 1, recordedAt: 0, amount: 4 },
      { id: 2, recordedAt: 1_000, amount: 8 },
    ]),
  })
  const initialModel = controller.getModel()
  const initialDefinition = controller.getDefinition()
  const initialSnapshot = controller.getSnapshot()
  const initialProjection = controller.project({ viewport: { width: 320, height: 180 } }).value

  const patched = controller.applyPatch({
    operations: [{ type: 'insert', layerID: 'series', index: 2, data: [{ id: 3, x: 2_000, y: 12 }] }],
  })

  assert.equal(patched.ok, false)
  assert.equal(patched.error.class, 'transition-rejection')
  assert.equal(patched.error.code, 'chart-patch-invalid')
  assert.match(patched.error.message, /replaceDefinition/)
  assert.equal(controller.getModel(), initialModel)
  assert.equal(controller.getDefinition(), initialDefinition)
  assert.equal(controller.getSnapshot(), initialSnapshot)
  assert.equal(controller.getDefinition().diagnostics.resolvedDatums, 2)
  assert.equal(controller.project({ viewport: { width: 320, height: 180 } }).value, initialProjection)
})

test('controlled view domain reconciliation requests owner acceptance before settlement', () => {
  const initialDefinition = definition([
    { id: 1, recordedAt: 0, amount: 4 },
    { id: 2, recordedAt: 1_000, amount: 8 },
  ])
  const capabilities = [{ axisID: 7, update: 'follow-end' }]
  const seed = createChartController({ definition: initialDefinition, viewCapabilities: capabilities })
  const ownerView = seed.getSnapshot().state.view
  const controller = createChartController({
    definition: initialDefinition,
    viewCapabilities: capabilities,
    controlled: { view: ownerView },
  })
  const commands = []
  controller.subscribeCommands((command) => commands.push(command))

  const replaced = controller.replaceDefinition(definition([
    { id: 1, recordedAt: 0, amount: 4 },
    { id: 2, recordedAt: 1_000, amount: 8 },
    { id: 3, recordedAt: 2_000, amount: 12 },
  ]))
  assert.equal(replaced.ok, true)
  assert.deepEqual(replaced.value.state.view.axes[0].base, { kind: 'continuous', minimum: 0, maximum: 2_000 })
  assert.deepEqual(replaced.value.state.view.axes[0].visible, { kind: 'continuous', minimum: 1_000, maximum: 2_000 })
  assert.deepEqual(commands.map((command) => command.type), ['view-change-requested', 'render-requested'])
  const proposal = commands.find((command) => command.type === 'view-change-requested')
  assert.equal(proposal.phase, 'settled')

  const stale = controller.syncControlledValues({ view: ownerView })
  assert.equal(stale.ok, false)
  assert.equal(stale.error.code, 'chart-view-invalid')

  const accepted = controller.syncControlledValues({ view: proposal.view })
  assert.equal(accepted.ok, true)
  assert.equal(accepted.value, replaced.value)
  assert.deepEqual(commands.map((command) => command.type), [
    'view-change-requested', 'render-requested', 'view-phase',
  ])
  assert.equal(commands.at(-1).phase, 'settled')
  seed.dispose()
})

test('projection failures remain typed and identical after the controller cache is warm', () => {
  const controller = createChartController(options())
  const cold = controller.project({})
  assert.equal(cold.ok, false)
  assert.equal(cold.error.code, 'chart-projection-invalid')

  const warmed = controller.project({ viewport: { width: 320, height: 180 } })
  assert.equal(warmed.ok, true)

  const warm = controller.project({})
  assert.deepEqual(warm, cold)
})

test('CHT-05: declarative projection cache is equivalent and bypasses ineligible inputs', () => {
  const controller = createChartController({
    definition: definition([
      { id: 1, recordedAt: 0, amount: 4 },
      { id: 2, recordedAt: 1_000, amount: 8 },
    ]),
  })
  const compactInsets = { top: 10, right: 10, bottom: 10, left: 10 }
  const wideInsets = { top: 20, right: 20, bottom: 20, left: 20 }
  const first = controller.project({ viewport: { width: 320, height: 180 }, insets: compactInsets }).value
  const repeated = controller.project({ viewport: { width: 320, height: 180 }, insets: { ...compactInsets } }).value
  const uncached = controller.project({
    viewport: { width: 320, height: 180 }, insets: compactInsets,
    view: controller.getSnapshot().state.view,
  }).value
  const second = controller.project({ viewport: { width: 320, height: 180 }, insets: wideInsets }).value
  assert.equal(repeated, first)
  assert.notEqual(uncached, first)
  const comparableProjection = projection => ({
    ...projection,
    layout: projection.layout && {
      ...projection.layout,
      axes: projection.layout.axes.map(({ scale, geometryScale, ...axis }) => ({
        ...axis,
        scale: { kind: scale.kind, range: scale.range },
        geometryScale: { kind: geometryScale.kind, range: geometryScale.range },
      })),
    },
  })
  assert.deepEqual(comparableProjection(uncached), comparableProjection(first))
  for (let index = 0; index < first.layout.axes.length; index += 1) {
    const cachedAxis = first.layout.axes[index]
    const uncachedAxis = uncached.layout.axes[index]
    for (const tick of cachedAxis.ticks) {
      assert.equal(uncachedAxis.scale.normalize(tick.value), cachedAxis.scale.normalize(tick.value))
      assert.equal(uncachedAxis.scale.invert(tick.position), cachedAxis.scale.invert(tick.position))
    }
  }
  assert.notEqual(second, first)
  assert.equal(first.layout.plot.x, 10)
  assert.equal(second.layout.plot.x, 20)

  const withPrevious = controller.project({
    viewport: { width: 320, height: 180 },
    insets: wideInsets,
    previous: second,
  }).value
  assert.notEqual(withPrevious, second)
  assert.deepEqual(withPrevious.delta, { enter: [], update: [], exit: [] })

  const modelController = createChartController(options())
  const xScale = createLinearScale({ minimum: 0, maximum: 1 }, { start: 0, end: 320 })
  const yScale = createLinearScale({ minimum: 0, maximum: 1 }, { start: 180, end: 0 })
  const customFirst = modelController.project({ viewport: { width: 320, height: 180 }, xScale, yScale }).value
  const customSecond = modelController.project({ viewport: { width: 320, height: 180 }, xScale, yScale }).value
  assert.notEqual(customSecond, customFirst)
})

test('projection clones cannot contaminate the retained controller cache', () => {
  const controller = createChartController(options())
  const first = controller.project({ viewport: { width: 320, height: 180 } }).value
  const cloned = cloneChartProjection(first)
  const original = first.batches[0].positions[0]
  cloned.batches[0].positions[0] = original + 100

  const repeated = controller.project({ viewport: { width: 320, height: 180 } }).value
  assert.equal(repeated, first)
  assert.equal(repeated.batches[0].positions[0], original)
  controller.dispose()
})

test('controlled values and nested capabilities remain isolated from caller mutation', () => {
  const selection = { type: 'points', ids: [1] }
  const modelController = createChartController({ ...options(), controlled: { selection } })
  selection.ids[0] = '1'
  modelController.applyPatch({
    operations: [{ type: 'insert', layerID: 'points', index: 2, data: [{ id: 2, x: 2, y: 2 }] }],
  })
  assert.deepEqual(modelController.getSnapshot().state.selection, { type: 'points', ids: [1] })

  const syncedSelection = { type: 'points', ids: ['1'] }
  modelController.syncControlledValues({ selection: syncedSelection })
  syncedSelection.ids[0] = 1
  modelController.applyPatch({
    operations: [{ type: 'insert', layerID: 'points', index: 3, data: [{ id: 3, x: 3, y: 3 }] }],
  })
  assert.deepEqual(modelController.getSnapshot().state.selection, { type: 'points', ids: ['1'] })

  const initial = { kind: 'continuous', minimum: 0, maximum: 500 }
  const capabilities = [{ axisID: 7, initial, update: 'reset' }]
  const definitionController = createChartController({
    definition: definition([
      { id: 1, recordedAt: 0, amount: 4 },
      { id: 2, recordedAt: 1_000, amount: 8 },
    ]),
    viewCapabilities: capabilities,
  })
  initial.maximum = 1_000
  capabilities[0].update = 'preserve'
  definitionController.replaceDefinition(definition([
    { id: 1, recordedAt: 0, amount: 4 },
    { id: 2, recordedAt: 1_000, amount: 8 },
    { id: 3, recordedAt: 2_000, amount: 12 },
  ]))
  const axis = definitionController.getSnapshot().state.view.axes[0]
  assert.equal(axis.initial.maximum, 500)
  assert.equal(axis.visible.maximum, 500)
})

const composed = {
  line: ['Line', 'linear', [{ id: 1, x: 0, y: 2 }, { id: 2, x: 3, y: 5 }]],
  scatter: ['Scatter', 'linear', [{ id: 1, x: 0, y: 2 }, { id: 2, x: 3, y: 5 }]],
  band: ['Band', 'linear', [{ id: 1, x: 0, lower: 1, upper: 2 }, { id: 2, x: 3, lower: 2, upper: 5 }]],
  bar: ['Bar', 'categorical', [{ id: 1, x: 'a', y: 2 }, { id: 2, x: 'b', y: 5 }]],
  interval: ['Interval', 'temporal', [{ id: 1, start: 0, end: 4, lane: 'a' }, { id: 2, start: 3, end: 9, lane: 'b' }]],
  box: ['Box', 'categorical', [{ id: 1, x: 'a', summary: [0, 1, 2, 3, 4] }]],
  candlestick: ['Candlestick', 'linear', [{ id: 1, x: 0, open: 2, high: 5, low: 1, close: 3 }, { id: 2, x: 1, open: 3, high: 6, low: 2, close: 4 }]],
  waterfall: ['Waterfall', 'categorical', [{ id: 1, category: 'a', role: 'change', delta: 3 }, { id: 2, category: 'b', role: 'total' }]],
  heatmap: ['Heatmap', 'categorical', [{ id: 1, x: 'a', y: 0, value: 2 }, { id: 2, x: 'b', y: 1, value: 5 }]],
  pie: ['Pie', null, [{ id: 1, value: 2 }, { id: 2, value: 5 }]],
  donut: ['Pie', null, [{ id: 1, value: 2 }, { id: 2, value: 5 }]],
}

const composedDefinition = (...kinds) => ({
  coordinate: composed[kinds[0]][1] === null ? { kind: 'radial' } : { kind: 'cartesian', axes: [
    { id: 'x', orientation: 'x', scale: composed[kinds[0]][1] },
    { id: 'y', orientation: 'y', scale: kinds[0] === 'interval' ? 'categorical' : 'linear' },
  ] },
  layers: kinds.map((kind, index) => ({ id: `layer-${kind}`, kind, xAxis: 'x', yAxis: 'y', ...(kind === 'waterfall' ? { openingValue: 1 } : {}),
    data: composed[kind][2].map(datum => ({ ...datum, id: `${index}:${datum.id}` })) })),
})

const featureOf = kind => features[`chart${composed[kind][0]}Feature`]
const composedViewport = { viewport: { width: 320, height: 180 } }

test('a composed controller shows the kinds of its features as a full controller does, and refuses the others', () => {
  for (const kind of Object.keys(composed)) {
    const definition = composedDefinition(kind)
    const controller = composeChartController({ definition, features: [featureOf(kind)] })
    const everything = createChartController({ definition })
    const [shown, expected] = [controller, everything].map((owner) => {
      const { layout, ...projection } = owner.project(composedViewport).value
      return projection
    })
    assert.deepEqual(shown, expected, kind)
    const others = Object.values(features).filter(feature => feature !== featureOf(kind))
    const refused = tryComposeChartController({ definition, features: others })
    assert.equal(refused.ok, false, kind)
    assert.equal(refused.error.code, 'chart-definition-invalid')
    assert.match(refused.error.message, new RegExp(`"${kind}"`, 'u'))
    controller.dispose()
    everything.dispose()
  }
})

test('a composed controller learns a feature together with the definition that needs it', () => {
  const controller = composeChartController({ definition: composedDefinition('line'), features: [features.chartLineFeature] })
  const before = controller.getSnapshot()
  const both = composedDefinition('line', 'scatter')
  assert.equal(controller.replaceDefinition(both).ok, false)
  const broken = { ...both, layers: both.layers.map(layer => ({ ...layer, xAxis: 'missing' })) }
  assert.equal(controller.replaceDefinition(broken, { features: [features.chartScatterFeature] }).ok, false)
  assert.equal(controller.getSnapshot(), before)
  assert.equal(controller.replaceDefinition(both).ok, false, 'a refused definition leaves its features behind')
  assert.equal(controller.replaceDefinition(both, { features: [features.chartScatterFeature] }).ok, true)
  assert.equal(controller.project(composedViewport).value.batches.length, 2)
  assert.equal(controller.replaceDefinition(composedDefinition('scatter')).ok, true, 'features stay')
  assert.equal(controller.replaceDefinition(composedDefinition('line'), { features: [{}, null] }).error.code, 'chart-controller-invalid')
  controller.dispose()
})

test('a composed controller moves its axes with the view feature and takes no raw model', () => {
  const definition = composedDefinition('line')
  const viewCapabilities = [{ axisID: 'x' }]
  const still = [features.chartLineFeature]
  const moving = [...still, features.chartViewFeature]
  assert.equal(tryComposeChartController({ definition, features: still, viewCapabilities }).error.code, 'chart-controller-invalid')
  const zoom = { type: 'zoom-axis-view', axisID: 'x', factor: 2 }
  const fixed = composeChartController({ definition, features: still })
  assert.equal(fixed.dispatch(zoom).error.code, 'chart-interaction-invalid')
  assert.equal(fixed.replaceDefinition(definition, { viewCapabilities }).error.code, 'chart-controller-invalid')
  assert.equal(fixed.replaceDefinition(definition, { viewCapabilities, features: moving }).ok, true)
  const controller = composeChartController({ definition, features: moving, viewCapabilities })
  const everything = createChartController({ definition, viewCapabilities })
  for (const owner of [fixed, controller, everything]) assert.equal(owner.dispatch(zoom).ok, true)
  assert.deepEqual(controller.getSnapshot(), everything.getSnapshot())
  assert.deepEqual(fixed.getSnapshot().state.view, everything.getSnapshot().state.view)
  assert.equal(controller.replaceModel(options().model).error.code, 'chart-controller-invalid')
  assert.equal(controller.applyPatch({ operations: [] }).error.code, 'chart-patch-invalid')
  assert.equal(tryComposeChartController({ ...options(), features: moving }).error.code, 'chart-controller-invalid')
  assert.equal(tryComposeChartController({ definition }).error.code, 'chart-controller-invalid')
  for (const owner of [fixed, controller, everything]) owner.dispose()
})

test('declarative replacement repairs only changed layers and reconciles the retained view', () => {
  const initialData = [
    { id: 1, recordedAt: 0, amount: 4 },
    { id: 2, recordedAt: 1_000, amount: 8 },
  ]
  const controller = createChartController({
    definition: definition(initialData),
    viewCapabilities: [{ axisID: 7, update: 'preserve' }],
  })
  const priorLayer = controller.getModel().layerAt(0)
  const replaced = controller.replaceDefinition(definition([
    initialData[0], initialData[1], { id: 3, recordedAt: 2_000, amount: 12 },
  ])).value
  assert.equal(replaced.state.generation, 1)
  assert.notEqual(controller.getModel().layerAt(0), priorLayer)
  assert.equal(controller.getDefinition().diagnostics.resolvedDatums, 3)
  assert.equal(replaced.state.view.axes[0].base.maximum, 2_000)
})

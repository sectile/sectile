import assert from 'node:assert/strict'
import test from 'node:test'
import { createTabularModel } from '../../.verification-dist/model/model.js'
import { createDataTable, getVisibleRowsSelectionState, tryCreateDataTable } from '../../.verification-dist/profiles/data-table.js'
import { createDataGrid } from '../../.verification-dist/profiles/data-grid.js'
import { createDataTreeGrid } from '../../.verification-dist/profiles/data-tree-grid.js'

const columns = [{ id: 'name', capabilities: ['sort'] }]
const page = (itemsPerPage) => ({ kind: 'page', page: 1, itemsPerPage, visibleRowCount: null, pagination: null })
const explicit = (...rowIDs) => ({ kind: 'explicit-rows', rowIDs })

function rows(count) {
  return Array.from({ length: count }, (_, index) => ({ kind: 'leaf', id: `r${index + 1}`, cells: { name: `Row ${index + 1}` } }))
}

function load(controller, viewRows, overrides = {}) {
  const request = controller.getSnapshot().state?.requestState.pendingRequest ?? controller.getSnapshot().tabular.state.requestState.pendingRequest
  assert.notEqual(request, null)
  const leaves = viewRows.filter((row) => row.kind === 'leaf').length
  const loaded = controller.synchronizeView({
    ...request,
    viewRevision: 1,
    matchingLeafCount: { kind: 'known', value: leaves },
    visibleRowCount: { kind: 'known', value: viewRows.length },
    rows: viewRows,
    columnSchema: { revision: request.columnSchemaRevision, columns, headers: [] },
    removedRowIDs: [],
    ...overrides,
  })
  assert.equal(loaded.ok, true)
}

function table(options = {}, viewRows = rows(6)) {
  const controller = createDataTable({ columns, ...options })
  load(controller, viewRows)
  return controller
}

const selected = (controller) => [...controller.getSnapshot().state.rowSelection.rowIDs].sort()
const dispatch = (controller, event) => controller.dispatch(event)

test('SEL-01: an invalid selection mode or predicate is a construction error', () => {
  assert.equal(tryCreateDataTable({ columns, selectionMode: 'several' }).error.code, 'invalid-selection-mode')
  assert.equal(tryCreateDataTable({ columns, isRowSelectable: true }).error.code, 'invalid-selection-mode')
  assert.equal(createTabularModel({ columns }).selection.mode, 'multiple')
  assert.equal(createTabularModel({ columns }).selection.isRowSelectable('anything'), true)
})

test('SEL-02: single mode replaces the selection and rejects every range and bulk event', () => {
  const controller = table({ selectionMode: 'single' })
  assert.equal(dispatch(controller, { type: 'toggle-row-selection', rowID: 'r2' }).ok, true)
  assert.deepEqual(selected(controller), ['r2'])
  assert.equal(dispatch(controller, { type: 'toggle-row-selection', rowID: 'r4' }).ok, true)
  assert.deepEqual(selected(controller), ['r4'])
  assert.equal(dispatch(controller, { type: 'toggle-row-selection', rowID: 'r4' }).ok, true)
  assert.deepEqual(selected(controller), [])
  for (const event of [
    { type: 'select-all-matching' },
    { type: 'set-visible-rows-selected', selected: true },
    { type: 'set-row-selection-range', anchorRowID: 'r1', rowID: 'r3', selected: true },
    { type: 'extend-row-selection', rowID: 'r3', from: 'r1' },
    { type: 'request-group-leaf-selection', groupID: 'g' },
  ]) assert.equal(dispatch(controller, event).error.code, 'selection-mode-rejected', event.type)
  assert.equal(dispatch(controller, { type: 'set-row-selection', selection: explicit('r1', 'r2') }).error.code, 'selection-mode-rejected')
  assert.equal(dispatch(controller, { type: 'set-row-selection', selection: explicit('r3') }).ok, true)
  assert.equal(dispatch(controller, { type: 'clear-row-selection' }).ok, true)
  assert.deepEqual(selected(controller), [])
  controller.dispose()
})

test('SEL-03: none mode accepts no selection and a controlled value that holds one is refused', () => {
  const controller = table({ selectionMode: 'none' })
  assert.equal(dispatch(controller, { type: 'toggle-row-selection', rowID: 'r1' }).error.code, 'selection-mode-rejected')
  assert.equal(dispatch(controller, { type: 'set-row-selection', selection: explicit() }).ok, true)
  controller.dispose()
  assert.equal(tryCreateDataTable({ columns, selectionMode: 'single', controlled: { rowSelection: true }, initialValues: { rowSelection: explicit('a', 'b') } }).ok, false)
  assert.equal(tryCreateDataTable({ columns, selectionMode: 'none', controlled: { rowSelection: true }, initialValues: { rowSelection: explicit('a') } }).ok, false)
})

test('SEL-04: unselectable rows are rejected as a toggle and skipped by ranges and bulk events', () => {
  const blocked = new Set(['r2', 'r4'])
  const controller = table({ isRowSelectable: (rowID) => !blocked.has(rowID) })
  assert.equal(dispatch(controller, { type: 'toggle-row-selection', rowID: 'r2' }).error.code, 'row-not-selectable')
  assert.equal(dispatch(controller, { type: 'set-row-selection-range', anchorRowID: 'r1', rowID: 'r5', selected: true }).ok, true)
  assert.deepEqual(selected(controller), ['r1', 'r3', 'r5'])
  assert.equal(dispatch(controller, { type: 'clear-row-selection' }).ok, true)
  assert.equal(dispatch(controller, { type: 'set-visible-rows-selected', selected: true }).ok, true)
  assert.deepEqual(selected(controller), ['r1', 'r3', 'r5', 'r6'])
  assert.equal(getVisibleRowsSelectionState(controller.getSnapshot(), controller.getProjection().selection.isRowSelectable), 'checked')
  assert.equal(dispatch(controller, { type: 'set-visible-rows-selected', selected: false }).ok, true)
  assert.deepEqual(selected(controller), [])
  controller.dispose()
})

test('SEL-05: the bulk target selects the current page only and keeps selections made on other pages', () => {
  const controller = table({ initialValues: { rowSelection: explicit('elsewhere') } })
  assert.equal(getVisibleRowsSelectionState(controller.getSnapshot()), 'unchecked')
  const update = dispatch(controller, { type: 'set-visible-rows-selected', selected: true })
  assert.deepEqual(selected(controller), ['elsewhere', 'r1', 'r2', 'r3', 'r4', 'r5', 'r6'])
  assert.deepEqual(update.value.commands, [{ type: 'announce-selection', change: 'select', count: { kind: 'known', value: 6 } }])
  assert.equal(getVisibleRowsSelectionState(controller.getSnapshot()), 'checked')
  dispatch(controller, { type: 'toggle-row-selection', rowID: 'r3' })
  assert.equal(getVisibleRowsSelectionState(controller.getSnapshot()), 'indeterminate')
  dispatch(controller, { type: 'set-visible-rows-selected', selected: false })
  assert.deepEqual(selected(controller), ['elsewhere'])
  controller.dispose()
})

test('SEL-06: the bulk target is bounded by maxSelectionIDs', () => {
  const controller = table({ limits: { maxSelectionIDs: 3 } })
  assert.equal(dispatch(controller, { type: 'set-visible-rows-selected', selected: true }).ok, false)
  assert.deepEqual(selected(controller), [])
  controller.dispose()
})

test('SEL-07: toggle records the anchor and extend gives the range the anchor row\'s state', () => {
  const controller = table()
  dispatch(controller, { type: 'toggle-row-selection', rowID: 'r2' })
  assert.deepEqual(controller.getSnapshot().state.selectionAnchor, { rowID: 'r2', sourceGeneration: 0, queryRevision: 0 })
  assert.equal(dispatch(controller, { type: 'extend-row-selection', rowID: 'r5' }).ok, true)
  assert.deepEqual(selected(controller), ['r2', 'r3', 'r4', 'r5'])
  // Extending from the same anchor in the other direction adds the rows above it.
  assert.equal(dispatch(controller, { type: 'extend-row-selection', rowID: 'r1' }).ok, true)
  assert.deepEqual(selected(controller), ['r1', 'r2', 'r3', 'r4', 'r5'])
  // A deselected anchor row deselects the range.
  dispatch(controller, { type: 'toggle-row-selection', rowID: 'r3' })
  assert.deepEqual(selected(controller), ['r1', 'r2', 'r4', 'r5'])
  dispatch(controller, { type: 'extend-row-selection', rowID: 'r5' })
  assert.deepEqual(selected(controller), ['r1', 'r2'])
  controller.dispose()
})

test('SEL-08: extend without an anchor starts at `from`, or toggles the row', () => {
  const controller = table()
  assert.equal(dispatch(controller, { type: 'extend-row-selection', rowID: 'r3', from: 'r1' }).ok, true)
  assert.deepEqual(selected(controller), ['r1', 'r2', 'r3'])
  assert.equal(controller.getSnapshot().state.selectionAnchor.rowID, 'r1')
  const fresh = table()
  assert.equal(dispatch(fresh, { type: 'extend-row-selection', rowID: 'r4' }).ok, true)
  assert.deepEqual(selected(fresh), ['r4'])
  assert.equal(fresh.getSnapshot().state.selectionAnchor.rowID, 'r4')
  assert.equal(dispatch(fresh, { type: 'extend-row-selection', rowID: 'missing', from: 'r1' }).error.code, 'invalid-selection-range')
  controller.dispose()
  fresh.dispose()
})

test('SEL-09: the anchor stops applying on a query change or when its row is not loaded', () => {
  const controller = table()
  dispatch(controller, { type: 'toggle-row-selection', rowID: 'r2' })
  controller.requestView()
  load(controller, rows(6).filter((row) => row.id !== 'r2'), { viewRevision: 2 })
  // The anchor survives a reload, but its row is not projected, so a range starts from `from`.
  assert.equal(dispatch(controller, { type: 'extend-row-selection', rowID: 'r4', from: 'r3' }).ok, true)
  assert.deepEqual(selected(controller), ['r2', 'r3', 'r4'])
  assert.equal(controller.getSnapshot().state.selectionAnchor.rowID, 'r3')
  assert.equal(dispatch(controller, { type: 'toggle-column-sort', columnID: 'name', mode: 'replace' }).ok, true)
  const state = controller.getSnapshot().state
  assert.notEqual(state.queryRevision, state.selectionAnchor.queryRevision)
  // The new query invalidated the anchor, so the row toggles on its own instead of closing a range from r3.
  assert.equal(dispatch(controller, { type: 'extend-row-selection', rowID: 'r6' }).ok, true)
  assert.deepEqual(selected(controller), ['r2', 'r3', 'r4', 'r6'])
  controller.dispose()
})

test('SEL-10: bulk gestures announce, a single toggle does not', () => {
  const controller = table()
  assert.deepEqual(dispatch(controller, { type: 'toggle-row-selection', rowID: 'r1' }).value.commands, [])
  const all = dispatch(controller, { type: 'select-all-matching' }).value.commands
  assert.deepEqual(all, [{ type: 'announce-selection', change: 'all-matching', count: { kind: 'known', value: 6 } }])
  const cleared = dispatch(controller, { type: 'clear-row-selection' }).value.commands
  assert.deepEqual(cleared, [{ type: 'announce-selection', change: 'clear', count: { kind: 'known', value: 0 } }])
  // A range that changes nothing announces nothing.
  dispatch(controller, { type: 'set-visible-rows-selected', selected: true })
  assert.deepEqual(dispatch(controller, { type: 'set-visible-rows-selected', selected: true }).value.commands, [])
  controller.dispose()
})

test('SEL-11: the selection rules reach every profile projection', () => {
  const isRowSelectable = (rowID) => rowID !== 'r1'
  for (const create of [createDataTable, createDataGrid, createDataTreeGrid]) {
    const controller = create({ columns, selectionMode: 'single', isRowSelectable })
    const { selection } = controller.getProjection()
    assert.equal(selection.mode, 'single')
    assert.equal(selection.isRowSelectable, isRowSelectable)
    controller.dispose()
  }
})

test('SEL-12: a keyboard range may end on a group row and only selects leaves between', () => {
  const controller = createDataTreeGrid({ columns })
  load(controller, [
    { kind: 'group', id: 'group:a', parentGroupID: null, depth: 0, expanded: true, cells: { name: 'A' } },
    { kind: 'leaf', id: 'r1', cells: { name: 'One' } },
    { kind: 'leaf', id: 'r2', cells: { name: 'Two' } },
  ])
  assert.equal(dispatch(controller, { type: 'toggle-row-selection', rowID: 'r2' }).ok, true)
  assert.equal(dispatch(controller, { type: 'extend-row-selection', rowID: 'group:a' }).ok, true)
  assert.deepEqual([...controller.getSnapshot().tabular.state.rowSelection.rowIDs].sort(), ['r1', 'r2'])
  controller.dispose()
})

test('SEL-12b: a group row never becomes the anchor, so the next extend keeps the range', () => {
  const controller = createDataTreeGrid({ columns })
  load(controller, [
    { kind: 'group', id: 'group:a', parentGroupID: null, depth: 0, expanded: true, cells: { name: 'A' } },
    { kind: 'leaf', id: 'r1', cells: { name: 'One' } },
    { kind: 'leaf', id: 'r2', cells: { name: 'Two' } },
    { kind: 'leaf', id: 'r3', cells: { name: 'Three' } },
  ])
  assert.equal(dispatch(controller, { type: 'extend-row-selection', rowID: 'r1', from: 'group:a' }).ok, true)
  assert.equal(controller.getSnapshot().tabular.state.selectionAnchor, null)
  assert.deepEqual([...controller.getSnapshot().tabular.state.rowSelection.rowIDs].sort(), ['r1'])
  assert.equal(dispatch(controller, { type: 'extend-row-selection', rowID: 'r2', from: 'r1' }).ok, true)
  assert.equal(dispatch(controller, { type: 'extend-row-selection', rowID: 'r3' }).ok, true)
  assert.deepEqual([...controller.getSnapshot().tabular.state.rowSelection.rowIDs].sort(), ['r1', 'r2', 'r3'])
  controller.dispose()
})

test('SEL-13: selection cost does not grow with the rows kept by earlier gestures', () => {
  const controller = createDataTable({ columns })
  let calls = 0
  const counted = createDataTable({ columns, initialValues: { accessState: page(2_000) }, isRowSelectable: () => { calls += 1; return true } })
  load(counted, rows(2_000))
  dispatch(counted, { type: 'set-visible-rows-selected', selected: true })
  assert.equal(calls, 2_000, 'the predicate is read once per loaded row')
  calls = 0
  dispatch(counted, { type: 'toggle-row-selection', rowID: 'r10' })
  assert.equal(calls, 1, 'a toggle reads the predicate once')
  calls = 0
  for (let index = 0; index < 50; index += 1) dispatch(counted, { type: 'toggle-row-selection', rowID: `r${index + 1}` })
  assert.equal(calls, 50)
  controller.dispose()
  counted.dispose()
})

import assert from 'node:assert/strict'
import test from 'node:test'
import { createDataGrid } from '../../.verification-dist/profiles/data-grid.js'
import { createDataTable } from '../../.verification-dist/profiles/data-table.js'
import {
  createTabularModel,
  encodeTabularCellID,
  tryCreateTabularModel,
  tryCreateTabularState,
  tryDecodeTabularCellID,
} from '../../.verification-dist/model/model.js'

const columns = Object.freeze([
  Object.freeze({ id: 'name', label: 'Name', capabilities: Object.freeze(['sort', 'filter']) }),
  Object.freeze({ id: 'status', label: 'Status', initialPin: 'end', capabilities: Object.freeze(['filter']) }),
])

test('TAB-MOD-01: canonical limits, immutable columns, and deterministic initial state', () => {
  const model = createTabularModel({ columns })
  assert.deepEqual(model.limits, {
    maxIDCodeUnits: 1_024,
    maxRows: 100_000,
    maxColumns: 10_000,
    maxProjectedCells: 1_000_000,
    maxGroupDepth: 1_024,
    maxSortRules: 64,
    maxFilterRules: 256,
    maxGroupDescriptors: 64,
    maxAggregateDescriptors: 256,
    maxPivotDescriptors: 64,
    maxPivotColumns: 10_000,
    maxSelectionIDs: 100_000,
    maxScanRecords: 1_000_000,
    maxQueryValueDepth: 32,
    maxQueryValueCodeUnits: 1_048_576,
    maxQueryValueNodes: 100_000,
    maxRetainedCursors: 64,
    maxRetainedWindowRows: 100_000,
    maxCellStatuses: 1_024,
    maxCellSpan: 64,
    maxCommitCells: 1_000_000,
    maxRangeCells: 1_000_000,
  })
  assert.equal(model.windowBlockSize, 100)
  assert.equal(Object.isFrozen(model), true)
  assert.equal(Object.isFrozen(model.columns), true)
  const state = tryCreateTabularState(model)
  assert.equal(state.ok, true)
  assert.deepEqual(state.value.columnState, {
    order: ['name', 'status'],
    hidden: [],
    pinnedStart: [],
    pinnedEnd: ['status'],
  })
  assert.deepEqual(state.value.requestState, { kind: 'idle', pendingRequest: null })
  assert.deepEqual(state.value.acceptedViewState, { kind: 'none' })
})

test('TAB-MOD-02: every resource limit is a positive safe integer', () => {
  const keys = [
    'maxIDCodeUnits', 'maxRows', 'maxColumns', 'maxProjectedCells', 'maxGroupDepth',
    'maxSortRules', 'maxFilterRules', 'maxGroupDescriptors', 'maxAggregateDescriptors',
    'maxPivotDescriptors', 'maxPivotColumns', 'maxSelectionIDs', 'maxScanRecords',
    'maxQueryValueDepth', 'maxQueryValueCodeUnits', 'maxQueryValueNodes', 'maxCellSpan', 'maxCommitCells', 'maxRangeCells',
  ]
  for (const key of keys) {
    for (const value of [0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
      const result = tryCreateTabularModel({ columns: [], limits: { [key]: value } })
      assert.equal(result.ok, false, `${key} accepted ${value}`)
      assert.equal(result.error.code, 'invalid-limit')
    }
  }
})

test('a limit or a value written as undefined leaves the default in place', () => {
  const given = createTabularModel({ columns })
  const undefinedLimits = Object.fromEntries(Object.keys(given.limits).map((key) => [key, undefined]))
  assert.deepEqual(createTabularModel({ columns, limits: undefinedLimits }).limits, given.limits)
  const absent = tryCreateTabularState(given).value
  for (const key of ['query', 'rowSelection', 'columnState', 'accessState', 'expansion', 'detailExpansion']) {
    assert.deepEqual(tryCreateTabularState(createTabularModel({ columns, initialValues: { [key]: undefined } })).value, absent, key)
    assert.deepEqual(tryCreateTabularState(given, { [key]: undefined }).value, absent, key)
  }
})

test('a cursor ceiling below the current and next page is rejected', () => {
  const rejected = tryCreateTabularModel({ columns: [], limits: { maxRetainedCursors: 1 } })
  assert.equal(rejected.ok, false)
  assert.equal(rejected.error.code, 'invalid-limit')
  assert.equal(tryCreateTabularModel({ columns: [], limits: { maxRetainedCursors: 2 } }).ok, true)
})

test('ISSUE-077: model limit accessors fail through the typed construction boundary', () => {
  const limits = {}
  Object.defineProperty(limits, 'maxColumns', {
    enumerable: true,
    get() { throw new Error('model limit getter executed') },
  })
  let result
  assert.doesNotThrow(() => {
    result = tryCreateTabularModel({ columns: [], limits })
  })
  assert.equal(result.ok, false)
  assert.equal(result.error.class, 'construction')
  assert.equal(result.error.code, 'invalid-limit')

  const valid = tryCreateTabularModel({ columns: [], limits: { maxColumns: 1 } })
  assert.equal(valid.ok, true)
  assert.equal(valid.value.limits.maxColumns, 1)
  assert.equal(Object.isFrozen(valid.value.limits), true)
})

test('TAB-MOD-03: column and header identities reject malformed, duplicate, and over-depth input', () => {
  for (const id of ['', '\ud800', '\udc00']) {
    const result = tryCreateTabularModel({ columns: [{ id }] })
    assert.equal(result.ok, false)
    assert.equal(result.error.code, 'invalid-id')
  }
  const duplicate = tryCreateTabularModel({ columns: [{ id: 'a' }, { id: 'a' }] })
  assert.equal(duplicate.ok, false)
  assert.equal(duplicate.error.code, 'duplicate-identity')
  // A row and a column are named by text only, because a cell's ID is made of both.
  assert.equal(tryCreateTabularModel({ columns: [{ id: 1 }] }).error?.code, 'invalid-id')
  assert.throws(() => encodeTabularCellID({ rowID: 12, columnID: 'a' }), (error) => error.code === 'invalid-id')
  const leaf = (id, columnID) => ({ kind: 'column', id, columnID })
  for (const [headers, code] of [
    [[leaf('same', 'a'), leaf('same', 'b')], 'duplicate-identity'],
    [[{ kind: 'group', id: 'g', children: [leaf('one', 'a'), leaf('two', 'a')] }, leaf('three', 'b')], 'duplicate-identity'],
    [[leaf('one', 'a')], 'invalid-header-node'],
  ]) assert.equal(tryCreateTabularModel({ columns: [{ id: 'a' }, { id: 'b' }], headers }).error?.code, code)

  const deepHeader = {
    kind: 'group', id: 'one', children: [{
      kind: 'group', id: 'two', children: [{ kind: 'column', id: 'leaf', columnID: 'a' }],
    }],
  }
  const depth = tryCreateTabularModel({ columns: [{ id: 'a' }], headers: [deepHeader], limits: { maxGroupDepth: 2 } })
  assert.equal(depth.ok, false)
  assert.equal(depth.error.code, 'group-depth-ceiling-exceeded')
})

test('TAB-MOD-04: cell IDs round-trip without collisions across delimiter and Unicode data', () => {
  const ids = ['', ':', '1:', 'a:b', '한글', '🧱', '0', '00', '\n']
  const encoded = new Set()
  let validPairs = 0
  for (const rowID of ids) {
    for (const columnID of ids) {
      if (rowID === '' || columnID === '') continue
      const cellID = encodeTabularCellID({ rowID, columnID })
      assert.equal(encoded.has(cellID), false, cellID)
      encoded.add(cellID)
      const decoded = tryDecodeTabularCellID(cellID)
      assert.equal(decoded.ok, true)
      assert.deepEqual(decoded.value, { rowID, columnID })
      validPairs += 1
    }
  }
  assert.equal(encoded.size, validPairs)
  for (const malformed of ['', 'c2:1:ab', 'c1:x:ab', 'c1:2:a1:b', 'c1:1:a2:b']) {
    const result = tryDecodeTabularCellID(malformed)
    assert.equal(result.ok, false, malformed)
    assert.equal(result.error.code, 'invalid-cell-codec')
  }
})

test('TAB-MOD-08: cell ID decoding preflights the bounded raw representation', () => {
  for (const maxIDCodeUnits of [1, 9, 10, 99, 100, 1_024]) {
    const rowID = 'r'.repeat(maxIDCodeUnits)
    const columnID = 'c'.repeat(maxIDCodeUnits)
    const cellID = encodeTabularCellID({ rowID, columnID }, { maxIDCodeUnits })
    assert.equal(cellID.length, 5 + (2 * maxIDCodeUnits) + (2 * String(maxIDCodeUnits).length))
    const decoded = tryDecodeTabularCellID(cellID, { maxIDCodeUnits })
    assert.equal(decoded.ok, true)
    assert.deepEqual(decoded.value, { rowID, columnID })
  }

  const oversized = `c1:${'9'.repeat(1_000_000)}:`
  const indexOf = String.prototype.indexOf
  let indexOfCalls = 0
  String.prototype.indexOf = function(...args) {
    indexOfCalls += 1
    return indexOf.apply(this, args)
  }
  try {
    const rejected = tryDecodeTabularCellID(oversized, { maxIDCodeUnits: 1 })
    assert.equal(rejected.ok, false)
    assert.equal(rejected.error.code, 'invalid-cell-codec')
  } finally {
    String.prototype.indexOf = indexOf
  }
  assert.equal(indexOfCalls, 0)
})

test('TAB-MOD-05: controlled ownership is fixed and stale revisions reject atomically', () => {
  const query = Object.freeze({ sort: [], filters: [], groups: [], aggregates: [], pivots: [] })
  for (const create of [createDataTable, createDataGrid]) {
    const table = create({ columns, controlled: { query: true }, initialValues: { query } })
    try {
      const before = table.getSnapshot()
      assert.equal(table.syncControlledValues({}).error?.code, 'invalid-controlled-shape')
      assert.equal(table.syncControlledValues({ query, rowSelection: { kind: 'explicit-rows', rowIDs: [] } }).error?.code, 'invalid-controlled-shape')
      assert.equal(table.getSnapshot(), before)

      assert.equal(table.dispatch({ type: 'pin-column', columnID: 'name', region: 'start' }, before.revision).ok, true)
      const after = table.getSnapshot(), stale = table.dispatch({ type: 'pin-column', columnID: 'name', region: 'end' }, before.revision)
      assert.equal(stale.error?.code, 'stale-revision')
      assert.equal(stale.error.details.currentRevision, after.revision)
      assert.equal(table.getSnapshot(), after)
    } finally { table.dispose() }
  }
})

test('TAB-MOD-06: every state slice is canonical, bounded, and detached from caller containers', () => {
  const query = {
    sort: [],
    filters: [{ id: 'active', scope: 'column', columnID: 'status', predicate: 'equals', value: ['open'] }],
    groups: [],
    aggregates: [],
    pivots: [],
  }
  const rowIDs = ['row-a']
  const order = ['name', 'status']
  const expansion = ['group-a']
  const model = createTabularModel({
    columns,
    initialValues: {
      query,
      rowSelection: { kind: 'explicit-rows', rowIDs },
      columnState: { order, hidden: [], pinnedStart: [], pinnedEnd: ['status'] },
      expansion,
    },
  })
  rowIDs.push('row-b')
  order.reverse()
  expansion.push('group-b')
  query.filters[0].value.push('closed')

  const state = tryCreateTabularState(model).value
  assert.deepEqual(state.rowSelection.rowIDs, ['row-a'])
  assert.deepEqual(state.columnState.order, ['name', 'status'])
  assert.deepEqual(state.expansion, ['group-a'])
  assert.deepEqual(state.query.filters[0].value, ['open'])
  assert.equal(Object.isFrozen(state.query.filters[0].value), true)

  const invalidCases = [
    [{ query: { sort: [{ id: 'x', columnID: 'missing', direction: 'ascending', comparator: 'text' }], filters: [], groups: [], aggregates: [], pivots: [] } }, 'invalid-query-descriptor'],
    [{ columnState: { order: ['name', 'missing'], hidden: [], pinnedStart: [], pinnedEnd: [] } }, 'invalid-controlled-shape'],
    [{ accessState: { kind: 'page', page: 0, itemsPerPage: 25, visibleRowCount: null, pagination: null } }, 'invalid-controlled-shape'],
    [{ accessState: { kind: 'page', page: Number.MAX_SAFE_INTEGER, itemsPerPage: 2, visibleRowCount: null, pagination: null } }, 'invalid-controlled-shape'],
    [{ expansion: ['same', 'same'] }, 'duplicate-identity'],
  ]
  for (const [initialValues, code] of invalidCases) {
    const result = tryCreateTabularModel({ columns, initialValues })
    assert.equal(result.ok, false)
    assert.equal(result.error.code, code)
  }
  const bounded = tryCreateTabularModel({
    columns,
    limits: { maxSelectionIDs: 1 },
    initialValues: { expansion: ['one', 'two'] },
  })
  assert.equal(bounded.ok, false)
  assert.equal(bounded.error.code, 'selection-id-ceiling-exceeded')
})

test('ISSUE-056: model and page access canonicalization retain the validated caller snapshot', () => {
  let columnIDReads = 0
  const column = {
    get id() { columnIDReads += 1; return columnIDReads === 1 ? 'name' : '' },
    label: 'Name',
  }
  let headerIDReads = 0
  const header = {
    kind: 'column',
    get id() { headerIDReads += 1; return headerIDReads === 1 ? 'header:name' : '' },
    columnID: 'name',
  }
  const modelResult = tryCreateTabularModel({ columns: [column], headers: [header] })
  assert.equal(modelResult.ok, true)
  assert.equal(columnIDReads, 1)
  assert.equal(headerIDReads, 1)
  assert.equal(modelResult.value.columns[0].id, 'name')
  assert.equal(modelResult.value.headers[0].id, 'header:name')

  const model = modelResult.value
  let pageReads = 0
  const accessState = {
    kind: 'page',
    get page() { pageReads += 1; return pageReads === 1 ? 1 : 0 },
    itemsPerPage: 25,
    visibleRowCount: null,
    pagination: null,
  }
  const state = tryCreateTabularState(model, { accessState })
  assert.equal(state.ok, true)
  assert.equal(pageReads, 1)
  assert.equal(state.value.accessState.page, 1)
})

test('ISSUE-074: column and header metadata retain the single validated snapshot', () => {
  let columnsReads = 0
  const capturedColumns = tryCreateTabularModel({
    get columns() {
      columnsReads += 1
      return columnsReads === 1 ? [{ id: 'only' }] : [{ id: 'a' }, { id: 'b' }, { id: 'c' }]
    },
    limits: { maxColumns: 1 },
  })
  assert.equal(capturedColumns.ok, true)
  assert.equal(columnsReads, 1)
  assert.deepEqual(capturedColumns.value.columns.map((column) => column.id), ['only'])
  assert.equal(capturedColumns.value.limits.maxColumns, 1)

  const unreadableColumns = {}
  Object.defineProperty(unreadableColumns, 'columns', { get() { throw new Error('unreadable') } })
  const unreadable = tryCreateTabularModel(unreadableColumns)
  assert.equal(unreadable.ok, false)
  assert.equal(unreadable.error.code, 'invalid-column-definition')

  let headerNodeIDReads = 0
  let initialPinReads = 0
  let headerIDReads = 0
  let headerColumnIDReads = 0
  const result = tryCreateTabularModel({
    columns: [{
      id: 'name',
      get headerNodeID() {
        headerNodeIDReads += 1
        return headerNodeIDReads === 1 ? 'header:name' : ''
      },
      get initialPin() {
        initialPinReads += 1
        return initialPinReads === 1 ? 'start' : 'bogus'
      },
    }],
    headers: [{
      kind: 'column',
      get id() {
        headerIDReads += 1
        return headerIDReads === 1 ? 'header:name' : ''
      },
      get columnID() {
        headerColumnIDReads += 1
        return headerColumnIDReads === 1 ? 'name' : 'missing'
      },
    }],
  })
  assert.equal(result.ok, true)
  assert.deepEqual(
    [headerNodeIDReads, initialPinReads, headerIDReads, headerColumnIDReads],
    [1, 1, 1, 1],
  )
  assert.deepEqual(result.value.columns[0], {
    id: 'name',
    capabilities: [],
    initialPin: 'start',
    headerNodeID: 'header:name',
  })
  assert.deepEqual(result.value.headers[0], {
    kind: 'column',
    id: 'header:name',
    columnID: 'name',
  })
  assert.equal(Object.isFrozen(result.value.columns[0]), true)
  assert.equal(Object.isFrozen(result.value.headers[0]), true)

  const state = tryCreateTabularState(result.value)
  assert.equal(state.ok, true)
  assert.deepEqual(state.value.columnState, {
    order: ['name'],
    hidden: [],
    pinnedStart: ['name'],
    pinnedEnd: [],
  })
})

test('ISSUE-057: public canonical objects do not expose transferable trust markers', () => {
  const model = createTabularModel({ columns: [{ id: 'name' }], limits: { maxSelectionIDs: 1 } })
  const state = tryCreateTabularState(model).value
  for (const value of [state.query, state.rowSelection, state.columnState, state.expansion]) {
    assert.deepEqual(Object.getOwnPropertySymbols(value), [])
  }
  const transplant = (from, to) => {
    for (const symbol of Object.getOwnPropertySymbols(from)) {
      Object.defineProperty(to, symbol, Object.getOwnPropertyDescriptor(from, symbol))
    }
    return to
  }

  const expansion = tryCreateTabularState(model, {
    expansion: transplant(state.expansion, ['group-a', 'group-b']),
  })
  assert.equal(expansion.ok, false)
  assert.equal(expansion.error.code, 'selection-id-ceiling-exceeded')

  const columnState = tryCreateTabularState(model, {
    columnState: transplant(state.columnState, { order: ['missing'], hidden: [], pinnedStart: [], pinnedEnd: [] }),
  })
  assert.equal(columnState.ok, false)
  assert.equal(columnState.error.code, 'invalid-controlled-shape')

  const rowSelection = tryCreateTabularState(model, {
    rowSelection: transplant(state.rowSelection, { kind: 'explicit-rows', rowIDs: ['row-a', 'row-b'] }),
  })
  assert.equal(rowSelection.ok, false)
  assert.equal(rowSelection.error.code, 'selection-id-ceiling-exceeded')

  assert.equal(tryCreateTabularState(model, {
    query: state.query,
    rowSelection: state.rowSelection,
    columnState: state.columnState,
    expansion: state.expansion,
  }).ok, true)
})

test('TAB-MOD-07: fallback headers and explicit group topology are complete unique and contiguous', () => {
  const invalidFallback = tryCreateTabularModel({ columns: [{ id: 'a', headerNodeID: '' }] })
  assert.equal(invalidFallback.ok, false)
  assert.equal(invalidFallback.error.code, 'invalid-id')

  const duplicateFallback = tryCreateTabularModel({
    columns: [{ id: 'a', headerNodeID: 'shared' }, { id: 'b', headerNodeID: 'shared' }],
  })
  assert.equal(duplicateFallback.ok, false)
  assert.equal(duplicateFallback.error.code, 'duplicate-identity')

  const missingLeaf = tryCreateTabularModel({
    columns: [{ id: 'a' }, { id: 'b' }],
    headers: [{ kind: 'column', id: 'header:a', columnID: 'a' }],
  })
  assert.equal(missingLeaf.ok, false)
  assert.equal(missingLeaf.error.code, 'invalid-header-node')

  const nonContiguous = tryCreateTabularModel({
    columns: [{ id: 'a' }, { id: 'b' }, { id: 'c' }],
    headers: [
      { kind: 'group', id: 'group:ac', children: [
        { kind: 'column', id: 'header:a', columnID: 'a' },
        { kind: 'column', id: 'header:c', columnID: 'c' },
      ] },
      { kind: 'column', id: 'header:b', columnID: 'b' },
    ],
  })
  assert.equal(nonContiguous.ok, false)
  assert.equal(nonContiguous.error.code, 'invalid-header-node')

  const model = createTabularModel({
    columns: [{ id: 'a' }, { id: 'b' }, { id: 'c' }],
    headers: [
      { kind: 'group', id: 'group:ab', children: [
        { kind: 'column', id: 'header:a', columnID: 'a' },
        { kind: 'column', id: 'header:b', columnID: 'b' },
      ] },
      { kind: 'column', id: 'header:c', columnID: 'c' },
    ],
  })
  const invalidState = tryCreateTabularState(model, {
    columnState: { order: ['a', 'c', 'b'], hidden: [], pinnedStart: [], pinnedEnd: [] },
  })
  assert.equal(invalidState.ok, false)
  assert.equal(invalidState.error.code, 'invalid-header-node')
})

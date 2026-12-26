import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { performance } from 'node:perf_hooks'
import {
  createClientTabularSource,
  createTabularViewResponse,
  resolveClientTabularRequest,
} from '../dist/source/source.js'
import { createDataTable } from '../dist/profiles/data-table.js'
import { createTabularComparators, createTabularPredicates } from '../dist/policies.js'
import { createDataGrid } from '../dist/profiles/data-grid.js'
import { getTabularCellDisplayState } from '../dist/model/model.js'
import {
  createTabularCSVExportAdapter,
  exportTabular,
  getTabularRangeValues,
  mapPasteRange,
  parseTabularTSV,
  serializeTabularTSV,
} from '../dist/interchange/interchange.js'
import {
  createDataGridVirtualAdapter,
  createDataTableVirtualAdapter,
  planTabularVirtualAccess,
  planTabularVirtualWindow,
  reconcileDataTableVirtualAdapter,
} from '../dist/virtual.js'

const seed = 'sectile-tabular-benchmark-v1'
const scales = []

for (const recordCount of [1_000, 10_000, 100_000]) {
  const counters = { getRowID: 0, getValue: 0, predicate: 0, comparator: 0 }
  const records = Array.from({ length: recordCount }, (_, index) => Object.freeze({
    id: `row-${index}`,
    name: `Record ${String(recordCount - index).padStart(6, '0')}`,
    score: (index * 48_271) % 100_003,
    active: index % 3 !== 0,
  }))
  const started = performance.now()
  const source = createClientTabularSource({
    records,
    columnSchema: {
      revision: 0,
      columns: [{ id: 'name' }, { id: 'score' }, { id: 'active' }],
      headers: [],
    },
    getRowID: (record) => { counters.getRowID += 1; return record.id },
    getValue: (record, columnID) => { counters.getValue += 1; return record[columnID] },
    policies: {
      predicates: {
        equals: (record, descriptor, getValue) => {
          counters.predicate += 1
          return getValue(record, descriptor.columnID) === descriptor.value
        },
      },
      comparators: {
        value: (a, b) => {
          counters.comparator += 1
          return a < b ? -1 : a > b ? 1 : 0
        },
      },
    },
  })
  const constructed = performance.now()
  const baseRequest = {
    protocolVersion: 1,
    requestID: 1,
    sourceGeneration: 0,
    queryRevision: 1,
    expansionRevision: 0,
    query: {
      filters: [{ id: 'active', scope: 'column', columnID: 'active', predicate: 'equals', value: true }],
      sort: [{ id: 'score', columnID: 'score', direction: 'descending', comparator: 'value' }],
      groups: [],
      aggregates: [],
      pivots: [],
    },
    expansion: [],
    access: { kind: 'window', start: 0, count: 100 },
    columnSchemaRevision: 0,
  }
  const cold = resolveClientTabularRequest(source, baseRequest)
  const coldCompleted = performance.now()
  assert.equal(cold.ok, true)
  assert.equal(cold.value.rows.length, 100)
  assert.equal(cold.value.matchingLeafCount.kind, 'known')
  assert.equal(cold.value.matchingLeafCount.value, recordCount - Math.ceil(recordCount / 3))
  const coldOperations = { ...counters }

  const warm = resolveClientTabularRequest(source, {
    ...baseRequest,
    requestID: 2,
    query: structuredClone(baseRequest.query),
    access: { kind: 'window', start: Math.max(0, cold.value.matchingLeafCount.value - 100), count: 100 },
  })
  const warmCompleted = performance.now()
  assert.equal(warm.ok, true)
  const warmOperations = counterDelta(counters, coldOperations)
  assert.deepEqual(warmOperations, { getRowID: 0, getValue: 0, predicate: 0, comparator: 0 })

  const beforeInvalidation = { ...counters }
  const invalidated = resolveClientTabularRequest(source, {
    ...baseRequest,
    requestID: 3,
    queryRevision: 2,
    query: {
      ...baseRequest.query,
      sort: [{ ...baseRequest.query.sort[0], direction: 'ascending' }],
    },
  })
  const invalidatedCompleted = performance.now()
  assert.equal(invalidated.ok, true)
  const invalidationOperations = counterDelta(counters, beforeInvalidation)
  assert.equal(invalidationOperations.getRowID, 0)
  assert.ok(invalidationOperations.getValue > 0 && invalidationOperations.predicate > 0 && invalidationOperations.comparator > 0)
  scales.push({
    recordCount,
    completed: true,
    matchingLeafCount: cold.value.matchingLeafCount.value,
    returnedRows: cold.value.rows.length,
    operationCount: Object.values(coldOperations).reduce((total, count) => total + count, 0),
    operations: coldOperations,
    stages: {
      warm: { operationCount: 0, operations: warmOperations },
      queryInvalidation: {
        operationCount: Object.values(invalidationOperations).reduce((total, count) => total + count, 0),
        operations: invalidationOperations,
      },
    },
    timingsMs: {
      construct: round(constructed - started),
      resolve: round(coldCompleted - constructed),
      warm: round(warmCompleted - coldCompleted),
      queryInvalidation: round(invalidatedCompleted - warmCompleted),
      total: round(invalidatedCompleted - started),
    },
  })
}

const descriptorAxes = measureDescriptorAxes()
const generationChurn = measureGenerationChurn()
const virtualReconciliation = measureVirtualReconciliation()
const virtualWindowing = measureVirtualWindowing()
const windowBlocks = measureWindowBlocks()
const groupedWindows = measureGroupedWindows()
const cellStatuses = measureCellStatuses()
const valueCommits = measureValueCommits()
const builtinPolicies = measureBuiltinPolicies()
const interchange = await measureInterchange()

const evidence = {
  schemaVersion: 1,
  package: '@sectile/tabular',
  status: 'passed',
  seed,
  environment: { node: process.version, platform: process.platform, architecture: process.arch },
  timingPolicy: 'informational-no-threshold',
  scales,
  descriptorAxes,
  generationChurn,
  virtualReconciliation,
  virtualWindowing,
  windowBlocks,
  groupedWindows,
  cellStatuses,
  valueCommits,
  builtinPolicies,
  interchange,
}
await writeFile('verification/benchmark.json', `${JSON.stringify(evidence, null, 2)}\n`)
console.log(JSON.stringify(evidence, null, 2))

function round(value) {
  return Math.round(value * 1_000) / 1_000
}

function counterDelta(current, previous) {
  return Object.fromEntries(Object.keys(current).map((key) => [key, current[key] - previous[key]]))
}

function measureDescriptorAxes() {
  const recordCount = 1_000
  const records = Array.from({ length: recordCount }, (_, index) => ({ id: `axis-${index}`, value: index }))
  const evidence = []
  for (const axis of ['filter', 'sort', 'group', 'aggregate', 'pivot']) {
    for (const descriptorCount of [1, 8]) {
      const counters = { filter: 0, sort: 0, group: 0, aggregateElements: 0, pivotElements: 0 }
      const source = createClientTabularSource({
        records,
        columnSchema: { revision: 0, columns: [{ id: 'value' }], headers: [] },
        getRowID: (record) => record.id,
        getValue: (record) => record.value,
        policies: {
          predicates: { all: () => { counters.filter += 1; return true } },
          comparators: { equal: () => { counters.sort += 1; return 0 } },
          grouping: { all: (_value, _descriptor, { depth }) => { counters.group += 1; return { groupID: `group:${depth}`, label: depth } } },
          aggregation: { sum: (groupRecords) => { counters.aggregateElements += groupRecords.length; return 0 } },
          pivot: {
            one: (sourceRecords, descriptor) => {
              counters.pivotElements += sourceRecords.length
              return [{
                column: { id: `pivot:${descriptor.id}` },
                header: { kind: 'column', id: `header:${descriptor.id}`, columnID: `pivot:${descriptor.id}` },
                aggregateID: 'sum',
                matches: () => false,
              }]
            },
          },
        },
      })
      const query = { sort: [], filters: [], groups: [], aggregates: [], pivots: [] }
      if (axis === 'filter') query.filters = Array.from({ length: descriptorCount }, (_, index) => ({ id: `f${index}`, scope: 'global', predicate: 'all', value: null }))
      if (axis === 'sort') query.sort = Array.from({ length: descriptorCount }, (_, index) => ({ id: `s${index}`, columnID: 'value', direction: 'ascending', comparator: 'equal' }))
      if (axis === 'group') query.groups = Array.from({ length: descriptorCount }, (_, index) => ({ id: `g${index}`, columnID: 'value', policy: 'all' }))
      if (axis === 'aggregate') {
        query.groups = [{ id: 'g', columnID: 'value', policy: 'all' }]
        query.aggregates = Array.from({ length: descriptorCount }, (_, index) => ({ id: `a${index}`, columnID: 'value', policy: 'sum' }))
      }
      if (axis === 'pivot') {
        query.groups = [{ id: 'g', columnID: 'value', policy: 'all' }]
        query.aggregates = [{ id: 'sum', columnID: 'value', policy: 'sum' }]
        query.pivots = Array.from({ length: descriptorCount }, (_, index) => ({ id: `p${index}`, columnID: 'value', valuePolicy: 'one', aggregateIDs: ['sum'] }))
      }
      const started = performance.now()
      const resolved = resolveClientTabularRequest(source, {
        protocolVersion: 1,
        requestID: 1,
        sourceGeneration: 0,
        queryRevision: 1,
        expansionRevision: 0,
        query,
        expansion: [],
        access: { kind: 'window', start: 0, count: 1 },
        columnSchemaRevision: 0,
      })
      const completed = performance.now()
      assert.equal(resolved.ok, true)
      evidence.push({ axis, descriptorCount, recordCount, counters, durationMs: round(completed - started) })
    }
  }
  return evidence
}

function measureGenerationChurn() {
  assert.equal(typeof globalThis.gc, 'function', 'Generation churn evidence requires --expose-gc.')
  const records = Array.from({ length: 64 }, (_, index) => ({ id: `churn-${index}`, value: index }))
  const source = createClientTabularSource({
    records,
    columnSchema: { revision: 0, columns: [{ id: 'value' }], headers: [] },
    getRowID: (record) => record.id,
    getValue: (record, columnID) => record[columnID],
  })
  const resolveGeneration = (sourceGeneration) => {
    const result = resolveClientTabularRequest(source, {
      protocolVersion: 1,
      requestID: sourceGeneration,
      sourceGeneration,
      queryRevision: 0,
      expansionRevision: 0,
      query: { filters: [], sort: [], groups: [], aggregates: [], pivots: [] },
      expansion: [],
      access: { kind: 'window', start: 0, count: 1 },
      columnSchemaRevision: 0,
    })
    assert.equal(result.ok, true)
  }
  for (let generation = 0; generation < 2_000; generation += 1) resolveGeneration(generation)
  globalThis.gc()
  const before = process.memoryUsage().heapUsed
  for (let generation = 2_000; generation < 6_000; generation += 1) resolveGeneration(generation)
  globalThis.gc()
  const middle = process.memoryUsage().heapUsed
  for (let generation = 6_000; generation < 10_000; generation += 1) resolveGeneration(generation)
  globalThis.gc()
  const after = process.memoryUsage().heapUsed
  const tailGrowthBytes = Math.max(0, after - middle)
  assert.ok(tailGrowthBytes <= 8 * 1024 * 1024, `Retained heap grew ${tailGrowthBytes} bytes during the final 4k generations.`)
  return {
    generations: 10_000,
    recordsPerGeneration: records.length,
    retainedStages: 1,
    heapUsedBytes: { before, middle, after },
    tailGrowthBytes,
    ceilingBytes: 8 * 1024 * 1024,
    status: 'passed',
  }
}

/**
 * A viewport scrolls through a 1,000,000-row source one block at a time. Every accepted block merges
 * into the retained blocks, which stay under the retained row ceiling; the work of one merge is
 * bounded by that ceiling, not by the source.
 */
function measureWindowBlocks() {
  const blockSize = 100
  const ceilingRows = 2_000
  const total = 1_000_000
  const columns = [{ id: 'value' }]
  const table = createDataTable({
    columns,
    windowBlockSize: blockSize,
    limits: { maxRetainedWindowRows: ceilingRows },
    initialValues: { accessState: { kind: 'window', window: { revision: 0, requestGeneration: 0, start: 0, size: blockSize, total, pending: null } } },
  })
  const serve = () => {
    const request = table.getSnapshot().state.requestState.pendingRequest
    if (request === null) return false
    const { start, count } = request.access
    const rows = Array.from({ length: Math.min(count, total - start) }, (_, index) => ({ kind: 'leaf', id: `r${start + index}`, cells: { value: start + index } }))
    const result = table.synchronizeView(createTabularViewResponse(request, { columns, rows, visibleRowCount: total }))
    assert.equal(result.ok, true, JSON.stringify(result))
    return true
  }
  const move = (start) => {
    const window = table.getSnapshot().state.accessState.window
    const moved = table.dispatch({ type: 'set-access', accessState: { kind: 'window', window: { ...window, start, size: blockSize } } })
    assert.equal(moved.ok, true)
  }
  while (serve());
  const blocks = 5_000
  let maxRetainedRows = 0
  let maxProjectedEntries = 0
  const started = performance.now()
  for (let block = 1; block <= blocks; block += 1) {
    move(block * blockSize)
    while (serve());
    const state = table.getSnapshot().state.acceptedViewState
    assert.equal(state.kind, 'current')
    maxRetainedRows = Math.max(maxRetainedRows, state.view.rows.length)
    maxProjectedEntries = Math.max(maxProjectedEntries, table.getProjection().rows.length)
  }
  const elapsed = performance.now() - started
  assert.ok(maxRetainedRows <= ceilingRows, `Retained ${maxRetainedRows} rows over the ${ceilingRows} row ceiling.`)
  table.dispose()
  return {
    sourceRows: total,
    blockSize,
    acceptedBlocks: blocks,
    retainedRowCeiling: ceilingRows,
    maxRetainedRows,
    maxProjectedEntries,
    timingsMs: { total: round(elapsed), perBlock: round(elapsed / blocks) },
    status: 'passed',
  }
}

/**
 * A grouped window replaces its view with exactly the viewport and its context ancestor. Moving the
 * viewport through a million entries asks once per move (an accepted response never asks again), and
 * the projection holds the window's rows plus at most two gaps whatever the total.
 */
function measureGroupedWindows() {
  const viewport = 120
  const total = 1_000_000
  const columns = [{ id: 'value', capabilities: ['group'] }]
  const table = createDataTable({
    columns,
    initialValues: {
      query: { sort: [], filters: [], groups: [{ id: 'by-value', columnID: 'value', policy: 'group' }], aggregates: [], pivots: [] },
      accessState: { kind: 'window', window: { revision: 0, requestGeneration: 0, start: 0, size: viewport, total, pending: null } },
    },
  })
  const serve = () => {
    const request = table.getSnapshot().state.requestState.pendingRequest
    if (request === null) return false
    const { start, count } = request.access
    const rows = []
    if (start > 0) rows.push({ kind: 'group', id: 'group:context', parentGroupID: null, depth: 0, expanded: true, contextOnly: true, cells: { value: 'context' } })
    for (let index = 0; index < Math.min(count, total - start); index += 1) rows.push({ kind: 'leaf', id: `r${start + index}`, cells: { value: start + index } })
    const result = table.synchronizeView(createTabularViewResponse(request, { columns, rows, visibleRowCount: total }))
    assert.equal(result.ok, true, JSON.stringify(result))
    return true
  }
  while (serve());
  const moves = 5_000
  let requests = 0
  let maxProjectedEntries = 0
  const started = performance.now()
  for (let move = 1; move <= moves; move += 1) {
    const window = table.getSnapshot().state.accessState.window
    const before = table.getSnapshot().state.requestRevision
    const moved = table.dispatch({ type: 'set-access', accessState: { kind: 'window', window: { ...window, start: move * viewport, size: viewport } } })
    assert.equal(moved.ok, true)
    while (serve()) requests += 1
    assert.equal(table.getSnapshot().state.requestRevision, before + 1, 'A move asks once and its response asks for nothing more.')
    maxProjectedEntries = Math.max(maxProjectedEntries, table.getProjection().rows.length)
  }
  const elapsed = performance.now() - started
  assert.ok(maxProjectedEntries <= viewport + 3, `Projected ${maxProjectedEntries} entries for a ${viewport} row window.`)
  table.dispose()
  return {
    sourceRows: total,
    viewport,
    moves,
    requests,
    maxProjectedEntries,
    timingsMs: { total: round(elapsed), perMove: round(elapsed / moves) },
    status: 'passed',
  }
}

/**
 * Host-driven cell statuses at their ceiling: one write copies the row index and one row's entry map,
 * a projection frame reads each visible cell once (a row lookup, then a column lookup, and neither
 * while the map is empty), and the retained heap is the map itself.
 */
function measureCellStatuses() {
  const ceiling = 1_024
  const visibleRows = 60
  const visibleColumns = 30
  const columns = Array.from({ length: visibleColumns }, (_, index) => ({ id: `c${index}` }))
  const table = createDataTable({
    columns,
    limits: { maxCellStatuses: ceiling },
    initialValues: { accessState: { kind: 'page', page: 1, itemsPerPage: 100, visibleRowCount: null, pagination: null } },
  })
  const rows = Array.from({ length: visibleRows }, (_, index) => ({ kind: 'leaf', id: `r${index}`, cells: Object.fromEntries(columns.map((column) => [column.id, index])) }))
  const answered = table.synchronizeView(createTabularViewResponse(table.getSnapshot().state.requestState.pendingRequest, { columns, rows }))
  assert.equal(answered.ok, true)
  const frame = (state) => {
    let shown = 0
    for (let row = 0; row < visibleRows; row += 1) {
      for (let column = 0; column < visibleColumns; column += 1) {
        if (getTabularCellDisplayState({ state }, { rowID: `r${row}`, columnID: `c${column}` }) !== null) shown += 1
      }
    }
    return shown
  }
  const frames = 2_000
  const timeFrames = (state) => {
    frame(state)
    const started = performance.now()
    let shown = 0
    for (let index = 0; index < frames; index += 1) shown = frame(state)
    return { shown, perFrameMicroseconds: round(((performance.now() - started) * 1_000) / frames) }
  }
  const emptyFrame = timeFrames(table.getSnapshot().state)
  assert.equal(emptyFrame.shown, 0)
  globalThis.gc()
  const heapBefore = process.memoryUsage().heapUsed
  // 1,024 statuses spread over 60 visible rows and 964 rows beyond the viewport.
  const cells = []
  for (let index = 0; index < ceiling; index += 1) {
    cells.push(index < 120 ? { rowID: `r${index % visibleRows}`, columnID: `c${Math.floor(index / visibleRows)}` } : { rowID: `later-${index}`, columnID: 'c0' })
  }
  const fillStarted = performance.now()
  for (const cell of cells) assert.equal(table.dispatch({ type: 'set-cell-status', cell, status: 'loading' }).ok, true)
  const fillMs = performance.now() - fillStarted
  globalThis.gc()
  const heapAfter = process.memoryUsage().heapUsed
  assert.equal(table.getSnapshot().state.cellStatuses.count, ceiling)
  const rejected = table.dispatch({ type: 'set-cell-status', cell: { rowID: 'beyond', columnID: 'c0' }, status: 'loading' })
  assert.equal(rejected.ok, false)
  assert.equal(rejected.error.code, 'cell-status-ceiling-exceeded')
  const populatedFrame = timeFrames(table.getSnapshot().state)
  assert.equal(populatedFrame.shown, 120)
  const writes = 2_000
  const writeStarted = performance.now()
  for (let index = 0; index < writes; index += 1) {
    const toggled = table.dispatch({ type: 'set-cell-status', cell: cells[index % ceiling], status: index % 2 === 0 ? 'error' : 'loading', error: index % 2 === 0 ? 'x' : undefined })
    assert.equal(toggled.ok, true)
  }
  const writeMs = performance.now() - writeStarted
  table.dispose()
  return {
    ceiling,
    visibleCells: visibleRows * visibleColumns,
    populatedRows: 1 + (ceiling - 120),
    emptyFrame,
    populatedFrame,
    retainedHeapBytes: Math.max(0, heapAfter - heapBefore),
    timingsMs: { fillToCeiling: round(fillMs), perWriteAtCeiling: round(writeMs / writes) },
    status: 'passed',
  }
}

/**
 * Per-request value commits at a ceiling: one request copies the record map and the row index, a frame
 * reads each visible cell (no lookup while nothing is committed), an answer copies the same, and an
 * optimistic overlay rebuilds only the rows that carry a pending optimistic cell, once per commits identity.
 */
function measureValueCommits() {
  const ceiling = 5_000
  const visibleRows = 60
  const visibleColumns = 30
  const rowCount = ceiling + visibleRows
  const columns = Array.from({ length: visibleColumns }, (_, index) => ({ id: `c${index}`, capabilities: ['edit'], commit: index === 1 ? 'optimistic' : 'pessimistic' }))
  const table = createDataTable({
    columns,
    limits: { maxCommitCells: ceiling },
    initialValues: { accessState: { kind: 'page', page: 1, itemsPerPage: rowCount, visibleRowCount: null, pagination: null } },
  })
  const rows = Array.from({ length: rowCount }, (_, index) => ({ kind: 'leaf', id: `r${index}`, cells: Object.fromEntries(columns.map((column) => [column.id, index])) }))
  assert.equal(table.synchronizeView(createTabularViewResponse(table.getSnapshot().state.requestState.pendingRequest, { columns, rows })).ok, true)
  const frame = (state) => {
    let shown = 0
    for (let row = 0; row < visibleRows; row += 1) {
      for (let column = 0; column < visibleColumns; column += 1) {
        if (getTabularCellDisplayState({ state }, { rowID: `r${row}`, columnID: `c${column}` }) !== null) shown += 1
      }
    }
    return shown
  }
  const frames = 2_000
  const timeFrames = (state) => {
    frame(state)
    const started = performance.now()
    let shown = 0
    for (let index = 0; index < frames; index += 1) shown = frame(state)
    return { shown, perFrameMicroseconds: round(((performance.now() - started) * 1_000) / frames) }
  }
  const emptyFrame = timeFrames(table.getSnapshot().state)
  assert.equal(emptyFrame.shown, 0)
  globalThis.gc()
  const heapBefore = process.memoryUsage().heapUsed
  const fillStarted = performance.now()
  for (let index = 0; index < ceiling; index += 1) {
    const issued = table.dispatch({ type: 'commit-values', changes: [{ cell: { rowID: `r${index}`, columnID: 'c0' }, value: 'next' }] })
    assert.equal(issued.ok, true)
  }
  const fillMs = performance.now() - fillStarted
  globalThis.gc()
  const heapAfter = process.memoryUsage().heapUsed
  assert.equal(table.getSnapshot().state.commitCellCount, ceiling)
  const rejected = table.dispatch({ type: 'commit-values', changes: [{ cell: { rowID: `r${ceiling}`, columnID: 'c0' }, value: 'next' }] })
  assert.equal(rejected.ok, false)
  assert.equal(rejected.error.code, 'commit-ceiling-exceeded')
  const populatedFrame = timeFrames(table.getSnapshot().state)
  assert.equal(populatedFrame.shown, visibleRows)
  const answerStarted = performance.now()
  const answers = 1_000
  for (let index = 1; index <= answers; index += 1) assert.equal(table.dispatch({ type: 'resolve-value-commit', requestID: index }).ok, true)
  const answerMs = performance.now() - answerStarted
  // Release the ceiling, then hold optimistic cells: the overlay is built once per commits identity.
  for (let index = answers + 1; index <= ceiling; index += 1) table.dispatch({ type: 'resolve-value-commit', requestID: index })
  const optimisticRows = 200
  for (let index = 0; index < optimisticRows; index += 1) {
    assert.equal(table.dispatch({ type: 'commit-values', changes: [{ cell: { rowID: `r${index}`, columnID: 'c1' }, value: 'optimistic' }] }).ok, true)
  }
  const overlayStarted = performance.now()
  const overlaid = table.getProjection().rows
  const overlayMs = performance.now() - overlayStarted
  assert.equal(table.getProjection().rows, overlaid)
  table.dispose()
  return {
    ceiling,
    rowsWithCommits: ceiling,
    emptyFrame,
    populatedFrame,
    retainedHeapBytes: Math.max(0, heapAfter - heapBefore),
    timingsMs: { fillToCeiling: round(fillMs), perRequestNearCeiling: round(fillMs / ceiling), perAnswerNearCeiling: round(answerMs / answers), overlayOf200Rows: round(overlayMs) },
    status: 'passed',
  }
}

/**
 * A local catalog through the built-in policies, as a table that owns its rows queries it: a Korean search typed
 * one key at a time (composing syllables, then a second term), an initial-consonant search, and one sort per
 * column kind. Each sort counts its comparator calls and matches a pairwise reference order: a repeating column
 * compares its distinct values, a mostly distinct one compares record pairs. Each search matches the predicate
 * applied record by record.
 */
function measureBuiltinPolicies() {
  const recordCount = 20_000
  let state = 0x5EC711E
  const random = () => {
    state = (state + 0x6D2B79F5) | 0
    let value = Math.imul(state ^ (state >>> 15), 1 | state)
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296
  }
  const pick = (list) => list[Math.floor(random() * list.length)]
  const syllables = [...'가나다라마바사아자차카타파하한국문학역사과학철학예술사회기술언어서울부산미래우리세계시간바다하늘사랑']
  const word = () => Array.from({ length: 2 + Math.floor(random() * 3) }, () => pick(syllables)).join('')
  const categories = ['총류', '철학', '종교', '사회과학', '자연과학', '기술과학', '예술', '언어', '문학', '역사']
  const records = Array.from({ length: recordCount }, (_, index) => Object.freeze({
    id: `book-${index}`,
    cells: Object.freeze({
      title: `${word()} ${word()}${random() < 0.3 ? ` Data ${Math.floor(random() * 100)}` : ''}`,
      author: `${pick([...'김이박최정강조윤장임'])}${pick(syllables)}${pick(syllables)}`,
      category: pick(categories),
      dueDate: random() < 0.2 ? null : `2026-${String(1 + Math.floor(random() * 12)).padStart(2, '0')}-${String(1 + Math.floor(random() * 28)).padStart(2, '0')}`,
      loanCount: Math.floor(random() * 5_000),
    }),
  }))
  const builtins = createTabularComparators()
  const predicates = createTabularPredicates()
  let comparatorCalls = 0
  const comparators = Object.fromEntries(Object.entries(builtins).map(([key, compare]) => [key, (left, right, descriptor) => {
    comparatorCalls += 1
    return compare(left, right, descriptor)
  }]))
  const getValue = (record, columnID) => Object.hasOwn(record.cells, columnID) ? record.cells[columnID] ?? null : null
  const source = createClientTabularSource({
    records,
    columnSchema: { revision: 0, columns: ['title', 'author', 'category', 'dueDate', 'loanCount'].map((id) => ({ id })), headers: [] },
    getRowID: (record) => record.id,
    getValue,
    cellMaterialization: 'access-range',
    policies: { comparators, predicates },
  })
  let queryRevision = 0
  const resolve = (query, itemsPerPage = 20) => {
    queryRevision += 1
    const result = resolveClientTabularRequest(source, {
      protocolVersion: 1, requestID: queryRevision, sourceGeneration: 0, queryRevision, expansionRevision: 0, columnSchemaRevision: 0,
      query: { sort: [], filters: [], groups: [], aggregates: [], pivots: [], ...query }, expansion: [],
      access: { kind: 'page', page: 1, itemsPerPage, cursor: null },
    })
    assert.equal(result.ok, true, JSON.stringify(result))
    return result.value
  }
  const search = (text) => Object.freeze({ id: 'search', scope: 'global', predicate: 'search', value: Object.freeze({ text, columnIDs: Object.freeze(['title', 'author']) }) })
  const typeSearch = (keystrokes) => {
    let elapsed = 0
    const matching = []
    for (const text of keystrokes) {
      const filter = search(text)
      const started = performance.now()
      const view = resolve({ filters: [filter] })
      elapsed += performance.now() - started
      const expected = records.reduce((total, record) => total + (predicates.search(record, filter, getValue) ? 1 : 0), 0)
      assert.equal(view.matchingLeafCount.value, expected, `search ${text}`)
      matching.push(expected)
    }
    return { keystrokes: keystrokes.length, matching, timingsMs: { total: round(elapsed), perKeystroke: round(elapsed / keystrokes.length) } }
  }
  const composing = typeSearch(['ㅎ', '하', '한', '한ㄱ', '한구', '한국', '한국 ', '한국 ㅁ', '한국 무', '한국 문', '한국 문ㅎ', '한국 문하', '한국 문학'])
  const initials = typeSearch(['ㅎ', 'ㅎㄱ', 'ㅎㄱㅁ', 'ㅎㄱㅁㅎ'])
  const sorts = []
  for (const [columnID, comparator, direction] of [['category', 'text', 'ascending'], ['dueDate', 'date', 'descending'], ['loanCount', 'number', 'descending'], ['title', 'text', 'ascending']]) {
    comparatorCalls = 0
    const started = performance.now()
    const view = resolve({ sort: [{ id: columnID, columnID, direction, comparator }] }, recordCount)
    const elapsed = performance.now() - started
    const calls = comparatorCalls
    // Nulls last whatever the direction, then the comparator, then input order, comparing record pairs.
    let pairwiseCalls = 0
    const expected = records.map((record, index) => ({ value: getValue(record, columnID), index, id: record.id })).sort((left, right) => {
      const leftNull = left.value === null
      if (leftNull !== (right.value === null)) return leftNull ? 1 : -1
      if (!leftNull) pairwiseCalls += 1
      const compared = leftNull ? 0 : builtins[comparator](left.value, right.value)
      return (direction === 'ascending' ? compared : -compared) || left.index - right.index
    }).map((entry) => entry.id)
    assert.deepEqual(view.rows.map((row) => row.id), expected, `sort ${columnID}`)
    const distinctValues = new Set(records.map((record) => getValue(record, columnID)).filter((value) => value !== null)).size
    // A column whose values repeat sorts its u distinct values once and checks u - 1 neighbors.
    if (distinctValues * 2 <= recordCount) {
      const bound = distinctValues * (Math.ceil(Math.log2(distinctValues)) + 2)
      assert.ok(calls <= bound, `${columnID} sort made ${calls} comparator calls over ${distinctValues} distinct values`)
    }
    sorts.push({ columnID, comparator, distinctValues, comparatorCalls: calls, pairwiseComparatorCalls: pairwiseCalls, timingsMs: { sortAndReadAllRows: round(elapsed) } })
  }
  return { recordCount, search: { composing, initials }, sorts, status: 'passed' }
}

/**
 * Interchange at its ceilings. Export streams 100,000 rows by 50 columns in chunks of 500 through the resolver and keeps
 * one chunk, so its heap peak is compared with holding every exported row. Paste reads, maps and commits a
 * 1,000,000-cell matrix as one request and fails whole one cell over the commit ceiling. The range part measures
 * what a frame pays (a constant-time `contains` per rendered cell) and what a copy pays (read and serialize the range).
 */
async function measureInterchange() {
  const columnCount = 50
  const columns = Array.from({ length: columnCount }, (_, index) => ({ id: `c${index}`, label: `Column ${index}`, capabilities: ['edit'] }))
  const heap = () => process.memoryUsage().heapUsed
  const collect = () => { globalThis.gc(); return heap() }

  // Export: 100,000 x 50 through a window resolver.
  const exportRows = 100_000
  const records = Array.from({ length: exportRows }, (_, row) => ({ id: `r${row}`, values: Array.from({ length: columnCount }, (_, column) => (column % 3 === 0 ? `text ${row}:${column}` : row * column)) }))
  const source = createClientTabularSource({
    records,
    columnSchema: { revision: 0, columns, headers: [] },
    getRowID: (record) => record.id,
    getValue: (record, columnID) => record.values[Number(columnID.slice(1))],
  })
  let resolverCalls = 0
  const resolve = (request) => {
    resolverCalls += 1
    const result = resolveClientTabularRequest(source, request)
    assert.equal(result.ok, true)
    return result.value
  }
  const table = createDataTable({ columns, windowBlockSize: 100, initialValues: { accessState: { kind: 'window', window: { revision: 0, requestGeneration: 0, start: 0, size: 100, total: null, pending: null } } } })
  assert.equal(table.synchronizeView(resolve(table.getSnapshot().state.requestState.pendingRequest)).ok, true)
  resolverCalls = 0
  const exportScenario = async (name, adapterFor, chunkSize) => {
    const baseline = collect()
    let peak = 0
    let writes = 0
    let rowsWritten = 0
    let characters = 0
    const sample = () => { writes += 1; if (writes % 40 === 0) peak = Math.max(peak, collect() - baseline) }
    const adapter = adapterFor((characterCount) => { characters += characterCount }, sample, (count) => { rowsWritten += count })
    resolverCalls = 0
    const started = performance.now()
    const result = await exportTabular(table, adapter, { scope: 'all-matching', chunkSize, resolve })
    const totalMs = performance.now() - started
    assert.equal(result.ok, true, JSON.stringify(result))
    assert.equal(rowsWritten, exportRows)
    return {
      name,
      rows: exportRows,
      columns: columnCount,
      chunkSize,
      resolverCalls,
      writes,
      characters,
      peakHeapGrowthBytesAfterGc: peak,
      timingsMs: { total: round(totalMs), perChunk: round(totalMs / writes) },
    }
  }
  const counting = await exportScenario('rows-only adapter', (_characters, sample, rowCount) => ({
    begin() {},
    write(rows) { rowCount(rows.length); sample() },
    end() { return null },
  }), 500)
  const csv = await exportScenario('csv adapter with a sink', (count, sample, rowCount) => {
    let pending = 0
    const adapter = createTabularCSVExportAdapter({ sink: (text) => { count(text.length); pending += 1; sample() } })
    const write = adapter.write.bind(adapter)
    return { ...adapter, begin: adapter.begin.bind(adapter), write: async (rows) => { rowCount(rows.length); await write(rows) } }
  }, 500)
  // What holding every row would cost, for scale.
  const retainBaseline = collect()
  const held = []
  await exportTabular(table, { begin() {}, write(rows) { held.push(...rows) }, end() { return null } }, { scope: 'all-matching', chunkSize: 500, resolve })
  const retainedAllBytes = collect() - retainBaseline
  assert.equal(held.length, exportRows)
  held.length = 0
  table.dispose()

  // Paste: 20,000 x 50 = 1,000,000 cells, read, mapped and committed as one request.
  const pasteRows = 20_000
  const pasteCells = pasteRows * columnCount
  const gridRows = Array.from({ length: pasteRows }, (_, row) => ({ kind: 'leaf', id: `r${row}`, cells: Object.fromEntries(columns.map((column, index) => [column.id, row + index])) }))
  const makeGrid = (limits) => {
    const grid = createDataGrid({
      columns,
      cellSelection: true,
      limits,
      initialValues: { accessState: { kind: 'page', page: 1, itemsPerPage: pasteRows, visibleRowCount: null, pagination: null } },
    })
    const synchronized = grid.synchronizeView(createTabularViewResponse(grid.getSnapshot().tabular.state.requestState.pendingRequest, { columns, rows: gridRows }))
    assert.equal(synchronized.ok, true, JSON.stringify(synchronized))
    return grid
  }
  const matrix = Array.from({ length: pasteRows }, (_, row) => Array.from({ length: columnCount }, (_, column) => `v${row}:${column}`))
  const text = serializeTabularTSV(matrix)
  const gridStarted = performance.now()
  const grid = makeGrid({ maxProjectedCells: 2_000_000 })
  const gridMs = performance.now() - gridStarted
  const pasteBefore = collect()
  const parseStarted = performance.now()
  const parsed = parseTabularTSV(text, { maxCells: 1_000_000 })
  const parseMs = performance.now() - parseStarted
  assert.equal(parsed.ok, true)
  assert.equal(parsed.value.length, pasteRows)
  const projection = grid.getProjection()
  const mapStarted = performance.now()
  const mapped = mapPasteRange({ rowID: 'r0', columnID: 'c0' }, parsed.value, { projection })
  const mapMs = performance.now() - mapStarted
  assert.equal(mapped.ok, true)
  assert.equal(mapped.value.changes.length, pasteCells)
  const commitStarted = performance.now()
  const committed = grid.dispatch({ type: 'commit-values', changes: mapped.value.changes })
  const commitMs = performance.now() - commitStarted
  assert.equal(committed.ok, true, JSON.stringify(committed))
  assert.equal(committed.value.commands.filter((command) => command.type === 'request-value-commit').length, 1)
  assert.equal(grid.getSnapshot().tabular.state.commitCellCount, pasteCells)
  const pasteRetainedBytes = collect() - pasteBefore
  // One more matrix than the commit ceiling allows fails whole, and no commit is recorded.
  const small = makeGrid({ maxProjectedCells: 2_000_000, maxCommitCells: pasteCells - 1 })
  const failStarted = performance.now()
  const refused = small.dispatch({ type: 'commit-values', changes: mapped.value.changes })
  const failMs = performance.now() - failStarted
  assert.equal(refused.ok, false)
  assert.equal(refused.error.code, 'commit-ceiling-exceeded')
  assert.equal(small.getSnapshot().tabular.state.commitCellCount, 0)
  small.dispose()
  grid.dispose()
  const paste = {
    cells: pasteCells,
    textCharacters: text.length,
    gridConstructionMs: round(gridMs),
    timingsMs: { parse: round(parseMs), map: round(mapMs), commitRequest: round(commitMs), wholeFailureAtCeiling: round(failMs) },
    retainedHeapBytesWithOnePendingRequest: pasteRetainedBytes,
    status: 'passed',
  }

  // Range: what a frame pays and what a copy pays, on a grid whose range covers the 1,000,000 cells.
  const range = makeGrid({ maxProjectedCells: 2_000_000 })
  assert.equal(range.dispatch({ type: 'focus-cell', cell: { rowID: 'r0', columnID: 'c0' } }).ok, true)
  const setStarted = performance.now()
  assert.equal(range.dispatch({ type: 'set-cell-range', range: { anchor: { rowID: 'r0', columnID: 'c0' }, focus: { rowID: `r${pasteRows - 1}`, columnID: `c${columnCount - 1}` } } }).ok, true)
  const setMs = performance.now() - setStarted
  const extendStarted = performance.now()
  const extensions = 200
  for (let index = 0; index < extensions; index += 1) assert.equal(range.dispatch({ type: 'extend-cell-range', direction: index % 2 === 0 ? 'up' : 'down' }).ok, true)
  const extendMs = performance.now() - extendStarted
  const rangeProjection = range.getProjection()
  const visibleRows = 60
  const visibleColumns = 30
  const frames = 2_000
  const visible = []
  for (let row = 0; row < visibleRows; row += 1) for (let column = 0; column < visibleColumns; column += 1) visible.push({ rowID: `r${row}`, columnID: `c${column}` })
  let inside = 0
  for (let frame = 0; frame < 50; frame += 1) for (const cell of visible) if (rangeProjection.cellRange.contains(cell)) inside += 1
  const frameStarted = performance.now()
  for (let frame = 0; frame < frames; frame += 1) { inside = 0; for (const cell of visible) if (rangeProjection.cellRange.contains(cell)) inside += 1 }
  const frameMicroseconds = ((performance.now() - frameStarted) * 1_000) / frames
  assert.equal(inside, visibleRows * visibleColumns)
  const memoStarted = performance.now()
  for (let index = 0; index < 10_000; index += 1) assert.equal(range.getProjection().cellRange, rangeProjection.cellRange)
  const memoMicroseconds = ((performance.now() - memoStarted) * 1_000) / 10_000
  const readStarted = performance.now()
  const read = getTabularRangeValues(range.getProjection())
  const readMs = performance.now() - readStarted
  assert.equal(read.ok, true)
  assert.equal(read.value.values.length * read.value.columnIDs.length >= pasteCells - columnCount, true)
  const serializeStarted = performance.now()
  const copied = serializeTabularTSV(read.value.values)
  const serializeMs = performance.now() - serializeStarted
  range.dispose()
  return {
    export: { scenarios: [counting, csv], retainedAllRowsBytes: retainedAllBytes },
    paste,
    range: {
      rangeCells: pasteCells,
      renderedCells: visibleRows * visibleColumns,
      timingsMs: { setRangeOverAllCells: round(setMs), perExtend: round(extendMs / extensions), readAllCells: round(readMs), serializeAllCells: round(serializeMs) },
      perFrameMicroseconds: { containsOverRenderedCells: round(frameMicroseconds), projectionLookupWhileUnchanged: round(memoMicroseconds) },
      copiedCharacters: copied.length,
      status: 'passed',
    },
  }
}

function measureVirtualReconciliation() {
  const evidence = []
  for (const rowCount of [1_000, 10_000, 100_000]) {
    const ids = Array.from({ length: rowCount }, (_, index) => `virtual-${index}`)
    const scenarios = [
      { name: 'reverse', target: [...ids].reverse() },
      { name: 'rotation', target: [...ids.slice(Math.floor(rowCount / 3)), ...ids.slice(0, Math.floor(rowCount / 3))] },
      { name: 'large-filter', target: ids.filter((_id, index) => index % 3 === 0) },
      { name: 'mixed', target: ['virtual-new-a', ...ids.slice(8).reverse(), 'virtual-new-b'] },
    ]
    const scenarioEvidence = []
    for (const scenario of scenarios) {
      let extentCalls = 0
      const adapter = createDataTableVirtualAdapter({
        projection: virtualTableProjection(ids),
        rowExtents: { kind: 'by-id', getExtent: () => { extentCalls += 1; return { kind: 'estimated', value: 24 } } },
        crossExtent: 320,
      })
      const beforeCalls = extentCalls
      globalThis.gc()
      const beforeHeap = process.memoryUsage().heapUsed
      const started = performance.now()
      const reconciled = reconcileDataTableVirtualAdapter(adapter, adapter.state, virtualTableProjection(scenario.target, 2))
      const completed = performance.now()
      assert.equal(reconciled.ok, true)
      globalThis.gc()
      const afterHeap = process.memoryUsage().heapUsed
      scenarioEvidence.push({
        name: scenario.name,
        durationMs: round(completed - started),
        mutationCount: reconciled.value.mutations.length,
        extentCallbackCount: extentCalls - beforeCalls,
        retainedHeapDeltaBytes: Math.max(0, afterHeap - beforeHeap),
      })
    }
    evidence.push({ rowCount, scenarios: scenarioEvidence })
  }
  return evidence
}

// A grid of 100,000 rows by 300 columns (2 start pins, 1 end pin) with variable row heights, merged cells,
// open details and a gap: what the adapter retains, and what one scroll frame plans and costs.
function measureVirtualWindowing() {
  const rowCount = 100_000
  const centerCount = 297
  const columns = { start: ['c0', 'c1'], center: Array.from({ length: centerCount }, (_, index) => `c${index + 2}`), end: ['c299'] }
  const all = [...columns.start, ...columns.center, ...columns.end]
  const entries = []
  for (let index = 0; index < rowCount; index += 1) {
    const id = `r${index}`
    entries.push({ row: { kind: 'leaf', id, cells: {} }, rowID: id, parentRowID: null, depth: 0, cells: [] })
    if (index % 500 === 7) entries.push({ row: { kind: 'detail', parentRowID: id }, rowID: `detail:${id}`, parentRowID: id, depth: 0, cells: [] })
  }
  // The access planner reads the projected entries themselves, not the profile rows that wrap them.
  const rowEntries = entries.map((entry) => entry.row)
  // One merged cell every 250 rows: two rows by two columns.
  const cells = new Map()
  for (let index = 0; index + 1 < rowCount; index += 250) {
    for (let rowOffset = 0; rowOffset < 2; rowOffset += 1) {
      const byColumn = new Map()
      for (let columnOffset = 0; columnOffset < 2; columnOffset += 1) {
        byColumn.set(all[10 + columnOffset], { owner: { rowID: `r${index}`, columnID: all[10] }, rows: 2, columns: 2 })
      }
      cells.set(`r${index + rowOffset}`, byColumn)
    }
  }
  const projection = {
    generation: 1, rows: entries, columns,
    spans: { count: cells.size, cells, diagnostics: [], diagnosticCount: 0 },
    spanSemantics: 'visual', cursor: { current: null, preferredColumnID: null }, edit: { kind: 'navigation' },
    rowSelection: { kind: 'explicit-rows', rowIDs: [] }, expansion: { expandedRowIDs: [] },
  }
  globalThis.gc()
  const heapBefore = process.memoryUsage().heapUsed
  const created = performance.now()
  const adapter = createDataGridVirtualAdapter({
    projection,
    rowExtents: { kind: 'entries', row: { kind: 'estimated', value: 40 }, detail: { kind: 'estimated', value: 120 } },
    columnExtents: { kind: 'by-id', getExtent: (id) => ({ kind: 'exact', value: id === 'c0' ? 160 : 90 + (Number(id.slice(1)) % 7) * 10 }) },
  })
  const createMs = performance.now() - created
  globalThis.gc()
  const retainedHeapBytes = Math.max(0, process.memoryUsage().heapUsed - heapBefore)
  const viewportHeight = 800
  const viewportWidth = 1_600
  const frames = 1_000
  let maxRows = 0
  let maxColumns = 0
  const started = performance.now()
  for (let frame = 0; frame < frames; frame += 1) {
    const y = Math.floor((frame / frames) * (adapter.state.rows.extents.totalExtent - viewportHeight))
    const x = Math.floor((frame / frames) * (adapter.state.columns.extents.totalExtent - viewportWidth))
    const rowPlan = adapter.rowStrategy.tryQuery(adapter.state.rows, { viewport: { x: 0, y, width: viewportWidth, height: viewportHeight }, overscan: 240 })
    const columnPlan = adapter.columnStrategy.tryQuery(adapter.state.columns, { viewport: { x, y: 0, width: viewportWidth, height: 1 }, overscan: 180 })
    assert.equal(rowPlan.ok && columnPlan.ok, true)
    const window = planTabularVirtualWindow(adapter, projection, { rows: rowPlan.value, columns: columnPlan.value, layouts: adapter.state, retain: ['r3', 'r90000'] })
    const access = planTabularVirtualAccess(adapter, rowEntries, rowPlan.value, { blockSize: 100 })
    assert.ok(access !== null)
    maxRows = Math.max(maxRows, window.rows.length)
    maxColumns = Math.max(maxColumns, window.columns.end - window.columns.start)
  }
  const frameMs = (performance.now() - started) / frames
  assert.ok(maxRows <= 60 && maxColumns <= 40, `A frame rendered ${maxRows} rows and ${maxColumns} center columns.`)
  return {
    rowCount, columnCount: all.length, projectedEntries: entries.length, mergedCells: cells.size / 2,
    viewport: { width: viewportWidth, height: viewportHeight }, frames,
    maxRenderedRows: maxRows, maxRenderedCenterColumns: maxColumns,
    retainedHeapBytes,
    timingsMs: { createAdapter: round(createMs), planFrameMean: round(frameMs) },
    status: 'passed',
  }
}

function virtualTableProjection(ids, generation = 1) {
  return {
    generation,
    rows: ids.map((id) => ({ kind: 'leaf', id, cells: { value: id } })),
    columns: { start: [], center: ['value'], end: [] },
    rowSelection: { kind: 'explicit-rows', rowIDs: [] },
    expansion: [],
  }
}

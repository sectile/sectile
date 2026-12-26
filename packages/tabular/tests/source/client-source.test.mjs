import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createClientTabularSource,
  resolveClientTabularRequest,
  synchronizeTabularView,
} from '../../.verification-dist/source/source.js'

const records = Object.freeze([
  Object.freeze({ id: 'r1', name: 'Beta', team: 'A', score: 2, active: true }),
  Object.freeze({ id: 'r2', name: 'Alpha', team: 'B', score: 2, active: true }),
  Object.freeze({ id: 'r3', name: 'Gamma', team: 'A', score: 1, active: false }),
  Object.freeze({ id: 'r4', name: 'Delta', team: 'A', score: 2, active: true }),
])
const columnSchema = Object.freeze({
  revision: 0,
  columns: Object.freeze([
    Object.freeze({ id: 'name' }),
    Object.freeze({ id: 'team' }),
    Object.freeze({ id: 'score' }),
    Object.freeze({ id: 'active' }),
  ]),
  headers: Object.freeze([]),
})

function request(overrides = {}) {
  return {
    protocolVersion: 1,
    requestID: 1,
    sourceGeneration: 0,
    queryRevision: 0,
    expansionRevision: 0,
    query: {
      sort: [], filters: [], groups: [], aggregates: [], pivots: [],
    },
    expansion: [],
    access: { kind: 'page', page: 1, itemsPerPage: 25 },
    columnSchemaRevision: 0,
    ...overrides,
  }
}

function source(sourceRecords = records) {
  return createClientTabularSource({
    records: sourceRecords,
    columnSchema,
    getRowID: (record) => record.id,
    getValue: (record, columnID) => record[columnID],
    policies: {
      predicates: {
        equals: (record, descriptor, getValue) => descriptor.scope === 'global'
          ? Object.values(record).includes(descriptor.value)
          : getValue(record, descriptor.columnID) === descriptor.value,
      },
      comparators: {
        value: (a, b) => a < b ? -1 : a > b ? 1 : 0,
      },
    },
  })
}

test('one immutable row window is retained per current projection while responses advance', () => {
  const client = source()
  const initial = request({ access: { kind: 'window', start: 0, count: 2 } })
  const first = resolveClientTabularRequest(client, initial).value
  const repeated = resolveClientTabularRequest(client, initial).value
  assert.equal(repeated.rows, first.rows)
  assert.equal(Object.isFrozen(repeated.rows), true)
  assert.ok(repeated.viewRevision > first.viewRevision)
  const nextWindow = resolveClientTabularRequest(client, { ...initial, access: { kind: 'window', start: 2, count: 2 } }).value
  assert.deepEqual(nextWindow.rows.map(row => row.id), ['r3', 'r4'])
  assert.deepEqual(first.rows.map(row => row.id), ['r1', 'r2'])
  const nextQuery = resolveClientTabularRequest(client, { ...initial, queryRevision: 1,
    query: { ...initial.query, sort: [{ id: 'names', columnID: 'name', comparator: 'value', direction: 'ascending' }] },
  }).value
  assert.deepEqual(nextQuery.rows.map(row => row.id), ['r2', 'r1'])
  assert.notEqual(nextQuery.rows, first.rows)
  assert.deepEqual(first.rows.map(row => row.id), ['r1', 'r2'])
})

test('range materialization reads only requested cells and reuses the last successful window', () => {
  const input = Array.from({ length: 5000 }, (_, i) => ({ id: String(i), i }))
  const schema = { revision: 0, columns: Array.from('abcdefgh', id => ({ id })), headers: [] }
  let ids = 0
  let reads = 0
  let failAt = -1
  const client = createClientTabularSource({
    records: input,
    columnSchema: schema,
    cellMaterialization: 'access-range',
    getRowID: row => { ids += 1; return row.id },
    getValue: row => {
      reads += 1
      if (row.i === failAt) throw new Error('cell unavailable')
      return row.i
    },
  })
  const page = request({ access: { kind: 'page', page: 1, itemsPerPage: 20 } })
  const first = client.resolve(page)
  assert.equal(first.ok, true)
  assert.deepEqual([ids, reads, first.value.rows.length], [5000, 160, 20])
  assert.equal(first.value.visibleRowCount.value, 5000)
  assert.equal(client.resolve(page).value.rows, first.value.rows)
  assert.equal(reads, 160)

  const late = request({ access: { kind: 'window', start: 4980, count: 20 } })
  const last = client.resolve(late)
  assert.equal(last.value.rows[0].id, '4980')
  assert.deepEqual([ids, reads], [5000, 320])
  const overlap = request({ access: { kind: 'window', start: 4979, count: 20 } })
  failAt = 4979
  assert.equal(client.resolve(overlap).error.code, 'source-policy-failed')
  assert.equal(client.resolve(late).value.rows, last.value.rows)
  failAt = -1
  const moved = client.resolve(overlap)
  assert.equal(moved.value.rows[1], last.value.rows[0])
  assert.equal(reads, 329)

  reads = 0
  assert.equal(client.resolve({ ...late, sourceGeneration: 1 }).ok, true)
  assert.deepEqual([ids, reads], [10000, 160])
  assert.equal(client.resolve({ ...late, sourceGeneration: 1, queryRevision: 1 }).ok, true)
  assert.deepEqual([ids, reads], [10000, 160], 'the same query needs no other answer')
})

test('range materialization preflights bounds and preserves eager error discovery', () => {
  let reads = 0
  const base = {
    records,
    columnSchema,
    getRowID: record => record.id,
    getValue: (record, column) => {
      reads += 1
      return record.id === 'r2' ? NaN : record[column]
    },
  }
  const first = request({ access: { kind: 'page', page: 1, itemsPerPage: 1 } })
  const eager = createClientTabularSource(base)
  assert.equal(eager.resolve(first).error.code, 'invalid-query-value')
  const client = createClientTabularSource({ ...base, cellMaterialization: 'access-range' })
  assert.equal(client.resolve(first).value.rows[0].id, 'r1')
  assert.equal(client.resolve({ ...first, access: { ...first.access, page: 2 } }).error.code, 'invalid-query-value')

  const duplicate = createClientTabularSource({
    ...base, records: [...records, records[0]], cellMaterialization: 'access-range',
  })
  reads = 0
  assert.equal(duplicate.resolve(first).error.code, 'duplicate-identity')
  const past = client.resolve({ ...first, access: { kind: 'window', start: 5, count: 1 } }).value
  assert.deepEqual([past.rows, past.visibleRowCount], [[], { kind: 'known', value: 4 }], 'a window past the end is told where the rows end')
  for (const [limits, code] of [
    [{ maxRows: 1 }, 'row-ceiling-exceeded'],
    [{ maxProjectedCells: 7 }, 'projected-cell-ceiling-exceeded'],
  ]) {
    const limited = createClientTabularSource({ ...base, cellMaterialization: 'access-range', limits })
    assert.equal(limited.resolve(request({ access: { kind: 'window', start: 0, count: 2 } })).error.code, code)
  }
  assert.equal(reads, 0)
})

test('leaf cells are frozen own data properties in column order, including keys Object.prototype holds', () => {
  // `__proto__`, `constructor` and `toString` name columns like any other key: no inherited setter runs.
  const ids = ['constructor', '__proto__', 'toString', ...Array.from({ length: 40 }, (_, index) => `c${index}`)]
  const record = Object.fromEntries([['id', 'r1'], ...ids.map((id, index) => [id, index])])
  for (const cellMaterialization of ['eager', 'access-range']) {
    const client = createClientTabularSource({
      records: [record],
      columnSchema: { revision: 0, columns: ids.map((id) => ({ id })), headers: [] },
      getRowID: (item) => item.id,
      getValue: (item, column) => item[column],
      cellMaterialization,
    })
    const { cells } = client.resolve(request()).value.rows[0]
    assert.equal(Object.getPrototypeOf(cells), Object.prototype)
    assert.equal(Object.isFrozen(cells), true)
    assert.deepEqual(Reflect.ownKeys(cells), ids)
    ids.forEach((id, index) => assert.deepEqual(Object.getOwnPropertyDescriptor(cells, id), {
      value: index, writable: false, enumerable: true, configurable: false,
    }))
  }
})

test('ISSUE-121: request getter failures stay typed and accepted fields are read once', () => {
  const stable = request()
  const accepted = resolveClientTabularRequest(source(), stable).value
  for (const key of Object.keys(stable)) {
    const unreadable = { ...stable }
    Object.defineProperty(unreadable, key, { get() { throw new Error('unreadable ' + key) } })
    assert.equal(resolveClientTabularRequest(source(), unreadable).ok, false, key)
    assert.equal(synchronizeTabularView(unreadable, accepted).ok, false, key)
  }
  for (const mode of ['resolve', 'synchronize']) {
    const reads = {}
    const captured = {}
    for (const [key, value] of Object.entries(stable)) Object.defineProperty(captured, key, { get() {
      reads[key] = (reads[key] ?? 0) + 1
      if (reads[key] > 1) throw new Error('reread ' + key)
      return value
    } })
    const result = mode === 'resolve'
      ? resolveClientTabularRequest(source(), captured)
      : synchronizeTabularView(captured, accepted)
    assert.equal(result.ok, true, mode)
    assert.equal(Object.values(reads).every((count) => count === 1), true)
  }
})

test('TAB-SRC-01: client pipeline filters, ordered stable-sorts, then slices access', () => {
  const result = resolveClientTabularRequest(source(), request({
    queryRevision: 1,
    query: {
      filters: [{ id: 'active', scope: 'column', columnID: 'active', predicate: 'equals', value: true }],
      sort: [
        { id: 'score', columnID: 'score', direction: 'descending', comparator: 'value' },
        { id: 'team', columnID: 'team', direction: 'ascending', comparator: 'value' },
      ],
      groups: [], aggregates: [], pivots: [],
    },
    access: { kind: 'window', start: 1, count: 2 },
  }))
  assert.equal(result.ok, true)
  assert.deepEqual(result.value.rows.map((row) => row.id), ['r4', 'r2'])
  assert.deepEqual(result.value.matchingLeafCount, { kind: 'known', value: 3 })
  assert.deepEqual(result.value.visibleRowCount, { kind: 'known', value: 3 })
  assert.deepEqual(result.value.access, { kind: 'window', start: 1, count: 2 })
})

test('TAB-SRC-02: client source revisions advance strictly per source generation', () => {
  const local = source()
  const first = resolveClientTabularRequest(local, request({ requestID: 1, sourceGeneration: 4 }))
  const second = resolveClientTabularRequest(local, request({ requestID: 2, sourceGeneration: 4 }))
  const independent = resolveClientTabularRequest(local, request({ requestID: 1, sourceGeneration: 5 }))
  assert.equal(first.ok && second.ok && independent.ok, true)
  assert.deepEqual([first.value.viewRevision, second.value.viewRevision, independent.value.viewRevision], [1, 2, 3])
})

test('ISSUE-135: client source rejects synchronous policy reentrancy without disturbing the current owner', () => {
  for (const site of ['rowID', 'value', 'predicate']) {
    const counters = { rowID: 0, value: 0, predicate: 0 }
    const activeQuery = site === 'predicate'
      ? {
          sort: [],
          filters: [{ id: 'all', scope: 'global', predicate: 'all', value: null }],
          groups: [], aggregates: [], pivots: [],
        }
      : { sort: [], filters: [], groups: [], aggregates: [], pivots: [] }
    let local
    let nested = null
    let armed = true
    const reenter = () => {
      if (!armed) return
      armed = false
      nested = resolveClientTabularRequest(local, request({
        requestID: 2,
        sourceGeneration: 1,
        queryRevision: site === 'predicate' ? 1 : 0,
        query: activeQuery,
      }))
    }
    local = createClientTabularSource({
      records: [{ id: 'a', value: 1 }],
      columnSchema: {
        revision: 0,
        columns: [{ id: 'value' }],
        headers: [],
      },
      getRowID(record) {
        counters.rowID += 1
        if (site === 'rowID') reenter()
        return record.id
      },
      getValue(record, columnID) {
        counters.value += 1
        if (site === 'value') reenter()
        return record[columnID]
      },
      policies: {
        predicates: {
          all() {
            counters.predicate += 1
            if (site === 'predicate') reenter()
            return true
          },
        },
      },
    })

    const outer = resolveClientTabularRequest(local, request({
      requestID: 1,
      queryRevision: site === 'predicate' ? 1 : 0,
      query: activeQuery,
    }))
    assert.equal(outer.ok, true, site)
    assert.equal(outer.value.viewRevision, 1, site)
    assert.equal(nested?.ok, false, site)
    assert.equal(nested?.error.code, 'source-policy-failed', site)

    const afterOuter = { ...counters }
    const warm = resolveClientTabularRequest(local, request({
      requestID: 3,
      queryRevision: site === 'predicate' ? 1 : 0,
      query: activeQuery,
    }))
    assert.equal(warm.ok, true, site)
    assert.equal(warm.value.viewRevision, 2, site)
    assert.deepEqual(counters, afterOuter, site)

    const next = resolveClientTabularRequest(local, request({
      requestID: 4,
      sourceGeneration: 1,
      queryRevision: site === 'predicate' ? 1 : 0,
      query: activeQuery,
    }))
    assert.equal(next.ok, true, site)
    assert.equal(next.value.viewRevision, 3, site)
  }
})

test('TAB-SRC-13: tables that share a source are each answered for their own query, whatever revisions they count', () => {
  const local = source()
  const queryOf = (value) => ({ sort: [], filters: [{ id: 'team', columnID: 'team', scope: 'column', predicate: 'equals', value }], groups: [], aggregates: [], pivots: [] })
  const ask = (value, sourceGeneration) => resolveClientTabularRequest(local, request({ query: queryOf(value), queryRevision: 1, sourceGeneration })).value.rows.map((row) => row.id)
  assert.deepEqual(ask('A', 3), ['r1', 'r3', 'r4'])
  assert.deepEqual(ask('B', 3), ['r2'])
  assert.deepEqual(ask('A', 0), ['r1', 'r3', 'r4'], 'a table that began later counts from zero')
})

test('TAB-SRC-15: the answer of a client source tells which rows it holds and still travels without that', () => {
  const answer = resolveClientTabularRequest(source(), request({ access: { kind: 'page', page: 1, itemsPerPage: 2 } })).value
  assert.deepEqual(['r1', 'r4', 'r9'].map(answer.hasRow), [true, true, false])
  assert.deepEqual(structuredClone(answer), JSON.parse(JSON.stringify(answer)))
  const { hasRow } = resolveClientTabularRequest(source(), request()).value
  assert.notEqual(hasRow, answer.hasRow, 'other records are asked by another function')
})

test('ISSUE-073: source request and response validation reject unsafe page starts while accepting the last safe boundary', () => {
  const itemsPerPage = 2
  const lastSafePage = Math.floor(Number.MAX_SAFE_INTEGER / itemsPerPage) + 1
  const unsafePage = lastSafePage + 1
  const unsafeRequest = request({ access: { kind: 'page', page: unsafePage, itemsPerPage } })
  const invalid = resolveClientTabularRequest(source(), unsafeRequest)
  assert.equal(invalid.ok, false)
  assert.equal(invalid.error.code, 'response-envelope-mismatch')

  const base = resolveClientTabularRequest(source(), request())
  assert.equal(base.ok, true)
  const rejectedResponse = synchronizeTabularView(unsafeRequest, {
    ...base.value,
    access: unsafeRequest.access,
  })
  assert.equal(rejectedResponse.ok, false)
  assert.equal(rejectedResponse.error.code, 'response-envelope-mismatch')

  const boundaryRequest = request({ access: { kind: 'page', page: lastSafePage, itemsPerPage } })
  const start = (lastSafePage - 1) * itemsPerPage
  assert.equal(start, Number.MAX_SAFE_INTEGER - 1)
  const acceptedResponse = synchronizeTabularView(boundaryRequest, {
    ...base.value,
    access: boundaryRequest.access,
    rows: [],
    matchingLeafCount: { kind: 'known', value: start },
    visibleRowCount: { kind: 'known', value: start },
  })
  assert.equal(acceptedResponse.ok, true)
  assert.equal(acceptedResponse.value.rows.length, 0)
})

test('TAB-SRC-03: response synchronization rejects stale or mismatched envelopes atomically', () => {
  const active = request({ requestID: 7, sourceGeneration: 2 })
  const response = resolveClientTabularRequest(source(), active)
  assert.equal(response.ok, true)
  const accepted = synchronizeTabularView(active, response.value)
  assert.equal(accepted.ok, true)

  const duplicate = synchronizeTabularView(active, response.value, accepted.value)
  assert.equal(duplicate.ok, false)
  assert.equal(duplicate.error.code, 'stale-view-revision')

  const wrongRequest = synchronizeTabularView({ ...active, requestID: 8 }, response.value, accepted.value)
  assert.equal(wrongRequest.ok, false)
  assert.equal(wrongRequest.error.code, 'response-envelope-mismatch')
  assert.equal(accepted.value.viewRevision, 1)
})

test('TAB-SRC-04: a page and a window may leave their totals unknown', () => {
  const pageRequest = request()
  const base = resolveClientTabularRequest(source(), pageRequest)
  assert.equal(base.ok, true)
  const unknownPage = synchronizeTabularView(pageRequest, {
    ...base.value,
    visibleRowCount: { kind: 'unknown' },
  })
  // What an earlier page told may still hold, which only the table knows.
  assert.deepEqual([unknownPage.ok, unknownPage.value.visibleRowCount], [true, { kind: 'unknown' }])

  const windowRequest = request({ access: { kind: 'window', start: 0, count: 2 } })
  const windowResponse = resolveClientTabularRequest(source(), windowRequest)
  assert.equal(windowResponse.ok, true)
  const unknownWindow = synchronizeTabularView(windowRequest, {
    ...windowResponse.value,
    matchingLeafCount: { kind: 'unknown' },
    visibleRowCount: { kind: 'unknown' },
  })
  assert.equal(unknownWindow.ok, true)
  // Without a length, too, an answer holds no more rows than the window asked for.
  const more = resolveClientTabularRequest(source(), request({ access: { kind: 'window', start: 0, count: 3 } })).value
  assert.equal(synchronizeTabularView(windowRequest, { ...unknownWindow.value, ...windowResponse.value, rows: more.rows,
    matchingLeafCount: { kind: 'unknown' }, visibleRowCount: { kind: 'unknown' } }).error?.code, 'response-envelope-mismatch')
})

test('TAB-SRC-05: identity, policy, scan, and wire failures are typed and failure-atomic', () => {
  const duplicate = resolveClientTabularRequest(source([
    { id: 'same', name: 'a', team: 'a', score: 1, active: true },
    { id: 'same', name: 'b', team: 'b', score: 2, active: true },
  ]), request())
  assert.equal(duplicate.ok, false)
  assert.equal(duplicate.error.code, 'duplicate-identity')

  const missing = resolveClientTabularRequest(source(), request({
    query: {
      sort: [{ id: 's', columnID: 'name', direction: 'ascending', comparator: 'missing' }],
      filters: [], groups: [], aggregates: [], pivots: [],
    },
  }))
  assert.equal(missing.ok, false)
  assert.equal(missing.error.code, 'missing-policy-key')

  const throwing = resolveClientTabularRequest({ resolve: () => { throw new Error('transport escaped') } }, request())
  assert.equal(throwing.ok, false)
  assert.equal(throwing.error.code, 'source-policy-failed')

  assert.throws(() => createClientTabularSource({
    records,
    columnSchema,
    getRowID: (record) => record.id,
    getValue: (record, columnID) => record[columnID],
    limits: { maxScanRecords: 2 },
  }), (error) => error.code === 'scan-record-ceiling-exceeded')
})

test('ISSUE-075: client policy dispatch resolves only own registry entries', () => {
  const createPolicySource = (policies) => createClientTabularSource({
    records,
    columnSchema,
    getRowID: (record) => record.id,
    getValue: (record, columnID) => record[columnID],
    policies,
  })
  const emptyQuery = () => ({ sort: [], filters: [], groups: [], aggregates: [], pivots: [] })
  const expectMissing = (policies, query) => {
    const result = resolveClientTabularRequest(createPolicySource(policies), request({ queryRevision: 1, query }))
    assert.equal(result.ok, false)
    assert.equal(result.error.code, 'missing-policy-key')
  }
  const groupingPolicy = (label, _descriptor, { depth }) => ({ groupID: `group:${depth}:${label}`, label })
  const aggregationPolicy = (items, descriptor, getValue) => items.reduce(
    (total, record) => total + Number(getValue(record, descriptor.columnID)),
    0,
  )

  for (const policy of ['toString', 'constructor', 'valueOf']) {
    expectMissing({ predicates: {} }, {
      ...emptyQuery(),
      filters: [{ id: `filter-${policy}`, scope: 'global', predicate: policy, value: null }],
    })
  }
  expectMissing({ comparators: {} }, {
    ...emptyQuery(),
    sort: [{ id: 'sort', columnID: 'name', direction: 'ascending', comparator: 'toString' }],
  })
  expectMissing({ grouping: {} }, {
    ...emptyQuery(),
    groups: [{ id: 'group', columnID: 'team', policy: 'toString' }],
  })
  expectMissing({ grouping: { own: groupingPolicy }, aggregation: {} }, {
    ...emptyQuery(),
    groups: [{ id: 'group', columnID: 'team', policy: 'own' }],
    aggregates: [{ id: 'sum-score', columnID: 'score', policy: 'toString' }],
  })
  expectMissing({
    grouping: { own: groupingPolicy },
    aggregation: { own: aggregationPolicy },
    pivot: {},
  }, {
    ...emptyQuery(),
    groups: [{ id: 'group', columnID: 'team', policy: 'own' }],
    aggregates: [{ id: 'sum-score', columnID: 'score', policy: 'own' }],
    pivots: [{ id: 'pivot', columnID: 'team', valuePolicy: 'toString', aggregateIDs: ['sum-score'] }],
  })

  const calls = { predicate: 0, comparator: 0, grouping: 0, aggregation: 0, pivot: 0 }
  const explicit = createPolicySource({
    predicates: { toString: () => { calls.predicate += 1; return true } },
    comparators: { toString: () => { calls.comparator += 1; return 0 } },
    grouping: {
      toString: (value, descriptor, details) => {
        calls.grouping += 1
        return groupingPolicy(value, descriptor, details)
      },
    },
    aggregation: {
      toString: (items, descriptor, getValue) => {
        calls.aggregation += 1
        return aggregationPolicy(items, descriptor, getValue)
      },
    },
    pivot: {
      toString: () => {
        calls.pivot += 1
        return [{
          column: { id: 'pivot:all' },
          header: { kind: 'column', id: 'header:pivot:all', columnID: 'pivot:all' },
          aggregateID: 'sum-score',
          matches: () => true,
        }]
      },
    },
  })
  const ownResult = resolveClientTabularRequest(explicit, request({
    queryRevision: 1,
    query: {
      filters: [{ id: 'filter', scope: 'global', predicate: 'toString', value: null }],
      sort: [{ id: 'sort', columnID: 'score', direction: 'ascending', comparator: 'toString' }],
      groups: [{ id: 'group', columnID: 'team', policy: 'toString' }],
      aggregates: [{ id: 'sum-score', columnID: 'score', policy: 'toString' }],
      pivots: [{ id: 'pivot', columnID: 'team', valuePolicy: 'toString', aggregateIDs: ['sum-score'] }],
    },
  }))
  assert.equal(ownResult.ok, true)
  for (const count of Object.values(calls)) assert.ok(count > 0)
})

test('ISSUE-076: pivot and aggregate policies share one frozen record snapshot per current owner', () => {
  const recordIDs = records.map((record) => record.id)
  const assertBatch = (inputs, start, count, previous = null) => {
    const batch = inputs.slice(start)
    assert.equal(batch.length, count)
    assert.equal(new Set(batch).size, 1)
    const snapshot = batch[0]
    assert.equal(Object.isFrozen(snapshot), true)
    assert.deepEqual(snapshot.map((record) => record.id), recordIDs)
    if (previous !== null) assert.notEqual(snapshot, previous)
    return snapshot
  }
  const rejectMutation = (items) => {
    let rejected = false
    try { items.push(items[0]) } catch (error) { rejected = error instanceof TypeError }
    assert.equal(rejected, true)
  }
  const grouping = (_value, _descriptor, { depth }) => ({ groupID: `group:${depth}:all`, label: 'All' })

  const pivotInputs = []
  const pivotSource = createClientTabularSource({
    records,
    columnSchema,
    getRowID: (record) => record.id,
    getValue: (record, columnID) => record[columnID],
    policies: {
      grouping: { all: grouping },
      aggregation: { count: (items) => items.length },
      pivot: {
        capture: (items, descriptor) => {
          pivotInputs.push(items)
          if (pivotInputs.length === 1) rejectMutation(items)
          return [{
            column: { id: `pivot:${descriptor.id}` },
            header: { kind: 'column', id: `header:pivot:${descriptor.id}`, columnID: `pivot:${descriptor.id}` },
            aggregateID: 'count',
            matches: () => false,
          }]
        },
      },
    },
  })
  const pivotQuery = (count) => ({
    sort: [], filters: [],
    groups: [{ id: 'group', columnID: 'team', policy: 'all' }],
    aggregates: [{ id: 'count', columnID: 'score', policy: 'count' }],
    pivots: Array.from({ length: count }, (_, index) => ({
      id: `p${index}`, columnID: 'team', valuePolicy: 'capture', aggregateIDs: ['count'],
    })),
  })
  assert.equal(resolveClientTabularRequest(pivotSource, request({ queryRevision: 1, query: pivotQuery(1) })).ok, true)
  const firstPivotSnapshot = assertBatch(pivotInputs, 0, 1)
  const pivotStart = pivotInputs.length
  assert.equal(resolveClientTabularRequest(pivotSource, request({
    requestID: 2, sourceGeneration: 1, queryRevision: 1, query: pivotQuery(8),
  })).ok, true)
  assertBatch(pivotInputs, pivotStart, 8, firstPivotSnapshot)

  const aggregateInputs = []
  const aggregateSource = createClientTabularSource({
    records,
    columnSchema,
    getRowID: (record) => record.id,
    getValue: (record, columnID) => record[columnID],
    policies: {
      grouping: { all: grouping },
      aggregation: {
        capture: (items) => {
          aggregateInputs.push(items)
          if (aggregateInputs.length === 1) rejectMutation(items)
          return items.length
        },
      },
    },
  })
  const aggregateQuery = (count) => ({
    sort: [], filters: [],
    groups: [{ id: 'group', columnID: 'team', policy: 'all' }],
    aggregates: Array.from({ length: count }, (_, index) => ({
      id: `a${index}`, columnID: 'score', policy: 'capture',
    })),
    pivots: [],
  })
  assert.equal(resolveClientTabularRequest(aggregateSource, request({ queryRevision: 1, query: aggregateQuery(1) })).ok, true)
  const firstAggregateSnapshot = assertBatch(aggregateInputs, 0, 1)
  const aggregateStart = aggregateInputs.length
  assert.equal(resolveClientTabularRequest(aggregateSource, request({
    requestID: 2, queryRevision: 2, query: aggregateQuery(8),
  })).ok, true)
  assertBatch(aggregateInputs, aggregateStart, 8, firstAggregateSnapshot)
})

test('ISSUE-078: source construction retains the single preflighted record snapshot', () => {
  const small = [{ id: 'small', value: 1 }]
  const large = Array.from({ length: 32 }, (_, index) => ({ id: `large-${index}`, value: index }))
  let recordReads = 0
  let rowIDPropertyReads = 0
  let getValuePropertyReads = 0
  let rowIDCalls = 0
  const local = createClientTabularSource({
    get records() {
      recordReads += 1
      return recordReads === 1 ? small : large
    },
    columnSchema: { revision: 0, columns: [{ id: 'value' }], headers: [] },
    get getRowID() {
      rowIDPropertyReads += 1
      return (record) => { rowIDCalls += 1; return record.id }
    },
    get getValue() {
      getValuePropertyReads += 1
      return (record) => record.value
    },
    limits: { maxScanRecords: 1 },
  })
  assert.deepEqual([recordReads, rowIDPropertyReads, getValuePropertyReads], [1, 1, 1])

  small.push({ id: 'late', value: 2 })
  const resolved = resolveClientTabularRequest(local, request({ access: { kind: 'window', start: 0, count: 10 } }))
  assert.equal(resolved.ok, true)
  assert.equal(rowIDCalls, 1)
  assert.deepEqual(resolved.value.matchingLeafCount, { kind: 'known', value: 1 })
  assert.deepEqual(resolved.value.rows.map((row) => row.id), ['small'])
  assert.equal(recordReads, 1)

  let oversizedReads = 0
  let rejectedRowIDCalls = 0
  assert.throws(() => createClientTabularSource({
    get records() {
      oversizedReads += 1
      return oversizedReads === 1 ? large : small
    },
    columnSchema: { revision: 0, columns: [{ id: 'value' }], headers: [] },
    getRowID: (record) => { rejectedRowIDCalls += 1; return record.id },
    getValue: (record) => record.value,
    limits: { maxScanRecords: 1 },
  }), (error) => error.code === 'scan-record-ceiling-exceeded')
  assert.equal(oversizedReads, 1)
  assert.equal(rejectedRowIDCalls, 0)
})

test('TAB-SRC-06: every response envelope coordinate and ordering rule rejects independently', () => {
  const active = request({ requestID: 7, sourceGeneration: 2, queryRevision: 3, expansionRevision: 4 })
  const resolved = resolveClientTabularRequest(source(), active)
  assert.equal(resolved.ok, true)
  const accepted = synchronizeTabularView(active, resolved.value)
  assert.equal(accepted.ok, true)

  const mismatches = [
    { ...resolved.value, protocolVersion: 2 },
    { ...resolved.value, requestID: 8 },
    { ...resolved.value, sourceGeneration: 3 },
    { ...resolved.value, queryRevision: 4 },
    { ...resolved.value, expansionRevision: 5 },
    { ...resolved.value, access: { kind: 'window', start: 0, count: 1 } },
  ]
  for (const response of mismatches) {
    const result = synchronizeTabularView(active, response, accepted.value)
    assert.equal(result.ok, false)
    assert.equal(result.error.code, 'response-envelope-mismatch')
    assert.equal(accepted.value.viewRevision, 1)
  }

  const outOfOrder = synchronizeTabularView(active, { ...resolved.value, viewRevision: 0 }, accepted.value)
  assert.equal(outOfOrder.ok, false)
  assert.equal(outOfOrder.error.code, 'stale-view-revision')

  const schemaAhead = { ...active, columnSchemaRevision: 1 }
  const staleSchema = synchronizeTabularView(schemaAhead, resolved.value)
  assert.equal(staleSchema.ok, false)
  assert.equal(staleSchema.error.code, 'response-envelope-mismatch')
})

test('TAB-SRC-07: page one may bootstrap an empty total while a page past the end holds no row', () => {
  const empty = source([])
  const first = resolveClientTabularRequest(empty, request({
    access: { kind: 'page', page: 1, itemsPerPage: 25 },
  }))
  assert.equal(first.ok, true)
  assert.deepEqual(first.value.visibleRowCount, { kind: 'known', value: 0 })

  const later = resolveClientTabularRequest(empty, request({
    access: { kind: 'page', page: 2, itemsPerPage: 25 },
  }))
  assert.equal(later.ok, true)
  assert.deepEqual([later.value.rows, later.value.visibleRowCount], [[], { kind: 'known', value: 0 }])
})

test('TAB-SRC-08: authoritative deletion deltas require unique valid row identities', () => {
  const active = request({ requestID: 9 })
  const resolved = resolveClientTabularRequest(source(), active)
  assert.equal(resolved.ok, true)
  assert.equal(synchronizeTabularView(active, { ...resolved.value, removedRowIDs: ['removed:r4'] }).ok, true)

  const duplicate = synchronizeTabularView(active, { ...resolved.value, removedRowIDs: ['removed:r4', 'removed:r4'] })
  assert.equal(duplicate.ok, false)
  assert.equal(duplicate.error.code, 'duplicate-identity')

  const malformed = synchronizeTabularView(active, { ...resolved.value, removedRowIDs: [''] })
  assert.equal(malformed.ok, false)
  assert.equal(malformed.error.code, 'invalid-id')

  let descriptorReads = 0
  const oversized = new Proxy(['removed:a', 'removed:b'], {
    getOwnPropertyDescriptor(target, key) { descriptorReads += 1; return Reflect.getOwnPropertyDescriptor(target, key) },
  })
  const bounded = synchronizeTabularView(
    active,
    { ...resolved.value, removedRowIDs: oversized },
    null,
    { maxScanRecords: 1 },
  )
  assert.equal(bounded.ok, false)
  assert.equal(bounded.error.class, 'resource-rejection')
  assert.equal(bounded.error.code, 'scan-record-ceiling-exceeded')
  assert.equal(descriptorReads, 0)
})

test('ISSUE-056: response row identity is captured once before canonicalization', () => {
  const active = request()
  const resolved = resolveClientTabularRequest(source(), active)
  assert.equal(resolved.ok, true)
  let reads = 0
  const row = {
    kind: 'leaf',
    get id() { reads += 1; return reads === 1 ? 'r2' : 'r1' },
    cells: resolved.value.rows[1].cells,
  }
  const accepted = synchronizeTabularView(active, {
    ...resolved.value,
    rows: [resolved.value.rows[0], row, ...resolved.value.rows.slice(2)],
  })
  assert.equal(accepted.ok, true)
  assert.equal(reads, 1)
  assert.deepEqual(accepted.value.rows.map(({ id }) => id), ['r1', 'r2', 'r3', 'r4'])
})

test('TAB-SRC-11: response cross-invariants reject overlap, impossible counts, and incomplete ranges', () => {
  const active = request({ access: { kind: 'page', page: 1, itemsPerPage: 4 } })
  const resolved = resolveClientTabularRequest(source(), active)
  assert.equal(resolved.ok, true)
  const cases = [
    { ...resolved.value, removedRowIDs: ['r1'] },
    { ...resolved.value, matchingLeafCount: { kind: 'known', value: 3 } },
    // A page that is not full although its own total goes on after it.
    { ...resolved.value, rows: resolved.value.rows.slice(0, 3), visibleRowCount: { kind: 'known', value: 9 }, matchingLeafCount: { kind: 'known', value: 9 } },
  ]
  for (const response of cases) {
    const result = synchronizeTabularView(active, response)
    assert.equal(result.ok, false)
    assert.equal(result.error.code, 'response-envelope-mismatch')
  }
  const { rows } = resolved.value
  const answers = [
    [[rows[0], rows[0], rows[2], rows[3]], 'transition-rejection', 'duplicate-identity'],
    // What is no list or no depth has the wrong shape. Only a real number above a ceiling is above it.
    [null, 'transition-rejection', 'response-envelope-mismatch'],
    ['four', 'transition-rejection', 'response-envelope-mismatch'],
    [[{ kind: 'group', id: 'g', parentGroupID: null, depth: -1, expanded: false, cells: rows[0].cells }], 'transition-rejection', 'response-envelope-mismatch'],
    [[{ kind: 'group', id: 'g', parentGroupID: null, depth: 9_999, expanded: false, cells: rows[0].cells }], 'resource-rejection', 'group-depth-ceiling-exceeded'],
    [[{ ...rows[0], id: 'x'.repeat(2_000) }], 'resource-rejection', 'id-code-unit-ceiling-exceeded'],
    [[{ ...rows[0], id: 1 }], 'transition-rejection', 'invalid-id'],
  ]
  for (const [index, [input, errorClass, code]] of answers.entries()) {
    const { error } = synchronizeTabularView(active, { ...resolved.value, rows: input })
    assert.deepEqual([error?.class, error?.code], [errorClass, code], `answer ${index}`)
  }
  // The rows of a last page say where the table ends, whatever was counted a moment earlier.
  const full = synchronizeTabularView(active, { ...resolved.value, visibleRowCount: { kind: 'known', value: 3 } })
  assert.equal(full.value.visibleRowCount.value, 4)
  const last = request()
  const short = resolveClientTabularRequest(source(), last).value
  for (const value of [3, 5]) {
    const count = { kind: 'known', value }
    const view = synchronizeTabularView(last, { ...short, visibleRowCount: count, matchingLeafCount: count })
    assert.deepEqual([view.value.visibleRowCount.value, view.value.matchingLeafCount.value], [4, 4])
  }

  const windowRequest = request({ access: { kind: 'window', start: 0, count: 2 } })
  const windowResponse = resolveClientTabularRequest(source(), windowRequest)
  assert.equal(windowResponse.ok, true)
  const overfilled = synchronizeTabularView(windowRequest, {
    ...windowResponse.value,
    rows: [...windowResponse.value.rows, resolved.value.rows[2]],
  })
  assert.equal(overfilled.ok, false)
  assert.equal(overfilled.error.code, 'response-envelope-mismatch')
  const incomplete = synchronizeTabularView(windowRequest, {
    ...windowResponse.value,
    rows: windowResponse.value.rows.slice(0, 1),
  })
  assert.equal(incomplete.ok, false)
  assert.equal(incomplete.error.code, 'response-envelope-mismatch')
})

test('ISSUE-122: leaf context flags cannot bypass access and count bounds', () => {
  const active = request({ access: { kind: 'window', start: 0, count: 1 } })
  const payload = resolveClientTabularRequest(source(), request({ access: { kind: 'window', start: 0, count: 2 } }))
  assert.equal(payload.ok, true)
  const result = synchronizeTabularView(active, {
    ...payload.value,
    access: active.access,
    matchingLeafCount: { kind: 'known', value: 1 },
    visibleRowCount: { kind: 'known', value: 1 },
    rows: [
      { ...payload.value.rows[0], contextOnly: true },
      payload.value.rows[1],
    ],
  })
  assert.equal(result.ok, false)
  assert.equal(result.error.code, 'response-envelope-mismatch')
})

test('ISSUE-122: context-only group ancestry remains outside requested window capacity', () => {
  const groupedSource = createClientTabularSource({
    records,
    columnSchema,
    getRowID: (record) => record.id,
    getValue: (record, columnID) => record[columnID],
    policies: {
      grouping: {
        team: (team, _descriptor, { depth }) => ({ groupID: `${depth}:team:${team}`, label: team }),
      },
    },
  })
  const active = request({
    queryRevision: 1,
    expansionRevision: 1,
    query: {
      sort: [], filters: [],
      groups: [{ id: 'team', columnID: 'team', policy: 'team' }],
      aggregates: [], pivots: [],
    },
    expansion: ['0:team:A'],
    access: { kind: 'window', start: 1, count: 1 },
  })
  const response = resolveClientTabularRequest(groupedSource, active)
  assert.equal(response.ok, true)
  assert.deepEqual(response.value.rows.map((row) => [row.kind, row.id, row.kind === 'group' ? row.contextOnly ?? false : false]), [
    ['group', '0:team:A', true],
    ['leaf', 'r1', false],
  ])
  const accepted = synchronizeTabularView(active, response.value)
  assert.equal(accepted.ok, true)
  assert.deepEqual(accepted.value.rows.map((row) => row.id), ['0:team:A', 'r1'])
})

test('ISSUE-052: cold source work exposes each configurable descriptor axis', () => {
  const axisRecords = Array.from({ length: 10 }, (_, index) => ({ id: `axis-${index}`, value: index }))
  const run = (axis, count) => {
    const counters = { filter: 0, sort: 0, group: 0, aggregateElements: 0, pivotElements: 0 }
    const axisSource = createClientTabularSource({
      records: axisRecords,
      columnSchema: { revision: 0, columns: [{ id: 'value' }], headers: [] },
      getRowID: (record) => record.id,
      getValue: (record) => record.value,
      policies: {
        predicates: { all: () => { counters.filter += 1; return true } },
        comparators: { equal: () => { counters.sort += 1; return 0 } },
        grouping: { all: (_value, _descriptor, { depth }) => { counters.group += 1; return { groupID: `group:${depth}`, label: depth } } },
        aggregation: { sum: (items) => { counters.aggregateElements += items.length; return 0 } },
        pivot: {
          one: (items, descriptor) => {
            counters.pivotElements += items.length
            return [{
              column: { id: `pivot:${descriptor.id}` },
              header: { kind: 'column', id: `header:${descriptor.id}`, columnID: `pivot:${descriptor.id}` },
              aggregateID: 'sum', matches: () => false,
            }]
          },
        },
      },
    })
    const query = { sort: [], filters: [], groups: [], aggregates: [], pivots: [] }
    if (axis === 'filter') query.filters = Array.from({ length: count }, (_, index) => ({ id: `f${index}`, scope: 'global', predicate: 'all', value: null }))
    if (axis === 'sort') query.sort = Array.from({ length: count }, (_, index) => ({ id: `s${index}`, columnID: 'value', direction: 'ascending', comparator: 'equal' }))
    if (axis === 'group') query.groups = Array.from({ length: count }, (_, index) => ({ id: `g${index}`, columnID: 'value', policy: 'all' }))
    if (axis === 'aggregate') {
      query.groups = [{ id: 'g', columnID: 'value', policy: 'all' }]
      query.aggregates = Array.from({ length: count }, (_, index) => ({ id: `a${index}`, columnID: 'value', policy: 'sum' }))
    }
    if (axis === 'pivot') {
      query.groups = [{ id: 'g', columnID: 'value', policy: 'all' }]
      query.aggregates = [{ id: 'sum', columnID: 'value', policy: 'sum' }]
      query.pivots = Array.from({ length: count }, (_, index) => ({ id: `p${index}`, columnID: 'value', valuePolicy: 'one', aggregateIDs: ['sum'] }))
    }
    const result = resolveClientTabularRequest(axisSource, {
      protocolVersion: 1, requestID: 1, sourceGeneration: 0, queryRevision: 1, expansionRevision: 0,
      query, expansion: [], access: { kind: 'window', start: 0, count: 1 }, columnSchemaRevision: 0,
    })
    assert.equal(result.ok, true)
    return counters
  }
  assert.equal(run('filter', 4).filter, 40)
  const sort = run('sort', 4).sort
  assert.ok(sort > 0 && sort % 4 === 0)
  assert.equal(run('group', 4).group, 40)
  assert.equal(run('aggregate', 4).aggregateElements, 40)
  assert.equal(run('pivot', 4).pivotElements, 40)
})

test('TAB-SRC-12: initial client schema bootstrap advances later request echo monotonically', () => {
  const versioned = createClientTabularSource({
    records,
    columnSchema: { ...columnSchema, revision: 2 },
    getRowID: (record) => record.id,
    getValue: (record, columnID) => record[columnID],
  })
  const initial = request({ columnSchemaRevision: 0 })
  const first = resolveClientTabularRequest(versioned, initial)
  assert.equal(first.ok, true)
  assert.equal(first.value.columnSchema.revision, 2)
  assert.equal(synchronizeTabularView(initial, first.value).ok, true)

  const next = resolveClientTabularRequest(versioned, request({ requestID: 2, columnSchemaRevision: 2 }))
  assert.equal(next.ok, true)
  assert.equal(next.value.columnSchema.revision, 2)
  const stale = resolveClientTabularRequest(versioned, request({ requestID: 3, columnSchemaRevision: 1 }))
  assert.equal(stale.ok, false)
  assert.equal(stale.error.code, 'response-envelope-mismatch')
})

test('TAB-SRC-09: one current source stage is retained by its generation, and its query and expansion by their content', () => {
  const counters = {
    getRowID: 0, getValue: 0, predicate: 0, comparator: 0,
    grouping: 0, aggregation: 0, pivot: 0,
  }
  const mutableRecords = [
    { id: 'r1', name: 'Alpha', team: 'A', score: 2, quarter: 'Q1', active: true },
    { id: 'r2', name: 'Beta', team: 'B', score: 4, quarter: 'Q2', active: true },
    { id: 'r3', name: 'Gamma', team: 'A', score: 1, quarter: 'Q2', active: false },
  ]
  const local = createClientTabularSource({
    records: mutableRecords,
    columnSchema: {
      revision: 0,
      columns: ['name', 'team', 'score', 'quarter', 'active'].map((id) => ({ id })),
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
        value: (left, right) => {
          counters.comparator += 1
          return left - right
        },
      },
      grouping: {
        team: (value, _descriptor, { depth }) => {
          counters.grouping += 1
          return { groupID: `${depth}:team:${value}`, label: value }
        },
      },
      aggregation: {
        sum: (items, descriptor, getValue) => {
          counters.aggregation += 1
          return items.reduce((total, record) => total + getValue(record, descriptor.columnID), 0)
        },
      },
      pivot: {
        quarter: (items) => {
          counters.pivot += 1
          return [...new Set(items.map((record) => record.quarter))].sort().map((quarter) => ({
            column: { id: `pivot:${quarter}:sum`, capabilities: [] },
            header: { kind: 'column', id: `header:${quarter}:sum`, columnID: `pivot:${quarter}:sum`, label: quarter },
            aggregateID: 'sum-score',
            matches: (record) => record.quarter === quarter,
          }))
        },
      },
    },
  })
  const query = {
    filters: [{ id: 'active', scope: 'column', columnID: 'active', predicate: 'equals', value: true }],
    sort: [{ id: 'score', columnID: 'score', direction: 'ascending', comparator: 'value' }],
    groups: [{ id: 'team', columnID: 'team', policy: 'team' }],
    aggregates: [{ id: 'sum-score', columnID: 'score', policy: 'sum' }],
    pivots: [{ id: 'quarter', columnID: 'quarter', valuePolicy: 'quarter', aggregateIDs: ['sum-score'] }],
  }
  const cold = resolveClientTabularRequest(local, request({ requestID: 1, queryRevision: 1, query }))
  assert.equal(cold.ok, true)
  const afterCold = { ...counters }

  const warm = resolveClientTabularRequest(local, request({
    requestID: 2,
    queryRevision: 1,
    query: structuredClone(query),
    access: { kind: 'window', start: 1, count: 1 },
  }))
  assert.equal(warm.ok, true)
  assert.deepEqual(counters, afterCold)

  query.sort[0].direction = 'descending'
  const invalidatedQuery = resolveClientTabularRequest(local, request({ requestID: 3, queryRevision: 1, query: structuredClone(query) }))
  assert.equal(invalidatedQuery.ok, true)
  assert.equal(counters.getRowID, afterCold.getRowID)
  assert.ok(counters.predicate > afterCold.predicate)
  assert.ok(counters.comparator > afterCold.comparator)
  assert.ok(counters.grouping > afterCold.grouping)
  assert.ok(counters.pivot > afterCold.pivot)
  const afterQuery = { ...counters }

  const expanded = resolveClientTabularRequest(local, request({
    requestID: 4,
    queryRevision: 2,
    expansionRevision: 1,
    query: structuredClone(query),
    expansion: ['0:team:A'],
  }))
  assert.equal(expanded.ok, true)
  assert.equal(counters.getRowID, afterQuery.getRowID)
  assert.equal(counters.predicate, afterQuery.predicate)
  assert.equal(counters.comparator, afterQuery.comparator)
  assert.equal(counters.grouping, afterQuery.grouping)
  assert.equal(counters.aggregation, afterQuery.aggregation)
  assert.equal(counters.pivot, afterQuery.pivot)
  assert.ok(counters.getValue > afterQuery.getValue)

  mutableRecords[0].name = 'Changed'
  const retained = resolveClientTabularRequest(local, request({
    requestID: 5, queryRevision: 2, expansionRevision: 1, query, expansion: ['0:team:A'],
  }))
  assert.equal(retained.ok, true)
  assert.equal(retained.value.rows.find((row) => row.id === 'r1').cells.name, 'Alpha')

  const refreshed = resolveClientTabularRequest(local, request({
    requestID: 6, sourceGeneration: 1, queryRevision: 2, expansionRevision: 1, query, expansion: ['0:team:A'],
  }))
  assert.equal(refreshed.ok, true)
  assert.equal(refreshed.value.rows.find((row) => row.id === 'r1').cells.name, 'Changed')
  assert.ok(counters.getRowID > afterQuery.getRowID)
})

test('TAB-SRC-10: response columns resolve nested object and array cell paths while direct keys win', () => {
  const active = request()
  const response = {
    ...active,
    viewRevision: 1,
    matchingLeafCount: { kind: 'known', value: 1 },
    visibleRowCount: { kind: 'known', value: 1 },
    rows: [{
      kind: 'leaf',
      id: 'nested',
      cells: {
        profile: { name: 'Nested' },
        items: [{ price: 42 }],
        'profile.name': 'Direct',
      },
    }],
    columnSchema: {
      revision: 0,
      columns: [{ id: 'profile.name' }, { id: 'items[0].price' }],
      headers: [],
    },
    removedRowIDs: [],
  }
  const accepted = synchronizeTabularView(active, response)
  assert.equal(accepted.ok, true)
  assert.equal(accepted.value.rows[0].cells.profile.name, 'Nested')
  assert.equal(accepted.value.rows[0].cells.items[0].price, 42)
  assert.equal(accepted.value.rows[0].cells['profile.name'], 'Direct')
  assert.equal(Object.isFrozen(accepted.value.rows[0].cells.profile), true)

  const missing = synchronizeTabularView(active, {
    ...response,
    rows: [{ kind: 'leaf', id: 'nested', cells: { profile: { name: 'Nested' }, items: [] } }],
  })
  assert.equal(missing.ok, false)
  assert.equal(missing.error.code, 'response-envelope-mismatch')

  const malformed = synchronizeTabularView(active, {
    ...response,
    rows: [{ kind: 'leaf', id: 'nested', cells: { items: [{ price: 42 }] } }],
    columnSchema: { revision: 0, columns: [{ id: 'items.[0].price' }], headers: [] },
  })
  assert.equal(malformed.ok, false)
  assert.equal(malformed.error.code, 'response-envelope-mismatch')

  let getterReads = 0
  const accessorItems = [null]
  Object.defineProperty(accessorItems, 0, { enumerable: true, configurable: true, get() { getterReads += 1; throw new Error('must not execute') } })
  const accessor = synchronizeTabularView(active, {
    ...response,
    rows: [{
      kind: 'leaf', id: 'nested',
      cells: { profile: { name: 'Nested' }, items: accessorItems, 'profile.name': 'Direct' },
    }],
  })
  assert.equal(accessor.ok, false)
  assert.equal(accessor.error.code, 'invalid-query-value')
  assert.equal(getterReads, 0)
})

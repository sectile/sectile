import assert from 'node:assert/strict'
import test from 'node:test'
import { createDataGrid } from '../../.verification-dist/profiles/data-grid.js'
import { createDataTable } from '../../.verification-dist/profiles/data-table.js'
import { createClientTabularSource, createTabularViewResponse, resolveClientTabularRequest } from '../../.verification-dist/source/source.js'
import {
  createTabularCSVExportAdapter,
  createTabularCSVImportAdapter,
  exportTabular,
  importTabular,
} from '../../.verification-dist/interchange/interchange.js'

const schema = {
  revision: 0,
  columns: [
    { id: 'name', label: 'Name', capabilities: ['sort', 'filter'] },
    { id: 'score', label: 'Score' },
    { id: 'note', label: 'Note' },
  ],
  headers: [],
}
const records = Array.from({ length: 23 }, (_, index) => ({ id: `r${index + 1}`, name: `Name ${index + 1}`, score: index + 1, note: index % 5 === 0 ? `=cmd${index}` : `n${index}` }))
const source = createClientTabularSource({
  records,
  columnSchema: schema,
  getRowID: (record) => record.id,
  getValue: (record, columnID) => record[columnID],
})
const requests = []
const resolve = (request) => {
  requests.push(request)
  const result = resolveClientTabularRequest(source, request)
  assert.equal(result.ok, true, JSON.stringify(result))
  return result.value
}
const asyncResolve = async (request) => resolve(request)

function loaded(options = {}, access = { kind: 'window', window: { revision: 0, requestGeneration: 0, start: 0, size: 10, total: null, pending: null } }) {
  const table = createDataTable({ columns: schema.columns, windowBlockSize: 10, ...options, initialValues: { accessState: access, ...options.initialValues } })
  const request = table.getSnapshot().state.requestState.pendingRequest
  const synchronized = table.synchronizeView(resolve(request))
  assert.equal(synchronized.ok, true, JSON.stringify(synchronized))
  return table
}

function collector() {
  const calls = []
  const rows = []
  return {
    calls,
    rows,
    begin: (columns, scope) => { calls.push(['begin', columns.map((column) => column.id), scope]) },
    write: (chunk) => { calls.push(['write', chunk.length]); rows.push(...chunk) },
    end: () => { calls.push(['end']); return rows.length },
    abort: (reason) => { calls.push(['abort', reason instanceof Error ? reason.message : String(reason)]) },
  }
}

test('EXPORT-01: the view scope writes the loaded leaf rows in chunks with visible columns in table order', async () => {
  const table = loaded()
  const adapter = collector()
  const result = await exportTabular(table, adapter, { chunkSize: 4 })
  assert.deepEqual(result, { ok: true, value: 10 })
  assert.deepEqual(adapter.calls.map((call) => call[0]), ['begin', 'write', 'write', 'write', 'end'])
  assert.deepEqual(adapter.calls.filter((call) => call[0] === 'write').map((call) => call[1]), [4, 4, 2])
  assert.deepEqual(adapter.calls[0], ['begin', ['name', 'score', 'note'], 'view'])
  assert.deepEqual(adapter.rows[0], { rowID: 'r1', values: ['Name 1', 1, '=cmd0'] })
  const hidden = table.dispatch({ type: 'set-column-visibility', columnID: 'score', visible: false })
  assert.equal(hidden.ok, true, JSON.stringify(hidden))
  const subset = collector()
  await exportTabular(table, subset, { chunkSize: 100 })
  assert.deepEqual(subset.calls[0], ['begin', ['name', 'note'], 'view'])
  const picked = collector()
  await exportTabular(table, picked, { columns: ['note', 'name'] })
  assert.deepEqual(picked.rows[1].values, ['n1', 'Name 2'])
  table.dispose()
})

test('EXPORT-02: a grid snapshot works as a controller and the format hook sees every cell', async () => {
  const grid = createDataGrid({ columns: schema.columns, initialValues: { accessState: { kind: 'page', page: 1, itemsPerPage: 3, visibleRowCount: null, pagination: null } } })
  assert.equal(grid.synchronizeView(resolve(grid.getSnapshot().tabular.state.requestState.pendingRequest)).ok, true)
  const adapter = collector()
  const seen = []
  const result = await exportTabular(grid, adapter, { format: (value, cell) => { seen.push(cell.rowID + cell.columnID); return typeof value === 'number' ? `#${value}` : value } })
  assert.equal(result.ok, true)
  assert.equal(seen.length, 9)
  assert.deepEqual(adapter.rows.map((row) => row.values[1]), ['#1', '#2', '#3'])
  grid.dispose()
})

test('EXPORT-03: all-matching streams windows through the resolver, honors the query and never touches the controller', async () => {
  const table = loaded()
  const before = table.getSnapshot()
  requests.length = 0
  const adapter = collector()
  const result = await exportTabular(table, adapter, { scope: 'all-matching', chunkSize: 8, resolve: asyncResolve })
  assert.equal(result.ok, true, JSON.stringify(result))
  assert.equal(adapter.rows.length, 23)
  assert.deepEqual(adapter.rows.map((row) => row.rowID), records.map((record) => record.id))
  assert.deepEqual(requests.map((request) => request.access), [
    { kind: 'window', start: 0, count: 8 }, { kind: 'window', start: 8, count: 8 }, { kind: 'window', start: 16, count: 8 },
  ])
  assert.equal(requests[0].queryRevision, before.state.queryRevision)
  assert.equal(table.getSnapshot(), before, 'the controller is untouched')
  const needs = await exportTabular(table, collector(), { scope: 'all-matching' })
  assert.equal(needs.error.code, 'invalid-interchange-options')
  table.dispose()
})

test('EXPORT-04: the selection scope reads loaded rows from the view and the others by rows access, in selection order', async () => {
  const table = loaded()
  assert.equal(table.dispatch({ type: 'set-row-selection', selection: { kind: 'explicit-rows', rowIDs: ['r20', 'r2', 'ghost', 'r15', 'r3'] } }).ok, true)
  requests.length = 0
  const adapter = collector()
  const result = await exportTabular(table, adapter, { scope: 'selection', chunkSize: 3, resolve })
  assert.equal(result.ok, true, JSON.stringify(result))
  assert.deepEqual(adapter.rows.map((row) => row.rowID), ['r20', 'r2', 'r15', 'r3'])
  assert.deepEqual(requests.map((request) => request.access), [{ kind: 'rows', rowIDs: ['r20', 'ghost'] }, { kind: 'rows', rowIDs: ['r15'] }])
  const none = collector()
  const withoutResolver = await exportTabular(table, none, { scope: 'selection' })
  assert.equal(withoutResolver.ok, false)
  assert.equal(withoutResolver.error.code, 'invalid-interchange-options', 'unloaded rows need a resolver')
  table.dispose()
})

test('EXPORT-05: an all-matching selection streams the matching rows without the excluded ones', async () => {
  const table = loaded()
  const state = table.getSnapshot().state
  assert.equal(table.dispatch({ type: 'set-row-selection', selection: { kind: 'all-matching', sourceGeneration: state.sourceGeneration, matchRevision: state.matchRevision, excludedRowIDs: ['r2', 'r22'] } }).ok, true)
  const adapter = collector()
  const result = await exportTabular(table, adapter, { scope: 'selection', chunkSize: 10, resolve })
  assert.equal(result.ok, true, JSON.stringify(result))
  assert.equal(adapter.rows.length, 21)
  assert.equal(adapter.rows.some((row) => row.rowID === 'r2' || row.rowID === 'r22'), false)
  table.dispose()
})

test('EXPORT-06: an abort, a throwing resolver or adapter, a mismatched answer and the row ceiling each fail and call abort', async () => {
  const table = loaded()
  const controller = new AbortController()
  const first = collector()
  const aborting = { ...first, write: (chunk) => { first.rows.push(...chunk); controller.abort() } }
  const aborted = await exportTabular(table, aborting, { chunkSize: 3, signal: controller.signal })
  assert.equal(aborted.error.code, 'interchange-aborted')
  assert.equal(first.rows.length, 3)
  assert.equal(first.calls.at(-1)[0], 'abort')
  const early = new AbortController()
  early.abort()
  assert.equal((await exportTabular(table, collector(), { signal: early.signal })).error.code, 'interchange-aborted')

  const broken = collector()
  const failed = await exportTabular(table, broken, { scope: 'all-matching', resolve: () => { throw new Error('boom') } })
  assert.equal(failed.error.code, 'interchange-failed')
  assert.equal(broken.calls.at(-1)[0], 'abort')

  const wrong = await exportTabular(table, collector(), { scope: 'all-matching', resolve: (request) => ({ ...resolve(request), requestID: 999 }) })
  assert.equal(wrong.error.code, 'interchange-failed')

  const throwing = collector()
  throwing.write = () => { throw new Error('disk full') }
  const writeFailed = await exportTabular(table, throwing, {})
  assert.equal(writeFailed.error.code, 'interchange-failed')
  assert.deepEqual(throwing.calls.at(-1), ['abort', 'disk full'])

  const capped = await exportTabular(table, collector(), { maxRows: 5, chunkSize: 2 })
  assert.equal(capped.error.code, 'row-ceiling-exceeded')
  for (const options of [{ scope: 'page' }, { chunkSize: 0 }, { chunkSize: 1.5 }, { maxRows: 0 }, { columns: ['nope'] }, { columns: ['name', 'name'] }]) {
    assert.equal((await exportTabular(table, collector(), options)).error.code, 'invalid-interchange-options', JSON.stringify(options))
  }
  table.dispose()
})

test('EXPORT-07: an export before any view exists, and a grouped all-matching export, are refused', async () => {
  const empty = createDataTable({ columns: schema.columns, initialValues: { accessState: { kind: 'page', page: 1, itemsPerPage: 3, visibleRowCount: null, pagination: null } } })
  assert.equal((await exportTabular(empty, collector())).error.code, 'interchange-failed')
  empty.dispose()
  const table = loaded()
  const snapshot = table.getSnapshot()
  const grouped = { getSnapshot: () => ({ ...snapshot, state: { ...snapshot.state, query: { ...snapshot.state.query, groups: [{ id: 'g', columnID: 'name', policy: 'x' }] } } }) }
  const refused = await exportTabular(grouped, collector(), { scope: 'all-matching', resolve })
  assert.equal(refused.error.code, 'invalid-interchange-options')
  assert.equal((await exportTabular(grouped, collector(), { scope: 'view' })).ok, true, 'the view of a grouped table still exports')
  table.dispose()
})

test('EXPORT-08: a table of pages exports in pages, each with the cursor of the one before, and never leaves rows out in silence', async () => {
  const paged = loaded({}, { kind: 'page', page: 1, itemsPerPage: 5, visibleRowCount: null, pagination: null })
  /** Answers pages of at most `limit` rows with the links that `linksOf` gives for the rows read so far. */
  const server = (linksOf, limit = Infinity) => {
    const asked = []
    return { asked, resolve: (request) => {
      const { page, itemsPerPage, cursor } = request.access
      asked.push([page, cursor])
      const start = cursor === null ? (page - 1) * itemsPerPage : Number(cursor)
      const rows = records.slice(start, start + Math.min(itemsPerPage, limit)).map(({ id, ...cells }) => ({ id, cells }))
      return createTabularViewResponse(request, { columns: schema.columns, rows, ...linksOf(start + rows.length) })
    } }
  }
  const all = records.map((record) => record.id)
  const cases = [
    [server(() => ({ total: records.length })), [[1, null], [2, null], [3, null]]],
    // Counted once, with the first page.
    [server((end) => (end === 10 ? { total: records.length } : {})), [[1, null], [2, null], [3, null]]],
    [server((end) => ({ hasNextPage: end < records.length })), [[1, null], [2, null], [3, null]]],
    [server((end) => ({ nextCursor: end < records.length ? String(end) : null })), [[1, null], [2, '10'], [3, '20']]],
    // A server that gives fewer rows than it was asked for still leads to all of them by its cursors.
    [server((end) => ({ nextCursor: end < records.length ? String(end) : null }), 9), [[1, null], [2, '9'], [3, '18']]],
    [server((end) => ({ total: records.length, nextCursor: end < records.length ? String(end) : null }), 9), [[1, null], [2, '9'], [3, '18']]],
  ]
  for (const [{ asked, resolve: answer }, expected] of cases) {
    const adapter = collector()
    const result = await exportTabular(paged, adapter, { scope: 'all-matching', chunkSize: 10, resolve: answer })
    assert.equal(result.ok, true, JSON.stringify(result))
    assert.deepEqual(asked, expected)
    assert.deepEqual(adapter.rows.map((row) => row.rowID), all)
  }
  for (const links of [() => ({ total: records.length }), () => ({ hasNextPage: true }), () => ({ nextCursor: '0' })]) {
    const adapter = collector()
    const short = await exportTabular(paged, adapter, { scope: 'all-matching', chunkSize: 10, resolve: server(links, 9).resolve })
    assert.equal(short.error?.code, 'interchange-failed')
    assert.equal(adapter.calls.at(-1)[0], 'abort')
  }
  // Every row fits the page that the export asks for, so the short answer looks like the last page of the list.
  for (const links of [() => ({ total: records.length }), () => ({ total: records.length, hasNextPage: true }), () => ({ total: records.length, nextCursor: null })]) {
    const capped = await exportTabular(paged, collector(), { scope: 'all-matching', chunkSize: 100, resolve: server(links, 9).resolve })
    assert.deepEqual([capped.error?.code, capped.error?.details.total], ['interchange-failed', records.length])
  }
  // A server that ignores the page size does not say which rows the next page would hold.
  const whole = await exportTabular(paged, collector(), { scope: 'all-matching', chunkSize: 10,
    resolve: (request) => ({ ...server(() => ({ total: records.length })).resolve({ ...request, access: { ...request.access, itemsPerPage: 50 } }), access: request.access }) })
  assert.equal(whole.error?.code, 'interchange-failed')
  paged.dispose()
})

test('CSV-01: the CSV export adapter writes RFC 4180 with a neutralized header and cells, to a sink or whole', async () => {
  const table = loaded()
  const whole = await exportTabular(table, createTabularCSVExportAdapter(), { chunkSize: 4, columns: ['name', 'note'] })
  assert.equal(whole.ok, true)
  assert.equal(whole.value.rowCount, 10)
  const lines = whole.value.text.split('\r\n')
  assert.equal(lines[0], 'Name,Note')
  assert.equal(lines[1], 'Name 1,"\'=cmd0"')
  assert.equal(lines.at(-1), '')
  const chunks = []
  const streamed = await exportTabular(table, createTabularCSVExportAdapter({ sink: async (text) => { chunks.push(text) }, header: false, neutralize: false }), { chunkSize: 4 })
  assert.equal(streamed.value.text, null)
  assert.equal(chunks.length, 3)
  assert.equal(chunks[0].split('\r\n')[0], 'Name 1,1,=cmd0')
  table.dispose()
})

test('IMPORT-01: the CSV import adapter reads a string, a sync and an async stream with the same rows, restoring neutralized text', async () => {
  const text = '﻿Name,Note,Score\r\n"A, B",\'=1+1,1\r\n\r\nC,"two\nlines",2\r\nD,short\r\nE,x,3'
  const expected = [
    { Name: 'A, B', Note: '=1+1', Score: '1' },
    { Name: 'C', Note: 'two\nlines', Score: '2' },
    { Name: 'E', Note: 'x', Score: '3' },
  ]
  const run = async (input) => {
    const committed = []
    const result = await importTabular(input, createTabularCSVImportAdapter(), { commit: (rows) => { committed.push(...rows); return { accepted: rows.length, rejected: 0 } } })
    assert.equal(result.ok, true, JSON.stringify(result))
    assert.deepEqual(committed.map((row) => ({ ...row })), expected)
    assert.deepEqual(result.value.issues, [{ rowIndex: 2, code: 'column-count', message: 'Expected 3 fields and found 2.' }])
    assert.deepEqual([result.value.read, result.value.invalid, result.value.accepted, result.value.rejected, result.value.issueCount], [4, 1, 3, 0, 1])
  }
  await run(text)
  await run([...text].reduce((parts, character, index) => { if (index % 3 === 0) parts.push(''); parts[parts.length - 1] += character; return parts }, []))
  await run((async function* () { for (let index = 0; index < text.length; index += 5) yield text.slice(index, index + 5) })())
  const mapped = []
  await importTabular('Full name,Score\nX,1', createTabularCSVImportAdapter({ columns: [{ id: 'name', label: 'Full name' }] }), { commit: (rows) => { mapped.push({ ...rows[0] }); return { accepted: 1, rejected: 0 } } })
  assert.deepEqual(mapped, [{ name: 'X', Score: '1' }])
  const headerless = []
  await importTabular('X,1', createTabularCSVImportAdapter({ header: false, columns: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }] }), { commit: (rows) => { headerless.push({ ...rows[0] }); return { accepted: 1, rejected: 0 } } })
  assert.deepEqual(headerless, [{ a: 'X', b: '1' }])
  const poisoned = []
  await importTabular('__proto__,x\nv,w', createTabularCSVImportAdapter(), { commit: (rows) => { poisoned.push(rows[0]); return { accepted: 1, rejected: 0 } } })
  assert.equal(Object.getPrototypeOf(poisoned[0]), null)
  assert.equal(poisoned[0].__proto__, 'v')
})

test('a CSV export reads back into the columns it came from, whatever their labels', async () => {
  const roundTrip = async (columns, rows) => {
    const table = createDataTable({ columns })
    const request = table.getSnapshot().state.requestState.pendingRequest
    assert.equal(table.synchronizeView(createTabularViewResponse(request, { columns, rows: rows.map((cells, index) => ({ kind: 'leaf', id: `r${index}`, cells })), visibleRowCount: rows.length })).ok, true)
    const { value: { text } } = await exportTabular(table, createTabularCSVExportAdapter())
    table.dispose()
    const read = []
    const result = await importTabular(text, createTabularCSVImportAdapter({ columns }), { commit: (committed) => { read.push(...committed.map((row) => ({ ...row }))); return { accepted: committed.length, rejected: 0 } } })
    assert.equal(result.ok, true)
    assert.deepEqual([read, result.value.issueCount], [rows, 0], text)
  }
  await roundTrip([{ id: 'c0', label: '+/- change' }, { id: 'c1', label: '@handle' }], [{ c0: '1', c1: '=x' }])
  await roundTrip([{ id: 'first', label: 'Name' }, { id: 'last', label: 'Name' }], [{ first: 'A', last: 'B' }])
  await roundTrip([{ id: 'a', label: 'b' }, { id: 'b', label: 'a' }], [{ a: '1', b: '2' }])
  await roundTrip([{ id: 'only', label: 'Only' }], [{ only: 'x' }, { only: '' }, { only: 'y' }, { only: '' }])

  // A header that names a column twice leaves open which value is meant, so its records are reported.
  for (const [text, options, repeated] of [
    ['Name,Name\r\nA,B', { columns: [{ id: 'name', label: 'Name' }] }, 'name'],
    ['name,Name\r\nA,B', { columns: [{ id: 'name', label: 'Name' }] }, 'name'],
    ['Name,Name\r\nA,B', undefined, 'Name'],
  ]) {
    const twice = await importTabular(text, createTabularCSVImportAdapter(options), { commit: () => assert.fail('nothing to commit') })
    assert.equal(twice.ok, true)
    assert.deepEqual([twice.value.issues.map(({ code, columnID }) => [code, columnID]), twice.value.read], [[['duplicate-column', repeated]], 1])
  }
  const wider = []
  await importTabular('Name,,\r\nA,,', createTabularCSVImportAdapter(), { commit: (rows) => { wider.push(rows[0].Name); return { accepted: 1, rejected: 0 } } })
  assert.deepEqual(wider, ['A'], 'the empty columns of a wider sheet name nothing')
})

test('IMPORT-02: errors beyond maxErrors are counted but not kept, and valid rows still commit in chunks', async () => {
  const lines = ['id,qty']
  for (let index = 0; index < 5_000; index += 1) lines.push(index % 2 === 0 ? `${index},bad` : `${index},${index}`)
  const batches = []
  const adapter = {
    ...createTabularCSVImportAdapter(),
    validate: (row, index) => (/^\d+$/u.test(row.qty) ? undefined : [{ rowIndex: index, columnID: 'qty', code: 'not-a-number' }]),
  }
  const result = await importTabular(lines.join('\n'), adapter, {
    chunkSize: 700,
    commit: (rows, batch) => { batches.push([batch, rows.length]); return { accepted: rows.length - 1, rejected: 1 } },
  })
  assert.equal(result.ok, true, JSON.stringify(result))
  assert.equal(result.value.issueCount, 2_500)
  assert.equal(result.value.issues.length, 1_000, 'the default maxErrors')
  assert.equal(result.value.issues[0].rowIndex, 0)
  assert.equal(result.value.invalid, 2_500)
  assert.deepEqual(batches.map((batch) => batch[1]), [700, 700, 700, 400])
  assert.deepEqual([result.value.accepted, result.value.rejected], [2_500 - 4, 4])
  const small = await importTabular(lines.join('\n'), adapter, { maxErrors: 3, commit: (rows) => ({ accepted: rows.length, rejected: 0 }) })
  assert.equal(small.value.issues.length, 3)
  assert.equal(small.value.issueCount, 2_500)
})

test('IMPORT-03: an abort, a throwing commit, a bad commit result and bad options each fail without hiding earlier commits', async () => {
  const csv = 'a\n1\n2\n3\n4'
  const controller = new AbortController()
  const committed = []
  const aborted = await importTabular(csv, createTabularCSVImportAdapter(), {
    chunkSize: 2,
    signal: controller.signal,
    commit: (rows) => { committed.push(rows.length); controller.abort(); return { accepted: rows.length, rejected: 0 } },
  })
  assert.equal(aborted.error.code, 'interchange-aborted')
  assert.deepEqual(committed, [2])
  const thrown = await importTabular(csv, createTabularCSVImportAdapter(), { commit: () => { throw new Error('db down') } })
  assert.equal(thrown.error.code, 'interchange-failed')
  const bad = await importTabular(csv, createTabularCSVImportAdapter(), { commit: (rows) => ({ accepted: rows.length + 1, rejected: 0 }) })
  assert.equal(bad.error.code, 'interchange-failed')
  const commit = () => ({ accepted: 0, rejected: 0 })
  for (const options of [{ commit, chunkSize: 0 }, { commit, maxErrors: -1 }, {}]) {
    const result = await importTabular(csv, createTabularCSVImportAdapter(), options)
    assert.equal(result.error.code, 'invalid-interchange-options', JSON.stringify(options))
  }
})

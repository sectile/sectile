import assert from 'node:assert/strict'
import test from 'node:test'
import { effectScope, shallowRef } from 'vue'
import { useTabularVirtual } from '../.verification-dist/virtual/virtual-tabular.js'

const noSpans = { count: 0, cells: new Map(), diagnostics: [], diagnosticCount: 0 }
const tableProjection = (ids, generation) => ({
  generation,
  rows: ids.map((id) => ({ kind: 'leaf', id, cells: { name: id } })),
  columns: { start: [], center: ['name'], end: [] },
  spans: noSpans,
  rowSelection: { kind: 'explicit-rows', rowIDs: [] },
  expansion: [],
})

function mountVirtual(onError) {
  let projection = tableProjection(['a', 'b'], 1)
  const snapshot = shallowRef({ state: {} })
  const scope = effectScope()
  const controller = { snapshot, getProjection: () => projection, dispatch: () => ({ ok: true }) }
  scope.run(() => useTabularVirtual({ controller, scrollport: shallowRef(null), rowExtent: 20, onError }))
  return {
    scope,
    move(next) { projection = next; snapshot.value = { state: {} } },
  }
}

test('useTabularVirtual reports a projection its layouts cannot follow and recovers on the next one', () => {
  const errors = []
  const virtual = mountVirtual((error) => errors.push(error))
  // Repeated row identities cannot be a layout, neither by reconciliation nor by building it again.
  virtual.move(tableProjection(['a', 'a'], 2))
  assert.ok(errors.length >= 2, 'the failed reconciliation and the failed rebuild are both reported')
  assert.ok(errors.every((error) => typeof error.code === 'string' && typeof error.message === 'string'))
  errors.length = 0
  virtual.move(tableProjection(['a', 'b', 'c'], 3))
  assert.deepEqual(errors, [], 'a projection the layouts can follow is not an error')
  virtual.scope.stop()
})

test('useTabularVirtual keeps its layout when only the cursor or an edit of a grid moved', () => {
  const columns = { start: [], center: ['name'], end: [] }
  let reads = 0
  const rows = Array.from({ length: 1_000 }, (_, index) => {
    const id = `r${index}`
    const row = { get kind() { reads += 1; return 'leaf' }, id, cells: { name: id } }
    return { row, rowID: id, parentRowID: null, depth: 0, cells: [{ rowID: id, columnID: 'name' }] }
  })
  const grid = { generation: 1, rows, columns, spans: noSpans, spanSemantics: 'visual', cursor: { current: null, preferredColumnID: null }, edit: { kind: 'navigation' }, rowSelection: { kind: 'explicit-rows', rowIDs: [] }, expansion: { expandedRowIDs: [] } }
  let projection = grid
  const view = () => ({ state: { acceptedViewState: { kind: 'none' } } })
  const snapshot = shallowRef(view())
  const scope = effectScope()
  const errors = []
  const virtual = scope.run(() => useTabularVirtual({
    controller: { snapshot, getProjection: () => projection, dispatch: () => ({ ok: true }) },
    scrollport: shallowRef(null), rowExtent: 20, columnWidth: () => 100, onError: (error) => errors.push(error),
  }))
  const show = (next) => { reads = 0; projection = next; snapshot.value = view() }
  assert.ok(reads >= 1_000)
  show({ ...grid, generation: 2, cursor: { current: { rowID: 'r1', columnID: 'name' }, preferredColumnID: 'name' } })
  assert.equal(virtual.spanOf('r1', 2)?.size, 40)
  assert.ok(reads < 200, `${reads} entries read for a cursor that moved`)
  show({ ...grid, generation: 3, rows: rows.slice(1) })
  assert.ok(reads >= 999, 'other rows are another layout')
  assert.equal(virtual.spanOf('r0', 2), null)
  assert.deepEqual(errors, [])
  scope.stop()
})

test('useTabularVirtual writes unhandled failures to the console instead of staying silent', () => {
  const warnings = []
  const warn = console.warn
  console.warn = (message) => warnings.push(String(message))
  try {
    const virtual = mountVirtual(undefined)
    virtual.move(tableProjection(['a', 'a'], 2))
    assert.ok(warnings.length >= 1 && warnings.every((message) => message.startsWith('[Sectile] ')))
    virtual.scope.stop()
  } finally { console.warn = warn }
})

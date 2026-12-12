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

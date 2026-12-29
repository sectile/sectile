import assert from 'node:assert/strict'
import test from 'node:test'
import { findSplitComponentNames, readPublicComponents } from '@sectile/tooling/component-names'
import {
  createDataGridComponents, createDataTableComponents, createDataTreeGridComponents, useDataGrid, useDataTable, useDataTreeGrid,
} from '@sectile/opus'
import { effectScope } from 'vue'

test('a template reaches every prop and event of a public component by its words', async () => {
  const components = await readPublicComponents(new URL('../', import.meta.url))
  assert.ok(Object.keys(components).length > 200)
  assert.deepEqual(findSplitComponentNames(components), [])
  const scope = effectScope()
  try {
    scope.run(() => {
      const source = () => new Promise(() => {})
      for (const parts of [
        createDataTableComponents(useDataTable({ source })), createDataGridComponents(useDataGrid({ source })),
        createDataTreeGridComponents(useDataTreeGrid({ source })),
      ]) assert.deepEqual(findSplitComponentNames(parts), [])
    })
  } finally { scope.stop() }
})

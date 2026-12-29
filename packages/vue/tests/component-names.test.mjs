import assert from 'node:assert/strict'
import test from 'node:test'
import { effectScope } from 'vue'
import { findSplitComponentNames, readPublicComponents } from '@sectile/tooling/component-names'
import { createDataGridComponents, useDataGrid } from '../.verification-dist/tabular/data-grid.js'
import { createDataTableComponents, useDataTable } from '../.verification-dist/tabular/data-table.js'
import { createDataTreeGridComponents, useDataTreeGrid } from '../.verification-dist/tabular/data-tree-grid.js'

test('a name falls apart in a template when it holds a run of capitals', () => {
  const component = { props: ['getID', 'getSourceIDs', 'itemURLs', 'htmlID', 'getId', 'getSourceIds', 'getZIndex', 'xAxis', 'zIndexes'], emits: ['activeIDChange', 'activeIdChange', 'update:modelValue'] }
  assert.deepEqual(findSplitComponentNames({ Part: component, Bare: {} }),
    ['Part getID', 'Part getSourceIDs', 'Part itemURLs', 'Part htmlID', 'Part activeIDChange'])
})

test('a template reaches every prop and event of a public component by its words', async () => {
  const components = await readPublicComponents(new URL('../', import.meta.url), '.verification-dist')
  assert.ok(Object.keys(components).length > 300)
  assert.deepEqual(findSplitComponentNames(components), [])
  const scope = effectScope()
  try {
    scope.run(() => {
      const source = () => new Promise(() => {})
      for (const [name, parts] of Object.entries({
        DataTable: createDataTableComponents(useDataTable({ source })), DataGrid: createDataGridComponents(useDataGrid({ source })),
        DataTreeGrid: createDataTreeGridComponents(useDataTreeGrid({ source })),
      })) {
        assert.ok('rowId' in parts.Cell.props, `${name} has parts that name their row`)
        assert.deepEqual(findSplitComponentNames(parts), [], name)
      }
    })
  } finally { scope.stop() }
})

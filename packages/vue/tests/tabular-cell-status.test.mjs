import assert from 'node:assert/strict'
import test from 'node:test'
import { createTestWindow } from './happy-dom.mjs'

const browserWindow = createTestWindow({ url: 'https://sectile.dev/' })
Object.assign(globalThis, { window: browserWindow, document: browserWindow.document, Node: browserWindow.Node, Element: browserWindow.Element, HTMLElement: browserWindow.HTMLElement, HTMLTableElement: browserWindow.HTMLTableElement, HTMLTableCellElement: browserWindow.HTMLTableCellElement, HTMLInputElement: browserWindow.HTMLInputElement, HTMLSelectElement: browserWindow.HTMLSelectElement, HTMLTextAreaElement: browserWindow.HTMLTextAreaElement, SVGElement: browserWindow.SVGElement, Event: browserWindow.Event, MouseEvent: browserWindow.MouseEvent, KeyboardEvent: browserWindow.KeyboardEvent, AbortController: browserWindow.AbortController, MutationObserver: browserWindow.MutationObserver, ResizeObserver: browserWindow.ResizeObserver })
const { createApp, h, nextTick } = await import('vue')
const { useDataTable, createDataTableComponents } = await import('../.verification-dist/tabular/data-table.js')
const { useDataTreeGrid, createDataTreeGridComponents } = await import('../.verification-dist/tabular/data-tree-grid.js')

const columns = [{ id: 'name' }, { id: 'score' }]
const response = (request, rows) => ({ protocolVersion: 1, requestID: request.requestID, sourceGeneration: request.sourceGeneration, queryRevision: request.queryRevision, expansionRevision: request.expansionRevision, viewRevision: request.requestID, access: request.access, matchingLeafCount: { kind: 'known', value: rows.length }, visibleRowCount: { kind: 'known', value: rows.length }, rows, columnSchema: { revision: request.columnSchemaRevision, columns, headers: [] }, removedRowIDs: [] })
const leaves = [{ kind: 'leaf', id: 'a', cells: { name: 'Alpha', score: 1 } }, { kind: 'leaf', id: 'b', cells: { name: 'Beta', score: 2 } }]
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const waitFor = async (read, expected) => { for (let index = 0; index < 40; index += 1) { if (read() === expected) return; await sleep(0) } assert.equal(read(), expected) }
const cell = (rowID, columnID = 'score') => ({ rowID, columnID })

test('a cell shows its status through attributes and slot scope, links its error, and reload reaches the host', async () => {
  let table
  const reloads = []
  const host = document.createElement('div')
  document.body.append(host)
  const app = createApp({ setup() {
    table = useDataTable({ source: (request) => response(request, leaves), onCellReload: (details) => reloads.push(details) })
    const DataTable = createDataTableComponents(table)
    return () => h(DataTable.Provider, null, { default: () => h(DataTable.Root, null, { default: () => h(DataTable.Body, null, {
      default: ({ row }) => [
        h(DataTable.Cell, { column: 'name' }, { default: () => row.cells.name }),
        h(DataTable.Cell, { column: 'score' }, { default: ({ cellState, cellError, errorID, reload }) => [
          String(row.cells.score),
          cellState === 'error' ? h('span', { id: errorID, 'data-error': String(cellError) }, h('button', { type: 'button', onClick: reload }, 'again')) : undefined,
        ] }),
      ],
    }) }) })
  } })
  app.mount(host)
  try {
    await waitFor(() => table.status.value, 'ready')
    await nextTick()
    const target = () => host.querySelector('[data-row-id="a"] [data-column-id="score"]')
    const sibling = () => host.querySelector('[data-row-id="a"] [data-column-id="name"]')
    assert.equal(target().hasAttribute('data-state'), false)

    assert.equal(table.dispatch({ type: 'set-cell-status', cell: cell('a'), status: 'loading' }).ok, true)
    await nextTick()
    assert.deepEqual([target().getAttribute('data-state'), target().getAttribute('aria-busy')], ['loading', 'true'])
    assert.equal(sibling().hasAttribute('data-state'), false)
    assert.equal(host.querySelector('[data-row-id="b"] [data-column-id="score"]').hasAttribute('data-state'), false)

    assert.equal(table.dispatch({ type: 'set-cell-status', cell: cell('a'), status: 'error', error: 'offline' }).ok, true)
    await nextTick()
    assert.equal(target().getAttribute('data-state'), 'error')
    const description = target().querySelector('[data-error]')
    assert.equal(description.getAttribute('data-error'), 'offline')
    assert.equal(target().getAttribute('aria-describedby'), description.id, 'the cell points at the description the slot rendered')

    description.querySelector('button').click()
    assert.equal(reloads.length, 1)
    assert.deepEqual(reloads[0].cell, cell('a'))
    assert.equal(typeof reloads[0].sourceGeneration, 'number')
    assert.equal(target().getAttribute('data-state'), 'error', 'reloading is the host\'s to answer')

    assert.equal(table.dispatch({ type: 'clear-cell-status', cell: cell('a') }).ok, true)
    await nextTick()
    assert.equal(target().hasAttribute('data-state'), false)
    assert.equal(target().hasAttribute('aria-describedby'), false)
    assert.equal(target().querySelector('[data-error]'), null)
  } finally { app.unmount(); host.remove() }
})

test('a group row slot reports loading while its children load and error with retry after a failed expansion', async () => {
  let table
  let mode = 'collapsed'
  const seen = []
  const groupColumns = [{ id: 'name' }]
  const group = (expanded) => ({ kind: 'group', id: 'g1', parentGroupID: null, depth: 0, expanded, cells: { name: 'Group' } })
  const host = document.createElement('div')
  document.body.append(host)
  const app = createApp({ setup() {
    table = useDataTreeGrid({ source: (request) => {
      if (mode === 'fail') throw new Error('children unavailable')
      const rows = mode === 'open' ? [group(true), { kind: 'leaf', id: 'l1', cells: { name: 'Leaf' } }] : [group(false)]
      return { ...response(request, rows), columnSchema: { revision: request.columnSchemaRevision, columns: groupColumns, headers: [] } }
    } })
    const Grid = createDataTreeGridComponents(table)
    return () => h(Grid.Provider, null, { default: () => h(Grid.Root, null, { default: () => h(Grid.Body, null, {
      default: ({ row, groupStatus, retry }) => { if (row.kind === 'group') seen.push(groupStatus); return h(Grid.Cell, { column: 'name' }, () => [row.cells.name, groupStatus === 'error' ? h('button', { type: 'button', 'data-retry': '', onClick: retry }, 'retry') : undefined]) },
    }) }) })
  } })
  app.mount(host)
  try {
    await waitFor(() => table.status.value, 'ready')
    await nextTick()
    const row = () => host.querySelector('[data-row-id="g1"][data-part="row"]')
    assert.equal(row().hasAttribute('data-state'), false)

    mode = 'fail'
    assert.equal(table.dispatch({ type: 'set-expansion', expansion: ['g1'] }).ok, true)
    await waitFor(() => table.requestState.value.kind, 'failed')
    await nextTick()
    assert.equal(seen.includes('error'), true, 'the slot saw the failure')
    assert.deepEqual([row().getAttribute('data-state'), row().hasAttribute('aria-busy')], ['error', false])

    mode = 'open'
    host.querySelector('[data-retry]').click()
    await waitFor(() => table.status.value, 'ready')
    await nextTick()
    assert.equal(row().hasAttribute('data-state'), false, 'the children arrived')
    assert.equal(host.querySelector('[data-row-id="l1"]') !== null, true)
  } finally { app.unmount(); host.remove() }
})

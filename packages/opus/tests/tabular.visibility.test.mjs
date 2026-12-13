import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { Window } from 'happy-dom'

globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__ ??= { emit() {} }
const window = new Window({ url: 'https://sectile.test/table' })
after(async () => {
  await window.happyDOM.abort()
  await window.happyDOM.close()
})
Object.assign(globalThis, {
  window, document: window.document, Node: window.Node, Element: window.Element, HTMLElement: window.HTMLElement,
  HTMLInputElement: window.HTMLInputElement, SVGElement: window.SVGElement, Event: window.Event, KeyboardEvent: window.KeyboardEvent,
  MutationObserver: window.MutationObserver, HTMLTableCellElement: window.HTMLTableCellElement,
  HTMLTableElement: window.HTMLTableElement, HTMLTableRowElement: window.HTMLTableRowElement,
  HTMLTableSectionElement: window.HTMLTableSectionElement, ResizeObserver: window.ResizeObserver,
})
const { createApp, h } = await import('vue')
const { TabularColumnVisibility, TabularExpandAll, TabularGroupPath, useDataTable, useDataGrid, useDataTreeGrid } = await import('@sectile/opus')
const { reactive } = await import('vue')

const columns = [{ id: 'name' }, { id: 'team' }, { id: 'score' }]
const leaf = { kind: 'leaf', id: 'a', cells: { name: 'Ann', team: 'x', score: 1 } }
const groups = [
  { kind: 'group', id: 'g1', parentGroupID: null, depth: 0, expanded: false, cells: { name: 'North', team: null, score: null } },
  { kind: 'group', id: 'g2', parentGroupID: null, depth: 0, expanded: false, cells: { name: 'South', team: null, score: null } },
]
const responseOf = rows => request => ({
  protocolVersion: 1, requestID: request.requestID, sourceGeneration: request.sourceGeneration, queryRevision: request.queryRevision,
  expansionRevision: request.expansionRevision, viewRevision: request.requestID, access: request.access,
  matchingLeafCount: { kind: 'known', value: 1 }, visibleRowCount: { kind: 'known', value: rows.length }, rows,
  columnSchema: { revision: request.columnSchemaRevision, columns, headers: [] }, removedRowIDs: [],
})
const labels = [{ id: 'name', label: 'Name' }, { id: 'team', label: 'Team' }, { id: 'score', label: 'Score' }]
const settle = () => new Promise(resolve => setTimeout(resolve, 30))

function controllerOf(use, rows = [leaf]) {
  const response = responseOf(rows)
  const controller = use({ source: response })
  const snapshot = controller.getSnapshot()
  const state = (snapshot.tabular ?? snapshot).state
  const synced = controller.synchronizeView(response(state.requestState.pendingRequest))
  assert.equal(synced.ok, true, JSON.stringify(synced.error))
  return controller
}

function mount(t, render) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = createApp({ render })
  app.mount(container)
  t.after(() => { app.unmount(); container.remove() })
  return container
}

for (const [name, use] of [['table', useDataTable], ['grid', useDataGrid], ['tree grid', useDataTreeGrid]]) {
  test(`the column visibility control shows and hides the columns of a ${name} and keeps the last one`, async t => {
    const controller = controllerOf(use)
    const container = mount(t, () => h(TabularColumnVisibility, { controller, columns: labels }))
    const columnsOf = () => {
      const { start, center, end } = controller.getProjection().columns
      return [...start, ...center, ...end]
    }
    assert.deepEqual(columnsOf(), ['name', 'team', 'score'])
    container.querySelector('button').click()
    await settle()
    const group = document.querySelector('[role="group"][aria-label="Columns"], [data-scope="checkbox-group"][data-part="root"]')
    assert.notEqual(group, null, 'the list is a named checkbox group')
    const boxes = () => [...document.querySelectorAll('[data-scope="checkbox-group"][data-part="item"]')]
    const item = text => boxes().find(box => box.textContent.includes(text))
    assert.equal(boxes().length, 3)
    assert.equal(boxes().every(box => box.getAttribute('aria-checked') === 'true'), true)
    item('Team').click()
    await settle()
    assert.deepEqual(columnsOf(), ['name', 'score'])
    assert.equal(item('Team').getAttribute('aria-checked'), 'false')
    item('Score').click()
    await settle()
    assert.deepEqual(columnsOf(), ['name'])
    const last = item('Name')
    assert.equal(last.getAttribute('aria-disabled') === 'true' || last.hasAttribute('disabled'), true, 'the last visible column cannot be hidden')
    item('Team').click()
    await settle()
    assert.deepEqual(columnsOf().sort(), ['name', 'team'])
  })
}

test('a selection column does not count as a visible column, so the last data column stays', async t => {
  const schema = [{ id: '$select' }, ...columns]
  const row = { ...leaf, cells: { ...leaf.cells, $select: null } }
  const response = request => ({ ...responseOf([row])(request), columnSchema: { revision: request.columnSchemaRevision, columns: schema, headers: [] } })
  const controller = useDataTable({ source: response })
  const synced = controller.synchronizeView(response(controller.getSnapshot().state.requestState.pendingRequest))
  assert.equal(synced.ok, true, JSON.stringify(synced.error))
  const container = mount(t, () => h(TabularColumnVisibility, { controller, columns: labels }))
  container.querySelector('button').click()
  await settle()
  const item = text => [...document.querySelectorAll('[data-scope="checkbox-group"][data-part="item"]')].find(box => box.textContent.includes(text))
  item('Team').click()
  await settle()
  item('Score').click()
  await settle()
  const { start, center, end } = controller.getProjection().columns
  assert.deepEqual([...start, ...center, ...end].sort(), ['$select', 'name'], 'the selection column stays beside the one data column')
  const last = item('Name')
  assert.equal(last.getAttribute('aria-disabled') === 'true' || last.hasAttribute('disabled'), true, 'the last data column cannot be hidden')
})

test('the expand-all control opens and closes every loaded group of a tree grid', async t => {
  const controller = controllerOf(useDataTreeGrid, groups)
  const container = mount(t, () => h(TabularExpandAll, { controller }))
  const button = container.querySelector('button')
  assert.equal(button.textContent.trim(), 'Expand all')
  button.click()
  await settle()
  assert.deepEqual([...controller.getProjection().expansion.expandedRowIDs].sort(), ['g1', 'g2'])
  assert.equal(button.textContent.trim(), 'Collapse all')
  button.click()
  await settle()
  assert.deepEqual(controller.getProjection().expansion.expandedRowIDs, [])
  assert.equal(button.textContent.trim(), 'Expand all')
})

test('the expand-all control finds the open rows by lookup, not by scanning the open list for each row', async t => {
  const ids = Array.from({ length: 50 }, (_, index) => `row-${index}`)
  const open = Object.assign([...ids], { includes() { throw new Error('the open list is scanned per row') } })
  const controller = {
    snapshot: { value: 0 },
    getProjection: () => ({ rows: ids.map(id => ({ kind: 'leaf', id })), detailExpansion: open }),
    dispatch() {},
  }
  const container = mount(t, () => h(TabularExpandAll, { controller, target: 'details' }))
  await settle()
  assert.equal(container.querySelector('button').textContent.trim(), 'Collapse all', 'every loaded row is open')
})

test('removing a group from the path moves focus to a neighbouring chip, and to the grid when the path empties', async t => {
  const state = reactive({ groups: ['region', 'team', 'role'].map(columnID => ({ columnID })) })
  const controller = {
    dispatch(event) {
      state.groups = event.type === 'set-groups' ? [] : state.groups.filter(group => group.columnID !== event.columnID)
    },
  }
  const container = mount(t, () => h('div', [
    h(TabularGroupPath, { groups: state.groups, controller }),
    h('div', { 'data-scope': 'data-tree-grid', 'data-part': 'root', tabindex: '-1' }),
  ]))
  const buttons = () => Array.from(container.querySelectorAll('ol button'))
  const press = async button => {
    button.focus()
    button.click()
    await settle()
  }
  assert.equal(buttons().length, 4, 'three chips and the clear button')

  await press(buttons()[1])
  assert.deepEqual(state.groups.map(group => group.columnID), ['region', 'role'])
  assert.equal(document.activeElement, buttons()[1], 'the chip that took its place holds focus')
  assert.equal(document.activeElement.textContent.includes('role'), true)

  await press(buttons()[1])
  assert.equal(document.activeElement, buttons()[0], 'the last chip leaves focus on the one before it')

  await press(buttons()[0])
  assert.equal(container.querySelector('ol'), null, 'the path is gone with its last group')
  assert.equal(document.activeElement, container.querySelector('[data-part="root"]'), 'focus moved to the grid, not the page')

  state.groups = [{ columnID: 'region' }, { columnID: 'team' }]
  await settle()
  await press(buttons().at(-1))
  assert.equal(document.activeElement, container.querySelector('[data-part="root"]'), 'clearing the groups moves focus to the grid')
})

test('the expand-all control opens the detail row of every loaded row', async t => {
  const controller = controllerOf(useDataTable)
  const container = mount(t, () => h(TabularExpandAll, { controller, target: 'details' }))
  container.querySelector('button').click()
  await settle()
  assert.deepEqual(controller.getProjection().detailExpansion, ['a'])
})

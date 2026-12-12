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
const { createApp, h, nextTick, reactive } = await import('vue')
const { DataTable, DataGrid, TabularColumnMenu, TabularFilterPopover, TabularFilterSummary, createTableData, useDataTable } = await import('@sectile/opus')

const settle = (ms = 30) => new Promise(resolve => setTimeout(resolve, ms))

function mount(t, render) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = createApp({ render })
  app.mount(container)
  t.after(() => { app.unmount(); container.remove() })
  return container
}

const headerTitles = container => Array.from(container.querySelectorAll('[data-part="column-header"] .opus-tabular-heading__label')).map(node => node.textContent)
const firstRowValues = container => Array.from(container.querySelector('tbody [data-part="row"], [data-part="body"] [data-part="row"]')?.querySelectorAll('[data-part="cell"]') ?? []).map(node => node.textContent.trim())

async function chooseFromMenu(container, column, item) {
  const trigger = container.querySelector(`button[aria-label="${column} column options"]`)
  trigger.click()
  await settle()
  // Every column keeps its own menu in the document; the trigger names the one that opened.
  const menu = document.getElementById(trigger.getAttribute('aria-controls'))
  assert.notEqual(menu, null, 'the trigger controls its menu')
  const entry = Array.from(menu.querySelectorAll('[role="menuitem"]')).find(node => node.textContent.trim() === item)
  assert.notEqual(entry, undefined, `the ${column} menu offers "${item}"`)
  entry.click()
  await settle()
}

const people = createTableData({
  columns: [{ id: 'a', label: 'Alpha' }, { id: 'b', label: 'Beta' }, { id: 'c', label: 'Gamma' }],
  rows: [{ id: 'r1', cells: { a: 'a1', b: 'b1', c: 'c1' } }, { id: 'r2', cells: { a: 'a2', b: 'b2', c: 'c2' } }],
})

for (const [name, component] of [['table', DataTable], ['grid', DataGrid]]) {
  test(`a local ${name} follows the column menu: a move, a hide and a pin change the header and every cell`, async t => {
    const container = mount(t, () => h(component, { data: people, label: 'People', columnMenu: TabularColumnMenu }))
    await settle()
    assert.deepEqual(headerTitles(container), ['Alpha', 'Beta', 'Gamma'])

    await chooseFromMenu(container, 'Gamma', 'Move to start')
    assert.deepEqual(headerTitles(container), ['Gamma', 'Alpha', 'Beta'])
    assert.deepEqual(firstRowValues(container), ['c1', 'a1', 'b1'])

    await chooseFromMenu(container, 'Alpha', 'Hide column')
    assert.deepEqual(headerTitles(container), ['Gamma', 'Beta'])
    assert.deepEqual(firstRowValues(container), ['c1', 'b1'])

    await chooseFromMenu(container, 'Gamma', 'Pin to end')
    assert.deepEqual(headerTitles(container), ['Beta', 'Gamma'])
    assert.deepEqual(firstRowValues(container), ['b1', 'c1'])
    const pinned = Array.from(container.querySelectorAll('[data-part="column-header"]')).map(node => node.getAttribute('data-pinned'))
    assert.deepEqual(pinned, [null, 'end'], 'the pinned header is the last one and carries the pin')
    const cells = Array.from(container.querySelector('[data-part="row"]:not([data-part="header-row"])').querySelectorAll('[data-part="cell"]'))
    assert.equal(cells.at(-1).getAttribute('data-pinned'), 'end')
  })
}

test('a selection column stays first while the data columns move', async t => {
  const container = mount(t, () => h(DataTable, { data: people, label: 'People', columnMenu: TabularColumnMenu, selectionMode: 'multiple' }))
  await settle()
  await chooseFromMenu(container, 'Gamma', 'Move to start')
  const headers = Array.from(container.querySelectorAll('[data-part="column-header"]'))
  assert.equal(headers[0].getAttribute('data-header-node-id'), '$select')
  assert.deepEqual(headerTitles(container), ['Gamma', 'Alpha', 'Beta'])
})

test('removing matching rows while a filter holds moves the page back to the last page that is left', async t => {
  const rows = Array.from({ length: 100 }, (_, index) => ({
    id: `row-${index}`, cells: { name: index % 4 === 0 ? `match ${index}` : `other ${index}` },
  }))
  const state = reactive({ data: createTableData({ columns: [{ id: 'name', label: 'Name' }], rows }) })
  const errors = []
  const container = mount(t, () => h(DataTable, {
    data: state.data, label: 'Rows', pageSize: 10, filterPopover: TabularFilterPopover, onError: error => errors.push(error),
  }))
  await settle()
  container.querySelector('button[aria-label="Filter Name"]').click()
  await settle()
  const search = document.querySelector('input[type="search"]')
  search.value = 'match'
  search.dispatchEvent(new window.Event('input', { bubbles: true }))
  await settle(400)
  const names = () => Array.from(container.querySelectorAll('[data-part="body"] [data-part="row"]')).map(row => row.textContent.trim())
  assert.equal(names().length, 10, 'the first page of the 25 matches holds ten rows')

  const pageButton = number => Array.from(container.querySelectorAll('nav button')).find(button => button.textContent.trim() === String(number))
  pageButton(3).click()
  await settle()
  assert.equal(names().length, 5, 'the third page holds the last five matches')

  const matching = rows.filter(row => String(row.cells.name).startsWith('match'))
  // The last ten matches go, so the rows the third page showed are gone and a stale page would show them.
  const removed = new Set(matching.slice(15).map(row => row.id))
  state.data = createTableData({ columns: state.data.columns, rows: rows.filter(row => !removed.has(row.id)) })
  await settle(100)
  assert.deepEqual(errors, [])
  assert.equal(container.querySelector('nav [aria-current="page"]').textContent.trim(), '2', 'the page moves back to the second page')
  assert.deepEqual(names(), ['match 40', 'match 44', 'match 48', 'match 52', 'match 56'], 'the second page of the fifteen matches loaded')
})

const summaryColumns = [{ id: 'name', capabilities: ['filter'] }, { id: 'team', capabilities: ['filter'] }, { id: 'score', capabilities: ['filter'] }]
const summaryResponse = request => ({
  protocolVersion: 1, requestID: request.requestID, sourceGeneration: request.sourceGeneration, queryRevision: request.queryRevision,
  expansionRevision: request.expansionRevision, viewRevision: request.requestID, access: request.access,
  matchingLeafCount: { kind: 'known', value: 1 }, visibleRowCount: { kind: 'known', value: 1 },
  rows: [{ kind: 'leaf', id: 'a', cells: { name: 'Ann', team: 'x', score: 1 } }],
  columnSchema: { revision: request.columnSchemaRevision, columns: summaryColumns, headers: [] }, removedRowIDs: [],
})

function mountSummary(t, names) {
  const controller = useDataTable({ source: summaryResponse })
  assert.equal(controller.synchronizeView(summaryResponse(controller.getSnapshot().state.requestState.pendingRequest)).ok, true)
  for (const column of names) {
    controller.dispatch({ type: 'set-filter', filter: { id: column, scope: 'column', columnID: column, predicate: 'contains', value: column === 'name' ? 'an' : 'x' } })
  }
  const container = mount(t, () => h('div', [
    h('div', { class: 'opus-tabular-toolbar' }, h(TabularFilterSummary, { controller, labels: { name: 'Name', team: 'Team', score: 'Score' } })),
  ]))
  return { controller, container }
}

const chipButtons = container => Array.from(container.querySelectorAll('.opus-tabular-filter-summary button'))

test('a filter chip names its text and its action, and removing it keeps focus on the chip that takes its place', async t => {
  const { container } = mountSummary(t, ['name', 'team'])
  await settle()
  const [first, second, clear] = chipButtons(container)
  assert.equal(first.getAttribute('aria-label'), 'Name: an, remove filter')
  assert.ok(first.getAttribute('aria-label').includes(first.textContent.trim()), 'the name holds the visible text')
  assert.equal(clear.textContent.trim(), 'Clear all filters')
  first.focus()
  first.click()
  await settle()
  assert.equal(document.activeElement, chipButtons(container)[0], 'the next chip takes focus')
  assert.equal(chipButtons(container)[0].getAttribute('aria-label'), second.getAttribute('aria-label'))
})

test('removing the last chip moves focus to the clear button', async t => {
  const { container } = mountSummary(t, ['name', 'team'])
  await settle()
  chipButtons(container)[1].click()
  await settle()
  const remaining = chipButtons(container)
  assert.equal(remaining.length, 2)
  assert.equal(document.activeElement, remaining[1], 'the clear button takes focus after the last chip')
})

test('removing the only chip moves focus to the filter button of its column', async t => {
  const container = mount(t, () => h(DataTable, { data: people, label: 'People', filterPopover: TabularFilterPopover }))
  await settle()
  container.querySelector('button[aria-label="Filter Beta"]').click()
  await settle()
  const search = document.querySelector('input[type="search"]')
  search.value = 'b1'
  search.dispatchEvent(new window.Event('input', { bubbles: true }))
  await settle(400)
  const remove = container.querySelector('.opus-tabular-filter-summary button')
  assert.notEqual(remove, null, 'the active filter shows a chip')
  remove.click()
  await settle()
  assert.equal(container.querySelector('.opus-tabular-filter-summary'), null)
  assert.equal(document.activeElement?.getAttribute('data-opus-tabular-filter'), 'b')
})

for (const [name, component] of [['table', DataTable], ['grid', DataGrid]]) {
  test(`a ${name} cell with an empty value hydrates the server markup without a mismatch`, async t => {
    const { createSSRApp } = await import('vue')
    const { renderToString } = await import('vue/server-renderer')
    const data = createTableData({
      columns: [{ id: 'title', label: 'Title' }, { id: 'due', label: 'Due', type: 'date' }],
      rows: [{ id: 'r1', cells: { title: 'Open shelf', due: null } }, { id: 'r2', cells: { title: 'On loan', due: '2026-12-24' } }],
    })
    const render = () => h(component, { data, label: 'Books' })
    const container = document.createElement('div')
    container.innerHTML = await renderToString(createSSRApp({ render }))
    document.body.append(container)
    const warnings = []
    const warn = console.warn
    console.warn = (...args) => { warnings.push(args.map(String).join(' ')) }
    const app = createSSRApp({ render })
    t.after(() => { console.warn = warn; app.unmount(); container.remove() })
    app.mount(container)
    await settle()
    console.warn = warn
    assert.deepEqual(warnings.filter(text => text.includes('Hydration')), [])
    assert.deepEqual(Array.from(container.querySelectorAll('[data-part="cell"]')).map(cell => cell.textContent.trim()), ['Open shelf', '', 'On loan', '2026-12-24'])
  })
}

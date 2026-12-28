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
  getComputedStyle: window.getComputedStyle.bind(window),
})
const { createApp, h, nextTick, reactive, shallowRef } = await import('vue')
const {
  DataTable, DataGrid, TabularColumnMenu, TabularCopyButton, TabularExportMenu, TabularFilterPopover, TabularFilterSummary,
  createDataTableComponents, createTableData, createTabularCSVExportAdapter, useDataTable,
} = await import('@sectile/opus')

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

test('the column menu states a direction and leaves the rule, the comparator and the cycle to Tabular', async t => {
  const menuColumns = [
    { id: 'rank', capabilities: ['sort'], sortRemovable: false, sortComparator: 'number' },
    { id: 'name', capabilities: ['sort'] },
  ]
  const answer = request => ({
    protocolVersion: 1, requestID: request.requestID, sourceGeneration: request.sourceGeneration, queryRevision: request.queryRevision,
    expansionRevision: request.expansionRevision, viewRevision: request.requestID, access: request.access,
    matchingLeafCount: { kind: 'known', value: 1 }, visibleRowCount: { kind: 'known', value: 1 },
    rows: [{ kind: 'leaf', id: 'a', cells: { rank: 9, name: 'Ann' } }],
    columnSchema: { revision: request.columnSchemaRevision, columns: menuColumns, headers: [] }, removedRowIDs: [],
  })
  const controller = useDataTable({ source: answer })
  assert.equal(controller.synchronizeView(answer(controller.getSnapshot().state.requestState.pendingRequest)).ok, true)
  const container = mount(t, () => h('div', menuColumns.map(({ id }) => h(TabularColumnMenu, {
    column: id, columnState: controller.getSnapshot().state.columnState, controller, sortable: true,
  }))))
  const sorts = () => controller.getSnapshot().state.query.sort.map(rule => ({ ...rule }))
  const choose = async (column, item) => {
    await chooseFromMenu(container, column, item)
    await settle()
  }
  await choose('rank', 'Sort descending')
  assert.deepEqual(sorts(), [{ id: 'rank', columnID: 'rank', direction: 'descending', comparator: 'number', nulls: 'last' }], 'the column comparator, not text')
  await choose('name', 'Sort ascending')
  assert.deepEqual(sorts().map(rule => rule.columnID), ['name'], 'an explicit direction replaces the other rules')
  await choose('rank', 'Sort ascending')
  await choose('name', 'Sort descending')
  await choose('rank', 'Sort ascending')
  assert.deepEqual(sorts().map(rule => `${rule.columnID}:${rule.comparator}`), ['rank:number'])
  // A column that cannot be removed keeps its rule, so its menu does not offer to clear it.
  const itemsOf = async column => {
    const trigger = container.querySelector(`button[aria-label="${column} column options"]`)
    trigger.click()
    await settle()
    const labels = Array.from(document.getElementById(trigger.getAttribute('aria-controls')).querySelectorAll('[role="menuitem"]')).map(node => node.textContent.trim())
    trigger.click()
    await settle()
    return labels
  }
  assert.equal((await itemsOf('rank')).includes('Clear sort'), false)
  await choose('name', 'Sort ascending')
  assert.equal((await itemsOf('name')).includes('Clear sort'), true, 'a removable sorted column still offers it')
})

test('hiding a column from its menu leaves keyboard focus on a neighbouring header instead of the page', async t => {
  const container = mount(t, () => h(DataTable, { data: people, label: 'People', columnMenu: TabularColumnMenu }))
  await settle()
  container.querySelector('button[aria-label="Beta column options"]').focus()
  await chooseFromMenu(container, 'Beta', 'Hide column')
  await settle()
  assert.deepEqual(headerTitles(container), ['Alpha', 'Gamma'])
  const active = document.activeElement
  assert.notEqual(active, document.body, 'focus did not fall to the page')
  assert.equal(container.contains(active), true)
  assert.equal(active.closest('[data-part="column-header"]')?.textContent.includes('Gamma'), true, 'the header that took its place holds focus')
})

test('Ctrl+A in a local grid reports the selectable rows it covers, so a controlled selection is not lost', async t => {
  const data = createTableData({
    columns: [{ id: 'a', label: 'Alpha' }],
    rows: ['r1', 'r2', 'r3', 'r4', 'r5'].map(id => ({ id, cells: { a: id } })),
  })
  const state = reactive({ selected: ['r1'] })
  const reported = []
  const container = mount(t, () => h(DataGrid, {
    data, label: 'Rows', selectionMode: 'multiple', pageSize: 2, selected: state.selected, isRowSelectable: row => row.id !== 'r3',
    'onUpdate:selected': next => { reported.push(next); state.selected = [...next] },
  }))
  await settle()
  const cell = container.querySelector('[data-part="body"] [data-part="cell"]:not([data-column-id="$select"])') ?? container.querySelector('[data-part="cell"]')
  cell.focus()
  cell.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'a', ctrlKey: true, bubbles: true, cancelable: true }))
  await settle()
  assert.deepEqual(reported.at(-1), ['r1', 'r2', 'r4', 'r5'], 'every selectable row of every page, not an empty list')
  assert.deepEqual(state.selected, ['r1', 'r2', 'r4', 'r5'])
})

/** A Table controller whose accepted view declares `columns`, as a source answers it. */
function readyController(columns, headers = []) {
  const answer = request => ({
    protocolVersion: 1, requestID: request.requestID, sourceGeneration: request.sourceGeneration, queryRevision: request.queryRevision,
    expansionRevision: request.expansionRevision, viewRevision: request.requestID, access: request.access,
    matchingLeafCount: { kind: 'known', value: 1 }, visibleRowCount: { kind: 'known', value: 1 },
    rows: [{ kind: 'leaf', id: 'r1', cells: Object.fromEntries(columns.map(column => [column.id, column.id])) }],
    columnSchema: { revision: request.columnSchemaRevision, columns, headers }, removedRowIDs: [],
  })
  const controller = useDataTable({ source: answer })
  const synchronized = controller.synchronizeView(answer(controller.getSnapshot().state.requestState.pendingRequest))
  assert.equal(synchronized.ok, true, synchronized.ok ? '' : JSON.stringify(synchronized.error))
  return controller
}

/** Which items the menu of `column` leaves disabled, by the id the menu gives them. */
async function disabledMenuItems(container, column) {
  const trigger = container.querySelector(`button[aria-label="${column} column options"]`)
  trigger.click()
  await settle()
  const items = Array.from(document.getElementById(trigger.getAttribute('aria-controls')).querySelectorAll('[role="menuitem"]'))
  const disabled = items.filter(node => node.getAttribute('aria-disabled') === 'true').map(node => node.getAttribute('data-sectile-menu-id'))
  trigger.click()
  await settle()
  return disabled.filter(id => id.startsWith('move-'))
}

const menuOf = (column, controller) => h(TabularColumnMenu, { column, columnState: controller.getSnapshot().state.columnState, controller })

test('the column menu follows the order Tabular displays a pin region in, not the order of the pin list', async t => {
  const controller = readyController([{ id: 'a', initialPin: 'start' }, { id: 'b', initialPin: 'start' }, { id: 'c' }])
  assert.equal(controller.dispatch({ type: 'move-column', columnID: 'b', target: 'start' }).ok, true)
  assert.deepEqual(controller.getProjection().columns.start, ['b', 'a'], 'Tabular displays the moved column first')
  const container = mount(t, () => h('div', ['a', 'b'].map(column => menuOf(column, controller))))
  await settle()
  assert.deepEqual(await disabledMenuItems(container, 'b'), ['move-start', 'move-earlier'], 'the first displayed column cannot move earlier')
  assert.deepEqual(await disabledMenuItems(container, 'a'), ['move-later', 'move-end'], 'the last displayed column cannot move later')
})

test('the selection column is never a sibling of a data column: it neither blocks nor receives a move', async t => {
  const controller = readyController([{ id: '$select', leading: true }, { id: 'a', initialPin: 'start' }, { id: 'b', initialPin: 'start' }, { id: 'c' }])
  const container = mount(t, () => h('div', ['a', 'b'].map(column => menuOf(column, controller))))
  await settle()
  assert.deepEqual(await disabledMenuItems(container, 'a'), ['move-start', 'move-earlier'], 'the first data column is already first')
  await chooseFromMenu(container, 'b', 'Move to start')
  assert.deepEqual(controller.getProjection().columns.start, ['$select', 'b', 'a'], 'the data column goes next to the selection column, not before it')
  await chooseFromMenu(container, 'a', 'Move to start')
  assert.deepEqual(controller.getProjection().columns.start, ['$select', 'a', 'b'])
})

test('the column menu offers only the moves Tabular accepts when the header groups bind a column', async t => {
  const headers = [
    { kind: 'group', id: 'team', children: [{ kind: 'column', id: 'a-h', columnID: 'a' }, { kind: 'column', id: 'b-h', columnID: 'b' }, { kind: 'column', id: 'c-h', columnID: 'c' }] },
    { kind: 'column', id: 'd-h', columnID: 'd' },
  ]
  const columns = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }]
  const controller = readyController(columns, headers)
  const container = mount(t, () => h('div', ['a', 'b', 'c', 'd'].map(column => menuOf(column, controller))))
  await settle()
  // A group keeps its members together, so its first and last member stop at its edges and d, the only top-level column, has no sibling to pass.
  assert.deepEqual(await disabledMenuItems(container, 'a'), ['move-start', 'move-earlier'])
  assert.deepEqual(await disabledMenuItems(container, 'b'), [])
  assert.deepEqual(await disabledMenuItems(container, 'c'), ['move-later', 'move-end'])
  assert.deepEqual(await disabledMenuItems(container, 'd'), ['move-start', 'move-earlier', 'move-later', 'move-end'])
  // Every item the menu leaves enabled is a move Tabular accepts.
  const moves = { 'move-start': 'start', 'move-earlier': 'previous', 'move-later': 'next', 'move-end': 'end' }
  for (const column of ['a', 'b', 'c', 'd']) {
    const disabled = await disabledMenuItems(container, column)
    for (const [item, target] of Object.entries(moves)) {
      if (disabled.includes(item)) continue
      assert.equal(readyController(columns, headers).dispatch({ type: 'move-column', columnID: column, target }).ok, true, `${column} offers "${item}", which Tabular rejects`)
    }
  }
})

test('pinning a data column to the start keeps the selection column ahead of it in the same region', async t => {
  const controller = readyController([{ id: '$select', leading: true }, { id: 'a' }, { id: 'b' }, { id: 'c' }])
  assert.deepEqual(controller.getProjection().columns.start, [], 'nothing is pinned yet, so the selection column sits in the centre')
  const container = mount(t, () => h('div', ['a', 'b'].map(column => menuOf(column, controller))))
  await settle()
  await chooseFromMenu(container, 'b', 'Pin to start')
  assert.deepEqual(controller.getProjection().columns.start, ['$select', 'b'], 'the selection column is pinned with the column, so it stays first')
  assert.deepEqual(controller.getProjection().columns.center, ['a', 'c'])
  await chooseFromMenu(container, 'a', 'Pin to start')
  assert.deepEqual(controller.getProjection().columns.start, ['$select', 'a', 'b'])
  await chooseFromMenu(container, 'a', 'Unpin')
  await chooseFromMenu(container, 'b', 'Unpin')
  assert.deepEqual(controller.getProjection().columns.start, [], 'the last pinned data column takes the selection column back to the centre')
  assert.deepEqual(controller.getProjection().columns.center, ['$select', 'a', 'b', 'c'])
})

test('a local table pins its selection column with the first data column pinned from a menu', async t => {
  const container = mount(t, () => h(DataTable, { data: people, label: 'People', columnMenu: TabularColumnMenu, selectionMode: 'multiple' }))
  await settle()
  const pins = () => Array.from(container.querySelectorAll('[data-part="column-header"]')).map(node => `${node.getAttribute('data-header-node-id')}:${node.getAttribute('data-pinned')}`)
  assert.deepEqual(pins(), ['$select:null', 'a:null', 'b:null', 'c:null'])
  await chooseFromMenu(container, 'Gamma', 'Pin to start')
  assert.deepEqual(pins(), ['$select:start', 'c:start', 'a:null', 'b:null'])
})

test('a filter with an id of its own is the filter of its column in the header and in the menu', async t => {
  const data = createTableData({
    columns: [{ id: 'a', label: 'Alpha' }, { id: 'b', label: 'Beta' }],
    rows: [{ id: 'r1', cells: { a: 'one', b: 'x' } }, { id: 'r2', cells: { a: 'two', b: 'y' } }],
  })
  const container = mount(t, () => h(DataTable, {
    data, label: 'People', columnMenu: TabularColumnMenu, filterPopover: TabularFilterPopover,
    defaultQuery: { sort: [], grouping: [], filters: [{ id: 'f1', scope: 'column', columnID: 'a', predicate: 'contains', value: 'one', enabled: true }] },
  }))
  await settle()
  const marked = () => Array.from(container.querySelectorAll('[data-opus-tabular-filter]')).map(button => `${button.getAttribute('data-opus-tabular-filter')}:${button.hasAttribute('data-active')}`)
  const rows = () => container.querySelectorAll('[data-part="body"] [data-part="row"]').length
  assert.deepEqual([rows(), marked()], [1, ['a:true', 'b:false']])
  await chooseFromMenu(container, 'Alpha', 'Clear filter')
  await settle()
  assert.deepEqual([rows(), marked()], [2, ['a:false', 'b:false']])
})

// A pinned column takes a fixed size so its sticky offset is known; the default of 120 pixels leaves a title of
// a header with sort, filter and menu buttons almost no room, so a local table gives it the room those buttons need.
for (const [name, component] of [['table', DataTable], ['grid', DataGrid]]) {
  test(`a pinned column of a local ${name} is as wide as its title and header buttons need`, async t => {
    const data = createTableData({
      columns: [{ id: 'a', label: 'Alpha', pin: 'start' }, { id: 'b', label: 'Beta' }, { id: 'c', label: 'Gamma' }],
      rows: [{ id: 'r1', cells: { a: 'a1', b: 'b1', c: 'c1' } }],
    })
    const container = mount(t, () => h(component, { data, label: 'People', columnMenu: TabularColumnMenu, filterPopover: TabularFilterPopover }))
    await settle()
    const root = container.querySelector('[data-part="root"]')
    const style = root.getAttribute('style') ?? ''
    // The sort, filter and column menu buttons: 72 pixels for the title, 28 for each button and 24 of padding.
    const floor = 72 + 28 * 3 + 24
    const sizes = Array.from(style.matchAll(/--sectile-column-size-\d+:\s*(\d+(?:\.\d+)?)px/g), match => Number(match[1]))
    assert.ok(sizes.length > 0, `the layout writes the column sizes, style is "${style}"`)
    assert.ok(sizes[0] >= floor, `the pinned column is ${sizes[0]} pixels wide, below the ${floor} its header needs`)
  })
}

// The header floor is Opus's default for a column that declares no width of its own: a column that declares a
// `maxSize` below it or a `size` below it keeps what it declared, and the table still builds its rows.
for (const [name, component] of [['table', DataTable], ['grid', DataGrid]]) {
  test(`a column of a local ${name} that declares a size or a maxSize below the header floor keeps it`, async t => {
    const data = createTableData({
      columns: [{ id: 'a', label: 'Alpha', pin: 'start', maxSize: 100 }, { id: 'b', label: 'Beta', pin: 'start', size: 90 }, { id: 'c', label: 'Gamma', pin: 'start' }],
      rows: [{ id: 'r1', cells: { a: 'a1', b: 'b1', c: 'c1' } }],
    })
    const container = mount(t, () => h(component, { data, label: 'People', columnMenu: TabularColumnMenu, filterPopover: TabularFilterPopover }))
    await settle()
    assert.deepEqual(firstRowValues(container), ['a1', 'b1', 'c1'], 'the rows render')
    const style = container.querySelector('[data-part="root"]').getAttribute('style') ?? ''
    const sizes = Array.from(style.matchAll(/--sectile-column-size-\d+:\s*(\d+(?:\.\d+)?)px/g), match => Number(match[1]))
    assert.deepEqual(sizes.slice(0, 3), [100, 90, 72 + 28 * 3 + 24], `the sizes are ${sizes} in "${style}"`)
  })
}

test('an export lists the columns in the order the table displays them', async t => {
  const blobs = []
  const { createObjectURL, revokeObjectURL } = URL
  const { createElement } = document
  URL.createObjectURL = blob => { blobs.push(blob); return 'blob:test' }
  URL.revokeObjectURL = () => {}
  document.createElement = name => {
    const element = createElement.call(document, name)
    if (name === 'a') element.click = () => {}
    return element
  }
  t.after(() => { URL.createObjectURL = createObjectURL; URL.revokeObjectURL = revokeObjectURL; document.createElement = createElement })
  const data = createTableData({
    columns: [{ id: 'a', label: 'Alpha', pin: 'start' }, { id: 'b', label: 'Beta', pin: 'start' }, { id: 'c', label: 'Gamma' }],
    rows: [{ id: 'r1', cells: { a: 'a1', b: 'b1', c: 'c1' } }],
  })
  const container = mount(t, () => h(DataTable, { data, label: 'People', columnMenu: TabularColumnMenu, exportMenu: TabularExportMenu }))
  await settle()
  await chooseFromMenu(container, 'Beta', 'Move to start')
  assert.deepEqual(headerTitles(container), ['Beta', 'Alpha', 'Gamma'])
  container.querySelector('.opus-tabular-export button').click()
  await settle()
  document.querySelector('[role="menuitem"]').click()
  await settle()
  assert.equal(blobs.length, 1, 'the export produced one file')
  assert.equal((await blobs[0].text()).split('\n')[0].trim(), 'Beta,Alpha,Gamma', 'the file lists the columns as the table shows them')
})

test('Ctrl+A in a local grid that keeps its own selection checks the selectable rows it reports and no others', async t => {
  const data = createTableData({
    columns: [{ id: 'a', label: 'Alpha' }],
    rows: ['r1', 'r2', 'r3', 'r4', 'r5'].map(id => ({ id, cells: { a: id } })),
  })
  const reported = []
  const container = mount(t, () => h(DataGrid, {
    data, label: 'Rows', selectionMode: 'multiple', pageSize: 5, isRowSelectable: row => row.id !== 'r3',
    'onUpdate:selected': next => { reported.push([...next]) },
  }))
  await settle()
  container.querySelector('[data-part="body"] [data-part="cell"]:not([data-column-id="$select"])').focus()
  document.activeElement.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'a', ctrlKey: true, bubbles: true, cancelable: true }))
  await settle()
  assert.deepEqual(reported, [['r1', 'r2', 'r4', 'r5']], 'one report of the selectable rows')
  const checked = Array.from(container.querySelectorAll('[data-part="body"] [data-part="row"]')).map(row =>
    `${row.textContent.trim()}:${row.querySelector('input[type="checkbox"]').checked}`)
  assert.deepEqual(checked, ['r1:true', 'r2:true', 'r3:false', 'r4:true', 'r5:true'], 'the checkboxes show what was reported')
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

/** A filtered table on its third page of three, which a change of the rows then leaves with only two pages. */
async function mountFilteredThirdPage(t) {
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
  Array.from(container.querySelectorAll('nav button')).find(button => button.textContent.trim() === '3').click()
  await settle()
  const names = () => Array.from(container.querySelectorAll('[data-part="body"] [data-part="row"]')).map(row => row.textContent.trim())
  assert.equal(names().length, 5, 'the third page holds the last five of the 25 matches')
  return { rows, state, errors, container, names }
}

// The rows that match after the change: the first twelve of the 25.
const stillMatching = id => Number(id.slice(4)) < 48

test('a deep change of the cells under a filter moves the page back instead of requesting a page that is gone', async t => {
  const { state, errors, container, names } = await mountFilteredThirdPage(t)
  for (const row of state.data.rows) if (!stillMatching(row.id)) row.cells.name = `other ${row.id}`
  await settle(100)
  assert.deepEqual(errors, [])
  assert.equal(container.querySelector('[data-state="error"]'), null, 'the table did not fail to load')
  assert.equal(container.querySelector('nav [aria-current="page"]').textContent.trim(), '2', 'twelve matches make two pages')
  assert.deepEqual(names(), ['match 40', 'match 44'], 'the second page of the twelve matches loaded')
})

test('replacing the rows with the same IDs and fewer matches moves the page back', async t => {
  const { rows, state, errors, container, names } = await mountFilteredThirdPage(t)
  state.data = createTableData({
    columns: state.data.columns,
    rows: rows.map(row => ({ id: row.id, cells: { name: stillMatching(row.id) && row.cells.name.startsWith('match') ? row.cells.name : `other ${row.id}` } })),
  })
  await settle(100)
  assert.deepEqual(errors, [])
  assert.equal(container.querySelector('[data-state="error"]'), null, 'the table did not fail to load')
  assert.equal(container.querySelector('nav [aria-current="page"]').textContent.trim(), '2')
  assert.deepEqual(names(), ['match 40', 'match 44'])
})

const bodyValues = (container, column) => Array.from(container.querySelectorAll(`[data-part="body"] [data-column-id="${column}"]`)).map(node => node.textContent.trim())

test('an export and a copy take the cells as they show after a change in place', async t => {
  let exporter, copied
  const navigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { clipboard: { writeText: async text => { copied = text } } } })
  t.after(() => { navigator ? Object.defineProperty(globalThis, 'navigator', navigator) : delete globalThis.navigator })
  const exportMenu = { props: ['exporter'], setup: props => () => { exporter = props.exporter; return null } }
  for (const defaultQuery of [undefined, { sort: [{ id: 'rank', columnID: 'rank', direction: 'ascending', comparator: 'number' }], filters: [], groups: [], aggregates: [], pivots: [] }]) {
    const data = reactive(createTableData({
      columns: [{ id: 'name', label: 'Name' }, { id: 'rank', label: 'Rank', type: 'number' }],
      rows: Array.from({ length: 4 }, (_, index) => ({ id: `r${index}`, cells: { name: `n${index}`, rank: index } })),
    }))
    const container = mount(t, () => h(DataGrid, { data, label: 'Rows', pageSize: 2, exportMenu, copyButton: TabularCopyButton, ...defaultQuery ? { defaultQuery } : {} }))
    await settle()
    const read = async scope => (await exporter(createTabularCSVExportAdapter(), { scope })).value.text.trim().split(/\r?\n/).slice(1)
    assert.deepEqual([await read('view'), await read('all-matching')], [['n0,0', 'n1,1'], ['n0,0', 'n1,1', 'n2,2', 'n3,3']])
    data.rows[0].cells.name = 'shown'
    data.rows[3].cells.name = 'on another page'
    await settle()
    assert.deepEqual(bodyValues(container, 'name'), ['shown', 'n1'])
    assert.deepEqual([await read('view'), await read('all-matching')], [['shown,0', 'n1,1'], ['shown,0', 'n1,1', 'n2,2', 'on another page,3']])
    container.querySelector('[data-part="body"] [data-part="cell"]').click()
    await settle()
    container.querySelector('.opus-tabular-copy button').click()
    await settle()
    assert.equal(copied, 'shown')
  }
})

test('a sorted table follows the cells it sorts by and reads no others when one changes', async t => {
  const reads = { note: 0, rank: 0 }
  const rows = Array.from({ length: 40 }, (_, index) => {
    const values = { note: `note ${index}`, rank: index + 1 }
    return { id: `r${index}`, cells: Object.defineProperties({}, Object.fromEntries(Object.keys(values).map(key => [key, {
      enumerable: true, get() { reads[key] += 1; return values[key] }, set(value) { values[key] = value },
    }]))) }
  })
  const data = reactive(createTableData({ columns: [{ id: 'note', label: 'Note' }, { id: 'rank', label: 'Rank', type: 'number', sortFirstDirection: 'ascending' }], rows }))
  const sort = columnID => ({ sort: [{ id: columnID, columnID, direction: 'ascending', comparator: columnID === 'rank' ? 'number' : 'text' }], filters: [], groups: [], aggregates: [], pivots: [] })
  const state = shallowRef(sort('rank'))
  const container = mount(t, () => h(DataTable, { data, label: 'Rows', pageSize: 3, query: state.value }))
  await settle()
  assert.deepEqual(bodyValues(container, 'note'), ['note 0', 'note 1', 'note 2'])

  data.rows[30].cells.note = 'changed on another page'
  // The assignment has read the old value, so the count starts behind it.
  Object.assign(reads, { note: 0, rank: 0 })
  await settle()
  assert.deepEqual(reads, { note: 0, rank: 0 }, 'a cell that neither sorts nor shows costs nothing')

  data.rows[30].cells.rank = 0
  await settle()
  assert.deepEqual(bodyValues(container, 'note'), ['changed on another page', 'note 0', 'note 1'], 'a cell that sorts moves its row')

  // The view under the new rule is read before this change of a cell, which still has to move its row.
  state.value = sort('note')
  await nextTick()
  data.rows[39].cells.note = 'a first note'
  await settle()
  assert.deepEqual(bodyValues(container, 'note'), ['a first note', 'changed on another page', 'note 0'])
})

test('merged cells and the width of a cell follow a change in place without a query', async t => {
  const data = reactive(createTableData({
    columns: [{ id: 'team', label: 'Team', rowSpan: true }, { id: 'note', label: 'Note', colSpan: ({ cells }) => cells.wide ? 2 : 1 }, { id: 'wide', label: 'Wide', type: 'boolean' }],
    rows: ['a', 'a', 'b'].map((team, index) => ({ id: `r${index}`, cells: { team, note: `n${index}`, wide: false } })),
  }))
  const container = mount(t, () => h(DataTable, { data, label: 'Rows' }))
  await settle()
  const spans = (column, name) => Array.from(container.querySelectorAll(`[data-part="body"] [data-column-id="${column}"]`)).map(cell => [cell.textContent.trim(), cell.getAttribute(name)])
  assert.deepEqual(spans('team', 'rowspan'), [['a', '2'], ['b', null]])
  data.rows[1].cells.team = 'b'
  data.rows[2].cells.wide = true
  await settle()
  assert.deepEqual(spans('team', 'rowspan'), [['a', null], ['b', '2']])
  assert.deepEqual(spans('note', 'colspan'), [['n0', null], ['n1', null], ['n2', '2']])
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

const chipButtons = container => Array.from(container.querySelectorAll('.opus-tabular-filter-summary li:not([data-overflow]) button'))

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

// A table built from parts puts its summary wherever the page wants it, not inside the local-data toolbar.
function mountPartsSummary(t, names) {
  const controller = useDataTable({ source: summaryResponse })
  assert.equal(controller.synchronizeView(summaryResponse(controller.getSnapshot().state.requestState.pendingRequest)).ok, true)
  for (const column of names) {
    controller.dispatch({ type: 'set-filter', filter: { id: column, scope: 'column', columnID: column, predicate: 'contains', value: 'x' } })
  }
  return mount(t, () => h('div', [
    h(TabularFilterSummary, { controller, labels: { name: 'Name', team: 'Team' } }),
    h('div', { 'data-opus-tabular-scroll': '' }, ['name', 'team'].map(column => h(TabularFilterPopover, { controller, column, label: `Filter ${column}` }))),
  ]))
}

test('removing the only chip of a summary outside the toolbar moves focus to the filter button of its column', async t => {
  const container = mountPartsSummary(t, ['team'])
  await settle()
  chipButtons(container)[0].click()
  await settle()
  assert.equal(container.querySelector('.opus-tabular-filter-summary'), null)
  assert.equal(document.activeElement?.getAttribute('data-opus-tabular-filter'), 'team')
})

test('clearing every chip of a summary outside the toolbar moves focus to a filter button beside it', async t => {
  const container = mountPartsSummary(t, ['name', 'team'])
  await settle()
  chipButtons(container)[2].click()
  await settle()
  assert.equal(container.querySelector('.opus-tabular-filter-summary'), null)
  assert.equal(document.activeElement?.getAttribute('data-opus-tabular-filter'), 'name')
})

test('two tables built from parts under one parent each return focus to their own filter button', async t => {
  const tables = [0, 1].map(() => {
    const controller = useDataTable({ source: summaryResponse })
    assert.equal(controller.synchronizeView(summaryResponse(controller.getSnapshot().state.requestState.pendingRequest)).ok, true)
    controller.dispatch({ type: 'set-filter', filter: { id: 'name', scope: 'column', columnID: 'name', predicate: 'contains', value: 'an' } })
    return controller
  })
  const container = mount(t, () => h('div', tables.flatMap((controller, index) => [
    h(TabularFilterSummary, { controller, labels: { name: 'Name' } }),
    h(TabularFilterPopover, { controller, column: 'name', label: `Filter ${index}` }),
  ])))
  await settle()
  const summaries = container.querySelectorAll('.opus-tabular-filter-summary')
  summaries[1].querySelector('button').click()
  await settle()
  assert.equal(document.activeElement?.getAttribute('aria-label'), 'Filter 1', 'the second table does not move focus into the first')
})

test('clearing the filters returns focus to the first filter button in document order, however the columns were moved', async t => {
  const container = mount(t, () => h(DataTable, { data: people, label: 'People', filterPopover: TabularFilterPopover, columnMenu: TabularColumnMenu }))
  await settle()
  container.querySelector('button[aria-label="Filter Beta"]').click()
  await settle()
  const search = document.querySelector('input[type="search"]')
  search.value = 'b1'
  search.dispatchEvent(new window.Event('input', { bubbles: true }))
  await settle(400)
  await chooseFromMenu(container, 'Gamma', 'Move to start')
  assert.deepEqual(headerTitles(container), ['Gamma', 'Alpha', 'Beta'])
  const buttons = chipButtons(container)
  buttons.at(-1).click()
  await settle()
  assert.equal(container.querySelector('.opus-tabular-filter-summary'), null)
  assert.equal(document.activeElement?.getAttribute('data-opus-tabular-filter'), 'c', 'the first button of the header, not the first one mounted')
})

test('a filter component of the application that renders its own button still gets focus back from the summary', async t => {
  const Custom = {
    props: ['controller', 'column', 'label'],
    setup: props => () => h('button', {
      'data-opus-tabular-filter': props.column,
      onClick: () => props.controller.dispatch({ type: 'set-filter', filter: { id: props.column, scope: 'column', columnID: props.column, predicate: 'contains', value: 'b1' } }),
    }, props.label),
  }
  const container = mount(t, () => h(DataTable, { data: people, label: 'People', filterPopover: Custom }))
  await settle()
  container.querySelector('button[data-opus-tabular-filter="b"]').click()
  await settle(400)
  const remove = chipButtons(container)[0]
  assert.notEqual(remove, undefined, 'the filter shows a chip')
  remove.click()
  await settle()
  assert.equal(document.activeElement?.getAttribute('data-opus-tabular-filter'), 'b')
})

test('a filter popover that is given another controller after it mounted gives its button to that controller', async t => {
  const make = () => {
    const controller = useDataTable({ source: summaryResponse })
    assert.equal(controller.synchronizeView(summaryResponse(controller.getSnapshot().state.requestState.pendingRequest)).ok, true)
    controller.dispatch({ type: 'set-filter', filter: { id: 'name', scope: 'column', columnID: 'name', predicate: 'contains', value: 'an' } })
    return controller
  }
  const [first, second] = [make(), make()]
  const current = shallowRef(first)
  const container = mount(t, () => h('div', [
    h(TabularFilterSummary, { controller: second, labels: { name: 'Name' } }),
    h(TabularFilterPopover, { controller: current.value, column: 'name', label: 'Filter name' }),
  ]))
  await settle()
  current.value = second
  await settle()
  chipButtons(container)[0].click()
  await settle()
  assert.equal(document.activeElement?.getAttribute('aria-label'), 'Filter name')
})

test('the summary does not return focus to the filter button of a table nested in a row of its own table', async t => {
  const make = () => {
    const controller = useDataTable({ source: summaryResponse })
    assert.equal(controller.synchronizeView(summaryResponse(controller.getSnapshot().state.requestState.pendingRequest)).ok, true)
    return controller
  }
  const [outer, nested] = [make(), make()]
  outer.dispatch({ type: 'set-filter', filter: { id: 'name', scope: 'column', columnID: 'name', predicate: 'contains', value: 'an' } })
  const Outer = createDataTableComponents(outer)
  const Nested = createDataTableComponents(nested)
  const container = mount(t, () => h('div', [
    h(TabularFilterSummary, { controller: outer, labels: { name: 'Name' } }),
    // The outer table has no filter button for the column; the one it holds in a row belongs to the table nested there.
    h(Outer.Provider, null, () => h(Outer.Root, { 'aria-label': 'Outer' }, () => h(Nested.Provider, null, () => h(Nested.Root, { 'aria-label': 'Nested' }, () => h('button', { 'data-opus-tabular-filter': 'name' }, 'nested'))))),
  ]))
  await settle()
  chipButtons(container)[0].click()
  await settle()
  assert.equal(container.querySelector('.opus-tabular-filter-summary'), null)
  assert.notEqual(document.activeElement?.getAttribute('data-opus-tabular-filter'), 'name', 'focus does not go into the nested table')
})

test('the range inputs of a filter popover are named after the column, not after the popover button', async t => {
  const data = createTableData({
    columns: [{ id: 'score', label: 'Score', type: 'number' }, { id: 'due', label: 'Due date', type: 'date' }],
    rows: [{ id: 'r1', cells: { score: 1, due: '2026-01-02' } }],
  })
  const container = mount(t, () => h(DataTable, { data, label: 'Tasks', filterPopover: TabularFilterPopover }))
  await settle()
  const panel = async column => {
    container.querySelector(`button[aria-label="Filter ${column}"]`).click()
    await settle()
    const title = Array.from(document.querySelectorAll('[data-part="title"]')).find(node => node.textContent.trim() === `Filter ${column}`)
    assert.notEqual(title, undefined, 'the panel keeps the button name as its title')
    return title.closest('[role="dialog"]')
  }
  const inputNames = async column => Array.from((await panel(column)).querySelectorAll('input')).map(input => input.getAttribute('aria-label'))
  assert.deepEqual(await inputNames('Score'), ['Score minimum', 'Score maximum'])
  // The date filter is a calendar, named after the column and not after the popover button.
  const grid = (await panel('Due date')).querySelector('[data-scope="range-calendar"][role="grid"]')
  assert.notEqual(grid, null)
  assert.equal(grid.getAttribute('aria-label'), 'Due date')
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

test('removing the only chip moves focus to the filter button of its own table when two tables share a container', async t => {
  const container = mount(t, () => h('div', [
    h(DataTable, { data: people, label: 'First', filterPopover: TabularFilterPopover }),
    h(DataTable, { data: people, label: 'Second', filterPopover: TabularFilterPopover }),
  ]))
  await settle()
  const regions = Array.from(container.querySelectorAll('[data-opus-tabular-scroll]'))
  assert.equal(regions.length, 2)
  regions[1].querySelector('button[aria-label="Filter Beta"]').click()
  await settle()
  const search = document.querySelector('input[type="search"]')
  search.value = 'b1'
  search.dispatchEvent(new window.Event('input', { bubbles: true }))
  await settle(400)
  const summaries = container.querySelectorAll('.opus-tabular-filter-summary')
  assert.equal(summaries.length, 1, 'only the second table is filtered')
  summaries[0].querySelector('button').click()
  await settle()
  assert.equal(container.querySelector('.opus-tabular-filter-summary'), null)
  assert.equal(document.activeElement?.getAttribute('data-opus-tabular-filter'), 'b')
  assert.equal(regions[1].contains(document.activeElement), true, 'focus stays in the table whose chip was removed')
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

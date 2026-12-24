import assert from 'node:assert/strict'
import test from 'node:test'
import { createTestWindow } from './happy-dom.mjs'

const browserWindow = createTestWindow({ url: 'https://sectile.dev/' })
Object.assign(globalThis, { window: browserWindow, document: browserWindow.document, Node: browserWindow.Node, Element: browserWindow.Element, HTMLElement: browserWindow.HTMLElement, HTMLTableElement: browserWindow.HTMLTableElement, HTMLTableCellElement: browserWindow.HTMLTableCellElement, HTMLInputElement: browserWindow.HTMLInputElement, HTMLSelectElement: browserWindow.HTMLSelectElement, HTMLTextAreaElement: browserWindow.HTMLTextAreaElement, SVGElement: browserWindow.SVGElement, Event: browserWindow.Event, MouseEvent: browserWindow.MouseEvent, KeyboardEvent: browserWindow.KeyboardEvent, AbortController: browserWindow.AbortController, MutationObserver: browserWindow.MutationObserver, ResizeObserver: browserWindow.ResizeObserver })
const { createApp, h, nextTick, shallowRef } = await import('vue')
const {
  useDataTable,
  createDataTableComponents,
} = await import('../.verification-dist/tabular/data-table.js')
const { CheckboxIndicator, CheckboxRoot } = await import('../.verification-dist/checkbox.js')
const gridAPI = await import('../.verification-dist/tabular/data-grid.js')
const treeGridAPI = await import('../.verification-dist/tabular/data-tree-grid.js')

const columns = [{ id: 'name' }, { id: 'role' }]

test('automatic Body renders accepted rows and supplies row identity to nested parts', async () => {
  let source
  const selection = shallowRef({ kind: 'explicit-rows', rowIDs: [] })
  const rowAttributes = shallowRef({ class: 'shipment-row', rowID: 'forged', 'data-row-id': 'forged', as: 'section', asChild: true })
  const app = createApp({
    setup() {
      const controller = useDataTable({ rowSelection: selection, source: async (request) => ({
        ...request,
        viewRevision: 1,
        matchingLeafCount: { kind: 'known', value: 2 },
        visibleRowCount: { kind: 'known', value: 2 },
        rows: [
          { kind: 'leaf', id: 'ada', cells: { name: 'Ada', role: 'Engineer' } },
          { kind: 'leaf', id: 'grace', cells: { name: 'Grace', role: 'Admiral' } },
        ],
        columnSchema: { revision: request.columnSchemaRevision, columns, headers: [] },
        removedRowIDs: [],
      }) })
      const DataTable = createDataTableComponents(controller)
      source = controller
      return () => h(DataTable.Provider, null, {
        default: () => h(DataTable.Root, null, {
          default: () => [
            h(DataTable.Caption, null, () => 'People'),
            h(DataTable.Header, null, () => h(DataTable.HeaderRow, null, () => h(DataTable.ColumnHeader, { column: 'name' }, () => 'Name'))),
            h(DataTable.Body, { rowAttributes: rowAttributes.value }, {
              default: ({ row, rowIndex }) => [
                h(DataTable.Cell, { column: 'name' }, () => `${rowIndex}:${row.cells.name}`),
                h(DataTable.Cell, { column: 'role' }, () => row.cells.role),
                h('td', null, h(DataTable.SelectionControl, { 'aria-label': `Select ${row.cells.name}` })),
              ],
            }),
          ],
        }),
      })
    },
  })
  const host = document.createElement('div')
  document.body.append(host)
  app.mount(host)
  await waitFor(() => source.status.value, 'ready')
  await nextTick()

  assert.equal(host.querySelector('caption')?.textContent, 'People')
  const header = host.querySelector('[data-part="column-header"]')
  assert.equal(host.querySelector('[data-part="header-row"]')?.hasAttribute('data-depth'), false)
  assert.equal(header?.getAttribute('data-header-node-id'), 'name')
  assert.match(header?.id ?? '', /^sectile-tabular-.+-header-s%3Aname$/)
  assert.equal(host.querySelector('td[data-part="cell"]')?.getAttribute('headers'), header?.id)
  assert.deepEqual([...host.querySelectorAll('[data-part="row"]')].map((row) => row.getAttribute('data-row-id')), ['ada', 'grace'])
  const acceptedRows = [...host.querySelectorAll('[data-part="row"]')]
  assert.ok(acceptedRows.every(row => row.tagName === 'TR' && row.classList.contains('shipment-row')))
  rowAttributes.value = { class: 'compact-shipment-row' }; await nextTick()
  assert.ok(acceptedRows.every(row => row.classList.contains('compact-shipment-row') && !row.classList.contains('shipment-row')))
  assert.ok(acceptedRows.every(row => row.isConnected), 'attribute updates preserve canonical row hosts')
  assert.deepEqual([...host.querySelectorAll('[data-part="cell"]')].map((cell) => cell.textContent), ['0:Ada', 'Engineer', '1:Grace', 'Admiral'])
  const selectionControls = () => [...host.querySelectorAll('input[data-part="selection-control"]')]
  assert.deepEqual(selectionControls().map((input) => input.getAttribute('data-row-id')), ['ada', 'grace'])
  selection.value = { kind: 'explicit-rows', rowIDs: ['ada'] }; await nextTick()
  assert.deepEqual(selectionControls().map(input => input.checked), [true, false])

  app.unmount()
  host.remove()
})

test('Tabular selection parts adopt the reusable Checkbox component', async () => {
  let source
  const app = createApp({
    setup() {
      const controller = useDataTable({ source: async (request) => ({
        ...request,
        viewRevision: 1,
        matchingLeafCount: { kind: 'known', value: 4 },
        visibleRowCount: { kind: 'known', value: 4 },
        rows: [
          { kind: 'leaf', id: 'ada', cells: { name: 'Ada', role: 'Engineer' } },
          { kind: 'leaf', id: 'grace', cells: { name: 'Grace', role: 'Admiral' } },
          { kind: 'leaf', id: 'margaret', cells: { name: 'Margaret', role: 'Engineer' } },
          { kind: 'leaf', id: 'radia', cells: { name: 'Radia', role: 'Architect' } },
        ],
        columnSchema: { revision: request.columnSchemaRevision, columns, headers: [] },
        removedRowIDs: [],
      }) })
      const DataTable = createDataTableComponents(controller)
      source = controller
      const selected = (selection, rowID) => selection.kind === 'explicit-rows'
        ? selection.rowIDs.includes(rowID)
        : !selection.excludedRowIDs.includes(rowID)
      const bulkValue = (selection, rows) => {
        const rowIDs = rows.filter((row) => row.kind === 'leaf').map((row) => row.id)
        const count = rowIDs.filter((rowID) => selected(selection, rowID)).length
        return count === 0 ? false : count === rowIDs.length ? true : 'indeterminate'
      }
      const checkbox = (value, label, className) => h(CheckboxRoot, {
        modelValue: value,
        class: className,
        'aria-label': label,
      }, {
        default: ({ isIndeterminate }) => h(CheckboxIndicator, null, () => isIndeterminate ? '−' : '✓'),
      })
      return () => h(DataTable.Provider, null, {
        default: () => h(DataTable.Root, null, {
          default: () => [
            h(DataTable.Header, null, () => h(DataTable.HeaderRow, null, () => h('th', null,
              h(DataTable.BulkSelectionControl, { asChild: true, target: { kind: 'all-matching' } }, {
                default: ({ rowSelection, rows }) => checkbox(bulkValue(rowSelection, rows), 'Select all', 'bulk-checkbox'),
              }),
            ))),
            h(DataTable.Body, null, {
              default: ({ row }) => h('td', null,
                h(DataTable.SelectionControl, { asChild: true }, {
                  default: ({ rowSelection }) => checkbox(selected(rowSelection, row.id), `Select ${row.cells.name}`, 'row-checkbox'),
                }),
              ),
            }),
          ],
        }),
      })
    },
  })
  const host = document.createElement('div')
  document.body.append(host)
  app.mount(host)
  await waitFor(() => source.status.value, 'ready')
  await nextTick()

  const bulk = host.querySelector('.bulk-checkbox')
  const rows = [...host.querySelectorAll('.row-checkbox')]
  assert.equal(bulk?.getAttribute('aria-checked'), 'false')
  assert.deepEqual(rows.map((row) => row.getAttribute('aria-checked')), ['false', 'false', 'false', 'false'])

  rows[0].click()
  await nextTick()
  assert.equal(rows[0].getAttribute('aria-checked'), 'true')
  assert.equal(bulk?.getAttribute('aria-checked'), 'mixed')
  assert.equal(bulk?.textContent, '−')

  rows[3].dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true }))
  await nextTick()
  assert.deepEqual(rows.map((row) => row.getAttribute('aria-checked')), ['true', 'true', 'true', 'true'])
  assert.equal(bulk?.getAttribute('aria-checked'), 'true')

  rows[1].click()
  rows[3].dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true }))
  await nextTick()
  assert.deepEqual(rows.map((row) => row.getAttribute('aria-checked')), ['true', 'false', 'false', 'false'])
  assert.equal(bulk?.getAttribute('aria-checked'), 'mixed')

  bulk?.click()
  await nextTick()
  assert.deepEqual(rows.map((row) => row.getAttribute('aria-checked')), ['true', 'true', 'true', 'true'])
  assert.equal(bulk?.getAttribute('aria-checked'), 'true')

  app.unmount()
  host.remove()
})

for (const profile of ['data-table', 'data-grid', 'data-tree-grid']) {
  const name = profile.split('-').map(part => part[0].toUpperCase() + part.slice(1)).join('')
  const api = profile === 'data-table' ? { useDataTable, createDataTableComponents } : profile === 'data-grid' ? gridAPI : treeGridAPI
  test(`${name} automatic Body and cells track only their consumed slot fields`, async () => {
    const rows = Array.from({ length: 100 }, (_, index) => ({
      kind: 'leaf', id: String(index), cells: { name: `Name ${index}`, role: 'Engineer' },
    }))
    const count = { kind: 'known', value: rows.length }
    let controller
    let retained
    let sourceCalls = 0
    let bodies = 0
    let values = 0
    let selection = 0
    let cursor = 0
    const app = createApp({ setup() {
      controller = api[`use${name}`]({
        defaultAccessState: { kind: 'page', page: 1, itemsPerPage: rows.length, visibleRowCount: null, pagination: null },
        source: request => {
          sourceCalls += 1
          return {
            ...request, viewRevision: sourceCalls, matchingLeafCount: count, visibleRowCount: count, rows,
            columnSchema: { revision: request.columnSchemaRevision, columns, headers: [] }, removedRowIDs: [],
          }
        },
      })
      const parts = api[`create${name}Components`](controller)
      return () => h(parts.Provider, null, { default: () => h(parts.Root, null, {
        default: () => h(parts.Body, null, { default: ({ row }) => {
          bodies += 1
          return [
            h(parts.Cell, { key: 'name', column: 'name' }, slot => {
              values += 1
              return slot.row.cells.name
            }),
            h(parts.Cell, { key: 'role', column: 'role' }, slot => {
              if (row.id !== '0') {
                values += 1
                return slot.row.cells.role
              }
              retained ??= slot
              selection += 1
              return String(slot.rowSelection.rowIDs.includes('0'))
            }),
            ...(profile === 'data-table' || row.id !== '0' ? [] : [
              h(parts.RowSelectionControl, { key: 'cursor', as: 'div' }, slot => {
                cursor += 1
                return slot.cursor.current?.columnID ?? ''
              }),
            ]),
          ]
        } }),
      }) })
    } })
    const host = document.createElement('div'); document.body.append(host)
    try {
      app.mount(host)
      await waitFor(() => controller.status.value, 'ready')
      await nextTick()
      assert.equal(host.querySelectorAll('[data-part="cell"]').length, 200)
      const initialCalls = sourceCalls
      bodies = values = selection = cursor = 0

      assert.equal(controller.dispatch({ type: 'toggle-row-selection', rowID: '0' }).ok, true)
      await nextTick()
      assert.deepEqual([bodies, values, selection], [0, 0, 1])
      assert.equal(host.querySelector('[data-row-id="0"][data-column-id="role"]').textContent, 'true')
      assert.equal(Object.isFrozen(retained), true)
      assert.deepEqual(retained.rowSelection.rowIDs, [])
      assert.equal(Object.hasOwn({ ...retained }, 'rowSelection'), true)

      if (profile !== 'data-table') {
        selection = cursor = 0
        assert.equal(controller.dispatch({ type: 'focus-cell', cell: { rowID: '0', columnID: 'role' } }).ok, true)
        await nextTick()
        assert.deepEqual([bodies, values, selection, cursor], [0, 0, 0, 1])
      }
      selection = cursor = 0
      assert.equal(controller.dispatch({ type: 'set-column-state', columnState: {
        order: ['role', 'name'], hidden: [], pinnedStart: [], pinnedEnd: [],
      } }).ok, true)
      await nextTick()
      assert.deepEqual([bodies, values, selection], [0, 0, 0])
      assert.equal(sourceCalls, initialCalls)
    } finally {
      app.unmount()
      host.remove()
    }
  })

  for (const controlled of [false, true]) test(`${name} publishes accepted column sizes across connection churn (${controlled ? 'controlled' : 'default'})`, async () => {
    const sizes = shallowRef({ name: 100 })
    const visible = shallowRef(true)
    const proposals = []
    let controller
    let root
    const app = createApp({ setup() {
      controller = api[`use${name}`]({
        ...(controlled ? { columnSizeState: sizes } : { defaultColumnSizeState: sizes.value }),
        onColumnSizeStateChange: state => proposals.push(state),
        source: async request => ({ ...request, viewRevision: 1, matchingLeafCount: { kind: 'known', value: 0 }, visibleRowCount: { kind: 'known', value: 0 }, rows: [], columnSchema: { revision: request.columnSchemaRevision, columns, headers: [] }, removedRowIDs: [] }),
      })
      assert.equal(controller.columnSizes.value.name, 100, 'authored sizes are readable before DOM connection')
      const parts = api[`create${name}Components`](controller)
      return () => h(parts.Provider, null, { default: () => visible.value ? h(parts.Root, { ref: value => { root = value } }, {
        default: () => h(parts.Header, null, () => h(parts.HeaderRow, null, () => h(parts.ColumnHeader, { column: 'name' }, () => h(parts.ColumnResizeHandle, { column: 'name' })))),
      }) : null })
    } })
    const host = document.createElement('div'); document.body.append(host)
    try {
      app.mount(host); await waitFor(() => controller.status.value, 'empty-no-data'); await nextTick()
      const handle = host.querySelector('[data-part="column-resize-handle"]')
      assert.ok(handle)
      const accepted = controller.columnSizes.value
      assert.equal(Object.isFrozen(accepted), true)
      root.refresh(); assert.equal(controller.columnSizes.value, accepted, 'refresh preserves immutable size identity')
      handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); await nextTick()
      assert.equal(proposals.at(-1)?.values.name, 108)
      assert.equal(controller.columnSizes.value.name, controlled ? 100 : 108, 'only accepted values are published')
      if (controlled) {
        sizes.value = { name: 200 }; await nextTick()
        assert.equal(controller.columnSizes.value.name, 200)
        assert.equal(handle.getAttribute('aria-valuenow'), '200')
      }
      visible.value = false; await nextTick()
      const disconnected = controller.columnSizes.value
      const count = proposals.length
      handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
      assert.equal(proposals.length, count, 'disconnected handles release their listeners')
      assert.equal(controller.columnSizes.value, disconnected)
      if (controlled) { sizes.value = { name: 240 }; await nextTick() }
      visible.value = true; await nextTick()
      assert.equal(controller.columnSizes.value.name, controlled ? 240 : 100, 'reconnected host consumes current construction options')
      assert.equal(host.querySelector('[data-part="column-resize-handle"]')?.getAttribute('aria-valuenow'), String(controlled ? 240 : 100))
    } finally { app.unmount(); host.remove() }
    const disposed = controller.columnSizes.value
    sizes.value = { name: 272 }; await nextTick()
    assert.equal(controller.columnSizes.value, disposed, 'scope disposal stops the controlled watcher')
  })

  test(`${name} keeps a resized column when only the slot of its root renders again`, async () => {
    const caption = shallowRef('one')
    const rootStyle = shallowRef({ color: 'red' })
    let controller
    let rootRenders = 0
    const app = createApp({ setup() {
      controller = api[`use${name}`]({
        defaultColumnSizeState: { name: 200 },
      })
      // The view is there before the first render, so the root states the layout itself, as in a server render.
      controller.requestView()
      const snapshot = controller.getSnapshot(), request = (snapshot.tabular ?? snapshot).state.requestState.pendingRequest
      assert.equal(controller.synchronizeView({ ...request, viewRevision: 1, matchingLeafCount: { kind: 'known', value: 0 }, visibleRowCount: { kind: 'known', value: 0 }, rows: [], columnSchema: { revision: request.columnSchemaRevision, columns, headers: [] }, removedRowIDs: [] }).ok, true)
      const parts = api[`create${name}Components`](controller)
      return () => {
        rootRenders += 1
        return h(parts.Provider, null, { default: () => h(parts.Root, { style: rootStyle.value }, {
          default: () => h(parts.Header, { title: caption.value }, () => h(parts.HeaderRow, null, () => h(parts.ColumnHeader, { column: 'name' }, () => h(parts.ColumnResizeHandle, { column: 'name' })))),
        }) })
      }
    } })
    const host = document.createElement('div'); document.body.append(host)
    try {
      app.mount(host); await nextTick()
      const root = host.querySelector('[data-part="root"]')
      const size = () => root.style.getPropertyValue('--sectile-column-size-0')
      const resize = async () => {
        host.querySelector('[data-part="column-resize-handle"]').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); await nextTick()
      }
      assert.equal(size(), '200px')
      const renders = rootRenders
      for (const [title, expected] of [['two', '208px'], ['three', '216px']]) {
        await resize()
        assert.equal(size(), expected)
        caption.value = title; await nextTick()
        assert.equal(host.querySelector('[data-part="header"]').getAttribute('title'), title)
        assert.equal(size(), expected)
      }
      assert.equal(rootRenders, renders, 'only the slot rendered')
      rootStyle.value = { color: 'blue' }; await nextTick()
      assert.equal(root.style.color, 'blue')
      assert.equal(size(), '216px')
    } finally { app.unmount(); host.remove() }
  })
}

const waitFor = async (read, expected) => {
  for (let index = 0; index < 30; index += 1) {
    if (read() === expected) return
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
  assert.equal(read(), expected)
}

test('a reorderable ColumnHeader moves with Alt and the arrow keys, keeps focus and announces the move', async () => {
  const reorderColumns = [{ id: 'name', label: 'Name' }, { id: 'role', label: 'Role' }, { id: 'age', label: 'Age' }]
  let controller
  const app = createApp({
    setup() {
      controller = useDataTable({ source: async (request) => ({
        ...request, viewRevision: 1, matchingLeafCount: { kind: 'known', value: 0 }, visibleRowCount: { kind: 'known', value: 0 }, rows: [],
        columnSchema: { revision: request.columnSchemaRevision, columns: reorderColumns, headers: [] }, removedRowIDs: [],
      }) })
      const DataTable = createDataTableComponents(controller)
      return () => h(DataTable.Provider, null, { default: () => h(DataTable.Root, { announceColumnMove: ({ label, position, count }) => `${label} ${position}/${count}` }, {
        default: ({ columns }) => h(DataTable.Header, null, () => h(DataTable.HeaderRow, null, () => columns.map((id) => h(DataTable.ColumnHeader, { key: id, column: id, reorderable: true, tabindex: 0 }, () => id)))),
      }) })
    },
  })
  const host = document.createElement('div'); document.body.append(host)
  try {
    app.mount(host); await waitFor(() => controller.status.value, 'empty-no-data'); await nextTick()
    const order = () => [...host.querySelectorAll('[data-part="column-header"]')].map((header) => header.textContent)
    assert.deepEqual(order(), ['name', 'role', 'age'])
    const header = host.querySelector('[data-part="column-header"]')
    assert.match(header.getAttribute('aria-keyshortcuts'), /Alt\+ArrowRight/)
    header.focus()
    header.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', altKey: true, bubbles: true, cancelable: true }))
    await nextTick()
    assert.deepEqual(order(), ['role', 'name', 'age'])
    assert.equal(document.activeElement.textContent, 'name', 'focus stays on the moved header')
    await new Promise((resolve) => setTimeout(resolve, 600))
    assert.equal(host.querySelector('[role="status"]')?.textContent, 'name 2/3')
  } finally { app.unmount(); host.remove() }
  assert.equal(document.querySelector('[role="status"]'), null, 'unmount removes the live region')
})

test('single mode, unselectable rows, the page control and the exposed cursor methods reach the parts', async () => {
  const people = [{ id: 'ada', cells: { name: 'Ada', role: 'Engineer' } }, { id: 'bob', cells: { name: 'Bob', role: 'Intern' } }, { id: 'cy', cells: { name: 'Cy', role: 'Lead' } }]
  const view = (request) => ({
    ...request, viewRevision: 1, matchingLeafCount: { kind: 'known', value: 3 }, visibleRowCount: { kind: 'known', value: 3 },
    rows: people.map((row) => ({ kind: 'leaf', ...row })), columnSchema: { revision: request.columnSchemaRevision, columns, headers: [] }, removedRowIDs: [],
  })
  const mount = (options, target) => {
    let controller, root
    const app = createApp({
      setup() {
        controller = options.grid ? gridAPI.useDataGrid({ ...options.use, source: async (request) => view(request) }) : useDataTable({ ...options.use, source: async (request) => view(request) })
        const parts = options.grid ? gridAPI.createDataGridComponents(controller) : createDataTableComponents(controller)
        return () => h(parts.Provider, null, { default: () => h(parts.Root, { ref: (value) => { root = value } }, { default: () => [
          h(parts.BulkSelectionControl, { target, 'data-testid': 'bulk' }),
          h(parts.Body, { manual: true }, { default: ({ rows }) => rows.map((row) => h(parts.Row, { key: row.id, rowID: row.id, disabled: row.id === 'cy' }, () => [h(options.grid ? parts.RowSelectionControl : parts.SelectionControl, { rowID: row.id }), h(parts.Cell, { rowID: row.id, column: 'name' }, () => row.cells.name)])) }),
        ] }) })
      },
    })
    return { app, controller: () => controller, root: () => root }
  }
  const host = document.createElement('div'); document.body.append(host)
  const single = mount({ use: { selectionMode: 'single', isRowSelectable: (rowID) => rowID !== 'bob' } }, { kind: 'visible-rows' })
  try {
    single.app.mount(host); await waitFor(() => single.controller().status.value, 'ready'); await nextTick()
    const checkboxes = [...host.querySelectorAll('[data-part="selection-control"]')]
    assert.equal(checkboxes.length, 3)
    assert.deepEqual(checkboxes.map((box) => box.getAttribute('type')), ['radio', 'radio', 'radio'], 'a single selection renders radios')
    const group = new Set(checkboxes.map((box) => box.getAttribute('name')))
    assert.equal(group.size, 1, 'the radios of one table are one native group')
    assert.notEqual([...group][0], null)
    const otherHost = document.createElement('div'); document.body.append(otherHost)
    const other = mount({ use: { selectionMode: 'single' } }, { kind: 'visible-rows' })
    try {
      other.app.mount(otherHost); await waitFor(() => other.controller().status.value, 'ready'); await nextTick()
      const otherNames = new Set([...otherHost.querySelectorAll('[data-part="selection-control"]')].map((box) => box.getAttribute('name')))
      assert.equal(otherNames.size, 1)
      assert.notEqual([...otherNames][0], [...group][0], 'two tables on one page never share a radio group')
    } finally { other.app.unmount(); otherHost.remove() }
    assert.deepEqual(checkboxes.map((box) => box.hasAttribute('disabled') || box.getAttribute('aria-disabled') === 'true'), [false, true, false], 'an unselectable row disables its control')
    const bulk = host.querySelector('[data-part="bulk-selection-control"]')
    assert.ok(bulk.hasAttribute('disabled') || bulk.getAttribute('aria-disabled') === 'true', 'single mode has no page gesture')
    const rows = [...host.querySelectorAll('[data-part="row"]')]
    assert.equal(rows[2].getAttribute('aria-disabled'), 'true', 'a disabled row projects aria-disabled')
    assert.equal(rows[0].hasAttribute('aria-disabled'), false)
    assert.equal(single.root().focusCurrent, undefined, 'a table has no cursor to focus')
  } finally { single.app.unmount(); host.replaceChildren() }
  const grid = mount({ grid: true, use: {} }, { kind: 'visible-rows' })
  try {
    grid.app.mount(host); await waitFor(() => grid.controller().status.value, 'ready'); await nextTick()
    assert.equal(typeof grid.root().focusCurrent, 'function')
    assert.equal(typeof grid.root().requestRevealCell, 'function')
    assert.equal(grid.root().requestRevealRow, undefined, 'only the tree grid reveals rows')
    const bulk = host.querySelector('[data-part="bulk-selection-control"]')
    assert.equal(bulk.hasAttribute('disabled') || bulk.getAttribute('aria-disabled') === 'true', false, 'multiple mode keeps the page gesture')
  } finally { grid.app.unmount(); host.remove() }
})

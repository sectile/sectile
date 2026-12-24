import assert from 'node:assert/strict'
import test from 'node:test'
import { createTestWindow } from './happy-dom.mjs'
const browserWindow = createTestWindow({ url: 'https://sectile.dev/' })
Object.assign(globalThis, { window: browserWindow, document: browserWindow.document, Node: browserWindow.Node, Element: browserWindow.Element, HTMLElement: browserWindow.HTMLElement, HTMLTableElement: browserWindow.HTMLTableElement, HTMLTableCellElement: browserWindow.HTMLTableCellElement, HTMLInputElement: browserWindow.HTMLInputElement, HTMLSelectElement: browserWindow.HTMLSelectElement, HTMLTextAreaElement: browserWindow.HTMLTextAreaElement, SVGElement: browserWindow.SVGElement, Event: browserWindow.Event, MutationObserver: browserWindow.MutationObserver, ResizeObserver: browserWindow.ResizeObserver })
const { createApp, createSSRApp, h, nextTick, shallowRef } = await import('vue')
const { renderToString } = await import('@vue/server-renderer')
const { useDataTable, createDataTableComponents } = await import('../.verification-dist/tabular/data-table.js')

test('[HYD-06] Vue Tabular SSR reserves source ownership and hydrates before resolver execution', async () => {
  let calls = 0
  const component = { setup() { const columns = [{ id: 'name' }]; const controller = useDataTable({ source: (request) => { calls += 1; return { protocolVersion: 1, requestID: request.requestID, sourceGeneration: request.sourceGeneration, queryRevision: request.queryRevision, expansionRevision: request.expansionRevision, viewRevision: 1, access: request.access, matchingLeafCount: { kind: 'known', value: 0 }, visibleRowCount: { kind: 'known', value: 0 }, rows: [], columnSchema: { revision: request.columnSchemaRevision, columns, headers: [] }, removedRowIDs: [] } } }); const DataTable = createDataTableComponents(controller); return () => h(DataTable.Provider, null, { default: () => h(DataTable.Root, null, () => 'Stable') }) } }
  const html = await renderToString(createSSRApp(component))
  assert.match(html, /<table/); assert.match(html, /Stable/); assert.equal(calls, 0)
  const host = document.createElement('div'); host.innerHTML = html; document.body.append(host)
  const warnings = []; const client = createSSRApp(component); client.config.warnHandler = (message) => warnings.push(message); client.mount(host); await nextTick()
  assert.deepEqual(warnings, []); assert.equal(calls, 1); client.unmount(); host.remove()
})

for (const [kind, name] of [['data-table', 'DataTable'], ['data-grid', 'DataGrid'], ['data-tree-grid', 'DataTreeGrid']]) {
  test(`${name} bulk and idle editors seed SSR semantics and retain native and adopted activation`, async () => {
    const api = await import(`../.verification-dist/tabular/${kind}.js`), controllers = []
    const component = { setup() {
      const controller = api[`use${name}`]({ defaultRowSelection: { kind: 'explicit-rows', rowIDs: ['ada'] } })
      controllers.push(controller); assert.equal(controller.requestView().ok, true)
      const raw = controller.getSnapshot(), snapshot = raw.tabular ?? raw, request = snapshot.state.requestState.pendingRequest
      assert.equal(controller.synchronizeView({ ...request, viewRevision: 1,
        matchingLeafCount: { kind: 'known', value: 2 }, visibleRowCount: { kind: 'known', value: 2 },
        rows: [{ kind: 'leaf', id: 'ada', cells: { name: 'Ada' } }, { kind: 'leaf', id: 'grace', cells: { name: 'Grace' } }],
        columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'name' }], headers: [] }, removedRowIDs: [],
      }).ok, true)
      const Members = api[`create${name}Components`](controller), target = { kind: 'all-matching' }
      return () => h(Members.Provider, null, { default: () => h(Members.Root, null, { default: () => [
        h(Members.Header, null, { default: () => h(Members.HeaderRow, null, { default: () =>
          h(Members.ColumnHeader, { column: 'name' }, { default: () => [
        h(Members.BulkSelectionControl, { target, 'aria-label': 'All' }),
        h(Members.BulkSelectionControl, { target, as: 'input', 'aria-label': 'Native all' }),
        h(Members.BulkSelectionControl, { target, disabled: true, 'aria-label': 'Disabled all' }),
        h(Members.BulkSelectionControl, { target: { kind: 'group-leaves', groupID: 'team' }, 'aria-label': 'Group' }),
        h(Members.BulkSelectionControl, { target, asChild: true }, { default: () => h('input', { type: 'checkbox', 'aria-label': 'Adopted' }) }),
          ] }),
        }) }),
        h(Members.Body, null, { default: ({ row }) => h(Members.Cell, { column: 'name' }, { default: () =>
          row.id === 'ada' ? h(Members.Editor, { column: 'name', 'aria-label': 'Edit Ada' })
            : h(Members.Editor, { column: 'name', asChild: true }, { default: () => h('input', { 'aria-label': 'Edit Grace' }) }),
        }) }),
      ] }) })
    } }
    const host = document.createElement('div'); let client
    try {
      host.innerHTML = await renderToString(createSSRApp(component)); document.body.append(host)
      for (const label of ['All', 'Native all', 'Disabled all', 'Adopted']) {
        const control = host.querySelector(`[aria-label="${label}"]`)
        assert.equal(control.getAttribute('role'), 'checkbox'); assert.equal(control.getAttribute('aria-checked'), 'mixed')
      }
      assert.equal(host.querySelector('[aria-label="All"]').type, 'button')
      assert.equal(host.querySelector('[aria-label="Native all"]').type, 'checkbox')
      assert.equal(host.querySelector('[aria-label="Adopted"]').type, 'checkbox')
      assert.equal(host.querySelector('[aria-label="Disabled all"]').disabled, true)
      assert.equal(host.querySelector('[aria-label="Group"]').getAttribute('aria-checked'), 'false')
      for (const label of ['Edit Ada', 'Edit Grace']) assert.equal(host.querySelector(`[aria-label="${label}"]`).hidden, kind !== 'data-table')
      const warnings = []; client = createSSRApp(component); client.config.warnHandler = message => warnings.push(message)
      client.mount(host); await nextTick(); await nextTick(); assert.deepEqual(warnings, [])
      for (const label of ['Edit Ada', 'Edit Grace']) assert.equal(host.querySelector(`[aria-label="${label}"]`).hidden, kind !== 'data-table')
      assert.equal(host.querySelector('[aria-label="Native all"]').indeterminate, true)
      host.querySelector('[aria-label="All"]').click(); await nextTick()
      assert.equal(host.querySelector('[aria-label="All"]').getAttribute('aria-checked'), 'true')
      host.querySelector('[aria-label="Native all"]').click(); await nextTick()
      assert.equal(host.querySelector('[aria-label="All"]').getAttribute('aria-checked'), 'false')
      host.querySelector('[aria-label="Adopted"]').click(); await nextTick()
      assert.equal(host.querySelector('[aria-label="All"]').getAttribute('aria-checked'), 'true')
    } finally { client?.unmount(); host.remove(); for (const controller of controllers) controller.dispose() }
  })
}

for (const [kind, name] of [['data-table', 'DataTable'], ['data-grid', 'DataGrid'], ['data-tree-grid', 'DataTreeGrid']]) {
  test(`${name} server-renders the column layout its connection keeps after hydration, hiding and rendering again`, async () => {
    const api = await import(`../.verification-dist/tabular/${kind}.js`), controllers = [], table = kind === 'data-table'
    const title = shallowRef('first')
    const headers = [{ kind: 'column', id: 'h:a', columnID: 'a' },
      { kind: 'group', id: 'bc', children: [{ kind: 'column', id: 'h:b', columnID: 'b' }, { kind: 'column', id: 'h:c', columnID: 'c' }] }]
    const component = { setup() {
      const controller = api[`use${name}`]({ defaultColumnSizeState: { b: 150 } })
      controllers.push(controller); assert.equal(controller.requestView().ok, true)
      const snapshot = controller.getSnapshot(), request = (snapshot.tabular ?? snapshot).state.requestState.pendingRequest
      assert.equal(controller.synchronizeView({ ...request, viewRevision: 1,
        matchingLeafCount: { kind: 'known', value: 1 }, visibleRowCount: { kind: 'known', value: 1 }, rows: [{ kind: 'leaf', id: 'r', cells: { a: 'a', b: 'b', c: 'c' } }],
        columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'a', size: 100 }, { id: 'b', size: 300 }, { id: 'c', size: 80 }], headers }, removedRowIDs: [],
      }).ok, true)
      const Members = api[`create${name}Components`](controller)
      const header = (props) => h(Members.ColumnHeader, { ...props, title: title.value }, () => props.column ?? props.header)
      return () => {
        const { hidden } = (controller.snapshot.value.tabular ?? controller.snapshot.value).state.columnState
        const shown = ['a', 'b', 'c'].filter((id) => !hidden.includes(id))
        return h(Members.Provider, null, { default: () => h(Members.Root, { title: title.value }, { default: () => [
          ...(table ? [h(Members.Caption, { key: 'caption' }, () => 'Caption')] : []),
          h(Members.Header, { title: title.value }, { default: () => [
            h(Members.HeaderRow, null, { default: () => [...shown.includes('a') ? [header({ key: 'a', column: 'a' })] : [], header({ key: 'bc', header: 'bc' })] }),
            h(Members.HeaderRow, null, { default: () => [header({ key: 'b', column: 'b' }), header({ key: 'c', column: 'c' })] }),
          ] }),
          h(Members.Body, null, { default: ({ row }) => shown.map((id) => h(Members.Cell, { key: id, column: id, title: title.value }, () => row.cells[id])) }),
        ] }) })
      }
    } }
    const layout = (host) => {
      const root = host.querySelector('[data-part="root"]')
      const stated = (element, ...properties) => properties.map((property) => element.style.getPropertyValue(property))
      return {
        sizes: Object.fromEntries([0, 1, 2].map((slot) => [slot, root.style.getPropertyValue(`--sectile-column-size-${slot}`)])),
        sized: root.hasAttribute('data-column-sizing'),
        columns: [...host.querySelectorAll('col')].map((column) => [column.getAttribute('data-column-id'), ...stated(column, 'inline-size')]),
        tracks: table ? '' : stated(host.querySelector('[data-part="header"]'), 'grid-template-columns')[0],
        placed: table ? [] : [...host.querySelectorAll('[data-part="column-header"]')].map((header) => stated(header, 'grid-column', 'grid-row', 'inline-size')),
        first: [...host.querySelectorAll('[data-first-column]')].map((element) => element.textContent),
      }
    }
    const size = (slot) => `var(--sectile-column-size-${slot})`
    const host = document.createElement('div'); let client
    try {
      host.innerHTML = await renderToString(createSSRApp(component)); document.body.append(host)
      const server = layout(host)
      assert.deepEqual(server, {
        sizes: { 0: '100px', 1: '150px', 2: '80px' }, sized: true,
        columns: table ? [['a', size(0)], ['b', size(1)], ['c', size(2)]] : [],
        tracks: table ? '' : `${size(0)} ${size(1)} ${size(2)}`,
        placed: table ? [] : [['1 / span 1', '1 / span 2', size(0)], ['2 / span 2', '1 / span 1', `calc(${size(1)} + ${size(2)})`], ['2 / span 1', '2 / span 1', size(1)], ['3 / span 1', '2 / span 1', size(2)]],
        first: ['a', 'a'],
      })
      if (table) assert.deepEqual([...host.querySelector('table').children].map((element) => element.localName), ['caption', 'colgroup', 'thead', 'tbody'])
      const warnings = []; client = createSSRApp(component); client.config.warnHandler = (message) => warnings.push(message)
      client.mount(host); await nextTick(); await nextTick()
      assert.deepEqual(warnings, [])
      assert.deepEqual(layout(host), server, 'hydration and the connection leave the layout as it is')
      controllers.at(-1).dispatch({ type: 'set-column-visibility', columnID: 'a', visible: false }); await nextTick(); await nextTick()
      const hidden = {
        sizes: { 0: '', 1: '150px', 2: '80px' }, sized: true, columns: server.columns.slice(1),
        tracks: table ? '' : `${size(1)} ${size(2)}`,
        placed: table ? [] : [['1 / span 2', '1 / span 1', `calc(${size(1)} + ${size(2)})`], ['1 / span 1', '2 / span 1', size(1)], ['2 / span 1', '2 / span 1', size(2)]],
        first: ['bc', 'b', 'b'],
      }
      assert.deepEqual(layout(host), hidden)
      title.value = 'second'; await nextTick(); await nextTick()
      assert.equal(host.querySelector('[data-part="root"]').title, 'second')
      assert.deepEqual(layout(host), hidden, 'rendering again writes no other column\'s size')
      controllers.at(-1).dispatch({ type: 'set-column-visibility', columnID: 'a', visible: true }); await nextTick(); await nextTick()
      title.value = 'third'; await nextTick(); await nextTick()
      assert.deepEqual(layout(host), server, 'a column shown again has the size it had')
    } finally { client?.unmount(); host.remove(); title.value = 'first'; for (const controller of controllers) controller.dispose() }
  })
}

for (const [kind, name] of [['data-grid', 'DataGrid'], ['data-tree-grid', 'DataTreeGrid']]) {
  test(`${name} server-renders the accessibility projection its connection applies after hydration`, async () => {
    const api = await import(`../.verification-dist/tabular/${kind}.js`), controllers = [], tree = kind === 'data-tree-grid'
    const rows = tree
      ? [{ kind: 'group', id: 'team', parentGroupID: null, depth: 0, expanded: true, cells: { name: 'Team' } }, { kind: 'leaf', id: 'ada', cells: { name: 'Ada' } }]
      : [{ kind: 'leaf', id: 'ada', cells: { name: 'Ada' } }, { kind: 'leaf', id: 'grace', cells: { name: 'Grace' } }]
    const component = { setup() {
      const controller = api[`use${name}`]({ defaultCursor: { current: { rowID: 'ada', columnID: 'name' } }, ...(tree ? { defaultExpansion: ['team'] } : {}) })
      controllers.push(controller); assert.equal(controller.requestView().ok, true)
      const request = controller.getSnapshot().tabular.state.requestState.pendingRequest
      assert.equal(controller.synchronizeView({ ...request, viewRevision: 1,
        matchingLeafCount: { kind: 'known', value: tree ? 1 : 2 }, visibleRowCount: { kind: 'known', value: 2 }, rows,
        columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'name', capabilities: ['edit'] }], headers: [] }, removedRowIDs: [],
      }).ok, true)
      const Members = api[`create${name}Components`](controller)
      return () => h(Members.Provider, null, { default: () => h(Members.Root, { 'aria-label': 'Members' }, { default: () => [
        h(Members.Header, null, { default: () => h(Members.HeaderRow, null, { default: () =>
          h(Members.ColumnHeader, { column: 'name' }, { default: () => h(Members.SortTrigger, { column: 'name' }, () => 'Name') }) }) }),
        h(Members.Body, null, { default: ({ row, isGroup }) => h(Members.Cell, { column: 'name' }, { default: () =>
          isGroup ? h(Members.RowDisclosure, null, () => row.cells.name) : row.cells.name }) }),
      ] }) })
    } }
    const semantics = (host) => [...host.querySelectorAll('[data-part]')].map((element) => Object.fromEntries([...element.attributes]
      .filter(({ name: attribute }) => /^(role|aria-|tabindex$|id$|data-part$)/.test(attribute)).map(({ name: attribute, value }) => [attribute, value])))
    const host = document.createElement('div'); let client
    try {
      host.innerHTML = await renderToString(createSSRApp(component)); document.body.append(host)
      const server = semantics(host)
      // Two body rows plus the one header row.
      assert.equal(host.querySelector('[data-part="root"]').getAttribute('aria-rowcount'), '3')
      assert.deepEqual([...host.querySelectorAll('[role="gridcell"][tabindex="0"]')].map((cell) => cell.closest('[role="row"]').getAttribute('data-row-id')), ['ada'])
      if (tree) assert.equal(host.querySelector('[data-part="row-disclosure"]').getAttribute('aria-expanded'), 'true')
      const warnings = []; client = createSSRApp(component); client.config.warnHandler = (message) => warnings.push(message)
      client.mount(host); await nextTick(); await nextTick()
      assert.deepEqual(warnings, [])
      assert.deepEqual(semantics(host), server)
    } finally { client?.unmount(); host.remove(); for (const controller of controllers) controller.dispose() }
  })
}

for (const [kind, name] of [['data-grid', 'DataGrid'], ['data-tree-grid', 'DataTreeGrid']]) {
  const tree = kind === 'data-tree-grid'
  const records = tree
    ? [{ kind: 'group', id: 'team', parentGroupID: null, depth: 0, expanded: true, cells: { name: 'Team', role: 'Group' } }, { kind: 'leaf', id: 'ada', cells: { name: 'Ada', role: 'Lead' } }]
    : [{ kind: 'leaf', id: 'ada', cells: { name: 'Ada', role: 'Lead' } }, { kind: 'leaf', id: 'grace', cells: { name: 'Grace', role: 'Dev' } }]
  const first = tree ? 'team' : 'ada'
  const setup = (api, controllers, options) => {
    const controller = api[`use${name}`]({ ...options, ...(tree ? { defaultExpansion: ['team'] } : {}) })
    controllers.push(controller); assert.equal(controller.requestView().ok, true)
    const request = controller.getSnapshot().tabular.state.requestState.pendingRequest
    assert.equal(controller.synchronizeView({ ...request, viewRevision: 1,
      matchingLeafCount: { kind: 'known', value: tree ? 1 : 2 }, visibleRowCount: { kind: 'known', value: 2 }, rows: records,
      columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'name' }, { id: 'role' }], headers: [] }, removedRowIDs: [],
    }).ok, true)
    const Members = api[`create${name}Components`](controller)
    return () => h(Members.Provider, null, { default: () => h(Members.Root, { 'aria-label': 'Members' }, { default: () => [
      h(Members.Header, null, { default: () => h(Members.HeaderRow, null, { default: () => [
        h(Members.ColumnHeader, { column: 'name' }, { default: () => h(Members.SortTrigger, { column: 'name' }, () => 'Name') }),
        h(Members.ColumnHeader, { column: 'role' }, { default: () => h(Members.SortTrigger, { column: 'role' }, () => 'Role') }),
      ] }) }),
      h(Members.Body, null, { default: ({ row }) => [
        h(Members.Cell, { column: 'name' }, { default: () => row.cells.name }),
        h(Members.Cell, { column: 'role' }, { default: () => row.cells.role }),
      ] }),
    ] }) })
  }
  // A stop is named by its role, its row and the position of the cell in the row (server HTML carries no column ID).
  const stops = (host) => [...host.querySelectorAll('[tabindex="0"]')].map((element) => {
    const row = element.closest('[role="row"]')
    return row === null ? element.getAttribute('role') : `${element.getAttribute('role')}:${row.getAttribute('data-row-id')}/${['name', 'role'][[...row.querySelectorAll('[role="gridcell"]')].indexOf(element)]}`
  })
  const settle = async () => { for (let index = 0; index < 4; index += 1) { await nextTick(); await Promise.resolve() } }

  test(`${name} server-renders exactly one Tab stop, the first cell, and hydration changes nothing`, async () => {
    const api = await import(`../.verification-dist/tabular/${kind}.js`), controllers = []
    const component = { setup: () => setup(api, controllers, {}) }
    const semantics = (host) => [...host.querySelectorAll('[data-part]')].map((element) => Object.fromEntries([...element.attributes]
      .filter(({ name: attribute }) => /^(role|aria-|tabindex$|id$|data-part$)/.test(attribute)).map(({ name: attribute, value }) => [attribute, value])))
    const host = document.createElement('div'); let client
    try {
      host.innerHTML = await renderToString(createSSRApp(component)); document.body.append(host)
      assert.deepEqual(stops(host), [`gridcell:${first}/name`], 'the server HTML has one stop inside the grid, on its first cell')
      assert.equal(host.querySelector('[data-part="root"]').getAttribute('tabindex'), '-1')
      const server = semantics(host)
      const warnings = []; client = createSSRApp(component); client.config.warnHandler = (message) => warnings.push(message)
      client.mount(host); await settle()
      assert.deepEqual(warnings, [])
      assert.deepEqual(semantics(host), server, 'hydration and the connection change no attribute')
      assert.deepEqual(stops(host), [`gridcell:${first}/name`])
    } finally { client?.unmount(); host.remove(); for (const controller of controllers) controller.dispose() }
  })

  test(`${name} server-renders the first cell its host's isCellDisabled leaves enabled as the one Tab stop`, async () => {
    const api = await import(`../.verification-dist/tabular/${kind}.js`), controllers = []
    const component = { setup: () => setup(api, controllers, { isCellDisabled: ({ rowID, columnID }) => rowID === first && columnID === 'name' }) }
    const host = document.createElement('div'); let client
    try {
      host.innerHTML = await renderToString(createSSRApp(component)); document.body.append(host)
      assert.deepEqual(stops(host), [`gridcell:${first}/role`], 'the cell the cursor can enter, not the one it refuses')
      assert.equal(host.querySelector('[data-part="root"]').getAttribute('tabindex'), '-1')
      const warnings = []; client = createSSRApp(component); client.config.warnHandler = (message) => warnings.push(message)
      client.mount(host); await settle()
      assert.deepEqual(warnings, [])
      assert.deepEqual(stops(host), [`gridcell:${first}/role`])
    } finally { client?.unmount(); host.remove(); for (const controller of controllers) controller.dispose() }
  })

  test(`${name} keeps one Tab stop when a controlled cursor returns to null and the cells render again`, async () => {
    const api = await import(`../.verification-dist/tabular/${kind}.js`), controllers = []
    const cursor = shallowRef({ current: { rowID: tree ? 'ada' : 'grace', columnID: 'role' }, preferredColumnID: null })
    const app = createApp({ setup: () => setup(api, controllers, { cursor }) })
    const host = document.createElement('div'); document.body.append(host)
    try {
      app.mount(host); await settle()
      assert.deepEqual(stops(host), [`gridcell:${tree ? 'ada' : 'grace'}/role`])
      cursor.value = { current: null, preferredColumnID: null }; await settle()
      assert.deepEqual(stops(host), [`gridcell:${first}/name`], 'the entry cell is the one stop, whichever cells Vue patched')
      assert.equal(host.querySelector('[data-part="root"]').getAttribute('tabindex'), '-1')
      cursor.value = { current: { rowID: tree ? 'ada' : 'grace', columnID: 'name' }, preferredColumnID: null }; await settle()
      assert.deepEqual(stops(host), [`gridcell:${tree ? 'ada' : 'grace'}/name`])
    } finally { app.unmount(); host.remove(); for (const controller of controllers) controller.dispose() }
  })
}

test('DataGrid keeps the Tab stop its connection chose when a cell renders again with a stale projected value', async () => {
  const api = await import('../.verification-dist/tabular/data-grid.js'), controllers = []
  const cursor = shallowRef({ current: { rowID: 'ada', columnID: 'role' }, preferredColumnID: null })
  // The body slot reads `tick`, so changing it renders the body and every cell again, which patches each cell's attributes against its previous render.
  const tick = shallowRef(0)
  const stops = (host) => [...host.querySelectorAll('[role="gridcell"][tabindex="0"]')].map((element) => `${element.closest('[role="row"]').getAttribute('data-row-id')}/${element.getAttribute('data-column-id')}`)
  const settle = async () => { for (let index = 0; index < 4; index += 1) { await nextTick(); await Promise.resolve() } }
  const app = createApp({ setup() {
    const controller = api.useDataGrid({ cursor }); controllers.push(controller)
    assert.equal(controller.requestView().ok, true)
    const request = controller.getSnapshot().tabular.state.requestState.pendingRequest
    assert.equal(controller.synchronizeView({ ...request, viewRevision: 1,
      matchingLeafCount: { kind: 'known', value: 2 }, visibleRowCount: { kind: 'known', value: 2 },
      rows: [{ kind: 'leaf', id: 'ada', cells: { name: 'Ada', role: 'Lead' } }, { kind: 'leaf', id: 'grace', cells: { name: 'Grace', role: 'Dev' } }],
      columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'name' }, { id: 'role' }], headers: [] }, removedRowIDs: [],
    }).ok, true)
    const Members = api.createDataGridComponents(controller)
    // The first cell is disabled, which the projection cannot know, so the connection's fallback differs from the projection's entry.
    return () => h(Members.Provider, null, { default: () => h(Members.Root, { 'aria-label': 'Members' }, { default: () => [
      h(Members.Body, null, { default: ({ row }) => [
        h(Members.Cell, { column: 'name', disabled: row.id === 'ada', 'data-tick': tick.value }, { default: () => row.cells.name }),
        h(Members.Cell, { column: 'role', 'data-tick': tick.value }, { default: () => row.cells.role }),
      ] }),
    ] }) })
  } })
  const host = document.createElement('div'); document.body.append(host)
  try {
    app.mount(host); await settle()
    assert.deepEqual(stops(host), ['ada/role'], 'the current cell')
    tick.value += 1; await settle()
    cursor.value = { current: null, preferredColumnID: null }; await settle()
    assert.deepEqual(stops(host), ['ada/role'], 'the disabled first cell leaves the next cell as the stop')
    tick.value += 1; await settle()
    assert.deepEqual(stops(host), ['ada/role'], 'a cell that renders again keeps the stop the connection gave it')
    assert.equal(host.querySelector('[data-part="root"]').getAttribute('tabindex'), '-1')
  } finally { app.unmount(); host.remove(); for (const controller of controllers) controller.dispose() }
})

test('DataGrid keeps its root as the one stop when the rows arrive after the first render and every cell is disabled', async () => {
  const api = await import('../.verification-dist/tabular/data-grid.js'), controllers = []
  const tick = shallowRef(0)
  const settle = async () => { for (let index = 0; index < 4; index += 1) { await nextTick(); await Promise.resolve() } }
  let controller
  const app = createApp({ setup() {
    controller = api.useDataGrid({}); controllers.push(controller)
    assert.equal(controller.requestView().ok, true)
    const Members = api.createDataGridComponents(controller)
    // The root's first render has no rows, so its projected tab index is 0. Once rows arrive the projection names an entry cell (-1),
    // but every cell is disabled through the part, which only the connection knows, so the root stays the stop.
    return () => h(Members.Provider, null, { default: () => h(Members.Root, { 'aria-label': 'Members', 'data-tick': tick.value }, { default: () => [
      h(Members.Body, null, { default: ({ row }) => [h(Members.Cell, { column: 'name', disabled: true }, { default: () => row.cells.name })] }),
    ] }) })
  } })
  const host = document.createElement('div'); document.body.append(host)
  const stops = () => [...host.querySelectorAll('[tabindex="0"]')].map((element) => element.getAttribute('data-part'))
  try {
    app.mount(host); await settle()
    assert.deepEqual(stops(), ['root'])
    controller.requestView()
    const request = controller.getSnapshot().tabular.state.requestState.pendingRequest
    assert.equal(controller.synchronizeView({ ...request, viewRevision: 1,
      matchingLeafCount: { kind: 'known', value: 2 }, visibleRowCount: { kind: 'known', value: 2 },
      rows: [{ kind: 'leaf', id: 'ada', cells: { name: 'Ada' } }, { kind: 'leaf', id: 'grace', cells: { name: 'Grace' } }],
      columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'name' }], headers: [] }, removedRowIDs: [],
    }).ok, true)
    await settle()
    assert.equal(host.querySelectorAll('[role="gridcell"]').length, 2)
    assert.deepEqual(stops(), ['root'], 'the connection made the root the stop once the rows arrived')
    tick.value += 1; await settle()
    assert.deepEqual(stops(), ['root'], 'a root that renders again keeps the stop the connection gave it')
  } finally { app.unmount(); host.remove(); for (const item of controllers) item.dispose() }
})

test('DataGrid connects again when its root renders as another element', async () => {
  const api = await import('../.verification-dist/tabular/data-grid.js'), controllers = []
  const tag = shallowRef('div'), off = shallowRef(false)
  const settle = async () => { for (let index = 0; index < 4; index += 1) { await nextTick(); await Promise.resolve() } }
  const app = createApp({ setup() {
    const controller = api.useDataGrid({}); controllers.push(controller)
    assert.equal(controller.requestView().ok, true)
    const request = controller.getSnapshot().tabular.state.requestState.pendingRequest
    assert.equal(controller.synchronizeView({ ...request, viewRevision: 1,
      matchingLeafCount: { kind: 'known', value: 2 }, visibleRowCount: { kind: 'known', value: 2 },
      rows: [{ kind: 'leaf', id: 'ada', cells: { name: 'Ada' } }, { kind: 'leaf', id: 'grace', cells: { name: 'Grace' } }],
      columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'name' }], headers: [] }, removedRowIDs: [],
    }).ok, true)
    const Members = api.createDataGridComponents(controller)
    return () => h(Members.Provider, null, { default: () => h(Members.Root, { as: tag.value, 'aria-label': 'Members' }, { default: () => [
      h(Members.Body, null, { default: ({ row }) => [h(Members.Cell, { column: 'name', disabled: off.value }, { default: () => row.cells.name })] }),
    ] }) })
  } })
  const host = document.createElement('div'); document.body.append(host)
  const stops = () => [...host.querySelectorAll('[tabindex="0"]')].map((element) => element.getAttribute('data-part') === 'root' ? `root:${element.tagName}` : `${element.closest('[role="row"]').getAttribute('data-row-id')}`)
  try {
    app.mount(host); await settle()
    assert.deepEqual(stops(), ['ada'])
    tag.value = 'section'; await settle()
    assert.equal(host.querySelector('[data-part="root"]').tagName, 'SECTION')
    assert.deepEqual(stops(), ['ada'], 'one stop, on the first cell, and the new root is not another')
    // The connection runs on the new element: when no cell can be the stop any more, it is the new root that takes it.
    off.value = true; await settle()
    assert.deepEqual(stops(), ['root:SECTION'])
    off.value = false; await settle()
    assert.deepEqual(stops(), ['ada'])
  } finally { app.unmount(); host.remove(); for (const item of controllers) item.dispose() }
})

test('DataTable server-renders the header, hierarchy and control semantics its connection applies after hydration', async () => {
  const controllers = []
  const component = { setup() {
    const controller = useDataTable({ defaultExpansion: ['team'] })
    controllers.push(controller); assert.equal(controller.requestView().ok, true)
    const request = controller.getSnapshot().state.requestState.pendingRequest
    assert.equal(controller.synchronizeView({ ...request, viewRevision: 1,
      matchingLeafCount: { kind: 'known', value: 1 }, visibleRowCount: { kind: 'known', value: 2 },
      rows: [{ kind: 'group', id: 'team', parentGroupID: null, depth: 0, expanded: true, cells: { name: 'Team' } }, { kind: 'leaf', id: 'ada', cells: { name: 'Ada' } }],
      columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'name' }], headers: [] }, removedRowIDs: [],
    }).ok, true)
    const Members = createDataTableComponents(controller)
    return () => h(Members.Provider, null, { default: () => h(Members.Root, null, { default: () => [
      h(Members.Header, null, { default: () => h(Members.HeaderRow, null, { default: () =>
        h(Members.ColumnHeader, { column: 'name' }, { default: () => h(Members.SortTrigger, { column: 'name' }, () => 'Name') }) }) }),
      h(Members.Body, null, { default: ({ row, isGroup }) => h(Members.Cell, { column: 'name' }, { default: () =>
        isGroup ? h(Members.Disclosure, null, () => row.cells.name) : row.cells.name }) }),
    ] }) })
  } }
  const semantics = (host) => [...host.querySelectorAll('[data-part]')].map((element) => Object.fromEntries([...element.attributes]
    .filter(({ name }) => /^(role|aria-|tabindex$|id$|headers$|colspan$|rowspan$|scope$|data-part$)/.test(name)).map(({ name, value }) => [name, value])))
  const host = document.createElement('div'); let client
  try {
    host.innerHTML = await renderToString(createSSRApp(component)); document.body.append(host)
    const server = semantics(host)
    const header = host.querySelector('th[data-part="column-header"]')
    assert.equal(header.getAttribute('scope'), 'col')
    assert.equal(host.querySelector('td[data-part="cell"]').getAttribute('headers'), header.id)
    assert.equal(host.querySelector('[data-part="disclosure"]').getAttribute('aria-expanded'), 'true')
    assert.equal(host.querySelector('tr[data-row-kind="group"]').getAttribute('aria-level'), '1')
    const warnings = []; client = createSSRApp(component); client.config.warnHandler = (message) => warnings.push(message)
    client.mount(host); await nextTick(); await nextTick()
    assert.deepEqual(warnings, [])
    assert.deepEqual(semantics(host), server)
  } finally { client?.unmount(); host.remove(); for (const controller of controllers) controller.dispose() }
})

for (const [kind, name] of [['data-table', 'DataTable'], ['data-grid', 'DataGrid'], ['data-tree-grid', 'DataTreeGrid']]) {
  test(`two ${name} instances on one page keep their header ids distinct through hydration`, async () => {
    const api = await import(`../.verification-dist/tabular/${kind}.js`), controllers = []
    const table = () => {
      const controller = api[`use${name}`]({})
      controllers.push(controller); assert.equal(controller.requestView().ok, true)
      const raw = controller.getSnapshot(), request = (raw.tabular ?? raw).state.requestState.pendingRequest
      assert.equal(controller.synchronizeView({ ...request, viewRevision: 1,
        matchingLeafCount: { kind: 'known', value: 1 }, visibleRowCount: { kind: 'known', value: 1 },
        rows: [{ kind: 'leaf', id: 'ada', cells: { name: 'Ada' } }],
        columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'name' }], headers: [] }, removedRowIDs: [],
      }).ok, true)
      const Members = api[`create${name}Components`](controller)
      return () => h(Members.Provider, null, { default: () => h(Members.Root, { 'aria-label': 'Members' }, { default: () => [
        h(Members.Header, null, { default: () => h(Members.HeaderRow, null, { default: () => h(Members.ColumnHeader, { column: 'name' }, () => 'Name') }) }),
        h(Members.Body, null, { default: ({ row }) => h(Members.Cell, { column: 'name' }, () => row.cells.name) }),
      ] }) })
    }
    const component = { setup() { const first = table(), second = table(); return () => h('div', null, [first(), second()]) } }
    const ids = (host) => [...host.querySelectorAll('[data-part="root"]')].map((root) => ({
      header: root.querySelector('[data-part="column-header"]').id,
      cellHeaders: root.querySelector('[data-part="cell"]').getAttribute('headers'),
    }))
    const host = document.createElement('div'); let client
    try {
      host.innerHTML = await renderToString(createSSRApp(component)); document.body.append(host)
      const server = ids(host)
      assert.equal(server.length, 2)
      assert.notEqual(server[0].header, server[1].header)
      for (const { header, cellHeaders } of server) {
        assert.match(header, /^sectile-tabular-.+-header-/)
        assert.equal(cellHeaders, kind === 'data-table' ? header : null)
      }
      const warnings = []; client = createSSRApp(component); client.config.warnHandler = (message) => warnings.push(message)
      client.mount(host); await nextTick(); await nextTick()
      assert.deepEqual(warnings, [])
      assert.deepEqual(ids(host), server)
    } finally { client?.unmount(); host.remove(); for (const controller of controllers) controller.dispose() }
  })
}

test('remote group controls hydrate and keep a live native binding through aggregate changes', async () => {
  const { useDataTreeGrid, createDataTreeGridComponents } = await import('../.verification-dist/tabular/data-tree-grid.js')
  const instances = []
  const component = { setup() {
    const controller = useDataTreeGrid({ defaultRowSelection: { kind: 'explicit-rows', rowIDs: ['a', 'outside'] } })
    const state = () => controller.getSnapshot().tabular.state
    controller.dispatch({ type: 'sync-group-membership-revision', sourceGeneration: 0, matchRevision: 0, membershipRevision: 1 })
    const makeAggregate = selectedLeafCount => ({ totalLeafCount: 2, selectedLeafCount, scope: {
      groupID: 'g', sourceGeneration: state().sourceGeneration, matchRevision: state().matchRevision,
      rowSelectionRevision: state().rowSelectionRevision, membershipRevision: state().groupSelection.membershipRevision,
    } })
    const aggregate = shallowRef(makeAggregate(1))
    const commands = []
    instances.push({ controller, aggregate, makeAggregate, commands })
    const Grid = createDataTreeGridComponents(controller)
    const other = (groupID, totalLeafCount) => ({ ...makeAggregate(0), totalLeafCount, scope: { ...makeAggregate(0).scope, groupID } })
    const sibling = (groupID, totalLeafCount, id) => h(Grid.BulkSelectionControl, {
      asChild: true, target: { kind: 'group-leaves', groupID }, groupSelection: other(groupID, totalLeafCount),
    }, () => h('input', { type: 'checkbox', id }))
    const custom = (groupID, totalLeafCount, id) => h(Grid.BulkSelectionControl, { as: 'div', id, target: { kind: 'group-leaves', groupID }, groupSelection: other(groupID, totalLeafCount) })
    return () => h(Grid.Provider, null, () => h(Grid.Root, { onCommand: command => commands.push(command) }, () => [h(Grid.BulkSelectionControl, {
      asChild: true, target: { kind: 'group-leaves', groupID: 'g' }, groupSelection: aggregate.value,
    }, () => h('input', { type: 'checkbox', id: 'pressed' })), sibling('h', 2, 'sibling'), sibling('z', 0, 'empty'), custom('y', 2, 'custom'), custom('x', 0, 'empty-custom')]))
  } }
  const host = document.createElement('div')
  try {
    host.innerHTML = await renderToString(createSSRApp(component))
    assert.equal(host.querySelector('input').getAttribute('aria-checked'), 'mixed')
    document.body.append(host)
    const app = createSSRApp(component)
    app.mount(host)
    try {
      await nextTick()
      const control = host.querySelector('input')
      const { controller, aggregate, makeAggregate, commands } = instances.at(-1)
      assert.equal(control.indeterminate, true)
      control.click()
      const intent = commands.find(command => command.type === 'request-bulk-selection').target.intent
      assert.equal(intent.selected, true)
      // A pending request refuses another gesture but must not disable the control it came from: a disabled
      // element drops the keyboard focus the reader pressed Space on.
      // Only the group whose request it is shows busy; every group refuses a gesture, and a group with no leaves stays disabled for that reason alone.
      const flags = element => [element.disabled, element.getAttribute('aria-disabled'), element.getAttribute('aria-busy')]
      for (const settled of [false, true]) {
        if (settled) await nextTick()
        assert.deepEqual(flags(control), [false, 'true', 'true'])
        assert.deepEqual(flags(host.querySelector('#sibling')), [false, 'true', null])
        assert.deepEqual(flags(host.querySelector('#empty')), [true, 'true', null])
        assert.deepEqual(['#custom', '#empty-custom'].map(selector => [host.querySelector(selector).getAttribute('tabindex'), host.querySelector(selector).getAttribute('aria-disabled')]),
          [['0', 'true'], ['-1', 'true']], 'a role checkbox element stays in the tab order unless its own state disables it')
      }
      control.click()
      assert.equal(commands.filter(command => command.type === 'request-bulk-selection').length, 1)
      assert.equal(controller.dispatch({ type: 'resolve-group-leaf-selection', requestID: intent.requestID, scope: intent.scope, changedRowIDs: ['b'] }).ok, true)
      await nextTick()
      assert.equal(control.dataset.state, 'unavailable')
      aggregate.value = makeAggregate(2)
      await nextTick()
      assert.equal(host.querySelector('input'), control)
      assert.equal(control.disabled, false)
      assert.equal(control.checked, true)
      assert.equal(control.indeterminate, false)
      assert.deepEqual(controller.getSnapshot().tabular.state.rowSelection.rowIDs, ['a', 'outside', 'b'])
    } finally { app.unmount() }
  } finally { host.remove(); for (const { controller } of instances) controller.dispose() }
})

test('server-rendered group controls under a pending request disable natively only by their own state', async () => {
  const { useDataTreeGrid, createDataTreeGridComponents } = await import('../.verification-dist/tabular/data-tree-grid.js')
  const controllers = []
  const html = await renderToString(createSSRApp({ setup() {
    const controller = useDataTreeGrid({})
    controllers.push(controller)
    controller.dispatch({ type: 'sync-group-membership-revision', sourceGeneration: 0, matchRevision: 0, membershipRevision: 1 })
    const state = () => controller.getSnapshot().tabular.state
    const aggregate = (groupID, totalLeafCount) => ({ totalLeafCount, selectedLeafCount: 0, scope: {
      groupID, sourceGeneration: state().sourceGeneration, matchRevision: state().matchRevision,
      rowSelectionRevision: state().rowSelectionRevision, membershipRevision: state().groupSelection.membershipRevision,
    } })
    assert.equal(controller.dispatch({ type: 'request-group-leaf-selection', groupID: 'g', aggregate: aggregate('g', 2) }).ok, true)
    const Grid = createDataTreeGridComponents(controller)
    const control = (groupID, totalLeafCount, as) => h(Grid.BulkSelectionControl, { as, id: groupID, target: { kind: 'group-leaves', groupID }, groupSelection: aggregate(groupID, totalLeafCount) })
    return () => h(Grid.Provider, null, () => h(Grid.Root, null, () => [
      control('g', 2, 'input'), control('h', 2, 'input'), control('z', 0, 'input'), control('c', 2, 'div'), control('e', 0, 'div'),
    ]))
  } }))
  try {
    const host = document.createElement('div')
    host.innerHTML = html
    const flags = (id) => {
      const element = host.querySelector(`#${id}`)
      return [element.hasAttribute('disabled'), element.getAttribute('tabindex'), element.getAttribute('aria-disabled'), element.getAttribute('aria-busy')]
    }
    assert.deepEqual(['g', 'h', 'z', 'c', 'e'].map(flags), [
      [false, null, 'true', 'true'], [false, null, 'true', null], [true, null, 'true', null], [false, '0', 'true', null], [false, '-1', 'true', null],
    ])
  } finally { for (const controller of controllers) controller.dispose() }
})

test('native Tabular selection hydrates checked state without submitting form data', async () => {
  const controllers = []
  const component = { setup() {
    const controller = useDataTable({ defaultRowSelection: { kind: 'explicit-rows', rowIDs: ['ada', 'grace'] } })
    controllers.push(controller)
    assert.equal(controller.requestView().ok, true)
    const request = controller.getSnapshot().state.requestState.pendingRequest
    assert.notEqual(request, null)
    assert.equal(controller.synchronizeView({ ...request, viewRevision: 1,
      matchingLeafCount: { kind: 'known', value: 2 }, visibleRowCount: { kind: 'known', value: 2 },
      rows: [{ kind: 'leaf', id: 'ada', cells: { name: 'Ada' } }, { kind: 'leaf', id: 'grace', cells: { name: 'Grace' } }],
      columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'name' }], headers: [] }, removedRowIDs: [],
    }).ok, true)
    const Members = createDataTableComponents(controller)
    return () => h('form', null, [h(Members.Provider, null, { default: () => h(Members.Root, null, {
      default: () => h(Members.Body, null, { default: ({ row }) => h(Members.Cell, { column: 'name' }, {
        default: () => h(Members.SelectionControl, { disabled: row.id === 'grace' }),
      }) }),
    }) })])
  } }
  const host = document.createElement('div'); let client
  const assertValues = () => {
    const inputs = [...host.querySelectorAll('input')]
    assert.deepEqual(inputs.map(input => [input.type, input.checked, input.disabled, input.name]), [
      ['checkbox', true, false, ''], ['checkbox', true, true, ''],
    ])
    assert.deepEqual([...new browserWindow.FormData(host.querySelector('form')).keys()], [])
  }
  try {
    host.innerHTML = await renderToString(createSSRApp(component)); document.body.append(host)
    assertValues()
    const warnings = []; client = createSSRApp(component); client.config.warnHandler = message => warnings.push(message)
    client.mount(host); await nextTick(); await nextTick()
    assert.deepEqual(warnings, []); assertValues()
    host.querySelector('input').click(); await nextTick()
    assert.deepEqual(controllers.at(-1).getSnapshot().state.rowSelection.rowIDs, ['grace'])
    assert.deepEqual([...new browserWindow.FormData(host.querySelector('form')).keys()], [])
  } finally { client?.unmount(); host.remove(); for (const controller of controllers) controller.dispose() }
})

for (const [kind, name] of [['data-table', 'DataTable'], ['data-grid', 'DataGrid'], ['data-tree-grid', 'DataTreeGrid']]) {
  test(`${name} suite parts reject another controller's Provider`, async () => {
    const api = await import(`../.verification-dist/tabular/${kind}.js`)
    const warnings = []
    async function render(child) {
      const app = createSSRApp({ setup() {
        const owner = api[`create${name}Components`](api[`use${name}`]({}))
        const other = api[`create${name}Components`](api[`use${name}`]({}))
        const part = { matching: owner, other }[child]?.Header
        return () => child === 'orphan' ? h(owner.Header, null, () => 'Header')
          : h(owner.Provider, null, () => h(owner.Root, null, () => h(part, null, () => 'Header')))
      } })
      app.config.warnHandler = message => warnings.push(message)
      return renderToString(app)
    }
    assert.match(await render('matching'), /Header/)
    assert.deepEqual(warnings, [])
    await assert.rejects(render('other'), new RegExp(`${name}\\.Header requires its matching ${name}\\.Provider`))
    await assert.rejects(render('orphan'), /must be used inside its matching Provider/)
  })
}

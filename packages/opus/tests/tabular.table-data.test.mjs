import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { Window } from 'happy-dom'

globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__ ??= { emit() {} }
const window = new Window({ url: 'https://sectile.test/table-data' })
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
  getComputedStyle: window.getComputedStyle.bind(window), requestAnimationFrame: window.requestAnimationFrame.bind(window),
  cancelAnimationFrame: window.cancelAnimationFrame.bind(window),
})
// happy-dom has no `rows` on a table section, which the status row reads to span the header's columns.
if (!('rows' in window.HTMLTableSectionElement.prototype)) {
  Object.defineProperty(window.HTMLTableSectionElement.prototype, 'rows', {
    get() { return Object.assign(Array.from(this.children).filter(child => child.localName === 'tr'), { item(index) { return this[index] ?? null } }) },
  })
}
const { createApp, createSSRApp, h, ref, shallowRef } = await import('vue')
const { renderToString } = await import('vue/server-renderer')
const {
  DataGrid, DataTable, TabularCopyButton, TabularFilterPopover, createRemoteTableData, createTableData, createTableQueryParams, createTabularSource,
} = await import('@sectile/opus')

const settle = (ms = 20) => new Promise(resolve => setTimeout(resolve, ms))
/** The same data shows in a table and in a grid. */
const both = { table: DataTable, grid: DataGrid }

function mount(t, render, { fails = false } = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = createApp({ render })
  const errors = []
  app.config.errorHandler = error => errors.push(error)
  app.mount(container)
  t.after(() => { app.unmount(); container.remove(); if (!fails) assert.deepEqual(errors, []) })
  return Object.assign(container, { errors })
}

const checkedRows = container => Array.from(container.querySelectorAll('[data-part="body"] [data-part="row"]'))
  .filter(row => row.querySelector('input[type="checkbox"]').checked).map(row => row.getAttribute('data-row-id'))
async function selectAll(container) {
  container.querySelector('[data-part="body"] [data-part="cell"]:not([data-column-id="$select"])').focus()
  document.activeElement.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'a', ctrlKey: true, bubbles: true, cancelable: true }))
  await settle()
}

test('select all in a grid with remote rows chooses the rows of the page beside those chosen before, and reports them', async t => {
  for (const owned of [false, true]) {
    const reported = []
    const selected = ref([])
    const data = remote(serverOf(counted(() => books)))
    const container = mount(t, () => h(DataGrid, {
      label: 'Books', data, pageSize: 3, selectionMode: 'multiple', isRowSelectable: row => row.id !== 'b2',
      ...(owned ? { selected: selected.value } : {}),
      'onUpdate:selected': ids => { reported.push([...ids]); selected.value = [...ids] },
    }))
    await settle()
    await selectAll(container)
    assert.deepEqual([reported, checkedRows(container)], [[['b1', 'b3']], ['b1', 'b3']], String(owned))
    Array.from(container.querySelectorAll('nav button')).find(button => button.textContent.trim() === '2').click()
    await settle()
    assert.deepEqual(checkedRows(container), [], 'rows of the next page are not chosen by themselves')
    await selectAll(container)
    assert.deepEqual([reported.at(-1), checkedRows(container)], [['b1', 'b3', 'b4', 'b5', 'b6'], ['b4', 'b5', 'b6']])
    await settle(600)
    assert.match(document.body.textContent, /5 rows selected\./u)
  }
})

test('rows that leave or join local data after select all are not chosen without a report', async t => {
  const rowsOf = ids => ids.map(id => ({ id, cells: { title: id, status: 'open', amount: 1 } }))
  const data = shallowRef(createTableData({ columns, rows: rowsOf(['x', 'y']) }))
  const reported = []
  const container = mount(t, () => h(DataGrid, { label: 'Books', data: data.value, selectionMode: 'multiple', 'onUpdate:selected': ids => reported.push([...ids]) }))
  await settle()
  await selectAll(container)
  data.value = createTableData({ columns, rows: rowsOf(['x', 'y', 'z']) })
  await settle()
  assert.deepEqual([reported, checkedRows(container)], [[['x', 'y']], ['x', 'y']])
  data.value = createTableData({ columns, rows: rowsOf(['y', 'z']) })
  await settle()
  assert.deepEqual([reported, checkedRows(container)], [[['x', 'y'], ['y']], ['y']], 'a row that is gone leaves the selection and is reported')
  data.value = createTableData({ columns, rows: rowsOf(['x', 'y', 'z']) })
  await settle()
  assert.deepEqual(checkedRows(container), ['y'], 'and is not chosen when it comes back')
})

const columns = [
  { id: 'title', label: 'Title' },
  { id: 'status', label: 'Status', filterOptions: [{ value: 'open', label: 'Open' }, { value: 'closed', label: 'Closed' }] },
  { id: 'amount', label: 'Amount', type: 'number', filterable: false },
]
const books = Array.from({ length: 25 }, (_, index) => ({ id: `b${index + 1}`, cells: { title: `Book ${index + 1}`, status: index % 5 === 0 ? 'open' : 'closed', amount: index } }))

/** A server over `rows`: it filters, slices and answers with a total or a cursor, and records what it was asked. */
function serverOf(read) {
  const requests = []
  return { requests, source: { read: (request, context) => { requests.push({ request, signal: context.signal }); return read(request, context) } } }
}
const remote = ({ source }, own = columns) => createRemoteTableData({ columns: own, source })
const matching = (rows, { filters }) => rows.filter(({ cells }) => filters.every(({ columnID, value }) => cells[columnID] === value))
const counted = rows => ({ access: { page, itemsPerPage }, query }) => {
  const found = matching(rows(), query)
  return { rows: found.slice((page - 1) * itemsPerPage, page * itemsPerPage), total: found.length }
}
const cursors = rows => ({ access: { itemsPerPage, cursor } }) => {
  const start = cursor === null ? 0 : Number(cursor)
  const next = start + itemsPerPage
  return { rows: rows().slice(start, next), nextCursor: next < rows().length ? String(next) : null }
}

const titles = container => [...container.querySelectorAll('[data-part="body"] [data-part="row"]')].map(row => row.querySelector('[data-part="cell"]:not(:has(input))').textContent.trim())
const status = container => container.querySelector('[data-opus-tabular-status]')
const button = (container, name) => container.querySelector(`button[aria-label="${name}"]`)
const currentPage = container => container.querySelector('nav [aria-current="page"]')?.getAttribute('aria-label')
const pagesOf = ({ requests }) => requests.map(({ request }) => [request.access.page, request.access.cursor])
const filter = (columnID, value, predicate = 'equals') => ({ id: columnID, scope: 'column', columnID, predicate, value, enabled: true })
const queryOf = (...filters) => ({ sort: [], filters, groups: [], aggregates: [], pivots: [] })

for (const [kind, Table] of Object.entries(both)) {
  test(`a remote ${kind} reads its first page once, shows the loading row until then and pages by number`, async t => {
    let answer
    const server = serverOf(request => new Promise(resolve => { answer = () => resolve(counted(() => books)(request)) }))
    const container = mount(t, () => h(Table, { label: 'Books', data: remote(server), pageSize: 10 }))
    await settle()
    assert.equal(server.requests.length, 1)
    assert.equal(status(container).dataset.opusTabularStatus, 'loading')
    assert.equal(container.querySelector('nav'), null, 'no pager before anything is known')
    assert.deepEqual([...container.querySelectorAll('.opus-tabular-heading__label')].map(node => node.textContent), ['Title', 'Status', 'Amount'])

    answer()
    await settle()
    assert.deepEqual(titles(container), books.slice(0, 10).map(({ cells }) => cells.title))
    assert.equal(container.querySelector('nav').getAttribute('aria-busy'), null)
    button(container, 'Page 3').click()
    await settle()
    assert.deepEqual(titles(container).length, 10, 'the rows stay while the next page loads')
    assert.equal(currentPage(container), 'Page 3', 'the pager moves at once')
    assert.equal(container.querySelector('nav').getAttribute('aria-busy'), 'true')
    answer()
    await settle()
    assert.deepEqual(titles(container), ['Book 21', 'Book 22', 'Book 23', 'Book 24', 'Book 25'])
    assert.deepEqual(pagesOf(server), [[1, null], [3, null]])
  })

  test(`a remote ${kind} that is given cursors moves both ways through the pages it has seen`, async t => {
    const server = serverOf(async request => cursors(() => books)(request))
    const container = mount(t, () => h(Table, { label: 'Books', data: remote(server), pageSize: 8 }))
    await settle()
    assert.equal(currentPage(container), 'Page 1')
    const next = button(container, 'Next page')
    next.focus()
    for (const page of [2, 3, 4]) {
      next.click()
      await settle()
      assert.equal(currentPage(container), `Page ${page}`)
      assert.equal(document.activeElement, next)
    }
    assert.equal(next.getAttribute('aria-disabled'), 'true', 'the server said that no page follows')
    assert.deepEqual(titles(container), ['Book 25'])
    button(container, 'Page 2').click()
    await settle()
    assert.equal(titles(container)[0], 'Book 9')
    button(container, 'Previous page').click()
    await settle()
    assert.equal(titles(container)[0], 'Book 1')
    assert.deepEqual(pagesOf(server), [[1, null], [2, '8'], [3, '16'], [4, '24'], [2, '8'], [1, null]])
  })

  test(`a failed page of a ${kind} keeps the rows, names the failure and loads with the retry`, async t => {
    let broken = false
    const failures = []
    const server = serverOf(request => {
      if (broken) throw new Error('offline')
      return cursors(() => books)(request)
    })
    const container = mount(t, () => h(Table, { label: 'Books', data: remote(server), pageSize: 10, onSourceError: error => failures.push(error.message) }))
    await settle()
    broken = true
    button(container, 'Next page').click()
    await settle()
    assert.deepEqual(failures, ['offline'])
    assert.equal(status(container).dataset.opusTabularStatus, 'error')
    assert.equal(titles(container).includes('Book 1'), true, 'the rows before the failure stay')
    assert.equal(button(container, 'Previous page').getAttribute('aria-disabled'), null, 'a person can go back instead')
    broken = false
    status(container).querySelector('button').click()
    await settle()
    assert.equal(titles(container)[0], 'Book 11')
    assert.equal(currentPage(container), 'Page 2')
  })

  test(`local and remote rows give a ${kind} the same filters, sort rules and reports`, async t => {
    for (const data of [createTableData({ columns, rows: books }), remote(serverOf(counted(() => books)))]) {
      const queries = [], errors = []
      const container = mount(t, () => h(Table, {
        label: 'Books', data, pageSize: 10, filterPopover: TabularFilterPopover, onSourceError: error => errors.push(error),
        defaultQuery: queryOf(filter('status', 'open')), 'onUpdate:query': query => queries.push(query),
      }))
      await settle()
      assert.deepEqual(titles(container), ['Book 1', 'Book 6', 'Book 11', 'Book 16', 'Book 21'])
      assert.equal(container.querySelector('nav'), null, 'one page needs no pager')
      assert.equal(button(container, 'Filter Amount'), null, 'a column that does not filter has no button')
      button(container, 'Status: Open, remove filter').click()
      await settle()
      assert.equal(titles(container).length, 10)
      assert.equal(button(container, 'Page 3') !== null, true)
      button(container, 'Sort by Amount').click()
      await settle()
      assert.deepEqual(queries.map(({ filters, sort }) => [filters.length, sort.map(({ columnID, direction }) => [columnID, direction])]), [[0, []], [0, [['amount', 'descending']]]])
      assert.deepEqual(errors, [])
    }
  })
}

test('one page needs no pager, and a server that knows only whether a page follows gets one', async t => {
  const few = mount(t, () => h(DataTable, { label: 'Few', data: remote({ source: { read: () => ({ rows: books.slice(0, 2) }) } }) }))
  const more = { read: ({ access }) => ({ rows: books.slice(access.page * 2 - 2, access.page * 2), hasNextPage: access.page < 3 }) }
  const many = mount(t, () => h(DataTable, { label: 'More', data: remote({ source: more }), pageSize: 2 }))
  await settle()
  assert.equal(few.querySelector('nav'), null)
  button(many, 'Next page').click()
  await settle()
  button(many, 'Next page').click()
  await settle()
  assert.deepEqual(titles(many), ['Book 5', 'Book 6'])
  assert.equal(button(many, 'Next page').getAttribute('aria-disabled'), 'true')
})

test('the application controls the query of local and remote rows, and an equal query asks for nothing', async t => {
  const server = serverOf(counted(() => books))
  for (const data of [createTableData({ columns, rows: books }), remote(server)]) {
    const query = shallowRef(queryOf(filter('status', 'open')))
    const asked = []
    const container = mount(t, () => h(DataTable, { label: 'Books', data, query: query.value, filterPopover: TabularFilterPopover, 'onUpdate:query': next => asked.push(next) }))
    await settle()
    button(container, 'Status: Open, remove filter').click()
    await settle()
    assert.equal(asked.length, 1)
    assert.equal(titles(container).length, 5, 'the application did not apply the change')
    query.value = queryOf(filter('status', 'open'))
    await settle()
    query.value = queryOf(filter('status', 'lost'))
    await settle()
    assert.equal(status(container).dataset.opusTabularStatus, 'empty-no-matches')
  }
  assert.equal(server.requests.length, 2)
})

test('a newer request aborts the one before it, whose late answer never shows', async t => {
  const answers = []
  const server = serverOf(request => new Promise(resolve => answers.push(() => resolve(counted(() => books)(request)))))
  const query = shallowRef(queryOf())
  const container = mount(t, () => h(DataTable, { label: 'Books', data: remote(server), query: query.value }))
  await settle()
  query.value = queryOf(filter('status', 'open'))
  await settle()
  assert.deepEqual(server.requests.map(({ signal }) => signal.aborted), [true, false])
  answers[1]()
  await settle()
  answers[0]()
  await settle()
  assert.deepEqual(titles(container), ['Book 1', 'Book 6', 'Book 11', 'Book 16', 'Book 21'])
})

test('an answer the table refuses is reported, not shown as rows', async t => {
  const failures = []
  const container = mount(t, () => h(DataTable, { label: 'Books', data: remote({ source: { read: () => ({ rows: books.slice(0, 1), total: 9 }) } }), pageSize: 2, onSourceError: error => failures.push(error.code) }))
  await settle()
  assert.deepEqual(failures, ['response-envelope-mismatch'])
  assert.equal(status(container).dataset.opusTabularStatus, 'error')
})

test('a page that is gone gives way to the last one that is left', async t => {
  let rows = books
  const handle = ref()
  const server = serverOf(counted(() => rows))
  const container = mount(t, () => h(DataTable, { ref: handle, label: 'Books', data: remote(server), pageSize: 5 }))
  await settle()
  for (const [left, expected] of [[books.slice(0, 20), 'Book 16'], [books.slice(0, 7), 'Book 6']]) {
    rows = books
    handle.value.reload()
    await settle()
    button(container, 'Page 5').click()
    await settle()
    assert.equal(titles(container)[0], 'Book 21')
    rows = left
    handle.value.reload()
    await settle()
    assert.equal(titles(container)[0], expected)
  }
  rows = []
  handle.value.reload()
  await settle()
  assert.equal(status(container).dataset.opusTabularStatus, 'empty-no-data')
  assert.equal(container.querySelector('nav'), null)
})

test('a page size, a column and a source that change each read again once', async t => {
  const first = serverOf(counted(() => books))
  const props = shallowRef({ data: remote(first), pageSize: 5 })
  const container = mount(t, () => h(DataTable, { label: 'Books', ...props.value }))
  await settle()
  button(container, 'Page 5').click()
  await settle()
  props.value = { ...props.value, pageSize: 10 }
  await settle()
  assert.deepEqual(pagesOf(first).map(([page]) => page), [1, 5, 3], 'the first row of the page stays in view')

  props.value = { ...props.value, data: remote(first, columns.map(column => ({ ...column }))) }
  await settle()
  assert.equal(first.requests.length, 3, 'equal columns ask for nothing')
  props.value = { ...props.value, data: remote(first, [...columns, { id: 'note', label: 'Note' }]) }
  await settle()
  assert.equal(first.requests.length, 4)
  assert.equal(container.querySelectorAll('[data-part="column-header"]').length, 4)
  assert.equal(titles(container).length, 5, 'a column the rows have no value for is empty')

  const second = serverOf(cursors(() => books.slice(3)))
  props.value = { ...props.value, data: remote(second) }
  await settle()
  assert.deepEqual(pagesOf(second), [[1, null]], 'another source starts at its first page')
  assert.equal(titles(container)[0], 'Book 4')
  button(container, 'Next page').click()
  await settle()
  props.value = { ...props.value, pageSize: 6 }
  await settle()
  assert.deepEqual(pagesOf(second), [[1, null], [2, '10'], [1, null]], 'cursors belong to one page size')
})

test('selected rows stay selected on other pages and rows that cannot be selected stay out', async t => {
  const server = serverOf(counted(() => books))
  const selected = shallowRef(['b2'])
  const container = mount(t, () => h(DataTable, {
    label: 'Books', data: remote(server), pageSize: 5, selectionMode: 'multiple', isRowSelectable: row => row.id !== 'b3',
    selected: selected.value, 'onUpdate:selected': ids => { selected.value = ids },
  }))
  await settle()
  const box = name => container.querySelector(`input[aria-label="Select ${name}"]`)
  assert.equal(box('Book 2').checked, true)
  assert.equal(box('Book 3').disabled || box('Book 3').getAttribute('aria-disabled') === 'true', true)
  button(container, 'Page 2').click()
  await settle()
  box('Book 6').click()
  await settle()
  assert.deepEqual([...selected.value], ['b2', 'b6'])
  button(container, 'Page 1').click()
  await settle()
  button(container, 'Select all rows on this page').click()
  await settle()
  assert.deepEqual([...selected.value].toSorted(), ['b1', 'b2', 'b4', 'b5', 'b6'])
})

test('an export of remote rows reads the pages the table has not shown, and the selection only where rows are read by id', async t => {
  for (const [kind, Table] of Object.entries(both)) {
    const server = serverOf(cursors(() => books)), read = []
    const written = []
    let menu
    const ExportMenu = { props: ['exporter', 'scopes', 'selectionEmpty', 'fileName'], setup: props => { menu = props; return () => null } }
    const adapter = { begin: names => { written.push(names.map(({ id }) => id)) }, write: rows => { written.push(...rows.map(({ rowID }) => rowID)) }, end: () => written.splice(0) }
    const data = shallowRef(createRemoteTableData({ columns, source: server.source, exportPageSize: 10 }))
    mount(t, () => h(Table, { label: 'Books', data: data.value, pageSize: 5, exportMenu: ExportMenu, selectionMode: 'multiple', selected: ['b2', 'b20'] }))
    await settle()
    assert.deepEqual(menu.scopes, ['view', 'all-matching'], kind)
    const all = await menu.exporter(adapter, { scope: 'all-matching' })
    assert.deepEqual(all.value, [['title', 'status', 'amount'], ...books.map(({ id }) => id)])
    assert.deepEqual(server.requests.map(({ request }) => [request.access.page, request.access.itemsPerPage, request.access.cursor]), [[1, 5, null], [1, 10, null], [2, 10, '10'], [3, 10, '20']])

    data.value = createRemoteTableData({ columns, source: server.source, readRows: ids => { read.push(ids); return books.filter(({ id }) => ids.includes(id)) } })
    await settle()
    assert.deepEqual(menu.scopes, ['view', 'selection', 'all-matching'])
    assert.equal(menu.selectionEmpty, false)
    const chosen = await menu.exporter(adapter, { scope: 'selection' })
    assert.deepEqual(chosen.value?.slice(1), ['b2', 'b20'])
    assert.deepEqual(read, [['b20']], 'a loaded row is not read again')
  }
})

test('the copy button of a grid copies cells of remote rows', async t => {
  let copied
  const clipboard = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { clipboard: { writeText: async text => { copied = text } } } })
  t.after(() => { clipboard ? Object.defineProperty(globalThis, 'navigator', clipboard) : delete globalThis.navigator })
  const container = mount(t, () => h(DataGrid, { label: 'Books', data: remote(serverOf(counted(() => books))), copyButton: TabularCopyButton }))
  await settle()
  container.querySelector('[data-part="body"] [data-part="cell"]').click()
  await settle()
  container.querySelector('.opus-tabular-copy button').click()
  await settle()
  assert.equal(copied, 'Book 1')
})

test('the cell slot receives every cell of the row, the ones without a column too', async t => {
  const source = { read: () => ({ rows: [{ id: 'r1', cells: { title: 'One', currency: 'KRW' } }] }) }
  const container = mount(t, () => h(DataTable, { label: 'Books', data: remote({ source }, columns.slice(0, 2)) }, {
    cell: ({ columnID, row, value }) => columnID === 'title' ? `${value} ${row.cells.currency}` : value === null ? 'none' : value,
  }))
  await settle()
  assert.deepEqual([...container.querySelectorAll('tbody [data-part="cell"]')].map(cell => cell.textContent), ['One KRW', 'none'])
})

test('the chip of a multiple choice names the options by their labels', async t => {
  const tags = { id: 'tags', label: 'Tags', filterMultiple: true, filterOptions: [{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'Beta' }] }
  const container = mount(t, () => h(DataTable, {
    label: 'Books', data: remote({ source: { read: () => ({ rows: [] }) } }, [tags]), filterPopover: TabularFilterPopover, defaultQuery: queryOf(filter('tags', ['b', 'a', 'gone'], 'one-of')),
  }))
  await settle()
  assert.notEqual(button(container, 'Tags: Beta, Alpha, gone, remove filter'), null)
})

test('a server render shows local rows under their first query, reads no remote ones, and both hydrate without a mismatch', async t => {
  const server = serverOf(counted(() => books))
  for (const [data, rendered] of [[createTableData({ columns, rows: books }), 5], [remote(server), 0]]) {
    const component = { render: () => h(DataTable, { label: 'Books', data, defaultQuery: queryOf(filter('status', 'open')) }) }
    const html = await renderToString(createSSRApp(component))
    assert.equal(server.requests.length, 0)
    const container = document.createElement('div')
    document.body.append(container)
    container.innerHTML = html
    assert.equal(titles(container).length, rendered)
    const warnings = []
    const warn = console.warn
    console.warn = (...values) => warnings.push(values.join(' '))
    const app = createSSRApp(component)
    t.after(() => { app.unmount(); container.remove() })
    try { app.mount(container); await settle() } finally { console.warn = warn }
    assert.deepEqual(warnings, [])
    assert.equal(titles(container).length, 5)
  }
  assert.equal(server.requests.length, 1)
})

test('local rows the source refuses show as a failure that reaches the application', async t => {
  const failures = []
  const rows = shallowRef([books[0], books[0]])
  const container = mount(t, () => h(DataTable, { label: 'Books', data: createTableData({ columns, rows: rows.value }), onSourceError: error => failures.push(error.message) }))
  await settle()
  assert.equal(failures.length, 1)
  assert.equal(status(container).dataset.opusTabularStatus, 'error')
  rows.value = books.slice(0, 2)
  await settle()
  assert.deepEqual(titles(container), ['Book 1', 'Book 2'])
})

test('a changed row that no reactive read can see shows after a reload', async t => {
  const rows = [{ id: 'a', cells: { title: 'Ada' } }, { id: 'b', cells: { title: 'Bea' } }]
  const handle = ref()
  const container = mount(t, () => h(DataTable, { ref: handle, label: 'People', data: createTableData({ columns: [columns[0]], rows }), defaultQuery: queryOf(filter('title', 'a', 'contains')) }))
  await settle()
  assert.deepEqual(titles(container), ['Ada', 'Bea'])
  rows[1].cells.title = 'Joe'
  handle.value.reload()
  await settle()
  assert.deepEqual(titles(container), ['Ada'])
})

test('a table names the two mistakes that data can be given with', async t => {
  assert.throws(() => mount(t, () => h(DataTable, { label: 'Books', data: { columns, rows: books } }), { fails: true }).errors.forEach(error => { throw error }), /createTableData.*createRemoteTableData/u)
  const data = shallowRef(createTableData({ columns, rows: books }))
  const container = mount(t, () => h(DataTable, { label: 'Books', data: data.value }), { fails: true })
  await settle()
  data.value = remote(serverOf(counted(() => books)))
  await settle()
  assert.equal(container.errors.length, 1)
  assert.match(container.errors[0].message, /another `key`/u)
  assert.equal(titles(container)[0], 'Book 1', 'the table goes on with what it had')
})

test('the parameters of a table come from its columns', () => {
  const params = createTableQueryParams({
    columns: [...columns, { id: 'tags', label: 'Tags', filterOptions: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }], filterMultiple: true }, { id: 'due', label: 'Due', type: 'date', sortable: false }, { id: 'paid', label: 'Paid', type: 'boolean' }],
    names: { due: { min: 'from', max: 'to' }, status: 'state' },
  })
  const query = params.fromParams({ title: 'x', state: 'open', amount: '3', 'amount.min': '3', tags: ['b', 'c'], from: '2026-01-01', paid: 'true', sort: ['amount.desc', 'due.asc'] })
  assert.deepEqual(query, {
    ...queryOf(filter('title', 'x', 'contains'), filter('status', 'open'), filter('tags', ['b'], 'one-of'), filter('due', { min: '2026-01-01' }, 'between'), filter('paid', true)),
    sort: [{ id: 'amount', columnID: 'amount', direction: 'descending', comparator: 'number', nulls: 'last' }],
  })
  assert.deepEqual(params.toParams(query, { page: '2' }), { page: '2', title: 'x', state: 'open', tags: 'b', from: '2026-01-01', paid: 'true', sort: 'amount.desc' })
})

test('a tabular source names its columns before it answers', () => {
  const schema = [{ id: 'title', capabilities: ['filter'] }]
  const source = createTabularSource({ columns: schema, source: { read: () => ({ rows: [] }) } })
  assert.deepEqual(source.columnSchema, { columns: schema, headers: [] })
})

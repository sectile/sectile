import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { Window } from 'happy-dom'

globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__ ??= { emit() {} }
const window = new Window({ url: 'https://sectile.test/remote-table' })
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
const { createApp, createSSRApp, h, nextTick, ref, shallowRef } = await import('vue')
const { renderToString } = await import('vue/server-renderer')
const { AppProvider, CursorPagination, RemoteDataTable, TabularFilterPopover, createTableQueryParams, createTabularSource, koMessages } = await import('@sectile/opus')

const settle = (ms = 20) => new Promise(resolve => setTimeout(resolve, ms))

function mount(t, render) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = createApp({ render })
  const errors = []
  app.config.errorHandler = error => errors.push(error)
  app.mount(container)
  t.after(() => { app.unmount(); container.remove(); assert.deepEqual(errors, []) })
  return container
}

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

const titles = container => [...container.querySelectorAll('tbody [data-part="row"]')].map(row => row.querySelector('[data-part="cell"]:not(:has(input))').textContent.trim())
const status = container => container.querySelector('[data-opus-tabular-status]')
const button = (container, name) => container.querySelector(`button[aria-label="${name}"]`)
const pageText = container => container.querySelector('.opus-cursor-pagination__page')?.textContent
const pagesOf = ({ requests }) => requests.map(({ request }) => [request.access.page, request.access.cursor])
const filter = (columnID, value, predicate = 'equals') => ({ id: columnID, scope: 'column', columnID, predicate, value, enabled: true })
const queryOf = (...filters) => ({ sort: [], filters, groups: [], aggregates: [], pivots: [] })

test('a remote table reads its first page once, shows the loading row until then and pages by number', async t => {
  let answer
  const server = serverOf(request => new Promise(resolve => { answer = () => resolve(counted(() => books)(request)) }))
  const container = mount(t, () => h(RemoteDataTable, { label: 'Books', columns, source: server.source, pageSize: 10 }))
  await settle()
  assert.equal(server.requests.length, 1)
  assert.equal(status(container).dataset.opusTabularStatus, 'loading')
  assert.equal(container.querySelector('nav'), null, 'no pager before anything is known')
  assert.deepEqual([...container.querySelectorAll('.opus-tabular-heading__label')].map(node => node.textContent), ['Title', 'Status', 'Amount'])

  answer()
  await settle()
  assert.deepEqual(titles(container), books.slice(0, 10).map(({ cells }) => cells.title))
  assert.equal(button(container, 'Page 3') !== null, true)
  button(container, 'Page 3').click()
  await settle()
  assert.deepEqual(titles(container).length, 10, 'the rows stay while the next page loads')
  answer()
  await settle()
  assert.deepEqual(titles(container), ['Book 21', 'Book 22', 'Book 23', 'Book 24', 'Book 25'])
  assert.deepEqual(pagesOf(server), [[1, null], [3, null]])
  assert.equal(container.querySelector('[aria-current="page"]').getAttribute('aria-label'), 'Page 3')
})

test('without a total the table moves through cursor pages in both directions and keeps the focus on the pressed button', async t => {
  let wait = Promise.resolve()
  const server = serverOf(async request => { await wait; return cursors(() => books)(request) })
  const container = mount(t, () => h(RemoteDataTable, { label: 'Books', columns, source: server.source, pageSize: 8 }))
  await settle()
  assert.equal(pageText(container), 'Page 1')
  assert.equal(button(container, 'Previous page').getAttribute('aria-disabled'), 'true')
  const next = button(container, 'Next page')
  for (const page of [2, 3, 4]) {
    let release
    wait = new Promise(resolve => { release = resolve })
    next.focus()
    next.click()
    await settle()
    assert.equal(document.activeElement, next)
    assert.equal(next.getAttribute('aria-busy'), 'true')
    assert.equal(button(container, 'Previous page').getAttribute('aria-busy'), null)
    next.click()
    release()
    await settle()
    assert.equal(pageText(container), `Page ${page}`)
  }
  assert.equal(document.activeElement, next)
  assert.equal(next.getAttribute('aria-disabled'), 'true')
  assert.equal(next.disabled, false)
  assert.deepEqual(titles(container), ['Book 25'])
  for (const page of [3, 2, 1]) {
    button(container, 'Previous page').click()
    await settle()
    assert.equal(pageText(container), `Page ${page}`)
  }
  assert.deepEqual(pagesOf(server), [[1, null], [2, '8'], [3, '16'], [4, '24'], [3, '16'], [2, '8'], [1, null]])
  assert.equal(titles(container)[0], 'Book 1')
})

test('one page needs no pager, and a server that knows only whether a page follows gets one', async t => {
  const few = mount(t, () => h(RemoteDataTable, { label: 'Few', columns, source: { read: () => ({ rows: books.slice(0, 2) }) } }))
  const more = mount(t, () => h(RemoteDataTable, { label: 'More', columns, pageSize: 2, source: { read: ({ access }) => ({ rows: books.slice(access.page * 2 - 2, access.page * 2), hasNextPage: access.page < 3 }) } }))
  await settle()
  assert.equal(few.querySelector('nav'), null)
  button(more, 'Next page').click()
  await settle()
  button(more, 'Next page').click()
  await settle()
  assert.deepEqual(titles(more), ['Book 5', 'Book 6'])
  assert.equal(button(more, 'Next page').getAttribute('aria-disabled'), 'true')
})

test('a filter goes to the server from the first page, and an answer without rows says that nothing matches', async t => {
  const server = serverOf(counted(() => books))
  const queries = []
  const container = mount(t, () => h(RemoteDataTable, {
    label: 'Books', columns, source: server.source, pageSize: 10, filterPopover: TabularFilterPopover,
    defaultQuery: queryOf(filter('status', 'open')), 'onUpdate:query': query => queries.push(query),
  }))
  await settle()
  assert.equal(server.requests.length, 1, 'the first filter needs no answer first')
  assert.deepEqual(server.requests[0].request.query.filters, [filter('status', 'open')])
  assert.deepEqual(titles(container), ['Book 1', 'Book 6', 'Book 11', 'Book 16', 'Book 21'])
  assert.equal(button(container, 'Filter Amount'), null, 'a column that does not filter has no button')

  button(container, 'Status: Open, remove filter').click()
  await settle()
  assert.deepEqual(queries.map(({ filters }) => filters.length), [0])
  assert.equal(titles(container).length, 10)
  button(container, 'Page 2').click()
  await settle()
  button(container, 'Sort by Amount').click()
  await settle()
  const { request } = server.requests.at(-1)
  assert.equal(request.access.page, 1, 'another order starts at the first page')
  assert.deepEqual(request.query.sort, [{ id: 'amount', columnID: 'amount', direction: 'descending', comparator: 'number', nulls: 'last' }])
})

test('the application controls the query, and an equal query asks for nothing', async t => {
  const server = serverOf(counted(() => books))
  const query = shallowRef(queryOf(filter('status', 'open')))
  const asked = []
  const container = mount(t, () => h(RemoteDataTable, { label: 'Books', columns, source: server.source, query: query.value, filterPopover: TabularFilterPopover, 'onUpdate:query': next => asked.push(next) }))
  await settle()
  button(container, 'Status: Open, remove filter').click()
  await settle()
  assert.equal(asked.length, 1)
  assert.equal(titles(container).length, 5, 'the application did not apply the change')
  query.value = queryOf(filter('status', 'open'))
  await settle()
  assert.equal(server.requests.length, 1)
  query.value = queryOf(filter('status', 'lost'))
  await settle()
  assert.equal(server.requests.length, 2)
  assert.equal(status(container).dataset.opusTabularStatus, 'empty-no-matches')
})

test('a newer request aborts the one before it, whose late answer never shows', async t => {
  const answers = []
  const server = serverOf(request => new Promise(resolve => answers.push(() => resolve(counted(() => books)(request)))))
  const query = shallowRef(queryOf())
  const container = mount(t, () => h(RemoteDataTable, { label: 'Books', columns, source: server.source, query: query.value }))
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

test('a failed page keeps the rows, names the failure and loads with the retry', async t => {
  let broken = false
  const failures = []
  const server = serverOf(request => {
    if (broken) throw new Error('offline')
    return cursors(() => books)(request)
  })
  const container = mount(t, () => h(RemoteDataTable, { label: 'Books', columns, source: server.source, pageSize: 10, onSourceError: error => failures.push(error.message) }))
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
  assert.equal(pageText(container), 'Page 2')
})

test('an answer the table refuses is reported, not shown as rows', async t => {
  const failures = []
  const container = mount(t, () => h(RemoteDataTable, { label: 'Books', columns, pageSize: 2, source: { read: () => ({ rows: books.slice(0, 1), total: 9 }) }, onSourceError: error => failures.push(error.code) }))
  await settle()
  assert.deepEqual(failures, ['response-envelope-mismatch'])
  assert.equal(status(container).dataset.opusTabularStatus, 'error')
})

test('a page that is gone gives way to the last one that is left', async t => {
  let rows = books
  const handle = ref()
  const server = serverOf(counted(() => rows))
  const container = mount(t, () => h(RemoteDataTable, { ref: handle, label: 'Books', columns, source: server.source, pageSize: 5 }))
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
  const props = shallowRef({ columns, pageSize: 5, source: serverOf(counted(() => books)).source })
  const first = serverOf(counted(() => books))
  props.value = { columns, pageSize: 5, source: first.source }
  const container = mount(t, () => h(RemoteDataTable, { label: 'Books', ...props.value }))
  await settle()
  button(container, 'Page 5').click()
  await settle()
  props.value = { ...props.value, pageSize: 10 }
  await settle()
  assert.deepEqual(pagesOf(first).map(([page]) => page), [1, 5, 3])

  props.value = { ...props.value, columns: columns.map(column => ({ ...column })) }
  await settle()
  assert.equal(first.requests.length, 3, 'equal columns ask for nothing')
  props.value = { ...props.value, columns: [...columns, { id: 'note', label: 'Note' }] }
  await settle()
  assert.equal(first.requests.length, 4)
  assert.equal(container.querySelectorAll('[data-part="column-header"]').length, 4)
  assert.equal(titles(container).length, 5, 'a column the rows have no value for is empty')

  const second = serverOf(cursors(() => books.slice(3)))
  props.value = { ...props.value, source: second.source }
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
  const container = mount(t, () => h(RemoteDataTable, {
    label: 'Books', columns, source: server.source, pageSize: 5, selectionMode: 'multiple', isRowSelectable: row => row.id !== 'b3',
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

test('the cell slot receives every cell of the row, the ones without a column too', async t => {
  const source = { read: () => ({ rows: [{ id: 'r1', cells: { title: 'One', currency: 'KRW' } }] }) }
  const container = mount(t, () => h(RemoteDataTable, { label: 'Books', columns: columns.slice(0, 2), source }, {
    cell: ({ columnID, row, value }) => columnID === 'title' ? `${value} ${row.cells.currency}` : value === null ? 'none' : value,
  }))
  await settle()
  assert.deepEqual([...container.querySelectorAll('tbody [data-part="cell"]')].map(cell => cell.textContent), ['One KRW', 'none'])
})

test('the chip of a multiple choice names the options by their labels', async t => {
  const tags = { id: 'tags', label: 'Tags', filterMultiple: true, filterOptions: [{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'Beta' }] }
  const container = mount(t, () => h(RemoteDataTable, {
    label: 'Books', columns: [tags], source: { read: () => ({ rows: [] }) }, filterPopover: TabularFilterPopover, defaultQuery: queryOf(filter('tags', ['b', 'a', 'gone'], 'one-of')),
  }))
  await settle()
  assert.notEqual(button(container, 'Tags: Beta, Alpha, gone, remove filter'), null)
})

test('a server render reads nothing and hydrates without a mismatch', async t => {
  const server = serverOf(counted(() => books))
  const component = { render: () => h(RemoteDataTable, { label: 'Books', columns, source: server.source, defaultQuery: queryOf(filter('status', 'open')) }) }
  const html = await renderToString(createSSRApp(component))
  assert.equal(server.requests.length, 0)
  const container = document.createElement('div')
  document.body.append(container)
  container.innerHTML = html
  const warnings = []
  const warn = console.warn
  console.warn = (...values) => warnings.push(values.join(' '))
  const app = createSSRApp(component)
  t.after(() => { app.unmount(); container.remove() })
  try { app.mount(container); await settle() } finally { console.warn = warn }
  assert.deepEqual(warnings, [])
  assert.equal(server.requests.length, 1)
  assert.equal(titles(container).length, 5)
})

test('the cursor pager is named by the messages, shows the wait on the pressed button only and can be disabled', async t => {
  const state = shallowRef({ modelValue: 2, hasPrevious: true, hasNext: true })
  const pages = []
  const container = mount(t, () => h(AppProvider, { messages: koMessages }, () => h(CursorPagination, {
    ...state.value, 'onUpdate:modelValue': page => { pages.push(page); if (page === 1) state.value = { ...state.value, loading: true } },
  })))
  const [previous, next] = container.querySelectorAll('nav button')
  assert.deepEqual([container.querySelector('nav'), previous, next].map(node => node.getAttribute('aria-label')), ['페이지 탐색', '이전 페이지', '다음 페이지'])
  assert.equal(pageText(container), '2 페이지')
  previous.click()
  await nextTick()
  assert.deepEqual([previous, next].map(node => node.getAttribute('aria-busy')), ['true', null])
  next.click()
  state.value = { modelValue: 1, hasPrevious: false, hasNext: true, loading: false }
  await nextTick()
  previous.click()
  next.click()
  await nextTick()
  state.value = { ...state.value, modelValue: 2, loading: true }
  await nextTick()
  assert.deepEqual([previous, next].map(node => node.getAttribute('aria-busy')), [null, null], 'a wait with another cause belongs to no button')
  state.value = { modelValue: 1, hasPrevious: false, hasNext: true, disabled: true }
  await nextTick()
  assert.equal(next.disabled, true)
  assert.deepEqual(pages, [1, 2])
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

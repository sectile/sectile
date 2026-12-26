import assert from 'node:assert/strict'
import test from 'node:test'
import { createTestWindow } from './happy-dom.mjs'

const window = createTestWindow({ url: 'http://localhost/' })
Object.assign(globalThis, {
  window, document: window.document, Node: window.Node, Element: window.Element, HTMLElement: window.HTMLElement,
  SVGElement: window.SVGElement, Event: window.Event, FocusEvent: window.FocusEvent, MutationObserver: window.MutationObserver,
})

const { createApp, createSSRApp, effectScope, h, nextTick, reactive, ref, shallowRef } = await import('vue')
const { renderToString } = await import('vue/server-renderer')
const { AsyncContent } = await import('../.verification-dist/async-content.js')
const { useDataSource, usePagedSource } = await import('../.verification-dist/data-source.js')
const { PaginationItem, PaginationRoot } = await import('../.verification-dist/pagination.js')

const settle = async () => { for (let turn = 0; turn < 4; turn += 1) { await nextTick(); await new Promise((resolve) => setTimeout(resolve, 0)) } }
const slots = {
  default: ({ data, busy }) => h('p', { class: 'data', 'data-busy': String(busy) }, String(data)),
  loading: () => 'waiting',
  empty: () => 'none',
  error: ({ error, retryable, retry, hasContent }) => [`failed ${error.message} ${hasContent}`, retryable ? h('button', { onClick: retry }, 'again') : null],
}
/** What the region shows, as one line. */
const shown = (host) => [...host.querySelectorAll('[data-scope="async-content"][data-part="content"], [data-part="notice"]')].map((part) => part.textContent).join(' | ')

function mount(t, render) {
  const host = document.createElement('div')
  document.body.append(host)
  const app = createApp({ render })
  app.mount(host)
  t.after(() => { app.unmount(); host.remove() })
  return { host, app }
}
/** A source whose answers a test gives, by the order they were asked for. */
function answered() {
  const reads = []
  return { reads, read: (query, { signal }) => new Promise((resolve, reject) => { reads.push({ query, signal, resolve, reject }) }) }
}

test('AsyncContent reads its source, keeps the content during a reload and after a failed one, and reads again on retry', async (t) => {
  const source = answered(), query = ref('a')
  const { host } = mount(t, () => h(AsyncContent, { source, query: query.value }, slots))
  assert.equal(shown(host), 'waiting')
  await settle()
  source.reads[0].resolve(['one'])
  await settle()
  assert.equal(shown(host), 'one')
  query.value = 'b'
  await settle()
  assert.deepEqual([shown(host), host.querySelector('.data').dataset.busy, source.reads[1].query], ['one', 'true', 'b'])
  source.reads[1].reject(new Error('offline'))
  await settle()
  assert.equal(shown(host), 'one | failed offline trueagain')
  host.querySelector('button').click()
  await settle()
  assert.equal(shown(host), 'one')
  source.reads[2].resolve([])
  await settle()
  assert.equal(shown(host), 'none')
})

test('AsyncContent asks again only for something else, also when the query is written in place', async (t) => {
  const source = answered(), filters = reactive({ status: 'open', tags: ['a'] }), other = ref(0)
  mount(t, () => h(AsyncContent, { source, query: { filters, page: 1 }, 'data-other': other.value }, slots))
  await settle()
  other.value += 1
  await settle()
  assert.equal(source.reads.length, 1, 'a render with the same query reads nothing')
  filters.tags.push('b')
  await settle()
  assert.deepEqual(source.reads.map(({ query }) => query.filters.tags), [['a'], ['a', 'b']], 'a request keeps what it asked for')
  assert.equal(source.reads[0].signal.aborted, true)
})

test('AsyncContent offers no retry for a failure that would come back', async (t) => {
  const { host } = mount(t, () => h(AsyncContent, { source: { read: () => { throw Object.assign(new Error('gone'), { retryable: false }) } } }, slots))
  await settle()
  assert.equal(shown(host), 'failed gone false')
})

test('AsyncContent shows a state that the application holds, and judges emptiness as it is told', async (t) => {
  let retries = 0
  const state = shallowRef({ status: 'pending' })
  const { host } = mount(t, () => h(AsyncContent, { state: state.value, empty: (data) => data.total === 0 }, { ...slots, default: ({ data }) => `${data.total} found` }))
  assert.equal(shown(host), 'waiting')
  state.value = { status: 'failed', error: new Error('offline'), retry: () => { retries += 1 } }
  await settle()
  host.querySelector('button').click()
  assert.equal(retries, 1)
  state.value = { status: 'ready', data: { total: 0 } }
  await settle()
  assert.equal(shown(host), 'none')
  state.value = { status: 'ready', data: { total: 3 } }
  await settle()
  assert.equal(shown(host), '3 found')
})

test('AsyncContent keeps the focus of a retry that leaves with the failure', async (t) => {
  const state = shallowRef({ status: 'failed', error: new Error('offline'), retry: () => {} })
  const { host } = mount(t, () => h(AsyncContent, { state: state.value }, slots))
  host.querySelector('button').focus()
  state.value = { status: 'pending' }
  await settle()
  assert.equal(document.activeElement === host.firstElementChild, true)
  document.activeElement.blur()
})

test('AsyncContent renders the wait, or the content it was given, on a server', async () => {
  const source = { read: () => assert.fail('a server reads nothing') }
  assert.match(await renderToString(createSSRApp({ render: () => h(AsyncContent, { source }, slots) })), /data-notice="loading"[^>]*aria-busy="true".*waiting/)
  const given = await renderToString(createSSRApp({ render: () => h(AsyncContent, { source, query: 1, initial: { query: 1, result: ['one'] } }, slots) }))
  assert.match(given, /class="data"[^>]*>one</)
})

test('AsyncContent does not read what it was given, unless the query is another one', async (t) => {
  const source = answered()
  mount(t, () => h(AsyncContent, { source, query: { page: 1 }, initial: { query: { page: 1 }, result: ['one'] } }, slots))
  mount(t, () => h(AsyncContent, { source, query: { page: 2 }, initial: { query: { page: 1 }, result: ['one'] } }, slots))
  await settle()
  assert.deepEqual(source.reads.map(({ query }) => query), [{ page: 2 }])
})

test('useDataSource follows its source and ends with its scope', async () => {
  const scope = effectScope()
  const source = shallowRef({ read: (query) => `first ${query}` })
  const data = scope.run(() => useDataSource(source))
  assert.deepEqual(await data.request('a'), { status: 'succeeded', result: 'first a' })
  assert.equal(data.snapshot.value.data.result, 'first a')
  source.value = { read: (query) => `second ${query}` }
  assert.deepEqual(data.snapshot.value, { status: 'idle' })
  assert.deepEqual(await data.request('a'), { status: 'succeeded', result: 'second a' })
  scope.stop()
  assert.equal((await data.request('b')).status, 'canceled')
})

test('A source and a query that change together are read once', async (t) => {
  const first = answered(), second = answered(), asked = shallowRef({ source: first, query: { q: 1 } })
  mount(t, () => h(AsyncContent, asked.value, slots))
  const scope = effectScope()
  t.after(() => scope.stop())
  scope.run(() => usePagedSource(() => asked.value.source, { query: () => asked.value.query }))
  await settle()
  asked.value = { source: second, query: { q: 2 } }
  await settle()
  assert.deepEqual(first.reads.map(({ query, signal }) => [query.query ?? query, signal.aborted]), [[{ q: 1 }, true], [{ q: 1 }, true]])
  assert.deepEqual(second.reads.map(({ query }) => query.query ?? query), [{ q: 2 }, { q: 2 }], 'one read of each owner')
})

test('usePagedSource follows the query of its owner after a canceled change of it', async (t) => {
  const source = answered(), status = ref('open'), scope = effectScope()
  t.after(() => scope.stop())
  const list = scope.run(() => usePagedSource(source, { query: status }))
  const last = () => { const { query, page, cursor } = source.reads.at(-1).query; return [query, page, cursor] }
  source.reads[0].resolve({ items: ['a'], nextCursor: 'b' }); await settle()
  list.page.value = 2
  source.reads[1].resolve({ items: ['b'], nextCursor: 'c' }); await settle()
  status.value = 'closed'; await settle()
  assert.deepEqual(last(), ['closed', 1, null])
  list.cancel()
  assert.deepEqual([list.items.value, list.page.value, list.content.value.status], [['b'], 2, 'ready'])
  list.reload()
  assert.deepEqual([source.reads.length, last()], [4, ['closed', 1, null]])
  list.cancel()
  list.page.value = 3
  assert.deepEqual([source.reads.length, last()], [5, ['closed', 1, null]], 'a page of the former query is none of this one')
  list.cancel()
  status.value = 'open'; await settle()
  assert.equal(source.reads.length, 5, 'the shown page answers it')
  list.page.value = 3
  assert.deepEqual(last(), ['open', 3, 'c'])
  list.reload()
  assert.deepEqual([source.reads.length, source.reads.at(-2).signal.aborted], [7, true], 'a reload does not join a read that began before it')
})

test('usePagedSource asks once for what changes in one step, and for what the owner holds in the end', async (t) => {
  const first = answered(), second = answered(), source = ref(first), query = ref('a'), scope = effectScope()
  t.after(() => scope.stop())
  const list = scope.run(() => usePagedSource(source, { query, itemsPerPage: 10 }))
  const asked = (from) => from.reads.map(({ query: { query: text, page, itemsPerPage } }) => [text, page, itemsPerPage])
  first.reads[0].resolve({ items: ['1'], total: 50 }); await settle()
  query.value = 'b'; list.itemsPerPage.value = 20; await settle()
  assert.deepEqual(asked(first).slice(1), [['b', 1, 20]], 'one read for a query and a page size')
  query.value = 'c'; list.page.value = 1; query.value = 'b'; await settle()
  assert.deepEqual(asked(first).at(-1), ['b', 1, 20], 'the list is back on the query of its owner')
  const before = first.reads.length
  source.value = second; list.page.value = 3; await settle()
  assert.deepEqual([first.reads.length - before, asked(second)], [0, [['b', 1, 20]]], 'the former source is not asked any more')
  source.value = first; list.itemsPerPage.value = 0; await settle()
  assert.deepEqual([asked(first).at(-1), list.itemsPerPage.value], [['b', 1, 20], 20], 'a size that is none is left out')
})

test('usePagedSource waits for its first page, and for none after that was canceled', async (t) => {
  const source = answered(), seen = []
  let list
  const { host } = mount(t, () => h({
    setup() {
      list = usePagedSource(source, { itemsPerPage: 3 })
      list.itemsPerPage.value = 5
      seen.push(list.content.value.status, source.reads.length)
      return () => h(AsyncContent, { state: list.content.value }, slots)
    },
  }))
  assert.deepEqual(seen, ['pending', 0], 'a size that is set before reads nothing yet')
  await settle()
  assert.deepEqual([source.reads.length, source.reads[0].query.itemsPerPage, shown(host)], [1, 5, 'waiting'])
  list.cancel()
  await settle()
  assert.deepEqual([list.content.value.status, shown(host)], ['idle', ''])
  list.reload()
  source.reads[1].resolve({ items: [] })
  await settle()
  assert.equal(shown(host), 'none')
})

test('AsyncContent takes a source that found nothing as empty, and reads anew on reload', async (t) => {
  const source = answered(), region = ref()
  const { host } = mount(t, () => h(AsyncContent, { source, ref: region }, slots))
  await settle()
  region.value.reload()
  assert.deepEqual([source.reads.length, source.reads[0].signal.aborted], [2, true])
  source.reads[1].resolve(null)
  await settle()
  assert.equal(shown(host), 'none')
})

const letters = [...'abcdefgh']
const byCursor = {
  read({ cursor, itemsPerPage, query }) {
    const items = letters.filter((letter) => letter >= (query?.from ?? 'a'))
    const start = cursor === null ? 0 : items.indexOf(cursor)
    return { items: items.slice(start, start + itemsPerPage), nextCursor: items[start + itemsPerPage] ?? null }
  },
}

test('usePagedSource, AsyncContent and a pager make a list that is read by cursor', async (t) => {
  const filters = reactive({ from: 'a' })
  let list
  const { host } = mount(t, () => h({
    setup() {
      list = usePagedSource(byCursor, { query: filters, itemsPerPage: 3 })
      return () => [
        h(AsyncContent, { state: list.content.value }, { ...slots, default: ({ data }) => data.join('') }),
        h(PaginationRoot, list.pagination.value, { default: ({ items }) => items.map((item) => h(PaginationItem, { item, key: item.type === 'page' ? item.page : item.control ?? item.side }, () => item.type === 'page' ? String(item.page) : item.control ?? '…')) }),
      ]
    },
  }))
  const pager = host.querySelector('nav') ?? host.lastElementChild
  const press = async (name) => { [...host.querySelectorAll('button')].find((button) => button.textContent === name).click(); await settle() }
  const pages = () => [...host.querySelectorAll('[data-part="page"]')].map((page) => page.getAttribute('aria-current') === 'page' ? `[${page.textContent}]` : page.textContent).join(' ')
  assert.equal(host.querySelector('[role="navigation"]').getAttribute('aria-busy'), 'true')
  await settle()
  assert.ok(pager)
  assert.deepEqual([shown(host), pages()], ['abc', '[1] 2'])
  await press('next-page')
  await press('next-page')
  assert.deepEqual([shown(host), pages(), list.cursor.value], ['gh', '1 2 [3]', 'g'])
  await press('1')
  assert.deepEqual([shown(host), pages()], ['abc', '[1] 2 3'])
  list.page.value = 2
  await settle()
  assert.equal(shown(host), 'def')
  filters.from = 'd'
  await settle()
  assert.deepEqual([shown(host), list.page.value], ['def', 1])
  list.itemsPerPage.value = 5
  await settle()
  assert.deepEqual([shown(host), pages()], ['defgh', '[1]'])
})

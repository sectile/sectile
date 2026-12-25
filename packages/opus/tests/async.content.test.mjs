import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { Window } from 'happy-dom'

globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__ ??= { emit() {} }
const window = new Window({ url: 'https://sectile.test/content' })
after(async () => {
  await window.happyDOM.abort()
  await window.happyDOM.close()
})
Object.assign(globalThis, {
  window, document: window.document, Node: window.Node, Element: window.Element, HTMLElement: window.HTMLElement,
  SVGElement: window.SVGElement, Event: window.Event, FocusEvent: window.FocusEvent, KeyboardEvent: window.KeyboardEvent,
  MutationObserver: window.MutationObserver, ResizeObserver: window.ResizeObserver, getComputedStyle: window.getComputedStyle.bind(window),
})
const { createApp, h, nextTick, shallowRef } = await import('vue')
const { renderToString } = await import('vue/server-renderer')
const { AppProvider, AsyncContent, Pagination, koMessages, usePagedSource } = await import('@sectile/opus')

const settle = (ms = 10) => new Promise(resolve => setTimeout(resolve, ms))
const list = { default: ({ data }) => h('ul', data.map(item => h('li', item))) }

function mount(t, component) {
  const host = document.body.appendChild(document.createElement('div'))
  const app = createApp(component)
  app.mount(host)
  t.after(() => { app.unmount(); host.remove() })
  return host
}
const notice = host => host.querySelector('.opus-async-content > [data-part="notice"]')
const items = host => [...host.querySelectorAll('.opus-async-content > [data-part="content"] li')].map(item => item.textContent)

test('content is read for each query, stays while other content loads and offers the retry of a failure', async t => {
  const reads = [], query = shallowRef({ term: 'a' }), handle = shallowRef()
  const source = { read: asked => new Promise((resolve, reject) => reads.push({ asked, resolve, reject })) }
  const host = mount(t, () => h(AsyncContent, { ref: handle, source, query: query.value }, list))
  assert.equal(notice(host).dataset.notice, 'loading')
  assert.equal(notice(host).textContent, 'Loading…')
  await settle()
  reads[0].resolve(['Ada'])
  await settle()
  assert.deepEqual([items(host), notice(host)], [['Ada'], null])

  query.value = { term: 'a' }
  await settle()
  assert.equal(reads.length, 1, 'an equal query asks for nothing')
  query.value = { term: 'b' }
  await settle()
  assert.deepEqual([items(host), host.firstElementChild.getAttribute('aria-busy')], [['Ada'], 'true'])
  reads[1].reject(new Error('offline'))
  await settle()
  assert.deepEqual([items(host), notice(host).dataset.notice], [['Ada'], 'error'], 'the failure stands beside the content')
  assert.equal(notice(host).querySelector('button').textContent.trim(), 'Try again')
  notice(host).querySelector('button').click()
  await settle()
  assert.deepEqual(reads.map(({ asked }) => asked.term), ['a', 'b', 'b'])
  reads[2].resolve([])
  await settle()
  assert.equal(notice(host).textContent, 'Nothing to show.')
  handle.value.reload()
  await settle()
  assert.equal(reads.length, 4)
})

test('a paged list moves with the one pager, by number and by cursor', async t => {
  const names = Array.from({ length: 7 }, (_, index) => `Item ${index + 1}`)
  const byCursor = { read: ({ itemsPerPage, cursor }) => {
    const start = Number(cursor ?? 0), end = start + itemsPerPage
    return { items: names.slice(start, end), nextCursor: end < names.length ? String(end) : null }
  } }
  const byNumber = { read: ({ page, itemsPerPage }) => ({ items: names.slice((page - 1) * itemsPerPage, page * itemsPerPage), total: names.length }) }
  for (const source of [byCursor, byNumber]) {
    const host = mount(t, { setup() {
      const { content, pagination } = usePagedSource(source, { itemsPerPage: 3 })
      return () => [h(AsyncContent, { state: content.value }, list), h(Pagination, pagination.value)]
    } })
    await settle()
    const press = async name => { host.querySelector(`button[aria-label="${name}"]`).click(); await settle() }
    assert.deepEqual(items(host), names.slice(0, 3))
    await press('Next page')
    await press('Next page')
    assert.deepEqual([items(host), host.querySelector('[aria-current="page"]').getAttribute('aria-label')], [['Item 7'], 'Page 3'])
    assert.equal(host.querySelector('button[aria-label="Next page"]').getAttribute('aria-disabled'), 'true')
    await press('Page 1')
    assert.deepEqual(items(host), names.slice(0, 3))
  }
})

test('the texts come from the messages and from the labels, and a retry shows only for a failure that can pass', async () => {
  const labels = { loadingLabel: '주문을 불러오는 중', emptyLabel: '주문 없음', errorLabel: '주문을 불러오지 못했습니다', retryLabel: '주문 다시 불러오기' }
  const text = async (props, own) => {
    const html = await renderToString(h(AppProvider, { messages: koMessages }, () => h(AsyncContent, props, { ...list, ...own })))
    return html.replaceAll(/<!--.*?-->/gu, '').replaceAll(/<[^>]*>/gu, '|').split('|').filter(Boolean)
  }
  const failed = { status: 'failed', error: new Error('offline'), retry() {} }
  assert.deepEqual(await text({ state: { status: 'pending' } }), ['불러오는 중…'])
  assert.deepEqual(await text({ state: { status: 'ready', data: [] } }), ['표시할 내용이 없습니다.'])
  assert.deepEqual(await text({ state: failed }), ['내용을 불러오지 못했습니다.', '다시 시도'])
  assert.deepEqual(await text({ state: { status: 'failed', error: new Error('gone') } }), ['내용을 불러오지 못했습니다.'])
  assert.deepEqual(await text({ state: { status: 'pending' }, ...labels }), ['주문을 불러오는 중'])
  assert.deepEqual(await text({ state: { status: 'ready', data: [] }, ...labels }), ['주문 없음'])
  assert.deepEqual(await text({ state: failed, ...labels }), ['주문을 불러오지 못했습니다', '주문 다시 불러오기'])
  assert.deepEqual(await text({ state: { status: 'ready', data: [] } }, { empty: () => h('h2', '첫 주문을 기다립니다') }), ['첫 주문을 기다립니다'])
  assert.deepEqual(await text({ state: { status: 'ready', data: ['Ada'] }, empty: data => data.length < 2 }), ['표시할 내용이 없습니다.'])
})

test('what is announced is the label, whatever the notice draws', async t => {
  const state = shallowRef({ status: 'pending' })
  const host = mount(t, () => h(AsyncContent, { state: state.value, emptyLabel: 'No orders', errorLabel: 'Orders failed' }, { ...list, empty: () => h('i', 'picture') }))
  await settle()
  const region = document.querySelector('[role="status"], [aria-live="polite"]')
  state.value = { status: 'failed', error: new Error('offline'), retry() {} }
  await nextTick(); await settle(300)
  assert.equal(region.textContent, 'Orders failed')
  state.value = { status: 'ready', data: [] }
  await nextTick(); await settle(300)
  assert.equal(region.textContent, 'No orders')
  assert.equal(notice(host).textContent, 'picture')
})

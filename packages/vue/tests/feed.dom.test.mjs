/* A feed whose application answers requests, adds items by itself, or starts over. */
import assert from 'node:assert/strict'
import test from 'node:test'
import { createTestWindow } from './happy-dom.mjs'

const window = createTestWindow({ url: 'https://sectile.dev/' })
const { document } = window
Object.assign(globalThis, {
  window, document, Node: window.Node, Element: window.Element, HTMLElement: window.HTMLElement,
  HTMLButtonElement: window.HTMLButtonElement, SVGElement: window.SVGElement, Event: window.Event, MutationObserver: window.MutationObserver,
})
const { KeepAlive, createApp, h, nextTick, shallowRef } = await import('vue')
const { FeedItem, FeedLoadEarlier, FeedLoadNewer, FeedRoot } = await import('../.verification-dist/feed.js')

const settle = async () => { for (let turn = 0; turn < 5; turn += 1) await nextTick() }

/** Shows a feed with the props of `given`, which the test replaces as an application does. */
async function mount(first) {
  const host = document.createElement('div'), given = shallowRef(first), visible = shallowRef(true)
  const requests = [], highlighted = [], errors = [], root = shallowRef()
  let state
  const render = () => h(FeedRoot, {
    ref: root, ...given.value,
    onRequestWindow: (...request) => { requests.push(...request) },
    'onUpdate:highlightedValue': (id) => { highlighted.push(id) },
  }, {
    default: (current) => {
      state = current
      return [h(FeedLoadEarlier), given.value.items.map((id) => h(FeedItem, { key: id, value: id }, () => id)), h(FeedLoadNewer)]
    },
  })
  const app = createApp({ render: () => h(KeepAlive, null, { default: () => visible.value ? render() : null }) })
  app.config.errorHandler = (error) => { errors.push(error.message) }
  app.config.warnHandler = (message) => { errors.push(message) }
  document.body.append(host)
  app.mount(host)
  await settle()
  const button = (part) => host.querySelector(`[data-part="load-${part}"]`), item = (id) => host.querySelector(`[data-sectile-feed-item="${id}"]`)
  return {
    host, requests, highlighted, errors, visible, root, item,
    state: () => state,
    offered: () => ['earlier', 'newer'].filter((part) => button(part).getAttribute('aria-disabled') !== 'true'),
    button,
    ask: async (part) => { button(part).click(); await settle() },
    give: async (props) => { given.value = { ...given.value, ...props }; await settle() },
    press: async (target, key) => { target.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })); await settle() },
    dispose: () => { app.unmount(); host.remove() },
  }
}

test('a feed says where its window stands, and offers only what is still there', async () => {
  const view = await mount({ items: ['c', 'd'], start: 2, total: 6 })
  try {
    const place = (id) => [view.item(id).getAttribute('aria-posinset'), view.item(id).getAttribute('aria-setsize')]
    assert.deepEqual([place('c'), place('d'), view.offered()], [['3', '6'], ['4', '6'], ['earlier', 'newer']])
    await view.ask('newer')
    assert.deepEqual(view.requests, [{ direction: 'after', anchor: 'd', revision: 0, requestGeneration: 1 }])
    assert.deepEqual(view.offered(), [], 'one request at a time')
    await view.give({ items: ['c', 'd', 'e', 'f'], revision: 1, requestGeneration: 1 })
    assert.deepEqual([place('f'), view.offered(), view.state().pending], [['6', '6'], ['earlier'], null])
    await view.give({ items: ['a', 'b', 'c', 'd', 'e', 'f'], start: 0, revision: 2, requestGeneration: null })
    assert.deepEqual([place('a'), view.offered()], [['1', '6'], []])
    await view.give({ setSize: -1, getPosition: () => 9 })
    assert.deepEqual([place('a'), view.errors], [['9', '-1'], []])
  } finally { view.dispose() }
})

test('the button that asked keeps the focus while the answer is on its way, and asks once', async () => {
  const view = await mount({ items: ['c', 'd'], start: 2, total: 4 })
  try {
    const earlier = view.button('earlier')
    earlier.focus()
    await view.ask('earlier'); await view.ask('earlier')
    assert.deepEqual([view.requests.length, view.offered(), earlier.disabled, document.activeElement === earlier], [1, [], false, true])
    await view.give({ items: ['a', 'b', 'c', 'd'], start: 0, revision: 1, requestGeneration: 1 })
    assert.deepEqual([view.offered(), document.activeElement === earlier], [[], true], 'nothing is left, and the focus stays')
    await view.give({ disabled: true })
    assert.equal(earlier.disabled, true, 'a disabled feed disables its buttons')
    assert.deepEqual(view.errors, [])
  } finally { view.dispose() }
})

test('a request that failed ends without new items, and the next one has its own number', async () => {
  const view = await mount({ items: ['a'], revision: 4 })
  try {
    await view.ask('newer')
    await view.give({ requestGeneration: 1 })
    assert.deepEqual([view.state().pending, view.offered()], [null, ['earlier', 'newer']])
    await view.ask('newer')
    assert.deepEqual(view.requests.map(({ requestGeneration }) => requestGeneration), [1, 2])
    await view.give({ requestGeneration: 1, label: 'Updates' })
    assert.equal(view.state().pending, 'after', 'the answer to an earlier request ends none of the later ones')
    assert.deepEqual(view.errors, [])
  } finally { view.dispose() }
})

test('items that come by themselves leave a request open, and items that say nothing about it are refused', async () => {
  const view = await mount({ items: ['a', 'b'] })
  try {
    await view.ask('earlier')
    await view.give({ items: ['a', 'b', 'live'], revision: 1, requestGeneration: null })
    assert.deepEqual([view.state().pending, view.state().revision, view.errors], ['before', 1, []])
    await view.give({ items: ['a', 'b', 'live', 'more'], revision: 2, requestGeneration: undefined })
    assert.deepEqual([view.state().revision, view.errors.length], [1, 1])
    await view.give({ requestGeneration: 1 })
    assert.deepEqual([view.state().pending, view.state().revision, view.errors.length], [null, 2, 1])
  } finally { view.dispose() }
})

test('a lower revision starts another feed, which an answer to the earlier one does not reach', async () => {
  const view = await mount({ items: ['a', 'b'], revision: 3 })
  try {
    view.item('b').focus()
    await settle()
    await view.ask('newer')
    await view.give({ items: ['b', 'x'], revision: 0 })
    assert.deepEqual([view.state().pending, view.state().revision, view.state().highlightedValue], [null, 0, 'b'])
    await view.ask('newer')
    assert.deepEqual(view.requests.map(({ requestGeneration }) => requestGeneration), [1, 2])
    await view.give({ requestGeneration: 1 })
    assert.equal(view.state().pending, 'after')
    assert.deepEqual(view.errors, [])
  } finally { view.dispose() }
})

test('a request outlives a new function in every render, and the time that a feed is kept alive without being shown', async () => {
  const view = await mount({ items: ['a', 'b'], getPosition: () => 1 })
  try {
    await view.ask('newer')
    for (let turn = 0; turn < 3; turn += 1) await view.give({ getPosition: () => turn })
    view.visible.value = false
    await settle()
    view.visible.value = true
    await settle()
    assert.deepEqual([view.requests.length, view.state().pending], [1, 'after'])
    view.visible.value = false
    await settle()
    await view.give({ items: ['a', 'b', 'c'], revision: 1, requestGeneration: 1 })
    view.visible.value = true
    await settle()
    assert.deepEqual([view.state().pending, view.requests.length, view.errors], [null, 1, []])
  } finally { view.dispose() }
})

test('the focus stays with the person, moves by the keys of a feed, and comes when the application asks', async () => {
  const view = await mount({ items: ['a', 'b', 'c'] })
  try {
    assert.equal(view.item('a').tabIndex, 0)
    assert.equal(document.activeElement, document.body)
    await view.give({ items: ['x', 'a', 'b', 'c'], revision: 1 })
    assert.deepEqual([document.activeElement === document.body, view.state().highlightedValue], [true, 'a'], 'the person keeps their place')
    view.root.value.focus()
    await settle()
    assert.equal(document.activeElement, view.item('a'))
    await view.press(view.item('a'), 'PageDown')
    assert.equal(document.activeElement, view.item('b'))
    await view.give({ items: ['x', 'a', 'c'], revision: 2 })
    assert.equal(document.activeElement, view.item(view.state().highlightedValue), 'an article that leaves hands the focus on')
    assert.equal(view.highlighted.at(-1), view.state().highlightedValue)
    assert.deepEqual(view.errors, [])
  } finally { view.dispose() }
})

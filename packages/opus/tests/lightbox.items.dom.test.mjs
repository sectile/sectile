import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { Window } from 'happy-dom'

const window = new Window({ url: 'https://sectile.test/lightbox' })
after(async () => {
  await window.happyDOM.abort()
  await window.happyDOM.close()
})
const visual = Object.assign(new window.EventTarget(), { offsetLeft: 0, offsetTop: 0, width: 1024, height: 768, scale: 1 })
Object.defineProperty(window, 'visualViewport', { configurable: true, value: visual })
class ResizeObserver { observe() {} unobserve() {} disconnect() {} }
window.ResizeObserver = ResizeObserver
Object.assign(globalThis, {
  window, document: window.document, Node: window.Node, Element: window.Element, HTMLElement: window.HTMLElement, SVGElement: window.SVGElement,
  HTMLButtonElement: window.HTMLButtonElement, HTMLInputElement: window.HTMLInputElement, HTMLVideoElement: window.HTMLVideoElement,
  Event: window.Event, UIEvent: window.UIEvent, KeyboardEvent: window.KeyboardEvent, PointerEvent: window.PointerEvent,
  MutationObserver: window.MutationObserver, ResizeObserver, getComputedStyle: window.getComputedStyle.bind(window),
  requestAnimationFrame: window.requestAnimationFrame.bind(window), cancelAnimationFrame: window.cancelAnimationFrame.bind(window),
})
const { createApp, h, ref } = await import('vue')
const { Lightbox } = await import('@sectile/opus')

const settle = (ms = 20) => new Promise(resolve => setTimeout(resolve, ms))
const photo = id => ({ id, kind: 'image', src: `/${id}.jpg`, alt: id, label: id })

function mount(t, ids, options = {}) {
  const container = document.body.appendChild(document.createElement('div'))
  const out = { items: ref(ids.map(photo)), index: ref(options.index ?? 0), open: ref(true), indexes: [] }
  const app = createApp({ render: () => h(Lightbox, {
    items: out.items.value, index: out.index.value, open: out.open.value, title: 'Photos',
    'onUpdate:index': value => { out.indexes.push(value); out.index.value = value },
    'onUpdate:open': value => { out.open.value = value },
  }) })
  app.mount(container)
  t.after(() => { app.unmount(); container.remove() })
  out.shown = () => document.querySelector('[role="dialog"][data-state="open"] .opus-lightbox__visual img')?.getAttribute('alt') ?? null
  out.set = ids => { out.items.value = ids.map(photo) }
  return out
}

test('the photo on screen stays when others come before it or leave', async t => {
  const box = mount(t, ['a', 'b', 'c'], { index: 1 })
  await settle()
  assert.equal(box.shown(), 'b')
  box.set(['new', 'a', 'b', 'c'])
  await settle()
  assert.deepEqual([box.shown(), box.index.value], ['b', 2])
  box.set(['b', 'c'])
  await settle()
  assert.deepEqual([box.shown(), box.index.value], ['b', 0])
  box.set(['c', 'd'])
  await settle()
  assert.deepEqual([box.shown(), box.index.value], ['c', 0], 'the photo that takes the place of a removed one')
  assert.deepEqual(box.indexes, [2, 0])
})

test('another index asks for another photo, also together with another list', async t => {
  const box = mount(t, ['a', 'b', 'c'])
  await settle()
  box.set(['x', 'y', 'z'])
  box.index.value = 2
  await settle()
  assert.deepEqual([box.shown(), box.indexes], ['z', []])
})

test('the viewer closes with its last photo and a later one does not open it again', async t => {
  const box = mount(t, ['a'])
  await settle()
  box.set([])
  await settle()
  assert.equal(box.open.value, false)
  box.set(['b'])
  await settle()
  assert.equal(box.shown(), null)
  box.open.value = true
  await settle()
  assert.equal(box.shown(), 'b')
})

test('a page that is zoomed in leaves one finger to the browser', async t => {
  mount(t, ['a', 'b'])
  await settle()
  const swipes = () => document.querySelectorAll('[role="dialog"] [data-swipe]').length
  assert.equal(swipes(), 1)
  visual.scale = 2
  visual.dispatchEvent(new window.Event('resize'))
  await settle()
  assert.equal(swipes(), 0)
  visual.scale = 1
  visual.dispatchEvent(new window.Event('resize'))
  await settle()
  assert.equal(swipes(), 1)
})

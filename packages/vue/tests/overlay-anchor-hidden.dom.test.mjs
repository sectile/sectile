// How a positioned popup root forwards `whenAnchorHidden` and answers for an anchor that unmounts.
import assert from 'node:assert/strict'
import test from 'node:test'
import { createTestWindow } from './happy-dom.mjs'

const browserWindow = createTestWindow({ url: 'https://sectile.dev/' })
const frames = []
browserWindow.requestAnimationFrame = (callback) => frames.push(callback)
browserWindow.cancelAnimationFrame = (handle) => { frames[handle - 1] = () => {} }
browserWindow.ResizeObserver = browserWindow.IntersectionObserver = class { observe() {} disconnect() {} }
let below = false
const box = (element) => {
  const y = below && element.tagName === 'BUTTON' ? 900 : 20
  return { x: 20, y, width: 40, height: 20, top: y, left: 20, right: 60, bottom: y + 20 }
}
browserWindow.HTMLElement.prototype.getBoundingClientRect = function () { return box(this) }
browserWindow.HTMLElement.prototype.getClientRects = function () { return [box(this)] }
Object.defineProperties(browserWindow.document.documentElement, {
  clientWidth: { configurable: true, value: 400 }, clientHeight: { configurable: true, value: 400 },
})
Object.assign(globalThis, {
  window: browserWindow, document: browserWindow.document, Node: browserWindow.Node,
  Element: browserWindow.Element, HTMLElement: browserWindow.HTMLElement,
  HTMLButtonElement: browserWindow.HTMLButtonElement, HTMLInputElement: browserWindow.HTMLInputElement,
  SVGElement: browserWindow.SVGElement,
  Event: browserWindow.Event, MutationObserver: browserWindow.MutationObserver,
  getComputedStyle: browserWindow.getComputedStyle.bind(browserWindow),
})

const { createApp, h, nextTick, ref } = await import('vue')
const { PopoverRoot, PopoverTrigger, PopoverContent } = await import('../.verification-dist/overlay/popover.js')

async function settle() {
  for (let index = 0; index < 4; index += 1) {
    await nextTick()
    for (const callback of frames.splice(0)) callback(0)
  }
}

async function mount(props, showTrigger = ref(true)) {
  below = false
  const host = document.createElement('div')
  document.body.append(host)
  const reasons = []
  const app = createApp({ render: () => h(PopoverRoot, {
    ...props.value, autoFocus: false,
    onOpenChangeRequest: (details) => { reasons.push(details.reason) },
  }, { default: () => [
    showTrigger.value ? h(PopoverTrigger, { 'data-trigger': '' }) : null,
    h(PopoverContent, { 'data-content': '' }),
  ] }) })
  app.mount(host)
  await settle()
  const trigger = () => host.querySelector('[data-trigger]')
  const content = () => host.querySelector('[data-content]')
  const scroll = async (next) => {
    below = next
    window.dispatchEvent(new window.Event('scroll'))
    await settle()
  }
  return { reasons, trigger, content, scroll, dispose() { app.unmount(); host.remove() } }
}

test('a popover root hides with its trigger, stays hidden across a re-render and follows a changed policy', async () => {
  const props = ref({})
  const view = await mount(props)
  try {
    view.trigger().click()
    await settle()
    await view.scroll(true)
    assert.equal(view.content().style.visibility, 'hidden')
    props.value = { label: 'Renamed' }
    await settle()
    assert.equal(view.content().style.visibility, 'hidden')
    props.value = { whenAnchorHidden: 'keep' }
    await settle()
    assert.equal(view.content().style.visibility, '')
  } finally { view.dispose() }
})

test('a popover root asks to close once its trigger unmounts, and opens from a replacement', async () => {
  const showTrigger = ref(true)
  const view = await mount(ref({}), showTrigger)
  try {
    view.trigger().click()
    await settle()
    view.reasons.length = 0
    showTrigger.value = false
    await settle()
    assert.deepEqual(view.reasons, ['anchor-hidden'])
    showTrigger.value = true
    await settle()
    view.trigger().click()
    await settle()
    assert.deepEqual([view.trigger().getAttribute('aria-expanded'), view.content().style.visibility], ['true', ''])
    assert.deepEqual(view.reasons, ['anchor-hidden', undefined], 'the reopening is an ordinary request')
  } finally { view.dispose() }
})

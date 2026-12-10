import assert from 'node:assert/strict'
import test from 'node:test'
import { createTestWindow } from './happy-dom.mjs'

const browserWindow = createTestWindow({ url: 'https://sectile.dev/' })
const observers = new Set()
// A controllable native observer: tests deliver the entries a browser would.
class FakeResizeObserver {
  constructor(callback) { this.callback = callback; this.targets = new Set(); observers.add(this) }
  observe(target) { this.targets.add(target) }
  unobserve(target) { this.targets.delete(target) }
  disconnect() { this.targets.clear(); observers.delete(this) }
}
browserWindow.ResizeObserver = FakeResizeObserver
Object.assign(globalThis, {
  window: browserWindow, document: browserWindow.document, Node: browserWindow.Node,
  Element: browserWindow.Element, HTMLElement: browserWindow.HTMLElement, SVGElement: browserWindow.SVGElement,
  getComputedStyle: browserWindow.getComputedStyle.bind(browserWindow),
})

const { createApp, h, nextTick, ref, useTemplateRef } = await import('vue')
const { useLayoutBasis } = await import('../.verification-dist/layout-basis.js')

const box = (inlineSize, blockSize) => [{ inlineSize, blockSize }]
function deliver(entries) {
  for (const observer of [...observers]) {
    const own = entries.filter(entry => observer.targets.has(entry.target))
    if (own.length) observer.callback(own, observer)
  }
}

test('useLayoutBasis follows native delivery, reconnects on source changes and disconnects', async () => {
  const host = document.createElement('div'); document.body.append(host)
  const enabled = ref(true), property = ref('--stage')
  let basis
  const app = createApp({
    setup() {
      const element = useTemplateRef('element'), marker = useTemplateRef('marker'), item = useTemplateRef('item')
      basis = useLayoutBasis(() => enabled.value && element.value && marker.value && item.value
        ? { element: element.value, marker: marker.value, property: property.value, allocations: [item.value] }
        : undefined)
      return () => h('div', { ref: 'element' }, [h('span', { ref: 'marker', style: '--stage: 1' }), h('div', { ref: 'item' })])
    },
  })
  app.mount(host)
  try {
    await nextTick()
    assert.equal(observers.size, 1)
    assert.equal(basis.value.connected, true)
    const [element] = host.children, [marker, item] = element.children
    deliver([
      { target: element, contentBoxSize: box(300, 200), borderBoxSize: box(320, 220) },
      { target: marker, contentBoxSize: box(1, 1), borderBoxSize: box(1, 1) },
      { target: item, contentBoxSize: box(100, 40), borderBoxSize: box(100, 48) },
    ])
    assert.deepEqual([basis.value.projection, basis.value.allocations?.[0]?.blockSize, basis.value.contentSize?.inlineSize], ['1', 48, 300])
    // A changed source reconnects with one observer; an absent source disconnects.
    property.value = '--other'
    await nextTick()
    assert.equal(observers.size, 1)
    enabled.value = false
    await nextTick()
    assert.equal(observers.size, 0)
    assert.deepEqual(basis.value, { connected: false })
    enabled.value = true
    await nextTick()
    assert.equal(observers.size, 1)
  } finally { app.unmount(); host.remove() }
  assert.equal(observers.size, 0)
})

test('useLayoutBasis stays unmeasured without a native observer', async () => {
  const host = document.createElement('div'); document.body.append(host)
  const native = browserWindow.ResizeObserver
  browserWindow.ResizeObserver = undefined
  let basis
  const app = createApp({
    setup() {
      const element = useTemplateRef('element'), marker = useTemplateRef('marker')
      basis = useLayoutBasis(() => element.value && marker.value ? { element: element.value, marker: marker.value, property: '--stage' } : undefined)
      return () => h('div', { ref: 'element' }, [h('span', { ref: 'marker' })])
    },
  })
  try {
    app.mount(host)
    await nextTick()
    assert.deepEqual(basis.value, { connected: false })
  } finally { app.unmount(); host.remove(); browserWindow.ResizeObserver = native }
})

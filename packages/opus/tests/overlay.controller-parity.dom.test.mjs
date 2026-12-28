import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { Window } from 'happy-dom'

globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__ ??= { emit() {} }
const window = new Window({ url: 'https://sectile.test/overlay' })
after(async () => {
  await window.happyDOM.abort()
  await window.happyDOM.close()
})
Object.assign(globalThis, {
  window, document: window.document, Node: window.Node, Element: window.Element, HTMLElement: window.HTMLElement,
  HTMLInputElement: window.HTMLInputElement, SVGElement: window.SVGElement, Event: window.Event, KeyboardEvent: window.KeyboardEvent,
  MutationObserver: window.MutationObserver, ResizeObserver: window.ResizeObserver, PointerEvent: window.PointerEvent,
  requestAnimationFrame: window.requestAnimationFrame.bind(window), cancelAnimationFrame: window.cancelAnimationFrame.bind(window),
  getComputedStyle: window.getComputedStyle.bind(window),
})
// An anchor has to be visible, which happy-dom answers without layout.
window.HTMLElement.prototype.getClientRects = () => [{}]
const computed = window.getComputedStyle.bind(window)
window.getComputedStyle = (...args) => new Proxy(computed(...args), { get: (style, key) => key === 'visibility' ? 'visible' : style[key] })
const { createApp, h, onMounted, ref, shallowRef, watch } = await import('vue')
const { Dialog, Drawer, Popover, TextField, useOverlay } = await import('@sectile/opus')

const settle = (ms = 30) => new Promise(resolve => setTimeout(resolve, ms))
const panel = () => document.querySelector('[role="dialog"][data-state="open"]')

/** Mounts what `setup` renders and returns what it hands out. */
function mount(t, setup) {
  const container = document.createElement('div')
  document.body.append(container)
  const out = {}
  const app = createApp({ setup: () => setup(out) })
  app.mount(container)
  t.after(() => { app.unmount(); container.remove() })
  return out
}

for (const [name, options] of [['its input', undefined], ['load', { load: () => settle(5) }]]) {
  test(`a controller with ${name} focuses the initial focus target of the body on every opening`, async t => {
    const out = mount(t, out => {
      const target = shallowRef()
      out.controller = useOverlay(options)
      return () => h(Dialog, { controller: out.controller, title: 'Edit', initialFocus: target.value }, {
        body: () => [h('input'), h('input', { class: 'target', ref: element => { target.value = element ?? undefined } })],
      })
    })
    for (let round = 0; round < 2; round++) {
      await out.controller.requestOpen()
      await settle()
      assert.equal(document.activeElement?.className, 'target', `round ${round}`)
      await out.controller.close()
    }
  })
}

test('a field marked with autofocus takes the opening focus of its dialog on every opening', async t => {
  for (const options of [undefined, { load: () => settle(5) }]) {
    const out = mount(t, out => {
      out.controller = useOverlay(options)
      return () => h(Dialog, { controller: out.controller, title: 'Edit' }, {
        body: () => [h('input'), h(TextField, { class: 'target', autofocus: true })],
      })
    })
    for (let round = 0; round < 2; round++) {
      await out.controller.requestOpen()
      await settle()
      assert.ok(document.activeElement?.closest('.target'), `round ${round}: ${document.activeElement?.outerHTML}`)
      await out.controller.close()
    }
  }
})

test('a popover opens at coordinates and, when modal, stays open although its trigger becomes inert', async t => {
  for (const props of [{ anchorRect: { x: 10, y: 10, width: 1, height: 1 } }, { modal: true, triggerLabel: 'Open' }]) {
    const out = mount(t, out => {
      out.controller = useOverlay()
      return () => h(Popover, { controller: out.controller, title: 'Placed', ...props })
    })
    assert.equal((await out.controller.requestOpen()).status, 'accepted')
    await settle()
    assert.ok(panel())
    await out.controller.close()
  }
})

test('a popover without a controller does not measure its trigger until it opens', async t => {
  const original = window.HTMLElement.prototype.getClientRects
  let reads = 0
  window.HTMLElement.prototype.getClientRects = () => { reads++; return [{}] }
  t.after(() => { window.HTMLElement.prototype.getClientRects = original })
  mount(t, () => () => h(Popover, { title: 'Closed', triggerLabel: 'Open' }))
  await settle()
  assert.equal(reads, 0)
  document.querySelector('[aria-haspopup="dialog"]').click()
  await settle()
  assert.ok(panel())
})

test('an open popover follows the anchor the application names', async t => {
  const boxes = [0, 1].map(index => {
    const element = document.body.appendChild(document.createElement('button'))
    let reads = 0
    element.getBoundingClientRect = () => { reads++; return { x: index * 100, y: 0, top: 0, left: index * 100, right: index * 100 + 20, bottom: 20, width: 20, height: 20 } }
    t.after(() => { element.remove() })
    return { element, reads: () => reads }
  })
  const out = mount(t, out => {
    out.controller = useOverlay()
    out.anchor = shallowRef(boxes[0].element)
    return () => h(Popover, { controller: out.controller, anchor: out.anchor.value, title: 'Placed' })
  })
  await out.controller.requestOpen()
  await settle()
  assert.equal(boxes[1].reads(), 0)
  out.anchor.value = boxes[1].element
  await settle()
  assert.ok(boxes[1].reads() > 0)
  assert.ok(panel())
})

test('requestClose on the component asks first while the panel is open and ends a preparation otherwise', async t => {
  const reasons = []
  const out = mount(t, out => {
    out.root = ref()
    out.refuse = true
    out.controller = useOverlay({ load: (input, { signal }) => new Promise(resolve => { signal.onabort = resolve; if (input) resolve(input) }) })
    return () => h(Dialog, { ref: out.root, controller: out.controller, title: 'Edit', onOpenChangeRequest(details) {
      if (details.open) return
      reasons.push(details.reason)
      if (out.refuse) details.cancel()
    } })
  })
  await out.controller.requestOpen('now')
  await settle()
  out.root.value.requestClose('close-button')
  await settle()
  assert.equal(out.controller.open.value, true)
  out.refuse = false
  out.root.value.requestClose('close-button')
  await settle()
  assert.equal(out.controller.open.value, false)
  assert.deepEqual(reasons, ['close-button', 'close-button'])

  const preparing = out.controller.requestOpen()
  assert.equal(out.controller.pending.value, true)
  out.root.value.requestClose()
  assert.deepEqual(await preparing, { status: 'canceled' })
  assert.equal(reasons.length, 2)
})

test('a hover popover that is still being prepared does not open once the pointer has left', async t => {
  const out = mount(t, out => {
    out.controller = useOverlay({ triggerInput: () => 'x', load: () => settle(60) })
    return () => h(Popover, { controller: out.controller, mode: 'hover', openDelay: 0, closeDelay: 0, triggerLabel: 'Hover', title: 'Preview' })
  })
  await settle()
  const trigger = document.querySelector('button[data-part="trigger"]')
  const pointer = type => trigger.dispatchEvent(new window.PointerEvent(type, { pointerType: 'mouse' }))
  pointer('pointerenter')
  await settle(10)
  assert.equal(out.controller.pending.value, true)
  pointer('pointerleave')
  assert.equal(out.controller.pending.value, false)
  await settle(100)
  assert.equal(out.controller.open.value, false)

  pointer('pointerenter')
  await settle(120)
  assert.equal(out.controller.open.value, true)
})

test('a value the application keeps, such as a route query, drives the panel and is reset when it closes', async t => {
  const out = mount(t, out => {
    const id = out.id = ref('A')
    const panel = out.controller = useOverlay({ load: value => value === 'broken' ? Promise.reject(new Error('gone')) : settle(5).then(() => `item ${value}`), key: value => value })
    let shown
    async function show(next) {
      void panel.close()
      if (!next) return
      const { status } = await panel.requestOpen(next)
      if (status === 'accepted') shown = next
      else if (id.value === next) id.value = undefined
    }
    onMounted(() => show(id.value))
    watch(id, show)
    watch(panel.open, open => { if (!open && id.value === shown) id.value = undefined })
    return () => h(Dialog, { controller: panel, title: 'Item' }, { body: ({ data }) => data })
  })
  const text = () => panel()?.textContent.match(/item \w+/)?.[0]
  await settle()
  assert.equal(text(), 'item A', 'a value present at load')
  out.id.value = 'B'
  await settle()
  assert.equal(text(), 'item B', 'a change while the panel is open')
  assert.equal(out.id.value, 'B')
  out.id.value = 'C'
  await Promise.resolve()
  out.id.value = 'D'
  await settle()
  assert.equal(text(), 'item D', 'a change while it is leaving or preparing')
  void out.controller.close()
  await settle()
  assert.equal(out.id.value, undefined, 'the reset after a close by the user')
  out.id.value = 'broken'
  await settle()
  assert.equal(out.id.value, undefined, 'the reset after a failed opening')
  assert.equal(panel(), null)
  out.id.value = 'E'
  await settle(0)
  out.controller.close()
  await settle()
  assert.equal(out.id.value, undefined, 'the reset after a canceled opening')
  assert.equal(panel(), null)
})

test('an untyped open, its listener or inline is dropped with a warning', async t => {
  const warnings = [], calls = []
  t.mock.method(console, 'warn', message => { warnings.push(message) })
  mount(t, () => () => [
    h(Dialog, { open: true, 'onUpdate:open': value => { calls.push(value) }, title: 'Dialog', triggerLabel: 'Dialog' }),
    h(Popover, { open: true, 'onUpdate:open': value => { calls.push(value) }, title: 'Popover', triggerLabel: 'Popover' }),
    h(Drawer, { inline: true, title: 'Drawer', triggerLabel: 'Drawer' }),
  ])
  await settle()
  assert.equal(panel(), null)
  assert.deepEqual(warnings, ['open, onUpdate:open', 'open, onUpdate:open', 'inline'].map(names =>
    `An overlay ignores ${names}. Open it with its trigger or a \`useOverlay\` controller.`))
  for (const name of ['Dialog', 'Popover', 'Drawer']) {
    const trigger = [...document.querySelectorAll('button')].find(button => button.textContent.trim() === name)
    trigger.click()
    await settle()
    assert.match(panel()?.textContent ?? '', new RegExp(name), 'the trigger still opens it')
    document.activeElement.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }))
    await settle()
    assert.equal(panel(), null)
  }
  assert.deepEqual(calls, [])
})

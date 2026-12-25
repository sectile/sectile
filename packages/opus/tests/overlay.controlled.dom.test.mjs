import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { Window } from 'happy-dom'

globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__ ??= { emit() {} }
const window = new Window({ url: 'https://sectile.test/overlay' })
after(async () => {
  await window.happyDOM.abort()
  await window.happyDOM.close()
})
/** Sizes change here on request, because happy-dom has no layout. */
const sizes = new Set()
class ResizeObserver {
  constructor(callback) { this.callback = callback }
  observe() { sizes.add(this) }
  unobserve() {}
  disconnect() { sizes.delete(this) }
}
const resized = () => { for (const observer of [...sizes]) observer.callback([], observer) }
window.ResizeObserver = ResizeObserver
Object.assign(globalThis, {
  window, document: window.document, Node: window.Node, Element: window.Element, HTMLElement: window.HTMLElement,
  HTMLInputElement: window.HTMLInputElement, SVGElement: window.SVGElement, Event: window.Event, KeyboardEvent: window.KeyboardEvent,
  MutationObserver: window.MutationObserver, ResizeObserver, PointerEvent: window.PointerEvent,
  requestAnimationFrame: window.requestAnimationFrame.bind(window), cancelAnimationFrame: window.cancelAnimationFrame.bind(window),
  getComputedStyle: window.getComputedStyle.bind(window),
})
window.HTMLElement.prototype.getClientRects = function () { return this.closest('.gone') ? [] : [{}] }
const computed = window.getComputedStyle.bind(window)
window.getComputedStyle = (...args) => new Proxy(computed(...args), { get: (style, key) => key === 'visibility' ? 'visible' : style[key] })
const { createApp, h, onMounted, ref } = await import('vue')
const { Dialog, Popover, useControlledOverlay } = await import('@sectile/opus')

const settle = (ms = 30) => new Promise(resolve => setTimeout(resolve, ms))
const panel = () => document.querySelector('[role="dialog"][data-state="open"]')
const opener = () => document.querySelector('[aria-haspopup="dialog"]')

/** An owner that answers with `answer`, and a panel that counts how often its body was mounted. */
function mount(t, Panel, props = {}, { open = false, answer = () => {} } = {}) {
  const container = document.body.appendChild(document.createElement('div'))
  const out = { open: ref(open), key: ref(0), hidden: ref(), asked: [], bodies: 0 }
  const Body = { setup() { onMounted(() => { out.bodies++ }); return () => h('button', 'inside') } }
  const app = createApp({ setup() {
    out.controller = useControlledOverlay({ open: out.open, requestChange(next) { out.asked.push(next); answer(out, next) } })
    return () => h('div', { class: out.hidden.value }, h(Panel, { key: out.key.value, controller: out.controller, title: 'Owned', triggerLabel: 'Open', ...props }, { body: () => h(Body) }))
  } })
  app.mount(container)
  let mounted = true
  out.unmount = () => { if (mounted) app.unmount(); mounted = false; container.remove() }
  t.after(out.unmount)
  out.press = key => document.activeElement.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
  return out
}
const agree = (out, next) => { out.open.value = next }

for (const [name, Panel] of [['dialog', Dialog], ['popover', Popover]]) {
  test(`a ${name} opens and closes with the state of its owner, and shows it at once`, async t => {
    const out = mount(t, Panel, {}, { open: true })
    await settle()
    assert.ok(panel())
    assert.equal(out.controller.open.value, true)
    out.open.value = false
    await settle()
    assert.deepEqual([panel(), out.controller.open.value, out.asked], [null, false, []])
  })

  test(`every input on a ${name} asks its owner once, and only the answer changes the panel`, async t => {
    const out = mount(t, Panel, { showClose: true })
    opener().focus()
    opener().click()
    await settle()
    assert.deepEqual([out.asked.splice(0), panel()], [[true], null], 'the trigger')
    out.open.value = true
    await settle()
    out.press('Escape')
    await settle()
    assert.deepEqual([out.asked.splice(0), panel() !== null], [[false], true], 'Escape')
    document.querySelector('[role="dialog"] [data-part="close"]').click()
    await settle()
    assert.deepEqual([out.asked.splice(0), panel() !== null], [[false], true], 'the close button')
    assert.equal(await out.controller.close(), undefined, 'an owner that has not agreed keeps nobody waiting')
    assert.deepEqual([out.asked.splice(0), panel() !== null], [[false], true])
    out.open.value = false
    await settle()
    assert.deepEqual([out.asked, panel(), document.activeElement === opener()], [[], null, true], 'the answer')
  })

  test(`an owner that agrees at once closes a ${name} with one request`, async t => {
    const out = mount(t, Panel, {}, { answer: agree })
    opener().click()
    await settle()
    assert.ok(panel())
    out.press('Escape')
    await settle()
    assert.deepEqual([out.asked, panel(), out.open.value], [[true, false], null, false])
  })

  test(`a ${name} that replaces its root while the owner says open opens again`, async t => {
    const out = mount(t, Panel, {}, { open: true })
    await settle()
    out.key.value++
    await settle()
    assert.ok(panel())
    assert.deepEqual([out.asked, out.bodies], [[], 2])
  })
}

test('a popover opens when its trigger appears, and waits for nothing once the owner has changed its mind', async t => {
  const out = mount(t, Popover)
  out.hidden.value = 'gone'
  await settle()
  const others = sizes.size
  out.open.value = true
  await settle()
  assert.deepEqual([panel(), sizes.size], [null, others + 1])
  out.open.value = false
  assert.equal(sizes.size, others)
  out.open.value = true
  opener().closest('.gone').removeAttribute('class')
  resized()
  await settle()
  assert.ok(panel())
  assert.deepEqual([out.controller.open.value, out.asked], [true, []])
})

test('a popover opens when its trigger can be used again', async t => {
  const out = mount(t, Popover)
  const outer = opener().closest('div')
  outer.setAttribute('inert', '')
  out.open.value = true
  await settle()
  assert.equal(panel(), null)
  outer.removeAttribute('inert')
  await settle()
  assert.ok(panel())
})

test('an owner that opens again during the exit gets a new body, and one that changes its mind twice gets none', async t => {
  const out = mount(t, Dialog, {}, { open: true })
  await settle()
  assert.equal(out.bodies, 1)
  out.open.value = false; out.open.value = true
  await settle()
  assert.ok(panel())
  assert.equal(out.bodies, 2)
  out.open.value = false; out.open.value = true; out.open.value = false
  await settle()
  assert.deepEqual([panel(), out.bodies, out.controller.open.value], [null, 2, false])
})

test('an unmounted panel stops waiting for its trigger', async t => {
  const out = mount(t, Popover)
  opener().closest('div').className = 'gone'
  await settle()
  const others = sizes.size
  out.open.value = true
  await settle()
  assert.equal(sizes.size, others + 1)
  out.unmount()
  assert.equal(sizes.size, 0)
})

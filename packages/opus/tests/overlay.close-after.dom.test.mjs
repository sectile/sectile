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
  MutationObserver: window.MutationObserver, ResizeObserver: window.ResizeObserver,
})
const { createApp, h } = await import('vue')
const { Dialog, Drawer, Sheet, useOverlay } = await import('@sectile/opus')

const settle = (ms = 30) => new Promise(resolve => setTimeout(resolve, ms))

function mount(t, overlay) {
  const container = document.createElement('div')
  document.body.append(container)
  let controller
  const app = createApp({
    setup() {
      controller = useOverlay({ load: input => input })
      return () => h(overlay, { controller, title: 'Edit note' }, { body: ({ data }) => h('p', { class: 'note' }, data) })
    },
  })
  app.mount(container)
  t.after(() => { if (app._container) app.unmount(); container.remove() })
  return { app, controller: () => controller }
}

function deferredWork() {
  const runs = []
  const work = (input, { signal }) => new Promise((resolve, reject) => runs.push({ input, signal, resolve, reject }))
  return { runs, work }
}

const panel = () => document.querySelector('[role="dialog"][data-state="open"]')
const closeButton = () => document.querySelector('.opus-dialog__close')

function pressEscape() {
  const target = document.activeElement ?? document.body
  target.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
}

for (const [name, overlay] of [['Dialog', Dialog], ['Drawer', Drawer]]) {
  test(`${name} refuses Escape and its close button while closeAfter work runs, then closes`, async t => {
    const { runs, work } = deferredWork()
    const { controller } = mount(t, overlay)
    assert.deepEqual(await controller().requestOpen('draft'), { status: 'accepted', data: 'draft' })
    await settle()
    assert.ok(panel(), 'the overlay opened')
    assert.equal(closeButton()?.disabled, false)

    const saving = controller().closeAfter(work, 'saved')
    await settle()
    assert.equal(closeButton()?.disabled, true, 'the built-in close button is disabled while work runs')
    pressEscape()
    closeButton()?.click()
    await settle()
    assert.equal(controller().open.value, true, 'Escape and the close button do not close it')
    assert.ok(panel())

    runs[0].resolve('stored')
    assert.deepEqual(await saving, { status: 'accepted', data: 'stored' })
    await settle()
    assert.equal(controller().open.value, false)
    assert.equal(controller().pending.value, false)
    assert.equal(panel(), null)
  })
}

test('a failed closeAfter keeps a Sheet open and Escape closes it again afterwards', async t => {
  const { runs, work } = deferredWork()
  const { controller } = mount(t, Sheet)
  await controller().requestOpen('draft')
  await settle()
  const cause = new Error('offline')
  const saving = controller().closeAfter(work, 'saved')
  pressEscape()
  runs[0].reject(cause)
  assert.deepEqual(await saving, { status: 'failed', error: cause })
  await settle()
  assert.equal(controller().open.value, true)
  assert.equal(controller().error.value, cause)

  pressEscape()
  await settle()
  assert.equal(controller().open.value, false)
})

test('unmounting a Dialog cancels closeAfter work', async t => {
  const { runs, work } = deferredWork()
  const { app, controller } = mount(t, Dialog)
  await controller().requestOpen('draft')
  await settle()
  const saving = controller().closeAfter(work, 'saved')
  app.unmount()
  assert.equal(runs[0].signal.aborted, true)
  assert.deepEqual(await saving, { status: 'canceled' })
})

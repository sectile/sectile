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
})
const { createApp, h, ref } = await import('vue')
const {
  AlertDialog, AlertDialogClose, AlertDialogContent, AlertDialogTitle, AlertDialogTrigger, Dialog, Drawer, Popover, Sheet, useOverlay,
} = await import('@sectile/opus')

const settle = (ms = 30) => new Promise(resolve => setTimeout(resolve, ms))

function mount(t, overlay) {
  const container = document.createElement('div')
  document.body.append(container)
  let controller
  const app = createApp({
    setup() {
      // Without `load` the overlay opens at once with its input as data.
      controller = useOverlay()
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

function pressOutside() {
  const outside = document.createElement('button')
  document.body.append(outside)
  for (const type of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) {
    outside.dispatchEvent(new window.PointerEvent(type, { bubbles: true, cancelable: true, composed: true, button: 0, pointerType: 'mouse' }))
  }
  outside.remove()
}

test('an AlertDialog refuses Escape while closeAfter work runs and outside presses stay refused', async t => {
  const { runs, work } = deferredWork()
  const { controller } = mount(t, AlertDialog)
  await controller().requestOpen('draft')
  await settle()
  assert.ok(document.querySelector('[role="alertdialog"][data-state="open"]'))
  const saving = controller().closeAfter(work)
  pressEscape()
  pressOutside()
  await settle()
  assert.equal(controller().open.value, true)
  runs[0].resolve(true)
  assert.deepEqual(await saving, { status: 'accepted', data: true })
})

test('a Dialog refuses an outside press while closeAfter work runs and accepts it afterwards', async t => {
  const { runs, work } = deferredWork()
  const { controller } = mount(t, Dialog)
  await controller().requestOpen('draft')
  await settle()
  const saving = controller().closeAfter(work)
  pressOutside()
  await settle()
  assert.equal(controller().open.value, true)
  runs[0].reject(new Error('offline'))
  await saving
  pressOutside()
  await settle()
  assert.equal(controller().open.value, false, 'outside presses close the dialog once the work settled')
})

test('closing an outer overlay cancels the work of a nested overlay instead of being refused', async t => {
  const { runs, work } = deferredWork()
  const container = document.createElement('div')
  document.body.append(container)
  const outerOpen = ref(true)
  let inner
  const app = createApp({
    setup() {
      inner = useOverlay({ load: input => input })
      return () => h(Dialog, { open: outerOpen.value, title: 'Outer', 'onUpdate:open': value => { outerOpen.value = value } }, {
        body: () => h(Dialog, { controller: inner, title: 'Inner' }, { body: ({ data }) => h('p', null, data) }),
      })
    },
  })
  app.mount(container)
  t.after(() => { if (app._container) app.unmount(); container.remove() })
  await settle()
  assert.deepEqual(await inner.requestOpen('draft'), { status: 'accepted', data: 'draft' })
  await settle()
  const saving = inner.closeAfter(work)
  outerOpen.value = false
  await settle(0)
  assert.equal(runs[0].signal.aborted, true)
  assert.deepEqual(await saving, { status: 'canceled' })
  assert.equal(inner.open.value, false)
})

test('a Popover refuses its trigger toggle and Escape while closeAfter work runs', async t => {
  const { runs, work } = deferredWork()
  const container = document.createElement('div')
  document.body.append(container)
  let popover
  const app = createApp({
    setup() {
      popover = useOverlay({ load: input => input, triggerInput: () => 'draft' })
      // happy-dom has no layout boxes, so this popover opens without anchor positioning.
      return () => h(Popover, { controller: popover, position: false, title: 'Note', triggerLabel: 'Edit note', closeButton: true }, {
        body: ({ data }) => h('p', null, data),
      })
    },
  })
  app.mount(container)
  t.after(() => { if (app._container) app.unmount(); container.remove() })
  await settle()
  const trigger = container.querySelector('button')
  trigger.click()
  await settle()
  assert.equal(popover.open.value, true, 'the trigger opens the prepared popover')
  const saving = popover.closeAfter(work)
  trigger.click()
  pressEscape()
  await settle()
  assert.equal(popover.open.value, true, 'the trigger toggle and Escape are refused')
  runs[0].resolve('saved')
  assert.deepEqual(await saving, { status: 'accepted', data: 'saved' })
  assert.equal(popover.open.value, false)
})

test('an AlertDialog composed from parts opens from its trigger part and refuses its close part while work runs', async t => {
  const { runs, work } = deferredWork()
  const container = document.createElement('div')
  document.body.append(container)
  let dialog
  const app = createApp({
    setup() {
      dialog = useOverlay()
      return () => h(AlertDialog, { controller: dialog }, () => [
        h(AlertDialogTrigger, null, () => 'Mark reviewed'),
        h(AlertDialogContent, null, {
          default: () => [h(AlertDialogTitle, null, () => 'Mark as reviewed?')],
          actions: () => h(AlertDialogClose, { class: 'cancel' }, () => 'Cancel'),
        }),
      ])
    },
  })
  app.mount(container)
  t.after(() => { if (app._container) app.unmount(); container.remove() })
  await settle()
  container.querySelector('[data-part="trigger"]').click()
  await settle()
  assert.equal(dialog.open.value, true, 'the trigger part opens a load-less controller')
  const saving = dialog.closeAfter(work)
  document.querySelector('.cancel').click()
  pressEscape()
  await settle()
  assert.equal(dialog.open.value, true)
  runs[0].resolve()
  assert.deepEqual(await saving, { status: 'accepted', data: undefined })
  assert.equal(dialog.open.value, false)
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

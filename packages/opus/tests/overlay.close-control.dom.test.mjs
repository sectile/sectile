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
  HTMLInputElement: window.HTMLInputElement, HTMLButtonElement: window.HTMLButtonElement, SVGElement: window.SVGElement,
  Event: window.Event, KeyboardEvent: window.KeyboardEvent,
  MutationObserver: window.MutationObserver, ResizeObserver: window.ResizeObserver, PointerEvent: window.PointerEvent,
  requestAnimationFrame: window.requestAnimationFrame.bind(window), cancelAnimationFrame: window.cancelAnimationFrame.bind(window),
})
const { createApp, h, reactive } = await import('vue')
const {
  AlertDialog, AlertDialogContent, AlertDialogPortal, AlertDialogTitle, Dialog, DialogContent, DialogPortal, DialogTitle,
  Drawer, DrawerContent, DrawerPortal, DrawerTitle, Popover, PopoverContent, PopoverPortal, PopoverTitle,
  Sheet, SheetContent, SheetHandle, SheetPortal, SheetTitle, AppProvider, Toast, ToastProvider, ToastViewport, koMessages, useToast,
} = await import('@sectile/opus')

const settle = (ms = 30) => new Promise(resolve => setTimeout(resolve, ms))

async function mount(t, render) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = createApp({ render })
  app.mount(container)
  t.after(() => { app.unmount(); container.remove() })
  await settle()
}

const panelOf = title => [...document.querySelectorAll('[data-part="content"]')].find(panel =>
  [...panel.querySelectorAll('[data-part="title"]')].some(heading => heading.textContent === title))
const closeOf = title => panelOf(title)?.querySelector('button[data-part="close"]') ?? undefined
const handles = title => panelOf(title).querySelectorAll('[data-part="handle"]').length

const families = {
  dialog: { Root: Dialog, Portal: DialogPortal, Content: DialogContent, Title: DialogTitle, shown: () => true },
  drawer: { Root: Drawer, Portal: DrawerPortal, Content: DrawerContent, Title: DrawerTitle, shown: () => true },
  sheet: { Root: Sheet, Portal: SheetPortal, Content: SheetContent, Title: SheetTitle, shown: () => true },
  popover: { Root: Popover, Portal: PopoverPortal, Content: PopoverContent, Title: PopoverTitle, shown: modal => modal, props: { position: false } },
}

for (const [name, { Root, Portal, Content, Title, shown, props }] of Object.entries(families)) {
  for (const modal of [true, false]) for (const showClose of [undefined, true, false]) for (const composed of [false, true]) {
    test(`${name}: modal ${modal}, showClose ${showClose}, ${composed ? 'composed slots' : 'own props'}`, async t => {
      const requests = []
      const option = showClose === undefined ? {} : { showClose }
      const root = { ...props, defaultOpen: true, modal, onOpenChangeRequest: details => { requests.push(details.reason) } }
      await mount(t, () => composed
        ? h(Root, root, { default: () => h(Portal, null, () => h(Content, option, () => h(Title, null, () => 'Panel'))) })
        : h(Root, { ...root, ...option, title: 'Panel' }, { body: () => 'Body' }))
      assert.ok(panelOf('Panel'), 'the panel is open')
      const close = closeOf('Panel')
      assert.equal(close !== undefined, showClose ?? shown(modal))
      if (!close) return
      assert.equal(close.getAttribute('aria-label'), 'Close')
      requests.length = 0
      close.click()
      assert.deepEqual(requests, ['close-button'])
    })
  }
}

test('the attribute form of the option counts as true, and a label replaces the default name', async t => {
  await mount(t, () => h(Sheet, { defaultOpen: true, title: 'Named', 'show-close': '', 'close-label': 'Dismiss' }))
  assert.equal(closeOf('Named').getAttribute('aria-label'), 'Dismiss')
})

test('a toast takes its names from the messages, and its own names come first', async t => {
  const state = reactive({ messages: undefined, toast: undefined })
  const Sender = { setup() { useToast().toast({ id: 'own', title: 'Saved', durationMs: null }) }, render: () => null }
  const names = () => [...document.querySelectorAll('[data-scope="toast"]:is([data-part="viewport"], [data-part="close"])')]
    .map(part => part.getAttribute('aria-label'))
  await mount(t, () => h(AppProvider, { messages: state.messages, toast: state.toast }, () => [
    h(Sender),
    h(ToastProvider, { defaultToasts: [{ id: 'composed', title: 'Sent', durationMs: null }] }, {
      default: ({ toasts }) => h(ToastViewport, null, () => toasts.map(({ id }) => h(Toast, { key: id, value: id }))),
    }),
  ]))
  assert.deepEqual(names(), Array(2).fill(['Notifications', 'Dismiss notification']).flat())

  state.messages = koMessages
  await settle()
  assert.deepEqual(names(), Array(2).fill(['알림', '알림 닫기']).flat())

  state.toast = { label: 'Reports', provider: { closeLabel: 'Close the report' } }
  await settle()
  assert.deepEqual(names().sort(), ['Close the report', 'Reports', '알림', '알림 닫기'])
})

test('an open popover follows its own modality', async t => {
  const state = reactive({ modal: false })
  await mount(t, () => h(Popover, { defaultOpen: true, position: false, modal: state.modal, title: 'Switching' }))
  assert.equal(closeOf('Switching'), undefined)
  state.modal = true
  await settle()
  assert.ok(closeOf('Switching'))
  state.modal = false
  await settle()
  assert.equal(closeOf('Switching'), undefined)
})

test('a non-modal popover in a dialog reads its own root', async t => {
  await mount(t, () => h(Dialog, { defaultOpen: true, title: 'Outer' }, {
    body: () => h(Popover, { defaultOpen: true, position: false, title: 'Inner' }),
  }))
  assert.ok(closeOf('Outer'))
  assert.ok(panelOf('Inner'))
  assert.equal([...document.querySelectorAll('[data-scope="popover"] button[data-part="close"]')].length, 0)
})

test('an alert dialog has no close control', async t => {
  await mount(t, () => h(AlertDialog, { defaultOpen: true }, {
    default: () => h(AlertDialogPortal, null, () => h(AlertDialogContent, null, () => h(AlertDialogTitle, null, () => 'Alert'))),
  }))
  assert.ok(document.querySelector('[data-scope="alert-dialog"][data-part="content"]'))
  assert.equal(document.querySelectorAll('[data-scope="alert-dialog"][data-part="close"]').length, 0)
})

test('a sheet shows one handle while swipe to close is on', async t => {
  const composed = (title, root, content) => h(Sheet, { defaultOpen: true, ...root }, {
    default: () => h(SheetPortal, null, () => h(SheetContent, null, () => [content(), h(SheetTitle, null, () => title)])),
  })
  await mount(t, () => [
    h(Sheet, { defaultOpen: true, title: 'Default' }),
    h(Sheet, { defaultOpen: true, title: 'No swipe', swipeToDismiss: false }),
    composed('Composed', {}, () => null),
    composed('Own handle', {}, () => h(SheetHandle, { class: 'own-handle' })),
    composed('Composed, no swipe', { swipeToDismiss: false }, () => null),
  ])
  assert.deepEqual(['Default', 'No swipe', 'Composed', 'Own handle', 'Composed, no swipe'].map(handles), [1, 0, 1, 1, 0])
  assert.ok(panelOf('Own handle').querySelector('[data-part="handle"].own-handle'))
})

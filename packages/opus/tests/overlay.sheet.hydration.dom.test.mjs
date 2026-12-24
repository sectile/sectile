import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { Window } from 'happy-dom'

globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__ ??= { emit() {} }
const window = new Window({ url: 'https://sectile.test/sheet' })
after(async () => {
  await window.happyDOM.abort()
  await window.happyDOM.close()
})
let queries = 0, listeners = 0
Object.assign(globalThis, {
  window, document: window.document, Node: window.Node, Element: window.Element, HTMLElement: window.HTMLElement,
  HTMLInputElement: window.HTMLInputElement, HTMLButtonElement: window.HTMLButtonElement, HTMLSelectElement: window.HTMLSelectElement,
  SVGElement: window.SVGElement, Event: window.Event, KeyboardEvent: window.KeyboardEvent,
  MutationObserver: window.MutationObserver, ResizeObserver: window.ResizeObserver, PointerEvent: window.PointerEvent,
  requestAnimationFrame: window.requestAnimationFrame.bind(window), cancelAnimationFrame: window.cancelAnimationFrame.bind(window),
  // Every screen is narrow.
  matchMedia: () => {
    queries += 1
    return { matches: true, addEventListener: () => { listeners += 1 }, removeEventListener: () => { listeners -= 1 } }
  },
})
const { createApp, createSSRApp, h } = await import('vue')
const { renderToString } = await import('vue/server-renderer')
const { CascadeSelect, DateField, DateRangeField, DateTimeField, Dialog, MenuButton, Popover, Select, TimeField } = await import('@sectile/opus')

const settle = () => new Promise(resolve => setTimeout(resolve, 60))
const common = { sheet: true, portal: false, position: false }
const overlays = {
  // A dialog always goes through its portal.
  dialog: ['free', options => h(Dialog, { sheet: true, title: 'Note', triggerLabel: 'Open', ...options })],
  popover: ['anchored', options => h(Popover, { ...common, title: 'Note', triggerLabel: 'Open', ...options })],
  select: ['anchored', options => h(Select, { ...common, label: 'Select', options: [{ value: 'a', label: 'Alpha' }], ...options })],
  'cascade select': ['anchored', options => h(CascadeSelect, { ...common, label: 'Area', nodes: [{ id: 'a', parentID: null, label: 'Alpha' }], ...options })],
  menu: ['anchored', options => h(MenuButton, { ...common, label: 'Actions', items: [{ id: 'a', parentID: null, label: 'Alpha' }], ...options })],
  date: ['anchored', options => h(DateField, { ...common, label: 'Date', picker: true, ...options })],
  time: ['anchored', options => h(TimeField, { ...common, label: 'Time', picker: true, ...options })],
}
// The server has no document.
async function renderOnServer(root) {
  const { window, document } = globalThis
  delete globalThis.window
  delete globalThis.document
  const context = {}
  try { return [await renderToString(createSSRApp(root), context), context.teleports?.body ?? ''] }
  finally { Object.assign(globalThis, { window, document }) }
}
const surface = host => [...host.querySelectorAll('[data-part="content"][data-placement]')].find(element => !element.hidden)

for (const [name, [base, render]] of Object.entries(overlays)) {
  for (const defaultOpen of [false, true]) {
    test(`a narrow screen hydrates ${defaultOpen ? 'an open' : 'a closed'} ${name} without a mismatch`, async () => {
      const root = { render: () => render({ defaultOpen }) }
      const host = document.createElement('main')
      queries = 0
      const [html, teleported] = await renderOnServer(root)
      // The page a server sends keeps what went through a portal at the start of its body.
      // Vue keeps on the target where the next teleport starts; a new page has no such note.
      delete document.body._lpa
      document.body.innerHTML = teleported
      document.body.append(host)
      host.innerHTML = html
      assert.equal(queries, 0, 'the server never reads the screen')
      if (defaultOpen) assert.equal(surface(document)?.getAttribute('data-placement'), base)

      const messages = [], { warn, error } = console
      console.warn = console.error = (...parts) => { messages.push(parts.map(String).join(' ')) }
      const app = createSSRApp(root)
      try {
        app.mount(host)
        await settle()
        if (defaultOpen) assert.equal(surface(document)?.getAttribute('data-placement'), 'edge')
        assert.equal(listeners, defaultOpen ? 1 : 0)
      } finally {
        app.unmount()
        document.body.replaceChildren()
        Object.assign(console, { warn, error })
      }
      assert.deepEqual(messages, [])
      assert.equal(listeners, 0)
    })
  }
}

for (const [name, component, props, placement] of [
  ['date field without `sheet` opens as a sheet', DateField, {}, 'edge'],
  ['date range field without `sheet` opens as a sheet', DateRangeField, {}, 'edge'],
  ['date-time field without `sheet` opens as a sheet', DateTimeField, {}, 'edge'],
  ['date field with `sheet` off stays at its field', DateField, { sheet: false }, 'anchored'],
  ['time field without `sheet` stays at its field', TimeField, {}, 'anchored'],
]) {
  test(`on a narrow screen a ${name}`, async () => {
    const host = document.body.appendChild(document.createElement('main'))
    const app = createApp({ render: () => h(component, { label: 'When', picker: true, portal: false, position: false, defaultOpen: true, ...props }) })
    try {
      app.mount(host)
      await settle()
      assert.equal(surface(host)?.getAttribute('data-placement'), placement)
      assert.equal(host.querySelector('[data-part="handle"]'), null)
      const close = host.querySelector('[data-part="close"]')
      assert.equal(close?.closest('[data-opus-sheet-bar="hidden"]') != null, placement === 'edge', 'a calendar sheet keeps an undrawn close button')
      if (close) assert.equal(close.getAttribute('tabindex'), '-1')
    } finally {
      app.unmount()
      host.remove()
    }
  })
}

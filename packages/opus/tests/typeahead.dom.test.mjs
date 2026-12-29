/* Every list, tree and menu finds an item by the name that it shows. */
import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { Window } from 'happy-dom'

globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__ ??= { emit() {} }
const window = new Window({ url: 'https://sectile.test/typeahead' })
after(async () => {
  await window.happyDOM.abort()
  await window.happyDOM.close()
})
Object.assign(globalThis, {
  window, document: window.document, Node: window.Node, Element: window.Element, HTMLElement: window.HTMLElement,
  HTMLInputElement: window.HTMLInputElement, HTMLButtonElement: window.HTMLButtonElement, HTMLSelectElement: window.HTMLSelectElement,
  HTMLFormElement: window.HTMLFormElement, SVGElement: window.SVGElement, Event: window.Event, MouseEvent: window.MouseEvent,
  KeyboardEvent: window.KeyboardEvent, MutationObserver: window.MutationObserver, ResizeObserver: window.ResizeObserver,
  requestAnimationFrame: window.requestAnimationFrame.bind(window), cancelAnimationFrame: window.cancelAnimationFrame.bind(window),
  getComputedStyle: window.getComputedStyle.bind(window),
})
const { createApp, h, nextTick, shallowRef } = await import('vue')
const { CheckboxTree, Listbox, Menu, Menubar, NavigationMenu, Select, Transfer, TreeView } = await import('@sectile/opus')

const settle = async () => { for (let turn = 0; turn < 6; turn += 1) await nextTick() }
const labels = { 1: 'Oslo', 2: 'New Haven', 3: 'New York', 4: 'Save as' }
const options = Object.entries(labels).map(([value, label]) => ({ value, label }))
const nodes = Object.entries(labels).map(([id, label]) => ({ id, parentID: null, label }))
const list = (host) => host.querySelector('[role="listbox"]')
const root = (host) => host.querySelector('[data-part="root"]')
const tree = (host) => host.querySelector('[role="tree"]')

const COMPONENTS = {
  Listbox: [Listbox, () => ({ options }), list],
  Select: [Select, () => ({ options, open: true, position: false, portal: false }), list],
  TreeView: [TreeView, () => ({ nodes }), tree],
  CheckboxTree: [CheckboxTree, () => ({ nodes }), tree],
  Menu: [Menu, () => ({ items: nodes }), root],
  Menubar: [Menubar, () => ({ items: nodes }), root],
  NavigationMenu: [NavigationMenu, () => ({ items: nodes.map(({ id, label }) => ({ id, label })) }), root],
  Transfer: [Transfer, () => ({
    nodes: [{ id: 'from', parentID: null }, { id: 'to', parentID: null }, ...nodes.map(({ id }) => ({ id, parentID: 'from' }))],
    sourceId: 'from', targetId: 'to', textValue: (id) => labels[id],
  }), (host) => host.querySelector('[data-part="source"]')],
}

for (const [name, [component, props, target]] of Object.entries(COMPONENTS)) {
  test(`${name} finds an item by the name that it shows, also while the page renders again`, async (t) => {
    const host = document.body.appendChild(document.createElement('div')), turn = shallowRef(0)
    const app = createApp({ render: () => h(component, { 'data-turn': turn.value, label: 'Places', ...props() }) })
    app.mount(host)
    t.after(() => { app.unmount(); host.remove() })
    await settle()
    const current = () => host.querySelector('[data-part="item"][data-highlighted]')?.textContent
    for (const key of 'new y') {
      const element = target(host), focused = element.contains(document.activeElement) ? document.activeElement : element
      focused.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
      turn.value += 1
      await settle()
    }
    assert.match(current(), /New York/)
  })
}

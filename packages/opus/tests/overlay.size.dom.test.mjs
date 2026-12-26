import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { Window } from 'happy-dom'

globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__ ??= { emit() {} }
const window = new Window({ url: 'https://sectile.test/size' })
after(async () => {
  await window.happyDOM.abort()
  await window.happyDOM.close()
})
Object.assign(globalThis, {
  window, document: window.document, Node: window.Node, Element: window.Element, HTMLElement: window.HTMLElement,
  HTMLInputElement: window.HTMLInputElement, HTMLButtonElement: window.HTMLButtonElement, HTMLSelectElement: window.HTMLSelectElement,
  SVGElement: window.SVGElement, Event: window.Event, KeyboardEvent: window.KeyboardEvent, MouseEvent: window.MouseEvent,
  MutationObserver: window.MutationObserver, ResizeObserver: window.ResizeObserver, PointerEvent: window.PointerEvent,
  requestAnimationFrame: window.requestAnimationFrame.bind(window), cancelAnimationFrame: window.cancelAnimationFrame.bind(window),
  getComputedStyle: window.getComputedStyle.bind(window),
})
const { createApp, h, shallowReactive } = await import('vue')
const {
  CascadeSelect, Combobox, ContextMenu, ContextMenuContent, ContextMenuTrigger, Menu, MenuButton, MenuButtonContent, MenuButtonTrigger,
  MenuItem, Menubar, Popover, PopoverContent, PopoverTrigger, Select, TreeSelect,
} = await import('@sectile/opus')

const settle = () => new Promise(resolve => setTimeout(resolve, 30))

async function mount(render) {
  const host = document.createElement('div'); document.body.append(host)
  const warnings = [], app = createApp({ render })
  app.config.warnHandler = message => warnings.push(message)
  app.mount(host)
  await settle()
  return {
    async close() {
      app.unmount(); host.remove(); document.body.replaceChildren()
      await settle()
      assert.deepEqual(warnings, [])
    },
  }
}

const items = [{ id: 'more', parentID: null, label: 'More' }, { id: 'inner', parentID: 'more', label: 'Inner' }]
const options = [{ value: 'a', label: 'Alpha' }]
const nodes = [{ id: 'a', label: 'Alpha', parentID: null }]
const shown = { label: 'Choice', defaultOpen: true, position: false }
const row = () => h(MenuItem, { value: 'more' }, () => 'More')
/** The menus and the fields that open a list, each with the role of its list. */
const lists = {
  'menu button': [size => h(MenuButton, { ...shown, items, ...size }), 'menu'],
  'menu button with own parts': [size => h(MenuButton, { ...shown, items, ...size }, () => [h(MenuButtonTrigger), h(MenuButtonContent, null, row)]), 'menu'],
  'context menu': [size => h(ContextMenu, { ...shown, items, ...size }, { trigger: () => h('button', 'Target') }), 'menu'],
  'context menu with own parts': [size => h(ContextMenu, { ...shown, items, ...size }, () => [
    h(ContextMenuTrigger, { asChild: true }, () => h('button', 'Target')), h(ContextMenuContent, null, row),
  ]), 'menu'],
  'menu in the page': [size => h(Menu, { label: 'Menu', items, ...size }), 'menu'],
  'menubar': [size => h(Menubar, { label: 'Menubar', items, ...size }), 'menubar'],
  'select': [size => h(Select, { ...shown, options, ...size }), 'listbox'],
  'combobox': [size => h(Combobox, { ...shown, options, ...size }), 'listbox'],
  'cascade select': [size => h(CascadeSelect, { ...shown, nodes, ...size }), 'listbox'],
  'tree select': [size => h(TreeSelect, { ...shown, nodes, ...size }), 'tree'],
}

for (const [name, [render, role]] of Object.entries(lists)) {
  test(`${name}: its rows take the size of the control from the list, and have none without it`, async () => {
    const given = shallowReactive({})
    const fixture = await mount(() => render(given))
    try {
      // The nearest size above the rows is the one they inherit.
      const inherited = () => document.querySelector(`[role="${role}"]`).closest('[data-opus-control-size]')?.dataset.opusControlSize
      assert.equal(inherited(), undefined)
      given.size = 'sm'
      await settle()
      assert.equal(inherited(), 'sm')
      for (const item of document.querySelectorAll('[role="menuitem"], [role="option"], [role="treeitem"]')) assert.equal(item.dataset.opusControlSize, undefined)
    } finally { await fixture.close() }
  })
}

test('the button of a menu with own parts takes the size of the menu, and its own where it has one', async () => {
  const button = props => h(MenuButton, { items, label: 'Actions', position: false, size: 'sm' }, () => h(MenuButtonTrigger, props))
  const fixture = await mount(() => [button(), button({ size: 'lg' })])
  try {
    assert.deepEqual([...document.querySelectorAll('[data-part="trigger"]')].map(trigger => trigger.dataset.opusControlSize), ['sm', 'lg'])
  } finally { await fixture.close() }
})

test('a command that is on for a part of what it acts on says so', async () => {
  const states = [true, 'indeterminate', false]
  const checks = states.map((checked, index) => ({ id: `${index}`, parentID: null, label: `${index}`, checked }))
  const fixture = await mount(() => h(Menu, { label: 'Menu', items: checks }))
  try {
    const rows = [...document.querySelectorAll('[role="menuitemcheckbox"]')]
    assert.deepEqual(rows.map(item => item.getAttribute('aria-checked')), ['true', 'mixed', 'false'])
    assert.deepEqual(rows.map(item => item.querySelectorAll('.opus-menu-item__check svg').length), [1, 1, 0])
    assert.notEqual(rows[0].querySelector('svg').innerHTML, rows[1].querySelector('svg').innerHTML)
  } finally { await fixture.close() }
})

test('a shape of a drawing opens a popover and gets the focus back', async () => {
  const fixture = await mount(() => h(Popover, { title: 'Note', position: false }, () => [
    h('svg', [h(PopoverTrigger, { asChild: true }, () => h('circle', { id: 'shape', tabindex: 0, role: 'button' }))]),
    h(PopoverContent, null, () => h('button', { id: 'inside' }, 'Inside')),
  ]))
  try {
    const circle = document.getElementById('shape')
    assert.equal(circle instanceof SVGElement, true)
    circle.focus()
    circle.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }))
    await settle()
    const content = document.querySelector('[role="dialog"]')
    assert.deepEqual([content.dataset.state, circle.getAttribute('aria-expanded')], ['open', 'true'])
    document.getElementById('inside').focus()
    document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    await settle()
    assert.deepEqual([content.dataset.state, circle.getAttribute('aria-expanded'), document.activeElement === circle], ['closed', 'false', true])
  } finally { await fixture.close() }
})

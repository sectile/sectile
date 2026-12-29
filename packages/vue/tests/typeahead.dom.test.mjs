/* A person types a name while the page renders again: the text goes on in every component that finds items by name. */
import assert from 'node:assert/strict'
import test from 'node:test'
import { createTestWindow } from './happy-dom.mjs'

const browserWindow = createTestWindow({ url: 'http://localhost/' })
globalThis.window = browserWindow
globalThis.document = browserWindow.document
for (const name of ['Node', 'Element', 'HTMLElement', 'HTMLButtonElement', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLFormElement',
  'SVGElement', 'Event', 'MouseEvent', 'KeyboardEvent', 'MutationObserver', 'getComputedStyle']) globalThis[name] = browserWindow[name]

const { createApp, h, nextTick, shallowReactive } = await import('vue')
const from = (name) => import(`../.verification-dist/${name}.js`)
const { ListboxRoot, ListboxItem } = await from('listbox')
const { SelectRoot, SelectTrigger, SelectContent, SelectViewport, SelectItem } = await from('select')
const { MenuRoot, MenuItem, MenuButtonRoot, MenuButtonTrigger, MenuButtonContent, MenuButtonList } = await from('menu')
const { MenubarRoot, MenubarItem } = await from('menubar')
const { NavigationMenuRoot, NavigationMenuLink } = await from('navigation-menu')
const { TransferRoot, TransferList, TransferItem } = await from('transfer')
const { TreeViewRoot, TreeViewItem } = await from('tree-view')
const { CheckboxTreeRoot, CheckboxTreeItem } = await from('checkbox-tree')

const NAMES = { oslo: 'Oslo', haven: 'New Haven', york: 'New York', save: 'Save as', saved: 'Saved' }
const settle = async () => { for (let turn = 0; turn < 6; turn += 1) await nextTick() }
const each = (Item, ids) => ids.map((value) => h(Item, { key: value, value }, () => value))
const rows = (ids, parentID = null) => ids.map((id) => ({ id, parentID }))
const inline = (Root, Item) => ({
  render: (ids, props) => h(Root, { items: rows(ids), ...props }, () => each(Item, ids)),
  target: (host) => host.querySelector('[data-part="root"]'),
})

/** How each component is written with these items, and the element that has the focus. `named` ones search only by `textValue`. */
const COMPONENTS = {
  Listbox: { render: (items, props) => h(ListboxRoot, { items, ...props }, () => each(ListboxItem, items)), target: (host) => host.querySelector('[role="listbox"]') },
  Select: {
    render: (items, props) => h(SelectRoot, { items, defaultOpen: true, position: false, ...props }, () => [
      h(SelectTrigger, null, () => 'Choose'), h(SelectContent, null, () => h(SelectViewport, null, () => each(SelectItem, items))),
    ]),
    target: (host) => host.querySelector('[role="listbox"]'),
  },
  Transfer: {
    render: (items, props) => h(TransferRoot, { nodes: [...rows(['from', 'to']), ...rows(items, 'from')], sourceId: 'from', targetId: 'to', ...props }, {
      default: (state) => ['source', 'target'].map((side) => h(TransferList, { side, label: side }, () => each(TransferItem, state[`${side}Items`]))),
    }),
    target: (host) => host.querySelector('[data-part="source"]'),
  },
  Menu: { named: true, ...inline(MenuRoot, MenuItem) },
  Menubar: { named: true, ...inline(MenubarRoot, MenubarItem) },
  NavigationMenu: { named: true, ...inline(NavigationMenuRoot, NavigationMenuLink) },
  MenuButton: {
    named: true,
    render: (ids, props) => h(MenuButtonRoot, { items: rows(ids), defaultOpen: true, position: false, ...props }, () => [
      h(MenuButtonTrigger, null, () => 'Actions'), h(MenuButtonContent, null, () => h(MenuButtonList, null, () => each(MenuItem, ids))),
    ]),
    target: (host) => host.querySelector('[role="menu"]'),
  },
  TreeView: { named: true, render: (ids, props) => h(TreeViewRoot, { nodes: rows(ids), ...props }, () => each(TreeViewItem, ids)), target: (host) => host.querySelector('[role="tree"]') },
  CheckboxTree: { named: true, render: (ids, props) => h(CheckboxTreeRoot, { nodes: rows(ids), ...props }, () => each(CheckboxTreeItem, ids)), target: (host) => host.querySelector('[role="tree"]') },
}

for (const [name, { render, target, named = false }] of Object.entries(COMPONENTS)) {
  const typed = (props, run) => async () => {
    const page = shallowReactive({ ids: Object.keys(NAMES), names: NAMES, turn: 0, ...props })
    const clock = { now: 0 }, host = document.body.appendChild(document.createElement('div'))
    const app = createApp({
      // Functions and rules written in a template are new ones in every render.
      render: () => render(page.ids, {
        'data-turn': page.turn,
        ...(page.names === undefined ? {} : { textValue: (id) => page.names[id] ?? id }),
        typeahead: { now: () => clock.now, ...page.rules },
      }),
    })
    app.config.warnHandler = (message) => { throw new Error(message) }
    app.mount(host)
    const current = () => {
      const items = [...host.querySelectorAll('[data-part="item"][data-highlighted]')]
      assert.ok(items.length < 2)
      return items[0]?.textContent
    }
    /** Presses a key and lets the page render again. Tells whether the control used the key. */
    const press = async (key) => {
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
      ;(target(host).contains(document.activeElement) ? document.activeElement : target(host)).dispatchEvent(event)
      page.turn += 1
      await settle()
      return event.defaultPrevented
    }
    try {
      await settle()
      await run({ page, clock, press, current })
    } finally { app.unmount(); host.remove() }
  }

  test(`${name} goes on with a typed name while its owner renders again and its items change`, typed({}, async ({ page, press, current }) => {
    for (const key of 'new') assert.equal(await press(key), true, key)
    assert.equal(current(), 'haven')
    page.ids = [...page.ids, 'other']
    await settle()
    for (const key of ' y') assert.equal(await press(key), true, key)
    assert.equal(current(), 'york')
  }))

  test(`${name} finds an item by the name that it has now`, typed({}, async ({ page, clock, press, current }) => {
    await press('o'); assert.equal(current(), 'oslo')
    page.names = { ...NAMES, saved: 'Zurich' }
    await settle()
    clock.now += 2000
    await press('z'); assert.equal(current(), 'saved')
  }))

  test(`${name} follows the rules that it is given`, typed({ rules: { timeoutMs: 200, matches: (item, text) => item.toLowerCase().endsWith(text) } }, async ({ page, clock, press, current }) => {
    await press('d'); assert.equal(current(), 'saved')
    clock.now += 200
    await press('k'); assert.equal(current(), 'saved', 'no name ends with dk')
    clock.now += 201
    await press('k'); assert.equal(current(), 'york')
    page.rules = { timeoutMs: 200 }
    await settle()
    clock.now += 201
    await press('n'); await press('e'); assert.equal(current(), 'haven', 'the names are searched from their start again')
    clock.now += 201
    await press('s'); await press('a'); assert.equal(current(), 'save')
  }))

  test(`${name} ${named ? 'leaves letters alone until its items are named' : 'takes the ID for the name of an item'}`, typed({ names: undefined }, async ({ page, press, current }) => {
    const before = current()
    assert.equal(await press('y'), !named)
    assert.equal(current(), named ? before : 'york')
    page.names = NAMES
    await settle()
    await press('o'); await press('s'); assert.equal(current(), named ? 'oslo' : 'york', 'a text that is being typed goes on')
  }))
}

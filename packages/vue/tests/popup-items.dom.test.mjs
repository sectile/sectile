// Popups whose owner replaces the items while the popup opens or is open: focus follows to the items that are there.
import assert from 'node:assert/strict'
import test from 'node:test'
import { createTestWindow } from './happy-dom.mjs'

const browserWindow = createTestWindow({ url: 'https://sectile.dev/' })
Object.assign(globalThis, {
  window: browserWindow, document: browserWindow.document, Node: browserWindow.Node,
  Element: browserWindow.Element, HTMLElement: browserWindow.HTMLElement, HTMLFormElement: browserWindow.HTMLFormElement,
  HTMLButtonElement: browserWindow.HTMLButtonElement, HTMLInputElement: browserWindow.HTMLInputElement,
  HTMLSelectElement: browserWindow.HTMLSelectElement, HTMLTextAreaElement: browserWindow.HTMLTextAreaElement,
  SVGElement: browserWindow.SVGElement, Event: browserWindow.Event, InputEvent: browserWindow.InputEvent, MutationObserver: browserWindow.MutationObserver,
  getComputedStyle: browserWindow.getComputedStyle.bind(browserWindow),
})

const { createApp, h, nextTick, ref, shallowRef } = await import('vue')
const menus = await import('../.verification-dist/menu-button.js')
const contexts = await import('../.verification-dist/context-menu.js')
const selects = await import('../.verification-dist/select.js')
const cascades = await import('../.verification-dist/cascade-select.js')

const before = ['A', 'B', 'C'], after = ['N', 'M']
const nodes = (values) => values.map((id) => ({ id, parentID: null }))
const probes = (Item, values) => values.map((id) => h(Item, { key: id, value: id, 'data-probe': id }, () => id))
const families = {
  MenuButton: (props, values) => h(menus.MenuButtonRoot, { ...props, items: nodes(values) }, () => [
    h(menus.MenuButtonTrigger, { 'data-probe': 'trigger' }, () => 'Open'),
    h(menus.MenuButtonContent, null, () => h(menus.MenuButtonList, null, () => probes(menus.MenuItem, values))),
  ]),
  ContextMenu: (props, values) => h(contexts.ContextMenuRoot, { ...props, items: nodes(values) }, () => [
    h(contexts.ContextMenuTrigger, { 'data-probe': 'trigger', tabindex: 0 }, () => 'Open'),
    h(contexts.ContextMenuContent, null, () => h(contexts.ContextMenuList, null, () => probes(contexts.ContextMenuItem, values))),
  ]),
  Select: (props, values) => h(selects.SelectRoot, { ...props, items: values }, () => [
    h(selects.SelectTrigger, { 'data-probe': 'trigger' }, () => 'Open'),
    h(selects.SelectContent, null, () => h(selects.SelectViewport, null, () => probes(selects.SelectItem, values))),
  ]),
  CascadeSelect: (props, values) => h(cascades.CascadeSelectRoot, { ...props, nodes: nodes(values) }, () => [
    h(cascades.CascadeSelectTrigger, { 'data-probe': 'trigger' }, () => 'Open'),
    h(cascades.CascadeSelectContent, null, () => h(cascades.CascadeSelectColumn, { depth: 0 }, {
      default: ({ items }) => probes(cascades.CascadeSelectItem, items),
    })),
  ]),
}

async function settle() {
  for (let index = 0; index < 6; index += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 5))
}
const focused = () => document.activeElement.dataset.probe ?? document.activeElement.tagName
const press = (key, init) => document.activeElement.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }))

/** Mounts one family with items that `change()` replaces, and an owner that hears of every open change. */
async function mount(family, props, opened) {
  const host = document.createElement('div'), values = shallowRef(before), root = ref(null), errors = []
  document.body.append(host)
  const app = createApp({ render: () => families[family]({ ref: root, label: 'Choice', 'onUpdate:open': opened, ...props() }, values.value) })
  app.config.errorHandler = (error) => { errors.push(error) }
  app.mount(host)
  await settle()
  host.querySelector('[data-probe="trigger"]').focus()
  return { errors, root, values, dispose() { app.unmount(); host.remove() } }
}

for (const family of Object.keys(families)) for (const unmountOnExit of [false, true]) for (const controlled of [false, true]) {
  const name = `${family}${unmountOnExit ? ' that unmounts' : ''}${controlled ? ' with a controlled open state' : ''}`
  test(`${name} opens on the items that its owner puts in during the opening`, async () => {
    const moments = {
      'with the open change': (change) => change(),
      'one tick after it': (change) => { void nextTick(change) },
      'while it is open': (change) => { setTimeout(change, 1) },
    }
    for (const [moment, schedule] of Object.entries(moments)) {
      const open = ref(false)
      const view = await mount(family, () => ({ unmountOnExit, ...(controlled ? { open: open.value } : {}) }), (next) => {
        open.value = next
        if (next) schedule(() => { view.values.value = after })
      })
      try {
        press(...(family === 'ContextMenu' ? ['ContextMenu'] : ['ArrowDown']))
        await settle(); await settle()
        assert.equal(open.value, true, moment)
        assert.equal(focused(), 'N', moment)
        press('End')
        await settle()
        assert.equal(focused(), 'M', `${moment}: the new items are connected`)
        press('Home')
        await settle()
        assert.equal(focused(), 'N', moment)
        assert.deepEqual(view.errors, [])
      } finally { view.dispose() }
    }
  })

  test(`${name} keeps the focus when the focused item leaves the list`, async () => {
    const open = ref(false)
    const view = await mount(family, () => ({ unmountOnExit, ...(controlled ? { open: open.value } : {}) }), (next) => { open.value = next })
    try {
      press(...(family === 'ContextMenu' ? ['ContextMenu'] : ['ArrowDown']))
      await settle()
      press('ArrowDown')
      await settle()
      assert.equal(focused(), 'B')
      view.values.value = after
      await settle()
      assert.ok(after.includes(focused()), `focus is on ${focused()}`)
      view.values.value = []
      await settle()
      view.values.value = before
      await settle()
      assert.equal(focused(), 'A', 'a list that was empty takes the focus with its first item')
      press('Escape')
      await settle()
      assert.equal(open.value, false)
      assert.equal(focused(), 'trigger')
      assert.deepEqual(view.errors, [])
    } finally { view.dispose() }
  })
}

test('a menu opened with ArrowUp ends on the last of the items that replaced the first ones', async () => {
  for (const controlled of [false, true]) {
    const open = ref(false)
    const view = await mount('MenuButton', () => (controlled ? { open: open.value } : {}), (next) => {
      open.value = next
      if (next) view.values.value = ['N', 'M']
    })
    try {
      press('ArrowUp')
      await settle()
      assert.equal(focused(), 'M')
    } finally { view.dispose() }
  }
})

test('a menu whose owner answers late opens where the person asked for, on the items there are by then', async () => {
  for (const [family, key, expected] of [['MenuButton', 'ArrowDown', 'N'], ['MenuButton', 'ArrowUp', 'M'], ['ContextMenu', 'ContextMenu', 'N']]) {
    const open = ref(false), disabled = ref([]), asked = []
    const view = await mount(family, () => ({ open: open.value, disabledItems: disabled.value }), (next) => { asked.push(next) })
    try {
      press(key)
      await settle()
      assert.deepEqual([asked, focused()], [[true], 'trigger'], 'nothing opens before the answer')
      view.values.value = after
      await settle()
      disabled.value = ['A']
      await settle()
      assert.equal(focused(), 'trigger')
      open.value = true
      await settle()
      assert.equal(focused(), expected, `${family} ${key}`)
      press('Escape')
      await settle()
      assert.deepEqual([asked, focused()], [[true, false], expected], 'a menu that stays open keeps the focus')
      open.value = false
      await settle()
      assert.equal(focused(), 'trigger')
      assert.deepEqual(view.errors, [])
    } finally { view.dispose() }
  }
})

test('a context menu opened from outside with new items opens on them', async () => {
  for (const unmountOnExit of [false, true]) {
    const view = await mount('ContextMenu', () => ({ unmountOnExit }), () => {})
    try {
      const target = document.activeElement
      view.values.value = after
      view.root.value.openAt({ anchorRect: { x: 10, y: 10, width: 0, height: 0 }, restoreFocusTarget: target })
      await settle()
      assert.equal(focused(), 'N')
      press('Escape')
      await settle()
      assert.equal(document.activeElement, target)
      assert.deepEqual(view.errors, [])
    } finally { view.dispose() }
  }
})

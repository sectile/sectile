// Checkbox and radio items of the menus: what is rendered, on the server too, and how their state follows the props.
import assert from 'node:assert/strict'
import test from 'node:test'
import { createTestWindow } from './happy-dom.mjs'

const browserWindow = createTestWindow({ url: 'https://sectile.dev/' })
Object.assign(globalThis, {
  window: browserWindow, document: browserWindow.document, Node: browserWindow.Node,
  Element: browserWindow.Element, HTMLElement: browserWindow.HTMLElement,
  HTMLButtonElement: browserWindow.HTMLButtonElement, HTMLInputElement: browserWindow.HTMLInputElement,
  SVGElement: browserWindow.SVGElement, Event: browserWindow.Event, MutationObserver: browserWindow.MutationObserver,
  getComputedStyle: browserWindow.getComputedStyle.bind(browserWindow),
})

const { createApp, createSSRApp, h, nextTick, reactive, shallowRef } = await import('vue')
const { renderToString } = await import('@vue/server-renderer')
const menus = await import('../.verification-dist/menu.js')

const items = ['rulers', 'grid', 'small', 'large', 'plain', 'more', 'inner'].map((id) => ({ id, parentID: id === 'inner' ? 'more' : null }))
const invoke = (state) => (id) => {
  state.log.push(id)
  if (id === 'small' || id === 'large') state.size = id
  else state[id] = !state[id]
}
const item = (value, props) => h(menus.MenuItem, { value, 'data-probe': value, ...props }, {
  default: (slot) => `${value}:${slot.checked}`,
})
const rows = (state) => [
  item('rulers', { checked: state.rulers }), item('grid', { checked: state.grid }),
  item('small', { checked: state.size === 'small', radio: true }), item('large', { checked: state.size === 'large', radio: true }),
  item('plain'), item('more', { checked: true }),
  h(menus.MenuSubContent, { for: 'more' }, { default: () => item('inner', { checked: state.inner }) }),
]
const root = (name, state) => {
  const props = { items: state.items, defaultHighlightedValue: 'rulers', textValue: (id) => id, onInvoke: invoke(state) }
  if (name !== 'MenuButton' && name !== 'ContextMenu') return h(menus[`${name}Root`], props, { default: () => rows(state) })
  return h(menus[`${name}Root`], { ...props, label: name, defaultOpen: true, position: false }, { default: () => [
    h(menus[`${name}Trigger`], null, { default: () => 'Open' }),
    h(menus[`${name}Content`], null, { default: () => h(menus[`${name}List`], null, { default: () => rows(state) }) }),
  ] })
}
const create = () => reactive({ items, rulers: true, grid: false, size: 'small', inner: false, log: [] })
const expected = {
  rulers: ['menuitemcheckbox', 'true'], grid: ['menuitemcheckbox', 'false'], small: ['menuitemradio', 'true'], large: ['menuitemradio', 'false'],
  plain: ['menuitem', null], more: ['menuitem', null], inner: ['menuitemcheckbox', 'false'],
}

async function settle() {
  for (let index = 0; index < 6; index += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 5))
}

for (const name of ['Menu', 'Menubar', 'MenuButton', 'ContextMenu', 'NavigationMenu']) {
  test(`${name}: checkable items render and follow their state`, async () => {
    const state = create(), host = document.createElement('div')
    host.innerHTML = await renderToString(createSSRApp({ render: () => root(name, state) }))
    document.body.append(host)
    const probe = (id) => host.querySelector(`[data-probe="${id}"]`)
    const read = (id) => [probe(id).getAttribute('role'), probe(id).getAttribute('aria-checked')]
    const readAll = () => Object.fromEntries(Object.keys(expected).map((id) => [id, read(id)]))
    const none = Object.fromEntries(Object.keys(expected).map((id) => [id, [null, null]]))
    assert.deepEqual(readAll(), name === 'NavigationMenu' ? none : expected, 'server render')
    assert.deepEqual([probe('grid').textContent, probe('large').textContent, probe('plain').textContent, probe('more').textContent],
      name === 'NavigationMenu' ? ['grid:undefined', 'large:undefined', 'plain:undefined', 'more:undefined'] : ['grid:false', 'large:false', 'plain:undefined', 'more:undefined'])
    const app = createSSRApp({ render: () => root(name, state) }), warnings = []
    app.config.warnHandler = (message) => warnings.push(message)
    app.mount(host)
    await settle()
    const press = async (id, key) => {
      probe(id).dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
      await settle()
    }
    try {
      assert.deepEqual(warnings, [])
      assert.deepEqual(readAll(), name === 'NavigationMenu' ? none : expected)
      if (name === 'NavigationMenu') return
      await press('grid', ' ')
      assert.deepEqual(state.log, ['grid']); assert.deepEqual(read('grid'), ['menuitemcheckbox', 'true'])
      await press('large', ' ')
      assert.deepEqual([read('small'), read('large')], [['menuitemradio', 'false'], ['menuitemradio', 'true']])
      assert.equal(probe('grid').textContent, 'grid:true')

      // New items make a new connection, which reads the state from what is rendered.
      state.items = [...items, { id: 'late', parentID: null }]
      await settle()
      assert.deepEqual([read('grid'), read('large'), read('plain')], [['menuitemcheckbox', 'true'], ['menuitemradio', 'true'], ['menuitem', null]])
      await press('grid', ' ')
      assert.deepEqual(state.log, ['grid', 'large', 'grid']); assert.equal(probe('grid').getAttribute('aria-checked'), 'false')
      if (name === 'MenuButton' || name === 'ContextMenu') {
        assert.equal(host.querySelector('[data-part="content"]').dataset.state, 'open', 'Space keeps the menu open')
        await press('grid', 'Enter')
        assert.equal(state.log.length, 4)
        assert.equal(host.querySelector('[data-part="content"]').dataset.state, 'closed')
      }
    } finally { app.unmount(); host.remove() }
  })
}

for (const name of ['Menu', 'Menubar', 'MenuButton', 'ContextMenu', 'NavigationMenu']) {
  test(`${name}: an item says that it is on for a part, and where its submenu opens`, async () => {
    const some = shallowRef('indeterminate'), slots = {}, host = document.createElement('div')
    const read = (value, props) => h(menus.MenuItem, { value, 'data-probe': value, ...props }, { default: (slot) => { slots[value] = [slot.checked, slot.submenu]; return value } })
    const contents = () => [
      read('grid', { checked: some.value }), read('small', { checked: some.value, radio: true }), read('more'),
      h(menus.MenuSubContent, { for: 'more' }, { default: () => [read('inner'), h(menus.MenuSubContent, { for: 'inner' }, { default: () => read('deep') })] }),
    ]
    const nodes = [['grid', null], ['small', null], ['more', null], ['inner', 'more'], ['deep', 'inner']].map(([id, parentID]) => ({ id, parentID }))
    const popup = name === 'MenuButton' || name === 'ContextMenu', navigation = name === 'NavigationMenu'
    const render = () => h(menus[`${name}Root`], { items: nodes, ...(popup ? { label: name, defaultOpen: true, position: false } : {}) }, { default: () => popup ? [
      h(menus[`${name}Trigger`], null, { default: () => 'Open' }),
      h(menus[`${name}Content`], null, { default: () => h(menus[`${name}List`], null, { default: contents }) }),
    ] : contents() })
    const checked = (id) => host.querySelector(`[data-probe="${id}"]`).getAttribute('aria-checked')
    host.innerHTML = await renderToString(createSSRApp({ render }))
    document.body.append(host)
    const states = navigation ? [null, null] : ['mixed', 'false']
    assert.deepEqual([checked('grid'), checked('small')], states, 'server render')
    const app = createSSRApp({ render }), warnings = []
    app.config.warnHandler = (message) => warnings.push(message)
    app.mount(host)
    await settle()
    try {
      assert.deepEqual(warnings, [])
      assert.deepEqual([checked('grid'), checked('small')], states)
      const row = name === 'Menubar' || navigation
      assert.deepEqual(slots, {
        grid: [navigation ? undefined : 'indeterminate', undefined], small: [navigation ? undefined : false, undefined],
        more: [undefined, row ? 'below' : 'beside'], inner: [undefined, 'beside'], deep: [undefined, undefined],
      })
      some.value = true
      await settle()
      assert.deepEqual([checked('grid'), checked('small')], navigation ? [null, null] : ['true', 'true'])
    } finally { app.unmount(); host.remove() }
  })
}

test('a menu keeps its connection, its open submenu and the focus through other items and rules', async () => {
  const state = reactive({ items, grid: false, off: [], disabled: false, label: 'View', log: [] }), host = document.createElement('div')
  document.body.append(host)
  const app = createApp({ render: () => h(menus.MenuRoot, {
    items: state.items.map((entry) => ({ ...entry })), disabledItems: [...state.off], disabled: state.disabled, label: state.label, defaultHighlightedValue: 'grid',
    textValue: (id) => `${id}${state.grid}`, onInvoke: (id) => { state.grid = !state.grid; state.log.push(id) },
  }, { default: () => [
    ...state.items.filter(({ parentID }) => parentID === null).map(({ id }) => item(id, id === 'grid' ? { checked: state.grid } : {})),
    h(menus.MenuSubContent, { for: 'more' }, { default: () => state.items.filter(({ parentID }) => parentID === 'more').map(({ id }) => item(id)) }),
  ] }) })
  app.mount(host)
  await settle()
  const root = host.querySelector('[data-part="root"]'), probe = (id) => host.querySelector(`[data-probe="${id}"]`), submenu = host.querySelector('[data-part="sub-content"]')
  const focused = () => document.activeElement.dataset.probe
  const press = async (id, key) => {
    probe(id).dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
    await settle()
  }
  // Every connection listens to its root anew.
  const addEventListener = root.addEventListener
  root.addEventListener = function (...rest) { connections += 1; return addEventListener.apply(this, rest) }
  let connections = 0
  try {
    await press('grid', ' ')
    assert.deepEqual(state.log, ['grid']); assert.equal(probe('grid').getAttribute('aria-checked'), 'true')
    state.off = ['grid']; await settle()
    await press('grid', ' ')
    assert.equal(state.log.length, 1)
    assert.equal(probe('grid').getAttribute('aria-disabled'), 'true')

    await press('more', 'ArrowRight')
    assert.equal(focused(), 'inner')
    state.off = []; state.label = 'Look'
    state.items = [{ id: 'late', parentID: null }, ...items, { id: 'deep', parentID: 'more' }]; await settle()
    assert.deepEqual([focused(), submenu.hidden, root.getAttribute('aria-label')], ['inner', false, 'Look'])
    await press('inner', 'ArrowDown')
    assert.equal(focused(), 'deep', 'an item that came later takes part')
    state.items = state.items.filter(({ id }) => id !== 'deep'); await settle()
    assert.deepEqual([focused(), submenu.hidden], ['inner', false], 'the person goes to the item beside the one that is gone')
    state.items = state.items.filter(({ parentID }) => parentID === null); await settle()
    assert.deepEqual([focused(), submenu.hidden, probe('more').getAttribute('aria-expanded')], ['more', true, null], 'and out of a submenu that is empty')
    state.items = [...items]; await settle()
    await press('more', 'ArrowRight')
    assert.deepEqual([focused(), submenu.hidden, probe('more').getAttribute('aria-controls')], ['inner', false, submenu.id], 'the submenu that waited takes part again')

    state.disabled = true; await settle()
    await press('inner', 'ArrowUp'); await press('inner', 'Enter')
    assert.deepEqual([root.getAttribute('aria-disabled'), state.log.length], ['true', 1])
    state.disabled = false; await settle()
    await press('inner', 'Enter')
    assert.deepEqual([root.getAttribute('aria-disabled'), state.log.length], [null, 2])
    assert.equal(connections, 0)
  } finally { app.unmount(); host.remove() }
})

test('items that make no menu reach the application, and the menu goes on with those before', async () => {
  const state = reactive({ items }), host = document.createElement('div'), errors = []
  document.body.append(host)
  const app = createApp({ render: () => h(menus.MenuRoot, { items: state.items, disabledItems: ['nowhere'], defaultHighlightedValue: 'nowhere' }, { default: () => [item('grid'), item('more')] }) })
  app.config.errorHandler = (error) => { errors.push(error) }
  app.mount(host)
  await settle()
  try {
    assert.deepEqual(errors, [], 'an item that is not there yet is no mistake')
    state.items = [...items, items[0]]; await settle()
    assert.equal(errors.length, 1)
    host.querySelector('[data-probe="grid"]').focus()
    document.activeElement.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'End', bubbles: true, cancelable: true })); await settle()
    assert.equal(document.activeElement.dataset.probe, 'more')
  } finally { app.unmount(); host.remove() }
})

test('a menu created without a server render takes the state of its items', async () => {
  const state = create(), host = document.createElement('div')
  document.body.append(host)
  const app = createApp({ render: () => root('Menu', state) })
  app.mount(host)
  await settle()
  try {
    for (const [id, attributes] of Object.entries(expected)) {
      const element = host.querySelector(`[data-probe="${id}"]`)
      assert.deepEqual([element.getAttribute('role'), element.getAttribute('aria-checked')], attributes, id)
    }
  } finally { app.unmount(); host.remove() }
})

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

const { createApp, createSSRApp, h, nextTick, reactive } = await import('vue')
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

test('items that keep their structure keep the connection', async () => {
  const state = reactive({ items, grid: false, off: [], log: [] }), host = document.createElement('div')
  document.body.append(host)
  // Vue writes the role of the root once, so every later write comes from a new connection.
  const setAttribute = HTMLElement.prototype.setAttribute
  let connections = 0
  const app = createApp({ render: () => h(menus.MenuRoot, {
    items: state.items.map((entry) => ({ ...entry })), disabledItems: [...state.off], defaultHighlightedValue: 'grid',
    textValue: (id) => `${id}${state.grid}`, onInvoke: (id) => { state.grid = !state.grid; state.log.push(id) },
  }, { default: () => [item('grid', { checked: state.grid }), item('more'), h(menus.MenuSubContent, { for: 'more' }, { default: () => item('inner') })] }) })
  app.mount(host)
  await settle()
  const root = host.querySelector('[data-part="root"]')
  root.setAttribute = function (name, value) { if (name === 'role') connections += 1; setAttribute.call(this, name, value) }
  const press = async (key) => {
    host.querySelector('[data-probe="grid"]').dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
    await settle()
  }
  try {
    await press(' ')
    assert.deepEqual(state.log, ['grid']); assert.equal(host.querySelector('[data-probe="grid"]').getAttribute('aria-checked'), 'true')
    assert.equal(connections, 0, 'new item objects and a new resolver')
    state.off = ['grid']; await settle()
    assert.equal(connections, 1, 'another disabled item')
    await press(' ')
    assert.equal(state.log.length, 1)
    state.off = []; state.items = [...items, { id: 'late', parentID: null }]; await settle()
    assert.equal(connections, 2, 'another item')
    await press(' ')
    assert.equal(state.log.length, 2)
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

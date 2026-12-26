// Menus whose content exists only while it is open: there is no connection when they are asked to open.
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

const { createApp, createSSRApp, h, nextTick, ref } = await import('vue')
const { renderToString } = await import('@vue/server-renderer')
const menus = await import('../.verification-dist/menu.js')
const items = [{ id: 'first', parentID: null }, { id: 'branch', parentID: null }, { id: 'child', parentID: 'branch' }, { id: 'last', parentID: null }]
const item = (value) => h(menus.MenuItem, { value, as: 'button', 'data-probe': value }, { default: () => value })
const rows = () => [item('first'), item('branch'), h(menus.MenuSubContent, { for: 'branch' }, { default: () => item('child') }), item('last')]
const popup = (name, props) => h(menus[`${name}Root`], { items, unmountOnExit: true, ...props }, { default: () => [
  h(menus[`${name}Trigger`], null, { default: () => 'Open' }),
  h(menus[`${name}Content`], null, { default: () => h(menus[`${name}List`], null, { default: rows }) }),
] })

async function settle() {
  for (let index = 0; index < 6; index += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 5))
}
async function mount(render) {
  const host = document.createElement('div')
  document.body.append(host)
  const app = createApp({ render })
  app.mount(host)
  await settle()
  const probe = (name) => host.querySelector(`[data-probe="${name}"]`)
  return {
    probe, part: (name) => host.querySelector(`[data-part="${name}"]`),
    key: async (element, key, init) => {
      const event = new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
      element.dispatchEvent(event)
      await settle()
      return event
    },
    dispose() { app.unmount(); host.remove() },
  }
}

for (const [name, render] of [
  ...['Menu', 'Menubar', 'NavigationMenu'].map((name) => [name, () => h(menus[`${name}Root`], { items, unmountOnExit: true, defaultHighlightedValue: 'branch' }, { default: rows })]),
  ...['MenuButton', 'ContextMenu'].map((name) => [name, () => popup(name, { label: name, defaultOpen: true, position: false, defaultHighlightedValue: 'branch' })]),
]) {
  test(`${name}: submenu content exists only while its branch is open`, async () => {
    const view = await mount(render)
    try {
      assert.equal(view.part('sub-content'), null)
      const branch = view.probe('branch')
      assert.equal(branch.getAttribute('aria-controls'), null)
      for (let round = 0; round < 2; round += 1) {
        branch.focus()
        await view.key(branch, name === 'Menubar' || name === 'NavigationMenu' ? 'ArrowDown' : 'ArrowRight')
        const submenu = view.part('sub-content')
        assert.ok(submenu, 'an open branch mounts its submenu')
        assert.equal(submenu.dataset.placement, 'anchored')
        assert.equal(submenu.style.getPropertyValue('--sectile-layer-order'), '')
        assert.equal(branch.getAttribute('aria-controls'), submenu.id)
        assert.equal(document.activeElement, view.probe('child'), 'focus enters the submenu once it is there')
        await view.key(view.probe('child'), 'Escape')
        assert.equal(view.part('sub-content'), null)
        assert.equal(branch.getAttribute('aria-controls'), null)
      }
    } finally { view.dispose() }
  })
}

const press = {
  click: (view) => { view.part('trigger').dispatchEvent(new window.MouseEvent('click', { detail: 1, bubbles: true, cancelable: true })) },
  'right click': (view) => {
    const event = new window.MouseEvent('contextmenu', { button: 2, clientX: 40, clientY: 60, bubbles: true, cancelable: true })
    view.part('trigger').dispatchEvent(event)
    assert.equal(event.defaultPrevented, true, 'the native menu stays away')
  },
  Enter: (view) => { view.part('trigger').dispatchEvent(new window.MouseEvent('click', { detail: 0, bubbles: true, cancelable: true })) },
}
const key = (value, init) => (view) => {
  const event = new window.KeyboardEvent('keydown', { key: value, bubbles: true, cancelable: true, ...init })
  view.part('trigger').dispatchEvent(event)
  assert.equal(event.defaultPrevented, true)
}
const openings = [
  ['MenuButton', 'click', press.click, 'trigger', 'pointer'],
  ['MenuButton', 'Enter', press.Enter, 'first', 'keyboard'],
  ['MenuButton', 'ArrowDown', key('ArrowDown'), 'first', 'keyboard'],
  ['MenuButton', 'ArrowUp', key('ArrowUp'), 'last', 'keyboard'],
  ['ContextMenu', 'right click', press['right click'], 'first', 'pointer'],
  ['ContextMenu', 'Shift+F10', key('F10', { shiftKey: true }), 'first', 'keyboard'],
]
for (const [name, label, act, focus, inputMethod] of openings) for (const controlled of [false, true]) {
  test(`${name}: ${label} opens content that is not mounted (${controlled ? 'controlled' : 'uncontrolled'})`, async () => {
    const open = ref(false), requests = [], refuse = ref(true)
    const view = await mount(() => popup(name, {
      label: name, strategy: 'fixed', avoidCollisions: false,
      ...(controlled ? { open: open.value } : {}),
      onOpenChangeRequest: (details) => {
        requests.push(details)
        if (refuse.value) details.cancel()
      },
      'onUpdate:open': (next) => { open.value = next },
    }))
    try {
      const trigger = view.part('trigger')
      trigger.focus()
      act(view)
      await settle()
      assert.equal(view.part('content'), null, 'a refused opening mounts nothing')

      refuse.value = false
      act(view)
      await settle()
      assert.equal(requests.length, 2)
      assert.equal(requests[1].inputMethod, inputMethod)
      assert.equal(requests[1].trigger, trigger)
      assert.equal(trigger.dataset.state, 'open')
      assert.equal(trigger.getAttribute('aria-expanded'), 'true')
      assert.equal(document.activeElement, focus === 'trigger' ? trigger : view.probe(focus))
      if (label === 'right click') {
        assert.equal(view.part('content').style.left, '40px')
        assert.equal(view.part('content').style.top, '60px')
      }

      await view.key(view.probe('first'), 'Escape')
      assert.equal(view.part('content'), null)
      assert.equal(trigger.getAttribute('aria-expanded'), 'false')
      assert.equal(document.activeElement, trigger)
      act(view)
      await settle()
      assert.ok(view.part('content'), 'it opens again the same way')
      assert.equal(document.activeElement, focus === 'trigger' ? trigger : view.probe(focus))
    } finally { view.dispose() }
  })
}

test('ContextMenu: openAt opens unmounted content at its rectangle and returns focus to its target', async () => {
  const root = ref(), caller = document.createElement('button')
  document.body.append(caller)
  const view = await mount(() => popup('ContextMenu', { ref: root, label: 'Row actions', strategy: 'fixed', avoidCollisions: false }))
  try {
    caller.focus()
    const anchorRect = { x: 70, y: 80, width: 10, height: 20 }
    assert.equal(root.value.openAt({ anchorRect, restoreFocusTarget: caller }), true)
    anchorRect.x = 400
    assert.equal(root.value.openAt({}), false, 'it is already opening')
    await settle()
    assert.equal(view.part('content').style.left, '70px')
    assert.equal(view.part('content').style.top, '100px')
    assert.equal(document.activeElement, view.probe('first'))
    root.value.requestClose()
    await settle()
    assert.equal(view.part('content'), null)
    assert.equal(document.activeElement, caller)
  } finally { view.dispose(); caller.remove() }
})

test('a controlled or disabled ContextMenu refuses openAt before its content exists', async () => {
  for (const props of [{ open: false }, { disabled: true }]) {
    const root = ref()
    const view = await mount(() => popup('ContextMenu', { ref: root, label: 'Row actions', ...props }))
    try { assert.equal(root.value.openAt({}), false) }
    finally { view.dispose() }
  }
})

test('unmounted menu content renders nothing on the server and names nothing', async () => {
  const html = await renderToString(createSSRApp({ render: () => [
    popup('MenuButton', {}), popup('ContextMenu', { label: 'Row actions' }),
    h(menus.MenubarRoot, { items, unmountOnExit: true }, { default: rows }),
  ] }))
  assert.doesNotMatch(html, /data-part="(?:content|sub-content)"|aria-controls/u)
})

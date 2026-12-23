import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { Window } from 'happy-dom'

globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__ ??= { emit() {} }
const window = new Window({ url: 'https://sectile.test/portal' })
after(async () => {
  await window.happyDOM.abort()
  await window.happyDOM.close()
})
Object.assign(globalThis, {
  window, document: window.document, Node: window.Node, Element: window.Element, HTMLElement: window.HTMLElement,
  HTMLInputElement: window.HTMLInputElement, HTMLButtonElement: window.HTMLButtonElement, HTMLSelectElement: window.HTMLSelectElement,
  SVGElement: window.SVGElement, Event: window.Event, KeyboardEvent: window.KeyboardEvent,
  MutationObserver: window.MutationObserver, ResizeObserver: window.ResizeObserver, PointerEvent: window.PointerEvent,
  requestAnimationFrame: window.requestAnimationFrame.bind(window), cancelAnimationFrame: window.cancelAnimationFrame.bind(window),
})
const { createApp, h, ref } = await import('vue')
const {
  CascadeSelect, Combobox, ContextMenu, DateField, DateRangeField, DateTimeField, DateTimeRangeField, HostProvider, MenuButton,
  Popover, Select, SharedPopover, SharedTooltip, TimeField, TimeRangeField, Tooltip, TreeSelect,
} = await import('@sectile/opus')

const settle = () => new Promise(resolve => setTimeout(resolve, 30))
const trigger = () => h('button', { type: 'button' }, 'Details')

const overlays = {
  popover: {
    role: 'dialog',
    render: options => h(Popover, { defaultOpen: true, position: false, title: 'Note', triggerLabel: 'Details', ...options }),
  },
  tooltip: {
    role: 'tooltip',
    render: options => h(Tooltip, { defaultOpen: true, position: false, text: 'Note', ...options }, { trigger }),
  },
  'shared popover': {
    role: 'dialog',
    open: element => element.click(),
    render: options => h(SharedPopover, { label: 'Note', ...options }, {
      default: ({ trigger: bind }) => h('button', { type: 'button', ...bind('note') }, 'Details'),
    }),
  },
  'shared tooltip': {
    role: 'tooltip',
    open: element => element.focus(),
    render: options => h(SharedTooltip, { openDelay: 0, ...options }, {
      default: ({ trigger: bind }) => h('button', { type: 'button', ...bind('note') }, 'Details'),
    }),
  },
}

const items = [{ id: 'edit', parentID: null, label: 'Edit' }]
Object.assign(overlays, {
  'menu button': {
    role: 'menu',
    render: options => h(MenuButton, { items, label: 'Actions', defaultOpen: true, position: false, ...options }),
  },
  'context menu': {
    role: 'menu',
    render: options => h(ContextMenu, { items, label: 'Actions', defaultOpen: true, position: false, ...options }, {
      trigger: () => h('button', { type: 'button' }, 'Details'),
    }),
  },
})

const options = [{ value: 'edit', label: 'Edit' }]
const nodes = [{ id: 'edit', parentID: null }]
const choices = [
  ['select', Select, { options }, 'listbox'], ['cascade select', CascadeSelect, { nodes }, 'listbox'],
  ['combobox', Combobox, { options }, 'listbox'], ['tree select', TreeSelect, { nodes }, 'tree'],
]
const picker = { picker: true }
const pickers = [
  ['date field', DateField, picker, 'dialog'], ['month field', DateField, { ...picker, granularity: 'month' }, 'dialog'],
  ['date range field', DateRangeField, picker, 'dialog'], ['date-time field', DateTimeField, picker, 'dialog'],
  ['date-time range field', DateTimeRangeField, picker, 'dialog'],
  ['time field', TimeField, picker, 'dialog'], ['time range field', TimeRangeField, picker, 'dialog'],
]
for (const [name, Choice, collection, role] of [...choices, ...pickers]) {
  overlays[name] = {
    role,
    render: given => h(Choice, { ...collection, label: 'Action', defaultOpen: true, position: false, ...given }),
  }
}

test('a menu mounts its content only while open and closes on request', async () => {
  const app = document.createElement('div')
  document.body.append(app)
  for (const Menu of [MenuButton, ContextMenu]) {
    const menu = ref(), requests = []
    const instance = createApp({ render: () => h(Menu, {
      ref: menu, items, label: 'Actions', unmountOnExit: true, defaultOpen: true, position: false,
      onOpenChangeRequest: details => { requests.push([details.open, details.reason]) },
    }) })
    instance.mount(app)
    await settle()
    assert.ok(document.querySelector('[data-part="content"]'))
    menu.value.requestClose('escape')
    await settle()
    assert.deepEqual(requests, [[false, 'escape']])
    assert.equal(document.querySelector('[data-part="content"]'), null)
    assert.equal(typeof menu.value.openAt, Menu === ContextMenu ? 'function' : 'undefined')
    instance.unmount()
  }
  app.remove()
})

test('a choice or picker mounts its content only while open and closes on request', async () => {
  const app = document.createElement('div')
  document.body.append(app)
  for (const [name, Choice, collection] of [...choices, ...pickers]) {
    const choice = ref(), requests = []
    let refuse = true, closed = 0
    const instance = createApp({ render: () => h(Choice, {
      ref: choice, ...collection, label: 'Action', unmountOnExit: true, position: false,
      onOpenChangeRequest: details => {
        requests.push([details.open, details.reason])
        if (refuse) details.cancel()
      },
      onAfterClose: () => { closed += 1 },
    }) })
    instance.mount(app)
    await settle()
    const trigger = app.querySelector('[data-part="trigger"], [role="combobox"]')
    trigger.click()
    await settle()
    assert.deepEqual(requests, [[true, undefined]], name)
    assert.equal(document.querySelector('[data-part="content"]'), null, `${name}: a refused opening mounts nothing`)
    refuse = false
    trigger.click()
    await settle()
    assert.ok(document.querySelector('[data-part="content"]'))
    requests.length = 0
    choice.value.requestClose('escape')
    await settle()
    assert.deepEqual(requests, [[false, 'escape']])
    assert.equal(document.querySelector('[data-part="content"]'), null)
    assert.equal(closed, 1)
    instance.unmount()
  }
  app.remove()
})

/** Mounts one overlay inside `#app` with a provided portal target and returns the element that holds its surface. */
async function surfaceHome(t, overlay, options) {
  const app = document.createElement('div')
  const layer = document.createElement('div')
  app.id = 'app'
  layer.id = 'layer'
  document.body.append(app, layer)
  const instance = createApp({ render: () => h(HostProvider, { portalTarget: '#layer' }, () => overlay.render(options)) })
  instance.mount(app)
  t.after(() => { instance.unmount(); app.remove(); layer.remove() })
  await settle()
  if (overlay.open) {
    overlay.open(app.querySelector('button'))
    await settle()
  }
  const surface = document.querySelector(`[role="${overlay.role}"]`)
  assert.ok(surface, 'the overlay is open')
  return surface.closest('#app, #layer')?.id
}

test('an inline combobox keeps its list in place', async t => {
  assert.equal(await surfaceHome(t, overlays.combobox, { inline: true }), 'app')
})

for (const [name, overlay] of Object.entries(overlays)) {
  test(`${name} renders in the portal target by default and in place with portal false`, async t => {
    await t.test('default', async t => { assert.equal(await surfaceHome(t, overlay, {}), 'layer') })
    await t.test('in place', async t => { assert.equal(await surfaceHome(t, overlay, { portal: false }), 'app') })
  })
}

import assert from 'node:assert/strict'
import test from 'node:test'
import { createTestWindow } from './happy-dom.mjs'

const browserWindow = createTestWindow({ url: 'http://localhost/' })
Object.assign(globalThis, {
  window: browserWindow,
  document: browserWindow.document,
  Node: browserWindow.Node,
  Element: browserWindow.Element,
  SVGElement: browserWindow.SVGElement,
  Event: browserWindow.Event,
  KeyboardEvent: browserWindow.KeyboardEvent,
  MutationObserver: browserWindow.MutationObserver,
})
// Browsers hide `hidden` content through their own stylesheet, which happy-dom does not apply.
const userAgentStyle = document.createElement('style')
userAgentStyle.textContent = '[hidden]:not([hidden="until-found"]) { display: none }'
document.head.append(userAgentStyle)

const { TransitionGroup, createApp, h, nextTick, shallowRef } = await import('vue')
const { TabsContent, TabsList, TabsRoot, TabsTrigger } = await import('../.verification-dist/tabs.js')

const drain = async () => { for (let turn = 0; turn < 5; turn++) await nextTick() }
// Assertions compare descriptions: a failing comparison of two happy-dom nodes formats the whole document.
const focused = () => {
  const active = document.activeElement
  if (active === null || active === document.body) return 'body'
  if (active.getAttribute('role') === 'tab') return `tab ${active.textContent}`
  if (active.hasAttribute('data-close')) return `close ${active.getAttribute('data-close')}`
  return active.id || active.tagName
}

/**
 * Closable tabs as an application builds them: a close button beside each trigger removes its tab, and closing the
 * selected tab selects its neighbour. `leaving` keeps a removed item rendered but hidden, as a leave transition does.
 */
function mountClosableTabs({ items: initial = ['a', 'b', 'c'], value: selected = 'a', leaving = false, transition = false } = {}) {
  const host = document.createElement('div'); document.body.append(host)
  const items = shallowRef(initial), value = shallowRef(selected), gone = shallowRef([])
  // A leave transition that fades an item in full view until the test ends it.
  const leaves = []
  const list = () => transition
    ? h(TransitionGroup, { css: false, onLeave: (_element, done) => { leaves.push(done) } }, () => items.value.map(id => item(id, false)))
    : [...gone.value.map(id => item(id, true)), ...items.value.map(id => item(id, false))]
  const close = (id) => {
    const index = items.value.indexOf(id)
    items.value = items.value.filter(item => item !== id)
    if (leaving) gone.value = [...gone.value, id]
    if (value.value === id) value.value = items.value[index] ?? items.value[index - 1] ?? ''
  }
  const item = (id, hidden) => h('div', { key: id, class: 'item', style: hidden ? { visibility: 'hidden' } : undefined }, [
    hidden ? h('button', { type: 'button' }, id) : h(TabsTrigger, { value: id }, () => id),
    h('button', { type: 'button', class: 'close', 'data-close': id, onClick: () => close(id) }, 'x'),
  ])
  const app = createApp({
    render: () => [
      h(TabsRoot, { items: items.value, modelValue: value.value, 'onUpdate:modelValue': next => { value.value = next } }, {
        // A leaving item keeps its place, so its focused close button is neither moved nor removed.
        default: () => h(TabsList, { label: 'Open' }, list),
      }),
      h('button', { type: 'button', id: 'outside', onClick: () => close(items.value[0]) }, 'outside'),
    ],
  })
  app.mount(host)
  const trigger = id => [...host.querySelectorAll('[role="tab"]')].find(tab => tab.textContent === id) ?? null
  const closeButton = id => host.querySelector(`[data-close="${id}"]`)
  const press = (element) => { element.focus(); element.click() }
  return { host, items, value, leaves, trigger, closeButton, press, close, dispose: () => { app.unmount(); host.remove() } }
}

/**
 * Tabs whose wrapper builds `items` and `disabledItems` afresh in each render, as a component mapping its own props
 * does. `onSelect` lets the application change its tabs when the selection changes.
 */
function mountRebuiltTabs({ controlled = true, onSelect } = {}) {
  const host = document.createElement('div'); document.body.append(host)
  const items = shallowRef(['a', 'b', 'c']), value = shallowRef('a'), renders = shallowRef(0), firstTabStates = []
  const app = createApp({
    render: () => {
      void renders.value
      return h(TabsRoot, {
        items: [...items.value], disabledItems: [],
        ...(controlled
          ? { modelValue: value.value, 'onUpdate:modelValue': next => { value.value = next; onSelect?.(next, items) } }
          : { defaultValue: 'a', 'onUpdate:modelValue': next => onSelect?.(next, items) }),
      }, {
        default: () => h(TabsList, { label: 'Open' }, () => items.value.map(id => h(TabsTrigger, { key: id, value: id }, (state) => {
          if (id === 'a') firstTabStates.push(state)
          return id
        }))),
      })
    },
  })
  app.mount(host)
  const trigger = id => [...host.querySelectorAll('[role="tab"]')].find(tab => tab.textContent === id) ?? null
  const press = (key) => {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
    document.activeElement.dispatchEvent(event)
  }
  return { items, value, renders, firstTabStates, trigger, press, dispose: () => { app.unmount(); host.remove() } }
}

for (const controlled of [true, false]) {
  test(`Tabs moves focus with the arrow keys when its wrapper passes fresh equal arrays (${controlled ? 'controlled' : 'uncontrolled'})`, async () => {
    const tabs = mountRebuiltTabs({ controlled })
    try {
      await drain()
      tabs.trigger('a').focus(); await drain()
      // The wrapper renders again in the update the key press starts, before focus moves.
      tabs.press('ArrowRight'); tabs.renders.value += 1; await drain()
      assert.equal(focused(), 'tab b')
      assert.equal(tabs.trigger('b').getAttribute('tabindex'), '0')
      assert.equal(tabs.trigger('b').getAttribute('aria-selected'), 'true')
    } finally { tabs.dispose() }
  })
}

test('Tabs keeps its collection and controller when its wrapper renders again with equal arrays', async () => {
  const tabs = mountRebuiltTabs()
  try {
    await drain()
    const before = tabs.firstTabStates.length, state = tabs.firstTabStates.at(-1)
    tabs.renders.value += 1; await drain()
    assert.ok(tabs.firstTabStates.length > before, 'the wrapper renders the tabs again')
    // A tab's state is derived from the collection the controller is built from, so a new collection gives a new object.
    assert.equal(tabs.firstTabStates.at(-1) === state, true)

    tabs.items.value = ['a', 'b', 'c', 'd']; await drain()
    assert.equal(tabs.firstTabStates.at(-1) === state, false)
    assert.equal(tabs.firstTabStates.at(-1).count, 4)
    assert.equal(tabs.trigger('d').getAttribute('tabindex'), '-1')
  } finally { tabs.dispose() }
})

test('Tabs completes a keyboard move when the selection it makes changes the tabs', async () => {
  // Selecting a tab opens another after it, as a tab that reveals its next step does.
  const tabs = mountRebuiltTabs({ onSelect: (next, items) => { items.value = [...items.value, `${next}+`] } })
  try {
    await drain()
    tabs.trigger('a').focus(); await drain()
    tabs.press('ArrowRight'); await drain()
    assert.deepEqual(tabs.items.value, ['a', 'b', 'c', 'b+'])
    assert.equal(tabs.value.value, 'b')
    assert.equal(focused(), 'tab b')
  } finally { tabs.dispose() }
})

test('Tabs moves focus to the newly selected tab when the close button of the selected tab removes it', async () => {
  const tabs = mountClosableTabs()
  try {
    await drain()
    tabs.press(tabs.closeButton('a')); await drain()
    assert.deepEqual(tabs.items.value, ['b', 'c'])
    assert.equal(tabs.value.value, 'b')
    assert.equal(focused(), 'tab b')
    assert.equal(tabs.trigger('b').getAttribute('tabindex'), '0')
  } finally { tabs.dispose() }
})

test('Tabs moves focus to its neighbour when the focused trigger itself is removed', async () => {
  const tabs = mountClosableTabs({ value: 'c' })
  try {
    await drain()
    tabs.trigger('c').focus(); await drain()
    assert.equal(focused(), 'tab c')
    tabs.close('c'); await drain()
    assert.equal(tabs.value.value, 'b')
    assert.equal(focused(), 'tab b')
  } finally { tabs.dispose() }
})

test('Tabs keeps the selected tab and gives it focus when the close button of another tab removes that tab', async () => {
  const tabs = mountClosableTabs()
  try {
    await drain()
    tabs.press(tabs.closeButton('b')); await drain()
    assert.deepEqual(tabs.items.value, ['a', 'c'])
    assert.equal(tabs.value.value, 'a')
    assert.equal(focused(), 'tab a')
  } finally { tabs.dispose() }
})

test('Tabs recovers focus from a removed item that stays rendered but hidden while it leaves', async () => {
  const tabs = mountClosableTabs({ leaving: true })
  try {
    await drain()
    const button = tabs.closeButton('a')
    tabs.press(button); await drain()
    assert.equal(button.isConnected, true)
    assert.equal(button.checkVisibility({ visibilityProperty: true }), false)
    assert.equal(focused(), 'tab b')
  } finally { tabs.dispose() }
})

test('Tabs recovers focus from a removed item that fades out in full view', async () => {
  const tabs = mountClosableTabs({ transition: true })
  try {
    await drain()
    const button = tabs.closeButton('a')
    tabs.press(button); await drain()
    // The item is still rendered and visible while it leaves, and nothing has taken focus from it yet.
    assert.equal(tabs.leaves.length, 1)
    assert.equal(button.isConnected, true)
    assert.equal(button.checkVisibility({ visibilityProperty: true }), true)
    assert.equal(focused(), 'tab b')
    tabs.leaves[0](); await drain()
    assert.equal(button.isConnected, false)
    assert.equal(focused(), 'tab b')
  } finally { tabs.dispose() }

  const surviving = mountClosableTabs({ transition: true })
  try {
    await drain()
    surviving.closeButton('c').focus(); surviving.close('b'); await drain()
    assert.equal(surviving.leaves.length, 1)
    assert.equal(focused(), 'close c')
  } finally { surviving.dispose() }
})

/**
 * Tabs whose panels hold a field and a button that moves to the next tab, as a step of a form does. `panel` adds props
 * to every panel, `inner` nests a second tabs instance in the first panel, and a button outside the panels selects too.
 */
function mountPanelTabs({ panel = {}, inner = false } = {}) {
  const host = document.createElement('div'); document.body.append(host)
  const ids = ['a', 'b', 'c'], value = shallowRef('a'), innerValue = shallowRef('x')
  const tabs = (prefix, list, model, content) => h(TabsRoot, {
    items: list, modelValue: model.value, 'onUpdate:modelValue': next => { model.value = next },
  }, {
    default: () => [
      h(TabsList, { label: prefix }, () => list.map(id => h(TabsTrigger, { key: id, value: id }, () => `${prefix}:${id}`))),
      ...list.map(id => h(TabsContent, { key: id, value: id, ...panel }, () => content(id))),
    ],
  })
  const app = createApp({
    render: () => [
      tabs('outer', ids, value, (id) => [
        h('input', { id: `field-${id}` }),
        h('button', { type: 'button', id: `next-${id}`, onClick: () => { value.value = ids[ids.indexOf(id) + 1] ?? id } }, 'next'),
        ...(inner && id === 'a' ? [tabs('inner', ['x', 'y'], innerValue, (innerID) => h('input', { id: `inner-field-${innerID}` }))] : []),
      ]),
      h('button', { type: 'button', id: 'outside', onClick: () => { value.value = 'b' } }, 'outside'),
    ],
  })
  app.mount(host)
  const element = id => host.querySelector(`#${id}`)
  return { value, innerValue, element, dispose: () => { app.unmount(); host.remove() } }
}

test('Tabs gives focus to the selected tab when a selection hides the panel that held it', async () => {
  const tabs = mountPanelTabs()
  try {
    await drain()
    const button = tabs.element('next-a')
    button.focus(); button.click(); await drain()
    assert.equal(tabs.value.value, 'b')
    assert.equal(button.hidden || button.closest('[hidden]') !== null, true)
    assert.equal(focused(), 'tab outer:b')

    // A selection that arrives from the application while a field in the shown panel is focused.
    tabs.element('field-b').focus(); tabs.value.value = 'c'; await drain()
    assert.equal(focused(), 'tab outer:c')
  } finally { tabs.dispose() }
})

test('Tabs leaves focus on a control that stays visible after the selection changes', async () => {
  // The control that selects is outside every panel.
  const outside = mountPanelTabs()
  try {
    await drain()
    const button = outside.element('outside')
    button.focus(); button.click(); await drain()
    assert.equal(outside.value.value, 'b')
    assert.equal(focused(), 'outside')
  } finally { outside.dispose() }

  // The application keeps an unselected panel on screen.
  const shown = mountPanelTabs({ panel: { style: { display: 'block' } } })
  try {
    await drain()
    const field = shown.element('field-a')
    field.focus(); shown.value.value = 'b'; await drain()
    assert.equal(field.checkVisibility({ visibilityProperty: true }), true)
    assert.equal(focused(), 'field-a')
  } finally { shown.dispose() }
})

test('Tabs gives focus to the selected tab when the panel that held it stays mounted but inert', async () => {
  const tabs = mountPanelTabs({ panel: { forcePresent: true } })
  try {
    await drain()
    const field = tabs.element('field-a')
    field.focus(); tabs.value.value = 'b'; await drain()
    assert.equal(field.closest('[inert]') !== null, true)
    assert.equal(focused(), 'tab outer:b')
  } finally { tabs.dispose() }
})

test('Tabs nested in a panel recover their own focus and leave the outer tabs alone', async () => {
  const tabs = mountPanelTabs({ inner: true })
  try {
    await drain()
    tabs.element('inner-field-x').focus(); tabs.innerValue.value = 'y'; await drain()
    assert.equal(tabs.value.value, 'a')
    assert.equal(focused(), 'tab inner:y')

    // The outer selection hides the panel holding the inner tabs, so the outer tab receives focus.
    tabs.element('inner-field-y').focus(); tabs.value.value = 'b'; await drain()
    assert.equal(tabs.innerValue.value, 'y')
    assert.equal(focused(), 'tab outer:b')
  } finally { tabs.dispose() }
})

test('Tabs leaves focus alone when it was outside the tabs or no tab remains', async () => {
  const outside = mountClosableTabs()
  try {
    await drain()
    const button = outside.host.querySelector('#outside')
    outside.press(button); await drain()
    assert.deepEqual(outside.items.value, ['b', 'c'])
    assert.equal(focused(), 'outside')
  } finally { outside.dispose() }

  const last = mountClosableTabs({ items: ['a'] })
  try {
    await drain()
    last.press(last.closeButton('a')); await drain()
    assert.deepEqual(last.items.value, [])
    assert.equal(last.value.value, '')
    assert.equal(focused(), 'body')
  } finally { last.dispose() }
})

test('Tabs keeps focus on a close button that stays when another tab is removed', async () => {
  const tabs = mountClosableTabs()
  try {
    await drain()
    tabs.closeButton('c').focus(); tabs.close('b'); await drain()
    assert.equal(focused(), 'close c')
  } finally { tabs.dispose() }
})

test('Tabs leaves Escape to its surroundings and keeps the selected tab', async () => {
  const host = document.createElement('div'); document.body.append(host)
  const app = createApp({ render: () => h(TabsRoot, { items: ['a', 'b'], defaultValue: 'a' }, {
    default: () => h(TabsList, { label: 'Open' }, () => ['a', 'b'].map(value => h(TabsTrigger, { value }, () => value))),
  }) })
  app.mount(host); await drain()
  const tab = host.querySelector('[role="tab"]')
  const event = new browserWindow.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
  tab.dispatchEvent(event); await drain()
  assert.equal(event.defaultPrevented, false)
  assert.equal(tab.getAttribute('aria-selected'), 'true')
  app.unmount(); host.remove()
})

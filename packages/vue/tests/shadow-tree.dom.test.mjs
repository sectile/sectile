import assert from 'node:assert/strict'
import test from 'node:test'
import { createTestWindow } from './happy-dom.mjs'

const browserWindow = createTestWindow({ url: 'http://localhost/' })
Object.assign(globalThis, {
  window: browserWindow,
  document: browserWindow.document,
  Document: browserWindow.Document,
  ShadowRoot: browserWindow.ShadowRoot,
  Node: browserWindow.Node,
  Element: browserWindow.Element,
  HTMLElement: browserWindow.HTMLElement,
  HTMLButtonElement: browserWindow.HTMLButtonElement,
  HTMLInputElement: browserWindow.HTMLInputElement,
  HTMLTextAreaElement: browserWindow.HTMLTextAreaElement,
  getComputedStyle: browserWindow.getComputedStyle.bind(browserWindow),
  SVGElement: browserWindow.SVGElement,
  Event: browserWindow.Event,
  KeyboardEvent: browserWindow.KeyboardEvent,
  MutationObserver: browserWindow.MutationObserver,
})

const { createApp, h, nextTick, shallowRef } = await import('vue')
const { ListboxItem, ListboxRoot } = await import('../.verification-dist/listbox.js')
const { MenuButtonContent, MenuButtonList, MenuButtonRoot, MenuButtonTrigger, MenuItem } = await import('../.verification-dist/menu.js')
const { SpinButtonIncrement, SpinButtonInput, SpinButtonRoot } = await import('../.verification-dist/spin-button.js')
const { TabsContent, TabsList, TabsRoot, TabsTrigger } = await import('../.verification-dist/tabs.js')
const { TextField } = await import('../.verification-dist/text.js')

const settle = async () => { for (let turn = 0; turn < 5; turn++) await nextTick() }

/** The same part in a document and in an open shadow tree: `focused` names the focused element of the tree it is in. */
async function places(render, run) {
  for (const place of ['document', 'shadow tree']) {
    const holder = document.body.appendChild(document.createElement('div'))
    const tree = place === 'document' ? holder : holder.attachShadow({ mode: 'open' })
    // Browsers hide `hidden` content through their own stylesheet, which happy-dom does not apply.
    tree.appendChild(document.createElement('style')).textContent = '[hidden]:not([hidden="until-found"]) { display: none }'
    const root = tree.appendChild(document.createElement('div'))
    const app = createApp({ render })
    app.mount(root)
    await settle()
    const focused = () => {
      const active = root.getRootNode().activeElement
      return active === null || active === document.body ? 'nothing' : active.textContent || active.id
    }
    try { await run({ root, place, focused }) } finally { app.unmount(); holder.remove() }
  }
}

test('Tabs: a tab closed from inside it gives the focus to the tab that takes its place', async () => {
  const tabs = shallowRef(['One', 'Two'])
  const value = shallowRef('Two')
  await places(() => h(TabsRoot, { items: tabs.value, modelValue: value.value, 'onUpdate:modelValue': next => { value.value = next } }, () => [
    h(TabsList, null, () => tabs.value.map(tab => h(TabsTrigger, { key: tab, value: tab }, () => tab))),
    ...tabs.value.map(tab => h(TabsContent, { key: tab, value: tab }, () => h('button', { id: `in-${tab}` }))),
  ]), async ({ root, place, focused }) => {
    tabs.value = ['One', 'Two']; value.value = 'Two'; await settle()
    root.querySelector('#in-Two').focus()
    value.value = 'One'; await settle()
    assert.equal(focused(), 'One', `${place}: a hidden panel keeps no focus`)
    value.value = 'Two'; await settle()
    ;[...root.querySelectorAll('[role="tab"]')].at(-1).focus()
    tabs.value = ['One']; value.value = 'One'; await settle()
    assert.equal(focused(), 'One', `${place}: a removed tab`)
  })
})

test('SpinButton: the step that reaches the bound gives the focus to the value', async () => {
  await places(() => h(SpinButtonRoot, { min: 0, max: 1, defaultValue: 0 }, () => [h(SpinButtonInput, { id: 'input' }), h(SpinButtonIncrement, { id: 'more' })]), async ({ root, place, focused }) => {
    const more = root.querySelector('#more')
    more.focus(); more.click(); await settle()
    assert.deepEqual([more.disabled, focused()], [true, 'input'], place)
  })
})

test('Listbox: a new active option is brought into view', async () => {
  const items = ['a', 'b']
  await places(() => h(ListboxRoot, { items }, () => items.map(id => h(ListboxItem, { value: id }, () => id))), async ({ root, place }) => {
    const shown = []
    for (const option of root.querySelectorAll('[role="option"]')) option.scrollIntoView = () => { shown.push(option.textContent) }
    const list = root.querySelector('[role="listbox"]')
    list.focus(); await settle(); shown.length = 0
    list.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true, composed: true, cancelable: true })); await settle()
    assert.deepEqual(shown, ['b'], place)
  })
})

test('TextField: a rendering that replaces the focused element keeps the focus', async () => {
  const multiline = shallowRef(false)
  await places(() => h(TextField, { id: 'field', multiline: multiline.value }), async ({ root, place, focused }) => {
    const before = root.querySelector('#field')
    before.focus()
    multiline.value = !multiline.value; await settle()
    assert.deepEqual([root.querySelector('#field').tagName === before.tagName, focused()], [false, 'field'], place)
  })
})

test('MenuButton: a press with a pointer leaves the focus on the trigger, where the menu keys start', async () => {
  for (const unmountOnExit of [false, true]) await places(() => h(MenuButtonRoot, { items: [{ id: 'a', parentID: null }], unmountOnExit }, () => [
    h(MenuButtonTrigger, null, () => 'trigger'), h(MenuButtonContent, null, () => h(MenuButtonList, null, () => h(MenuItem, { value: 'a' }, () => 'a'))),
  ]), async ({ root, place, focused }) => {
    root.querySelector('button').dispatchEvent(new browserWindow.MouseEvent('click', { bubbles: true, composed: true, cancelable: true, detail: 1 }))
    await settle()
    assert.equal(focused(), 'trigger', place)
  })
})

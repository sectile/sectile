import assert from 'node:assert/strict'
import test from 'node:test'
import { createTabs, toTabsEvent } from '../.verification-dist/tabs.js'
import { createRadioGroup, toRadioGroupEvent } from '../.verification-dist/radio-group.js'
import { createToolbar, toToolbarEvent } from '../.verification-dist/toolbar.js'

test('DOM tabs keep manual focus separate and activate direct clicks', () => {
  const root = new FakeElement()
  const activations = []
  const tabs = createTabs({
    root, items: ['one', 'two'], defaultValue: 'one', defaultHighlightedValue: 'one',
    onActivate: (id) => activations.push(id),
  })
  const second = new FakeElement()
  tabs.setItemAttributes(second, { id: 'two', panelID: 'panel-two' })
  root.emit('keydown', keyboardEvent('ArrowRight'))
  assert.equal(tabs.getSnapshot().state.cursor.current, 'two')
  assert.deepEqual(tabs.getSnapshot().state.selection.selected, ['one'])
  root.emit('click', { target: second })
  assert.deepEqual(tabs.getSnapshot().state.selection.selected, ['two'])
  assert.deepEqual(activations, ['two'])
  assert.equal(second.attributes.get('role'), 'tab')
  tabs.disconnect()
})

test('DOM radio movement checks while toolbar movement stays cursor-only', () => {
  const radioRoot = new FakeElement()
  const radio = createRadioGroup({
    root: radioRoot, items: ['a', 'b'], defaultValue: 'a', defaultHighlightedValue: 'a',
  })
  radioRoot.emit('keydown', keyboardEvent('ArrowDown'))
  assert.deepEqual(radio.getSnapshot().state.selection.selected, ['b'])

  const toolbarRoot = new FakeElement()
  const invoked = []
  const toolbar = createToolbar({
    root: toolbarRoot, items: ['bold', 'italic'], defaultHighlightedValue: 'bold',
    onInvoke: (id) => invoked.push(id),
  })
  const italic = new FakeElement()
  toolbar.setItemAttributes(italic, 'italic')
  toolbarRoot.emit('click', { target: italic })
  assert.equal(toolbar.getSnapshot().state.cursor.current, 'italic')
  assert.deepEqual(invoked, ['italic'])
})

test('DOM linear controls expose orientation-aware semantic key maps', () => {
  assert.equal(toTabsEvent({ key: 'ArrowRight' }), 'next')
  assert.equal(toTabsEvent({ key: 'ArrowDown' }, 'vertical'), 'next')
  assert.equal(toRadioGroupEvent({ key: ' ' }), 'check')
  assert.equal(toToolbarEvent({ key: 'Enter' }), 'invoke')
  assert.equal(toToolbarEvent({ key: 'ArrowDown' }), null)
  assert.equal(toTabsEvent({ key: 'ArrowRight' }, 'horizontal', 'rtl'), 'previous')
  assert.deepEqual(['ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft'].map((key) => toRadioGroupEvent({ key })), ['next', 'next', 'previous', 'previous'])
  assert.deepEqual(['ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft'].map((key) => toRadioGroupEvent({ key }, 'rtl')), ['next', 'previous', 'previous', 'next'])
  assert.equal(toToolbarEvent({ key: 'ArrowRight' }, 'horizontal', 'rtl'), 'previous')
})

test('DOM horizontal controls expose and follow RTL direction', () => {
  const tabsRoot = new FakeElement()
  const tabs = createTabs({
    root: tabsRoot,
    items: ['one', 'two'],
    defaultHighlightedValue: 'two',
    direction: 'rtl',
  })
  tabsRoot.emit('keydown', keyboardEvent('ArrowRight'))
  assert.equal(tabs.getSnapshot().state.cursor.current, 'one')
  assert.equal(tabsRoot.attributes.get('dir'), 'rtl')

  const toolbarRoot = new FakeElement()
  const toolbar = createToolbar({
    root: toolbarRoot,
    items: ['one', 'two'],
    defaultHighlightedValue: 'two',
    direction: 'rtl',
  })
  toolbarRoot.emit('keydown', keyboardEvent('ArrowRight'))
  assert.equal(toolbar.getSnapshot().state.cursor.current, 'one')
  assert.equal(toolbarRoot.attributes.get('dir'), 'rtl')
})

test('DOM linear controls derive eligibility and ARIA from disabledItems', () => {
  const tabsRoot = new FakeElement()
  const tabs = createTabs({
    root: tabsRoot, items: ['one', 'disabled', 'three'], disabledItems: ['disabled'],
    defaultHighlightedValue: 'one',
  })
  const disabledTab = new FakeElement()
  tabs.setItemAttributes(disabledTab, { id: 'disabled' })
  assert.equal(disabledTab.attributes.get('aria-disabled'), 'true')
  tabsRoot.emit('keydown', keyboardEvent('ArrowRight'))
  assert.equal(tabs.getSnapshot().state.cursor.current, 'three')

  const radioRoot = new FakeElement()
  const radio = createRadioGroup({
    root: radioRoot, items: ['a', 'b', 'c'], disabledItems: ['b'],
    defaultValue: 'a', defaultHighlightedValue: 'a',
  })
  radioRoot.emit('keydown', keyboardEvent('ArrowDown'))
  assert.equal(radio.getSnapshot().state.cursor.current, 'c')

  const toolbarRoot = new FakeElement()
  const toolbar = createToolbar({
    root: toolbarRoot, items: ['bold', 'disabled', 'italic'], disabledItems: ['disabled'],
    defaultHighlightedValue: 'bold',
  })
  toolbarRoot.emit('keydown', keyboardEvent('ArrowRight'))
  assert.equal(toolbar.getSnapshot().state.cursor.current, 'italic')
})

test('DOM radio group removes globally disabled controls from native interaction', () => {
  const root = new FakeElement()
  const radio = createRadioGroup({
    root,
    items: ['a', 'b'],
    defaultValue: 'a',
    defaultHighlightedValue: 'a',
    disabled: true,
  })
  const item = new FakeElement()

  radio.setItemAttributes(item, 'a')

  assert.equal(root.attributes.get('aria-disabled'), 'true')
  assert.equal(item.attributes.get('aria-disabled'), 'true')
  assert.equal(item.tabIndex, -1)
  assert.equal(item.disabled, true)
  radio.disconnect()
})

function keyboardEvent(key) {
  return { key, altKey: false, ctrlKey: false, metaKey: false, preventDefault() {} }
}

class FakeElement {
  attributes = new Map()
  dataset = {}
  listeners = new Map()
  tabIndex = -1
  hidden = false
  disabled = false

  addEventListener(type, listener) {
    const listeners = this.listeners.get(type) ?? new Set()
    listeners.add(listener)
    this.listeners.set(type, listeners)
  }

  removeEventListener(type, listener) { this.listeners.get(type)?.delete(listener) }
  emit(type, event = {}) { for (const listener of this.listeners.get(type) ?? []) listener(event) }
  setAttribute(name, value) { this.attributes.set(name, value) }
  removeAttribute(name) { this.attributes.delete(name) }
  querySelectorAll() { return [] }
  focus() {}
}

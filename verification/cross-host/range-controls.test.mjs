import assert from 'node:assert/strict'
import test from 'node:test'
import { createMultiThumbSlider as createDOMMultiThumbSlider } from '@sectile/dom/multi-thumb-slider'
import { createSpinButton as createDOMSpinButton } from '@sectile/dom/spin-button'
import { createNumberField as createDOMNumberField } from '@sectile/dom/number-field'
import { createQuantityField as createDOMQuantityField } from '@sectile/dom/quantity-field'
import { createWindowSplitter as createDOMWindowSplitter } from '@sectile/dom/window-splitter'
import { createMultiThumbSlider as createTerminalMultiThumbSlider } from '@sectile/terminal/multi-thumb-slider'
import { createSpinButton as createTerminalSpinButton } from '@sectile/terminal/spin-button'
import { createNumberField as createTerminalNumberField } from '@sectile/terminal/number-field'
import { createQuantityField as createTerminalQuantityField } from '@sectile/terminal/quantity-field'
import { createCalculatorExpression } from '@sectile/core/number-field'
import { createMetricUnitSystem, createStandardUnitRegistry } from '@sectile/core/units'
import { createWindowSplitter as createTerminalWindowSplitter } from '@sectile/terminal/window-splitter'

test('DOM and terminal multi-thumb sliders preserve constrained and crossing traces', () => {
  for (const policies of [{ minGap: 2 }, { allowCross: true }]) {
    const options = { thumbs: ['low', 'high'], min: '-1', max: '4', step: '0.5', defaultValues: ['0', '3'], policies }
    const DOM = createDOMMultiThumbSlider({ ...options, root: new FakeElement() })
    const terminal = createTerminalMultiThumbSlider(options)
    assertSemanticTrace(DOM, terminal, ['increment', 'end', 'next-thumb', 'decrement', { type: 'set-tick', id: 'low', tick: 7 }])
    // Two steps of 0.5 keep the thumbs apart: the low one stops at 2, and leaves the high one no step down from 3.
    assert.deepEqual(DOM.getSnapshot().state.values, policies.allowCross ? ['2.5', '2.5'] : ['2', '3'])
  }
})

test('DOM and terminal spin buttons preserve decimal values, drafts, and controlled sync', () => {
  const options = { min: '-1', max: '2', step: '0.5', value: '0', draft: null }
  const DOM = createDOMSpinButton({ ...options, input: new FakeInput() })
  const terminal = createTerminalSpinButton(options)
  assertSemanticTrace(DOM, terminal, [
    { type: 'input', text: '1.5' },
    'commit',
    { type: 'input', text: 'bad' },
    'cancel',
    'increment',
  ])
  assert.deepEqual(DOM.syncControlledValues({ value: '1.5', draft: '0.5' }), terminal.syncControlledValues({ value: '1.5', draft: '0.5' }))
  assert.deepEqual(observe(DOM.getSnapshot()), observe(terminal.getSnapshot()))
  assert.equal(terminal.getText(), '0.5')
})

test('DOM and terminal number fields preserve exact expression traces', () => {
  const options = { defaultValue: '50', policies: { evaluator: createCalculatorExpression() } }
  const DOM = createDOMNumberField({ ...options, input: new FakeInput() })
  const terminal = createTerminalNumberField(options)
  assertSemanticTrace(DOM, terminal, [
    replaceText(2, '50-20%'),
    'commit',
    replaceText(2, '2^3^2'),
    'commit',
    replaceText(3, '1/0'),
    'cancel',
  ])
  assert.equal(DOM.getValue(), '512')
  assert.equal(DOM.getText(), terminal.getText())
})

test('DOM and terminal quantity fields preserve canonical values across display units', () => {
  const registry = createStandardUnitRegistry()
  const unitSystem = createMetricUnitSystem(registry)
  const options = {
    policies: { registry, unitSystem, canonicalUnit: 'metre', evaluator: createCalculatorExpression() },
    defaultQuantity: { value: '1', unit: 'metre' },
    defaultDisplayUnit: 'centimetre',
  }
  const DOM = createDOMQuantityField({ ...options, input: new FakeInput() })
  const terminal = createTerminalQuantityField(options)
  assertSemanticTrace(DOM, terminal, [
    replaceText(3, '250.5'),
    'commit',
    { type: 'set-display-unit', unit: 'inch' },
  ])
  assertSemanticTrace(DOM, terminal, [
    replaceText(DOM.getText().length, '100-20% cm'),
    'commit',
    { type: 'set-display-unit', unit: 'metre' },
  ])
  assert.deepEqual(DOM.getQuantity(), { value: '0.8', unit: 'metre' })
  assert.equal(DOM.getText(), terminal.getText())
})

test('DOM and terminal window splitters preserve range traces', () => {
  const root = new FakeElement(), options = { min: '0', max: '100', step: '1', defaultValue: '50', page: 10, orientation: 'vertical' }
  const DOM = createDOMWindowSplitter({ ...options, root, track: new FakeElement() })
  const terminal = createTerminalWindowSplitter(options)
  // The first area is above the line, so it grows on the way down.
  for (const [key, terminalKey, value] of [
    ['ArrowDown', 'down', '51'], ['ArrowUp', 'up', '50'], ['PageDown', 'page-down', '60'], ['PageUp', 'page-up', '50'],
    ['End', 'end', '100'], ['Home', 'home', '0'],
  ]) {
    root.press(key)
    terminal.handleKeyboardInput({ key: terminalKey })
    assert.equal(DOM.getSnapshot().state.value, value, key)
    assert.deepEqual(observe(DOM.getSnapshot()), observe(terminal.getSnapshot()))
  }
})

function assertSemanticTrace(DOM, terminal, events) {
  assert.deepEqual(observe(DOM.getSnapshot()), observe(terminal.getSnapshot()))
  for (const event of events) {
    DOM.handleEvent(event)
    terminal.handleEvent(event)
    assert.deepEqual(observe(DOM.getSnapshot()), observe(terminal.getSnapshot()))
  }
}

function observe(snapshot) { return JSON.parse(JSON.stringify(snapshot)) }

function replaceText(previousLength, text) {
  return {
    type: 'text',
    event: {
      type: 'replace',
      startCodeUnitOffset: 0,
      endCodeUnitOffset: previousLength,
      text,
      selection: { anchorCodeUnitOffset: text.length, focusCodeUnitOffset: text.length },
    },
  }
}

class FakeElement {
  attributes = new Map()
  dataset = {}
  listeners = new Map()
  tabIndex = -1
  addEventListener(type, listener) { const listeners = this.listeners.get(type) ?? new Set(); listeners.add(listener); this.listeners.set(type, listeners) }
  removeEventListener(type, listener) { this.listeners.get(type)?.delete(listener) }
  press(key) { for (const listener of this.listeners.get('keydown') ?? []) listener({ key, preventDefault() {} }) }
  getAttribute(name) { return this.attributes.get(name) ?? null }
  setAttribute(name, value) { this.attributes.set(name, value) }
  removeAttribute(name) { this.attributes.delete(name) }
  querySelectorAll() { return [] }
  getBoundingClientRect() { return { left: 0, width: 100, top: 0, bottom: 100, height: 100 } }
  setPointerCapture() {}
  releasePointerCapture() {}
  focus() {}
}

class FakeInput extends FakeElement {
  value = ''; type = ''; inputMode = ''; disabled = false; readOnly = false; required = false
  selectionStart = 0; selectionEnd = 0; selectionDirection = 'none'
  setSelectionRange(start, end, direction = 'none') { this.selectionStart = start; this.selectionEnd = end; this.selectionDirection = direction }
}

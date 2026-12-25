import assert from 'node:assert/strict'
import test from 'node:test'
import { unwrap } from '@sectile/core/result'
import { createSliderController as createDOMSliderController } from '@sectile/dom/slider'
import { createSlider as createTerminalSlider } from '@sectile/terminal/slider'

const INPUTS = [
  [{ key: 'ArrowRight' }, { key: 'right' }],
  [{ key: 'ArrowLeft' }, { key: 'left' }],
  [{ key: 'ArrowUp' }, { key: 'up' }],
  [{ key: 'ArrowDown' }, { key: 'down' }],
  [{ key: 'PageUp' }, { key: 'page-up' }],
  [{ key: 'PageDown' }, { key: 'page-down' }],
  [{ key: 'Home' }, { key: 'home' }],
  [{ key: 'End' }, { key: 'end' }],
]

test('DOM and terminal sliders take each key alike', () => {
  const options = { min: '-1', max: '1', step: '0.25', defaultValue: '-0.25', page: 3 }
  const DOM = unwrap(createDOMSliderController(options)), terminal = createTerminalSlider(options)
  const values = INPUTS.map((inputs) => press(DOM, terminal, inputs))
  assert.deepEqual(values, ['0', '-0.25', '0', '-0.25', '0.5', '-0.25', '-1', '1'])
})

test('DOM and terminal sliders remain equivalent across 10,000 keys', () => {
  const rng = random(0x51de), options = { min: '0', max: '100', step: '1', defaultValue: '50', page: 7 }
  const DOM = unwrap(createDOMSliderController(options)), terminal = createTerminalSlider(options)
  for (let index = 0; index < 10_000; index += 1) press(DOM, terminal, INPUTS[rng.int(INPUTS.length)])
})

function press(DOM, terminal, [DOMInput, terminalInput]) {
  assert.equal(DOM.handleKeyboardInput(DOMInput).ok, terminal.handleKeyboardInput(terminalInput))
  assert.deepEqual(DOM.getSnapshot(), terminal.getSnapshot())
  return DOM.getSnapshot().state.value
}

function random(seed) {
  let state = seed >>> 0
  return {
    int(maximumExclusive) {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0
      return Math.floor((state / 0x100000000) * maximumExclusive)
    },
  }
}

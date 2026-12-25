import assert from 'node:assert/strict'
import test from 'node:test'
import { unwrap } from '@sectile/core/result'
import { createMultiThumbSlider } from '../.verification-dist/multi-thumb-slider.js'
import { createSlider, tryCreateSlider } from '../.verification-dist/slider.js'
import { createWindowSplitter } from '../.verification-dist/window-splitter.js'

const percent = { min: '0', max: '100', step: '1' }
const KEYS = ['right', 'left', 'up', 'down', 'page-up', 'page-down', 'home', 'end']

test('the keys of a terminal move a slider, and those that it has no use for are left', () => {
  let updates = 0
  const slider = createSlider({ ...percent, defaultValue: '50', onUpdate: () => { updates += 1 } })
  assert.deepEqual(KEYS.map((key) => {
    assert.equal(slider.handleKeyboardInput({ key }), true)
    return slider.state.value
  }), ['51', '50', '51', '50', '60', '50', '0', '100'])
  assert.equal(updates, 8)
  for (const input of [{ key: 'enter' }, { key: 'left', ctrlKey: true }, { key: 'left', altKey: true }]) {
    assert.equal(slider.handleKeyboardInput(input), false)
  }
  assert.equal(slider.state.value, '100')
  assert.equal(tryCreateSlider({ min: '1', max: '0', step: '1' }).error.code, 'inverted-bounds')
})

test('the owner of a value and of the bounds keeps the last word in a terminal', () => {
  const changes = [], slider = createSlider({ ...percent, value: '50', onValueChange: (change) => changes.push(change) })
  slider.handleKeyboardInput({ key: 'right' })
  assert.deepEqual([slider.state.value, changes.splice(0)], ['50', [{ value: '51', previousValue: '50' }]])
  unwrap(slider.syncControlledValues({ value: '51' }))
  unwrap(slider.configure({ min: '0', max: '10', step: '5', disabled: true }, { value: '51' }))
  assert.deepEqual([slider.state.value, slider.range.upper, changes], ['10', '10', [{ value: '10', previousValue: '51' }]])
  assert.equal(slider.handleKeyboardInput({ key: 'left' }), false)
  assert.equal(createSlider(percent).syncControlledValues({ value: '1' }).error.code, 'controlled-shape-mismatch')
})

test('the keys of a terminal move the line of a splitter the way that they point', () => {
  const splitter = createWindowSplitter({ ...percent, defaultValue: '50', orientation: 'vertical' })
  const walk = () => KEYS.map((key) => { splitter.handleKeyboardInput({ key }); return splitter.state.value })
  assert.deepEqual(walk(), ['51', '50', '49', '50', '40', '50', '0', '100'])
  unwrap(splitter.configure(percent))
  assert.deepEqual(walk().slice(0, 6), ['100', '99', '100', '99', '100', '90'])
  // A configuration that is refused leaves the keys as they were.
  assert.equal(splitter.configure({ ...percent, step: '0', orientation: 'vertical' }).ok, false)
  splitter.handleKeyboardInput({ key: 'up' })
  assert.equal(splitter.state.value, '100')
})

test('Tab goes from thumb to thumb and then on to what follows the slider', () => {
  const slider = createMultiThumbSlider({ thumbs: ['low', 'high'], min: '0', max: '10', step: '1', defaultValues: ['2', '8'], policies: { minGap: 2 } })
  const press = (key, init) => [slider.handleKeyboardInput({ key, ...init }), slider.state.cursor.current, slider.state.values]
  assert.deepEqual(press('end'), [true, 'low', ['6', '8']])
  assert.deepEqual(press('tab'), [true, 'high', ['6', '8']])
  assert.deepEqual(slider.getThumbBounds('high'), { index: 1, tick: 8, lowerTick: 8, upperTick: 10 })
  assert.deepEqual(press('right'), [true, 'high', ['6', '9']])
  assert.deepEqual(press('tab'), [false, 'high', ['6', '9']])
  assert.deepEqual(press('tab', { shiftKey: true }), [true, 'low', ['6', '9']])
  assert.deepEqual(press('tab', { shiftKey: true }), [false, 'low', ['6', '9']])
  assert.deepEqual(press('page-up'), [false, 'low', ['6', '9']])
  unwrap(slider.configure({ thumbs: ['low', 'mid', 'high'], min: '0', max: '10', step: '1' }))
  assert.deepEqual([press('tab')[1], press('tab')[1], press('tab')[0]], ['mid', 'high', false])
})

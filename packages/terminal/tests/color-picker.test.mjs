import assert from 'node:assert/strict'
import test from 'node:test'
import { createColorPicker, tryCreateColorPicker } from '../.verification-dist/color-picker.js'

const press = (picker, ...keys) => keys.map((key) => picker.handleKeyboardInput(typeof key === 'string' ? { key } : key))

test('terminal color picker edits text and commits one exact color', () => {
  const picker = createColorPicker({ defaultValue: '#336699' })
  assert.deepEqual([picker.handleTextInput('rgb(255, 0, 128)'), picker.getText()], [true, 'rgb(255, 0, 128)'])
  assert.deepEqual(press(picker, 'enter'), [true])
  assert.deepEqual([picker.getSnapshot().state.value, picker.getText()], [{ red: 255, green: 0, blue: 128, alpha: 255 }, '#ff0080'])
  picker.handleTextInput('#ff')
  assert.deepEqual([press(picker, 'enter'), picker.getText()], [[false], '#ff'])
  // Escape gives up the text. After that it belongs to what is around the color picker.
  assert.deepEqual([press(picker, 'escape', 'escape'), picker.getText()], [[true, false], '#ff0080'])
})

test('terminal color picker traverses and adjusts the channels that it has', () => {
  const picker = createColorPicker({ defaultValue: '#000000', channelStep: 16 }), channel = () => picker.getSnapshot().state.channel
  press(picker, 'right', 'up')
  assert.deepEqual([channel(), picker.getCSSColor()], ['green', 'rgb(0, 16, 0)'])
  press(picker, 'left', 'left')
  assert.equal(channel(), 'blue')
  assert.deepEqual(press(picker, { key: 'up', altKey: true }, { key: 'down', ctrlKey: true }, 'x'), [false, false, false])
  assert.equal(picker.configure({ allowAlpha: true }).ok, true)
  press(picker, 'right', 'down')
  assert.deepEqual([channel(), picker.getCSSColor()], ['alpha', 'rgba(0, 16, 0, 0.933)'])
  picker.configure({})
  assert.deepEqual([channel(), picker.getCSSColor()], ['red', 'rgb(0, 16, 0)'])
})

test('terminal read-only color picker shows another format and no other color', () => {
  const picker = createColorPicker({ defaultValue: '#000000', readOnly: true })
  assert.deepEqual([press(picker, 'up', 'right'), picker.handleTextInput('#fff'), picker.getText()], [[false, true], false, '#000000'])
  assert.deepEqual([picker.handleEvent({ type: 'set-format', format: 'hsl' }), picker.getText()], [true, 'hsl(0, 0%, 0%)'])
})

test('terminal color picker tells its owner of a color, and shows the one that the owner holds', () => {
  const heard = []
  let updates = 0
  const picker = createColorPicker({ value: '#000000', onValueChange: ({ red }) => { heard.push(red) }, onUpdate: () => { updates += 1 } })
  assert.deepEqual([press(picker, 'up'), heard, picker.getText()], [[true], [1], '#000000'])
  assert.deepEqual([picker.syncControlledValues({ value: '#010000' }).ok, picker.getText()], [true, '#010000'])
  assert.equal(picker.syncControlledValues({}).error.code, 'controlled-shape-mismatch')
  const told = updates
  picker.syncControlledValues({ value: '#010000' })
  assert.equal(updates, told)
})

test('terminal color picker accepts and projects OKLCH through the shared core format', () => {
  const picker = createColorPicker({ defaultValue: 'oklch(62.7955% 0.25768 29.2339)', defaultFormat: 'oklch' })
  assert.deepEqual(picker.getSnapshot().state.value, { red: 255, green: 0, blue: 0, alpha: 255 })
  assert.equal(picker.getText(), 'oklch(62.8% 0.25768 29.23)')
  assert.equal(tryCreateColorPicker({ defaultValue: 'red' }).error.code, 'color-text-invalid')
})

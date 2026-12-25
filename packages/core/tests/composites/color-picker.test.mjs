import assert from 'node:assert/strict'
import test from 'node:test'
import { applyColorPickerEvent, createColorPickerState, formatColorValue, getColorAreaValue, getColorCoordinates, parseColorValue, reconcileColorPickerState, setColorCoordinate, tryCreateColorPickerState } from '../../.verification-dist/color-picker.js'

const TRANSLUCENT = { allowAlpha: true }

test('color picker retains hue and saturation through achromatic area edits', () => {
  let state = createColorPickerState({ value: '#000000' })
  const hue = applyColorPickerEvent(state, { type: 'set-hue', value: 120 }).value
  assert.deepEqual(hue.commands, []); state = hue.state
  assert.equal(getColorAreaValue(state).value.hue, 120)
  state = applyColorPickerEvent(state, { type: 'set-area', x: 1, y: 1 }).value.state
  assert.equal(formatColorValue(state.value).value, '#00ff00')
  state = applyColorPickerEvent(state, { type: 'set-area', x: 0.75, y: 0 }).value.state
  assert.equal(formatColorValue(state.value).value, '#000000')
  assert.deepEqual(getColorAreaValue(state).value, { x: 0.75, y: 0, hue: 120, alpha: 1 })
  state = applyColorPickerEvent(state, { type: 'set-coordinate', format: 'hsv', coordinate: 'value', value: 100 }).value.state
  assert.equal(formatColorValue(state.value).value, '#40ff40')
  state = applyColorPickerEvent(state, { type: 'set-area', x: 0, y: 0.5 }).value.state
  state = applyColorPickerEvent(state, { type: 'set-hue', value: 240 }).value.state
  state = applyColorPickerEvent(state, { type: 'set-area', x: 1, y: 1 }).value.state
  assert.equal(formatColorValue(state.value).value, '#0000ff')
})

test('color picker preserves exact pointer coordinates and hue endpoint through non-RGB edits', () => {
  let state = createColorPickerState({ value: '#ff0000' }, TRANSLUCENT)
  state = applyColorPickerEvent(state, { type: 'set-hue', value: 360 }, TRANSLUCENT).value.state
  state = applyColorPickerEvent(state, { type: 'set-area', x: 0.333333, y: 0.456789 }, TRANSLUCENT).value.state
  for (const event of [{ type: 'set-alpha', value: 0.5 }, { type: 'input', text: 'unfinished' }, 'cancel', { type: 'set-format', format: 'hsv' }])
    state = applyColorPickerEvent(state, event, TRANSLUCENT).value.state
  assert.deepEqual(getColorAreaValue(state).value, { x: 0.333333, y: 0.456789, hue: 360, alpha: 128 / 255 })
  assert.equal(getColorCoordinates(state, 'hsv').value[0].value, 360)
  state = applyColorPickerEvent(state, { type: 'set-color', value: '#0000ff' }, TRANSLUCENT).value.state
  assert.equal(getColorAreaValue(state).value.hue, 240)
})

test('color picker reconciliation keeps what is left out, and the numbers of a color that stays', () => {
  const area = applyColorPickerEvent(createColorPickerState({ value: '#3366cc', format: 'hsl', channel: 'blue' }), { type: 'set-area', x: 0.333333, y: 0.456789 }).value.state
  const previous = applyColorPickerEvent(area, { type: 'input', text: 'draft' }).value.state
  assert.equal(reconcileColorPickerState(previous, {}).value, previous)
  assert.equal(reconcileColorPickerState(previous, { value: undefined, draft: undefined, format: undefined, channel: undefined, source: undefined }).value, previous)
  assert.equal(reconcileColorPickerState(previous, { value: formatColorValue(previous.value).value }).value, previous)
  assert.deepEqual(reconcileColorPickerState(previous, { draft: null }).value, { ...previous, draft: null })
  assert.deepEqual(reconcileColorPickerState(previous, { value: '#0000ff' }).value, {
    ...previous, value: { red: 0, green: 0, blue: 255, alpha: 255 }, source: null,
  })
})

test('color picker rejects numbers that do not make the color', () => {
  const source = { format: 'hsv', hue: 120, saturation: 1, value: 1 }
  assert.deepEqual(tryCreateColorPickerState({ value: '#00ff00', source }).value.source, source)
  assert.equal(tryCreateColorPickerState({ value: '#ff0000', source }).error.code, 'color-coordinate-invalid')
  for (const forged of [{ ...source, hue: NaN }, { ...source, hue: 361 }, { ...source, value: -1 }, { ...source, format: 'rgb' }, { ...source, format: 'toString' }, { format: 'hsv' }, 'hsv'])
    assert.equal(tryCreateColorPickerState({ value: '#00ff00', source: forged }).error.code, 'color-coordinate-invalid')
  const partial = { value: { red: 0, green: 0, blue: 0, alpha: 255 }, draft: null, format: 'hex', channel: 'red' }
  assert.equal(applyColorPickerEvent(partial, { type: 'set-hue', value: 120 }).value.state.source.hue, 120)
})

test('color picker parses compact and full hexadecimal colors exactly', () => {
  assert.deepEqual(parseColorValue('#0af').value, { red: 0, green: 170, blue: 255, alpha: 255 })
  assert.deepEqual(parseColorValue('#33669980').value, { red: 51, green: 102, blue: 153, alpha: 128 })
  assert.equal(formatColorValue({ red: 51, green: 102, blue: 153, alpha: 128 }).value, '#33669980')
})

test('color picker projects every supported representation from one RGBA value', () => {
  const value = { red: 51, green: 102, blue: 153, alpha: 128 }
  assert.equal(formatColorValue(value, 'rgb').value, 'rgba(51, 102, 153, 0.502)')
  assert.equal(formatColorValue(value, 'hsl').value, 'hsla(210, 50%, 40%, 0.502)')
  assert.equal(formatColorValue(value, 'hsv').value, 'hsv(210 66.7% 60% / 0.502)')
  assert.equal(formatColorValue(value, 'cmyk').value, 'device-cmyk(66.7% 33.3% 0% 40% / 0.502)')
  assert.equal(formatColorValue(value, 'oklch').value, 'oklch(49.93% 0.09866 250.43 / 0.502)')
  assert.equal(formatColorValue(value, 'lab').error.code, 'color-format-invalid')
  assert.equal(formatColorValue({ ...value, red: 256 }).error.code, 'color-channel-out-of-range')
})

test('color picker exposes model coordinates without changing canonical RGBA storage', () => {
  const value = { red: 255, green: 0, blue: 0, alpha: 128 }
  assert.deepEqual(getColorAreaValue({ value }).value, { x: 1, y: 1, hue: 0, alpha: 128 / 255 })
  assert.deepEqual(getColorCoordinates({ value }, 'hsv').value.map(({ coordinate, value: channel }) => [coordinate, channel]), [
    ['hue', 0], ['saturation', 100], ['value', 100], ['alpha', 50],
  ])
  assert.deepEqual(setColorCoordinate({ value }, { format: 'hsv', coordinate: 'hue', value: 120 }).value, {
    value: { red: 0, green: 255, blue: 0, alpha: 128 }, source: { format: 'hsv', hue: 120, saturation: 1, value: 1 },
  })
  assert.equal(getColorCoordinates({ value }, 'hex').value.length, 0)
  // A native number field takes only whole steps, so a number with more decimals would be invalid by itself.
  for (const format of ['rgb', 'hsl', 'hsv', 'cmyk', 'oklch']) {
    for (const { value: shown, step, min, max } of getColorCoordinates({ value: parseColorValue('#4168be').value }, format).value) {
      assert.ok(Math.abs(shown / step - Math.round(shown / step)) < 1e-6 && shown >= min && shown <= max)
    }
  }
})

test('color picker area, hue, alpha, and model coordinate events share one value', () => {
  let state = createColorPickerState({ value: '#ff0000', format: 'oklch' })
  state = applyColorPickerEvent(state, { type: 'set-area', x: 1, y: 0.5 }).value.state
  assert.deepEqual(state.value, { red: 128, green: 0, blue: 0, alpha: 255 })
  state = applyColorPickerEvent(state, { type: 'set-hue', value: 240 }).value.state
  assert.deepEqual(state.value, { red: 0, green: 0, blue: 128, alpha: 255 })
  state = applyColorPickerEvent(state, { type: 'set-alpha', value: 0.5 }, TRANSLUCENT).value.state
  assert.equal(state.value.alpha, 128)
  state = applyColorPickerEvent(state, { type: 'set-coordinate', format: 'rgb', coordinate: 'green', value: 64 }, TRANSLUCENT).value.state
  assert.equal(state.value.green, 64)
})

test('color picker rejects invalid visual and model coordinates', () => {
  const state = createColorPickerState({ value: '#ff0000' })
  assert.equal(applyColorPickerEvent(state, { type: 'set-area', x: 2, y: 0 }).error.code, 'color-area-out-of-range')
  assert.equal(applyColorPickerEvent(state, { type: 'set-hue', value: -1 }).error.code, 'color-hue-out-of-range')
  assert.equal(applyColorPickerEvent(state, { type: 'set-alpha', value: 2 }, TRANSLUCENT).error.code, 'color-alpha-out-of-range')
  assert.equal(setColorCoordinate(state, { format: 'cmyk', coordinate: 'red', value: 1 }).error.code, 'color-coordinate-out-of-range')
})

test('color picker keeps invalid text as a draft and commits atomically', () => {
  let state = createColorPickerState({ value: '#336699' })
  state = applyColorPickerEvent(state, { type: 'input', text: '#nope' }).value.state
  assert.equal(state.draft, '#nope')
  assert.equal(applyColorPickerEvent(state, 'commit').ok, false)
  assert.deepEqual(state.value, { red: 51, green: 102, blue: 153, alpha: 255 })
  const update = applyColorPickerEvent(state, { type: 'set-color', value: 'rgba(1, 2, 3, 0.5)' }, TRANSLUCENT).value
  assert.deepEqual(update.state.value, { red: 1, green: 2, blue: 3, alpha: 128 })
  assert.equal(update.state.draft, null)
  state = applyColorPickerEvent(state, { type: 'input', text: 'oklch(80% 0.5 120)' }).value.state
  assert.equal(formatColorValue(applyColorPickerEvent(state, 'commit').value.state.value).value, '#a2d800')
})

test('color picker adjusts one active integer channel with explicit steps', () => {
  let state = createColorPickerState({ value: '#000000', channel: 'blue' })
  state = applyColorPickerEvent(state, 'increment', { channelStep: 16 }).value.state
  assert.deepEqual(state.value, { red: 0, green: 0, blue: 16, alpha: 255 })
  state = applyColorPickerEvent(state, { type: 'set-channel', channel: 'alpha', value: 64 }, TRANSLUCENT).value.state
  assert.equal(state.value.alpha, 64)
  assert.equal(applyColorPickerEvent(state, 'decrement', TRANSLUCENT).value.state.value.alpha, 47)
  assert.equal(applyColorPickerEvent(state, 'decrement', { ...TRANSLUCENT, alphaStep: 100 }).value.state.value.alpha, 0)
  for (const channelStep of [0, 1.5, 256, '1']) {
    assert.equal(applyColorPickerEvent(state, 'increment', { channelStep }).error.code, 'color-step-invalid')
  }
})

test('color picker changes representation without changing its RGBA value', () => {
  const state = createColorPickerState({ value: '#33669980' }, TRANSLUCENT)
  for (const format of ['hex', 'rgb', 'hsl', 'hsv', 'cmyk', 'oklch']) {
    const update = applyColorPickerEvent(state, { type: 'set-format', format }, TRANSLUCENT).value
    assert.equal(update.state.format, format)
    assert.equal(update.state.value, state.value)
  }
})

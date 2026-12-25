/* Composite evidence: the numbers a color was made from, every coordinate both ways, limits of sRGB, and the owner's answers */
import assert from 'node:assert/strict'
import test from 'node:test'
import {
  applyColorPickerEvent, createColorPickerController, createColorPickerState, formatColorValue, getColorAreaValue, getColorCoordinates,
  setColorCoordinate,
} from '../../.verification-dist/color-picker.js'
import { unwrap } from '../support.mjs'

/* The conversions of CSS Color 4 as its sample code has them, on parts of 1 and degrees. */
const TO_RGB = {
  hsv: ([hue, saturation, value]) => [5, 3, 1].map((n) => {
    const k = (n + hue / 60) % 6
    return value - value * saturation * Math.max(0, Math.min(k, 4 - k, 1))
  }),
  hsl: ([hue, saturation, lightness]) => [0, 8, 4].map((n) => {
    const k = (n + hue / 30) % 12
    return lightness - saturation * Math.min(lightness, 1 - lightness) * Math.max(-1, Math.min(k - 3, 9 - k, 1))
  }),
  cmyk: ([cyan, magenta, yellow, black]) => [cyan, magenta, yellow].map((ink) => 1 - Math.min(1, ink * (1 - black) + black)),
  oklch: ([lightness, chroma, hue]) => {
    const visible = (amount) => oklchToLinear(lightness, amount, hue).every((channel) => channel >= -1e-5 && channel <= 1.00001)
    let most = chroma
    if (!visible(chroma)) {
      let low = 0, high = 0.4
      for (let turn = 0; turn < 40; turn += 1) { const middle = (low + high) / 2; if (visible(middle)) low = middle; else high = middle }
      most = low
    }
    return oklchToLinear(lightness, most, hue).map((channel) => {
      const part = Math.min(1, Math.max(0, channel))
      return part > 0.0031308 ? 1.055 * part ** (1 / 2.4) - 0.055 : 12.92 * part
    })
  },
}
function oklchToLinear(lightness, chroma, hue) {
  const a = chroma * Math.cos(hue * Math.PI / 180), b = chroma * Math.sin(hue * Math.PI / 180)
  const [l, m, s] = [[0.3963377773761749, 0.2158037573099136], [-0.1055613458156586, -0.0638541728258133], [-0.0894841775298119, -1.2914855480194092]]
    .map(([ofA, ofB]) => (lightness + ofA * a + ofB * b) ** 3)
  return [
    4.0767416360759574 * l - 3.3077115392580616 * m + 0.2309699031821044 * s,
    -1.2684379732850317 * l + 2.6097573492876887 * m - 0.3413193760026573 * s,
    -0.0041960761386756 * l - 0.7034186179359362 * m + 1.7076146940746117 * s,
  ]
}

const NAMES = {
  hsl: ['hue', 'saturation', 'lightness'], hsv: ['hue', 'saturation', 'value'], cmyk: ['cyan', 'magenta', 'yellow', 'black'],
  oklch: ['lightness', 'chroma', 'hue'], rgb: ['red', 'green', 'blue'],
}
const LIMITS = { hue: 360, chroma: 0.4, red: 255, green: 255, blue: 255 }
const limitOf = (coordinate) => LIMITS[coordinate] ?? 100
const scaleOf = (coordinate) => coordinate in LIMITS ? 1 : 100
const near = (actual, expected, label, tolerance = 1) => {
  for (const [index, name] of ['red', 'green', 'blue'].entries()) {
    assert.ok(Math.abs(actual[name] - expected[index]) <= tolerance, `${label}: ${JSON.stringify(actual)} is not ${expected}`)
  }
}
const random = (seed) => () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return seed / 2 ** 32
}
const shown = (color, format) => Object.fromEntries(unwrap(getColorCoordinates(color, format)).map(({ coordinate, value }) => [coordinate, value]))
const run = (state, events, policies) => events.reduce((held, event) => unwrap(applyColorPickerEvent(held, event, policies)).state, state)
const set = (format, coordinate, value) => ({ type: 'set-coordinate', format, coordinate, value })

test('a run of edits in one model makes the color of the numbers that a person set', () => {
  const next = random(0x51f15e)
  for (const format of ['hsl', 'hsv', 'cmyk', 'oklch']) {
    let state = createColorPickerState({ value: '#8a6b3c', format })
    // The model starts from the numbers of the color itself, and from then on nothing but the edits changes them.
    let numbers = NAMES[format].map((coordinate) => state.source?.[coordinate] ?? null)
    for (let index = 0; index < 1_500; index += 1) {
      const place = Math.floor(next() * numbers.length), coordinate = NAMES[format][place]
      const value = next() < 0.1 ? limitOf(coordinate) * Math.round(next()) : next() * limitOf(coordinate)
      const update = unwrap(applyColorPickerEvent(state, set(format, coordinate, value), {}))
      assert.deepEqual(update.commands, [])
      const { source } = update.state
      if (numbers.every((number) => number !== null)) {
        for (const [other, name] of NAMES[format].entries()) if (other !== place) assert.equal(source[name], numbers[other], `${name} after ${coordinate}`)
      }
      if (coordinate === 'chroma') assert.ok(source.chroma <= value)
      else assert.equal(source[coordinate], value / scaleOf(coordinate))
      numbers = NAMES[format].map((name) => source[name])
      near(update.state.value, TO_RGB[format](numbers).map((channel) => Math.round(channel * 255)), `${format} ${numbers}`)
      state = update.state
    }
  }
})

test('every coordinate of every model is read back as it was set, and refused beyond its limits', () => {
  const next = random(0xc010a), policies = { allowAlpha: true }
  for (let index = 0; index < 300; index += 1) {
    const channels = [next(), next(), next(), next()].map((part) => Math.floor(part * 256))
    const state = createColorPickerState({ value: { red: channels[0], green: channels[1], blue: channels[2], alpha: channels[3] } }, policies)
    for (const [format, names] of Object.entries(NAMES)) {
      for (const [coordinate, value] of names.map((name) => [name, Number((next() * limitOf(name)).toFixed(name === 'chroma' ? 3 : 0))])) {
        const before = shown(state, format), edited = unwrap(setColorCoordinate(state, { format, coordinate, value }))
        const after = shown(edited, format), label = `${format} ${coordinate} ${value} on ${channels}`
        if (format !== 'oklch') assert.deepEqual(after, { ...before, [coordinate]: value }, label)
        else if (coordinate === 'chroma') assert.ok(after.chroma <= value && after.lightness === before.lightness && after.hue === before.hue, label)
        else assert.equal(after[coordinate], value, label)
        assert.equal(edited.value.alpha, channels[3], label)
        assert.deepEqual(run(state, [set(format, coordinate, value)], policies).value, edited.value, label)
      }
    }
    const percentage = Math.floor(next() * 101)
    assert.equal(shown(unwrap(setColorCoordinate(state, { format: 'oklch', coordinate: 'alpha', value: percentage })), 'rgb').alpha, percentage)
  }
  const state = createColorPickerState({ value: '#336699' }, policies)
  for (const [format, names] of Object.entries(NAMES)) {
    for (const coordinate of [...names, 'alpha']) {
      for (const value of [0, limitOf(coordinate)]) assert.equal(setColorCoordinate(state, { format, coordinate, value }).ok, true)
      for (const [value, code] of [[-0.001, 'out-of-range'], [limitOf(coordinate) + 0.001, 'out-of-range'], [Number.NaN, 'invalid'], ['5', 'invalid']]) {
        assert.equal(setColorCoordinate(state, { format, coordinate, value }).error?.code, `color-coordinate-${code}`)
        assert.equal(applyColorPickerEvent(state, set(format, coordinate, value), policies).error?.class, 'transition-rejection')
      }
    }
  }
  for (const [format, coordinate] of [['hsl', 'value'], ['rgb', 'hue'], ['cmyk', 'red'], ['oklch', undefined]]) {
    assert.equal(setColorCoordinate(state, { format, coordinate, value: 1 }).error.code, 'color-coordinate-out-of-range')
  }
  for (const format of ['hex', 'lab', undefined, 'toString']) {
    assert.equal(setColorCoordinate(state, { format, coordinate: 'red', value: 1 }).error.code, 'color-format-invalid')
  }
})

test('small steps add up although each of them leaves the 8-bit color as it was', () => {
  const steps = (state, format, coordinate, step, count) => run(state, Array(count).fill(null).map((_, index) =>
    set(format, coordinate, Number((shown(state, format)[coordinate] + step * (index + 1)).toFixed(3)))))
  const red = createColorPickerState({ value: '#ff0000' })
  assert.deepEqual(shown(red, 'oklch'), { lightness: 62.8, chroma: 0.258, hue: 29.2, alpha: 100 })
  assert.equal(shown(steps(red, 'oklch', 'lightness', 0.1, 50), 'oklch').lightness, 67.8)
  assert.equal(shown(steps(red, 'oklch', 'hue', 0.1, 50), 'oklch').hue, 34.2)
  assert.equal(shown(steps(red, 'hsl', 'saturation', -1, 40), 'hsl').saturation, 60)
  // An ink that rises from nothing leaves the other channels alone, however many steps it takes.
  const cyan = steps(createColorPickerState({ value: '#8a6b3c' }), 'cmyk', 'cyan', 1, 60)
  assert.deepEqual([cyan.value.green, cyan.value.blue], [107, 60])
  near(cyan.value, [55, 107, 60], 'cyan 60%')
})

test('an OKLCH color has as much of its chroma as sRGB shows, and gets the rest back', () => {
  const blue = createColorPickerState({ value: '#0000ff' }), { chroma } = shown(blue, 'oklch')
  const light = run(blue, [set('oklch', 'lightness', 90)])
  assert.ok(shown(light, 'oklch').chroma < 0.06)
  assert.equal(shown(light, 'oklch').lightness, 90)
  assert.ok(Math.abs(shown({ value: light.value }, 'oklch').lightness - 90) < 0.3)
  assert.equal(shown(run(light, [set('oklch', 'lightness', 45.2)]), 'oklch').chroma, chroma)
  // A chroma that a person sets has no more than that to come back to.
  const most = run(light, [set('oklch', 'chroma', 0.4)])
  assert.equal(shown(most, 'oklch').chroma, shown(light, 'oklch').chroma)
  assert.ok(shown(run(most, [set('oklch', 'lightness', 45.2)]), 'oklch').chroma < 0.06)
  assert.deepEqual(run(most, [set('oklch', 'chroma', 0.01)]).source.chroma, 0.01)
})

test('a gray keeps the hue that a person gave it in either of the two models that have the same hue', () => {
  for (const [format, bare] of [['hsl', { lightness: 50 }], ['hsv', { value: 50 }]]) {
    const gray = run(createColorPickerState({ value: '#3366cc' }), [
      set(format, 'saturation', 0), set(format, 'hue', 360), ...Object.entries(bare).map(([coordinate, value]) => set(format, coordinate, value)),
    ])
    assert.deepEqual(gray.value, { red: 128, green: 128, blue: 128, alpha: 255 })
    assert.equal(shown(gray, 'hsl').hue, 360)
    assert.equal(shown(gray, 'hsv').hue, 360)
    assert.equal(unwrap(getColorAreaValue(gray)).hue, 360)
    assert.equal(run(gray, [{ type: 'set-hue', value: 120 }, set('hsl', 'saturation', 100)]).value.green, 255)
  }
  // A color from elsewhere has nothing to do with the numbers of the one before it.
  for (const event of [{ type: 'set-color', value: '#224466' }, { type: 'set-channel', channel: 'red', value: 9 }, 'increment', set('rgb', 'red', 9)]) {
    assert.equal(run(createColorPickerState({ value: '#3366cc' }), [{ type: 'set-hue', value: 40 }, event]).source, null)
  }
  // A change of the opacity, or the same color again, leaves them alone.
  const kept = run(createColorPickerState({ value: '#3366cc' }), [{ type: 'set-area', x: 0.123456, y: 0.654321 }])
  for (const event of [{ type: 'set-alpha', value: 0.5 }, { type: 'set-color', value: kept.value }, { type: 'set-rgb', value: kept.value }, set('hsl', 'alpha', 20)]) {
    assert.equal(run(kept, [event], { allowAlpha: true }).source, kept.source)
  }
})

test('an event that changes nothing gives the same state back', () => {
  const policies = { allowAlpha: true }, plain = createColorPickerState({ value: '#ff0000', format: 'hsv', channel: 'alpha' }, policies)
  const events = [
    'cancel', 'commit', 'increment', { type: 'set-color', value: '#ff0000' }, { type: 'set-rgb', value: 'hsl(0 100% 50%)' },
    { type: 'set-channel', channel: 'alpha', value: 255 }, { type: 'set-alpha', value: 1 }, { type: 'focus-channel', channel: 'alpha' },
    { type: 'set-format', format: 'hsv' }, set('rgb', 'red', 255), set('rgb', 'alpha', 100),
  ]
  for (const event of events) assert.equal(run(plain, [event], policies), plain, JSON.stringify(event))
  const edited = run(plain, [{ type: 'set-area', x: 0.5, y: 0.5 }, { type: 'input', text: 'x' }], policies)
  assert.equal(run(edited, [{ type: 'input', text: 'x' }], policies), edited)
  const settled = run(edited, ['cancel'], policies)
  for (const event of [{ type: 'set-area', x: 0.5, y: 0.5 }, { type: 'set-hue', value: 0 }, set('hsv', 'value', 50)]) {
    assert.equal(run(settled, [event], policies), settled, JSON.stringify(event))
  }
})

test('a text that stands for the color itself is given up, in every format', () => {
  for (const format of ['hex', 'rgb', 'hsl', 'hsv', 'cmyk', 'oklch']) {
    const state = run(createColorPickerState({ value: '#fc1b15', format }), [{ type: 'set-hue', value: 77.7 }])
    const text = unwrap(formatColorValue(state.value, format))
    const typed = run(state, [{ type: 'input', text: `${text} ` }, { type: 'input', text }])
    assert.equal(typed.draft, text)
    assert.deepEqual(run(typed, ['commit']), state)
  }
})

test('an event that Core cannot read is refused and changes nothing', () => {
  const state = createColorPickerState({ value: '#336699' })
  for (const [event, code] of [
    [null, 'invalid-color-picker-event'], ['clear', 'invalid-color-picker-event'], [{ type: 'paint' }, 'invalid-color-picker-event'],
    [{ type: 'input' }, 'color-draft-invalid'], [{ type: 'input', text: 5 }, 'color-draft-invalid'],
    [{ type: 'set-color', value: null }, 'color-text-invalid'], [{ type: 'set-color' }, 'color-text-invalid'],
    [{ type: 'set-rgb', value: 7 }, 'color-text-invalid'], [{ type: 'set-color', value: {} }, 'color-channel-out-of-range'],
    [{ type: 'set-channel', channel: 'hue', value: 1 }, 'color-channel-invalid'], [{ type: 'set-channel', channel: 'red', value: 1.5 }, 'color-channel-out-of-range'],
    [{ type: 'focus-channel' }, 'color-channel-invalid'], [{ type: 'set-format', format: 'lab' }, 'color-format-invalid'],
    [{ type: 'set-area', x: '1', y: 0 }, 'color-area-out-of-range'], [{ type: 'set-hue', value: '1' }, 'color-hue-out-of-range'],
  ]) {
    const result = applyColorPickerEvent(state, event)
    assert.equal(result.error?.code, code, JSON.stringify(event))
    assert.equal(result.error.class, 'transition-rejection')
  }
  assert.equal(applyColorPickerEvent(state, { type: 'set-color', value: '#'.repeat(300) }).error.class, 'resource-rejection')
})

const HOST = { toEvent: (input) => input, toEffect: (command) => command, unsupported: () => ({ class: 'transition-rejection', code: 'unsupported-key', message: '' }) }
const hex = (value) => unwrap(formatColorValue(value))
function control(options = {}) {
  const heard = [], tell = (name) => (value) => { heard.push([name, typeof value === 'object' && value !== null ? hex(value) : value]) }
  const picker = unwrap(createColorPickerController({ onValueChange: tell('value'), onDraftChange: tell('draft'), onFormatChange: tell('format'), ...options }, HOST))
  return { picker, heard, state: () => picker.getSnapshot().state, send: (...events) => events.map((event) => picker.handleEvent(event).ok) }
}

test('the owner of a color gets its numbers back with it, and refuses it by keeping the one before', () => {
  const { picker, heard, state, send } = control({ value: '#3366cc' })
  send({ type: 'set-area', x: 0.123456, y: 0.654321 })
  const [[, proposed]] = heard
  assert.equal(hex(state().value), '#3366cc')
  assert.equal(state().source, null)
  unwrap(picker.syncControlledValues({ value: '#3366cc' }))
  assert.equal(state().source, null)
  unwrap(picker.syncControlledValues({ value: proposed.toUpperCase() }))
  assert.deepEqual([state().source.saturation, state().source.value], [0.123456, 0.654321])
  // An edit too small for the 8-bit color needs no answer.
  heard.length = 0
  send({ type: 'set-area', x: 0.1235, y: 0.6543 })
  assert.deepEqual([heard, state().source.saturation], [[], 0.1235])
  unwrap(picker.syncControlledValues({ value: '#ff0000' }))
  assert.equal(state().source, null)
  assert.equal(picker.syncControlledValues({ value: 'no color' }).error.code, 'color-text-invalid')
  assert.equal(hex(state().value), '#ff0000')
  const { revision } = picker.getSnapshot()
  unwrap(picker.syncControlledValues({ value: 'hsl(0 100% 50%)' }))
  assert.equal(picker.getSnapshot().revision, revision)
})

test('without translucent colors every color is opaque, also when the rule comes later', () => {
  assert.equal(hex(createColorPickerState({ value: '#11223380' }).value), '#112233')
  assert.equal(createColorPickerState({ channel: 'alpha' }).channel, 'red')
  const { picker, heard, state, send } = control({ value: '#11223380', allowAlpha: true })
  assert.deepEqual(send({ type: 'focus-channel', channel: 'alpha' }, 'increment'), [true, true])
  assert.deepEqual(heard, [['value', '#11223391']])
  heard.length = 0
  unwrap(picker.configure({}, { value: '#11223391' }))
  assert.deepEqual([heard, hex(state().value), state().channel], [[['value', '#112233']], '#112233', 'red'])
  for (const event of [{ type: 'set-alpha', value: 0.5 }, { type: 'set-channel', channel: 'alpha', value: 3 }, { type: 'focus-channel', channel: 'alpha' }, set('rgb', 'alpha', 5)]) {
    assert.equal(picker.handleEvent(event).error?.code, 'color-alpha-disabled')
  }
  unwrap(picker.syncControlledValues({ value: '#112233' }))
  heard.length = 0
  send({ type: 'input', text: 'rgb(1 2 3 / 50%)' }, 'commit')
  assert.deepEqual(heard, [['draft', 'rgb(1 2 3 / 50%)'], ['value', '#010203'], ['draft', null]])
  assert.deepEqual(send('next-channel', 'next-channel'), [true, true])
  assert.equal(state().channel, 'blue')
  send('next-channel')
  assert.equal(state().channel, 'red')
})

test('a color from a control without an opacity keeps the opacity that is there', () => {
  const { state, send } = control({ defaultValue: '#33669980', allowAlpha: true })
  send({ type: 'set-rgb', value: '#ff0000' })
  assert.equal(hex(state().value), '#ff000080')
  send({ type: 'set-color', value: '#ff0000' })
  assert.equal(hex(state().value), '#ff0000')
})

test('the rules, the text and the format of a color picker follow its owner', () => {
  const { picker, heard, state, send } = control({ defaultValue: '#000000', defaultDraft: '#ab', format: 'rgb', channelStep: 16 })
  send('increment')
  assert.deepEqual([hex(state().value), heard], ['#100000', [['value', '#100000'], ['draft', null]]])
  unwrap(picker.configure({ channelStep: 3 }, { format: 'hsl' }))
  send('increment', { type: 'input', text: '#abc' }, { type: 'set-format', format: 'hsv' })
  assert.deepEqual([hex(state().value), state().format, state().draft], ['#130000', 'hsl', null])
  assert.deepEqual(heard.splice(0).slice(-2), [['draft', null], ['format', 'hsv']])
  send({ type: 'input', text: '#abc' })
  unwrap(picker.configure({}, { format: 'hsl' }))
  assert.equal(state().draft, '#abc')
  assert.equal(picker.configure({ alphaStep: 0 }, { format: 'hsl' }).error.code, 'color-step-invalid')
  assert.equal(picker.configure({}, {}).error.code, 'controlled-shape-mismatch')
  assert.equal(picker.syncControlledValues({ value: '#fff', format: 'hsl' }).error.code, 'controlled-shape-mismatch')
})

test('a color picker that cannot be edited has no text of its own, and still shows other formats', () => {
  for (const mode of ['readOnly', 'disabled']) {
    const { picker, heard, state, send } = control({ defaultValue: '#336699', defaultDraft: '#ab', [mode]: true })
    assert.equal(state().draft, null)
    assert.deepEqual(send('increment', { type: 'input', text: 'x' }, { type: 'set-hue', value: 5 }, 'commit'), [false, false, false, false])
    assert.deepEqual(send({ type: 'set-format', format: 'hsl' }, 'next-channel', { type: 'focus-channel', channel: 'blue' }), Array(3).fill(mode === 'readOnly'))
    assert.deepEqual(heard, mode === 'readOnly' ? [['format', 'hsl']] : [])
    unwrap(picker.configure({}))
    send({ type: 'input', text: '#ab' })
    unwrap(picker.configure({ [mode]: true }))
    assert.equal(state().draft, null)
  }
  const held = control({ defaultValue: '#336699', draft: '#ab' })
  unwrap(held.picker.configure({ readOnly: true }, { draft: '#ab' }))
  assert.deepEqual([held.state().draft, held.heard], [null, [['draft', null]]])
})

test('the key that gives up a text is free while there is none', () => {
  const { picker, state, send } = control({ defaultValue: '#336699' })
  assert.equal(picker.handleKeyboardInput('cancel').error.code, 'unsupported-key')
  send({ type: 'input', text: '#ab' })
  assert.equal(picker.handleKeyboardInput('cancel').ok, true)
  assert.equal(state().draft, null)
  assert.equal(picker.handleEvent('cancel').ok, true)
})

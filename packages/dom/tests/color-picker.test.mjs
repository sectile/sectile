import assert from 'node:assert/strict'
import test from 'node:test'
import { formatColorValue, getColorAreaValue, getColorCoordinates } from '@sectile/core/color-picker'
import { unwrap } from '@sectile/core/result'
import {
  connectColorPicker, createColorPicker, createColorPickerController, getColorPickerPartProjection, getColorPickerRootAttributes,
} from '../.verification-dist/color-picker.js'
import { replaceConnection } from '../.verification-dist/connection.js'
import { createTrackPage } from './support/track.mjs'

const settle = () => new Promise((resolve) => { setTimeout(resolve) })
const read = (element, ...names) => names.map((name) => element.getAttribute(name))
const number = (format, coordinate) => ({ format, coordinate, control: 'number' })
const slider = (format, coordinate) => ({ format, coordinate, control: 'slider' })

/** A color picker with the parts that a test asks for by their names. The area covers 0 to 100 in both directions. */
function onPage(t, options = {}, parts = {}) {
  const page = createTrackPage(t), root = page.add(), heard = [], elements = {}
  globalThis.getComputedStyle = page.window.getComputedStyle.bind(page.window)
  t.after(() => { delete globalThis.getComputedStyle })
  const tell = (name) => (value) => { heard.push([name, typeof value === 'object' && value !== null ? unwrap(formatColorValue(value)) : value]) }
  let updates = 0
  const picker = createColorPicker({
    root, onValueChange: tell('value'), onDraftChange: tell('draft'), onFormatChange: tell('format'), onUpdate: () => { updates += 1 }, ...options,
  })
  for (const [name, part] of Object.entries(parts)) {
    const inside = typeof part === 'string' && part.startsWith('area-') && elements.area !== undefined
    const plain = typeof part === 'string' && (part === 'area' || part === 'swatch' || part === 'area-surface' || part === 'area-thumb')
    elements[name] = page.add(inside ? elements.area : root, {}, plain ? 'div' : 'input')
    picker.setPartAttributes(elements[name], part)
  }
  const emit = (element, type, init = {}, Type = page.window.Event) => {
    const event = new Type(type, { bubbles: true, cancelable: true, ...init })
    if ('isComposing' in init) Object.defineProperty(event, 'isComposing', { value: init.isComposing })
    element.dispatchEvent(event)
    return event.defaultPrevented
  }
  return {
    ...page, root, picker, heard, emit, ...elements,
    updates: () => updates,
    state: () => picker.getSnapshot().state,
    hex: () => unwrap(formatColorValue(picker.getSnapshot().state.value)),
    place: () => { const { x, y, hue } = unwrap(getColorAreaValue(picker.getSnapshot().state)); return [x, y, hue].map((part) => Number(part.toFixed(6))) },
    /** Puts a value into an input as a person does. */
    write: (element, value) => { element.value = String(value); emit(element, 'input', {}, page.window.InputEvent) },
  }
}
const AREA = { area: 'area', saturation: 'area-saturation', brightness: 'area-brightness' }

test('each part shows the color in its own way, also in what a server renders', (t) => {
  const parts = {
    native: 'native-input', text: 'text-input', hue: 'hue-slider', opacity: 'alpha-slider', ...AREA, thumb: 'area-thumb', swatch: 'swatch',
    channel: { channel: 'green' }, coordinate: number('oklch', 'lightness'), track: slider('hsl', 'saturation'),
  }
  const options = { defaultValue: '#33669980', allowAlpha: true, label: 'Accent' }, page = onPage(t, options, parts)
  assert.deepEqual(read(page.root, 'role', 'aria-label', 'aria-disabled', 'data-color', 'data-format', 'data-channel'),
    ['group', 'Accent', null, 'rgba(51, 102, 153, 0.502)', 'hex', 'red'])
  assert.deepEqual(['native', 'text', 'hue', 'opacity', 'saturation', 'brightness', 'channel', 'coordinate', 'track'].map((name) => page[name].value),
    ['#336699', '#33669980', '210', '50', '67', '60', '102', '49.9', '50'])
  assert.deepEqual(read(page.hue, 'type', 'min', 'max', 'step', 'aria-label', 'aria-valuetext'), ['range', '0', '360', '1', 'Hue', '210°'])
  assert.deepEqual(read(page.coordinate, 'type', 'max', 'step', 'aria-label', 'aria-valuetext', 'data-format', 'data-coordinate'),
    ['number', '100', '0.1', 'Lightness', '49.9%', 'oklch', 'lightness'])
  assert.deepEqual(read(page.area, 'role', 'tabindex', 'aria-label', 'aria-description'),
    ['group', null, 'Color saturation and brightness', '67% saturation, 60% brightness'])
  assert.deepEqual([read(page.saturation, 'aria-orientation', 'aria-label'), read(page.brightness, 'aria-orientation', 'aria-label')],
    [['horizontal', 'Saturation'], ['vertical', 'Brightness']])
  assert.deepEqual([page.saturation.tabIndex, page.brightness.tabIndex], [0, -1])
  assert.deepEqual([page.thumb.style.getPropertyValue('--sectile-color-area-y'), page.area.style.getPropertyValue('--sectile-color-area-hue')], ['40%', 'hsl(210 100% 50%)'])
  assert.deepEqual(read(page.swatch, 'role', 'aria-label', 'data-color'), ['img', '#33669980', 'rgba(51, 102, 153, 0.502)'])

  const controller = unwrap(createColorPickerController({ ...options, defaultValue: undefined, value: '#33669980', readOnly: true, disabled: true }))
  assert.deepEqual(getColorPickerRootAttributes(controller), {
    role: 'group', 'aria-label': 'Accent', 'aria-disabled': 'true', 'data-readonly': '', 'data-color': 'rgba(51, 102, 153, 0.502)', 'data-format': 'hex', 'data-channel': 'red',
  })
  for (const [name, part] of Object.entries(parts)) {
    const { attributes, value } = getColorPickerPartProjection(controller, part)
    if (value !== undefined) assert.deepEqual([value, attributes.disabled, attributes['aria-readonly']], [page[name].value, '', 'true'], name)
  }
  assert.throws(() => getColorPickerPartProjection(controller, 'dial'), TypeError)
  assert.throws(() => getColorPickerPartProjection(controller, number('hsl', 'red')), TypeError)
})

test('what the application says of a part stays, and what was written here goes with the part', (t) => {
  const page = createTrackPage(t), picker = createColorPicker({ root: page.add(), defaultValue: '#ff0000' })
  const channel = page.add(undefined, {}, 'input'), area = page.add(), labelled = page.add(undefined, {}, 'input')
  channel.setAttribute('aria-label', '빨강'); channel.setAttribute('aria-valuetext', '빨강 255'); area.setAttribute('aria-description', '채도와 명도')
  labelled.setAttribute('aria-labelledby', 'hue')
  picker.setPartAttributes(channel, { channel: 'red' }); picker.setPartAttributes(area, 'area'); picker.setPartAttributes(labelled, 'hue-slider')
  picker.handleEvent({ type: 'set-color', value: '#00ff00' })
  assert.deepEqual([read(channel, 'aria-label', 'aria-valuetext'), read(area, 'aria-label', 'aria-description')],
    [['빨강', '빨강 255'], ['Color saturation and brightness', '채도와 명도']])
  assert.deepEqual(read(labelled, 'aria-label', 'aria-valuetext'), [null, '120°'])

  // An element may become another part, and says then what that one says.
  picker.setPartAttributes(labelled, number('hsl', 'lightness'))
  assert.deepEqual(read(labelled, 'type', 'aria-valuetext'), ['number', '50%'])
  picker.releasePart(channel)
  picker.disconnect()
  assert.deepEqual([read(channel, 'aria-label', 'aria-valuetext'), read(area, 'aria-label', 'aria-description')], [['빨강', '빨강 255'], [null, '채도와 명도']])
  assert.deepEqual([read(labelled, 'aria-valuetext'), page.attached()], [[null], 0])
})

test('a swatch is an image of the color only while it is nothing else', (t) => {
  const { picker, add } = onPage(t, { defaultValue: '#ff0000', defaultDraft: '#0' })
  const sample = add(undefined, {}, 'span'), hidden = add(undefined, {}, 'span'), button = add(undefined, {}, 'button'), image = add(undefined, {}, 'img')
  hidden.setAttribute('aria-hidden', 'true')
  for (const element of [sample, hidden, button, image]) picker.setPartAttributes(element, 'swatch')
  assert.deepEqual([sample, hidden, button, image].map((element) => read(element, 'role', 'aria-label')),
    [['img', '#ff0000'], [null, null], [null, null], [null, '#ff0000']])
  image.setAttribute('alt', 'Brand color'); sample.textContent = 'Brand'
  picker.handleEvent({ type: 'set-format', format: 'hsl' })
  assert.deepEqual([sample, image].map((element) => read(element, 'role', 'aria-label')), [[null, null], [null, null]])
  sample.textContent = ''
  picker.refresh()
  assert.deepEqual(read(sample, 'role', 'aria-label'), ['img', 'hsl(0, 100%, 50%)'])
})

test('a pointer drags the color over the painted surface, and a second one does not', (t) => {
  const { picker, area, surface, saturation, document, down, move, up, lose, place, heard, attached } =
    onPage(t, { defaultValue: '#ff0000' }, { ...AREA, surface: 'area-surface' })
  surface.place = { left: 20, top: 10, width: 60, height: 40 }
  assert.equal(down(area, 50, 30), true)
  assert.deepEqual([place(), [...area.captured], document.activeElement === saturation], [[0.5, 0.5, 0], [1], true])
  assert.equal(down(area, 80, 10, { pointerId: 2, isPrimary: false }), false)
  assert.equal(move(area, 80, 10, { pointerId: 2 }), false)
  move(area, 200, -5)
  assert.deepEqual(place(), [1, 1, 0])
  surface.place = { left: 20, top: 10, width: 0, height: 40 }
  move(area, 30, 30)
  surface.place = { left: 20, top: 10, width: 60, height: 40 }
  up(area, 30, 30)
  move(area, 30, 30)
  assert.deepEqual([place(), [...area.captured]], [[1, 1, 0], []])
  down(area, 50, 30)
  lose(area, 50, 30)
  move(area, 20, 50)
  assert.deepEqual(place(), [0.5, 0.5, 0])
  assert.equal(down(area, 50, 30, { button: 2 }), false)

  down(area, 20, 30)
  heard.length = 0
  unwrap(picker.configure({ readOnly: true }))
  move(area, 80, 30)
  assert.deepEqual([heard, [...area.captured], down(area, 80, 30)], [[], [], false])
  unwrap(picker.configure({}))
  down(area, 20, 30)
  picker.disconnect()
  assert.deepEqual([[...area.captured], attached()], [[], 0])
})

test('a dragged color stays with the pointer in the connection that replaces the picker', (t) => {
  const { add, down, move } = createTrackPage(t), root = add(), area = add(root), values = []
  const connect = () => {
    const controller = unwrap(createColorPickerController({ defaultValue: '#ff0000', onValueChange: (value) => values.push(unwrap(formatColorValue(value))) }))
    const connection = connectColorPicker({ controller, root })
    connection.setPartAttributes(area, 'area')
    return connection
  }
  const first = connect()
  down(area, 50, 50)
  replaceConnection(() => { first.disconnect(); connect() })
  move(area, 100, 100)
  assert.deepEqual([values, [...area.captured]], [['#804040', '#000000'], [1]])
})

test('the arrow keys move in both dimensions, and leave the keys of the browser to it', (t) => {
  const { area, saturation, brightness, document, key, emit, place, write, picker, add } = onPage(t, { defaultValue: '#804040' }, AREA)
  saturation.focus()
  assert.deepEqual([key(saturation, 'ArrowRight'), place()], [true, [0.51, 0.501961, 0]])
  assert.deepEqual([key(saturation, 'ArrowDown'), place(), document.activeElement === brightness], [true, [0.51, 0.491961, 0], true])
  assert.deepEqual([saturation.tabIndex, brightness.tabIndex], [-1, 0])
  for (const init of [{ altKey: true }, { ctrlKey: true }, { metaKey: true }]) assert.equal(key(brightness, 'ArrowUp', init), false)
  assert.equal(emit(brightness, 'keydown', { key: 'Home' }), false)
  // The input has the keys that take it to its ends.
  write(brightness, 0)
  assert.deepEqual([place(), saturation.value], [[0.51, 0, 0], '51'])
  assert.deepEqual([key(brightness, 'ArrowDown'), place()], [true, [0.51, 0, 0]])
  const nested = add(area, {}, 'button')
  assert.equal(key(nested, 'ArrowUp'), false)

  unwrap(picker.configure({ readOnly: true }))
  assert.deepEqual([key(brightness, 'ArrowUp'), place(), brightness.getAttribute('aria-readonly')], [true, [0.51, 0, 0], 'true'])
  unwrap(picker.configure({ disabled: true }))
  assert.deepEqual([key(brightness, 'ArrowUp'), brightness.disabled], [false, true])
  unwrap(picker.configure({}))
  picker.releasePart(saturation); picker.releasePart(brightness)
  assert.deepEqual([area.tabIndex, key(area, 'ArrowUp'), place()], [0, true, [0.51, 0.01, 0]])
})

test('a gray keeps its hue on the slider, and a controlled one needs no answer for it', async (t) => {
  const { hue, picker, heard, write, place, updates } = onPage(t, { value: '#000000' }, { hue: 'hue-slider' })
  write(hue, 120)
  await settle()
  assert.deepEqual([hue.value, heard, updates()], ['120', [], 1])
  picker.handleEvent({ type: 'set-area', x: 0.333333, y: 0.456789 })
  assert.deepEqual([place(), heard.length], [[0, 0, 120], 1])
  unwrap(picker.syncControlledValues({ value: heard[0][1] }))
  assert.deepEqual([place(), hue.value], [[0.333333, 0.456789, 120], '120'])
})

test('a native input shows what a person chose until the owner has answered', async (t) => {
  const { native, opacity, picker, heard, write, hex } = onPage(t, { value: '#33669980', allowAlpha: true }, { native: 'native-input', opacity: 'alpha-slider' })
  write(native, '#ff0000')
  assert.deepEqual([heard, native.value, hex()], [[['value', '#ff000080']], '#ff0000', '#33669980'])
  await settle()
  assert.equal(native.value, '#336699')
  write(opacity, 100)
  queueMicrotask(() => { unwrap(picker.syncControlledValues({ value: '#336699' })) })
  await settle()
  assert.deepEqual([heard.at(-1), opacity.value, hex()], [['value', '#336699'], '100', '#336699'])
  unwrap(picker.configure({ readOnly: true, allowAlpha: true }, { value: '#336699' }))
  write(opacity, 10)
  await settle()
  assert.deepEqual([opacity.value, heard.length], ['100', 2])
})

test('without translucent colors nothing offers or takes an opacity', (t) => {
  const { opacity, channel, coordinate, picker, hex, text, write, emit } = onPage(t, { defaultValue: '#33669980' }, {
    opacity: 'alpha-slider', channel: { channel: 'alpha' }, coordinate: number('hsl', 'alpha'), text: 'text-input',
  })
  assert.deepEqual([hex(), [opacity, channel, coordinate].map(({ disabled }) => disabled)], ['#336699', [true, true, true]])
  assert.equal(picker.handleEvent({ type: 'set-alpha', value: 0.5 }), false)
  write(text, '#11223344')
  emit(text, 'blur')
  assert.deepEqual([hex(), text.value], ['#112233', '#112233'])
  unwrap(picker.configure({ allowAlpha: true }))
  assert.deepEqual([opacity, channel, coordinate].map(({ disabled }) => disabled), [false, false, false])
})

test('a number is not written over while it is being typed', async (t) => {
  for (const owned of [false, true]) {
    const { input, picker, heard, state, write, emit, document } = onPage(t, owned ? { value: '#8a6b3c' } : { defaultValue: '#8a6b3c' }, { input: number('oklch', 'lightness') })
    const answer = async () => {
      const last = heard.at(-1)
      if (owned && last !== undefined) unwrap(picker.syncControlledValues({ value: last[1] }))
      await settle()
    }
    input.focus()
    const before = state()
    for (const text of ['', '-', '4', '41', '41.', '41.5', '41.52']) {
      write(input, text)
      await answer()
      assert.equal(input.value, text === '-' || text === '41.' ? input.value : text, `${owned} "${text}"`)
      if (text === '') assert.equal(state(), before)
    }
    assert.equal(unwrap(getColorCoordinates(state(), 'oklch'))[0].value, 41.5)
    emit(input, 'blur')
    assert.equal(input.value, '41.5')
    // A number that is refused stays for as long as a person may still change it.
    write(input, 250)
    await answer()
    assert.equal(input.value, '250')
    emit(input, 'change')
    assert.equal(input.value, '41.5')
    write(input, '')
    emit(input, 'blur')
    assert.equal(input.value, '41.5')
    // Another color from elsewhere is shown at once.
    write(input, 50)
    await answer()
    if (owned) unwrap(picker.syncControlledValues({ value: '#ffffff' }))
    else picker.handleEvent({ type: 'set-color', value: '#ffffff' })
    assert.equal(input.value, '100')
    assert.equal(document.activeElement, input)
  }
})

test('the arrow keys step through a channel as far as the application says', async (t) => {
  const { red, green, opacity, light, picker, key, state, root } = onPage(t, { defaultValue: '#808080', allowAlpha: true, channelStep: 16 }, {
    red: { channel: 'red' }, green: number('rgb', 'green'), opacity: 'alpha-slider', light: slider('hsl', 'lightness'),
  })
  red.focus()
  assert.deepEqual([key(red, 'ArrowRight'), key(red, 'ArrowUp'), key(red, 'ArrowLeft', { altKey: true }), state().value.red], [true, true, false, 160])
  green.focus()
  assert.deepEqual([state().channel, root.getAttribute('data-channel')], ['green', 'green'])
  assert.deepEqual([key(green, 'ArrowLeft'), key(green, 'ArrowDown'), state().value.green], [false, true, 112])
  // Nothing was said of these, so the input steps by itself.
  assert.deepEqual([key(opacity, 'ArrowDown'), key(light, 'ArrowDown')], [false, false])
  unwrap(picker.configure({ allowAlpha: true, alphaStep: 51 }))
  assert.deepEqual([key(opacity, 'ArrowDown'), key(red, 'ArrowDown'), state().value.alpha, state().channel], [true, false, 204, 'alpha'])
  red.style.direction = 'rtl'
  unwrap(picker.configure({ channelStep: 10 }))
  assert.deepEqual([key(red, 'ArrowRight'), state().value.red], [true, 150])
  await settle()
  assert.equal(red.value, '150')
})

test('a typed color is kept until it is one, and Escape gives it up', async (t) => {
  const { text, picker, heard, write, emit, key, hex, document } = onPage(t, { defaultValue: '#000000' }, { text: 'text-input' })
  text.focus()
  assert.equal(key(text, 'Escape'), false)
  write(text, '#ff')
  assert.deepEqual([heard, text.value], [[['draft', '#ff']], '#ff'])
  assert.equal(key(text, 'Enter'), true)
  assert.deepEqual([read(text, 'aria-invalid'), text.validity.customError, text.value], [['true'], true, '#ff'])
  write(text, '#ff0')
  assert.deepEqual([read(text, 'aria-invalid'), text.validity.customError], [['false'], false])
  assert.equal(key(text, 'Enter', { ctrlKey: true }), false)
  key(text, 'Enter')
  assert.deepEqual([hex(), text.value], ['#ffff00', '#ffff00'])
  write(text, 'nothing')
  assert.deepEqual([key(text, 'Escape'), text.value, key(text, 'Escape')], [true, '#ffff00', false])
  write(text, 'nothing')
  emit(text, 'blur')
  assert.deepEqual([text.value, read(text, 'aria-invalid')], ['#ffff00', ['false']])
  write(text, '#123')
  unwrap(picker.configure({ readOnly: true }))
  await settle()
  assert.deepEqual([text.value, text.readOnly, document.activeElement === text], ['#ffff00', true, true])
})

test('an input method keeps the text to itself until it is done', (t) => {
  const { text, emit, key, state, picker, window } = onPage(t, { defaultValue: '#000000' }, { text: 'text-input' })
  emit(text, 'compositionstart')
  text.value = '#ff0000'
  emit(text, 'input', { isComposing: true }, window.InputEvent)
  assert.equal(key(text, 'Enter'), false)
  picker.handleEvent({ type: 'set-color', value: '#123456' })
  assert.deepEqual([state().draft, text.value], [null, '#ff0000'])
  emit(text, 'compositionend')
  assert.deepEqual([state().draft, text.value], ['#ff0000', '#ff0000'])
})

test('the owner of a typed text has the last word on it', async (t) => {
  const { text, picker, heard, write } = onPage(t, { value: '#000000', draft: null }, { text: 'text-input' })
  write(text, '#ff0000')
  assert.deepEqual([heard, text.value], [[['draft', '#ff0000']], '#ff0000'])
  await settle()
  assert.equal(text.value, '#000000')
  write(text, '#ff0')
  unwrap(picker.syncControlledValues({ value: '#000000', draft: '#ff0' }))
  await settle()
  assert.deepEqual([text.value, picker.handleEvent('commit'), heard.slice(-2)], ['#ff0', true, [['value', '#ffff00'], ['draft', null]]])
})

test('the focus goes to where the person was, or to where a color is chosen', (t) => {
  const { picker, native, text, hue, saturation, document } = onPage(t, { disabled: false }, { ...AREA, hue: 'hue-slider' })
  assert.deepEqual([native, text], [undefined, undefined])
  picker.focusCurrent()
  assert.equal(document.activeElement, saturation)
  hue.focus()
  saturation.blur()
  document.activeElement.blur()
  picker.focusCurrent()
  assert.equal(document.activeElement, hue)
  const other = onPage(t, {}, { hue: 'hue-slider', native: 'native-input', text: 'text-input' })
  other.picker.focusCurrent()
  assert.equal(other.document.activeElement, other.text)
  other.picker.releasePart(other.text)
  other.picker.focusCurrent()
  assert.equal(other.document.activeElement, other.native)
})

test('a part may be anywhere on the page, and an application may write to it', (t) => {
  const { picker, add, document, write, hex, hue, attached } = onPage(t, { defaultValue: '#ff0000' }, { hue: 'hue-slider' })
  const native = add(document.body, {}, 'input')
  picker.setPartAttributes(native, 'native-input')
  write(native, '#0000ff')
  assert.deepEqual([hex(), hue.value], ['#0000ff', '240'])
  hue.value = '3'
  picker.refresh()
  assert.equal(hue.value, '240')
  const before = attached()
  picker.setPartAttributes(native, 'native-input')
  assert.equal(attached(), before)
  picker.releasePart(native)
  write(native, '#00ff00')
  assert.equal(hex(), '#0000ff')
})

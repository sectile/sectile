import assert from 'node:assert/strict'
import test from 'node:test'
import { createTestWindow } from './happy-dom.mjs'

const browserWindow = createTestWindow({ url: 'https://sectile.dev/color' })
Object.assign(globalThis, {
  window: browserWindow,
  document: browserWindow.document,
  Node: browserWindow.Node,
  Element: browserWindow.Element,
  HTMLElement: browserWindow.HTMLElement,
  HTMLButtonElement: browserWindow.HTMLButtonElement,
  HTMLFormElement: browserWindow.HTMLFormElement,
  HTMLInputElement: browserWindow.HTMLInputElement,
  SVGElement: browserWindow.SVGElement,
  Event: browserWindow.Event,
  KeyboardEvent: browserWindow.KeyboardEvent,
  FocusEvent: browserWindow.FocusEvent,
  FormData: browserWindow.FormData,
  MutationObserver: browserWindow.MutationObserver,
  getComputedStyle: browserWindow.getComputedStyle.bind(browserWindow),
})

const { KeepAlive, createApp, createSSRApp, h, nextTick, shallowReactive } = await import('vue')
const {
  ColorPickerArea, ColorPickerAreaThumb, ColorPickerAlphaSlider, ColorPickerChannelInput, ColorPickerCoordinateInput, ColorPickerCoordinateSlider,
  ColorPickerFormatTrigger, ColorPickerHueSlider, ColorPickerNativeInput, ColorPickerRoot, ColorPickerSwatch, ColorPickerTextInput,
} = await import('../.verification-dist/color-picker.js')

const settle = async () => { for (let turn = 0; turn < 3; turn += 1) await nextTick() }

/** A color picker whose owner holds what `props` names, and answers with `answer`. */
async function onPage(t, props, render, answer = (value) => value) {
  const host = document.body.appendChild(document.createElement('div')), heard = [], errors = []
  const owned = shallowReactive({ ...props }), page = { state: undefined }
  const hear = (name) => (value) => {
    heard.push([name, value])
    if (name in props) owned[name] = answer(value, name)
  }
  const app = createApp({ render: () => h('form', [h(ColorPickerRoot, {
    ...owned, name: 'accent', 'onUpdate:modelValue': hear('modelValue'), 'onUpdate:draft': hear('draft'), 'onUpdate:format': hear('format'),
  }, { default: (state) => { page.state = state; return render(state) } })]) })
  app.config.errorHandler = (error) => { errors.push(error) }
  app.mount(host)
  t.after(() => {
    app.unmount()
    host.remove()
    assert.deepEqual(errors, [])
  })
  await settle()
  const part = (name) => host.querySelector(`[data-part="${name}"]`)
  return Object.assign(page, {
    host, app, owned, heard, part,
    submitted: () => new FormData(host.querySelector('form')).getAll('accent'),
    write: (element, value) => { element.value = value; element.dispatchEvent(new Event('input', { bubbles: true })) },
    key: (element, key, init) => {
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
      element.dispatchEvent(event)
      return event.defaultPrevented
    },
  })
}

test('a number keeps what is typed while its owner answers every key', async (t) => {
  const { part, owned, heard, write, host } = await onPage(t, { modelValue: '#8a6b3c' }, () => h(ColorPickerCoordinateInput, { format: 'oklch', coordinate: 'lightness' }))
  const input = part('coordinate-input')
  input.focus()
  for (const typed of ['', '4', '41', '41.5', '41.52']) {
    write(input, typed)
    await settle()
    assert.equal(input.value, typed)
  }
  assert.deepEqual([owned.modelValue, heard.length], [heard.at(-1)[1], 3])
  input.dispatchEvent(new Event('blur'))
  await settle()
  assert.deepEqual([input.value, host.contains(document.activeElement)], ['41.5', true])
  owned.modelValue = '#ffffff'
  await settle()
  assert.equal(input.value, '100')
})

test('a color that the owner refuses is shown as the one before', async (t) => {
  const { part, state, heard, write, key, submitted } = await onPage(t, { modelValue: '#336699', draft: null }, () => [
    h(ColorPickerNativeInput), h(ColorPickerHueSlider), h(ColorPickerTextInput),
  ], (value, name) => name === 'draft' ? value : '#336699')
  write(part('native-input'), '#ff0000')
  await settle()
  assert.deepEqual([part('native-input').value, part('hue-slider').value, heard], ['#336699', '210', [['modelValue', '#ff0000']]])
  write(part('text-input'), '#00ff00')
  await settle()
  assert.equal(part('text-input').value, '#00ff00')
  key(part('text-input'), 'Enter')
  await settle()
  assert.deepEqual([part('text-input').value, heard.slice(-2), submitted()], ['#336699', [['modelValue', '#00ff00'], ['draft', null]], ['#336699']])
  assert.equal(state.text, '#336699')
})

test('a form gets the color as soon as a person has chosen it', async (t) => {
  const page = await onPage(t, { defaultValue: '#336699', defaultFormat: 'hsl', allowAlpha: true }, () => [h(ColorPickerNativeInput), h(ColorPickerTextInput)])
  const { part, submitted, write } = page
  assert.deepEqual([part('text-input').value, submitted()], ['hsl(210, 50%, 40%)', ['#336699']])
  write(part('native-input'), '#ff0000')
  assert.deepEqual(submitted(), ['#ff0000'])
  await settle()
  assert.deepEqual([submitted(), page.state.text], [['#ff0000'], 'hsl(0, 100%, 50%)'])
})

test('the two dimensions of an area share one tab stop and the arrow keys', async (t) => {
  const page = await onPage(t, { defaultValue: '#804040' }, () => h(ColorPickerArea, null, () => [
    h(ColorPickerAreaThumb),
    h(ColorPickerCoordinateSlider, { format: 'hsv', coordinate: 'saturation', 'aria-label': '채도' }),
    h(ColorPickerCoordinateSlider, { format: 'hsv', coordinate: 'value' }),
    h(ColorPickerCoordinateSlider, { format: 'hsv', coordinate: 'hue' }),
  ]))
  const { host, key, part } = page, [saturation, brightness, hue] = host.querySelectorAll('[data-part="coordinate-slider"]')
  assert.deepEqual([part('area').tabIndex, saturation.tabIndex, brightness.tabIndex], [-1, 0, -1])
  assert.deepEqual([saturation, brightness, hue].map((input) => [input.dataset.coordinate, input.getAttribute('aria-label'), input.getAttribute('aria-orientation')]),
    [['saturation', '채도', 'horizontal'], ['value', 'Brightness', 'vertical'], ['hue', 'Hue', null]])
  saturation.focus()
  assert.equal(key(saturation, 'ArrowUp'), true)
  await settle()
  assert.deepEqual([document.activeElement === brightness, saturation.tabIndex, brightness.tabIndex], [true, -1, 0])
  assert.equal(Math.round(page.state.area.y * 100), 51)
  assert.equal(brightness.getAttribute('aria-valuetext'), '50% saturation, 51% brightness')
  assert.equal(key(hue, 'ArrowUp'), false)
})

test('an opacity comes only when the application asks for it, and a named step is that of the keys', async (t) => {
  const page = await onPage(t, { modelValue: '#33669980', allowAlpha: false }, () => [
    h(ColorPickerAlphaSlider), h(ColorPickerChannelInput, { channel: 'red' }), h(ColorPickerTextInput),
  ])
  const { owned, part, key, heard, write } = page
  assert.deepEqual([part('alpha-slider').disabled, page.state.value.alpha, owned.modelValue], [true, 255, '#336699'])
  assert.equal(key(part('channel-input'), 'ArrowUp'), false)
  owned.allowAlpha = true
  owned.channelStep = 16
  await settle()
  assert.deepEqual([part('alpha-slider').disabled, key(part('channel-input'), 'ArrowUp')], [false, true])
  await settle()
  write(part('alpha-slider'), '50')
  await settle()
  assert.deepEqual([heard.at(-1)[1], part('alpha-slider').value, part('text-input').value], ['#43669980', '50', '#43669980'])
})

test('another format is shown also in a color that is only read, and never in a disabled one', async (t) => {
  const page = await onPage(t, { defaultValue: '#336699', readonly: true, disabled: false }, () => h(ColorPickerFormatTrigger, { format: 'hsl' }, () => 'HSL'))
  const { owned, part, heard } = page
  part('format-trigger').click()
  await settle()
  assert.deepEqual([page.state.text, heard, part('format-trigger').getAttribute('aria-pressed')], ['hsl(210, 50%, 40%)', [['format', 'hsl']], 'true'])
  owned.disabled = true
  await settle()
  assert.deepEqual([part('format-trigger').disabled, part('root').getAttribute('aria-disabled')], [true, 'true'])
})

test('a swatch follows what it is, and what its image says of itself', async (t) => {
  const { owned, host } = await onPage(t, { modelValue: '#112233' }, () => [
    h(ColorPickerSwatch), h(ColorPickerSwatch, { as: 'div' }), h(ColorPickerSwatch, null, () => 'Ink'),
    h(ColorPickerSwatch, { asChild: true }, () => h('img', { alt: 'Ink' })), h(ColorPickerSwatch, { role: 'img', 'aria-labelledby': 'name' }),
  ])
  const read = () => [...host.querySelectorAll('[data-part="swatch"]')].map((swatch) => [swatch.getAttribute('role'), swatch.getAttribute('aria-label')])
  assert.deepEqual(read(), [['img', '#112233'], ['img', '#112233'], [null, null], [null, null], ['img', null]])
  owned.modelValue = '#445566'
  await settle()
  assert.deepEqual(read(), [['img', '#445566'], ['img', '#445566'], [null, null], [null, null], ['img', null]])
})

test('a color picker that is kept alive gives its page back and takes it up again', async () => {
  const host = document.body.appendChild(document.createElement('div')), shown = shallowReactive({ picker: true })
  const Picker = { render: () => h(ColorPickerRoot, { defaultValue: '#336699' }, () => [h(ColorPickerTextInput), h(ColorPickerNativeInput)]) }
  const app = createApp({ render: () => h(KeepAlive, null, () => shown.picker ? h(Picker) : h('p')) })
  app.mount(host)
  await settle()
  const native = host.querySelector('[data-part="native-input"]'), text = host.querySelector('[data-part="text-input"]')
  shown.picker = false
  await settle()
  native.value = '#ff0000'
  native.dispatchEvent(new Event('input', { bubbles: true }))
  shown.picker = true
  await settle()
  assert.deepEqual([native.value, text.value, host.contains(native)], ['#336699', '#336699', true])
  native.value = '#ff0000'
  native.dispatchEvent(new Event('input', { bubbles: true }))
  await settle()
  assert.equal(text.value, '#ff0000')
  app.unmount()
  host.remove()
})

test('a rendered page takes up what the server wrote without a mismatch', async () => {
  const { renderToString } = await import('vue/server-renderer'), warnings = []
  const render = () => h(ColorPickerRoot, { defaultValue: '#336699', label: 'Accent' }, () => [
    h(ColorPickerArea, null, () => [h(ColorPickerCoordinateSlider, { format: 'hsv', coordinate: 'saturation' }), h(ColorPickerCoordinateSlider, { format: 'hsv', coordinate: 'value' })]),
    h(ColorPickerHueSlider), h(ColorPickerTextInput), h(ColorPickerSwatch), h(ColorPickerFormatTrigger, { format: 'hex' }, () => 'Hex'),
  ])
  const host = document.body.appendChild(document.createElement('div'))
  host.innerHTML = await renderToString(createSSRApp({ render }))
  const read = () => [...host.querySelectorAll('input')].map(({ value }) => value), before = read()
  const app = createSSRApp({ render })
  app.config.warnHandler = (message) => { warnings.push(message) }
  app.mount(host)
  await settle()
  assert.deepEqual([before, read(), warnings], [['67', '60', '210', '#336699'], ['67', '60', '210', '#336699'], []])
  app.unmount()
  host.remove()
})

import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { Window } from 'happy-dom'

globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__ ??= { emit() {} }
const window = new Window({ url: 'https://sectile.test/number-format' })
after(async () => {
  await window.happyDOM.abort()
  await window.happyDOM.close()
})
Object.assign(globalThis, {
  window, document: window.document, Node: window.Node, Element: window.Element, HTMLElement: window.HTMLElement,
  HTMLInputElement: window.HTMLInputElement, HTMLTextAreaElement: window.HTMLTextAreaElement, HTMLSelectElement: window.HTMLSelectElement,
  HTMLButtonElement: window.HTMLButtonElement, HTMLFormElement: window.HTMLFormElement, HTMLFieldSetElement: window.HTMLFieldSetElement,
  SVGElement: window.SVGElement, FormData: window.FormData, Event: window.Event, KeyboardEvent: window.KeyboardEvent, getComputedStyle: window.getComputedStyle.bind(window),
  MutationObserver: window.MutationObserver, ResizeObserver: window.ResizeObserver, IntersectionObserver: window.IntersectionObserver,
  requestAnimationFrame: window.requestAnimationFrame.bind(window), cancelAnimationFrame: window.cancelAnimationFrame.bind(window),
})
window.matchMedia ??= () => ({ matches: false, addEventListener() {}, removeEventListener() {} })
const { createApp, createSSRApp, h, ref } = await import('vue')
const { renderToString } = await import('vue/server-renderer')
const { AppProvider, Form, FormField, NumberField, QuantityField } = await import('@sectile/opus')

const settle = () => new Promise(resolve => setTimeout(resolve, 5))
const price = { style: 'currency', currency: 'KRW' }

async function mount(t, render) {
  const container = document.createElement('div'), errors = []
  document.body.append(container)
  const app = createApp({ render })
  app.config.errorHandler = error => errors.push(error)
  app.mount(container)
  t.after(() => { app.unmount(); container.remove(); assert.deepEqual(errors, []) })
  await settle()
  const input = container.querySelector('input')
  return {
    container, input,
    async type(text) { input.focus(); input.value = text; input.dispatchEvent(new Event('input', { bubbles: true })); await settle() },
    async blur() { input.blur(); await settle() },
  }
}

const fields = {
  NumberField: (value, props) => h(NumberField, { defaultValue: value, ...props }),
  QuantityField: (value, props) => h(QuantityField, { unit: 'kilogram', defaultValue: { value, unit: 'kilogram' }, ...props }),
}

for (const [name, field] of Object.entries(fields)) {
  test(`${name} shows its number in the locale of the app unless the format names one`, async t => {
    const locale = ref('ko-KR')
    // Each render writes another options object, as a template does.
    const render = () => h(AppProvider, { locale: locale.value }, () => field('1234567.5', { format: { minimumFractionDigits: 2 } }))
    assert.match(await renderToString(createSSRApp({ render })), /value="1,234,567\.50"/u)
    const { input, type, blur } = await mount(t, render)
    assert.equal(input.value, '1,234,567.50')
    locale.value = 'de-DE'; await settle()
    assert.equal(input.value, '1.234.567,50')
    await type('2.000,'); locale.value = 'en-IN'; await settle()
    assert.equal(input.value, '2000.', 'a number that is being typed stays the same one in another format')
    await blur(); await settle()
    assert.equal(input.value, '2,000.00')
    const own = await mount(t, () => h(AppProvider, { locale: 'ko-KR' }, () => field('1234567.5', { format: { locale: 'de-DE' } })))
    assert.equal(own.input.value, '1.234.567,5')
  })

  test(`${name} without a format keeps plain text in every locale`, async t => {
    const { input } = await mount(t, () => h(AppProvider, { locale: 'de-DE' }, () => field('1234567.5')))
    assert.equal(input.value, '1234567.5')
  })
}

test('the clear button of a number follows the text that shows, also after a text was given up', async t => {
  for (const [held, typed, shown] of [['5', '', true], [null, '7', false]]) {
    const { container, input, type, blur } = await mount(t, () => h(NumberField, { modelValue: held, clearable: true }))
    const press = async key => { input.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })); await settle() }
    const clears = () => !container.querySelector('button').classList.contains('opus-clear-button--hidden')
    assert.equal(clears(), shown)
    // The owner keeps its value, so every way out of the edit brings its text back without an event of the input.
    for (const leave of [() => press('Escape'), () => press('Enter'), blur]) {
      await type(typed)
      assert.equal(clears(), !shown, 'it follows what is typed')
      await leave()
      assert.deepEqual([input.value, clears()], [held ?? '', shown])
    }
  }
})

test('a quantity shows its units in a list, and its form and its unit system decide on the first one', async t => {
  const events = [], system = ref('metric')
  const { container, input, type } = await mount(t, () => h(Form, {}, () => h(QuantityField, {
    unit: 'metre', unitSystem: system.value, defaultValue: { value: '1', unit: 'metre' }, displayUnits: ['metre', 'centimetre'], label: 'Length',
    'onUpdate:displayUnit': unit => events.push(unit), 'onUpdate:modelValue': value => events.push(value.value),
  })))
  const trigger = () => container.querySelector('[data-scope="select"][data-part="trigger"]')
  const shown = () => [input.value, trigger().textContent.replace('Length display unit', '').trim()]
  const choose = async label => {
    trigger().focus(); trigger().click(); await settle()
    const item = [...document.querySelectorAll('[role="option"]')].find(option => option.textContent.trim() === label)
    item.click(); await settle()
  }
  await type('2.5'); await choose('cm')
  assert.deepEqual([events.splice(0), shown()], [['2.5', 'centimetre'], ['250', 'cm']])
  container.querySelector('form').reset(); await settle()
  assert.deepEqual(shown(), ['1', 'm'])
  // Nobody chose a unit, so the one of the unit system shows.
  system.value = 'us-customary'; await settle()
  assert.deepEqual([shown(), events], [['3.280839895013', 'ft'], []])
})

test('a formatted price commits a plain decimal, names its bounds in the format and clears', async t => {
  const value = ref('1000000')
  const { container, input, type, blur } = await mount(t, () => h(AppProvider, { locale: 'ko-KR' }, () => h(Form, {}, () => h(FormField, { name: 'price', label: 'Price' }, () => h(NumberField, {
    modelValue: value.value, format: price, max: '5000000', clearable: true, 'onUpdate:modelValue': next => { value.value = next },
  })))))
  assert.equal(input.value, '₩1,000,000')
  await type('₩2,500,000'); await blur()
  assert.deepEqual([value.value, input.value], ['2500000', '₩2,500,000'])
  await type('9000000'); container.querySelector('form').requestSubmit(); await settle()
  assert.equal(container.querySelector('.opus-form-field__error').textContent.trim(), 'Enter ₩5,000,000 or less.')
  await type('₩100,000'); await blur()
  assert.deepEqual([value.value, input.value], ['100000', '₩100,000'])
  container.querySelector('button').click(); await settle()
  assert.deepEqual([value.value, input.value], [null, ''])
})

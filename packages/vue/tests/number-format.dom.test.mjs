import assert from 'node:assert/strict'
import test from 'node:test'
import { createTestWindow } from './happy-dom.mjs'

const browserWindow = createTestWindow({ url: 'http://localhost/' })
Object.assign(globalThis, {
  window: browserWindow, document: browserWindow.document, Node: browserWindow.Node, Element: browserWindow.Element,
  HTMLElement: browserWindow.HTMLElement, HTMLInputElement: browserWindow.HTMLInputElement, HTMLSelectElement: browserWindow.HTMLSelectElement,
  HTMLFormElement: browserWindow.HTMLFormElement, HTMLTextAreaElement: browserWindow.HTMLTextAreaElement, SVGElement: browserWindow.SVGElement,
  FormData: browserWindow.FormData, SubmitEvent: browserWindow.SubmitEvent, Event: browserWindow.Event, KeyboardEvent: browserWindow.KeyboardEvent,
  FocusEvent: browserWindow.FocusEvent, CompositionEvent: browserWindow.CompositionEvent, MutationObserver: browserWindow.MutationObserver,
})

const { createApp, createSSRApp, h, nextTick, ref, shallowRef } = await import('vue')
const { renderToString } = await import('vue/server-renderer')
const { createNumberFieldFormat } = await import('@sectile/core/number-field-format')
const { createUnitRegistry } = await import('@sectile/core/units')
const { FormField, FormRoot } = await import('../.verification-dist/form.js')
const { NumberField } = await import('../.verification-dist/number-field.js')
const { QuantityFieldInput, QuantityFieldRoot } = await import('../.verification-dist/quantity-field.js')

const won = createNumberFieldFormat({ locale: 'ko-KR', style: 'currency', currency: 'KRW' })
const german = createNumberFieldFormat({ locale: 'de-DE' }), english = createNumberFieldFormat({ locale: 'en-US' })
const registry = createUnitRegistry([
  { id: 'gram', symbol: 'g', dimension: { mass: 1 }, scale: '1' },
  { id: 'kilogram', symbol: 'kg', dimension: { mass: 1 }, scale: '1000' },
])
const settle = () => new Promise(resolve => setTimeout(resolve, 5))

/** Both fields hold a decimal in a model and take a format in their policies. */
const fields = {
  NumberField: {
    view: ({ value, format, update, policies }) => h(NumberField, {
      modelValue: value, policies: { ...policies, ...(format && { format }) }, 'onUpdate:modelValue': update,
    }),
    uncontrolled: (value, format) => h(NumberField, { defaultValue: value, policies: { format } }),
  },
  QuantityField: {
    view: ({ value, format, update, policies }) => h(QuantityFieldRoot, {
      modelValue: value === null ? null : { value, unit: 'gram' }, policies: { registry, canonicalUnit: 'gram', ...policies, ...(format && { format }) },
      'onUpdate:modelValue': next => update?.(next?.value ?? null),
    }, () => h(QuantityFieldInput)),
    uncontrolled: (value, format) => h(QuantityFieldRoot, { defaultValue: { value, unit: 'gram' }, policies: { registry, canonicalUnit: 'gram', format } }, () => h(QuantityFieldInput)),
  },
}

async function mount(t, render, { html, create = createApp } = {}) {
  const host = document.createElement('div'), problems = []
  if (html !== undefined) host.innerHTML = html
  document.body.append(host)
  const app = create({ render })
  app.config.errorHandler = error => problems.push(error)
  app.config.warnHandler = message => problems.push(message)
  app.mount(host)
  t.after(() => { app.unmount(); host.remove(); assert.deepEqual(problems, []) })
  await settle()
  const input = host.querySelector('input')
  return {
    host, input,
    async type(text) {
      input.focus(); input.value = text; input.dispatchEvent(new Event('input', { bubbles: true })); await nextTick()
    },
    async focus() { input.focus(); await settle() },
    async blur() { input.blur(); await settle() },
  }
}

for (const [name, { view, uncontrolled }] of Object.entries(fields)) {
  test(`${name} renders the format on the server and keeps it through hydration`, async t => {
    const render = () => uncontrolled('1234567', won), html = await renderToString(createSSRApp({ render }))
    assert.match(html, /value="₩1,234,567"/u)
    const { input, focus, blur } = await mount(t, render, { html, create: createSSRApp })
    assert.equal(input.value, '₩1,234,567')
    await focus(); assert.equal(input.value, '1234567')
    await blur(); assert.equal(input.value, '₩1,234,567')
  })

  test(`${name} proposes plain decimals and shows the answer of its owner in the format`, async t => {
    const value = ref('1000'), proposals = []
    let accept = true
    const { input, type, focus, blur } = await mount(t, () => view({ value: value.value, format: won, update: next => { proposals.push(next); if (accept) value.value = next } }))
    await focus(); await blur()
    assert.deepEqual([input.value, proposals], ['₩1,000', []])
    await type('₩2,500'); await blur()
    assert.deepEqual([input.value, proposals], ['₩2,500', ['2500']])
    accept = false
    await type('9000'); await blur()
    assert.deepEqual([input.value, proposals], ['₩2,500', ['2500', '9000']])
    value.value = '30000'; await settle()
    assert.equal(input.value, '₩30,000')
    await focus(); value.value = '40000'; await settle()
    assert.equal(input.value, '40000')
    await blur(); value.value = null; await settle()
    assert.equal(input.value, '')
  })

  test(`${name} takes another format at once, also for a number that is still being typed`, async t => {
    const value = ref('1234.5'), format = shallowRef(german)
    const { input, type, focus, blur } = await mount(t, () => view({ value: value.value, format: format.value, update: next => { value.value = next } }))
    assert.equal(input.value, '1.234,5')
    format.value = english; await settle()
    assert.equal(input.value, '1,234.5')
    await focus(); format.value = german; await settle()
    assert.equal(input.value, '1234,5', 'the text to edit follows as well')
    await type('1.500'); format.value = english; await settle()
    assert.deepEqual([value.value, input.value], ['1234.5', '1500'], 'the same number, which the text would no longer say')
    await blur(); await settle()
    assert.deepEqual([value.value, input.value], ['1500', '1,500'])
    format.value = undefined; await settle()
    assert.equal(input.value, '1500')
    await type('2500.5'); format.value = german; await settle()
    assert.deepEqual([value.value, input.value], ['1500', '2500,5'])
    await blur(); await settle()
    assert.deepEqual([value.value, input.value], ['2500.5', '2.500,5'])
    await type('zwölf'); format.value = english; await settle()
    assert.equal(input.value, 'zwölf', 'a text that says no number stays as it was typed')
  })

  test(`${name} keeps its text when only other policies change`, async t => {
    const max = ref('5000'), value = ref('1234.5')
    const { input, focus, type, blur } = await mount(t, () => view({ value: value.value, format: german, policies: { max: max.value }, update: next => { value.value = next } }))
    max.value = '6000'; await settle()
    assert.equal(input.value, '1.234,5')
    await focus(); max.value = '7000'; await settle()
    assert.equal(input.value, '1234,5')
    await type('6.500,'); max.value = '8000'; await settle()
    assert.equal(input.value, '6.500,')
    await blur()
    assert.deepEqual([value.value, input.value], ['6500', '6.500'])
  })

  test(`${name} in a FormField is dirty only after an edit, and a reset brings the format back`, async t => {
    const { host, input, focus, type, blur } = await mount(t, () => h(FormRoot, {}, () => h(FormField, { name: 'amount' }, {
      default: ({ dirty }) => [uncontrolled('1234.5', createNumberFieldFormat({ locale: 'de-DE', maximumFractionDigits: 0 })), h('output', String(dirty))],
    })))
    const dirty = () => host.querySelector('output').textContent
    assert.deepEqual([input.value, dirty()], ['1.235', 'false'])
    await focus(); assert.deepEqual([input.value, dirty()], ['1234,5', 'false'])
    await blur(); assert.deepEqual([input.value, dirty()], ['1.235', 'false'])
    await type('2000'); await blur(); assert.deepEqual([input.value, dirty()], ['2.000', 'true'])
    await type('1.234,50'); await blur(); assert.deepEqual([input.value, dirty()], ['1.235', 'false'])
    await type('99'); host.querySelector('form').reset(); await settle()
    assert.deepEqual([input.value, dirty()], ['1234,5', 'false'], 'the field still has the focus')
    await blur(); assert.equal(input.value, '1.235')
  })
}

test('NumberField commands answer with plain decimals and leave the format on the screen', async t => {
  let field
  const { input, focus } = await mount(t, () => h(NumberField, { defaultValue: '1000', policies: { format: won }, ref: value => { field = value } }))
  assert.deepEqual(await field.stepBy('500'), { status: 'accepted', value: '1500' })
  assert.equal(input.value, '₩1,500')
  assert.equal(field.getText(), '1500')
  await focus()
  assert.deepEqual(await field.commitValue('2500'), { status: 'accepted', value: '2500' })
  assert.equal(input.value, '2500')
  assert.deepEqual(await field.clear(), { status: 'accepted', value: null })
  assert.equal(input.value, '')
})

import assert from 'node:assert/strict'
import test from 'node:test'
import { createTestWindow } from './happy-dom.mjs'

const browserWindow = createTestWindow({ url: 'http://localhost/' })
Object.assign(globalThis, {
  window: browserWindow, document: browserWindow.document, Node: browserWindow.Node, Element: browserWindow.Element,
  HTMLElement: browserWindow.HTMLElement, HTMLInputElement: browserWindow.HTMLInputElement, HTMLFormElement: browserWindow.HTMLFormElement,
  HTMLTextAreaElement: browserWindow.HTMLTextAreaElement, SVGElement: browserWindow.SVGElement, FormData: browserWindow.FormData,
  SubmitEvent: browserWindow.SubmitEvent, Event: browserWindow.Event, KeyboardEvent: browserWindow.KeyboardEvent,
  FocusEvent: browserWindow.FocusEvent, CompositionEvent: browserWindow.CompositionEvent, MutationObserver: browserWindow.MutationObserver,
})

const { createApp, defineComponent, h, nextTick, ref } = await import('vue')
const { FormField, FormMessage, FormRoot } = await import('../.verification-dist/form.js')
const { provideFormControlMessages } = await import('../.verification-dist/form-boundary.js')
const { TelField } = await import('../.verification-dist/tel-field.js')
const { NumberField } = await import('../.verification-dist/number-field.js')
const { SpinButtonInput, SpinButtonRoot } = await import('../.verification-dist/spin-button.js')
const { createStandardQuantityPolicies, QuantityFieldInput, QuantityFieldRoot } = await import('../.verification-dist/quantity-field.js')
const { ColorPickerRoot, ColorPickerTextInput } = await import('../.verification-dist/color-picker.js')
const { DateField } = await import('../.verification-dist/temporal/date-field.js')
const { TimeField } = await import('../.verification-dist/temporal/time-field.js')
const { DateRangeFieldEndInput, DateRangeFieldRoot, DateRangeFieldStartInput } = await import('../.verification-dist/temporal/date-range-field.js')

const settle = () => new Promise(resolve => setTimeout(resolve, 5))
const day = (month, date) => ({ year: 2026, month, day: date })

/** Each control: a render function for its `modelValue` props, a value, a typed text, and what the form sends for it. */
const controls = {
  phone: [props => h(TelField, { name: 'x', ...props }), null, ['010 1234 5678'], '01012345678'],
  number: [props => h(NumberField, { name: 'x', ...props }), null, ['12'], '12'],
  spin: [props => h(SpinButtonRoot, { min: 0, max: 10, ...props }, () => h(SpinButtonInput, { name: 'x' })), '0', ['7'], '7'],
  quantity: [props => h(QuantityFieldRoot, { policies: createStandardQuantityPolicies('metre'), ...props }, () => h(QuantityFieldInput, { name: 'x' })), null, ['3'], '3'],
  color: [props => h(ColorPickerRoot, { name: 'x', ...props }, () => h(ColorPickerTextInput)), '#000000', ['#ff0000'], '#ff0000'],
  date: [props => h(DateField, { name: 'x', ...props }), null, ['2026-05-05'], '2026-05-05'],
  time: [props => h(TimeField, { name: 'x', precision: 'minute', ...props }), null, ['09:30'], '09:30'],
  dateRange: [props => h(DateRangeFieldRoot, props, () => [h(DateRangeFieldStartInput, { name: 'x' }), h(DateRangeFieldEndInput, { name: 'x' })]),
    { start: day(5, 1), end: day(5, 9) }, ['2026-05-01', '2026-05-05'], '2026-05-01,2026-05-05'],
}

async function mount(t, render) {
  const host = document.createElement('div'), errors = []
  document.body.append(host)
  const app = createApp({ render })
  app.config.errorHandler = error => errors.push(error)
  app.mount(host)
  t.after(() => { app.unmount(); host.remove() })
  await settle()
  const inputs = [...host.querySelectorAll('input:not([type=hidden])')]
  return {
    host, errors, inputs, form: host.querySelector('form'),
    // The last input still holds its text when the form submits.
    async type(texts) {
      for (const [index, text] of texts.entries()) {
        inputs[index].focus(); inputs[index].value = text; inputs[index].dispatchEvent(new Event('input', { bubbles: true }))
        await settle()
      }
    },
    async submit() { host.querySelector('form').requestSubmit(); await settle(); await settle() },
  }
}

const read = form => new FormData(form).getAll('x').join()
const forms = {
  'a Form': (sent, control) => h(FormRoot, { onSubmit: event => { event.preventDefault(); sent.push(event.formData.getAll('x').join()) } }, () =>
    h(FormField, { name: 'x' }, () => control)),
  'a native form': (sent, control) => h('form', { onSubmit: event => { event.preventDefault(); sent.push(read(event.target)) } }, [control]),
}

for (const [kind, form] of Object.entries(forms)) for (const [name, [render, initial, texts, value]] of Object.entries(controls)) {
  test(`${name} in ${kind}: a text that was just typed is sent once`, async t => {
    const sent = []
    const free = await mount(t, () => form(sent, render(initial === null ? {} : { defaultValue: initial })))
    await free.type(texts); await free.submit()
    assert.deepEqual([sent, free.errors], [[value], []], 'without an owner')

    const model = ref(initial), owned = await mount(t, () => form(sent, render({ modelValue: model.value, 'onUpdate:modelValue': next => { model.value = next } })))
    await owned.type(texts); await owned.submit()
    assert.deepEqual([sent, owned.errors], [[value, value], []], 'with an owner that takes the value')
  })

  test(`${name} in ${kind}: a refused text and a value its owner keeps out are not sent`, async t => {
    const sent = []
    const free = await mount(t, () => form(sent, render(initial === null ? {} : { defaultValue: initial })))
    await free.type([...texts.slice(0, -1), 'x']); await free.submit()
    const last = free.inputs[texts.length - 1]
    assert.deepEqual([sent, last.value, free.errors], [[], 'x', []])
    assert.ok(document.activeElement === last, 'the refused text has the focus')

    const kept = await mount(t, () => form(sent, render({ modelValue: initial })))
    await kept.type(texts); await kept.submit()
    assert.deepEqual([sent, kept.errors], [[], []])
  })
}

test('a refused text is worded by the control, then by its FormField, then in English', async t => {
  const Worded = defineComponent({
    setup(_, { slots }) {
      provideFormControlMessages((issue, { max }) => issue === 'out-of-range' ? `control: at most ${max}` : '')
      return () => slots.default?.()
    },
  })
  const number = () => h(NumberField, { policies: { max: '10' } })
  const shown = async (props, control) => {
    const { host, submit, type } = await mount(t, () => h(FormRoot, {}, () => h(FormField, { name: 'x', ...props }, () => [control(), h(FormMessage)])))
    const seen = []
    for (const text of ['50', 'x', '1']) {
      await type([text]); await submit()
      seen.push(host.querySelector('[data-part="message"]').textContent)
    }
    return seen
  }
  const messages = issue => `field: ${issue}`
  assert.deepEqual(await shown({ messages }, () => h(Worded, null, number)), ['control: at most 10', 'field: invalid-format', ''])
  assert.deepEqual(await shown({ messages }, number), ['field: out-of-range', 'field: invalid-format', ''])
  const [outside, unreadable, none] = await shown({}, number)
  assert.match(outside, /maximum/u); assert.match(unreadable, /^\w+ .*\.$/u); assert.equal(none, '')
})

test('a Form waits for an owner that answers later, and a reset ends the wait', async t => {
  const sent = [], model = ref(null)
  let answer = next => { void nextTick(() => { model.value = next }) }
  const { form, inputs, submit, type } = await mount(t, () => forms['a Form'](sent, h(NumberField, {
    modelValue: model.value, 'onUpdate:modelValue': next => answer(next),
  })))
  await type(['12']); await submit()
  assert.deepEqual([sent, model.value], [['12'], '12'], 'an answer in a later microtask is waited for')
  const late = []
  answer = next => { late.push(next) }
  await type(['13']); await submit()
  // The owner did not answer by the next task, so it kept its value at that time.
  assert.deepEqual([sent, late], [['12'], ['13']])
  model.value = '13'; await settle(); await submit()
  assert.deepEqual(sent, ['12', '13'])
  answer = next => { model.value = next }
  await type(['15']); form.requestSubmit(); form.reset(); await settle()
  assert.deepEqual(sent, ['12', '13'], 'a reset ends the submission that waited')
  assert.equal(inputs[0].validationMessage, '')
})

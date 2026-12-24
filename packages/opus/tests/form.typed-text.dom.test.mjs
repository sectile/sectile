import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { Window } from 'happy-dom'

globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__ ??= { emit() {} }
const window = new Window({ url: 'https://sectile.test/form-typed-text' })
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
const { createApp, h, ref } = await import('vue')
const O = await import('@sectile/opus')

const settle = () => new Promise(resolve => setTimeout(resolve, 5))
const date = (year, month, day) => ({ year, month, day })
const time = hour => ({ hour, minute: 0, second: 0, millisecond: 0 })
const year = { min: date(2026, 1, 1), max: date(2026, 12, 31) }
const metres = { unit: 'metre' }

/** One control in a form; `model` gives the control its `modelValue`. */
async function mount(t, component, { props = {}, messages, model, slots } = {}) {
  const container = document.createElement('div'), sent = [], errors = []
  document.body.append(container)
  const app = createApp({ render: () => h(O.AppProvider, messages ? { messages } : {}, () =>
    h(O.Form, { submit: ({ formData }) => { sent.push([...formData.values()]) } }, () =>
      h(O.FormField, { name: 'x', label: 'x' }, () => h(component, { ...props, ...model?.() }, slots)))) })
  app.config.errorHandler = error => errors.push(error)
  app.mount(container)
  t.after(() => { app.unmount(); container.remove() })
  await settle()
  const inputs = [...container.querySelectorAll('input:not([type=hidden])')].filter(input => input.type !== 'range')
  return {
    sent, errors, inputs,
    message: () => container.querySelector('.opus-form-field__error').textContent.trim(),
    async type(texts) {
      for (const [index, text] of texts.entries()) {
        inputs[index].focus(); inputs[index].value = text; inputs[index].dispatchEvent(new Event('input', { bubbles: true }))
        await settle()
      }
    },
    async submit() { container.querySelector('form').requestSubmit(); await settle() },
  }
}

/** Texts a control cannot take: the component, its props, the text of each input, the messages, and the input to correct. */
const refused = {
  phone: [O.TelField, {}, ['abc'], 'Enter a valid phone number.', '전화번호 형식이 올바르지 않습니다.'],
  date: [O.DateField, {}, ['13/45/2026'], 'Enter a valid value as MM/DD/YYYY.', '올바른 값을 MM/DD/YYYY 형식으로 입력하세요.'],
  dateOutside: [O.DateField, year, ['01/01/2030'], 'Choose a value from 01/01/2026 to 12/31/2026.', '01/01/2026부터 12/31/2026까지 입력할 수 있습니다.'],
  dateEarly: [O.DateField, { min: year.min }, ['01/01/2020'], 'Choose 01/01/2026 or later.', '01/01/2026 이후로 입력하세요.'],
  dateLate: [O.DateField, { max: year.max }, ['01/01/2030'], 'Choose 12/31/2026 or earlier.', '12/31/2026 이전으로 입력하세요.'],
  dateExcluded: [O.DateField, { unavailable: () => true }, ['05/05/2026'], 'This value is not available.', '선택할 수 없는 값입니다.'],
  month: [O.DateField, { granularity: 'month' }, ['x'], 'Enter a valid value as YYYY-MM.', '올바른 값을 YYYY-MM 형식으로 입력하세요.'],
  time: [O.TimeField, {}, ['x'], 'Enter a valid value as hh:mm AM/PM.', '올바른 값을 hh:mm AM/PM 형식으로 입력하세요.'],
  timeOutside: [O.TimeField, { min: time(9), max: time(18) }, ['08:00 PM'], 'Choose a value from 09:00 AM to 06:00 PM.', '09:00 AM부터 06:00 PM까지 입력할 수 있습니다.'],
  dateTime: [O.DateTimeField, {}, ['x'], 'Enter a valid value as MM/DD/YYYY, hh:mm AM/PM.', '올바른 값을 MM/DD/YYYY, hh:mm AM/PM 형식으로 입력하세요.'],
  halfDates: [O.DateRangeField, {}, ['05/05/2026'], 'Choose both the start and the end.', '시작과 종료를 모두 선택하세요.', 1],
  halfTimes: [O.TimeRangeField, { precision: 'minute' }, ['09:00 AM'], 'Choose both the start and the end.', '시작과 종료를 모두 선택하세요.', 1],
  rangeEnd: [O.DateRangeField, {}, ['05/05/2026', 'x'], 'Enter a valid value as MM/DD/YYYY.', '올바른 값을 MM/DD/YYYY 형식으로 입력하세요.', 1],
  reversed: [O.DateRangeField, {}, ['05/05/2026', '05/01/2026'], 'The end must not be before the start.', '종료가 시작보다 빠를 수 없습니다.', 1],
  number: [O.NumberField, {}, ['x'], 'Enter a number.', '숫자를 입력하세요.'],
  numberLow: [O.NumberField, { min: '10' }, ['5'], 'Enter 10 or more.', '10 이상으로 입력하세요.'],
  numberHigh: [O.NumberField, { max: '10' }, ['50'], 'Enter 10 or less.', '10 이하로 입력하세요.'],
  quantity: [O.QuantityField, metres, ['x'], 'Enter a number.', '숫자를 입력하세요.'],
  quantityOutside: [O.QuantityField, { ...metres, min: '1', max: '3' }, ['9'], 'Enter 1 to 3.', '1 이상 3 이하로 입력하세요.'],
  spin: [O.SpinButton, { min: 0, max: 10 }, ['x'], 'Enter a number.', '숫자를 입력하세요.'],
  spinStep: [O.SpinButton, { min: 0, max: 10, step: 2 }, ['3'], 'Enter a value in steps of 2.', '2 단위로 입력하세요.'],
  spinOutside: [O.SpinButton, { min: 0, max: 10 }, ['30'], 'Enter 0 to 10.', '0 이상 10 이하로 입력하세요.'],
  color: [O.ColorPicker, { defaultValue: '#ff0000' }, ['x'], 'Enter a valid color.', '올바른 색상 값을 입력하세요.'],
}

for (const [name, [component, props, texts, english, korean, correct = 0]] of Object.entries(refused)) {
  test(`${name}: a refused text keeps the form, explains itself and takes the focus`, async t => {
    for (const [messages, expected] of [[undefined, english], [O.koMessages, korean]]) {
      const control = await mount(t, component, { props, messages })
      await control.type(texts)
      await control.submit()
      assert.equal(control.message(), expected)
      assert.ok(document.activeElement === control.inputs[correct], 'the input to correct has the focus')
      assert.deepEqual(control.inputs.map(input => input.value), [...texts, ...control.inputs.slice(texts.length).map(() => '')], 'the typed text stays')
      assert.deepEqual([control.sent, control.errors], [[], []])
    }
  })
}

const black = '#000000'
/** Texts a control takes: the component, its props, the text of each input, what the form sends, and a value to start from. */
const taken = {
  phone: [O.TelField, {}, ['010 1234 5678'], ['01012345678']],
  date: [O.DateField, {}, ['05/05/2026'], ['05/05/2026']],
  month: [O.DateField, { granularity: 'month' }, ['2026-05'], ['2026-05']],
  time: [O.TimeField, {}, ['09:30'], ['09:30 AM']],
  dateTime: [O.DateTimeField, {}, ['05/05/2026, 09:30 AM'],['05/05/2026, 09:30 AM']],
  dateRange: [O.DateRangeField, {}, ['05/05/2026', '05/09/2026'], ['05/05/2026', '05/09/2026']],
  dateTimeRange: [O.DateTimeRangeField, {}, ['05/05/2026', '09:00', '05/06/2026', '10:00'], ['05/05/2026', '09:00 AM', '05/06/2026', '10:00 AM']],
  number: [O.NumberField, {}, ['12'], ['12']],
  quantity: [O.QuantityField, metres, ['3'], ['3']],
  spin: [O.SpinButton, { min: 0, max: 10 }, ['7'], ['7'], '0'],
  color: [O.ColorPicker, {}, ['#ff0000'], ['#ff0000'], black],
}

for (const [name, [component, props, texts, values, initial = null]] of Object.entries(taken)) {
  test(`${name}: a text that was just typed is sent once, and only when the owner of the value takes it`, async t => {
    const initialProps = initial === null ? props : { ...props, defaultValue: initial }
    const free = await mount(t, component, { props: initialProps })
    await free.type(texts)
    await free.submit()
    assert.deepEqual([free.sent, free.message(), free.errors], [[values], '', []])

    const value = ref(initial)
    const owned = await mount(t, component, { props, model: () => ({ modelValue: value.value, 'onUpdate:modelValue': next => { value.value = next } }) })
    await owned.type(texts)
    await owned.submit()
    assert.deepEqual([owned.sent, owned.message(), owned.errors], [[values], '', []])

    const kept = await mount(t, component, { props, messages: O.koMessages, model: () => ({ modelValue: initial }) })
    // Only the last input still holds a text by the time the form submits, so a single input shows the refusal.
    if (texts.length > 1) return
    await kept.type(texts)
    await kept.submit()
    assert.deepEqual([kept.sent, kept.message(), kept.errors], [[], '선택할 수 없는 값입니다.', []])
  })
}

test('a message ends with the text it was about, and with a reset', async t => {
  const control = await mount(t, O.NumberField, { props: { max: '10' } })
  await control.type(['50'])
  await control.submit()
  assert.equal(control.message(), 'Enter 10 or less.')
  await control.type(['5'])
  await control.submit()
  assert.deepEqual([control.message(), control.sent], ['', [['5']]])
  await control.type(['x'])
  await control.submit()
  assert.equal(control.message(), 'Enter a number.')
  control.inputs[0].form.reset()
  await settle()
  assert.deepEqual([control.message(), control.inputs[0].validationMessage, control.inputs[0].value], ['', '', ''])
})

test('a control of the application can hold a submission back', async t => {
  const answers = [false, 'unavailable', Promise.resolve(false), true]
  for (const [messages, texts] of [[undefined, ['Finish this entry before submitting.', 'This value is not available.']],
    [O.koMessages, ['입력을 마친 뒤 다시 제출하세요.', '선택할 수 없는 값입니다.']]]) {
    let answer
    const control = await mount(t, O.FormControl, { messages, props: { prepareSubmission: () => answer }, slots: () => h('input') })
    const seen = []
    for (answer of answers) { await control.submit(); seen.push(control.message()) }
    assert.deepEqual(seen, [texts[0], texts[1], texts[0], ''])
    assert.equal(control.sent.length, 1)
  }
})

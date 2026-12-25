import assert from 'node:assert/strict'
import test from 'node:test'
import { Window } from 'happy-dom'

const window = new Window({ url: 'http://localhost/' }), { document } = window
const originals = new Map()
for (const [name, value] of Object.entries({
  window, document, Node: window.Node, Element: window.Element, HTMLElement: window.HTMLElement, FormData: window.FormData,
})) {
  originals.set(name, Object.getOwnPropertyDescriptor(globalThis, name))
  Object.defineProperty(globalThis, name, { value, configurable: true, writable: true })
}
test.after(() => {
  for (const [name, original] of originals) { if (original) Object.defineProperty(globalThis, name, original); else Reflect.deleteProperty(globalThis, name) }
  window.happyDOM.abort()
})

const { createDateField } = await import('../.verification-dist/temporal/date-field.js')
const { createTimeField } = await import('../.verification-dist/temporal/time-field.js')
const { createDateTimeField } = await import('../.verification-dist/temporal/date-time-field.js')
const { createDateRangeField } = await import('../.verification-dist/temporal/date-range-field.js')
const { createDatePicker } = await import('../.verification-dist/temporal/date-picker.js')
const { createDateRangePicker } = await import('../.verification-dist/temporal/date-range-picker.js')
const { createDateTimePicker } = await import('../.verification-dist/temporal/date-time-picker.js')
const { createDateTimeRangePicker } = await import('../.verification-dist/temporal/date-time-range-picker.js')
const { createNumberField } = await import('../.verification-dist/number-field.js')
const { createSpinButton } = await import('../.verification-dist/spin-button.js')
const { createColorPicker } = await import('../.verification-dist/color-picker.js')
const { connectTelField } = await import('../.verification-dist/tel-field.js')
const { createQuantityField, createStandardQuantityPolicies } = await import('../.verification-dist/quantity-field.js')

const date = (year, month, day) => ({ year, month, day }), time = (hour, minute) => ({ hour, minute, second: 0, millisecond: 0 })
const at = (day, hour) => ({ date: date(2026, 8, day), time: time(hour, 0) })
const say = (issue, details) => `ko:${issue}:${JSON.stringify(details)}`
const task = () => new Promise(resolve => { setTimeout(resolve) })

/** A form with named inputs that records what it sends. */
function fixture(names) {
  const form = document.createElement('form'), sent = []
  const inputs = names.map(name => { const input = document.createElement('input'); input.name = name; form.append(input); return input })
  document.body.replaceChildren(form)
  form.addEventListener('submit', event => { event.preventDefault(); sent.push(names.map(name => new window.FormData(form).get(name))) })
  return { form, inputs, sent }
}
function type(input, text) {
  input.value = text
  input.setSelectionRange(text.length, text.length)
  input.dispatchEvent(new window.InputEvent('input', { inputType: 'insertText', bubbles: true }))
}
const surface = () => { const trigger = document.createElement('button'), root = document.createElement('div'), grid = document.createElement('div'); root.append(grid); document.body.append(trigger, root); return { trigger, root, grid, position: false } }

// Each row: the inputs, what a user types, what the form sends, and the field. `held` is a value an owner already had.
const fields = {
  date: { names: ['value'], typed: ['2026-8-9'], sent: ['2026-08-09'], held: date(2026, 1, 1), create: ([input], options) => createDateField({ input, ...options }) },
  time: { names: ['value'], typed: ['9:05'], sent: ['09:05'], held: time(1, 0), create: ([input], options) => createTimeField({ input, ...options }) },
  dateTime: { names: ['value'], typed: ['2026-08-09T09:05'], sent: ['2026-08-09T09:05'], held: at(1, 1), create: ([input], options) => createDateTimeField({ input, ...options }) },
  dateRange: {
    names: ['start', 'end'], typed: ['2026-8-1', '2026-8-5'], sent: ['2026-08-01', '2026-08-05'], held: { start: date(2026, 1, 1), end: date(2026, 1, 2) },
    create: ([startInput, endInput], options) => createDateRangeField({ startInput, endInput, ...options }),
  },
  datePicker: { names: ['value'], typed: ['2026-8-9'], sent: ['2026-08-09'], held: date(2026, 1, 1), create: ([input], options) => createDatePicker({ ...surface(), input, ...options }) },
  dateRangePicker: {
    names: ['start', 'end'], typed: ['2026-8-1', '2026-8-5'], sent: ['2026-08-01', '2026-08-05'], held: { start: date(2026, 1, 1), end: date(2026, 1, 2) },
    create: ([startInput, endInput], options) => createDateRangePicker({ ...surface(), startInput, endInput, ...options }),
  },
  number: {
    names: ['value'], typed: ['1.50'], sent: ['1.5'], held: '3',
    create: ([input], { onValueChange, ...options }) => createNumberField({ input, ...options, ...(onValueChange ? { onValueChange: ({ value }) => onValueChange(value) } : {}) }),
  },
  spin: { names: ['value'], typed: ['07'], sent: ['7'], held: '3', create: ([input], options) => createSpinButton({ input, min: '0', max: '10', step: '1', ...options }) },
  color: {
    names: ['value'], typed: ['#ABC'], sent: ['#aabbcc'], held: '#000000',
    create: ([input], options) => { const field = createColorPicker({ root: document.createElement('div'), ...options }); field.setPartAttributes(input, 'text-input'); return field },
  },
  phone: {
    names: ['value'], typed: ['010 1234 5678'], sent: ['01012345678'], held: '0212345678',
    create: ([input], options) => connectTelField({
      element: input, getText: () => input.value, setText: text => { input.value = text }, onValueChange() {}, ...options,
    }),
  },
}

test('a submission sends the text typed last as the value it stands for, once', async () => {
  for (const [name, { names, typed, sent, create }] of Object.entries(fields)) {
    const { form, inputs, sent: received } = fixture(names), field = create(inputs, {})
    typed.forEach((text, index) => type(inputs[index], text))
    form.requestSubmit(); await task()
    assert.deepEqual(received, [sent], name)
    form.requestSubmit(); assert.equal(received.length, 2, `${name}: a settled text delays nothing`)
    field.disconnect(); form.requestSubmit(); assert.equal(received.length, 3, `${name}: a disconnected field settles nothing`)
  }
})

test('a submission waits for the owner of a controlled value and takes its answer', async () => {
  for (const [name, { names, typed, sent, held, create }] of Object.entries(fields)) {
    for (const keeps of [false, true]) {
      const { form, inputs, sent: received } = fixture(names)
      const property = 'value'
      const field = create(inputs, {
        [property]: held,
        onValueChange: value => { queueMicrotask(() => { field.syncControlledValues({ [property]: keeps ? held : value }) }) },
      })
      typed.forEach((text, index) => type(inputs[index], text))
      form.requestSubmit()
      assert.deepEqual(received, [], `${name}: the owner has not answered`)
      form.requestSubmit()
      await task(); await task()
      if (keeps) assert.deepEqual(received, [], `${name}: the owner refused the value`)
      else assert.deepEqual(received, [sent], name)
      form.requestSubmit()
      // A range field proposes one end at a time, so the refused range leaves the other end to be proposed again.
      assert.equal(received.length, !keeps ? 2 : name === 'dateRange' ? 0 : 1, `${name}: the next submission sends what the field shows`)
      field.disconnect()
    }
  }
})

test('two inputs of one controlled value are proposed one after the other', async () => {
  const { form, inputs: [dateInput, timeInput], sent } = fixture(['date', 'time']), proposals = []
  const picker = createDateTimePicker({
    ...surface(), dateInput, timeInput, value: at(1, 9),
    onValueChange: value => { proposals.push(value); queueMicrotask(() => { picker.syncControlledValues({ value }) }) },
  })
  type(dateInput, '2026-08-05'); type(timeInput, '10:00'); form.requestSubmit()
  await task(); await task(); await task()
  assert.deepEqual(proposals, [at(5, 9), at(5, 10)], 'the time joins the date the owner accepted')
  assert.deepEqual(sent, [['2026-08-05', '10:00']])
  picker.disconnect()
})

test('a submission that waits survives a field its owner replaces', async () => {
  for (const keeps of [false, true]) {
    const { form, inputs: [input], sent } = fixture(['value'])
    const connect = value => createNumberField({ input, value, onValueChange: ({ value: next }) => {
      queueMicrotask(() => { field.disconnect(); field = connect(keeps ? '3' : next) })
    } })
    let field = connect('3')
    type(input, '5'); form.requestSubmit(); await task(); await task()
    assert.deepEqual(sent, keeps ? [] : [['5']])
    field.disconnect()
  }
})

test('a text the field cannot accept stops the submission and says why', () => {
  const policies = { min: date(2026, 8, 5), max: date(2026, 8, 20), unavailable: value => value.day === 10 }
  const number = { min: '1', max: '10' }, range = { min: '0', max: '10', step: '5' }
  const day = '"min":"2026-08-05","max":"2026-08-20","format":"YYYY-MM-DD"'
  const withPolicies = (create, value) => (inputs, options) => create(inputs, { ...options, policies: value })
  for (const [label, { names, create }, texts, message, at = 0] of [
    ['unreadable date', fields.date, ['2026-02-31'], 'ko:invalid-format:{"format":"YYYY-MM-DD"}'],
    ['early date', { ...fields.date, create: withPolicies(fields.date.create, policies) }, ['2026-08-01'], `ko:out-of-range:{${day}}`],
    ['unavailable date', { ...fields.date, create: withPolicies(fields.date.create, policies) }, ['2026-08-10'], `ko:unavailable:{${day}}`],
    ['late time', { ...fields.time, create: withPolicies(fields.time.create, { max: time(18, 0) }) }, ['19:00'], 'ko:out-of-range:{"max":"18:00","format":"HH:mm"}'],
    ['half range', fields.dateRange, ['2026-08-01', ''], 'ko:missing:{"format":"YYYY-MM-DD"}', 1],
    ['reversed range', fields.dateRange, ['2026-08-05', '2026-08-01'], 'ko:reversed:{"format":"YYYY-MM-DD"}', 1],
    ['late date in a picker', { ...fields.datePicker, create: withPolicies(fields.datePicker.create, policies) }, ['2026-08-21'], `ko:out-of-range:{${day}}`],
    ['half range in a picker', fields.dateRangePicker, ['', '2026-08-01'], 'ko:missing:{"format":"YYYY-MM-DD"}', 0],
    ['reversed range in a picker', fields.dateRangePicker, ['2026-08-05', '2026-08-01'], 'ko:reversed:{"format":"YYYY-MM-DD"}', 1],
    ['late range in a picker', { ...fields.dateRangePicker, create: withPolicies(fields.dateRangePicker.create, policies) }, ['2026-08-06', '2026-08-21'], `ko:out-of-range:{${day}}`, 1],
    ['no number', fields.number, ['abc'], 'ko:invalid-format:{}'],
    ['large number', { ...fields.number, create: withPolicies(fields.number.create, number) }, ['11'], 'ko:out-of-range:{"min":"1","max":"10"}'],
    ['empty spin button', { ...fields.spin, create: (inputs, options) => fields.spin.create(inputs, { ...options, ...range }) }, [''], 'ko:missing:{"min":"0","max":"10","step":"5"}'],
    ['no number in a spin button', { ...fields.spin, create: (inputs, options) => fields.spin.create(inputs, { ...options, ...range }) }, ['x'], 'ko:invalid-format:{"min":"0","max":"10","step":"5"}'],
    ['large number in a spin button', { ...fields.spin, create: (inputs, options) => fields.spin.create(inputs, { ...options, ...range }) }, ['11'], 'ko:out-of-range:{"min":"0","max":"10","step":"5"}'],
    ['no color', fields.color, ['#ab'], 'ko:invalid-format:{}'],
    ['number between two steps', { ...fields.spin, create: (inputs, options) => fields.spin.create(inputs, { ...options, ...range }) }, ['3'], 'ko:step-mismatch:{"min":"0","max":"10","step":"5"}'],
  ]) {
    for (const messages of [say, undefined, () => '']) {
      const { form, inputs, sent } = fixture(names), field = create(inputs, messages === undefined ? {} : { message: messages })
      texts.forEach((text, index) => { if (text !== inputs[index].value) type(inputs[index], text) })
      form.requestSubmit()
      assert.deepEqual(sent, [], label)
      if (messages === say) assert.deepEqual(inputs.map(input => input.validationMessage), inputs.map((_, index) => index === at ? message : ''), label)
      else assert.match(inputs[at].validationMessage, /^[A-Z].*\.$/u, `${label}: a text of its own`)
      assert.equal(inputs[at].getAttribute('aria-invalid'), 'true', label)
      assert.ok(document.activeElement === inputs[at], `${label}: focus`)
      field.disconnect()
      assert.equal(inputs[at].validationMessage, '', `${label}: a field that lets go takes its report along`)
    }
  }
})

test('a refused text is sent once it is right', async () => {
  for (const [name, { names, typed, sent, create }] of Object.entries(fields)) {
    const { form, inputs, sent: received } = fixture(names), field = create(inputs, { message: say })
    type(inputs[0], 'x'); form.requestSubmit()
    assert.deepEqual(received, [], name)
    typed.forEach((text, index) => type(inputs[index], text))
    assert.deepEqual(inputs.map(input => input.validationMessage), inputs.map(() => ''), name)
    form.requestSubmit(); await task()
    assert.deepEqual(received, [sent], name)
    field.disconnect()
  }
})

test('a date and time picker names the reason of the picker at the input it was typed into', () => {
  const { form, inputs: [dateInput, timeInput] } = fixture(['date', 'time'])
  const picker = createDateTimePicker({
    ...surface(), dateInput, timeInput, message: say, defaultValue: at(10, 9), policies: { min: at(5, 9), max: at(20, 18) },
  })
  type(dateInput, '2026-08-21'); form.requestSubmit()
  assert.match(dateInput.validationMessage, /^ko:out-of-range:/u)
  type(dateInput, '2026-02-31'); form.requestSubmit()
  assert.match(dateInput.validationMessage, /^ko:invalid-format:/u)
  picker.disconnect()

  const range = fixture(['startDate', 'endDate']), [startDateInput, endDateInput] = range.inputs
  const rangePicker = createDateTimeRangePicker({ ...surface(), startDateInput, endDateInput, message: say, defaultValue: { start: at(5, 9), end: at(10, 9) } })
  type(startDateInput, '2026-08-11'); range.form.requestSubmit()
  assert.match(startDateInput.validationMessage, /^ko:reversed:/u)
  rangePicker.disconnect()
})

test('a submission settles a typed quantity, and only bounds in the unit that shows are named', async () => {
  const policies = { ...createStandardQuantityPolicies('centimetre'), min: '1', max: '10' }
  const { form, inputs: [input], sent } = fixture(['length'])
  const field = createQuantityField({ input, policies, message: say })
  type(input, '25 mm'); form.requestSubmit(); await task()
  assert.deepEqual([sent.length, input.value, field.getDisplayUnit(), field.getSubmittedText()], [1, '25', 'millimetre', '2.5'])
  type(input, '200'); form.requestSubmit()
  assert.equal(input.validationMessage, 'ko:out-of-range:{}')
  type(input, '2 cm'); form.requestSubmit(); type(input, '20'); form.requestSubmit()
  assert.equal(input.validationMessage, 'ko:out-of-range:{"min":"1","max":"10"}')
  assert.equal(sent.length, 2)
  field.disconnect()
})

test('a message of the application outlives the reports of the field', () => {
  const { inputs: [input] } = fixture(['value']), field = createDateField({ input, message: say })
  input.setCustomValidity('Booked')
  type(input, '2026-08-09'); field.handleEvent('commit'); field.disconnect()
  assert.equal(input.validationMessage, 'Booked')
})

test('a field a form cannot send, or a user cannot edit, holds no submission', () => {
  for (const change of [{ name: '' }, { disabled: true }, { readOnly: true }]) {
    const { form, inputs: [input], sent } = fixture(['value'])
    if (change.name === '') input.name = ''
    const { name: _, ...options } = change
    const field = createNumberField({ input, ...options })
    input.value = 'x'
    form.requestSubmit()
    assert.equal(sent.length, 1, JSON.stringify(change))
    field.disconnect()
  }
})

test('one of several fields that refuses its text gets the focus, and the application hears of no submission', () => {
  const { form, inputs: [first, second, third], sent } = fixture(['a', 'b', 'c'])
  const connections = [createNumberField({ input: first, message: say }), createDateField({ input: second, message: say }), createNumberField({ input: third, message: say })]
  let captured = 0
  form.addEventListener('submit', () => { captured += 1 }, true)
  type(first, '5'); type(second, 'x'); form.requestSubmit()
  assert.ok(document.activeElement === second)
  assert.deepEqual([captured, sent.length], [0, 0])
  type(second, ''); form.requestSubmit()
  assert.deepEqual([captured, sent], [1, [['5', '', '']]])
  for (const connection of connections) connection.disconnect()
})

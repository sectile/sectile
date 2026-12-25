import assert from 'node:assert/strict'
import test from 'node:test'
import { Window } from 'happy-dom'
import { createForm } from '../.verification-dist/form/form.js'
import { createDateField } from '../.verification-dist/temporal/date-field.js'
import { createDateTimePicker } from '../.verification-dist/temporal/date-time-picker.js'

const say = (issue, details) => `ko:${issue}:${JSON.stringify(details)}`
const task = () => new Promise(resolve => { setTimeout(resolve) })

/** Runs with a form of named inputs, and with the globals the Form reads. */
async function withForm(names, run) {
  const window = new Window({ url: 'https://sectile.dev/forms' }), { document } = window, previous = {}
  for (const name of ['FormData', 'HTMLElement', 'Node']) { previous[name] = globalThis[name]; globalThis[name] = window[name] }
  const root = document.createElement('form')
  const inputs = names.map(name => { const input = document.createElement('input'); input.name = name; root.append(input); return input })
  document.body.append(root)
  const calls = { validate: 0, schema: 0, submitted: [] }
  const schema = { '~standard': { version: 1, vendor: 'test', validate: value => { calls.schema += 1; return { value } } } }
  const connections = []
  const create = (participants, options = {}) => {
    const form = createForm({
      form: root, participants, schema, validate: () => { calls.validate += 1; return {} },
      onSubmit: ({ formData }) => { calls.submitted.push(Object.fromEntries(formData)) }, ...options,
    })
    connections.push(form)
    return form
  }
  try { await run({ window, document, root, inputs, calls, create, connections }) }
  finally {
    for (const connection of connections.reverse()) connection.destroy()
    Object.assign(globalThis, previous)
    window.close()
  }
}
const nativeIssues = form => form.state.allIssues.filter(issue => issue.source === 'native').map(({ fieldID, message }) => [fieldID, message])
const type = (window, input, text) => {
  input.value = text
  input.setSelectionRange(text.length, text.length)
  input.dispatchEvent(new window.InputEvent('input', { inputType: 'insertText', bubbles: true }))
}

test('a control that refuses its value stops the submission with an issue of its field', () => withForm(['phone', 'email'], ({ document, root, inputs: [phone, email], calls, create }) => {
  let answer = false
  email.required = true
  const form = create([
    { id: 'phone', element: phone, messages: say, prepareSubmission: () => answer },
    { id: 'email', element: email, messages: say },
  ])
  root.requestSubmit = () => { root.dispatchEvent(new root.ownerDocument.defaultView.SubmitEvent('submit', { bubbles: true, cancelable: true })) }
  root.requestSubmit()
  assert.deepEqual(nativeIssues(form), [['phone', 'ko:incomplete:{}'], ['email', 'ko:missing:{}']], 'every participant is named at once')
  assert.deepEqual([calls.validate, calls.schema, calls.submitted.length], [0, 0, 0], 'the values lack what the control refused')
  assert.ok(document.activeElement === phone)
  answer = 'unavailable'
  root.requestSubmit()
  assert.deepEqual(nativeIssues(form)[0], ['phone', 'ko:unavailable:{}'])
  answer = undefined; email.value = 'a@b.c'
  root.requestSubmit()
  assert.deepEqual(form.state.allIssues, [])
  assert.deepEqual([calls.validate, calls.schema, calls.submitted], [1, 1, [{ phone: '', email: 'a@b.c' }]])
}))

test('a control without messages of its own names its field', () => withForm(['phone'], ({ root, inputs: [phone], create }) => {
  const form = create([{ id: 'phone', element: phone, prepareSubmission: () => false }])
  root.requestSubmit()
  assert.deepEqual(nativeIssues(form), [['phone', 'phone is invalid.']])
}))

test('a submission waits for the answers its controls promise', () => withForm(['a', 'b'], async ({ root, inputs: [a, b], calls, create }) => {
  const answers = [], events = []
  let prepared = 0
  const wait = () => { prepared += 1; return new Promise(resolve => { answers.push(resolve) }) }
  const form = create([{ id: 'a', element: a, messages: say, prepareSubmission: wait }, { id: 'b', element: b, messages: say, prepareSubmission: wait }])
  root.addEventListener('submit', event => { events.push(event.defaultPrevented) })
  root.requestSubmit(); root.requestSubmit()
  assert.equal(prepared, 2, 'a further submission joins the one that waits')
  a.value = 'answered'; answers[0](true); await task()
  assert.equal(calls.submitted.length, 0)
  answers[1](undefined); await task()
  assert.deepEqual(calls.submitted, [{ a: 'answered', b: '' }])
  assert.ok(events.every(Boolean), 'the browser sends nothing of its own')

  root.requestSubmit(); answers[2](false); answers[3](true); await task()
  assert.deepEqual(nativeIssues(form), [['a', 'ko:incomplete:{}']])
  assert.equal(calls.submitted.length, 1)
}))

test('a reset, a suspension or a failure ends the submission that waits', () => withForm(['a'], async ({ root, inputs: [a], calls, create }) => {
  let settle
  // The runner fails a test for any rejection nobody handles, so its listeners step aside for the one expected here.
  const failures = [], runner = process.rawListeners('unhandledRejection')
  process.removeAllListeners('unhandledRejection')
  process.on('unhandledRejection', error => { failures.push(error.message) })
  const form = create([{ id: 'a', element: a, prepareSubmission: () => new Promise((resolve, reject) => { settle = { resolve, reject } }) }])
  try {
    for (const end of [() => root.reset(), () => form.reinitialize()]) {
      root.requestSubmit(); end(); settle.resolve(true); await task()
      assert.deepEqual([calls.validate, calls.submitted.length], [0, 0])
    }
    root.requestSubmit(); settle.reject(new Error('owner failed')); await task()
    assert.equal(form.state.validation.status, 'idle')
    root.requestSubmit(); settle.resolve(true); await task()
    assert.equal(calls.submitted.length, 1, 'the next submission starts afresh')
    root.requestSubmit(); form.destroy(); settle.resolve(true); await task()
    assert.equal(calls.submitted.length, 1)
    assert.deepEqual(failures, ['owner failed'], 'the failure of a control is not swallowed')
  } finally {
    process.removeAllListeners('unhandledRejection')
    for (const listener of runner) process.on('unhandledRejection', listener)
  }
}))

test('a native submission that waited goes on once, with its submitter', () => withForm(['a'], async ({ document, root, inputs: [a], create }) => {
  const button = document.createElement('button'), events = []
  button.type = 'submit'; root.append(button)
  let prepared = 0
  create([{ id: 'a', element: a, prepareSubmission: () => { prepared += 1; return Promise.resolve(true) } }], { onSubmit: undefined })
  root.addEventListener('submit', event => { events.push([event.defaultPrevented, event.submitter === button]) })
  root.requestSubmit(button); await task()
  assert.deepEqual(events, [[true, true], [false, true]])
  assert.equal(prepared, 1)
}))

test('typing validates the form without settling the text of a control', () => withForm(['a'], ({ window, inputs: [a], calls, create }) => {
  let prepared = 0
  create([{ id: 'a', element: a, prepareSubmission: () => { prepared += 1 } }], { validateOn: ['input', 'blur'] })
  type(window, a, '2026-0'); a.dispatchEvent(new window.FocusEvent('blur'))
  assert.deepEqual([calls.validate, prepared], [2, 0])
}))

test('form data requested by the application is refused with the control, and read as it stands while an owner answers', () => withForm(['a'], ({ inputs: [a], create }) => {
  let answer = false
  const form = create([{ id: 'a', element: a, prepareSubmission: () => answer }])
  a.value = 'x'
  assert.throws(() => form.getFormData(), /Field "a" holds a value it cannot submit\./u)
  answer = Promise.resolve(false)
  assert.equal(form.getFormData().get('a'), 'x')
}))

test('a field the Form prepares is settled by the Form alone', () => withForm(['day'], async ({ window, root, inputs: [day], calls, create, connections }) => {
  const field = createDateField({ input: day, message: say })
  const form = create([{ id: 'day', element: day, messages: say, prepareSubmission: () => field.prepareSubmission() }])
  connections.push({ destroy: () => field.disconnect() })
  root.noValidate = true
  type(window, day, '2026-02-31'); root.requestSubmit()
  assert.deepEqual(nativeIssues(form), [['day', 'ko:invalid-format:{"format":"YYYY-MM-DD"}']])
  type(window, day, '2026-2-3')
  assert.deepEqual(nativeIssues(form), [], 'the report ends with the text it was about')
  root.requestSubmit(); await task()
  assert.deepEqual(calls.submitted, [{ day: '2026-02-03' }])
}))

test('a Form waits for the owner of a controlled field, and names an owner that keeps its value', () => withForm(['day', 'time'], async ({ window, document, root, inputs: [day, hour], calls, create, connections }) => {
  const surface = document.createElement('div'), trigger = document.createElement('button'), grid = document.createElement('div')
  surface.append(grid); root.append(trigger, surface)
  const at = (date, hour) => ({ date: { year: 2026, month: 2, day: date }, time: { hour, minute: 0, second: 0, millisecond: 0 } })
  let keeps = false, picker
  // Its owner answers with a new picker, so the second field that is settled belongs to that one.
  const connect = (value, typed) => createDateTimePicker({
    root: surface, trigger, grid, position: false, dateInput: day, timeInput: hour, value, ...(typed === undefined ? {} : { defaultFieldStates: typed }),
    onValueChange: next => {
      queueMicrotask(() => {
        const { time } = picker.getFieldStates()
        picker.disconnect(); picker = connect(keeps ? value : next, { time })
      })
    },
  })
  picker = connect(at(1, 9)); connections.push({ destroy: () => picker.disconnect() })
  const form = create([{ id: 'day', element: day, submissionElements: [day, hour], messages: say, prepareSubmission: () => picker.prepareSubmission() }])
  root.noValidate = true
  type(window, day, '2026-02-03'); type(window, hour, '10:00'); root.requestSubmit()
  assert.deepEqual(calls.submitted, [], 'the owner has not answered')
  await task(); await task(); await task()
  assert.deepEqual(calls.submitted, [{ day: '2026-02-03', time: '10:00' }])
  keeps = true
  type(window, day, '2026-02-04'); root.requestSubmit(); await task(); await task()
  assert.equal(calls.submitted.length, 1)
  assert.match(nativeIssues(form)[0].join(' '), /^day ko:unavailable/u)
}))

test('a text the control restores on blur is read again', () => withForm(['day'], ({ window, inputs: [day], create, connections }) => {
  const field = createDateField({ input: day, defaultValue: { year: 2026, month: 2, day: 3 } })
  const form = create([{ id: 'day', element: day }])
  connections.push({ destroy: () => field.disconnect() })
  type(window, day, '2026-02-31')
  assert.equal(form.getField('day').dirty, true)
  day.dispatchEvent(new window.FocusEvent('blur'))
  assert.equal(day.value, '2026-02-03')
  assert.deepEqual([form.getField('day').dirty, form.getField('day').touched], [false, true])
}))

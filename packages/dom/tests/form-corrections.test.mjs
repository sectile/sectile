import assert from 'node:assert/strict'
import test from 'node:test'
import { task, type, withForm } from './support/with-form.mjs'

const short = values => (values.a.length < 3 ? { issues: [{ path: 'a', message: 'Too short.' }] } : {})
const blur = (window, input) => { input.dispatchEvent(new window.FocusEvent('blur')) }
const messages = form => form.state.allIssues.map(({ message }) => message)

test('leaving a field without a change lets the checks of a submission go on', () => withForm(['a', 'b'], async ({ window, root, inputs: [a, b], calls, create }) => {
  for (const validateOn of [[], ['blur'], ['input', 'blur']]) {
    const signals = [], answers = []
    const form = create([{ id: 'a', element: a }, { id: 'b', element: b }], { validateOn, schema: undefined, validate(_values, { signal, trigger }) {
      signals.push([trigger, signal]); return new Promise(resolve => { answers.push(resolve) })
    } })
    calls.submitted.length = 0
    root.requestSubmit(); blur(window, a)
    assert.deepEqual(signals.map(([trigger, signal]) => [trigger, signal.aborted]), [['submit', false]])
    assert.equal(form.getField('a').touched, true)
    answers[0]({}); await task()
    assert.equal(calls.submitted.length, 1)

    root.requestSubmit(); type(window, a, `edited ${validateOn}`)
    assert.equal(signals[1][1].aborted, true, 'an edit still takes the submission back')
    answers[1]({}); await task()
    assert.equal(calls.submitted.length, 1)
    form.destroy()
  }
}))

test('leaving a field runs the checks that wait for it, and no others', () => withForm(['a'], ({ window, inputs: [a], create }) => {
  const runs = [], signals = []
  const validate = (_values, { trigger, signal }) => { runs.push(trigger); signals.push(signal); return new Promise(() => {}) }
  const typed = create([{ id: 'a', element: a }], { validateOn: ['input'], validate })
  type(window, a, 'x'); blur(window, a)
  assert.deepEqual([runs, signals[0].aborted], [['input'], false], 'the run of the edit goes on')
  typed.destroy(); runs.length = 0
  const left = create([{ id: 'a', element: a }], { validateOn: ['blur'], validate })
  type(window, a, 'xy'); blur(window, a)
  assert.deepEqual(runs, ['blur'])
  left.destroy()
}))

test('a refused form is checked again however its first run ended', () => withForm(['a', 'b'], async ({ window, root, inputs: [a, b], calls, create }) => {
  const validate = values => { calls.validate += 1; return short(values) }
  const form = create([{ id: 'a', element: a }, { id: 'b', element: b }], { validate, revalidateOn: ['input'] })
  const ends = [
    () => { form.reconfigure({ validate: values => validate(values), revalidateOn: ['input'] }) },
    () => { form.registerParticipant({ id: 'late', element: b.ownerDocument.createElement('input') }) },
    () => { form.replaceIssues('form', [{ id: 'notice', message: 'Notice.', source: 'form' }]); form.replaceIssues('form', []) },
    () => { form.suspend(); form.resume() },
  ]
  for (const end of ends) {
    a.value = 'no'; root.requestSubmit()
    assert.equal(form.state.validation.status, 'invalid')
    end(); calls.validate = 0
    type(window, a, 'n'); assert.deepEqual([calls.validate, messages(form)], [1, ['Too short.']], String(end))
    type(window, a, 'enough'); assert.deepEqual([calls.validate, messages(form)], [2, []], String(end))
    type(window, a, 'x'); assert.equal(calls.validate, 2, 'an accepted form waits for its next submission')
  }

  // With `revalidateOn: ['blur']` the edits themselves are no answer, and the run they retire is still asked for.
  form.reconfigure({ validate, revalidateOn: ['blur'] })
  a.value = 'no'; root.requestSubmit(); calls.validate = 0
  type(window, a, 'enough'); assert.equal(calls.validate, 0)
  blur(window, a); assert.deepEqual([calls.validate, messages(form)], [1, []])
  await task()
}))

test('a correction of one field keeps what the server said of another', () => withForm(['a', 'b'], ({ window, root, inputs: [a, b], create }) => {
  let answer = { ok: false, issues: [{ id: 'taken', fieldID: 'a', message: 'Taken.', source: 'server' }] }
  const form = create([{ id: 'a', element: a }, { id: 'b', element: b }], { onSubmit: () => answer })
  root.requestSubmit()
  assert.deepEqual([form.state.submission.status, form.state.submission.count], ['failed', 1])
  const { submission } = form.state
  for (const text of ['x', 'xy', 'xyz']) type(window, b, text)
  assert.deepEqual([form.state.submission, messages(form), form.getField('a').valid], [submission, ['Taken.'], false])
  type(window, a, 'free')
  assert.deepEqual([messages(form), form.state.submission.count, form.state.submission.status], [[], 1, 'idle'])
  answer = undefined; root.requestSubmit()
  assert.deepEqual([form.state.submission.count, form.state.submission.status], [2, 'succeeded'])
}))

test('the summary takes the focus after a submission, and leaves a person who types where they are', () => withForm(['a'], ({ window, document, root, inputs: [a], create }) => {
  const summary = document.createElement('div'); root.append(summary)
  const announced = []
  create([{ id: 'a', element: a }], {
    summary, validate: values => (values.a === 'right' ? {} : { issues: [{ message: 'The form as a whole is wrong.' }] }),
    onAnnounceSummary: issues => { announced.push(issues.length) },
  })
  root.requestSubmit()
  assert.equal(document.activeElement === summary, true)
  a.focus(); type(window, a, 'wrong')
  assert.equal(document.activeElement === a, true)
  assert.deepEqual(announced, [1, 1], 'a correction is still announced')
}))

test('a submission joins the checks of a correction instead of getting lost in them', () => withForm(['a'], async ({ window, root, inputs: [a], calls, create }) => {
  const answers = []
  create([{ id: 'a', element: a }], { schema: undefined, validate: () => new Promise(resolve => { answers.push(resolve) }) })
  root.requestSubmit(); answers[0]({ issues: [{ path: 'a', message: 'No.' }] }); await task()
  type(window, a, 'better'); assert.equal(answers.length, 2)
  root.requestSubmit(); assert.equal(answers.length, 3)
  answers[1]({}); answers[2]({}); await task()
  assert.deepEqual(calls.submitted, [{ a: 'better' }])
}))

test('a value the controls settled for a submission is no edit when the Form hears of it later', () => withForm(['a'], async ({ root, inputs: [a], calls, create }) => {
  let settle
  const form = create([{ id: 'a', element: a, prepareSubmission: () => { a.value = 'settled' } }], {
    schema: undefined, validate: () => new Promise(resolve => { settle = resolve }),
  })
  root.requestSubmit()
  assert.equal(form.getField('a').dirty, true)
  form.refreshParticipant('a', 'value')
  settle({}); await task()
  assert.deepEqual(calls.submitted, [{ a: 'settled' }])
}))

test('a new baseline is told to the host after it is taken', () => withForm(['a'], ({ window, inputs: [a], create }) => {
  const seen = []
  const form = create([{ id: 'a', element: a }], { onReinitialize: edited => { seen.push(form.state.dirty, edited) } })
  type(window, a, 'x'); form.reinitialize()
  assert.deepEqual(seen, [false, []])
}))

test('what is edited while a submission is saved stays an unsaved edit', () => withForm(['a', 'b'], async ({ window, root, inputs: [a, b], create }) => {
  let save, told
  const form = create([{ id: 'a', element: a }, { id: 'b', element: b }], {
    onSubmit: async ({ reinitialize }) => { await new Promise(resolve => { save = resolve }); reinitialize() },
    onReinitialize: edited => { told = edited },
  })
  type(window, a, 'saved'); type(window, b, 'saved'); root.requestSubmit()
  type(window, a, 'saved and more'); save(); await task()
  assert.deepEqual([form.state.submission.status, form.state.submission.failure, told], ['idle', null, ['a']])
  assert.deepEqual([form.getField('a').dirty, form.getField('b').dirty, form.state.dirty], [true, false, true])
  type(window, a, 'saved'); assert.equal(form.state.dirty, false, 'the submitted value is the saved one')
}))

test('asking whether the form is valid is no submission', () => withForm(['a'], async ({ window, root, inputs: [a], calls, create }) => {
  const heard = []
  a.required = true
  const form = create([{ id: 'a', element: a }], { onAnnounceSummary: () => { heard.push('summary') } })
  root.addEventListener('submit', event => { heard.push(event.defaultPrevented) })
  root.reportValidity = () => { heard.push('bubble'); return false }
  const before = form.state
  assert.deepEqual([root.checkValidity(), a.checkValidity()], [false, false]); await task()
  assert.equal(form.state, before)

  root.requestSubmit()
  assert.deepEqual(heard, ['bubble', 'summary'], 'like a check by the browser, it is no event for anyone else')
  assert.deepEqual([form.getField('a').touched, form.state.validation.status, calls.submitted.length], [true, 'invalid', 0])
  type(window, a, 'x'); root.requestSubmit()
  assert.deepEqual([calls.submitted, heard.at(-1)], [[{ a: 'x' }], true])
}))

test('the connection takes the check of the browser over and gives it back', () => withForm(['a'], async ({ root, inputs: [a], calls, create }) => {
  a.required = true
  const form = create([{ id: 'a', element: a }])
  assert.equal(root.noValidate, true)
  root.setAttribute('novalidate', ''); root.requestSubmit()
  assert.equal(calls.submitted.length, 1, 'an authored attribute still turns the check off')
  root.removeAttribute('novalidate'); await task(); root.requestSubmit()
  assert.deepEqual([root.noValidate, calls.submitted.length], [true, 1])
  form.suspend(); assert.equal(root.hasAttribute('novalidate'), false)
  form.resume(); assert.equal(root.noValidate, true)
  form.destroy(); assert.equal(root.hasAttribute('novalidate'), false)
  root.setAttribute('novalidate', ''); create([{ id: 'a', element: a }]).destroy()
  assert.equal(root.getAttribute('novalidate'), '')
}))

test('issues that Form refuses stop the submission instead of passing for none', () => withForm(['a'], async ({ window, root, inputs: [a], calls, create }) => {
  const reported = []
  window.reportError = error => { reported.push(error.code) }
  const wrong = { issues: [{ path: 'a', message: '' }] }
  const rules = [
    { validate: () => wrong }, { validate: async () => wrong },
    { schema: { '~standard': { version: 1, vendor: 'test', validate: () => wrong } } },
  ]
  for (const rule of rules) {
    const form = create([{ id: 'a', element: a }], { validate: undefined, schema: undefined, ...rule })
    reported.length = 0; root.requestSubmit(); await task()
    assert.deepEqual([form.state.validation.status, form.state.allIssues.length, reported.length, calls.submitted.length], ['invalid', 1, 1, 0])
    assert.match(messages(form)[0], /validation failed/u)
    form.destroy()
  }
}))

test('no error of a callback lets the browser send the form or keeps it checking', () => withForm(['a'], async ({ window, root, inputs: [a], create }) => {
  const failure = new Error('A listener failed.')
  const errors = []
  window.addEventListener('error', event => { errors.push(event.error); event.preventDefault() })
  for (const phase of ['validating', 'valid', 'submitting']) {
    let failing = true
    const form = create([{ id: 'a', element: a }], { onStateChange: state => {
      if (failing && (state.validation.status === phase || state.submission.status === phase)) { failing = false; throw failure }
    } })
    const event = new window.Event('submit', { bubbles: true, cancelable: true })
    try { root.dispatchEvent(event) } catch (error) { errors.push(error) }
    assert.equal(event.defaultPrevented, true, phase)
    assert.notEqual(form.state.validation.status, 'validating', phase)
    assert.notEqual(form.state.submission.status, 'submitting', phase)
    form.destroy()
  }
  assert.equal(errors.every(error => error === failure), true)
}))

test('a control for several values gives a list, whatever their number', () => withForm(['name'], async ({ document, root, create }) => {
  const seen = []
  const select = document.createElement('select'); select.name = 'roles'; select.multiple = true
  for (const value of ['a', 'b']) { const option = document.createElement('option'); option.value = value; select.append(option) }
  const off = select.cloneNode(true); off.name = 'off'; off.disabled = true
  const files = document.createElement('input'); files.type = 'file'; files.multiple = true; files.name = 'files'
  const box = document.createElement('div'); root.append(select, off, files, box)
  let available = true
  const form = create([{ id: 'tags', element: box, name: 'tags', get multiple() { return available } }], {
    validate: undefined, schema: undefined, onSubmit: ({ values }) => { seen.push(values) },
  })
  const show = values => { box.replaceChildren(...values.map(value => {
    const input = document.createElement('input'); input.type = 'hidden'; input.name = 'tags'; input.value = value; return input
  })) }
  for (const chosen of [[], ['a'], ['a', 'b']]) {
    for (const option of select.options) option.selected = chosen.includes(option.value)
    show(chosen); form.refreshParticipant('tags'); root.requestSubmit()
    // happy-dom always sends one value of a select, also of one that is disabled or has no choice, so only the list counts.
    assert.deepEqual([Array.isArray(seen.at(-1).roles), [...seen.at(-1).tags], [...seen.at(-1).files]], [true, chosen, []])
    assert.equal(Array.isArray(seen.at(-1).off), false)
  }
  available = false; show([]); root.requestSubmit()
  assert.equal('tags' in seen.at(-1), false, 'a control that submits nothing has no list')

  const check = (name, checked) => { const input = document.createElement('input'); Object.assign(input, { type: 'checkbox', name, value: 'on', checked }); return input }
  root.append(check('group', true), check('group', false), check('empty', false), check('empty', false), check('single', true))
  root.requestSubmit()
  const { group, empty, single } = seen.at(-1)
  assert.deepEqual([[...group], [...empty], single], [['on'], [], 'on'], 'several checkboxes of one name are a list, one is not')
}))

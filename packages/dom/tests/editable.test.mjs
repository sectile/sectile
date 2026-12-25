import assert from 'node:assert/strict'
import test from 'node:test'
import { Window } from 'happy-dom'
import { unwrap } from '@sectile/core/result'
import { createEditable } from '../.verification-dist/editable.js'

const settle = async () => { for (let turn = 0; turn < 6; turn++) await Promise.resolve() }

/** An editable with every trigger in a form, and a button beside it. */
function onPage(t, options = {}, field = 'input') {
  const window = new Window({ url: 'https://sectile.dev/editable' }), { document } = window
  t.after(() => window.happyDOM.close())
  const add = (tag, parent) => {
    const element = document.createElement(tag)
    if (tag === 'button') element.type = 'button'
    parent.append(element)
    return element
  }
  const form = add('form', document.body), root = add('div', form), outside = add('button', form)
  const parts = {
    preview: add('button', root), input: add(field, root),
    editTrigger: add('button', root), submitTrigger: add('button', root), cancelTrigger: add('button', root),
  }
  const values = [], edits = []
  const editable = createEditable({
    root, ...parts, defaultValue: 'Alpha',
    onValueChange: (value) => values.push(value), onEditingChange: (editing) => edits.push(editing), ...options,
  })
  const press = (target, key, init = {}) => {
    const event = new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
    target.dispatchEvent(event)
    return event.defaultPrevented
  }
  const type = (text, input = parts.input) => {
    input.value = text
    input.dispatchEvent(new window.Event('input', { bubbles: true }))
  }
  // A browser moves the focus to a button as it is pressed, unless the press is prevented. Safari moves it nowhere.
  const click = (target) => {
    const down = new window.MouseEvent('mousedown', { bubbles: true, cancelable: true })
    target.dispatchEvent(down)
    if (!down.defaultPrevented) target.focus()
    target.click()
  }
  const state = () => editable.getSnapshot().state
  return { window, document, form, root, outside, ...parts, parts, values, edits, editable, state, press, type, click }
}
const assertFocus = (document, element) => {
  assert.ok(document.activeElement === element, `the focus is elsewhere: ${document.activeElement?.outerHTML.slice(0, 160)}`)
}

test('DOM editable opens for its preview or its trigger and puts the person into the text', (t) => {
  const { document, preview, input, editTrigger, submitTrigger, cancelTrigger, edits, state, press, click, editable } = onPage(t)
  assert.deepEqual([preview.hidden, input.hidden, editTrigger.hidden, submitTrigger.hidden, cancelTrigger.hidden],
    [false, true, false, true, true])
  click(preview)
  assert.equal(state().editing, true)
  assertFocus(document, input)
  assert.deepEqual([preview.hidden, input.hidden, editTrigger.hidden, submitTrigger.hidden, cancelTrigger.hidden],
    [true, false, true, false, false])
  assert.equal(press(input, 'Escape'), true)
  assertFocus(document, preview)
  click(editTrigger)
  assertFocus(document, input)
  editable.handleEvent('cancel')
  assert.equal(press(preview, 'Enter'), true)
  assert.equal(state().editing, true)
  assert.deepEqual(edits, [true, false, true, false, true])
  editable.disconnect()
})

test('DOM editable commits with Enter or its trigger, and gives the focus back to the preview', (t) => {
  const { document, preview, input, submitTrigger, values, state, press, type, click, editable } = onPage(t)
  click(preview); type('Beta')
  assert.equal(press(input, 'Enter'), true)
  assert.deepEqual(state(), { value: 'Beta', draft: 'Beta', editing: false })
  assertFocus(document, preview)
  click(preview); type('Gamma'); click(submitTrigger)
  assert.deepEqual(values, ['Beta', 'Gamma'])
  assertFocus(document, preview)
  editable.disconnect()
})

test('DOM editable cancels with Escape from anywhere in it, and with its trigger', async (t) => {
  for (const submitOnBlur of [true, false]) {
    const { document, preview, input, submitTrigger, cancelTrigger, values, state, press, type, click, editable } = onPage(t, { submitOnBlur })
    click(preview); type('Beta')
    // Pressing a button would leave the text, and leaving commits.
    click(cancelTrigger); await settle()
    assert.equal(state().value, 'Alpha')
    assertFocus(document, preview)
    click(preview)
    assert.equal(input.value, 'Alpha')
    type('Beta'); submitTrigger.focus(); await settle()
    assert.equal(state().editing, true, 'the triggers are a part of it')
    assert.equal(press(submitTrigger, 'Escape'), true); await settle()
    assert.deepEqual(values, [])
    assertFocus(document, preview)
    assert.equal(press(preview, 'Escape'), false, 'without an edit the key is not its own')
    editable.disconnect()
  }
})

test('DOM editable commits when the person leaves, and lets them go', async (t) => {
  const { document, outside, preview, values, state, type, click, editable } = onPage(t, { submitOnBlur: true })
  click(preview); type('Beta')
  outside.focus(); await settle()
  assert.deepEqual(state(), { value: 'Beta', draft: 'Beta', editing: false })
  assertFocus(document, outside)
  click(preview); type('Gamma')
  document.activeElement.blur(); await settle()
  assert.deepEqual(values, ['Beta', 'Gamma'], 'an empty place of the page is somewhere else as well')
  assert.ok(document.activeElement === document.body)
  unwrap(editable.configure({ submitOnBlur: false }))
  click(preview); type('Delta'); outside.focus(); await settle()
  assert.equal(state().editing, true)
  assert.deepEqual(values, ['Beta', 'Gamma'])
  editable.disconnect()
})

test('DOM editable keeps a text that it does not take, and says why', async (t) => {
  const { document, outside, preview, input, values, state, press, type, click, editable } = onPage(t, {
    submitOnBlur: true,
    policies: { allowEmpty: false, validate: (value) => value !== 'bad' },
    message: (issue) => `ko:${issue}`,
  })
  assert.equal(editable.canCommit(), true)
  click(preview); type('bad')
  assert.equal(editable.canCommit(), false)
  assert.equal(input.validationMessage, '', 'nobody is told before they are done')
  press(input, 'Enter')
  assert.equal(state().editing, true)
  assert.notEqual(input.validationMessage, '')
  assertFocus(document, input)
  type('bat')
  assert.equal(input.validationMessage, '', 'the report was about the other text')
  type(''); outside.focus(); await settle()
  assert.equal(state().editing, true)
  assert.equal(input.validationMessage, 'ko:missing')
  assertFocus(document, outside)
  click(input); press(input, 'Escape')
  assert.equal(input.validationMessage, '')
  assert.deepEqual(values, [])
  editable.disconnect()
})

test('DOM editable leaves a text to its input method until it is done', (t) => {
  const { window, preview, input, state, press, type, click, editable } = onPage(t)
  click(preview)
  input.dispatchEvent(new window.Event('compositionstart', { bubbles: true }))
  type('한')
  assert.equal(press(input, 'Enter', { isComposing: true }), false)
  assert.equal(press(input, 'Escape', { isComposing: true }), false)
  assert.deepEqual(state(), { value: 'Alpha', draft: '한', editing: true })
  assert.equal(input.value, '한')
  type('한글')
  input.dispatchEvent(new window.Event('compositionend', { bubbles: true }))
  assert.equal(press(input, 'Enter'), true)
  assert.deepEqual(state(), { value: '한글', draft: '한글', editing: false })
  editable.disconnect()
})

test('DOM editable leaves Enter to a text of several lines', (t) => {
  const { input, preview, state, press, click, type, editable } = onPage(t, {}, 'textarea')
  click(preview); type('one\ntwo')
  assert.equal(press(input, 'Enter'), false)
  assert.equal(state().editing, true)
  assert.equal(press(input, 'Escape'), true)
  assert.equal(state().editing, false)
  editable.disconnect()
})

test('DOM editable does not commit with the Enter that opened it', (t) => {
  const { preview, input, state, press, editable } = onPage(t)
  preview.focus()
  press(preview, 'Enter')
  assert.equal(press(input, 'Enter', { repeat: true }), true)
  assert.equal(state().editing, true)
  assert.equal(press(input, 'Enter'), true)
  assert.equal(state().editing, false)
  editable.disconnect()
})

test('DOM editable commits an open edit before its form reads the value', async (t) => {
  const { window, form, preview, input, values, state, click, type, editable } = onPage(t, {
    name: 'title', policies: { validate: (value) => value !== 'bad' },
  })
  const submissions = []
  form.addEventListener('submit', (event) => { event.preventDefault(); submissions.push(state().value) })
  const submit = () => form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }))
  click(preview); type('Beta')
  submit()
  assert.deepEqual(submissions, ['Beta'])
  assert.deepEqual(values, ['Beta'])
  click(preview); type('bad')
  submit()
  assert.deepEqual(submissions, ['Beta'], 'a refused text holds the submission')
  assert.equal(state().editing, true)
  assert.equal(editable.prepareSubmission(), false)
  type('Gamma')
  assert.equal(editable.prepareSubmission(), true)
  assert.equal(state().value, 'Gamma')
  editable.disconnect()
  assert.equal(input.validationMessage, '')
  submit()
  assert.equal(submissions.length, 2, 'without a connection the form is on its own')
})

test('DOM editable waits for the owner of its value before a form reads it', async (t) => {
  let answer = (value) => value
  const page = onPage(t, {
    name: 'title', defaultValue: undefined, value: 'Alpha',
    onValueChange: (value) => { const next = answer(value); queueMicrotask(() => page.editable.syncControlledValues({ value: next })) },
  })
  const { preview, state, click, type, editable } = page
  click(preview); type('Beta')
  assert.equal(await editable.prepareSubmission(), true)
  assert.equal(state().value, 'Beta')
  answer = () => 'Beta'
  click(preview); type('Gamma')
  assert.equal(await editable.prepareSubmission(), 'unavailable')
  editable.disconnect()
})

test('DOM editable goes on in another field with the text that was typed', (t) => {
  const { document, preview, input, parts, values, state, click, type, press, editable } = onPage(t)
  click(preview); type('Draft')
  const snapshot = editable.getSnapshot(), lines = document.createElement('textarea')
  input.replaceWith(lines)
  editable.setParts({ ...parts, input: lines })
  assert.equal(editable.getSnapshot(), snapshot)
  assert.equal(lines.value, 'Draft')
  assert.equal(lines.hidden, false)
  assertFocus(document, lines)
  type('Detached', input)
  assert.equal(editable.getSnapshot(), snapshot)
  type('Two lines', lines)
  assert.equal(press(lines, 'Enter'), false)
  click(parts.submitTrigger)
  assert.deepEqual(values, ['Two lines'])
  assert.equal(state().editing, false)
  editable.disconnect()
  editable.disconnect()
  click(preview)
  assert.equal(state().editing, false)
})

test('DOM editable takes other rules without closing the edit, unless the edit is not allowed any more', async (t) => {
  const { document, preview, input, state, click, type, editable } = onPage(t, { label: 'Title', name: 'title' })
  click(preview); type('Beta')
  unwrap(editable.configure({ label: 'Subject', name: 'title', policies: { allowEmpty: false } }))
  assert.equal(input.getAttribute('aria-label'), 'Subject')
  assert.deepEqual(state(), { value: 'Alpha', draft: 'Beta', editing: true })
  const before = editable.getSnapshot()
  assert.equal(editable.configure({ disabled: 'yes' }).ok, false)
  assert.equal(editable.getSnapshot(), before)
  unwrap(editable.configure({ readOnly: true }))
  assert.deepEqual(state(), { value: 'Alpha', draft: 'Alpha', editing: false })
  assertFocus(document, preview)
  click(preview)
  assert.equal(state().editing, false)
  assertFocus(document, preview)
  unwrap(editable.configure({ disabled: true }))
  assert.equal(preview.tabIndex, -1)
  editable.disconnect()
})

test('DOM editable leaves the focus where an application gave it', (t) => {
  const { document, outside, state, editable } = onPage(t, { onEditingChange: () => outside.focus() })
  editable.handleEvent('start-edit')
  assert.equal(state().editing, true)
  assertFocus(document, outside)
  editable.handleEvent('cancel')
  assertFocus(document, outside)
  editable.disconnect()
})

test('live DOM editable lets go of a field that another one replaced', { skip: typeof globalThis.gc !== 'function' }, async () => {
  const element = () => ({
    dataset: {}, listeners: new Map(), value: '', hidden: false, tagName: 'INPUT', ownerDocument: { activeElement: null, hasFocus: () => true },
    setAttribute() {}, removeAttribute() {}, getAttribute() { return null }, contains() { return false }, focus() {},
    addEventListener() {}, removeEventListener() {}, setCustomValidity() {},
  })
  const create = () => {
    const root = element(), preview = element(), retired = element(), input = element()
    const editable = createEditable({ root, preview, input: retired, defaultValue: 'Text' })
    editable.setParts({ preview, input })
    return { editable, weak: new WeakRef(retired) }
  }
  const { editable, weak } = create()
  for (let index = 0; index < 12; index++) { await new Promise((resolve) => setImmediate(resolve)); globalThis.gc() }
  assert.equal(weak.deref(), undefined)
  assert.equal(editable.getSnapshot().state.value, 'Text')
  editable.disconnect()
})

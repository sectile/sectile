import assert from 'node:assert/strict'
import test from 'node:test'
import { Window } from 'happy-dom'
import { koreaTelPolicies as coreKoreaTelPolicies } from '@sectile/core/tel-format'
import { connectTelField, koreaTelPolicies } from '../.verification-dist/tel-field.js'

function fixture(options = {}) {
  const window = new Window({ url: 'http://localhost/' }), document = window.document, input = document.createElement('input')
  input.type = 'tel'; document.body.append(input)
  const state = { text: options.text ?? '', composing: false }, values = [], issues = [], listeners = new Map()
  input.value = state.text
  for (const method of ['addEventListener', 'removeEventListener']) {
    const original = input[method].bind(input)
    input[method] = (type, listener, flags) => {
      listeners.set(type, Math.max(0, (listeners.get(type) ?? 0) + (method === 'addEventListener' ? 1 : -1))); return original(type, listener, flags)
    }
  }
  const connection = connectTelField({
    element: input,
    getText: () => state.composing ? null : input.value,
    setText: (text) => { input.value = text },
    onValueChange: (value) => values.push(value),
    onIssueChange: (issue) => issues.push(issue),
    ...options.connect,
  })
  const type = (text) => { input.value = text; input.dispatchEvent(new window.Event('input', { bubbles: true })) }
  const key = (name, init = {}) => {
    const event = new window.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }); input.dispatchEvent(event); return event
  }
  return { window, input, connection, state, values, issues, listeners, type, key }
}
const open = (listeners) => [...listeners].filter(([, count]) => count > 0).map(([type]) => type).sort()

test('Enter, change and blur commit the canonical value and show the formatted text', () => {
  const { window, input, connection, values, type, key } = fixture({ connect: { policies: { format: (value) => value.replace(/^(\d{3})(\d+)$/, '$1-$2') } } })
  type('010 1234 5678'); assert.deepEqual(values, [], 'typing alone does not commit')
  const enter = key('Enter'); assert.equal(enter.defaultPrevented, false)
  assert.deepEqual(values, ['01012345678']); assert.equal(input.value, '010-12345678'); assert.equal(connection.getIssue(), null)
  type('+82 (2) 555-0100'); input.dispatchEvent(new window.Event('change')); assert.equal(connection.getValue(), '+8225550100')
  type('02-777-8888'); input.dispatchEvent(new window.FocusEvent('blur')); assert.equal(connection.getValue(), '027778888')
  assert.equal(input.value, '027-778888'); assert.deepEqual(values, ['01012345678', '+8225550100', '027778888'])
  connection.disconnect(); window.happyDOM.abort()
})

test('the tel-field subpath offers the Core Korean preset itself, and a connection accepts it as its policies', () => {
  assert.equal(koreaTelPolicies, coreKoreaTelPolicies, 'one object, owned by Core')
  const { window, input, connection, values, type, key } = fixture({ connect: { policies: koreaTelPolicies } })
  type('010-1234-5678'); key('Enter')
  assert.deepEqual(values, ['+821012345678']); assert.equal(input.value, '010-1234-5678')
  type('1588-1234'); key('Enter'); assert.equal(connection.getValue(), null); assert.equal(connection.getIssue(), 'invalid-format')
  connection.disconnect(); window.happyDOM.abort()
})

test('an invalid draft is kept, commits null with an invalid-format issue and the planted message blocks the form', () => {
  const { window, input, connection, values, issues, type, key } = fixture({ connect: { value: '0212345678', message: (issue) => `ko:${issue}` } })
  assert.equal(connection.getValue(), '0212345678')
  type('12ab'); assert.equal(connection.commit(), false)
  assert.equal(input.value, '12ab', 'the draft stays'); assert.equal(connection.getValue(), null); assert.deepEqual(values, [null])
  assert.equal(connection.getIssue(), 'invalid-format'); assert.equal(input.validationMessage, 'ko:invalid-format'); assert.equal(input.checkValidity(), false)
  key('Enter'); assert.deepEqual(values, [null], 'a repeated commit proposes nothing')
  type('0299998888'); assert.equal(connection.commit(), true); assert.deepEqual([connection.getValue(), connection.getIssue(), input.checkValidity()], ['0299998888', null, true])
  assert.deepEqual(issues, ['invalid-format', null]); connection.disconnect(); window.happyDOM.abort()
})

test('an empty draft commits null without an issue and clears a kept invalid draft', () => {
  const { window, input, connection, values, type } = fixture({ connect: { defaultValue: '0212345678' } })
  type('   '); assert.equal(connection.commit(), true); assert.deepEqual([connection.getValue(), input.value, connection.getIssue()], [null, '', null]); assert.deepEqual(values, [null])
  type('x'); connection.commit(); assert.equal(connection.getIssue(), 'invalid-format'); type(''); connection.commit(); assert.equal(connection.getIssue(), null)
  connection.disconnect(); window.happyDOM.abort()
})

test('nothing commits while the text owner is composing and the deferred commit works afterwards', () => {
  const { window, connection, state, values, type, key } = fixture()
  type('010'); state.composing = true
  assert.equal(connection.commit(), false); key('Enter'); key('Enter', { isComposing: true }); assert.deepEqual(values, []); assert.equal(connection.getIssue(), null)
  state.composing = false; key('Enter'); assert.deepEqual(values, ['010']); connection.disconnect(); window.happyDOM.abort()
})

test('Escape restores the committed text when a draft exists and yields when it does not', () => {
  const { window, input, connection, type, key } = fixture({ connect: { defaultValue: '0212345678' }, text: '0212345678' })
  const idle = key('Escape'); assert.equal(idle.defaultPrevented, false)
  type('999'); const draft = key('Escape'); assert.equal(draft.defaultPrevented, true); assert.equal(input.value, '0212345678'); assert.equal(connection.getIssue(), null)
  type('x'); connection.commit(); assert.equal(connection.getIssue(), 'invalid-format'); key('Escape'); assert.equal(connection.getIssue(), null); assert.equal(input.value, '', 'the invalid draft committed null, so null is what returns')
  connection.disconnect(); window.happyDOM.abort()
})

test('controlled values and resets replace the text, even over a kept invalid draft', () => {
  const { window, input, connection, values, type } = fixture({ connect: { value: null } })
  connection.syncControlledValues({ value: '0212345678' }); assert.equal(input.value, '0212345678'); assert.deepEqual(values, [], 'a controlled update is not proposed back')
  type('bad'); connection.commit(); assert.equal(connection.getValue(), null)
  connection.syncControlledValues({ value: null }); assert.equal(input.value, 'bad', 'an unchanged value leaves the draft')
  connection.syncControlledValues({ value: null, discardDraft: true }); assert.deepEqual([input.value, connection.getIssue()], ['', null])
  connection.disconnect(); window.happyDOM.abort()
})

test('injected parse and format replace the defaults', () => {
  const { window, input, connection, type } = fixture({ connect: { policies: { parse: (text) => /^\d{4}$/.test(text) ? `+82${text}` : null, format: (value) => value.slice(3) } } })
  type('1234'); connection.commit(); assert.equal(connection.getValue(), '+821234'); assert.equal(input.value, '1234')
  type('12345'); assert.equal(connection.commit(), false); assert.equal(connection.getIssue(), 'invalid-format')
  connection.disconnect(); window.happyDOM.abort()
})

test('configure replaces the policies and the message function and keeps the draft, the value and the issue', () => {
  const { window, input, connection, values, issues, type } = fixture({ connect: { message: (issue) => `ko:${issue}`, policies: { parse: () => null } } })
  type('0212345678'); connection.commit(); assert.equal(connection.getIssue(), 'invalid-format'); assert.equal(input.value, '0212345678', 'the kept draft')
  connection.configure({ message: (issue) => `en:${issue}` }); assert.equal(input.validationMessage, 'en:invalid-format'); assert.equal(connection.getIssue(), 'invalid-format')
  assert.equal(input.validity.customError, true); assert.deepEqual(issues, ['invalid-format'], 'the standing issue is not reported again')
  connection.configure({ policies: { format: (value) => `<${value}>` } }); assert.equal(input.value, '0212345678', 'the displayed text is not formatted again')
  connection.commit(); assert.equal(connection.getValue(), '0212345678'); assert.equal(input.value, '<0212345678>'); assert.deepEqual(values, ['0212345678'])
  connection.disconnect(); connection.configure({ message: () => 'late' }); assert.equal(input.validity.customError, false); window.happyDOM.abort()
})

test('prepareSubmission settles the pending draft and reports a draft that is not a number', async () => {
  const { window, input, connection, values, state, type } = fixture({ text: '0212345678', connect: { value: '0212345678' } })
  assert.equal(connection.prepareSubmission(), true, 'nothing is pending'); assert.deepEqual(values, [])
  type('010 1234 5678'); const kept = connection.prepareSubmission(); assert.deepEqual(values, ['01012345678'])
  connection.syncControlledValues({ value: '0212345678' })
  assert.equal(await kept, 'unavailable', 'the owner did not take the number')
  type('010 1234 5678'); const taken = connection.prepareSubmission(); connection.syncControlledValues({ value: '01012345678' })
  assert.equal(await taken, true); assert.equal(connection.prepareSubmission(), true); assert.equal(connection.getValue(), '01012345678')
  type('12ab'); assert.equal(connection.prepareSubmission(), false); assert.equal(connection.getIssue(), 'invalid-format'); assert.equal(input.value, '12ab')
  type('12a'); assert.equal(connection.getIssue(), null, 'the report ends with the text it was about'); assert.equal(input.validity.customError, false)
  assert.equal(connection.prepareSubmission(), false)
  state.composing = true; assert.equal(connection.prepareSubmission(), false, 'a composing field cannot settle')
  connection.disconnect(); assert.equal(connection.prepareSubmission(), false); window.happyDOM.abort()
})

test('a native reset of the input form asks the owner to restore once, after the reset task, and leaves no resource behind', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const resets = []
  const { window, input, connection } = fixture({ connect: { onFormReset: () => resets.push('reset') } })
  const form = window.document.createElement('form'), other = window.document.createElement('form'); window.document.body.append(form, other); form.append(input)
  other.dispatchEvent(new window.Event('reset', { bubbles: true, cancelable: true })); t.mock.timers.tick(5); assert.deepEqual(resets, [], 'another form does not restore this field')
  form.dispatchEvent(new window.Event('reset', { bubbles: true, cancelable: true })); form.dispatchEvent(new window.Event('reset', { bubbles: true, cancelable: true }))
  assert.deepEqual(resets, [], 'the restore waits until the native reset has been applied'); t.mock.timers.tick(0); assert.deepEqual(resets, ['reset'], 'one restore per task')
  const prevented = new window.Event('reset', { bubbles: true, cancelable: true }); form.addEventListener('reset', (event) => event.preventDefault()); form.dispatchEvent(prevented)
  t.mock.timers.tick(0); assert.deepEqual(resets, ['reset'], 'a cancelled reset restores nothing')
  form.dispatchEvent(new window.Event('reset', { bubbles: true })); connection.disconnect(); t.mock.timers.tick(5)
  assert.deepEqual(resets, ['reset'], 'disconnect cancels the pending restore'); form.dispatchEvent(new window.Event('reset', { bubbles: true })); t.mock.timers.tick(5)
  assert.deepEqual(resets, ['reset'], 'and removes the listener'); window.happyDOM.abort()
})

test('disconnect removes every listener and the planted message, idempotently', () => {
  const { window, input, connection, listeners, type, key, values } = fixture()
  assert.deepEqual(open(listeners), ['blur', 'change', 'input', 'keydown'])
  type('x'); connection.commit(); assert.equal(input.validity.customError, true)
  connection.disconnect(); connection.disconnect(); assert.deepEqual(open(listeners), []); assert.equal(input.validity.customError, false)
  type('010'); key('Enter'); assert.equal(connection.commit(), false); assert.deepEqual(values, []); window.happyDOM.abort()
})

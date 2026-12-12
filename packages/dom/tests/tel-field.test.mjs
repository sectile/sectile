import assert from 'node:assert/strict'
import test from 'node:test'
import { Window } from 'happy-dom'
import { connectTelField } from '../.verification-dist/tel-field.js'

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

test('disconnect removes every listener and the planted message, idempotently', () => {
  const { window, input, connection, listeners, type, key, values } = fixture()
  assert.deepEqual(open(listeners), ['blur', 'change', 'input', 'keydown'])
  type('x'); connection.commit(); assert.equal(input.validity.customError, true)
  connection.disconnect(); connection.disconnect(); assert.deepEqual(open(listeners), []); assert.equal(input.validity.customError, false)
  type('010'); key('Enter'); assert.equal(connection.commit(), false); assert.deepEqual(values, []); window.happyDOM.abort()
})

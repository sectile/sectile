import assert from 'node:assert/strict'
import test from 'node:test'
import { Window } from 'happy-dom'
import {
  connectPasswordField,
  getPasswordFieldInputAttributes,
  getPasswordFieldToggleAttributes,
} from '../.verification-dist/password-field.js'

function fixture(markup = '<form id="sign-in"><input id="secret" type="password" value="hunter2-extra"></form><form id="other"></form>') {
  const window = new Window({ url: 'http://localhost/' }), document = window.document
  document.body.innerHTML = markup
  const input = document.getElementById('secret'), listeners = new Map()
  for (const owner of [input, document, window]) {
    const add = owner.addEventListener.bind(owner), remove = owner.removeEventListener.bind(owner)
    owner.addEventListener = (type, listener, options) => {
      const key = `${owner === input ? 'input' : owner === document ? 'document' : 'window'}:${type}`
      listeners.set(key, (listeners.get(key) ?? 0) + 1); return add(type, listener, options)
    }
    owner.removeEventListener = (type, listener, options) => {
      const key = `${owner === input ? 'input' : owner === document ? 'document' : 'window'}:${type}`
      if ((listeners.get(key) ?? 0) > 0) listeners.set(key, listeners.get(key) - 1)
      return remove(type, listener, options)
    }
  }
  return { window, document, input, listeners, form: document.getElementById('sign-in'), other: document.getElementById('other') }
}
const open = (listeners) => [...listeners].filter(([, count]) => count !== 0).map(([key]) => key).sort()
const flush = () => new Promise(resolve => queueMicrotask(resolve))

test('revealing swaps the type and keeps the value, caret and selection direction', async () => {
  const { window, input } = fixture(), changes = []
  input.focus(); input.setSelectionRange(3, 7, 'backward')
  const connection = connectPasswordField({ input, onRevealedChange: (revealed, details) => changes.push([revealed, details.trigger]) })
  assert.equal(input.type, 'password'); assert.equal(connection.getRevealed(), false)
  assert.equal(connection.toggle(), true)
  assert.equal(input.type, 'text'); assert.equal(input.value, 'hunter2-extra')
  assert.deepEqual([input.selectionStart, input.selectionEnd, input.selectionDirection], [3, 7, 'backward'])
  assert.equal(connection.toggle(), true)
  assert.equal(input.type, 'password'); assert.deepEqual([input.selectionStart, input.selectionEnd, input.selectionDirection], [3, 7, 'backward'])
  assert.deepEqual(changes, [[true, 'toggle'], [false, 'toggle']])
  connection.disconnect(); window.happyDOM.abort()
})

test('an engine that moves the selection on a type swap gets it restored', () => {
  const { window, input } = fixture()
  const proto = Object.getPrototypeOf(input), descriptor = Object.getOwnPropertyDescriptor(proto, 'type')
  let moved = 0
  Object.defineProperty(input, 'type', { configurable: true, get() { return descriptor.get.call(this) },
    set(value) { descriptor.set.call(this, value); moved++; this.setSelectionRange(0, 0, 'none') } })
  input.setSelectionRange(5, 9, 'forward')
  const connection = connectPasswordField({ input, defaultRevealed: true })
  assert.equal(input.type, 'text'); assert.deepEqual([input.selectionStart, input.selectionEnd], [5, 9])
  connection.setRevealed(false)
  assert.deepEqual([input.type, input.selectionStart, input.selectionEnd, input.selectionDirection], ['password', 5, 9, 'forward'])
  assert.ok(moved >= 2)
  connection.disconnect(); window.happyDOM.abort()
})

test('a swap requested during IME composition waits for the composition to end', async () => {
  const { window, input } = fixture()
  const connection = connectPasswordField({ input })
  input.dispatchEvent(new window.CompositionEvent('compositionstart'))
  assert.equal(connection.toggle(), true); assert.equal(input.type, 'password')
  input.dispatchEvent(new window.CompositionEvent('compositionend')); assert.equal(input.type, 'password')
  await flush(); assert.equal(input.type, 'text'); assert.equal(connection.getRevealed(), true)
  // A second composition that is still open when the microtask runs defers again.
  connection.toggle(); await flush(); assert.equal(input.type, 'password')
  input.dispatchEvent(new window.CompositionEvent('compositionstart'))
  connection.toggle(); input.dispatchEvent(new window.CompositionEvent('compositionend'))
  input.dispatchEvent(new window.CompositionEvent('compositionstart')); await flush()
  assert.equal(input.type, 'password')
  connection.disconnect(); window.happyDOM.abort()
})

test('submit and reset of the input form, and pagehide, conceal; a blur does not unless opted in', () => {
  const { window, document, input, form, other } = fixture(), changes = []
  const connection = connectPasswordField({ input, onRevealedChange: (revealed, details) => changes.push(details.trigger) })
  for (const [type, target] of [['submit', form], ['reset', form]]) {
    connection.setRevealed(true); assert.equal(input.type, 'text')
    other.dispatchEvent(new window.Event(type, { bubbles: true, cancelable: true })); assert.equal(input.type, 'text', `${type} of another form`)
    target.dispatchEvent(new window.Event(type, { bubbles: true, cancelable: true })); assert.equal(input.type, 'password', type)
  }
  connection.setRevealed(true); input.dispatchEvent(new window.FocusEvent('blur')); assert.equal(input.type, 'text')
  window.dispatchEvent(new window.Event('pagehide')); assert.equal(input.type, 'password')
  assert.deepEqual(changes, ['controlled', 'submit', 'controlled', 'reset', 'controlled', 'pagehide'])
  connection.disconnect()
  const blurring = connectPasswordField({ input, concealOn: ['blur'], defaultRevealed: true })
  assert.equal(input.type, 'text')
  form.dispatchEvent(new window.Event('submit', { bubbles: true })); assert.equal(input.type, 'text', 'submit was not requested')
  input.dispatchEvent(new window.FocusEvent('blur')); assert.equal(input.type, 'password')
  blurring.disconnect(); window.happyDOM.abort(); assert.ok(document)
})

test('a form attribute change still conceals through the input form', () => {
  const { window, document, input } = fixture('<form id="a"></form><form id="b"></form><input id="secret" type="password" form="a">')
  const connection = connectPasswordField({ input, defaultRevealed: true })
  document.getElementById('b').dispatchEvent(new window.Event('submit', { bubbles: true })); assert.equal(input.type, 'text')
  input.setAttribute('form', 'b')
  document.getElementById('b').dispatchEvent(new window.Event('submit', { bubbles: true })); assert.equal(input.type, 'password')
  connection.disconnect(); window.happyDOM.abort()
})

test('connect registers five listeners and disconnect leaves none, idempotently, restoring the type', () => {
  const { window, input, form, listeners } = fixture()
  const connection = connectPasswordField({ input, defaultRevealed: true })
  assert.deepEqual(open(listeners), ['document:reset', 'document:submit', 'input:compositionend', 'input:compositionstart', 'window:pagehide'])
  connection.disconnect(); connection.disconnect()
  assert.deepEqual(open(listeners), []); assert.equal(input.type, 'password')
  assert.equal(connection.toggle(), false); assert.equal(connection.setRevealed(true), false)
  form.dispatchEvent(new window.Event('submit', { bubbles: true })); assert.equal(input.type, 'password')
  window.happyDOM.abort()
})

test('paste, copy, cut and autofill events are never cancelled and no maxlength is added', () => {
  const { window, input } = fixture()
  const connection = connectPasswordField({ input, defaultRevealed: true })
  for (const type of ['paste', 'copy', 'cut', 'beforeinput', 'input', 'change']) {
    const event = new window.Event(type, { bubbles: true, cancelable: true }); input.dispatchEvent(event)
    assert.equal(event.defaultPrevented, false, type)
  }
  assert.equal(input.hasAttribute('maxlength'), false)
  assert.equal(input.spellcheck, false); assert.equal(input.getAttribute('autocapitalize'), 'off'); assert.equal(input.getAttribute('autocorrect'), 'off')
  connection.disconnect(); window.happyDOM.abort()
})

test('a controlled field proposes a change and applies the owner value', () => {
  const { window, input } = fixture(), changes = []
  const connection = connectPasswordField({ input, revealed: false, onRevealedChange: (revealed, details) => changes.push([revealed, details.trigger]) })
  assert.equal(connection.toggle(), true); assert.equal(input.type, 'password'); assert.deepEqual(changes, [[true, 'toggle']])
  connection.syncControlledValues({ revealed: true }); assert.equal(input.type, 'text'); assert.equal(connection.getRevealed(), true)
  input.dispatchEvent(new window.FocusEvent('blur')); assert.equal(input.type, 'text')
  window.dispatchEvent(new window.Event('pagehide')); assert.equal(input.type, 'text'); assert.deepEqual(changes.at(-1), [false, 'pagehide'])
  connection.syncControlledValues({ revealed: false }); assert.equal(input.type, 'password')
  connection.disconnect(); window.happyDOM.abort()
})

test('a disabled field is always concealed and refuses to reveal', () => {
  const { window, input } = fixture()
  const connection = connectPasswordField({ input, defaultRevealed: true, disabled: true })
  assert.equal(input.type, 'password'); assert.equal(connection.getRevealed(), false)
  assert.equal(connection.toggle(), false); assert.equal(connection.setRevealed(true), false)
  connection.disconnect(); window.happyDOM.abort()
})

test('a field that becomes disabled while revealed conceals, announces it and stays concealed when enabled again', () => {
  const { window, input } = fixture(), changes = []
  const connection = connectPasswordField({ input, onRevealedChange: (revealed, details) => changes.push([revealed, details.trigger]) })
  connection.toggle(); assert.equal(input.type, 'text')
  connection.configure({ disabled: true }); assert.equal(input.type, 'password'); assert.equal(connection.getRevealed(), false)
  assert.deepEqual(changes, [[true, 'toggle'], [false, 'disabled']])
  connection.configure({ disabled: true }); assert.equal(changes.length, 2, 'an unchanged flag announces nothing')
  connection.configure({ disabled: false }); assert.equal(input.type, 'password', 'the reveal state is not restored'); assert.equal(connection.getRevealed(), false)
  assert.equal(changes.length, 2); assert.equal(connection.toggle(), true); assert.equal(input.type, 'text')
  connection.disconnect(); window.happyDOM.abort()
})

test('a controlled field that becomes disabled proposes concealing and the owner decides', () => {
  const { window, input } = fixture(), changes = []
  const connection = connectPasswordField({ input, revealed: true, onRevealedChange: (revealed, details) => changes.push([revealed, details.trigger]) })
  assert.equal(input.type, 'text')
  connection.configure({ disabled: true }); assert.equal(input.type, 'password'); assert.deepEqual(changes, [[false, 'disabled']])
  connection.configure({ disabled: false }); assert.equal(input.type, 'text', 'the owner kept revealed, so the field is revealed again')
  connection.configure({ disabled: true }); connection.syncControlledValues({ revealed: false }); connection.configure({ disabled: false })
  assert.equal(input.type, 'password'); assert.equal(connection.getRevealed(), false)
  connection.disconnect(); window.happyDOM.abort()
})

test('configure moves the conceal listeners without a new connection and never cuts a composition', async () => {
  const { window, input, listeners, form } = fixture()
  const connection = connectPasswordField({ input, defaultRevealed: true })
  assert.deepEqual(open(listeners), ['document:reset', 'document:submit', 'input:compositionend', 'input:compositionstart', 'window:pagehide'])
  input.dispatchEvent(new window.CompositionEvent('compositionstart'))
  connection.configure({ concealOn: ['submit', 'reset', 'pagehide'] }); connection.configure({ concealOn: ['blur'] })
  assert.deepEqual(open(listeners), ['input:blur', 'input:compositionend', 'input:compositionstart'])
  form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true })); assert.equal(connection.getRevealed(), true, 'submit no longer conceals')
  input.dispatchEvent(new window.FocusEvent('blur')); assert.equal(connection.getRevealed(), false); assert.equal(input.type, 'text', 'the swap waits for the open composition')
  input.dispatchEvent(new window.CompositionEvent('compositionend')); await flush(); assert.equal(input.type, 'password')
  connection.configure({ concealOn: undefined }); assert.deepEqual(open(listeners), ['document:reset', 'document:submit', 'input:compositionend', 'input:compositionstart', 'window:pagehide'], 'absent means the defaults')
  connection.disconnect(); connection.configure({ concealOn: ['blur'] }); assert.deepEqual(open(listeners), []); window.happyDOM.abort()
})

test('attribute projections match the connection', () => {
  assert.deepEqual({ ...getPasswordFieldInputAttributes() }, { type: 'password', spellcheck: 'false', autocapitalize: 'off', autocorrect: 'off' })
  assert.equal(getPasswordFieldInputAttributes({ revealed: true }).type, 'text')
  assert.deepEqual({ ...getPasswordFieldToggleAttributes({ revealed: true, controls: 'secret' }) }, { type: 'button', 'aria-pressed': 'true', 'aria-controls': 'secret' })
  assert.equal(getPasswordFieldToggleAttributes({ revealed: false })['aria-pressed'], 'false')
})

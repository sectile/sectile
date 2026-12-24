import assert from 'node:assert/strict'
import test from 'node:test'
import { Window } from 'happy-dom'
import { connectNativeMessages, nativeIssueMessage } from '../.verification-dist/form/messages.js'

const say = (issue, details) => `ko:${issue}:${JSON.stringify(details)}`

function fixture(markup) {
  const window = new Window({ url: 'http://localhost/' }), document = window.document
  document.body.innerHTML = markup
  const element = document.querySelector('[data-control]')
  const invalid = () => { const event = new window.Event('invalid', { cancelable: true }); element.dispatchEvent(event); return event }
  return { window, document, element, invalid }
}
// happy-dom has no user edits, so the flags a browser derives from them are stubbed.
function stubValidity(element, flags) {
  const real = element.validity
  Object.defineProperty(element, 'validity', { configurable: true, get: () => new Proxy(real, { get: (target, name) => name in flags ? flags[name] : target[name] }) })
}

test('a failed native constraint is one issue with the details its message needs', () => {
  for (const [markup, flags, expected] of [
    ['<input data-control required>', {}, 'ko:missing:{}'],
    ['<select data-control required><option value=""></option></select>', {}, 'ko:missing:{}'],
    ['<input data-control type="email" value="x">', { typeMismatch: true }, 'ko:type-mismatch:{}'],
    ['<input data-control type="url" value="x">', { typeMismatch: true }, 'ko:type-mismatch:{"schemes":["http","https"]}'],
    ['<input data-control minlength="3" maxlength="5">', { tooShort: true }, 'ko:too-short:{"minLength":3,"maxLength":5}'],
    ['<input data-control maxlength="5">', { tooLong: true }, 'ko:too-long:{"maxLength":5}'],
    ['<input data-control pattern="a" title="a letter">', { patternMismatch: true }, 'ko:pattern-mismatch:{"title":"a letter"}'],
    ['<input data-control type="number" min="1" max="9">', { rangeOverflow: true }, 'ko:out-of-range:{"min":"1","max":"9"}'],
    ['<input data-control type="number" required>', { badInput: true, valueMissing: true }, 'ko:invalid-format:{}'],
    ['<input data-control type="number" step="5">', { stepMismatch: true }, 'ko:step-mismatch:{"step":"5"}'],
    ['<input data-control>', {}, ''],
  ]) {
    const { window, element } = fixture(markup)
    stubValidity(element, flags)
    assert.equal(nativeIssueMessage(element, say), expected, markup)
    assert.equal(nativeIssueMessage(element, undefined), '')
    element.setCustomValidity('mine'); assert.equal(nativeIssueMessage(element, say), '', 'a text of the application stays')
    window.happyDOM.abort()
  }
})

test('the bubble text stays from the invalid event to the next interaction', () => {
  for (const type of ['pointerdown', 'keydown', 'input', 'change', 'reset']) {
    const { window, document, element, invalid } = fixture('<form><input data-control required></form>')
    const connection = connectNativeMessages({ root: document, owns: target => target === element, messages: say })
    invalid(); assert.equal(element.validationMessage, 'ko:missing:{}')
    connection.refresh(); assert.equal(element.validationMessage, 'ko:missing:{}', 'a render keeps the text while its cause remains')
    invalid(); assert.equal(element.validationMessage, 'ko:missing:{}', 'its own text is not one of the application')
    document.body.dispatchEvent(new window.Event(type, { bubbles: true })); assert.equal(element.validity.customError, false, type)
    invalid(); element.value = 'x'; connection.refresh(); assert.equal(element.validity.valid, true, 'a value written without an event')
    connection.disconnect(); window.happyDOM.abort()
  }
})

test('the application decides the bubble in its own invalid listener', () => {
  const { window, document, element, invalid } = fixture('<input data-control required>')
  const other = document.createElement('input'); other.required = true; document.body.append(other)
  const connection = connectNativeMessages({ root: document, owns: target => target === element, messages: say })
  other.dispatchEvent(new window.Event('invalid', { cancelable: true })); assert.equal(other.validity.customError, false, 'another control is left alone')

  const prevent = event => event.preventDefault()
  element.addEventListener('invalid', prevent); invalid(); assert.equal(element.validity.customError, false, 'no bubble, no text')
  element.removeEventListener('invalid', prevent)

  element.addEventListener('invalid', () => element.setCustomValidity('mine'))
  invalid(); assert.equal(element.validationMessage, 'mine')
  document.body.dispatchEvent(new window.Event('keydown', { bubbles: true })); assert.equal(element.validationMessage, 'mine')
  connection.disconnect(); window.happyDOM.abort()
})

test('disconnect withdraws the text and every listener', () => {
  const { window, document, element, invalid } = fixture('<input data-control required>')
  const listeners = new Map()
  const count = (type, change) => listeners.set(type, (listeners.get(type) ?? 0) + change)
  const { addEventListener, removeEventListener } = document
  document.addEventListener = function (type, ...rest) { count(type, 1); return addEventListener.call(this, type, ...rest) }
  document.removeEventListener = function (type, ...rest) { count(type, -1); return removeEventListener.call(this, type, ...rest) }
  for (let turn = 0; turn < 3; turn++) {
    const connection = connectNativeMessages({ root: document, owns: target => target === element, messages: say })
    assert.deepEqual([...listeners].filter(([, value]) => value > 0), [['invalid', 1]], 'an idle control waits for one event')
    invalid(); assert.equal(element.validity.customError, true)
    connection.disconnect(); connection.disconnect()
    assert.equal(element.validity.customError, false)
    assert.equal([...listeners.values()].every(value => value <= 0), true)
    listeners.clear()
    invalid(); assert.equal(element.validity.customError, false)
  }
  window.happyDOM.abort()
})

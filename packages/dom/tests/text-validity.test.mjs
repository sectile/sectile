import assert from 'node:assert/strict'
import test from 'node:test'
import { Window } from 'happy-dom'
import { composeSchemeURL, connectTextValidity, stripScheme } from '../.verification-dist/text.js'

function fixture(type, attributes = {}) {
  const window = new Window({ url: 'http://localhost/' }), document = window.document, input = document.createElement('input')
  input.type = type
  for (const [name, value] of Object.entries(attributes)) input.setAttribute(name, value)
  document.body.append(input)
  const issues = [], messages = []
  const message = (issue, details) => { messages.push([issue, details]); return `ko:${issue}` }
  const type_ = (value) => { input.value = value; input.dispatchEvent(new window.Event('input', { bubbles: true })) }
  return { window, input, issues, messages, message, type: type_, onIssueChange: (issue) => issues.push(issue) }
}
// happy-dom reports the constraints a browser derives from user edits only when asked, so those flags are stubbed.
function stubValidity(input, flags) {
  const real = input.validity
  Object.defineProperty(input, 'validity', { configurable: true, get: () => new Proxy(real, { get: (target, name) => name in flags ? flags[name] : target[name] }) })
}

test('an email maps the platform validity to one issue with the planted localized message', () => {
  const { window, input, issues, message, onIssueChange, type } = fixture('email', { required: '' })
  const connection = connectTextValidity({ element: input, message, onIssueChange })
  assert.equal(connection.getIssue(), 'missing'); assert.deepEqual(issues, [], 'the first reading is not a change')
  assert.equal(input.validationMessage, 'ko:missing'); assert.equal(input.validity.customError, true); assert.equal(input.checkValidity(), false)
  type('nope'); assert.equal(connection.getIssue(), 'type-mismatch'); assert.equal(input.validationMessage, 'ko:type-mismatch')
  type('name@example.com'); assert.equal(connection.getIssue(), null)
  assert.equal(input.validity.customError, false); assert.equal(input.validationMessage, ''); assert.equal(input.checkValidity(), true)
  type(''); type('x@y.z'); assert.deepEqual(issues, ['type-mismatch', null, 'missing', null])
  connection.disconnect(); window.happyDOM.abort()
})

test('an optional empty email is valid and a required one is missing; precedence is missing, mismatch, scheme, length, pattern', () => {
  const { window, input, type, message } = fixture('email')
  const connection = connectTextValidity({ element: input, message })
  assert.equal(connection.getIssue(), null)
  type('bad'); assert.equal(connection.getIssue(), 'type-mismatch')
  stubValidity(input, { tooShort: true, tooLong: true, patternMismatch: true }); type('bad2'); assert.equal(connection.getIssue(), 'type-mismatch')
  type('a@b.co'); assert.equal(connection.getIssue(), 'too-short')
  stubValidity(input, { tooShort: false, tooLong: true, patternMismatch: true }); type('a@b.cc'); assert.equal(connection.getIssue(), 'too-long')
  stubValidity(input, { tooShort: false, tooLong: false, patternMismatch: true }); type('a@b.cd'); assert.equal(connection.getIssue(), 'pattern-mismatch')
  stubValidity(input, { valueMissing: true, typeMismatch: true }); type('a@b.ce'); assert.equal(connection.getIssue(), 'missing')
  connection.disconnect(); window.happyDOM.abort()
})

test('a fixed scheme composes the URL, absorbs its own prefix once and keeps another scheme', () => {
  for (const [text, url] of [
    ['', ''], ['  ', ''], ['https://', ''], ['example.com/a', 'https://example.com/a'], [' example.com ', 'https://example.com'],
    ['HTTPS://example.com', 'https://example.com'], ['http://example.com', 'http://example.com'], ['localhost:3000', 'https://localhost:3000'],
  ]) assert.equal(composeSchemeURL(text, 'https'), url, text)
  assert.equal(stripScheme('https://example.com', 'https'), 'example.com')
  assert.equal(stripScheme('http://example.com', 'https'), 'http://example.com')
})

test('a fixed scheme checks the composed URL of a text input and submits it in place of the typed text', () => {
  const { window, input, type, issues, onIssueChange } = fixture('text', { name: 'site' })
  const form = window.document.createElement('form'); window.document.body.append(form); form.append(input)
  const connection = connectTextValidity({ element: input, scheme: 'https', onIssueChange })
  type('example.com'); assert.equal(connection.getIssue(), null)
  type('exa mple'); assert.equal(connection.getIssue(), 'type-mismatch'); assert.equal(input.checkValidity(), false)
  type('http://example.com'); assert.equal(connection.getIssue(), 'scheme-not-allowed')
  connection.configure({ schemes: ['https', 'http'] }); assert.equal(connection.getIssue(), null)
  type('example.com')
  const submitted = () => {
    const formData = new window.FormData(form)
    const event = new window.Event('formdata', { bubbles: true })
    Object.defineProperty(event, 'formData', { value: formData })
    form.dispatchEvent(event)
    return formData.get('site')
  }
  assert.equal(submitted(), 'https://example.com')
  connection.disconnect(); assert.equal(submitted(), 'example.com', 'the listener is released')
  assert.deepEqual(issues, ['type-mismatch', 'scheme-not-allowed', null])
  window.happyDOM.abort()
})

test('message details carry the length bounds', () => {
  const { window, input, type, message, messages } = fixture('text', { minlength: '5', maxlength: '9' })
  const connection = connectTextValidity({ element: input, message })
  stubValidity(input, { tooShort: true }); type('abc')
  assert.deepEqual(messages.at(-1), ['too-short', { minLength: 5, maxLength: 9 }])
  connection.disconnect(); window.happyDOM.abort()
})

test('a url accepts only the allow-listed schemes and reads the scheme without parsing', () => {
  const { window, input, type, message, messages, issues, onIssueChange } = fixture('url')
  const connection = connectTextValidity({ element: input, message, onIssueChange })
  // happy-dom parses a URL more strictly than a browser (scheme case, '+'), so the platform verdict is stubbed away here.
  stubValidity(input, { typeMismatch: false })
  for (const [text, issue] of [
    ['https://example.com/a?b=c#d', null], ['http://example.com', null], ['HTTPS://EXAMPLE.COM', null], ['Http://example.com', null],
    ['javascript:alert(1)', 'scheme-not-allowed'], ['JavaScript:alert(1)', 'scheme-not-allowed'], ['data:text/html,hi', 'scheme-not-allowed'],
    ['ftp://example.com', 'scheme-not-allowed'], ['mailto:a@b.c', 'scheme-not-allowed'], ['https:', null], ['httpss://example.com', 'scheme-not-allowed'],
    ['', null],
  ]) {
    type(text); assert.equal(connection.getIssue(), issue, text)
    assert.equal(input.validity.customError, issue === 'scheme-not-allowed', text)
  }
  assert.deepEqual(messages.find(([issue]) => issue === 'scheme-not-allowed'), ['scheme-not-allowed', { schemes: ['http', 'https'] }])
  assert.ok(issues.includes('scheme-not-allowed'))
  connection.disconnect(); window.happyDOM.abort()
})

test('a configured scheme list replaces the default', () => {
  const { window, input, type } = fixture('url')
  const connection = connectTextValidity({ element: input, schemes: ['https', 'git+ssh'] })
  stubValidity(input, { typeMismatch: false })
  type('http://example.com'); assert.equal(connection.getIssue(), 'scheme-not-allowed')
  type('git+ssh://host/repo'); assert.equal(connection.getIssue(), null)
  type('GIT+SSH://host/repo'); assert.equal(connection.getIssue(), null)
  type('git-ssh://host/repo'); assert.equal(connection.getIssue(), 'scheme-not-allowed')
  connection.disconnect(); window.happyDOM.abort()
})

test('without a message the platform text stands but an issue only this module knows still blocks the form', () => {
  const { window, input, type } = fixture('url')
  const connection = connectTextValidity({ element: input })
  type('example.com'); assert.equal(connection.getIssue(), 'type-mismatch')
  assert.equal(input.validity.customError, false, 'the browser message stands')
  type('ftp://example.com'); assert.equal(connection.getIssue(), 'scheme-not-allowed')
  assert.equal(input.validity.customError, true); assert.equal(input.checkValidity(), false); assert.equal(input.validationMessage, 'scheme-not-allowed')
  type('https://example.com'); assert.equal(input.validity.customError, false); assert.equal(input.checkValidity(), true)
  connection.disconnect(); window.happyDOM.abort()
})

test('refresh reads attributes changed after connect and a host issue stays until it is cleared', () => {
  const { window, input, issues, message, onIssueChange } = fixture('tel')
  const connection = connectTextValidity({ element: input, message, onIssueChange })
  assert.equal(connection.getIssue(), null)
  input.required = true; connection.refresh(); assert.equal(connection.getIssue(), 'missing')
  input.required = false; input.value = '12'; connection.refresh('invalid-format'); assert.equal(connection.getIssue(), 'invalid-format'); assert.equal(input.validationMessage, 'ko:invalid-format')
  connection.refresh(); assert.equal(connection.getIssue(), 'invalid-format')
  input.dispatchEvent(new window.Event('change')); assert.equal(connection.getIssue(), 'invalid-format')
  connection.refresh(null); assert.equal(connection.getIssue(), null); assert.equal(input.validity.customError, false)
  assert.deepEqual(issues, ['missing', 'invalid-format', null])
  connection.disconnect(); window.happyDOM.abort()
})

test('disconnect removes both listeners, clears the planted message and is idempotent', () => {
  const { window, input, message, type, issues, onIssueChange } = fixture('email', { required: '' })
  const added = [], original = { add: input.addEventListener.bind(input), remove: input.removeEventListener.bind(input) }
  input.addEventListener = (name, listener, options) => { added.push(name); return original.add(name, listener, options) }
  input.removeEventListener = (name, listener, options) => { added.splice(added.indexOf(name), 1); return original.remove(name, listener, options) }
  const connection = connectTextValidity({ element: input, message, onIssueChange })
  assert.deepEqual([...added].sort(), ['change', 'input']); assert.equal(input.validity.customError, true)
  connection.disconnect(); connection.disconnect()
  assert.deepEqual(added, []); assert.equal(input.validity.customError, false)
  type('nope'); assert.equal(issues.length, 0); assert.equal(input.validity.customError, false)
  connection.refresh(); assert.equal(input.validity.customError, false)
  window.happyDOM.abort()
})

test('keystrokes inside one issue ask for the message once and reuse one details object', () => {
  const { window, input, type, message, messages } = fixture('email', { maxlength: '40' })
  const connection = connectTextValidity({ element: input, message })
  type('a'); type('ab'); type('abc'); type('abcd')
  assert.equal(connection.getIssue(), 'type-mismatch')
  assert.equal(messages.length, 1, 'the message function runs when the issue appears, not on every keystroke')
  connection.refresh(); connection.refresh()
  assert.equal(messages.length, 1, 'a refresh that finds nothing new does not ask again')
  type('abcd@example.com'); type('abcd'); assert.equal(messages.length, 2)
  assert.equal(messages[0][1], messages[1][1], 'the frozen details are shared while the bounds stay the same')
  input.maxLength = 12; connection.refresh()
  assert.deepEqual(messages.at(-1), ['type-mismatch', { maxLength: 12 }], 'a changed bound is asked again')
  connection.disconnect(); window.happyDOM.abort()
})

test('configure replaces the allow-list and the message function and reports the issue that follows', () => {
  const { window, input, type, issues, message, messages, onIssueChange } = fixture('url')
  const connection = connectTextValidity({ element: input, message, onIssueChange })
  stubValidity(input, { typeMismatch: false })
  type('ftp://example.com/file'); assert.equal(connection.getIssue(), 'scheme-not-allowed')
  connection.configure({ schemes: ['ftp'] }); assert.equal(connection.getIssue(), null); assert.equal(input.validity.customError, false)
  connection.configure({ schemes: ['https'] }); assert.equal(connection.getIssue(), 'scheme-not-allowed'); assert.deepEqual(issues, ['scheme-not-allowed', null, 'scheme-not-allowed'])
  assert.deepEqual(messages.at(-1), ['scheme-not-allowed', { schemes: ['https'] }])
  connection.configure({ message: (issue) => `en:${issue}` }); assert.equal(input.validationMessage, 'en:scheme-not-allowed', 'a new message function localizes the same issue again')
  assert.deepEqual(issues, ['scheme-not-allowed', null, 'scheme-not-allowed'], 'the same issue is not reported twice')
  connection.disconnect(); connection.configure({ schemes: ['http'] }); assert.equal(input.validity.customError, false); window.happyDOM.abort()
})

import assert from 'node:assert/strict'
import test from 'node:test'
import { createTestWindow } from './happy-dom.mjs'

const browserWindow = createTestWindow({ url: 'http://localhost/' })
Object.assign(globalThis, {
  window: browserWindow,
  document: browserWindow.document,
  Node: browserWindow.Node,
  Element: browserWindow.Element,
  HTMLElement: browserWindow.HTMLElement,
  HTMLInputElement: browserWindow.HTMLInputElement,
  HTMLFormElement: browserWindow.HTMLFormElement,
  FormData: browserWindow.FormData,
  SubmitEvent: browserWindow.SubmitEvent,
  HTMLTextAreaElement: browserWindow.HTMLTextAreaElement,
  SVGElement: browserWindow.SVGElement,
  Event: browserWindow.Event,
  KeyboardEvent: browserWindow.KeyboardEvent,
  FocusEvent: browserWindow.FocusEvent,
  CompositionEvent: browserWindow.CompositionEvent,
  MutationObserver: browserWindow.MutationObserver,
})

const { createApp, h, nextTick, ref } = await import('vue')
const { PasswordFieldInput, PasswordFieldRoot, PasswordFieldToggle } = await import('../.verification-dist/password-field.js')
const { SearchField } = await import('../.verification-dist/search-field.js')
const { EmailField } = await import('../.verification-dist/email-field.js')
const { URLField } = await import('../.verification-dist/url-field.js')
const { TelField } = await import('../.verification-dist/tel-field.js')
const { FormField, FormRoot } = await import('../.verification-dist/form.js')

const drain = async () => { for (let turn = 0; turn < 6; turn++) await nextTick(); await new Promise(resolve => setTimeout(resolve, 0)) }
async function mount(render) {
  const host = document.createElement('div'); document.body.append(host)
  const errors = [], app = createApp({ render }); app.config.errorHandler = error => errors.push(error)
  app.mount(host); await drain()
  return { host, errors, async unmount() { app.unmount(); host.remove() } }
}
const type = async (input, text) => { input.focus(); input.value = text; input.dispatchEvent(new Event('input', { bubbles: true })); await drain() }
const key = async (input, name) => { input.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true })); await drain() }

test('password field toggles through the button, keeps the value and the label, and conceals on form submit', async () => {
  const revealed = [], values = []
  const { host, errors, unmount } = await mount(() => h('form', {}, [h(PasswordFieldRoot, { 'onUpdate:revealed': (value, details) => revealed.push([value, details.trigger]) }, {
    default: () => [
      h(PasswordFieldInput, { autocomplete: 'current-password', defaultValue: 'secret', 'onUpdate:modelValue': value => values.push(value) }),
      h(PasswordFieldToggle, { label: 'Show password' }),
    ],
  })]))
  try {
    const input = host.querySelector('input'), button = host.querySelector('button')
    assert.equal(input.type, 'password'); assert.equal(button.getAttribute('aria-pressed'), 'false')
    const press = new Event('mousedown', { bubbles: true, cancelable: true }); button.dispatchEvent(press); assert.equal(press.defaultPrevented, true, 'a pointer press keeps the input focus')
    button.click(); await drain()
    assert.equal(input.type, 'text'); assert.equal(input.value, 'secret'); assert.equal(button.getAttribute('aria-pressed'), 'true')
    assert.equal(button.getAttribute('aria-label'), 'Show password'); assert.equal(button.getAttribute('aria-controls'), input.id)
    await type(input, 'secret2'); assert.deepEqual(values, ['secret2']); assert.equal(input.type, 'text')
    host.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); await drain()
    assert.equal(input.type, 'password'); assert.equal(button.getAttribute('aria-pressed'), 'false')
    assert.deepEqual(revealed, [[true, 'toggle'], [false, 'submit']]); assert.deepEqual(errors, [])
  } finally { await unmount() }
})

test('a controlled reveal state waits for the owner and a disabled root conceals and disables the toggle', async () => {
  const state = ref({ revealed: false, disabled: false }), proposals = []
  const { host, errors, unmount } = await mount(() => h(PasswordFieldRoot, { ...state.value, 'onUpdate:revealed': value => proposals.push(value) }, {
    default: () => [h(PasswordFieldInput, { autocomplete: 'new-password' }), h(PasswordFieldToggle, { label: 'Show' })],
  }))
  try {
    const input = host.querySelector('input'), button = host.querySelector('button')
    button.click(); await drain(); assert.deepEqual(proposals, [true]); assert.equal(input.type, 'password', 'the owner has not accepted')
    state.value = { revealed: true, disabled: false }; await drain(); assert.equal(input.type, 'text'); assert.equal(button.getAttribute('aria-pressed'), 'true')
    state.value = { revealed: true, disabled: true }; await drain()
    assert.equal(input.type, 'password'); assert.equal(button.hasAttribute('disabled'), true); assert.equal(input.disabled, true)
    assert.deepEqual(errors, [])
  } finally { await unmount() }
})

test('a revealed password field that becomes disabled conceals, announces it and stays concealed when enabled again', async () => {
  const disabled = ref(false), revealed = []
  const { host, errors, unmount } = await mount(() => h(PasswordFieldRoot, { disabled: disabled.value, 'onUpdate:revealed': (value, details) => revealed.push([value, details.trigger]) }, {
    default: () => [h(PasswordFieldInput, { autocomplete: 'current-password' }), h(PasswordFieldToggle, { label: 'Show' })],
  }))
  try {
    const input = host.querySelector('input'), button = host.querySelector('button')
    button.click(); await drain(); assert.equal(input.type, 'text')
    disabled.value = true; await drain(); assert.equal(input.type, 'password'); assert.deepEqual(revealed, [[true, 'toggle'], [false, 'disabled']])
    disabled.value = false; await drain(); assert.equal(input.type, 'password', 'the revealed state is not silently restored'); assert.equal(button.getAttribute('aria-pressed'), 'false')
    assert.deepEqual(revealed.length, 2); assert.deepEqual(errors, [])
  } finally { await unmount() }
})

test('a controlled password field proposes concealing when disabled and follows the owner', async () => {
  const state = ref({ revealed: true, disabled: false }), proposals = []
  const { host, errors, unmount } = await mount(() => h(PasswordFieldRoot, { ...state.value, 'onUpdate:revealed': (value, details) => proposals.push([value, details.trigger]) }, {
    default: () => [h(PasswordFieldInput, { autocomplete: 'new-password' }), h(PasswordFieldToggle, { label: 'Show' })],
  }))
  try {
    const input = host.querySelector('input'); assert.equal(input.type, 'text')
    state.value = { revealed: true, disabled: true }; await drain(); assert.equal(input.type, 'password'); assert.deepEqual(proposals, [[false, 'disabled']])
    state.value = { revealed: false, disabled: true }; await drain(); state.value = { revealed: false, disabled: false }; await drain()
    assert.equal(input.type, 'password'); assert.deepEqual(errors, [])
  } finally { await unmount() }
})

test('new inline conceal triggers on every render neither reconnect nor cut an IME composition', async () => {
  const renders = ref(0), registered = []
  const documentAdd = document.addEventListener.bind(document)
  document.addEventListener = (name, ...rest) => { registered.push(name); return documentAdd(name, ...rest) }
  try {
    const { host, errors, unmount } = await mount(() => h(PasswordFieldRoot, { concealOn: ['submit', 'reset'], 'data-render': renders.value }, {
      default: () => [h(PasswordFieldInput, { autocomplete: 'current-password' }), h(PasswordFieldToggle, { label: 'Show' })],
    }))
    try {
      const input = host.querySelector('input'), button = host.querySelector('button'), atMount = registered.length
      input.dispatchEvent(new CompositionEvent('compositionstart')); button.click(); await drain(); assert.equal(input.type, 'password', 'the swap waits for the composition')
      renders.value += 1; await drain(); renders.value += 1; await drain()
      assert.equal(registered.length, atMount, 'no new document listener'); assert.equal(input.type, 'password', 'a render does not end the composition')
      input.dispatchEvent(new CompositionEvent('compositionend')); await drain(); assert.equal(input.type, 'text'); assert.deepEqual(errors, [])
    } finally { await unmount() }
  } finally { document.addEventListener = documentAdd }
})

test('password field unmount removes its document and window listeners', async () => {
  const counts = new Map()
  const track = (owner, label) => {
    const add = owner.addEventListener.bind(owner), remove = owner.removeEventListener.bind(owner)
    owner.addEventListener = (type, ...rest) => { const name = `${label}:${type}`; counts.set(name, (counts.get(name) ?? 0) + 1); return add(type, ...rest) }
    owner.removeEventListener = (type, ...rest) => { const name = `${label}:${type}`; counts.set(name, (counts.get(name) ?? 0) - 1); return remove(type, ...rest) }
  }
  track(document, 'document'); track(window, 'window')
  const { unmount } = await mount(() => h(PasswordFieldRoot, {}, { default: () => [h(PasswordFieldInput, { autocomplete: 'current-password' })] }))
  assert.equal(counts.get('document:submit'), 1); assert.equal(counts.get('window:pagehide'), 1)
  await unmount(); await drain()
  assert.equal(counts.get('document:submit'), 0); assert.equal(counts.get('document:reset'), 0); assert.equal(counts.get('window:pagehide'), 0)
})

test('email field plants the localized message, reports issue changes and clears them', async () => {
  const issues = [], values = [], messages = (issue) => `ko:${issue}`
  const { host, errors, unmount } = await mount(() => h(EmailField, { required: true, messages, 'onIssue-change': issue => issues.push(issue), 'onUpdate:modelValue': value => values.push(value) }))
  try {
    const input = host.querySelector('input')
    assert.equal(input.type, 'email'); assert.equal(input.validationMessage, 'ko:missing')
    await type(input, 'nope'); assert.equal(input.validationMessage, 'ko:type-mismatch'); assert.equal(input.checkValidity(), false)
    await type(input, 'name@example.com'); assert.equal(input.checkValidity(), true); assert.equal(input.validationMessage, '')
    assert.deepEqual(issues, ['type-mismatch', null]); assert.deepEqual(values, ['nope', 'name@example.com']); assert.deepEqual(errors, [])
  } finally { await unmount() }
})

test('url field blocks a scheme outside the allow-list and follows a changed list', async () => {
  const schemes = ref(undefined), issues = []
  const { host, errors, unmount } = await mount(() => h(URLField, { schemes: schemes.value, 'onIssue-change': issue => issues.push(issue) }))
  try {
    const input = host.querySelector('input'); assert.equal(input.type, 'url')
    // happy-dom accepts only http, https and ftp as URLs; javascript: and data: are covered by the DOM unit test
    // with a stubbed platform verdict and by the Chromium check recorded in the decision.
    await type(input, 'ftp://example.com/a'); assert.equal(issues.at(-1), 'scheme-not-allowed'); assert.equal(input.checkValidity(), false)
    await type(input, 'https://example.com'); assert.equal(issues.at(-1), null); assert.equal(input.checkValidity(), true)
    await type(input, 'ftp://example.com/file'); assert.equal(issues.at(-1), 'scheme-not-allowed')
    schemes.value = ['ftp']; await drain(); assert.equal(input.checkValidity(), true); assert.deepEqual(errors, [])
    // The reported issue follows the new list too, not only the platform validity.
    assert.equal(issues.at(-1), null)
    schemes.value = ['https']; await drain(); assert.equal(issues.at(-1), 'scheme-not-allowed')
  } finally { await unmount() }
})

test('url field with a fixed scheme shows the rest and models the full URL', async () => {
  const model = ref('https://example.com'), values = [], issues = []
  const { host, errors, unmount } = await mount(() => h(URLField, {
    scheme: 'https', modelValue: model.value, 'onIssue-change': issue => issues.push(issue),
    'onUpdate:modelValue': value => { values.push(value); model.value = value },
  }))
  try {
    const input = host.querySelector('input')
    assert.equal(input.type, 'text'); assert.equal(input.getAttribute('inputmode'), 'url'); assert.equal(input.value, 'example.com')
    await type(input, 'example.org/a'); assert.equal(values.at(-1), 'https://example.org/a'); assert.equal(input.value, 'example.org/a')
    await type(input, 'https://pasted.test'); assert.equal(values.at(-1), 'https://pasted.test'); assert.equal(input.value, 'pasted.test')
    await type(input, 'http://other.test'); assert.equal(input.value, 'http://other.test'); assert.equal(issues.at(-1), 'scheme-not-allowed')
    await type(input, 'a '); assert.equal(input.value, 'a ', 'a space being typed stays'); assert.equal(values.at(-1), 'https://a')
    await type(input, 'a b'); assert.equal(input.value, 'a b'); assert.equal(issues.at(-1), 'type-mismatch')
    await type(input, ''); assert.equal(values.at(-1), '')
    model.value = 'https://set.test'; await drain(); assert.equal(input.value, 'set.test'); assert.deepEqual(errors, [])
  } finally { await unmount() }
})

test('an uncontrolled url field with a fixed scheme keeps its own full URL', async () => {
  const values = []
  const { host, errors, unmount } = await mount(() => h(URLField, { scheme: 'https', defaultValue: 'https://first.test', 'onUpdate:modelValue': value => values.push(value) }))
  try {
    const input = host.querySelector('input'); assert.equal(input.value, 'first.test')
    await type(input, 'second.test'); assert.equal(input.value, 'second.test'); assert.deepEqual(values, ['https://second.test']); assert.deepEqual(errors, [])
  } finally { await unmount() }
})

test('search field requests by reason, stays silent while composing and releases its timer on unmount', async () => {
  const searches = [], values = []
  let field
  const { host, errors, unmount } = await mount(() => h(SearchField, { ref: (instance) => { field = instance }, debounce: 20, 'onUpdate:modelValue': value => values.push(value), onSearch: details => searches.push([details.query, details.reason]) }))
  try {
    const input = host.querySelector('input'); assert.equal(input.type, 'search'); assert.equal(input.getAttribute('enterkeyhint'), 'search')
    input.dispatchEvent(new CompositionEvent('compositionstart')); input.value = 'ㅅ'; input.dispatchEvent(new Event('input', { bubbles: true }))
    await new Promise(resolve => setTimeout(resolve, 60)); await key(input, 'Enter'); assert.deepEqual(searches, [], 'nothing while composing')
    input.value = '서'; input.dispatchEvent(new CompositionEvent('compositionend')); input.dispatchEvent(new Event('input', { bubbles: true }))
    await new Promise(resolve => setTimeout(resolve, 60)); await drain(); assert.deepEqual(searches, [['서', 'debounce']])
    await key(input, 'Enter'); assert.deepEqual(searches.at(-1), ['서', 'enter'])
    assert.equal(field.clear(), true); await drain(); assert.deepEqual(searches.at(-1), ['', 'clear']); assert.equal(input.value, '')
    await type(input, 'x'); await unmount(); await new Promise(resolve => setTimeout(resolve, 60))
    assert.equal(searches.length, 3, 'a pending request is cancelled with the component'); assert.deepEqual(errors, [])
  } finally { host.remove() }
})

test('a changed debounce keeps the pending request and the last requested query of a search field', async () => {
  const debounce = ref(30), searches = [], wait = ms => new Promise(resolve => setTimeout(resolve, ms))
  let field
  const { host, errors, unmount } = await mount(() => h(SearchField, { ref: instance => { field = instance }, debounce: debounce.value, onSearch: details => searches.push([details.query, details.reason]) }))
  try {
    const input = host.querySelector('input')
    await type(input, 'a'); await wait(60); assert.deepEqual(searches, [['a', 'debounce']])
    await type(input, 'ab'); debounce.value = 60; await drain()
    await wait(120); assert.deepEqual(searches.at(-1), ['ab', 'debounce'], 'the pending request survives the new debounce')
    assert.equal(field.clear(), true); await drain(); assert.deepEqual(searches.at(-1), ['', 'clear'], 'the clear is requested because the last query was not empty')
    assert.deepEqual(errors, [])
  } finally { await unmount() }
})

test('tel field commits a canonical value, submits it through a hidden input and keeps an invalid draft', async () => {
  const values = [], issues = [], policies = { format: (value) => value.replace(/^(\d{3})(\d+)$/, '$1-$2') }
  const { host, errors, unmount } = await mount(() => h('form', {}, [h(TelField, { name: 'phone', policies, required: true, messages: (issue) => `ko:${issue}`,
    'onUpdate:modelValue': value => values.push(value), 'onIssue-change': issue => issues.push(issue) })]))
  try {
    const input = host.querySelector('input[type="tel"]'), hidden = host.querySelector('input[type="hidden"]')
    assert.equal(input.hasAttribute('name'), false); assert.equal(hidden.name, 'phone'); assert.equal(hidden.value, '')
    await type(input, '010 1234 5678'); assert.deepEqual(values, [], 'typing does not commit'); assert.equal(hidden.value, '')
    await key(input, 'Enter'); assert.deepEqual(values, ['01012345678']); assert.equal(hidden.value, '01012345678'); assert.equal(input.value, '010-12345678')
    await type(input, '12ab'); input.dispatchEvent(new FocusEvent('blur')); await drain()
    assert.deepEqual(values, ['01012345678', null]); assert.equal(hidden.value, '', 'a stale value is never submitted')
    assert.equal(input.value, '12ab'); assert.equal(input.validationMessage, 'ko:invalid-format'); assert.equal(issues.at(-1), 'invalid-format')
    await type(input, ''); await key(input, 'Enter'); assert.equal(issues.at(-1), 'missing', 'an empty required field is missing, not an invalid format')
    assert.equal(hidden.value, ''); assert.deepEqual(errors, [])
  } finally { await unmount() }
})

test('a tel field leaves the text that is typed to the person, whatever its model does to the number', async () => {
  const values = []
  const { host, errors, unmount } = await mount(() => h(TelField, { modelModifiers: { trim: true, number: true, lazy: true }, 'onUpdate:modelValue': value => values.push(value) }))
  try {
    const input = host.querySelector('input[type="tel"]')
    await type(input, '010 '); assert.equal(input.value, '010 ')
    await type(input, '010 1234 5678'); await key(input, 'Enter')
    assert.deepEqual([input.value, values.length, errors], ['01012345678', 1, []])
  } finally { await unmount() }
})

test('a tel field outside its form is checked and settled by it', async () => {
  const sent = []
  const { host, errors, unmount } = await mount(() => [
    h('form', { id: 'contact', onSubmit: event => { event.preventDefault(); sent.push([...new FormData(event.target).entries()]) } }),
    h(TelField, { name: 'phone', form: 'contact', required: true }),
  ])
  try {
    const form = host.querySelector('form'), input = host.querySelector('input[type="tel"]')
    form.requestSubmit(); await drain()
    assert.deepEqual(sent, [], 'an empty required number holds the form back')
    await type(input, '010 1234 5678'); form.requestSubmit(); await drain()
    assert.deepEqual([sent, errors], [[[['phone', '01012345678']]], []])
  } finally { await unmount() }
})

test('email, url and tel fields expose clear: the text empties and the committed value follows', async () => {
  const emails = [], phones = []
  let email, url, tel, locked
  const { host, errors, unmount } = await mount(() => h('div', {}, [
    h(EmailField, { ref: (instance) => { email = instance }, defaultValue: 'name@example.com', 'onUpdate:modelValue': value => emails.push(value) }),
    h(URLField, { ref: (instance) => { url = instance }, defaultValue: 'https://example.com' }),
    h(TelField, { ref: (instance) => { tel = instance }, defaultValue: '0212345678', name: 'phone', 'onUpdate:modelValue': value => phones.push(value) }),
    h(EmailField, { disabled: true, defaultValue: 'locked@example.com', ref: (instance) => { locked = instance } }),
  ]))
  try {
    const [emailInput, urlInput, telInput, lockedInput] = host.querySelectorAll('input:not([type="hidden"])')
    assert.equal(email.clear(), true); await drain(); assert.equal(emailInput.value, ''); assert.deepEqual(emails, [''])
    assert.equal(url.clear(), true); await drain(); assert.equal(urlInput.value, '')
    assert.equal(tel.clear(), true); await drain(); assert.equal(telInput.value, ''); assert.deepEqual(phones, [null])
    assert.equal(host.querySelector('input[type="hidden"]').value, '')
    assert.equal(locked.clear(), false); await drain(); assert.equal(lockedInput.value, 'locked@example.com'); assert.deepEqual(errors, [])
  } finally { await unmount() }
})

test('a controlled tel field returns to the owner value when the proposal is refused and follows owner updates', async () => {
  const model = ref('0212345678'), values = []
  const { host, errors, unmount } = await mount(() => h(TelField, { modelValue: model.value, name: 'phone', 'onUpdate:modelValue': value => values.push(value) }))
  try {
    const input = host.querySelector('input[type="tel"]'), hidden = host.querySelector('input[type="hidden"]')
    assert.equal(input.value, '0212345678'); await type(input, '0299998888'); await key(input, 'Enter')
    assert.deepEqual(values, ['0299998888']); assert.equal(hidden.value, '0212345678', 'the owner has not accepted')
    model.value = '0311112222'; await drain(); assert.equal(input.value, '0311112222'); assert.equal(hidden.value, '0311112222')
    assert.deepEqual(errors, [])
  } finally { await unmount() }
})

test('a tel field keeps its invalid draft and issue when inline policies and messages are new on every render', async () => {
  const renders = ref(0), issues = [], values = [], registered = [], prototype = HTMLInputElement.prototype, original = prototype.addEventListener
  prototype.addEventListener = function (name, ...rest) { registered.push(name); return original.call(this, name, ...rest) }
  try {
    const { host, errors, unmount } = await mount(() => h('form', {}, [h(TelField, {
      name: 'phone', key: 'phone', 'data-render': renders.value, policies: { format: value => value }, messages: issue => `ko:${issue}`,
      'onUpdate:modelValue': value => values.push(value), 'onIssue-change': issue => issues.push(issue),
    })]))
    try {
      const input = host.querySelector('input[type="tel"]'), hidden = host.querySelector('input[type="hidden"]'), atMount = registered.length
      await type(input, '12ab'); input.dispatchEvent(new FocusEvent('blur')); await drain()
      assert.deepEqual(issues, ['invalid-format']); assert.equal(input.validationMessage, 'ko:invalid-format')
      renders.value += 1; await drain(); renders.value += 1; await drain()
      assert.equal(input.validity.customError, true, 'the kept invalid draft still blocks submission'); assert.equal(input.checkValidity(), false)
      assert.equal(input.validationMessage, 'ko:invalid-format'); assert.equal(hidden.value, ''); assert.deepEqual(issues, ['invalid-format'], 'no spurious or lost notification')
      assert.equal(registered.length, atMount, 'new options do not recreate the connection')
      await type(input, '0212345678'); await key(input, 'Enter')
      assert.deepEqual(values, ['0212345678']); assert.equal(input.checkValidity(), true); assert.deepEqual(issues, ['invalid-format', null]); assert.deepEqual(errors, [])
    } finally { await unmount() }
  } finally { prototype.addEventListener = original }
})

test('a Form submission settles the draft that is still being edited before it reads the hidden input', async () => {
  const submissions = []
  const { host, errors, unmount } = await mount(() => h(FormRoot, { onSubmit: event => { event.preventDefault(); submissions.push([...event.formData.entries()]) } }, {
    default: () => h(FormField, { name: 'phone' }, { default: () => h(TelField, { defaultValue: '0212345678' }) }),
  }))
  try {
    const input = host.querySelector('input[type="tel"]'), hidden = host.querySelector('input[type="hidden"]')
    await type(input, '010 9999 8888'); assert.equal(hidden.value, '0212345678', 'typing does not commit')
    host.querySelector('form').requestSubmit(); await drain()
    assert.deepEqual(submissions, [[['phone', '01099998888']]], 'the form submits the edited number, not the previous value')
    assert.equal(hidden.value, '01099998888'); assert.deepEqual(errors, [])
  } finally { await unmount() }
})

test('a tel field in a plain form returns to its default, its hidden input and its validity on a native reset', async () => {
  const values = [], issues = []
  const { host, errors, unmount } = await mount(() => h('form', {}, [h(TelField, { name: 'phone', defaultValue: '0212345678', 'onUpdate:modelValue': value => values.push(value), 'onIssue-change': issue => issues.push(issue) })]))
  try {
    const form = host.querySelector('form'), input = host.querySelector('input[type="tel"]'), hidden = host.querySelector('input[type="hidden"]')
    const settle = async () => { await new Promise(resolve => setTimeout(resolve, 10)); await drain() }
    await type(input, '0299998888'); await key(input, 'Enter'); assert.equal(hidden.value, '0299998888')
    form.reset(); await settle(); assert.equal(hidden.value, '0212345678', 'a stale value is never submitted after a reset'); assert.equal(input.value, '0212345678')
    await type(input, '12ab'); input.dispatchEvent(new FocusEvent('blur')); await drain(); assert.equal(issues.at(-1), 'invalid-format'); assert.equal(input.checkValidity(), false)
    form.reset(); await settle()
    assert.equal(hidden.value, '0212345678'); assert.equal(input.value, '0212345678'); assert.equal(input.checkValidity(), true, 'the kept invalid draft is gone'); assert.equal(issues.at(-1), null)
    assert.deepEqual(errors, [])
  } finally { await unmount() }
})

test('a tel field applies new policies to the next commit and a new message function to the standing issue', async () => {
  const policies = ref({ format: value => value }), messages = ref(issue => `ko:${issue}`)
  const { host, errors, unmount } = await mount(() => h(TelField, { name: 'phone', policies: policies.value, messages: messages.value }))
  try {
    const input = host.querySelector('input[type="tel"]'), hidden = host.querySelector('input[type="hidden"]')
    await type(input, '12ab'); input.dispatchEvent(new FocusEvent('blur')); await drain(); assert.equal(input.validationMessage, 'ko:invalid-format')
    messages.value = issue => `en:${issue}`; await drain(); assert.equal(input.validationMessage, 'en:invalid-format')
    policies.value = { parse: text => text.startsWith('x') ? text.slice(1) : null, format: value => `<${value}>` }; await drain()
    await type(input, 'x777'); await key(input, 'Enter'); assert.equal(hidden.value, '777'); assert.equal(input.value, '<777>'); assert.equal(input.checkValidity(), true)
    assert.deepEqual(errors, [])
  } finally { await unmount() }
})

test('email and url fields follow the required flag that their Form field provides', async () => {
  const required = ref(true), emailIssues = [], urlIssues = []
  const { host, errors, unmount } = await mount(() => h(FormRoot, {}, { default: () => [
    h(FormField, { name: 'email', required: required.value }, { default: () => h(EmailField, { messages: issue => `ko:${issue}`, 'onIssue-change': issue => emailIssues.push(issue) }) }),
    h(FormField, { name: 'site', required: required.value }, { default: () => h(URLField, { messages: issue => `ko:${issue}`, 'onIssue-change': issue => urlIssues.push(issue) }) }),
  ] }))
  try {
    const [email, url] = host.querySelectorAll('input')
    assert.equal(email.required, true); assert.equal(email.validationMessage, 'ko:missing'); assert.equal(url.validationMessage, 'ko:missing')
    required.value = false; await drain()
    assert.equal(email.required, false); assert.equal(email.checkValidity(), true, 'a stale missing message must not keep blocking submission')
    assert.equal(url.checkValidity(), true); assert.deepEqual(emailIssues, [null]); assert.deepEqual(urlIssues, [null])
    required.value = true; await drain()
    assert.equal(email.validationMessage, 'ko:missing', 'the localized message returns, not the browser text'); assert.deepEqual(emailIssues, [null, 'missing']); assert.deepEqual(urlIssues, [null, 'missing'])
    assert.deepEqual(errors, [])
  } finally { await unmount() }
})

test('an inline schemes array that lists the same schemes keeps the validity connection', async () => {
  const model = ref(''), issues = [], registered = [], prototype = HTMLInputElement.prototype, original = prototype.addEventListener
  prototype.addEventListener = function (name, ...rest) { if (name === 'change') registered.push(name); return original.call(this, name, ...rest) }
  try {
    const { host, errors, unmount } = await mount(() => h(URLField, {
      schemes: ['https'], modelValue: model.value, 'onUpdate:modelValue': value => { model.value = value }, 'onIssue-change': issue => issues.push(issue),
    }))
    try {
      const input = host.querySelector('input'), atMount = registered.length
      await type(input, 'ftp://example.com/a'); await type(input, 'ftp://example.com/ab'); await type(input, 'ftp://example.com/abc')
      assert.deepEqual(issues, ['scheme-not-allowed'])
      assert.equal(registered.length, atMount, 'the parent rendered three times and the connection was not recreated'); assert.deepEqual(errors, [])
    } finally { await unmount() }
  } finally { prototype.addEventListener = original }
})

test('a controlled keystroke localizes an issue once, not once per input event and once per patch', async () => {
  const model = ref(''), calls = [], swap = ref(null), messages = issue => { calls.push(issue); return `ko:${issue}` }
  const { host, errors, unmount } = await mount(() => h(EmailField, {
    modelValue: model.value, 'onUpdate:modelValue': value => { model.value = value }, messages: swap.value ?? messages,
  }))
  try {
    const input = host.querySelector('input')
    await type(input, 'a'); await type(input, 'ab'); await type(input, 'abc')
    assert.equal(input.validationMessage, 'ko:type-mismatch'); assert.deepEqual(calls, ['type-mismatch'])
    swap.value = issue => `en:${issue}`; await drain(); assert.equal(input.validationMessage, 'en:type-mismatch', 'a new message function localizes the standing issue again')
    assert.deepEqual(errors, [])
  } finally { await unmount() }
})

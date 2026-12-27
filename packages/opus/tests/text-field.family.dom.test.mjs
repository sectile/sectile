import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { Window } from 'happy-dom'

globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__ ??= { emit() {} }
const window = new Window({ url: 'https://sectile.test/fields' })
after(async () => {
  await window.happyDOM.abort()
  await window.happyDOM.close()
})
Object.assign(globalThis, {
  window, document: window.document, Node: window.Node, Element: window.Element, HTMLElement: window.HTMLElement,
  HTMLInputElement: window.HTMLInputElement, HTMLTextAreaElement: window.HTMLTextAreaElement, SVGElement: window.SVGElement,
  Event: window.Event, KeyboardEvent: window.KeyboardEvent, FocusEvent: window.FocusEvent, CompositionEvent: window.CompositionEvent,
  MutationObserver: window.MutationObserver,
})
const { createApp, h, nextTick, ref } = await import('vue')
const { AppProvider, Combobox, EmailField, Form, FormField, PasswordField, SearchField, TagsInput, TelField, TextField, TreeSelect, URLField, koMessages } = await import('@sectile/opus')

const drain = async () => { for (let turn = 0; turn < 6; turn++) await nextTick(); await new Promise(resolve => setTimeout(resolve, 0)) }

async function mount(t, render) {
  const container = document.createElement('div')
  document.body.append(container)
  const errors = []
  const app = createApp({ render })
  app.config.errorHandler = error => errors.push(error)
  app.mount(container)
  t.after(() => { app.unmount(); container.remove() })
  await drain()
  return { container, errors }
}

async function type(input, text) {
  input.focus()
  input.value = text
  input.dispatchEvent(new window.Event('input', { bubbles: true }))
  await drain()
}

async function press(input, key) {
  input.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
  await drain()
}

test('validity messages follow the provided language and the URL example follows the allowed schemes', async t => {
  const { container, errors } = await mount(t, () => h('div', [
    h(AppProvider, { messages: koMessages }, () => h('form', [
      h(EmailField, { label: 'Mail', required: true }),
      h(URLField, { label: 'Site', schemes: ['https'] }),
      h(URLField, { label: 'Contact', schemes: ['mailto'] }),
    ])),
    h(URLField, { label: 'English site' }),
  ]))
  const [email, url, contact, english] = container.querySelectorAll('input')
  assert.equal(email.validationMessage, '값을 입력하세요.')
  await type(email, 'nope')
  assert.equal(email.validationMessage, '이메일 주소 형식으로 입력하세요. 예: name@example.com')
  await type(email, 'name@example.com')
  assert.equal(email.validationMessage, '')
  await type(url, 'example.com')
  assert.equal(url.validationMessage, 'https://로 시작하는 전체 주소를 입력하세요. 예: https://example.com')
  await type(url, 'ftp://example.com/file')
  assert.equal(url.validationMessage, 'https 주소만 입력할 수 있습니다.')
  await type(contact, 'example.com')
  assert.equal(contact.validationMessage, 'mailto:로 시작하는 전체 주소를 입력하세요.', 'a scheme without a host is named, not shown as mailto://example.com')
  await type(english, 'ftp://example.com/file')
  assert.equal(english.validationMessage, 'Only http, https addresses are accepted.')
  assert.deepEqual(errors, [])
})

const trimmed = {
  TextField: (text, change) => h(TextField, { modelValue: text, modelModifiers: { trim: true }, 'onUpdate:modelValue': change }),
  'TextField with a clear button': (text, change) => h(TextField, { clearable: true, modelValue: text, modelModifiers: { trim: true }, 'onUpdate:modelValue': change }),
  SearchField: (text, change) => h(SearchField, { modelValue: text, modelModifiers: { trim: true }, 'onUpdate:modelValue': change }),
  Combobox: (text, change) => h(Combobox, { options: [{ value: 'ny', label: 'New York' }], inputValue: text, inputValueModifiers: { trim: true }, 'onUpdate:inputValue': change }),
  TagsInput: (text, change) => h(TagsInput, { inputValue: text, inputValueModifiers: { trim: true }, 'onUpdate:inputValue': change }),
  TreeSelect: (text, change) => h(TreeSelect, { nodes: [{ id: 'ny', parentID: null, label: 'New York' }], inputValue: text, inputValueModifiers: { trim: true }, 'onUpdate:inputValue': change }),
}
for (const [name, render] of Object.entries(trimmed)) test(`${name} takes a space between two words under a trimmed model`, async t => {
  const text = ref('')
  const { container, errors } = await mount(t, () => render(text.value, next => { text.value = next }))
  const input = container.querySelector('input:not([type="hidden"])')
  await type(input, 'new'); await type(input, 'new ')
  assert.deepEqual([input.value, text.value], ['new ', 'new'])
  await type(input, 'new york ')
  input.dispatchEvent(new window.Event('change', { bubbles: true })); await drain()
  assert.deepEqual([input.value, text.value], ['new york', 'new york'])
  assert.deepEqual(errors, [])
})

test('the password field reveals and conceals, keeps the value, and conceals on submit', async t => {
  const revealed = []
  const values = []
  const { container, errors } = await mount(t, () => h('form', [
    h(PasswordField, {
      label: 'Password', autocomplete: 'current-password', defaultValue: 'hunter2',
      'onUpdate:modelValue': value => values.push(value), 'onUpdate:revealed': (next, details) => revealed.push([next, details.trigger]),
    }),
  ]))
  const input = container.querySelector('input')
  const toggle = container.querySelector('button')
  assert.equal(input.type, 'password')
  toggle.click()
  await drain()
  assert.equal(input.type, 'text')
  assert.equal(input.value, 'hunter2')
  assert.equal(toggle.getAttribute('aria-pressed'), 'true')
  assert.equal(toggle.getAttribute('aria-label'), 'Show Password', 'the name does not change with the state')
  await type(input, 'hunter22')
  assert.deepEqual(values, ['hunter22'])
  container.querySelector('form').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }))
  await drain()
  assert.equal(input.type, 'password')
  assert.equal(toggle.getAttribute('aria-pressed'), 'false')
  assert.deepEqual(revealed, [[true, 'toggle'], [false, 'submit']])
  assert.deepEqual(errors, [])
})

test('the password toggle is named after the label of its form field unless the field has its own label', async t => {
  const { container, errors } = await mount(t, () => h(Form, {}, () => [
    h(FormField, { name: 'next', label: 'New password' }, () => h(PasswordField, { autocomplete: 'new-password' })),
    h(FormField, { name: 'again', label: 'Confirm password' }, () => h(PasswordField, { autocomplete: 'new-password' })),
    h(FormField, { name: 'own', label: 'Ignored' }, () => h(PasswordField, { autocomplete: 'new-password', label: 'Own label' })),
    h(FormField, { name: 'bare' }, () => h(PasswordField, { autocomplete: 'new-password' })),
    h(PasswordField, { autocomplete: 'current-password' }),
  ]))
  const names = [...container.querySelectorAll('button[aria-pressed]')].map(button => button.getAttribute('aria-label'))
  assert.deepEqual(names, ['Show New password', 'Show Confirm password', 'Show Own label', 'Show password', 'Show password'])
  assert.deepEqual(errors, [])
})

test('a URL field with a fixed scheme draws it before the value and submits the full URL', async t => {
  const { container, errors } = await mount(t, () => h(Form, {}, () => [
    h(FormField, { name: 'site', label: 'Site' }, () => h(URLField, { scheme: 'https' })),
  ]))
  const input = container.querySelector('input'), prefix = container.querySelector('.opus-input__prefix')
  assert.equal(prefix.textContent, 'https://')
  assert.equal(input.getAttribute('aria-description'), 'https://')
  await type(input, 'example.com')
  const formData = new window.FormData(input.form)
  const event = new window.Event('formdata', { bubbles: true })
  Object.defineProperty(event, 'formData', { value: formData })
  input.form.dispatchEvent(event)
  assert.equal(formData.get('site'), 'https://example.com')
  assert.deepEqual(errors, [])
})

test('a disabled password field conceals and disables its toggle', async t => {
  const { container, errors } = await mount(t, () => h(PasswordField, { autocomplete: 'current-password', defaultRevealed: true, disabled: true, defaultValue: 'secret' }))
  assert.equal(container.querySelector('input').type, 'password')
  assert.equal(container.querySelector('button').disabled, true)
  assert.deepEqual(errors, [])
})

test('email, url and tel fields show their clear button with text and clear through it', async t => {
  const values = { email: [], url: [], tel: [] }
  const { container, errors } = await mount(t, () => h('form', [
    h(EmailField, { label: 'Mail', clearable: true, defaultValue: 'a@example.com', 'onUpdate:modelValue': value => values.email.push(value) }),
    h(URLField, { label: 'Site', clearable: true, 'onUpdate:modelValue': value => values.url.push(value) }),
    h(TelField, { label: 'Phone', clearable: true, name: 'phone', defaultValue: '0212345678', 'onUpdate:modelValue': value => values.tel.push(value) }),
  ]))
  const [emailInput, urlInput, telInput] = container.querySelectorAll('input:not([type="hidden"])')
  const [emailClear, urlClear, telClear] = container.querySelectorAll('.opus-clear-button')
  assert.equal(emailClear.classList.contains('opus-clear-button--hidden'), false)
  assert.equal(urlClear.classList.contains('opus-clear-button--hidden'), true)
  await type(urlInput, 'https://sectile.dev')
  assert.equal(urlClear.classList.contains('opus-clear-button--hidden'), false)
  emailClear.click()
  urlClear.click()
  telClear.click()
  await drain()
  assert.equal(emailInput.value, '')
  assert.equal(urlInput.value, '')
  assert.equal(telInput.value, '')
  assert.equal(container.querySelector('input[type="hidden"]').value, '')
  assert.deepEqual(values.email, [''])
  assert.deepEqual(values.tel, [null])
  assert.equal(emailClear.classList.contains('opus-clear-button--hidden'), true)
  assert.equal(window.document.activeElement, telInput, 'focus returns to the cleared input')
  assert.deepEqual(errors, [])
})

test('the tel field commits on Enter, formats with the provided policy and reports an invalid draft in the provided language', async t => {
  const values = []
  const issues = []
  const policies = { format: value => value.replace(/^(\d{3})(\d{4})(\d+)$/, '$1-$2-$3') }
  const { container, errors } = await mount(t, () => h(AppProvider, { messages: koMessages }, () => h(TelField, {
    label: '연락처', name: 'phone', policies, 'onUpdate:modelValue': value => values.push(value), 'onIssue-change': issue => issues.push(issue),
  })))
  const input = container.querySelector('input:not([type="hidden"])')
  await type(input, '010 1234 5678')
  await press(input, 'Enter')
  assert.deepEqual(values, ['01012345678'])
  assert.equal(input.value, '010-1234-5678')
  assert.equal(container.querySelector('input[type="hidden"]').value, '01012345678')
  await type(input, '12ab')
  input.dispatchEvent(new window.FocusEvent('blur'))
  await drain()
  assert.equal(input.validationMessage, '전화번호 형식이 올바르지 않습니다.')
  assert.equal(issues.at(-1), 'invalid-format')
  assert.equal(input.value, '12ab', 'an invalid draft is kept')
  assert.deepEqual(errors, [])
})

test('the search field requests by reason, clears through its button and keeps the loading state free of aria-busy', async t => {
  const searches = []
  const loading = ref(false)
  const model = ref('')
  const { container, errors } = await mount(t, () => h(SearchField, {
    label: 'Stations', modelValue: model.value, loading: loading.value,
    'onUpdate:modelValue': value => { model.value = value },
    onSearch: details => searches.push([details.query, details.reason]),
  }))
  const input = container.querySelector('input')
  const clear = container.querySelector('.opus-clear-button')
  assert.equal(clear.classList.contains('opus-clear-button--hidden'), true)
  await type(input, 'Seoul')
  await press(input, 'Enter')
  assert.deepEqual(searches, [['Seoul', 'enter']])
  assert.equal(clear.classList.contains('opus-clear-button--hidden'), false)
  clear.click()
  await drain()
  assert.deepEqual(searches.at(-1), ['', 'clear'])
  assert.equal(input.value, '')
  loading.value = true
  await drain()
  assert.ok(container.querySelector('[role="status"]'))
  assert.equal(container.querySelector('[aria-busy]'), null)
  assert.deepEqual(errors, [])
})

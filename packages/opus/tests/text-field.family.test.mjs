import assert from 'node:assert/strict'
import test from 'node:test'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { renderedElements } from './rendered.markup.mjs'
import { koreaTelPolicies as coreKoreaTelPolicies } from '@sectile/core/tel-format'
import { AppProvider, EmailField, Form, FormField, PasswordField, SearchField, TelField, TextField, URLField, koMessages, koreaTelPolicies } from '@sectile/opus'

const renderHTML = (component, props, slots) => renderToString(createSSRApp({ render: () => h(component, props, slots) }))
const inputOf = html => renderedElements(html).find(element => element.tag === 'input' && element.attrs.get('type') !== 'hidden')

test('TextField is a plain text input and keeps no type handling', async () => {
  const warnings = []
  const warn = console.warn
  console.warn = (...args) => { warnings.push(args.join(' ')) }
  try {
    const html = await renderHTML(TextField, { label: 'Name' })
    assert.equal(inputOf(html)?.attrs.get('type'), 'text')
    assert.equal('type' in TextField.props, false, 'type is not a prop of TextField')
    assert.deepEqual(warnings, [])
  } finally {
    console.warn = warn
  }
})

test('a multiline field grows only with maxRows, never below its rows', async () => {
  const areaOf = html => renderedElements(html).find(element => element.tag === 'textarea')
  const grown = areaOf(await renderHTML(TextField, { multiline: true, rows: 3, maxRows: 8 }))
  assert.equal(grown.attrs.get('rows'), '3', 'a browser that cannot grow it keeps the rows')
  assert.equal(grown.attrs.has('data-opus-text-grows'), true)
  assert.match(grown.attrs.get('style'), /--opus-text-rows:3;--opus-text-max-rows:8/)
  assert.match(areaOf(await renderHTML(TextField, { multiline: true, rows: 5, maxRows: 2 })).attrs.get('style'), /--opus-text-max-rows:5/)
  assert.equal(areaOf(await renderHTML(TextField, { multiline: true, rows: 3 })).attrs.has('data-opus-text-grows'), false)
  assert.equal(inputOf(await renderHTML(TextField, { maxRows: 8 })).attrs.has('data-opus-text-grows'), false)
})

test('each text field renders its fixed native type, autocomplete and direction', async () => {
  const cases = [
    [PasswordField, { autocomplete: 'new-password' }, { type: 'password', autocomplete: 'new-password', dir: undefined }],
    [EmailField, {}, { type: 'email', autocomplete: 'email', dir: 'ltr' }],
    [URLField, {}, { type: 'url', autocomplete: undefined, dir: 'ltr' }],
    [TelField, {}, { type: 'tel', autocomplete: 'tel', dir: 'ltr' }],
    [SearchField, {}, { type: 'search', autocomplete: 'off', dir: undefined }],
  ]
  for (const [component, props, expected] of cases) {
    const input = inputOf(await renderHTML(component, { label: 'Field', ...props }))
    assert.equal(input?.attrs.get('type'), expected.type)
    assert.equal(input?.attrs.get('autocomplete'), expected.autocomplete)
    assert.equal(input?.attrs.get('dir'), expected.dir)
  }
  const search = inputOf(await renderHTML(SearchField, {}))
  assert.equal(search.attrs.get('enterkeyhint'), 'search')
})

test('the password field renders a fixed-name toggle, hides the Edge control only with it, and is not clearable', async () => {
  const html = await renderHTML(PasswordField, { autocomplete: 'current-password', label: 'Sign-in password' })
  const elements = renderedElements(html)
  const toggle = elements.find(element => element.tag === 'button')
  assert.equal(toggle.attrs.get('aria-label'), 'Show Sign-in password')
  assert.equal(toggle.attrs.get('aria-pressed'), 'false')
  assert.equal(toggle.attrs.get('type'), 'button')
  assert.equal(elements.filter(element => element.tag === 'button').length, 1, 'no clear button')
  assert.equal(inputOf(html).attrs.get('data-revealable'), 'true')

  const bare = await renderHTML(PasswordField, { autocomplete: 'current-password', revealable: false })
  assert.equal(renderedElements(bare).some(element => element.tag === 'button'), false)
  assert.equal(inputOf(bare).attrs.has('data-revealable'), false)

  const korean = await renderHTML(AppProvider, { messages: koMessages }, () => h(PasswordField, { autocomplete: 'current-password' }))
  assert.equal(renderedElements(korean).find(element => element.tag === 'button').attrs.get('aria-label'), '비밀번호 표시')
})

test('only the search field is clearable by default and it can be turned off', async () => {
  const buttons = async (component, props) => renderedElements(await renderHTML(component, { defaultValue: 'x', ...props })).filter(element => element.tag === 'button').length
  assert.equal(await buttons(SearchField, {}), 1)
  assert.equal(await buttons(SearchField, { clearable: false }), 0)
  assert.equal(await buttons(EmailField, {}), 0)
  assert.equal(await buttons(EmailField, { clearable: true }), 1)
  assert.equal(await buttons(URLField, { clearable: true }), 1)
  assert.equal(await buttons(TelField, { clearable: true }), 1)
})

test('the search field shows loading as a status without a busy state, and the tel field submits its canonical value', async () => {
  const loading = await renderHTML(SearchField, { loading: true, label: 'Stations' })
  const status = renderedElements(loading).find(element => element.attrs.get('role') === 'status')
  assert.equal(status.attrs.get('aria-label'), 'Searching')
  assert.equal(renderedElements(loading).some(element => element.attrs.has('aria-busy')), false)
  assert.match(loading, /data-loading="true"/)

  const tel = await renderHTML(TelField, { name: 'phone', defaultValue: '01012345678', policies: { format: value => value.replace(/^(\d{3})(\d{4})(\d+)$/, '$1-$2-$3') } })
  const [visible, hidden] = renderedElements(tel).filter(element => element.tag === 'input')
  assert.equal(visible.attrs.get('value'), '010-1234-5678')
  assert.equal(visible.attrs.has('name'), false)
  assert.equal(hidden.attrs.get('name'), 'phone')
  assert.equal(hidden.attrs.get('value'), '01012345678')
})

test('inside a form field the fields take the label, the name and the field state without declaring them', async () => {
  for (const [component, extra] of [[EmailField, {}], [URLField, {}], [SearchField, {}], [TelField, {}], [PasswordField, { autocomplete: 'current-password' }]]) {
    const html = await renderHTML(Form, {}, {
      default: () => h(FormField, { name: 'value', label: 'Value', required: true, disabled: true }, { default: () => h(component, extra) }),
    })
    const input = inputOf(html)
    // The tel field submits its canonical value through a hidden input, so the name sits there and not on the text input.
    const named = component === TelField ? renderedElements(html).find(element => element.tag === 'input' && element.attrs.get('type') === 'hidden') : input
    assert.equal(named.attrs.get('name'), 'value')
    if (component === TelField) assert.ok(named.attrs.has('disabled'), 'the hidden input of the tel field is disabled with the field')
    assert.ok(input.attrs.has('required'), `${component.__name ?? 'field'} inherits required`)
    assert.ok(input.attrs.has('disabled'), `${component.__name ?? 'field'} inherits disabled`)
    assert.match(html, new RegExp(`for="${input.attrs.get('id')}"`))
  }
})

test('the Korean text field messages cover every field message and call functions with at most three arguments', () => {
  const messages = koMessages.textInput
  for (const key of ['showPassword', 'searching', 'issueMissing', 'issueEmail', 'issueURL', 'issueScheme', 'issueTel', 'issueTooShort', 'issueTooLong', 'issuePattern']) {
    assert.ok(key in messages, `${key} has a Korean text`)
  }
  assert.match(messages.showPassword(), /[가-힣]/)
  assert.equal(messages.issueTooShort(8), '8자 이상 입력하세요.')
  assert.equal(messages.issueTooLong(20), '20자 이하로 입력하세요.')
  assert.equal(messages.showPassword.length <= 3 && messages.issueScheme.length <= 3, true)
})

test('the Korean tel policies are the one Core object and bind to the tel field', async () => {
  assert.equal(koreaTelPolicies, coreKoreaTelPolicies)
  const html = await renderHTML(TelField, { label: 'Phone', modelValue: '+821012345678', policies: koreaTelPolicies })
  assert.equal(inputOf(html)?.attrs.get('value'), '010-1234-5678')
})

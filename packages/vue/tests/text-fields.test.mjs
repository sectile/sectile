import assert from 'node:assert/strict'
import test from 'node:test'
import { renderToString } from '@vue/server-renderer'
import { createSSRApp, h } from 'vue'
import { PasswordFieldInput, PasswordFieldRoot, PasswordFieldToggle } from '../.verification-dist/password-field.js'
import { SearchField } from '../.verification-dist/search-field.js'
import { EmailField } from '../.verification-dist/email-field.js'
import { URLField } from '../.verification-dist/url-field.js'
import { koreaTelPolicies as coreKoreaTelPolicies } from '@sectile/core/tel-format'
import { TelField, koreaTelPolicies } from '../.verification-dist/tel-field.js'

const render = (component, props = {}, slots) => renderToString(createSSRApp({ render: () => h(component, props, slots) }))
const passwordField = (rootProps, inputProps) => render(PasswordFieldRoot, rootProps, {
  default: () => [h(PasswordFieldInput, inputProps), h(PasswordFieldToggle, { label: 'Show password' })],
})

test('password field renders a concealed input, the fixed-label toggle and no restriction attributes on the server', async () => {
  const html = await passwordField({}, { autocomplete: 'new-password', name: 'password', required: true })
  assert.match(html, /<input[^>]*type="password"/)
  assert.match(html, /autocomplete="new-password"/); assert.match(html, /name="password"/); assert.match(html, /required/)
  assert.match(html, /spellcheck="false"/); assert.match(html, /autocapitalize="off"/); assert.match(html, /autocorrect="off"/)
  assert.doesNotMatch(html, /maxlength/)
  const toggle = /<button[^>]*>/.exec(html)?.[0] ?? ''
  assert.match(toggle, /type="button"/); assert.match(toggle, /aria-pressed="false"/); assert.match(toggle, /aria-label="Show password"/)
  const controls = /aria-controls="([^"]+)"/.exec(toggle)?.[1], id = /<input[^>]*\sid="([^"]+)"/.exec(html)?.[1]
  assert.ok(controls); assert.equal(controls, id, 'aria-controls names the input, with a stable useId on both sides')
})

test('password field renders a revealed input as text, never exposes the value of a concealed one differently', async () => {
  const revealed = await passwordField({ defaultRevealed: true }, { autocomplete: 'current-password', defaultValue: 'hunter2' })
  assert.match(revealed, /<input[^>]*type="text"/); assert.match(revealed, /value="hunter2"/); assert.match(revealed, /aria-pressed="true"/)
  assert.match(revealed, /data-revealed/)
  const disabled = await passwordField({ defaultRevealed: true, disabled: true }, { autocomplete: 'current-password' })
  assert.match(disabled, /<input[^>]*type="password"/); assert.match(disabled, /aria-pressed="false"/); assert.match(disabled, /<button[^>]*disabled/)
  const controlled = await passwordField({ revealed: false, defaultRevealed: true }, { autocomplete: 'current-password' })
  assert.match(controlled, /<input[^>]*type="password"/)
})

test('password field without autocomplete warns and falls back to current-password', async (t) => {
  const warnings = []; t.mock.method(console, 'warn', (message) => warnings.push(String(message)))
  const html = await passwordField({}, {})
  assert.match(html, /autocomplete="current-password"/); assert.equal(warnings.length, 1); assert.match(warnings[0], /autocomplete/)
})

test('parts outside their root fail loudly', async () => {
  await assert.rejects(render(PasswordFieldToggle, { label: 'Show' }), /must be used inside PasswordFieldRoot/)
  await assert.rejects(render(PasswordFieldInput, { autocomplete: 'new-password' }), /must be used inside PasswordFieldRoot/)
})

test('search field renders type search, the return-key hint and a default of no autocomplete', async () => {
  const html = await render(SearchField, { defaultValue: '서울', name: 'q', placeholder: 'Search' })
  assert.match(html, /^<input/); assert.match(html, /type="search"/); assert.match(html, /enterkeyhint="search"/)
  assert.match(html, /autocomplete="off"/); assert.match(html, /value="서울"/); assert.match(html, /name="q"/)
  assert.match(await render(SearchField, { autocomplete: 'on' }), /autocomplete="on"/)
})

test('email and url fields render their native type, with email defaulting to autocomplete email', async () => {
  const email = await render(EmailField, { defaultValue: 'a@b.co', required: true, name: 'email' })
  assert.match(email, /type="email"/); assert.match(email, /autocomplete="email"/); assert.match(email, /value="a@b\.co"/); assert.match(email, /required/)
  assert.match(await render(EmailField, { autocomplete: 'username' }), /autocomplete="username"/)
  const url = await render(URLField, { defaultValue: 'https://example.com', name: 'site' })
  assert.match(url, /type="url"/); assert.doesNotMatch(url, /autocomplete/); assert.match(url, /value="https:\/\/example\.com"/)
})

test('the tel-field subpath offers the Core Korean preset itself, and the field shows its national display', async () => {
  assert.equal(koreaTelPolicies, coreKoreaTelPolicies, 'one object, owned by Core')
  const html = await render(TelField, { defaultValue: '+821012345678', name: 'phone', policies: koreaTelPolicies })
  assert.match(html, /value="010-1234-5678"/); assert.match(/<input[^>]*type="hidden"[^>]*>/.exec(html)?.[0] ?? '', /value="\+821012345678"/)
})

test('tel field renders the formatted text on a tel input and the canonical value in a hidden input under the name', async () => {
  const policies = { format: (value) => value.replace(/^(\d{3})(\d+)$/, '$1-$2') }
  const html = await render(TelField, { defaultValue: '01012345678', name: 'phone', policies, required: true })
  assert.match(html, /<input[^>]*type="tel"/); assert.match(html, /value="010-12345678"/); assert.match(html, /autocomplete="tel"/); assert.match(html, /required/)
  const visible = /<input[^>]*type="tel"[^>]*>/.exec(html)?.[0] ?? '', hidden = /<input[^>]*type="hidden"[^>]*>/.exec(html)?.[0] ?? ''
  assert.doesNotMatch(visible, /name=/, 'the visible input is not submitted')
  assert.match(hidden, /name="phone"/); assert.match(hidden, /value="01012345678"/)
  const empty = await render(TelField, { name: 'phone' })
  assert.match(/<input[^>]*type="hidden"[^>]*>/.exec(empty)?.[0] ?? '', /\svalue(?:=""|\s)/, 'the empty canonical value is an empty attribute')
  assert.doesNotMatch(await render(TelField, { defaultValue: '0212345678' }), /type="hidden"/, 'no hidden input without a name or form participation')
})

test('a controlled tel value wins over the default', async () => {
  const html = await render(TelField, { modelValue: '+8225550100', defaultValue: '0101234567', name: 'phone' })
  assert.match(html, /value="\+8225550100"/); assert.doesNotMatch(html, /0101234567/)
  const cleared = /<input[^>]*type="hidden"[^>]*>/.exec(await render(TelField, { modelValue: null, defaultValue: '0101234567', name: 'phone' }))?.[0] ?? ''
  assert.match(cleared, /\svalue(?:=""|\s)/); assert.doesNotMatch(cleared, /0101234567/)
})

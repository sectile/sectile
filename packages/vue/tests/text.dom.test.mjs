import assert from 'node:assert/strict'
import test from 'node:test'
import { createTestWindow } from './happy-dom.mjs'

const browserWindow = createTestWindow({ url: 'https://sectile.dev/text' })
Object.assign(globalThis, {
  window: browserWindow,
  document: browserWindow.document,
  Node: browserWindow.Node,
  Element: browserWindow.Element,
  HTMLElement: browserWindow.HTMLElement,
  HTMLInputElement: browserWindow.HTMLInputElement,
  HTMLTextAreaElement: browserWindow.HTMLTextAreaElement,
  KeyboardEvent: browserWindow.KeyboardEvent,
  SVGElement: browserWindow.SVGElement,
  Event: browserWindow.Event,
  InputEvent: browserWindow.InputEvent,
  MutationObserver: browserWindow.MutationObserver,
})

const { createApp, createSSRApp, defineComponent, h, KeepAlive, nextTick, ref, shallowRef, Suspense } = await import('vue')
const { renderToString } = await import('@vue/server-renderer')
const { NumberField } = await import('../.verification-dist/number-field.js')
const { QuantityFieldRoot } = await import('../.verification-dist/quantity-field.js')
const { SearchField } = await import('../.verification-dist/search-field.js')
const { TextField } = await import('../.verification-dist/text.js')
const { ComboboxInput, ComboboxRoot } = await import('../.verification-dist/combobox.js')
const { TagsInputInput, TagsInputRoot } = await import('../.verification-dist/tags-input.js')
const { TreeSelectInput, TreeSelectRoot } = await import('../.verification-dist/tree-select.js')

const settleClear = async () => { for (let index = 0; index < 6; index++) await nextTick() }
/** An element of another kind takes over in a task of its own, after the input method is done. */
const afterTask = async () => { await new Promise(resolve => setTimeout(resolve, 5)); await settleClear() }
function collectClearError(errors) { return error => errors.push(error) }
function clearFixture(initial, accept = false) {
  const props = shallowRef(initial), updates = [], errors = [], host = document.createElement('div'); let instance
  document.body.append(host)
  const app = createApp({ render: () => h(TextField, { ...props.value, ref: value => { if (value) instance = value },
    'onUpdate:modelValue': value => { updates.push(value); props.value['onUpdate:modelValue']?.(value); if (accept) props.value = { ...props.value, modelValue: value } },
  }) })
  app.config.errorHandler = collectClearError(errors); app.mount(host)
  return { host, props, updates, errors, get instance() { return instance }, dispose() { app.unmount(); host.remove() } }
}
for (const multiline of [false, true]) test(`TextField clear commits through its existing native owner (${multiline})`, async () => {
  const fixture = clearFixture({ defaultValue: '배송 <주소>', multiline, name: 'query' })
  try {
    const input = fixture.host.querySelector(multiline ? 'textarea' : 'input'); input.focus(); input.setSelectionRange(1, 3, 'backward')
    const clear = fixture.instance.clear; assert.equal(fixture.instance.defaultValue, '배송 <주소>', 'Existing public instance props remain readable')
    assert.equal(clear(), true); await settleClear()
    assert.equal(fixture.host.querySelector(multiline ? 'textarea' : 'input') === input, true)
    assert.equal(input.value, ''); assert.deepEqual([input.selectionStart, input.selectionEnd], [0, 0])
    assert.equal(document.activeElement === input, true); assert.deepEqual(fixture.updates, ['']); assert.equal(clear(), false)
    assert.equal(input.name, 'query'); assert.deepEqual(fixture.errors, [])
  } finally { fixture.dispose() }
  assert.equal(fixture.instance.clear(), false)
})
for (const lazy of [false, true]) for (const accept of [false, true]) test(`TextField clear honors controlled acceptance and explicit lazy commits (${lazy}/${accept})`, async () => {
  const fixture = clearFixture({ modelValue: 'Address', modelModifiers: { lazy, number: true, trim: true } }, accept)
  try {
    const input = fixture.host.querySelector('input'); input.setSelectionRange(1, 4, 'backward')
    assert.equal(fixture.instance.clear(), true); assert.deepEqual(fixture.updates, ['']); await settleClear()
    assert.equal(input.value, accept ? '' : 'Address')
    assert.deepEqual([input.selectionStart, input.selectionEnd, input.selectionDirection], accept ? [0, 0, 'none'] : [1, 4, 'backward'])
    assert.equal(fixture.instance.modelValue, accept ? '' : 'Address'); assert.deepEqual(fixture.errors, [])
  } finally { fixture.dispose() }
})
test('TextField clear rejects flags and active or ending IME without publishing an edit', async () => {
  const fixture = clearFixture({ defaultValue: '한글', disabled: true })
  try {
    const input = fixture.host.querySelector('input'); assert.equal(fixture.instance.clear(), false)
    fixture.props.value = { defaultValue: '한글', readonly: true }; await nextTick(); assert.equal(fixture.instance.readonly, true)
    input.setSelectionRange(1, 1); assert.equal(fixture.instance.clear(), false); assert.deepEqual(fixture.updates, [])
    assert.equal(input.value, '한글'); assert.equal(input.selectionStart, 1)
    fixture.props.value = { defaultValue: '한글' }; await nextTick()
    input.setSelectionRange(input.value.length, input.value.length)
    input.dispatchEvent(compositionEvent('compositionstart', ''))
    assert.equal(fixture.instance.clear(), false)
    input.value = '한글가'; input.setSelectionRange(3, 3); input.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: true, inputType: 'insertCompositionText' }))
    assert.equal(fixture.instance.clear(), false); assert.deepEqual(fixture.updates, [])
    input.dispatchEvent(compositionEvent('compositionend', '가')); assert.equal(fixture.instance.clear(), false)
    await settleClear(); assert.deepEqual(fixture.updates, ['한글가'])
    assert.equal(fixture.instance.clear(), true); await settleClear(); assert.deepEqual(fixture.updates, ['한글가', '']); assert.deepEqual(fixture.errors, [])
  } finally { fixture.dispose() }
})
test('TextField clear blocks synchronous reentry and retires before callback-driven unmount', async () => {
  let fixture; const nested = []
  fixture = clearFixture({ defaultValue: 'Address', 'onUpdate:modelValue': () => { nested.push(fixture.instance.clear()); fixture.dispose() } })
  const clear = fixture.instance.clear
  assert.equal(clear(), true); await settleClear(); assert.deepEqual(nested, [false])
  assert.equal(clear(), false); assert.deepEqual(fixture.updates, ['']); assert.deepEqual(fixture.errors, [])
})
async function retiredClear() {
  const payload = { name: 'Caller callback' }, fixture = clearFixture({ defaultValue: 'Address', 'onUpdate:modelValue': () => payload.name })
  const root = new WeakRef(fixture.host.querySelector('input')), borrowed = new WeakRef(payload), clear = fixture.instance.clear
  fixture.dispose(); await settleClear(); return { root, borrowed, clear, errors: fixture.errors }
}
test('TextField held clear releases unmounted native and caller graphs', { skip: typeof global.gc !== 'function' }, async () => {
  const saved = await retiredClear()
  for (let turn = 0; turn < 24; turn++) { await new Promise(resolve => setImmediate(resolve)); global.gc() }
  assert.equal(saved.clear(), false); assert.ok(saved.root.deref() === undefined, 'Native root is released')
  assert.ok(saved.borrowed.deref() === undefined, 'Caller callbacks are released'); assert.deepEqual(saved.errors, [])
})

const replaceInputValue = (input, value) => {
  input.value = value
  input.dispatchEvent(new InputEvent('input', {
    bubbles: true,
    inputType: 'insertReplacementText',
  }))
}

function replacement(snapshot, text = '배송😀') {
  return { snapshot, startCodeUnitOffset: 0, endCodeUnitOffset: snapshot.text.length, text }
}
for (const controlled of [false, true]) test(`TextField refuses unrepresentable native replacement without publishing or invalidating its frame (${controlled})`, async () => {
  const fixture = clearFixture({ ...(controlled ? { modelValue: '@Ad' } : { defaultValue: '@Ad' }), modelModifiers: { lazy: true } }, controlled)
  try {
    const input = fixture.host.querySelector('input'), snapshot = fixture.instance.getTextSnapshot(); assert.ok(snapshot)
    for (const text of ['@Ada\n', '@Ada\r', '@Ada\r\n']) {
      assert.deepEqual(await fixture.instance.replaceText(replacement(snapshot, text)), { status: 'rejected', reason: 'invalid' })
      assert.equal(input.value, '@Ad'); assert.equal(fixture.instance.getTextSnapshot(), snapshot); assert.deepEqual(fixture.updates, [])
    }
    const result = await fixture.instance.replaceText(replacement(snapshot, '@Ada'))
    assert.equal(result.status, 'accepted'); assert.equal(input.value, '@Ada'); assert.deepEqual(fixture.updates, ['@Ada']); assert.deepEqual(fixture.errors, [])
  } finally { fixture.dispose() }
})
test('TextField multiline replacement accepts LF and refuses native CR normalization before a proposal', async () => {
  const fixture = clearFixture({ defaultValue: '@Ad', multiline: true })
  try {
    const snapshot = fixture.instance.getTextSnapshot()
    assert.deepEqual(await fixture.instance.replaceText(replacement(snapshot, '@Ada\r\n')), { status: 'rejected', reason: 'invalid' })
    assert.deepEqual(fixture.updates, []); assert.equal(fixture.instance.getTextSnapshot(), snapshot)
    const result = await fixture.instance.replaceText(replacement(snapshot, '@Ada\n'))
    assert.equal(result.status, 'accepted'); assert.equal(result.snapshot.text, '@Ada\n'); assert.deepEqual(fixture.updates, ['@Ada\n']); assert.deepEqual(fixture.errors, [])
  } finally { fixture.dispose() }
})
for (const controlled of [false, true]) test(`TextField lazy replacement does not publish a text-identical caret change (${controlled})`, async () => {
  const fixture = clearFixture({ ...(controlled ? { modelValue: 'Address' } : { defaultValue: 'Address' }), modelModifiers: { lazy: true } }, controlled)
  try {
    const snapshot = fixture.instance.getTextSnapshot()
    const result = await fixture.instance.replaceText({ snapshot, startCodeUnitOffset: 0, endCodeUnitOffset: 1, text: 'A' })
    assert.equal(result.status, 'accepted'); assert.equal(result.snapshot.text, 'Address'); assert.equal(result.snapshot.selection.focusCodeUnitOffset, 1)
    assert.deepEqual(fixture.updates, []); assert.deepEqual(fixture.errors, [])
  } finally { fixture.dispose() }
})
test('TextField lazy replacement observes callback-driven retirement before acknowledging success', async () => {
  let fixture; fixture = clearFixture({ defaultValue: '@Ad', modelModifiers: { lazy: true }, 'onUpdate:modelValue': () => fixture.dispose() })
  const replace = fixture.instance.replaceText, snapshot = fixture.instance.getTextSnapshot()
  assert.deepEqual(await replace(replacement(snapshot, '@Ada')), { status: 'rejected', reason: 'unavailable' })
  assert.deepEqual(fixture.updates, ['@Ada']); assert.equal(fixture.instance.getTextSnapshot(), null); assert.deepEqual(fixture.errors, [])
})
for (const composing of [false, true]) test(`TextField reconnects a replaced native editor without a value proposal (${composing})`, async () => {
  const fixture = clearFixture({ defaultValue: '@Ad' })
  try {
    const first = fixture.host.querySelector('input'); first.focus(); first.setSelectionRange(1, 2, 'backward')
    first.dispatchEvent(new Event('select', { bubbles: true })); await settleClear()
    const before = fixture.instance.getTextSnapshot(); assert.ok(before)
    if (composing) {
      first.dispatchEvent(compositionEvent('compositionstart', ''))
      first.value = '@임시d'; first.setSelectionRange(3, 3)
      first.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: true, inputType: 'insertCompositionText' }))
      assert.equal(fixture.instance.getTextSnapshot(), null)
    }
    fixture.props.value = { ...fixture.props.value, multiline: true }; await settleClear()
    if (composing) {
      assert.equal(fixture.host.querySelector('input'), first); assert.equal(document.activeElement, first)
      first.dispatchEvent(compositionEvent('compositionend', '임시'))
      await afterTask()
    }
    const current = fixture.host.querySelector('textarea'), snapshot = fixture.instance.getTextSnapshot()
    assert.ok(current); assert.ok(snapshot); assert.equal(snapshot.text, composing ? '@임시d' : '@Ad')
    assert.equal(document.activeElement, current)
    if (!composing) assert.deepEqual(snapshot.selection, before.selection)
    const accepted = composing ? ['@임시d'] : []; assert.deepEqual(fixture.updates, accepted)
    assert.equal((await fixture.instance.replaceText({ snapshot: before, startCodeUnitOffset: 0, endCodeUnitOffset: 3, text: '@Late' })).reason, 'stale')
    first.value = 'Detached'; first.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }))
    await settleClear(); assert.deepEqual(fixture.updates, accepted)
    replaceInputValue(current, '@Ada'); await settleClear(); assert.deepEqual(fixture.updates, [...accepted, '@Ada'])
    fixture.props.value = { ...fixture.props.value, multiline: false }; await settleClear()
    assert.equal(fixture.host.querySelector('input').value, '@Ada'); assert.equal(fixture.instance.getTextSnapshot().text, '@Ada')
    assert.deepEqual(fixture.errors, [])
  } finally { fixture.dispose() }
})
test('TextField retains multiline text until a single-line replacement is representable and preserves inactive focus', async () => {
  const fixture = clearFixture({ defaultValue: 'alpha\nbeta', multiline: true })
  const outside = document.createElement('button'); document.body.append(outside); outside.focus()
  try {
    const original = fixture.host.querySelector('textarea')
    fixture.props.value = { ...fixture.props.value, multiline: false }; await settleClear()
    assert.equal(fixture.host.querySelector('textarea'), original); assert.equal(original.value, 'alpha\nbeta')
    replaceInputValue(original, 'alpha beta'); await settleClear()
    assert.equal(fixture.host.querySelector('input').value, 'alpha beta'); assert.equal(document.activeElement, outside)
  } finally { fixture.dispose(); outside.remove() }
})
test('TextField query projection binds the current range to its issued replacement snapshot', async () => {
  const fixture = clearFixture({ modelValue: 'Hi @Ad' }, true)
  const queryText = fixture.instance.getTextQuery
  try {
    const query = queryText({ trigger: '@', maxQueryCodeUnits: 16 })
    assert.equal(query.ok, true); assert.ok(query.value)
    assert.equal(query.value.query, 'Ad'); assert.equal(query.value.startCodeUnitOffset, 3)
    assert.equal(query.value.snapshot, fixture.instance.getTextSnapshot())
    const invalid = queryText({ trigger: '@', maxQueryCodeUnits: -1 })
    assert.equal(invalid.ok, false); assert.equal(invalid.error.code, 'invalid-text-query-options')
    const result = await fixture.instance.replaceText({ snapshot: query.value.snapshot,
      startCodeUnitOffset: query.value.startCodeUnitOffset, endCodeUnitOffset: query.value.endCodeUnitOffset, text: '@Ada ' })
    assert.equal(result.status, 'accepted'); assert.equal(result.snapshot.text, 'Hi @Ada ')
    const input = fixture.host.querySelector('input'); input.setSelectionRange(0, 0); input.dispatchEvent(new Event('select', { bubbles: true })); await settleClear()
    assert.equal(queryText({ trigger: '@', maxQueryCodeUnits: 16 }).value, null)
    assert.equal((await fixture.instance.replaceText({ snapshot: query.value.snapshot, startCodeUnitOffset: 3, endCodeUnitOffset: 6, text: '@Other ' })).reason, 'stale')
    input.dispatchEvent(compositionEvent('compositionstart', ''))
    assert.equal(queryText({ trigger: '@', maxQueryCodeUnits: 16 }).value, null)
  } finally { fixture.dispose() }
  assert.equal(queryText({ trigger: '@', maxQueryCodeUnits: 16 }).value, null)
})
test('TextField coalesces query snapshot notifications and suppresses retired delivery', async () => {
  let fixture; const queries = []
  fixture = clearFixture({ defaultValue: '@Ada', onSnapshotChange: () => queries.push(fixture.instance.getTextQuery({ trigger: '@', maxQueryCodeUnits: 16 }).value) })
  try {
    await settleClear(); assert.equal(queries.at(-1).query, 'Ada'); queries.length = 0
    const input = fixture.host.querySelector('input')
    for (const offset of [1, 2, 3]) { input.setSelectionRange(offset, offset); input.dispatchEvent(new Event('select', { bubbles: true })) }
    assert.equal(queries.length, 0); await settleClear()
    assert.equal(queries.length, 1); assert.equal(queries[0].query, 'Ad'); assert.deepEqual(fixture.updates, [])
    input.dispatchEvent(compositionEvent('compositionstart', '')); await settleClear()
    assert.equal(queries.at(-1), null); const count = queries.length
    input.dispatchEvent(compositionEvent('compositionend', '')); fixture.dispose(); await settleClear()
    assert.equal(queries.length, count); assert.deepEqual(fixture.updates, []); assert.deepEqual(fixture.errors, [])
  } finally { if (fixture.host.isConnected) fixture.dispose() }
})
for (const lazy of [false, true]) for (const accept of [false, true]) test(`TextField replacement reports actual controlled settlement (${lazy}/${accept})`, async () => {
  const fixture = clearFixture({ modelValue: 'Address', modelModifiers: { lazy } }, accept)
  try {
    const input = fixture.host.querySelector('input'); input.setSelectionRange(1, 4, 'backward')
    input.dispatchEvent(new Event('select', { bubbles: true })); await settleClear()
    const snapshot = fixture.instance.getTextSnapshot(); assert.ok(snapshot); assert.equal(fixture.instance.getTextSnapshot(), snapshot)
    const result = await fixture.instance.replaceText(replacement(snapshot))
    assert.deepEqual(fixture.updates, ['배송😀'])
    assert.equal(result.status, accept ? 'accepted' : 'rejected')
    if (accept) {
      assert.equal(result.snapshot.text, '배송😀'); assert.equal(result.snapshot.selection.focusCodeUnitOffset, 4)
      assert.equal(fixture.instance.getTextSnapshot(), result.snapshot); assert.deepEqual([input.selectionStart, input.selectionEnd], [4, 4])
    } else {
      assert.equal(result.reason, 'refused'); assert.equal(input.value, 'Address')
      assert.deepEqual([input.selectionStart, input.selectionEnd, input.selectionDirection], [1, 4, 'backward'])
    }
    assert.deepEqual(fixture.errors, [])
  } finally { fixture.dispose() }
})
test('TextField replacement uses the native lazy draft and treats an unchanged edit as accepted', async () => {
  const fixture = clearFixture({ modelValue: 'Address', modelModifiers: { lazy: true } }, true)
  try {
    const input = fixture.host.querySelector('input'); replaceInputValue(input, '@ad'); await settleClear()
    const snapshot = fixture.instance.getTextSnapshot(); assert.equal(snapshot.text, '@ad')
    const result = await fixture.instance.replaceText(replacement(snapshot, '@Ada '))
    assert.equal(result.status, 'accepted'); assert.equal(input.value, '@Ada '); assert.deepEqual(fixture.updates, ['@Ada '])
    const noop = await fixture.instance.replaceText({ snapshot: result.snapshot, startCodeUnitOffset: 5, endCodeUnitOffset: 5, text: '' })
    assert.equal(noop.status, 'accepted'); assert.deepEqual(fixture.updates, ['@Ada '])
  } finally { fixture.dispose() }
})
test('TextField replacement rejects foreign or stale frames and invalid UTF-16 ranges without edits', async () => {
  const fixture = clearFixture({ defaultValue: 'a😀b' }), other = clearFixture({ defaultValue: 'a😀b' })
  try {
    const input = fixture.host.querySelector('input'), snapshot = fixture.instance.getTextSnapshot()
    assert.equal((await fixture.instance.replaceText(replacement(other.instance.getTextSnapshot()))).reason, 'stale')
    assert.equal((await fixture.instance.replaceText({ snapshot, startCodeUnitOffset: 2, endCodeUnitOffset: 3, text: 'x' })).reason, 'invalid')
    assert.equal(input.value, 'a😀b'); assert.deepEqual(fixture.updates, [])
    input.setSelectionRange(1, 1); input.dispatchEvent(new Event('select', { bubbles: true })); await settleClear()
    assert.equal((await fixture.instance.replaceText(replacement(snapshot))).reason, 'stale')
    const current = fixture.instance.getTextSnapshot(); input.value = 'unobserved'
    assert.equal(fixture.instance.getTextSnapshot(), null)
    assert.equal((await fixture.instance.replaceText(replacement(current))).reason, 'stale')
    assert.equal((await fixture.instance.replaceText({ ...replacement(current), snapshot: null })).reason, 'stale')
  } finally { fixture.dispose(); other.dispose() }
})
test('TextField replacement refuses transformed parent values and blocks a second pending edit', async () => {
  let fixture
  fixture = clearFixture({ modelValue: 'Address', 'onUpdate:modelValue': value => { fixture.props.value = { ...fixture.props.value, modelValue: value.toUpperCase() } } })
  try {
    const snapshot = fixture.instance.getTextSnapshot(), pending = fixture.instance.replaceText(replacement(snapshot, 'ada'))
    assert.equal((await fixture.instance.replaceText(replacement(snapshot))).reason, 'busy')
    const result = await pending; assert.equal(result.status, 'rejected'); assert.equal(result.reason, 'refused')
    assert.equal(fixture.host.querySelector('input').value, 'ADA'); assert.deepEqual(fixture.updates, ['ada']); assert.deepEqual(fixture.errors, [])
  } finally { fixture.dispose() }
})
test('TextField replacement rejects flags and IME, and retires safely on callback-driven unmount', async () => {
  for (const [flag, reason] of [['disabled', 'disabled'], ['readonly', 'readonly']]) {
    const fixture = clearFixture({ defaultValue: 'Address', [flag]: true })
    try { assert.equal((await fixture.instance.replaceText(replacement(fixture.instance.getTextSnapshot()))).reason, reason); assert.deepEqual(fixture.updates, []) }
    finally { fixture.dispose() }
  }
  const composing = clearFixture({ defaultValue: 'Address' })
  try {
    const snapshot = composing.instance.getTextSnapshot(), input = composing.host.querySelector('input')
    input.dispatchEvent(compositionEvent('compositionstart', '')); assert.equal(composing.instance.getTextSnapshot(), null)
    assert.equal((await composing.instance.replaceText(replacement(snapshot))).reason, 'composing')
  } finally { composing.dispose() }
  let fixture; fixture = clearFixture({ defaultValue: 'Address', 'onUpdate:modelValue': () => fixture.dispose() })
  const read = fixture.instance.getTextSnapshot, replace = fixture.instance.replaceText, snapshot = read()
  assert.equal((await replace(replacement(snapshot))).reason, 'unavailable'); assert.equal(read(), null)
  assert.equal((await replace(replacement(snapshot))).reason, 'unavailable')
})
test('TextField replacement does not acknowledge superseding native input or reconnection', async () => {
  for (const reconnect of [false, true]) {
    let fixture, once = true
    fixture = clearFixture({ defaultValue: 'Address', 'onUpdate:modelValue': () => {
      if (!once) return; once = false
      if (reconnect) fixture.props.value = { ...fixture.props.value, readonly: true }
      else queueMicrotask(() => replaceInputValue(fixture.host.querySelector('input'), 'superseding input'))
    } })
    try {
      const result = await fixture.instance.replaceText(replacement(fixture.instance.getTextSnapshot(), 'Ada'))
      assert.equal(result.status, 'rejected'); assert.equal(result.reason, 'stale'); assert.deepEqual(fixture.errors, [])
    } finally { fixture.dispose() }
  }
})
test('TextField snapshot reads one native value and reuses one issued frame at large text size', async () => {
  const fixture = clearFixture({ defaultValue: 'a'.repeat(100_000) })
  try {
    await settleClear(); const input = fixture.host.querySelector('input')
    // Preserve the selection while excluding Happy DOM's lazy value-reading selection getters from this counter.
    input.setSelectionRange(input.selectionStart, input.selectionEnd, input.selectionDirection)
    const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value'); let reads = 0
    Object.defineProperty(input, 'value', { configurable: true, get() { reads++; return descriptor.get.call(this) }, set(value) { descriptor.set.call(this, value) } })
    const snapshot = fixture.instance.getTextSnapshot(); assert.equal(snapshot.text.length, 100_000)
    for (let index = 0; index < 10; index++) assert.equal(fixture.instance.getTextSnapshot(), snapshot)
    assert.equal(reads, 11)
  } finally { fixture.dispose() }
})
async function retiredReplacement() {
  const payload = { text: 'Caller graph' }, fixture = clearFixture({ defaultValue: 'Address', 'onUpdate:modelValue': () => payload.text, onSnapshotChange: () => payload.text })
  const read = fixture.instance.getTextSnapshot, query = fixture.instance.getTextQuery, replace = fixture.instance.replaceText, input = new WeakRef(fixture.host.querySelector('input')), caller = new WeakRef(payload)
  const result = await replace(replacement(read()))
  const native = fixture.host.querySelector('input'); native.setSelectionRange(0, 0); native.dispatchEvent(new Event('select', { bubbles: true }))
  fixture.dispose(); await settleClear()
  return { read, query, replace, result, input, caller }
}
test('TextField held edit methods and result release the unmounted native and caller graphs', { skip: typeof global.gc !== 'function' }, async () => {
  const held = await retiredReplacement()
  for (let turn = 0; turn < 24; turn++) { await new Promise(resolve => setImmediate(resolve)); global.gc() }
  assert.equal(held.result.status, 'accepted'); assert.equal(held.read(), null)
  assert.equal(held.query({ trigger: '@', maxQueryCodeUnits: 16 }).value, null)
  assert.equal(held.input.deref(), undefined); assert.equal(held.caller.deref(), undefined)
})

for (const lazy of [false, true]) test(`TextField selection retains the native draft without publishing a model value (${lazy})`, async () => {
  const fixture = clearFixture({ modelValue: 'Address', modelModifiers: { lazy }, name: 'query' })
  try {
    const input = fixture.host.querySelector('input'); input.focus()
    if (lazy) replaceInputValue(input, 'Draft address')
    input.setSelectionRange(1, 4, 'backward'); input.dispatchEvent(new Event('select', { bubbles: true }))
    await settleClear()
    assert.deepEqual(fixture.updates, []); assert.equal(fixture.instance.modelValue, 'Address')
    assert.equal(input.value, lazy ? 'Draft address' : 'Address')
    assert.deepEqual([input.selectionStart, input.selectionEnd, input.selectionDirection], [1, 4, 'backward'])
    fixture.props.value = { ...fixture.props.value, readonly: true }; await settleClear()
    assert.equal(fixture.host.querySelector('input'), input); assert.equal(input.value, lazy ? 'Draft address' : 'Address')
    assert.deepEqual([input.selectionStart, input.selectionEnd, input.selectionDirection], [1, 4, 'backward'])
    assert.deepEqual(fixture.updates, []); assert.deepEqual(fixture.errors, [])
  } finally { fixture.dispose() }
})

const compositionEvent = (type, data) => {
  const event = new Event(type, { bubbles: true })
  Object.defineProperty(event, 'data', { value: data })
  return event
}

test('Vue TextField delegates trim and number modifiers to standard v-model semantics', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  const updates = []
  const value = ref('')
  const app = createApp({
    render: () => h(TextField, {
      modelValue: value.value,
      modelModifiers: { trim: true, number: true },
      'onUpdate:modelValue': (nextValue) => {
        updates.push(nextValue)
        value.value = nextValue
      },
    }),
  })

  app.mount(host)
  await nextTick()
  const input = host.querySelector('input')
  assert.ok(input instanceof HTMLInputElement)

  replaceInputValue(input, ' 42.5 ')
  await nextTick()

  assert.equal(updates.at(-1), 42.5)
  assert.equal(value.value, 42.5)
  assert.equal(input.value, '42.5')

  app.unmount()
  host.remove()
})

test('Vue TextField lazy modifier emits only after the native change boundary', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  const updates = []
  const value = ref('draft')
  const app = createApp({
    render: () => h(TextField, {
      modelValue: value.value,
      modelModifiers: { lazy: true, trim: true },
      'onUpdate:modelValue': (nextValue) => {
        updates.push(nextValue)
        value.value = nextValue
      },
    }),
  })

  app.mount(host)
  await nextTick()
  const input = host.querySelector('input')
  assert.ok(input instanceof HTMLInputElement)

  replaceInputValue(input, '  release  ')
  await nextTick()
  assert.deepEqual(updates, [])
  assert.equal(value.value, 'draft')
  assert.equal(input.value, '  release  ')

  input.dispatchEvent(new Event('change', { bubbles: true }))
  await nextTick()
  assert.deepEqual(updates, ['release'])
  assert.equal(value.value, 'release')
  assert.equal(input.value, 'release')

  app.unmount()
  host.remove()
})

const caretFields = {
  TextField: (text, change) => h(TextField, { modelValue: text, 'onUpdate:modelValue': change }),
  'multiline TextField': (text, change) => h(TextField, { multiline: true, modelValue: text, 'onUpdate:modelValue': change }),
  Combobox: (text, change) => h(ComboboxRoot, { label: 'Pick', items: [], position: false, inputValue: text, 'onUpdate:inputValue': change }, () => h(ComboboxInput)),
  TagsInput: (text, change) => h(TagsInputRoot, { label: 'Tags', inputValue: text, 'onUpdate:inputValue': change }, () => h(TagsInputInput)),
  TreeSelect: (text, change) => h(TreeSelectRoot, { label: 'Pick', nodes: [{ id: 'a', parentID: null }], textValue: id => id, position: false, inputValue: text, 'onUpdate:inputValue': change }, () => h(TreeSelectInput)),
}
for (const [name, render] of Object.entries(caretFields)) test(`${name} keeps the caret beside the typed text when its owner changes it`, async () => {
  const host = document.createElement('div'); document.body.append(host)
  const text = ref('ABCD'), app = createApp({ render: () => render(text.value, value => { text.value = value.toUpperCase() }) })
  const drain = async () => { for (let turn = 0; turn < 5; turn++) await nextTick() }
  try {
    app.mount(host); await drain()
    const input = host.querySelector('input:not([type=hidden]), textarea')
    input.focus(); input.setSelectionRange(1, 1); input.dispatchEvent(new Event('select', { bubbles: true })); await drain()
    for (const [value, caret, expected] of [['AxBCD', 2, 'AXBCD'], ['AXyBCD', 3, 'AXYBCD']]) {
      input.value = value; input.setSelectionRange(caret, caret)
      input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: value[caret - 1] })); await drain()
      assert.equal(input.value, expected)
      assert.deepEqual([input.selectionStart, input.selectionEnd], [caret, caret])
    }
    input.blur(); text.value = 'OTHER'; await drain()
    assert.equal(input.value, 'OTHER')
    assert.notEqual(document.activeElement, input)
  } finally { app.unmount(); host.remove() }
})

const typeInto = (input, text, caret = text.length) => {
  input.value = text; input.setSelectionRange(caret, caret)
  input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }))
}
/** The same fields under `v-model.trim`, which Vue applies to what a component tells. */
const trimmedFields = {
  TextField: (text, change) => h(TextField, { modelValue: text, modelModifiers: { trim: true }, 'onUpdate:modelValue': change }),
  SearchField: (text, change) => h(SearchField, { modelValue: text, modelModifiers: { trim: true }, 'onUpdate:modelValue': change }),
  Combobox: (text, change) => h(ComboboxRoot, { label: 'Pick', items: [], position: false, inputValue: text, inputValueModifiers: { trim: true }, 'onUpdate:inputValue': change }, () => h(ComboboxInput)),
  TagsInput: (text, change) => h(TagsInputRoot, { label: 'Tags', inputValue: text, inputValueModifiers: { trim: true }, 'onUpdate:inputValue': change }, () => h(TagsInputInput)),
  TreeSelect: (text, change) => h(TreeSelectRoot, { label: 'Pick', nodes: [{ id: 'a', parentID: null }], textValue: id => id, position: false, inputValue: text, inputValueModifiers: { trim: true }, 'onUpdate:inputValue': change }, () => h(TreeSelectInput)),
}
for (const [name, render] of Object.entries(trimmedFields)) test(`${name} keeps the space between two words that its trimmed model does not have yet`, async () => {
  const host = document.createElement('div'); document.body.append(host)
  const text = ref(''), errors = [], app = createApp({ render: () => render(text.value, value => { text.value = value }) })
  app.config.errorHandler = error => errors.push(error)
  try {
    app.mount(host); await settleClear()
    const input = host.querySelector('input:not([type=hidden])'); input.focus()
    for (const [typed, held] of [['new', 'new'], ['new ', 'new'], ['new  ', 'new'], ['new york', 'new york'], [' new york', 'new york'], ['  new york ', 'new york']]) {
      typeInto(input, typed, typed.startsWith(' ') ? 1 : typed.length); await settleClear()
      assert.deepEqual([input.value, text.value], [typed, held])
    }
    assert.equal(input.getAttributeNames().some(attribute => attribute.includes('modifiers')), false)
    input.dispatchEvent(new Event('change', { bubbles: true })); await settleClear()
    assert.deepEqual([input.value, text.value], ['new york', 'new york'], 'The text shows as the model has it once the person is done.')
    typeInto(input, 'new york '); await settleClear(); assert.equal(input.value, 'new york ')
    text.value = 'elsewhere'; await settleClear(); assert.equal(input.value, 'elsewhere')
    text.value = 'new york'; await settleClear(); assert.equal(input.value, 'new york', 'What was typed before is over.')
    input.blur(); typeInto(input, 'new york '); await settleClear(); assert.equal(input.value, 'new york')
    assert.deepEqual(errors, [])
  } finally { app.unmount(); host.remove() }
})
test('TagsInput keeps a typed space while its owner changes the tags', async () => {
  const host = document.createElement('div'); document.body.append(host)
  const text = ref(''), tags = ref([]), app = createApp({ render: () => h(TagsInputRoot, {
    label: 'Tags', modelValue: tags.value, inputValue: text.value, inputValueModifiers: { trim: true }, 'onUpdate:inputValue': value => { text.value = value },
  }, () => h(TagsInputInput)) })
  try {
    app.mount(host); await settleClear()
    const input = host.querySelector('input:not([type=hidden])'); input.focus(); typeInto(input, 'new '); await settleClear()
    tags.value = ['one']; await settleClear(); assert.deepEqual([input.value, text.value], ['new ', 'new'])
  } finally { app.unmount(); host.remove() }
})
test('TextField shows the text of its owner where the modifier in use does not account for the difference', async () => {
  for (const [modelModifiers, typed, answer] of [[{ trim: true }, '4.0', '4'], [{ number: true }, 'ab ', 'ab'], [{}, 'ab ', 'ab']]) {
    const fixture = clearFixture({ modelValue: 'x', modelModifiers, 'onUpdate:modelValue': () => { fixture.props.value = { ...fixture.props.value, modelValue: answer } } })
    try {
      const input = fixture.host.querySelector('input'); input.focus(); typeInto(input, typed); await settleClear()
      assert.equal(input.value, answer)
    } finally { fixture.dispose() }
  }
})
test('TextField keeps a number as it is typed until the person is done', async () => {
  const value = shallowRef(''), fixture = clearFixture({ modelValue: '', modelModifiers: { number: true }, 'onUpdate:modelValue': next => { value.value = next } }, true)
  try {
    const input = fixture.host.querySelector('input'); input.focus()
    for (const [typed, held] of [['-', '-'], ['-4', -4], ['-4.', -4], ['-4.0', -4], ['-4.05', -4.05], ['-4.050', -4.05]]) {
      typeInto(input, typed); await settleClear(); assert.deepEqual([input.value, value.value], [typed, held])
    }
    input.dispatchEvent(new Event('change', { bubbles: true })); await settleClear(); assert.equal(input.value, '-4.05')
    // An owner that keeps what it had refuses the text.
    fixture.props.value = { modelValue: 7, modelModifiers: { number: true }, 'onUpdate:modelValue': () => { fixture.props.value = { ...fixture.props.value, modelValue: 7 } } }
    await settleClear(); assert.equal(input.value, '7')
  } finally { fixture.dispose() }
})
test('TextField shows the text of its owner when that refuses what a lazy field commits', async () => {
  const fixture = clearFixture({ modelValue: 'Address', modelModifiers: { lazy: true } })
  try {
    const input = fixture.host.querySelector('input'); input.focus(); typeInto(input, 'Draft'); await settleClear()
    assert.equal(input.value, 'Draft'); assert.deepEqual(fixture.updates, [])
    input.dispatchEvent(new Event('change', { bubbles: true })); await settleClear()
    assert.equal(input.value, 'Address'); assert.deepEqual(fixture.updates, ['Draft']); assert.deepEqual(fixture.errors, [])
  } finally { fixture.dispose() }
})
test('TextField settles what is composed when the field is disabled, and tells of it once', async () => {
  const fixture = clearFixture({ modelValue: '가' }, true)
  try {
    const input = fixture.host.querySelector('input'); input.focus(); input.setSelectionRange(1, 1)
    input.dispatchEvent(compositionEvent('compositionstart', ''))
    input.value = '가나'; input.setSelectionRange(2, 2); input.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: true, inputType: 'insertCompositionText' }))
    assert.deepEqual(fixture.updates, [])
    fixture.props.value = { ...fixture.props.value, disabled: true }; await settleClear()
    assert.deepEqual([input.value, fixture.updates], ['가나', ['가나']])
    fixture.props.value = { ...fixture.props.value, disabled: false }; await settleClear()
    assert.equal(fixture.host.querySelector('input') === input, true); assert.equal(fixture.instance.getTextSnapshot().text, '가나')
    typeInto(input, '가나다'); await settleClear(); assert.deepEqual([input.value, fixture.updates], ['가나다', ['가나', '가나다']]); assert.deepEqual(fixture.errors, [])
  } finally { fixture.dispose() }
})
for (const lazy of [false, true]) test(`TextField shows a text as its element holds it and tells nobody of the difference (${lazy})`, async () => {
  const fixture = clearFixture({ modelValue: 'one\r\ntwo \ud83d', multiline: true, modelModifiers: { lazy } }, true)
  try {
    const input = fixture.host.querySelector('textarea'); assert.equal(input.value, 'one\ntwo \ufffd')
    input.focus(); input.setSelectionRange(4, 4); input.dispatchEvent(new Event('select', { bubbles: true })); await settleClear()
    assert.deepEqual([fixture.instance.getTextSnapshot()?.text, fixture.instance.getTextSnapshot()?.selection.focusCodeUnitOffset], ['one\ntwo \ufffd', 4])
    input.dispatchEvent(new Event('change', { bubbles: true })); await settleClear(); assert.deepEqual(fixture.updates, [])
    typeInto(input, 'one\nxtwo \ufffd', 5); await settleClear()
    assert.deepEqual([input.value, input.selectionStart, fixture.updates], ['one\nxtwo \ufffd', 5, lazy ? [] : ['one\nxtwo \ufffd']]); assert.deepEqual(fixture.errors, [])
  } finally { fixture.dispose() }
})
test('TextField does not take the element from an input method that goes on with the next syllable', async () => {
  const fixture = clearFixture({ defaultValue: '' })
  const compose = (text) => { const input = fixture.host.querySelector('input'); input.value = text; input.setSelectionRange(text.length, text.length); input.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: true, inputType: 'insertCompositionText' })) }
  try {
    const input = fixture.host.querySelector('input'); input.focus(); input.dispatchEvent(compositionEvent('compositionstart', '')); compose('한')
    fixture.props.value = { defaultValue: '', multiline: true }; await settleClear()
    input.dispatchEvent(compositionEvent('compositionend', '한')); await settleClear()
    input.dispatchEvent(compositionEvent('compositionstart', '')); compose('한그'); await afterTask()
    assert.equal(fixture.host.querySelector('input') === input, true)
    compose('한글'); input.dispatchEvent(compositionEvent('compositionend', '글')); await afterTask()
    const area = fixture.host.querySelector('textarea'); assert.equal(area.value, '한글'); assert.equal(document.activeElement === area, true)
    assert.deepEqual(fixture.updates, ['한', '한글']); assert.deepEqual(fixture.errors, [])
  } finally { fixture.dispose() }
})
test('TextField that is kept alive without being shown goes on with its draft', async () => {
  const host = document.createElement('div'), shown = ref(true), value = ref('one'), updates = [], errors = []; let field
  document.body.append(host)
  const app = createApp({ render: () => h(KeepAlive, () => shown.value
    ? h(TextField, { modelValue: value.value, modelModifiers: { lazy: true }, ref: current => { if (current) field = current }, 'onUpdate:modelValue': next => { updates.push(next); value.value = next } }) : null) })
  app.config.errorHandler = error => errors.push(error); app.mount(host)
  try {
    const input = host.querySelector('input'); input.focus(); typeInto(input, 'one two'); await settleClear()
    shown.value = false; await settleClear(); assert.equal(field.getTextSnapshot(), null); assert.equal(field.clear(), false)
    shown.value = true; await settleClear(); assert.equal(host.querySelector('input').value, 'one two')
    input.dispatchEvent(new Event('change', { bubbles: true })); await settleClear(); assert.deepEqual(updates, ['one two'])
    shown.value = false; await settleClear(); value.value = 'three'; await settleClear(); shown.value = true; await settleClear()
    assert.equal(host.querySelector('input').value, 'three'); assert.deepEqual(errors, [])
    // The input method does not come back to an element that was taken away from it.
    input.focus(); input.dispatchEvent(compositionEvent('compositionstart', '')); composeInto(input, 'three한')
    shown.value = false; await settleClear(); shown.value = true; await settleClear()
    assert.deepEqual([host.querySelector('input').value, field.getTextSnapshot()?.text], ['three한', 'three한']); assert.deepEqual(errors, [])
  } finally { app.unmount(); host.remove() }
})
const composeInto = (input, text) => {
  input.value = text; input.setSelectionRange(text.length, text.length)
  input.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: true, inputType: 'insertCompositionText' }))
}
const selectIn = (input, start, end, direction = 'none') => { input.setSelectionRange(start, end, direction); input.dispatchEvent(new Event('select', { bubbles: true })) }
test('TextField counts an edit from the text that its owner gave last', async () => {
  const fixture = clearFixture({ modelValue: 'one' })
  try {
    const input = fixture.host.querySelector('input'); input.focus()
    fixture.props.value = { modelValue: 'two words' }; await settleClear(); selectIn(input, 3, 5)
    typeInto(input, 'one'); await settleClear()
    assert.deepEqual(fixture.updates, ['one'], 'The owner holds another text by now, so the first one is news to it.')
    assert.deepEqual([input.value, input.selectionStart, input.selectionEnd], ['two words', 3, 5])
    fixture.props.value = { modelValue: 'two words', modelModifiers: { lazy: true } }; await settleClear(); selectIn(input, 1, 4, 'backward')
    typeInto(input, 'draft'); await settleClear(); assert.equal(fixture.instance.clear(), true); await settleClear()
    assert.deepEqual([input.value, input.selectionStart, input.selectionEnd, input.selectionDirection], ['two words', 1, 4, 'backward'])
    assert.deepEqual([fixture.updates, fixture.errors], [['one', ''], []])
  } finally { fixture.dispose() }
})
test('TextField returns to its caret in a text that the element holds in another way', async () => {
  const fixture = clearFixture({ modelValue: 'one\r\ntwo', multiline: true })
  try {
    const input = fixture.host.querySelector('textarea'); input.focus(); selectIn(input, 4, 7)
    typeInto(input, 'one\nx'); await settleClear()
    assert.deepEqual([input.value, input.selectionStart, input.selectionEnd], ['one\ntwo', 4, 7]); assert.deepEqual(fixture.errors, [])
  } finally { fixture.dispose() }
})
test('TextField tells of a snapshot whenever the last one no longer holds', async () => {
  const seen = [], fixture = clearFixture({ modelValue: 'one', onSnapshotChange: () => { seen.push(fixture.instance.getTextSnapshot()?.text) } }, true)
  try {
    const input = fixture.host.querySelector('input'); input.focus(); await settleClear()
    const first = fixture.instance.getTextSnapshot(); assert.equal(first.text, 'one')
    fixture.props.value = { ...fixture.props.value, modelValue: 'two' }; await settleClear()
    assert.deepEqual([seen.at(-1), fixture.instance.getTextSnapshot().text], ['two', 'two'])
    // The caret is told in the same task as the text, whose owner still has to answer.
    selectIn(input, 0, 0); typeInto(input, 'two!'); assert.equal(fixture.instance.getTextSnapshot(), null)
    await settleClear(); assert.equal(seen.at(-1), 'two!')
    fixture.props.value = { ...fixture.props.value, modelModifiers: { lazy: true } }; await settleClear()
    assert.equal(fixture.instance.clear(), true); await settleClear(); assert.equal(seen.at(-1), ''); assert.deepEqual(fixture.errors, [])
  } finally { fixture.dispose() }
})
test('TextField lets an input method finish before it shows another text or another element', async () => {
  const fixture = clearFixture({ modelValue: 'a' }, true)
  try {
    const input = fixture.host.querySelector('input'); input.focus(); selectIn(input, 1, 1)
    input.dispatchEvent(compositionEvent('compositionstart', '')); composeInto(input, 'a한')
    fixture.props.value = { modelValue: 'b', multiline: true }; await afterTask()
    assert.equal(fixture.host.querySelector('input') === input, true); assert.equal(input.value, 'a한')
    input.dispatchEvent(compositionEvent('compositionend', '한')); await afterTask()
    assert.deepEqual([fixture.host.querySelector('textarea').value, fixture.updates], ['a한', ['a한']]); assert.deepEqual(fixture.errors, [])
  } finally { fixture.dispose() }
})
test('TextField goes on with the text of its owner after a reset in the middle of a composition', async () => {
  const host = document.createElement('div'), value = ref('one'), updates = []; let field; document.body.append(host)
  const app = createApp({ render: () => h('form', {}, [h(TextField, { modelValue: value.value, ref: current => { if (current) field = current }, 'onUpdate:modelValue': next => { updates.push(next); value.value = next } })]) })
  try {
    app.mount(host); await settleClear()
    const input = host.querySelector('input'); input.focus(); input.dispatchEvent(compositionEvent('compositionstart', '')); composeInto(input, 'one한')
    value.value = 'two'; await settleClear(); assert.equal(input.value, 'one한')
    host.querySelector('form').reset(); await afterTask()
    assert.deepEqual([input.value, field.getTextSnapshot()?.text, updates], ['two', 'two', []])
    typeInto(input, 'two!'); await settleClear(); assert.deepEqual([input.value, updates], ['two!', ['two!']])
  } finally { app.unmount(); host.remove() }
})

for (const ownerChanges of [false, true]) test(`Vue TextField lazy modifier keeps composed text unless its owner changed meanwhile (${ownerChanges})`, async () => {
  const host = document.createElement('div')
  document.body.append(host)
  const updates = []
  const value = ref('초기')
  const app = createApp({
    render: () => h(TextField, {
      modelValue: value.value,
      modelModifiers: { lazy: true },
      'onUpdate:modelValue': (nextValue) => {
        updates.push(nextValue)
        value.value = nextValue
      },
    }),
  })

  app.mount(host)
  await nextTick()
  const input = host.querySelector('input')
  input.setSelectionRange(2, 2)
  input.dispatchEvent(compositionEvent('compositionstart', ''))
  input.value = '초기한'
  input.setSelectionRange(3, 3)
  input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertCompositionText' }))
  await nextTick()
  if (ownerChanges) value.value = '외부'
  await nextTick()
  assert.equal(input.value, '초기한')

  input.dispatchEvent(compositionEvent('compositionend', '한'))
  input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertCompositionText' }))
  await Promise.resolve()
  await nextTick()
  await Promise.resolve()
  assert.equal(input.value, ownerChanges ? '외부' : '초기한')
  assert.deepEqual(updates, [])

  if (!ownerChanges) {
    input.dispatchEvent(new Event('change', { bubbles: true }))
    await nextTick()
    assert.deepEqual(updates, ['초기한'])
    assert.equal(input.value, '초기한')
  }

  app.unmount()
  host.remove()
})

test('controlled Vue TextField commits Hangul once when Tab ends composition', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  const updates = []
  const value = ref('')
  const app = createApp({
    render: () => h(TextField, {
      modelValue: value.value,
      'onUpdate:modelValue': (nextValue) => {
        updates.push(nextValue)
        value.value = nextValue
      },
    }),
  })

  app.mount(host)
  await nextTick()
  const input = host.querySelector('input')
  assert.ok(input instanceof HTMLInputElement)
  const valueDescriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')
  assert.equal(typeof valueDescriptor?.get, 'function')
  assert.equal(typeof valueDescriptor?.set, 'function')
  let composing = false
  const writes = []
  Object.defineProperty(input, 'value', {
    configurable: true,
    get() { return valueDescriptor.get.call(this) },
    set(nextValue) {
      writes.push({ composing, value: nextValue })
      valueDescriptor.set.call(this, nextValue)
    },
  })

  composing = true
  input.dispatchEvent(compositionEvent('compositionstart', ''))
  valueDescriptor.set.call(input, 'ㅎ')
  input.setSelectionRange(1, 1)
  input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertCompositionText' }))
  await nextTick()
  valueDescriptor.set.call(input, '한')
  input.setSelectionRange(1, 1)
  input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertCompositionText' }))
  await nextTick()
  valueDescriptor.set.call(input, '한글')
  input.setSelectionRange(2, 2)
  input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertCompositionText' }))
  await nextTick()
  assert.deepEqual(updates, [])
  assert.equal(value.value, '')
  assert.equal(input.value, '한글')

  input.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Tab' }))
  input.dispatchEvent(compositionEvent('compositionend', '글'))
  composing = false
  input.dispatchEvent(new Event('blur'))
  input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertCompositionText' }))
  await Promise.resolve()
  await nextTick()
  await Promise.resolve()

  assert.deepEqual(writes.filter((write) => write.composing), [])
  assert.deepEqual(updates, ['한글'])
  assert.equal(value.value, '한글')
  assert.equal(input.value, '한글')

  app.unmount()
  host.remove()
})

test('controlled Vue TextField defers external values until composition settles', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  const updates = []
  const value = ref('초기')
  const app = createApp({
    render: () => h(TextField, {
      modelValue: value.value,
      'onUpdate:modelValue': (nextValue) => { updates.push(nextValue) },
    }),
  })

  app.mount(host)
  await nextTick()
  const input = host.querySelector('input')
  assert.ok(input instanceof HTMLInputElement)
  input.setSelectionRange(2, 2)
  input.dispatchEvent(compositionEvent('compositionstart', ''))
  input.value = '초기한'
  input.setSelectionRange(3, 3)
  input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertCompositionText' }))
  await nextTick()

  value.value = '외부'
  await nextTick()
  assert.deepEqual(updates, [])
  assert.equal(input.value, '초기한')

  input.dispatchEvent(compositionEvent('compositionend', '한'))
  input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertCompositionText' }))
  await Promise.resolve()
  await nextTick()
  await Promise.resolve()

  assert.deepEqual(updates, ['초기한'])
  assert.equal(value.value, '외부')
  assert.equal(input.value, '외부')

  app.unmount()
  host.remove()
})

/** A field with an owner that stores what `answer` makes of each text it is asked for. */
function ownedField(kind, initial, answer) {
  const host = document.createElement('div'), value = ref(initial), updates = [], errors = []; let instance
  document.body.append(host)
  const update = (next) => { updates.push(next); value.value = answer(next, value.value) }
  const app = createApp({ render: () => kind === 'TextField'
    ? h(TextField, { modelValue: value.value, 'onUpdate:modelValue': update, ref: (current) => { if (current) instance = current } })
    : h(ComboboxRoot, { items: [], inline: true, label: 'City', inputValue: value.value, 'onUpdate:inputValue': update }, () => h(ComboboxInput)) })
  app.config.errorHandler = error => errors.push(error); app.mount(host)
  const input = host.querySelector('input')
  const write = (text, caret = text.length, inputType = 'insertCompositionText') => {
    input.value = text; input.setSelectionRange(caret, caret)
    input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType }))
  }
  return { input, value, updates, errors, write, get instance() { return instance },
    start: () => { input.dispatchEvent(compositionEvent('compositionstart', '')) },
    end: (text) => { input.dispatchEvent(compositionEvent('compositionend', text)) },
    dispose() { app.unmount(); host.remove() } }
}

for (const kind of ['TextField', 'ComboboxInput']) {
  test(`${kind} keeps the syllable in composition when its owner answers with another text`, async () => {
    const field = ownedField(kind, 'ab', (next) => next.toUpperCase()), { input, value, write, start, end } = field
    try {
      await settleClear(); input.focus(); input.setSelectionRange(2, 2)
      start(); write('abㅎ'); await settleClear(); write('ab한'); end('한')
      // The next syllable begins before the owner has answered to the one before.
      start(); write(input.value + 'ㄱ'); await settleClear()
      write(input.value.slice(0, -1) + '국'); end('국'); await settleClear()
      assert.deepEqual([input.value, value.value], ['AB한국', 'AB한국']); assert.deepEqual(field.errors, [])
    } finally { field.dispose() }
  })

  test(`${kind} holds the text that its input shows after a word was composed again`, async () => {
    const field = ownedField(kind, 'helo', (next) => next), { input, value, write, start, end } = field
    try {
      await settleClear(); input.focus(); input.setSelectionRange(4, 4)
      start(); write('hello'); end('hello'); await settleClear()
      assert.deepEqual([input.value, value.value], ['hello', 'hello'])
      start(); write('hell'); end('hell'); await settleClear()
      assert.deepEqual([input.value, value.value, input.selectionStart], ['hell', 'hell', 4])
    } finally { field.dispose() }
  })

  test(`${kind} starts each edit from the accepted text once its owner refused one`, async () => {
    const field = ownedField(kind, 'a', (next, before) => next.includes('b') ? before : next), { input, write, updates } = field
    try {
      await settleClear(); input.focus()
      write('ab', 2, 'insertText'); assert.equal(input.value, 'ab'); await settleClear(); assert.equal(input.value, 'a')
      write('ac', 2, 'insertText'); await settleClear()
      assert.deepEqual([input.value, updates], ['ac', ['ab', 'ac']])
      // Two edits before the owner can answer to the first.
      write('acd', 3, 'insertText'); write('acde', 4, 'insertText'); await settleClear()
      assert.deepEqual([input.value, updates.slice(2)], ['acde', ['acd', 'acde']])
    } finally { field.dispose() }
  })
}

test('TextField clear empties a text whose owner has not answered yet', async () => {
  const field = ownedField('TextField', 'a', (next) => next), { input, write, updates } = field
  try {
    await settleClear(); input.focus(); write('abc', 3, 'insertText')
    assert.equal(field.instance.clear(), true); await settleClear()
    assert.deepEqual([input.value, updates], ['', ['abc', '']])
  } finally { field.dispose() }
})

test('TextField first connection uses the latest controlled value across repeated deferred mounts', async () => {
  const value = ref('setup'), entry = shallowRef(); const updates = [], errors = []
  const Waiting = defineComponent({ async setup() { const pending = entry.value.pending; await pending; return () => h('p', 'Ready') } })
  const host = document.createElement('div'); document.body.append(host)
  const app = createApp({ render: () => entry.value ? h(Suspense, { key: entry.value.key }, {
    default: () => h('form', [h(TextField, { type: 'search', name: 'query', modelValue: value.value,
      'onUpdate:modelValue': next => updates.push(next) }), h(Waiting)]), fallback: () => h('p', 'Loading'),
  }) : null })
  app.config.errorHandler = collectClearError(errors); app.mount(host)
  let release
  try {
    for (const [key, latest] of ['or', '', 'last'].entries()) {
      value.value = 'setup'
      const pending = new Promise(resolve => { release = resolve }); entry.value = { key, pending }
      await nextTick(); assert.equal(host.querySelector('input'), null)
      for (const next of ['first', 'second', latest]) { value.value = next; await nextTick() }
      release(); await settleClear()
      const input = host.querySelector('input'); assert.ok(input)
      assert.equal(input.value, latest); assert.equal(new window.FormData(host.querySelector('form')).get('query'), latest)
      value.value = 'post-mount'; await nextTick(); assert.equal(input.value, 'post-mount')
      entry.value = undefined; await nextTick()
    }
    assert.deepEqual(updates, []); assert.deepEqual(errors, [])
  } finally { release?.(); app.unmount(); host.remove() }
})

test('TextField deferred mount preserves uncontrolled defaults and never activates a cancelled branch', async () => {
  for (const cancel of [false, true]) {
    let release; const pending = new Promise(resolve => { release = resolve })
    const defaultValue = ref('initial'), errors = [], host = document.createElement('div'); document.body.append(host)
    const Waiting = defineComponent({ async setup() { await pending; return () => h('p', 'Ready') } })
    const app = createApp({ render: () => h(Suspense, {}, { default: () => h('div', [h(TextField, { defaultValue: defaultValue.value }), h(Waiting)]) }) })
    app.config.errorHandler = collectClearError(errors); app.mount(host)
    try {
      defaultValue.value = 'changed before mount'; await nextTick()
      if (cancel) app.unmount()
      release(); await settleClear()
      if (cancel) assert.equal(host.querySelector('input'), null)
      else assert.equal(host.querySelector('input').value, 'initial')
      assert.deepEqual(errors, [])
    } finally { release(); if (!cancel) app.unmount(); host.remove() }
  }
})

test('controlled Vue TextField hydrates its initial value and syncs later values through the DOM connection', async () => {
  const value = ref('초기값')
  const component = {
    render: () => h(TextField, {
      modelValue: value.value,
      'onUpdate:modelValue': (nextValue) => { value.value = nextValue },
    }),
  }
  const clientWindow = globalThis.window
  Reflect.deleteProperty(globalThis, 'window')
  let html
  try {
    html = await renderToString(createSSRApp(component))
  } finally {
    globalThis.window = clientWindow
  }
  assert.match(html, /value="초기값"/)

  const host = document.createElement('div')
  host.innerHTML = html
  document.body.append(host)
  const warnings = []
  const app = createSSRApp(component)
  app.config.warnHandler = (message) => { warnings.push(message) }
  app.mount(host)
  try {
    await nextTick()
    const input = host.querySelector('input')
    assert.ok(input instanceof HTMLInputElement)
    assert.deepEqual(warnings, [])
    assert.equal(input.value, '초기값')

    value.value = '외부 변경'
    await nextTick()
    assert.equal(input.value, '외부 변경')
    assert.equal(input.selectionStart, '외부 변경'.length)
    assert.equal(input.selectionEnd, '외부 변경'.length)
  } finally {
    app.unmount()
    host.remove()
  }
})

test('NumberField explicit edits settle accepted values independently of preserved controlled drafts', async () => {
  for(const accept of [false,true]) {
    const model=ref('-0.2'), updates=[], host=document.createElement('div');let field
    document.body.append(host)
    const app=createApp({render:()=>h(NumberField,{ref:value=>{field=value},modelValue:model.value,
      'onUpdate:modelValue':value=>{updates.push(value);if(accept)model.value=value}})}); app.mount(host)
    try {
      const input=host.querySelector('input');input.focus();replaceInputValue(input,'0.2');await settleClear()
      assert.equal(field.getText(),'0.2');assert.deepEqual([field.modelValue,field.$el],[undefined,input])
      const result=await field.stepBy('0.1'); assert.equal(result.status,accept?'accepted':'rejected')
      assert.equal(input.value,accept?'0.3':'-0.2');assert.equal(model.value,accept?'0.3':'-0.2');assert.deepEqual(updates,['0.3'])
      const clear=field.clear;const cleared=await clear();assert.equal(cleared.status,accept?'accepted':'rejected')
      assert.equal(input.value,accept?'':'-0.2');assert.equal(document.activeElement,input)
      input.dispatchEvent(compositionEvent('compositionstart',''));assert.equal((await field.commitValue('1')).reason,'composing')
      app.unmount();assert.equal((await clear()).reason,'unavailable')
    }finally{if(host.firstChild)app.unmount();host.remove()}
  }
})
test('NumberField explicit edits settle although the update gives the field new policies', async () => {
  const model = ref('1'), host = document.createElement('div'); let field
  document.body.append(host)
  const app = createApp({ render: () => h(NumberField, {
    ref: value => { field = value }, policies: { min: '0' }, modelValue: model.value, 'onUpdate:modelValue': value => { model.value = value },
  }) }); app.mount(host)
  try {
    assert.deepEqual(await field.commitValue('5'), { status: 'accepted', value: '5' })
    assert.deepEqual(await field.stepBy('2'), { status: 'accepted', value: '7' })
    assert.deepEqual(await field.clear(), { status: 'accepted', value: null })
    assert.equal(host.querySelector('input').value, '')
  } finally { app.unmount(); host.remove() }
})
test('NumberField explicit commands enforce flags, validation and one pending edit', async () => {
  const props=shallowRef({}), host=document.createElement('div');let field;document.body.append(host)
  const app=createApp({render:()=>h(NumberField,{...props.value,defaultValue:'1',ref:value=>{field=value}})});app.mount(host)
  try {
    const first=field.stepBy('1');assert.equal((await field.stepBy('1')).reason,'busy');assert.equal((await first).value,'2')
    assert.equal((await field.commitValue('invalid')).reason,'invalid');assert.equal(field.getText(),'2')
    for(const [flag,reason] of [['disabled','disabled'],['readonly','readonly']]){
      props.value={[flag]:true};await nextTick();assert.equal((await field.clear()).reason,reason);assert.equal(field.getText(),'2')
    }
    props.value={required:true};await nextTick();assert.equal((await field.clear()).reason,'invalid');assert.equal(field.getText(),'2')
  }finally{app.unmount();host.remove()}
})
test('NumberField saved numeric commands release the unmounted native and caller graphs', {skip:typeof global.gc!=='function'},async()=>{
  const saved=await retiredNumberField()
  for(let turn=0;turn<25;turn++){await new Promise(resolve=>setImmediate(resolve));global.gc()}
  assert.equal(saved.root.deref(),undefined);assert.equal(saved.payload.deref(),undefined)
  assert.equal(saved.read(),null);assert.equal((await saved.clear()).reason,'unavailable')
})
async function retiredNumberField(){
  const payload={marker:'numeric owner'},host=document.createElement('div');let field;document.body.append(host)
  const app=createApp({render:()=>h(NumberField,{defaultValue:'1',ref:value=>{field=value},'onUpdate:modelValue':()=>payload.marker})});app.mount(host)
  const result={root:new WeakRef(host.querySelector('input')),payload:new WeakRef(payload),clear:field.clear,read:field.getText}
  app.unmount();host.remove();await nextTick();return result
}

test('domain-parsed value controls do not advertise text model modifiers', () => {
  assert.equal(Object.hasOwn(NumberField.props, 'modelModifiers'), false)
  assert.equal(Object.hasOwn(QuantityFieldRoot.props, 'modelModifiers'), false)
})

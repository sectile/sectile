import assert from 'node:assert/strict'
import test from 'node:test'
import { unwrap } from '@sectile/core/result'
import { createTextEditingState } from '@sectile/core/text'
import {
  connectCombobox,
  createCombobox,
  tryCreateCombobox,
  createComboboxController,
  toComboboxEffect,
  toComboboxEvent,
} from '../.verification-dist/combobox.js'

test('DOM combobox borrows external text while owning only candidate navigation and presentation', () => {
  const input = new FakeTextElement(), popup = new FakeElement(), accepted = []
  let composing = false, inspected = 0
  for (const property of ['value', 'selectionStart', 'selectionEnd', 'selectionDirection', 'disabled', 'readOnly']) {
    Object.defineProperty(input, property, { configurable: true,
      get() { throw Error('External editor owns ' + property) }, set() { throw Error('External editor owns ' + property) } })
  }
  const connection = createCombobox({ input, popup, items: items(), inline: true, manageText: false,
    defaultInputState: createTextEditingState('al', selection(2)), defaultOpen: true, defaultHighlightedValue: 'a',
    policies: fixture().policies, isInputComposing: () => { inspected++; return composing }, onAccept: id => accepted.push(id) })
  try {
    assert.equal(input.attributes.get('role'), 'combobox'); assert.equal(popup.attributes.get('role'), 'listbox')
    assert.deepEqual([...input.listeners].filter(([, listeners]) => listeners.size).map(([name]) => name), ['keydown', 'input', 'compositionend'])
    const snapshot = connection.getSnapshot(); input.emit('input', { inputType: 'insertText' }); assert.equal(connection.getSnapshot(), snapshot)
    inspected = 0; assert.equal(connection.handleKeyboardEvent(keyboardEvent('ArrowDown')), true); assert.equal(inspected, 1)
    assert.equal(connection.getSnapshot().state.cursor.current, 'c')
    composing = true; assert.equal(connection.handleKeyboardEvent(keyboardEvent('Enter')), false); assert.deepEqual(accepted, [])
    composing = false; assert.equal(connection.handleKeyboardEvent(keyboardEvent('Enter')), true); assert.deepEqual(accepted, ['c'])
    assert.equal(connection.getSnapshot().state.text.snapshot.text, 'Alpine')
    connection.suspend(); for (const listeners of input.listeners.values()) assert.equal(listeners.size, 0)
    for (const listeners of popup.listeners.values()) assert.equal(listeners.size, 0)
    connection.resume(); connection.render(); assert.equal(input.listeners.get('keydown').size, 1)
  } finally { connection.disconnect() }
  for (const listeners of input.listeners.values()) assert.equal(listeners.size, 0)
  for (const listeners of popup.listeners.values()) assert.equal(listeners.size, 0)
})

test('only a candidate that has an element is named as the current one, and only while the list shows', () => {
  const input = new FakeTextElement(), popup = new FakeElement(), accepted = []
  const connection = createCombobox({ input, popup, items: items(), inline: true, defaultOpen: true,
    defaultHighlightedValue: 'a', getItemElementID: id => 'option-' + id, onAccept: id => accepted.push(id) })
  const named = () => input.attributes.get('aria-activedescendant')
  const [first, second] = [new FakeElement(), new FakeElement()]
  try {
    assert.equal(named(), undefined)
    connection.setItemAttributes(first, { id: 'a' }); assert.equal(named(), 'option-a')
    connection.handleEvent('next'); assert.equal(connection.getSnapshot().state.cursor.current, 'b'); assert.equal(named(), undefined)
    const snapshot = connection.getSnapshot()
    connection.setItemAttributes(second, { id: 'b' }); assert.equal(named(), 'option-b')
    // A list that shows a window of its candidates gives an element to another one.
    connection.setItemAttributes(second, { id: 'c' }); assert.equal(named(), undefined)
    connection.setItemAttributes(first, { id: 'b' }); assert.equal(named(), 'option-b')
    connection.releaseItem(second, 'b'); assert.equal(named(), 'option-b')
    connection.releaseItem(first, 'b'); assert.equal(named(), undefined)
    connection.setItemAttributes(first, { id: 'b' }); assert.equal(connection.getSnapshot(), snapshot)
    connection.suspend(); assert.deepEqual([named(), input.attributes.get('aria-expanded')], [undefined, 'false'])
    connection.resume(); assert.deepEqual([named(), input.attributes.get('aria-expanded')], ['option-b', 'true'])
    connection.handleEvent('accept'); assert.deepEqual(accepted, ['b'])
    assert.deepEqual([named(), input.attributes.get('aria-expanded')], [undefined, 'false'])
  } finally { connection.disconnect() }
  const closed = new FakeTextElement()
  const start = createCombobox({ input: closed, popup, items: items(), autocomplete: 'none', defaultHighlightedValue: 'a' })
  start.setItemAttributes(first, { id: 'a' })
  assert.deepEqual([closed.attributes.get('aria-activedescendant'), closed.attributes.get('aria-autocomplete')], [undefined, 'none'])
  start.disconnect()
})

test('a disconnected combobox that is still held lets go of its editor', { skip: typeof global.gc !== 'function' }, async () => {
  function disconnected() {
    const payload = { composing: false }
    const connection = createCombobox({ input: new FakeTextElement(), popup: new FakeElement(), items: items(),
      inline: true, defaultOpen: true, defaultHighlightedValue: 'a', manageText: false, isInputComposing: () => payload.composing })
    connection.disconnect()
    connection.disconnect()
    return { connection, payload: new WeakRef(payload) }
  }
  const held = disconnected()
  for (let attempt = 0; attempt < 24; attempt++) {
    await new Promise(resolve => setImmediate(resolve))
    global.gc()
  }
  assert.equal(held.connection.getActive(), false)
  assert.equal(held.payload.deref(), undefined)
})

test('DOM combobox delegates live candidate eligibility for navigation and acceptance', () => {
  const input = new FakeTextElement(), popup = new FakeElement(), accepted = []
  let allowed = 'b'
  const connection = createCombobox({ input, popup, items: items(), defaultOpen: true, defaultHighlightedValue: 'a',
    policies: { eligible: id => id === allowed }, onAccept: id => accepted.push(id) })
  try {
    // The key means the candidate, so it must not send the form instead.
    assert.equal(connection.handleKeyboardEvent(keyboardEvent('Enter')), true); assert.deepEqual(accepted, [])
    assert.equal(connection.handleKeyboardEvent(keyboardEvent('ArrowDown')), true); assert.equal(connection.getSnapshot().state.cursor.current, 'b')
    assert.equal(connection.handleKeyboardEvent(keyboardEvent('Enter')), true); assert.deepEqual(accepted, ['b'])
    allowed = 'none'; assert.equal(connection.handleEvent({ type: 'accept', id: 'b' }), false); assert.equal(connection.handleKeyboardEvent(keyboardEvent('Enter')), false)
    connection.handleKeyboardEvent(keyboardEvent('ArrowDown')); assert.equal(connection.getSnapshot().state.cursor.current, null)
  } finally { connection.disconnect() }
  assert.equal(connection.handleKeyboardEvent(keyboardEvent('ArrowDown')), false)
})

test('DOM inline Combobox keeps text, navigation and listbox ARIA while its enclosing host owns dismissal', () => {
  const input = new FakeTextElement(), popup = new FakeElement(), accepted = []
  popup.id = 'inline-commands'
  const connection = createCombobox({ input, popup, inline: true, defaultOpen: true, items: items(), policies: fixture().policies, onAccept: id => accepted.push(id) })
  try {
    connection.setInputAttributes('Commands'); connection.setPopupAttributes('Commands')
    assert.equal(connection.getLayerOrder(), null); assert.equal(input.attributes.get('aria-controls'), 'inline-commands')
    assert.equal(input.attributes.get('role'), 'combobox'); assert.equal(popup.attributes.get('role'), 'listbox')
    assert.equal(connection.handleKeyboardEvent(keyboardEvent('Escape')), false); assert.equal(connection.getSnapshot().state.popupOpen, true)
    input.value = 'al'; input.selectionStart = 2; input.selectionEnd = 2; input.emit('input', { inputType: 'insertText' })
    assert.equal(connection.handleKeyboardEvent(keyboardEvent('ArrowDown')), true); assert.equal(connection.handleKeyboardEvent(keyboardEvent('Enter')), true)
    assert.deepEqual(accepted, ['c']); assert.equal(input.value, 'Alpine')
    assert.equal(connection.handleEvent('close'), true); assert.equal(connection.getSnapshot().state.popupOpen, false)
  } finally { connection.disconnect() }
  assert.equal(connection.getActive(), false); assert.equal(connection.handleKeyboardEvent(keyboardEvent('ArrowDown')), false)
  const invalid = tryCreateCombobox({ input, popup, items: items(), anchorTo: 'cursor' })
  assert.equal(invalid.ok, false); assert.equal(invalid.error.code, 'dom.combobox-anchor-to')
})

test('DOM combobox facade owns construction, native text input, ARIA, navigation, and acceptance', async () => {
  const input = new FakeTextElement()
  const popup = new FakeElement()
  popup.id = 'cities-popup'
  const accepted = []
  const connection = createCombobox({
    items: items(),
    input,
    popup,
    policies: fixture().policies,
    onAccept: (id) => accepted.push(id),
  })
  connection.setInputAttributes('City')
  connection.setPopupAttributes('Cities')
  const item = new FakeElement()
  connection.setItemAttributes(item, { id: 'c' })
  assert.equal(input.attributes.get('role'), 'combobox')
  assert.equal(input.attributes.get('aria-controls'), 'cities-popup')
  assert.equal(popup.attributes.get('role'), 'listbox')

  input.value = 'al'
  input.selectionStart = 2
  input.selectionEnd = 2
  input.emit('input', { inputType: 'insertText' })
  assert.equal(connection.getSnapshot().state.cursor.current, 'a')
  const beforeCancelledKey = connection.getSnapshot()
  assert.equal(connection.handleKeyboardEvent(keyboardEvent('ArrowDown', { defaultPrevented: true })), false)
  assert.equal(connection.getSnapshot(), beforeCancelledKey)
  assert.equal(connection.handleKeyboardEvent(keyboardEvent('ArrowDown')), true)
  assert.equal(input.attributes.get('aria-activedescendant'), 'sectile-combobox-s%3Ac')
  assert.equal(item.id, 'sectile-combobox-s%3Ac')
  assert.equal(item.attributes.get('role'), 'option')
  assert.equal(connection.handleKeyboardEvent(keyboardEvent('Enter')), true)
  assert.deepEqual(accepted, ['c'])
  assert.equal(input.value, 'Alpine')
  assert.equal(connection.handleKeyboardEvent(keyboardEvent('Enter', { isComposing: true })), false)
  connection.disconnect()

  const imeInput = new FakeTextElement()
  const imeConnection = createCombobox({
    items: items(),
    input: imeInput,
    policies: fixture().policies,
  })
  imeInput.emit('compositionstart', { data: '' })
  imeInput.value = 'be'
  imeInput.selectionStart = 2
  imeInput.selectionEnd = 2
  imeInput.emit('input', { inputType: 'insertCompositionText' })
  imeInput.emit('compositionend', { data: 'be' })
  imeInput.emit('input', { inputType: 'insertCompositionText' })
  await Promise.resolve()
  assert.equal(imeConnection.getSnapshot().state.text.snapshot.text, 'be')
  assert.equal(imeConnection.getSnapshot().state.cursor.current, 'b')
  imeConnection.disconnect()

  const duplicate = tryCreateCombobox({
    items: [{ id: 'a', label: 'A' }, { id: 'a', label: 'Again' }],
    input: new FakeTextElement(),
  })
  assert.equal(duplicate.ok, false)
})

test('DOM combobox restores exact popup hidden ownership on disconnect', () => {
  const input = new FakeTextElement()
  const popup = new FakeElement()
  popup.setAttribute('hidden', 'until-found')
  popup.hidden = true
  const connection = createCombobox({ items: items(), input, popup, defaultOpen: true })

  assert.equal(popup.getAttribute('hidden'), null)
  connection.disconnect()
  assert.equal(popup.getAttribute('hidden'), 'until-found')

  const unmanaged = new FakeElement()
  unmanaged.setAttribute('hidden', 'until-found')
  unmanaged.hidden = true
  const rendererOwned = createCombobox({
    items: items(), input: new FakeTextElement(), popup: unmanaged, defaultOpen: true, manageVisibility: false,
  })
  assert.equal(unmanaged.getAttribute('hidden'), 'until-found')
  rendererOwned.handleEvent('close')
  rendererOwned.render()
  assert.equal(unmanaged.getAttribute('hidden'), 'until-found')
  rendererOwned.disconnect()
  assert.equal(unmanaged.getAttribute('hidden'), 'until-found')
})

test('native Combobox pauses input resources without replacing accepted state and drains failures', async () => {
  for (const withPopup of [false, true]) {
    const input = new FakeTextElement(), popup = withPopup ? new FakeElement() : undefined
    const requests = [], accepted = []
    let failUpdate = false
    const failure = new Error('Combobox projection failed')
    const connection = createCombobox({ input, ...(popup ? { popup } : {}), items: items(), policies: fixture().policies, open: true,
      onOpenChange: ({ value }) => requests.push(value), onAccept: id => accepted.push(id),
      onUpdate: () => { if (failUpdate) throw failure },
    })
    try {
      input.emit('compositionstart', {})
      input.value = 'be'; input.selectionStart = 2; input.selectionEnd = 2
      input.emit('input', { inputType: 'insertCompositionText' })
      input.emit('compositionend', {})
      const snapshot = connection.getSnapshot()
      connection.suspend(); connection.suspend()
      await Promise.resolve()
      assert.equal(connection.getSnapshot(), snapshot)
      assert.equal(connection.getActive(), false)
      for (const listeners of input.listeners.values()) assert.equal(listeners.size, 0)
      if (popup) { assert.equal(popup.hidden, true); for (const listeners of popup.listeners.values()) assert.equal(listeners.size, 0) }
      input.value = 'unobserved'; input.emit('input', { inputType: 'insertText' })
      assert.equal(connection.handleKeyboardEvent(keyboardEvent('Enter')), false)
      assert.deepEqual(accepted, [])
      connection.resume(); connection.resume()
      assert.equal(input.value, 'be')
      assert.equal(connection.getSnapshot().state.text.composition, null)
      assert.equal(connection.getSnapshot().state.cursor.current, 'b')
      assert.equal(connection.getActive(), true)
      for (let cycle = 0; cycle < 3; cycle++) {
        connection.suspend(); connection.render()
        assert.equal(connection.getSnapshot().state.popupOpen, true)
        connection.resume()
        // A popup layer adds its own Tab keydown and focusout listeners beside the input's keydown.
        for (const [type, listeners] of input.listeners) assert.equal(listeners.size, popup && type === 'keydown' ? 2 : 1)
      }
      assert.deepEqual(requests, [])
      if (popup) {
        let paint
        assert.equal(connection.subscribeLayerPresentation(next => { paint = next }).ok, true)
        const generation = paint.generation
        connection.suspend(); assert.equal(paint.phase, 'closed')
        connection.resume()
        assert.equal(connection.subscribeLayerPresentation(next => { paint = next }).ok, true)
        assert.ok(paint.generation > generation); assert.equal(paint.phase, 'active')
      }
      if (!popup) {
        assert.equal(connection.getLayerOrder(), null)
        assert.equal(connection.subscribeLayerPresentation(() => {}).ok, false)
        assert.equal(connection.syncLayerParent(null).ok, false)
      }
      failUpdate = true
      assert.throws(() => connection.suspend(), error => error === failure)
      for (const listeners of input.listeners.values()) assert.equal(listeners.size, 0)
      assert.equal(connection.getActive(), false)
      failUpdate = false; connection.resume()
      failUpdate = true
      assert.throws(() => connection.disconnect(), error => error === failure)
      connection.resume(); connection.render(); connection.disconnect()
      assert.equal(connection.getActive(), false)
      for (const listeners of input.listeners.values()) assert.equal(listeners.size, 0)
      assert.deepEqual(requests, [])
    } finally { failUpdate = false; connection.destroy() }
  }
})

test('DOM keyboard inputs map onto combobox semantics', () => {
  assert.equal(toComboboxEvent({ key: 'ArrowDown' }), 'next')
  assert.equal(toComboboxEvent({ key: 'ArrowUp' }), 'previous')
  assert.equal(toComboboxEvent({ key: 'Escape' }), 'close')
  assert.equal(toComboboxEvent({ key: 'Enter' }), 'accept')
  assert.equal(toComboboxEvent({ key: 'Enter', metaKey: true }), null)
})

test('DOM combobox commits consecutive native IME results once each', async () => {
  const input = new FakeTextElement()
  const connection = createCombobox({
    items: [{ id: 'hangul', label: '한글' }],
    input,
  })

  await commitComposition(input, '한')
  assert.equal(connection.getSnapshot().state.text.snapshot.text, '한')
  assert.equal(input.value, '한')

  await commitComposition(input, '글')
  assert.equal(connection.getSnapshot().state.text.snapshot.text, '한글')
  assert.equal(input.value, '한글')
})

test('controlled DOM combobox connection preserves same-task Hangul composition handoff', async () => {
  const input = new FakeTextElement()
  const changes = []
  const connection = createCombobox({
    items: [{ id: 'hangul', label: '한글' }],
    input,
    inputState: createTextEditingState('', selection(0)),
    onInputStateChange: ({ value }) => changes.push(value),
  })

  input.emit('compositionstart', { data: '' })
  input.value = '한'
  input.selectionStart = 1
  input.selectionEnd = 1
  input.emit('input', { inputType: 'insertCompositionText' })
  input.emit('compositionend', { data: '한' })
  input.emit('compositionstart', { data: '' })

  assert.equal(changes.at(-1).snapshot.text, '한')
  assert.notEqual(changes.at(-1).composition, null)
  assert.equal(input.value, '한')

  input.value = '한글'
  input.selectionStart = 2
  input.selectionEnd = 2
  input.emit('input', { inputType: 'insertCompositionText' })
  input.emit('compositionend', { data: '글' })
  await Promise.resolve()

  assert.equal(changes.at(-1).snapshot.text, '한글')
  assert.equal(changes.at(-1).composition, null)
  assert.equal(input.value, '한글')
  assert.equal(connection.getSnapshot().state.text.snapshot.text, '')
  connection.disconnect()
})

test('controlled DOM combobox chains native insertions before owner synchronization', () => {
  const input = new FakeTextElement()
  const proposals = []
  const connection = createCombobox({
    items: [{ id: 'value', label: 'abc' }],
    input,
    inputState: createTextEditingState('', selection(0)),
    onInputStateChange: ({ value }) => proposals.push(value),
  })

  for (const [value, offset] of [['a', 1], ['ab', 2], ['abc', 3]]) {
    input.value = value
    input.selectionStart = offset
    input.selectionEnd = offset
    input.emit('input', { inputType: 'insertText' })
    assert.equal(input.value, value)
    assert.equal(proposals.at(-1).snapshot.text, value)
  }

  assert.equal(connection.getSnapshot().state.text.snapshot.text, '')
  const synchronized = connection.syncControlledValues({ inputState: proposals.at(-1) })
  assert.equal(synchronized.ok, true)
  assert.equal(input.value, 'abc')
  connection.disconnect()
})

test('controlled DOM combobox chains native deletions before owner synchronization', () => {
  const input = new FakeTextElement()
  const proposals = []
  const connection = createCombobox({
    items: [{ id: 'value', label: 'abc' }],
    input,
    inputState: createTextEditingState('abc', selection(3)),
    onInputStateChange: ({ value }) => proposals.push(value),
  })

  for (const [value, offset] of [['ab', 2], ['a', 1], ['', 0]]) {
    input.value = value
    input.selectionStart = offset
    input.selectionEnd = offset
    input.emit('input', { inputType: 'deleteContentBackward' })
    assert.equal(input.value, value)
    assert.equal(proposals.at(-1).snapshot.text, value)
  }

  assert.equal(connection.getSnapshot().state.text.snapshot.text, 'abc')
  const synchronized = connection.syncControlledValues({ inputState: proposals.at(-1) })
  assert.equal(synchronized.ok, true)
  assert.equal(input.value, '')
  connection.disconnect()
})

test('DOM combobox leaves live native IME text under browser ownership', async () => {
  const input = new TrackingTextElement()
  let connection
  connection = createCombobox({
    items: [{ id: 'hangul', label: '한글' }],
    input,
    onUpdate: () => connection.render(),
  })

  input.emit('compositionstart', { data: '' })
  input.setNativeValue('한')
  input.selectionStart = 1
  input.selectionEnd = 1
  input.emit('input', { inputType: 'insertCompositionText' })
  assert.equal(connection.getSnapshot().state.text.snapshot.text, '한')
  assert.equal(input.valueWrites, 0)

  input.emit('compositionend', { data: '한' })
  input.emit('input', { inputType: 'insertCompositionText' })
  await Promise.resolve()
  assert.equal(input.value, '한')
  assert.equal(input.valueWrites, 0)
})

test('a click takes a candidate while its text is still being composed', async () => {
  for (const controlled of [false, true]) {
    const input = new FakeTextElement(), popup = new FakeElement(), item = new FakeElement(), texts = [], accepted = []
    const connection = createCombobox({ input, popup, items: [{ id: 'hangul', label: '한글' }],
      ...(controlled ? { inputState: createTextEditingState('', selection(0)) } : {}),
      onInputStateChange: ({ value }) => {
        texts.push([value.snapshot.text, value.composition !== null])
        if (controlled) unwrap(connection.syncControlledValues({ inputState: value }))
      },
      onAccept: id => accepted.push(id) })
    connection.setItemAttributes(item, { id: 'hangul' })
    input.emit('compositionstart', { data: '' })
    write(input, '한', 'insertCompositionText')
    popup.emit('click', { target: item, detail: 1 })
    assert.deepEqual(accepted, ['hangul'])
    assert.deepEqual(texts.slice(-2), [['한', false], ['한글', false]])
    assert.deepEqual([input.value, connection.getSnapshot().state.popupOpen], ['한글', false])
    input.emit('compositionend', { data: '한' }); await Promise.resolve()
    assert.deepEqual([input.value, connection.getSnapshot().state.value], ['한글', 'hangul'])
    write(input, '한글날', 'insertText')
    assert.equal(connection.getSnapshot().state.text.snapshot.text, '한글날')
    connection.disconnect()
  }
})

test('clearing takes the value, the text and what is being composed', async () => {
  const input = new FakeTextElement(), popup = new FakeElement(), item = new FakeElement(), told = []
  const connection = createCombobox({ input, popup, items: items(), defaultValue: 'b',
    onValueChange: ({ value }) => told.push(value), onInputStateChange: ({ value }) => told.push(value.snapshot.text) })
  connection.setItemAttributes(item, { id: 'b' }); assert.equal(item.attributes.get('aria-selected'), 'true')
  assert.equal(connection.handleEvent('clear'), true)
  assert.deepEqual([input.value, item.attributes.get('aria-selected'), told.splice(0)], ['', 'false', [null, '']])
  input.emit('compositionstart', { data: '' }); write(input, '한', 'insertCompositionText'); told.length = 0
  assert.equal(connection.handleEvent('clear'), true); assert.equal(input.value, '')
  input.emit('compositionend', { data: '한' }); await Promise.resolve()
  assert.deepEqual([input.value, connection.getSnapshot().state.text.snapshot.text, told.at(-1)], ['', '', ''])
  connection.disconnect(); assert.equal(connection.handleEvent('clear'), false)
})

test('an input that a person empties gives up the value and shows no option as chosen', async () => {
  const input = new FakeTextElement(), popup = new FakeElement(), item = new FakeElement(), told = []
  const connection = createCombobox({ input, popup, items: items(), defaultValue: 'b',
    onValueChange: ({ value }) => told.push(value), onInputStateChange: ({ value }) => told.push(value.snapshot.text) })
  connection.setItemAttributes(item, { id: 'b' })
  write(input, 'Bet', 'deleteContentBackward'); assert.deepEqual([item.attributes.get('aria-selected'), told.splice(0)], ['true', ['Bet']])
  write(input, '', 'deleteWordBackward')
  assert.deepEqual([input.value, item.attributes.get('aria-selected'), told.splice(0)], ['', 'false', [null, '']])
  assert.deepEqual([connection.getSnapshot().state.popupOpen, input.attributes.get('aria-activedescendant')], [true, undefined])
  // An input method that takes away what it wrote empties the input once it has ended.
  connection.handleEvent({ type: 'accept', id: 'b' }); told.length = 0
  input.emit('compositionstart', { data: '' }); write(input, '', 'insertCompositionText')
  assert.equal(connection.getSnapshot().state.value, 'b')
  input.emit('compositionend', { data: '' }); await Promise.resolve()
  assert.deepEqual([input.value, connection.getSnapshot().state.value, told.filter((entry) => entry === null)], ['', null, [null]])
  connection.disconnect()
})

test('a borrowed editor that a person empties gives up the value too, and its text stays with its owner', () => {
  const input = new FakeTextElement(), told = []
  const connection = createCombobox({ input, items: items(), inline: true, manageText: false, defaultValue: 'b', inputState: createTextEditingState('Beta', selection(4)),
    onValueChange: ({ value }) => told.push(value) })
  const edit = (type, value, more = {}) => { input.value = value; input.emit(type, { type, ...more }); return connection.getSnapshot().state.value }
  input.value = 'Beta'
  assert.equal(edit('input', 'Bet'), 'b')
  // An input method empties the editor for a moment before it writes.
  assert.equal(edit('input', '', { isComposing: true }), 'b'); assert.equal(edit('compositionend', 'be'), 'b')
  // The owner of the text empties it without a person.
  assert.equal(connection.syncControlledValues({ inputState: createTextEditingState('', selection(0)) }).ok, true); input.value = ''
  assert.equal(connection.getSnapshot().state.value, 'b')
  assert.equal(edit('input', ''), null); assert.equal(edit('input', ''), null); assert.deepEqual([told.splice(0), input.value], [[null], ''])
  connection.handleEvent('open'); connection.handleEvent({ type: 'accept', id: 'a' })
  assert.equal(edit('compositionend', ''), null); assert.deepEqual(told, ['a', null])
  connection.disconnect()
})

test('a combobox whose input goes away while a text is composed can still take an option', () => {
  const input = new FakeTextElement(), controller = unwrap(createComboboxController({ items: items(), defaultOpen: true }))
  const connection = connectCombobox({ controller, input, inline: true })
  input.emit('compositionstart', { data: '' }); write(input, 'be', 'insertCompositionText')
  connection.disconnect()
  assert.deepEqual([controller.getSnapshot().state.text.composition, controller.getSnapshot().state.text.snapshot.text], [null, 'be'])
  assert.equal(controller.handleEvent({ type: 'accept', id: 'a' }).ok, true)
  assert.equal(controller.getSnapshot().state.value, 'a')
  for (const listeners of input.listeners.values()) assert.equal(listeners.size, 0)
})

test('a typed text stays in the input until its owner answers, whatever else changes', () => {
  const input = new FakeTextElement(), asked = []
  const connection = createCombobox({ input, items: items(), inputState: createTextEditingState('', selection(0)),
    onInputStateChange: ({ value }) => asked.push(value) })
  write(input, 'be', 'insertText')
  connection.handleKeyboardEvent(keyboardEvent('ArrowDown')); connection.handleEvent('close')
  assert.deepEqual([input.value, connection.getSnapshot().state.text.snapshot.text], ['be', ''])
  // The answer counts also when it is the text from before.
  const { inputState } = { inputState: connection.getSnapshot().state.text }
  assert.equal(connection.syncControlledValues({ inputState }).ok, true)
  assert.equal(input.value, '')
  write(input, 'a', 'insertText')
  assert.deepEqual(asked.map((state) => state.snapshot.text), ['be', 'a'])
  connection.disconnect()
})

test('an owner that keeps the value also keeps the text that names it', () => {
  const input = new FakeTextElement(), popup = new FakeElement()
  const connection = createCombobox({ input, popup, items: items(), value: 'a', defaultOpen: true })
  assert.equal(input.value, 'Alpha')
  assert.equal(connection.handleEvent({ type: 'accept', id: 'b' }), true)
  assert.deepEqual([input.value, connection.getSnapshot().state.value], ['Alpha', 'a'])
  assert.equal(connection.syncControlledValues({ value: 'b' }).ok, true)
  assert.equal(input.value, 'Beta')
  connection.disconnect()
})

test('candidates and rules change in place, and only what shows them is written again', () => {
  const input = new FakeTextElement(), popup = new FakeElement(), searched = [], elements = new Map()
  let updates = 0
  const connection = createCombobox({ input, popup, items: [], onSearch: (query) => searched.push(query), onUpdate: () => { updates++ } })
  const show = (id) => { const element = new FakeElement(); elements.set(id, element); connection.setItemAttributes(element, { id }) }
  write(input, 'al', 'insertText')
  assert.deepEqual([searched, connection.getSnapshot().state.cursor.current], [['al'], null])
  updates = 0
  const configured = connection.configure({ items: items(), disabledItems: ['a'] })
  assert.deepEqual([configured.ok, updates], [true, 1])
  for (const { id } of items()) show(id)
  assert.equal(connection.getSnapshot().state.cursor.current, 'b')
  assert.equal(input.attributes.get('aria-activedescendant'), 'sectile-combobox-s%3Ab')
  const disabled = () => [...elements].filter(([, element]) => element.getAttribute('aria-disabled') === 'true').map(([id]) => id)
  assert.deepEqual(disabled(), ['a'])
  popup.emit('click', { target: elements.get('a') }); assert.equal(connection.getSnapshot().state.value, null)
  connection.configure({ items: items(), disabledItems: ['c'] }); assert.deepEqual(disabled(), ['c'])
  const writes = []
  for (const [id, element] of elements) {
    const { setAttribute } = element
    element.setAttribute = (name, value) => { writes.push([id, name, value]); setAttribute.call(element, name, value) }
  }
  connection.handleEvent('next'); assert.deepEqual(writes, [])
  connection.handleEvent({ type: 'accept', id: 'a' }); assert.deepEqual(writes, [['a', 'aria-selected', 'true']])
  assert.equal(connection.configure({ items: items(), disabled: true }).ok, true)
  assert.equal(input.getAttribute('aria-disabled'), 'true')
  assert.equal(connection.handleKeyboardEvent(keyboardEvent('ArrowDown')), false)
  connection.disconnect()
})

test('a borrowed controller shows what something else has changed in it', () => {
  const input = new FakeTextElement(), popup = new FakeElement(), item = new FakeElement(), opens = []
  const controller = unwrap(createComboboxController({ items: items(), onOpenChange: (change) => opens.push(change) }))
  let updates = 0
  const connection = connectCombobox({ controller, input, popup, onUpdate: () => { updates++ } })
  connection.setItemAttributes(item, { id: 'b' })
  controller.handleKeyboardInput({ key: 'ArrowDown' })
  controller.handleEvent('next')
  assert.deepEqual([popup.hidden, input.attributes.get('aria-activedescendant')], [false, 'sectile-combobox-s%3Ab'])
  controller.handleKeyboardInput({ key: 'Enter' })
  assert.deepEqual([popup.hidden, input.value, item.getAttribute('aria-selected')], [true, 'Beta', 'true'])
  assert.deepEqual(opens, [
    { inputMethod: 'keyboard', value: true, previousValue: false },
    { inputMethod: 'keyboard', reason: 'select', value: false, previousValue: true },
  ])
  connection.disconnect()
  controller.handleEvent('open'); assert.equal(input.attributes.get('aria-expanded'), 'false')
  assert.equal(controller.getSnapshot().state.popupOpen, true)
})

test('an open change keeps its own cause when a callback already sent the next event', () => {
  const opens = []
  const controller = unwrap(createComboboxController({ items: items(), defaultOpen: true,
    onValueChange: () => { controller.handleEvent('open') },
    onOpenChange: ({ value, inputMethod, reason }) => opens.push([value, inputMethod, reason]) }))
  controller.handleKeyboardInput({ key: 'ArrowDown' })
  controller.handleKeyboardInput({ key: 'Enter' })
  assert.deepEqual(opens.map(([value, , reason]) => [value, reason]), [[false, 'select'], [true, undefined]])
})

test('DOM combobox adopts native word deletion through the shared text binding', () => {
  const input = new FakeTextElement()
  const connection = createCombobox({
    items: items(),
    input,
  })

  input.value = 'alpha beta'
  input.selectionStart = 10
  input.selectionEnd = 10
  input.emit('input', { inputType: 'insertText' })
  input.value = 'alpha '
  input.selectionStart = 6
  input.selectionEnd = 6
  input.emit('input', { inputType: 'deleteWordBackward' })

  assert.equal(connection.getSnapshot().state.text.snapshot.text, 'alpha ')
  assert.equal(input.value, 'alpha ')
  connection.disconnect()
})

test('DOM combobox delegates option clicks into direct acceptance', () => {
  const input = new FakeTextElement()
  const popup = new FakeElement()
  const accepted = []
  const connection = createCombobox({
    items: items(),
    input,
    popup,
    defaultOpen: true,
    onAccept: (id) => accepted.push(id),
  })
  const item = new FakeElement()
  connection.setItemAttributes(item, { id: 'b' })
  // Pressing an option keeps focus in the input; pressing the popup elsewhere keeps the browser default.
  const press = (target) => { let prevented = false; popup.emit('pointerdown', { target, preventDefault: () => { prevented = true } }); return prevented }
  assert.equal(press(item), true)
  assert.equal(press(popup), false)
  popup.emit('click', { target: item })
  assert.deepEqual(accepted, ['b'])
  assert.equal(input.value, 'Beta')
  assert.equal(connection.getSnapshot().state.value, 'b')
  popup.emit('click', { target: item })
  assert.deepEqual(accepted, ['b'])
  connection.suspend()
  assert.equal(popup.listeners.get('pointerdown')?.size ?? 0, 0)
  connection.resume()
  connection.disconnect()
  assert.equal(popup.listeners.get('pointerdown')?.size ?? 0, 0)
})

test('DOM combobox commands project into active-descendant and acceptance effects', () => {
  assert.deepEqual(toComboboxEffect({ type: 'focus', id: 'a' }), {
    type: 'set-active-descendant',
    id: 'a',
  })
  assert.deepEqual(toComboboxEffect({ type: 'accept', id: 'b' }), {
    type: 'dispatch-accept',
    id: 'b',
  })
  assert.deepEqual(toComboboxEffect({ type: 'close-popup' }), { type: 'close-popup' })
})

test('uncontrolled DOM combobox filters, navigates, composes, and accepts', () => {
  const opens = []
  const controller = unwrap(createComboboxController({ ...fixture(), onOpenChange: ({ value, inputMethod, reason }) => opens.push([value, inputMethod, reason]) }))
  const type = (event) => controller.handleEvent({ type: 'text', event })
  let result = type({ type: 'replace', text: 'al', startCodeUnitOffset: 0, endCodeUnitOffset: 0, selection: selection(2) })
  assert.equal(result.ok, true)
  assert.equal(result.snapshot.state.text.snapshot.text, 'al')
  assert.equal(result.snapshot.state.popupOpen, true)
  assert.equal(result.snapshot.state.cursor.current, 'a')
  assert.deepEqual(result.commands, [{ type: 'set-active-descendant', id: 'a' }])

  result = controller.handleKeyboardInput({ key: 'ArrowDown' })
  assert.equal(result.snapshot.state.cursor.current, 'c')
  result = controller.handleKeyboardInput({ key: 'Escape' })
  assert.equal(result.snapshot.state.popupOpen, false)

  type({ type: 'composition-start', text: 'be', startCodeUnitOffset: 0, endCodeUnitOffset: 2, selection: selection(2) })
  type({ type: 'composition-update', text: 'bet', selection: selection(3) })
  // What is still being composed is not searched, and Escape has left no current candidate.
  assert.equal(controller.getSnapshot().state.cursor.current, 'a')
  result = type({ type: 'composition-commit' })
  assert.equal(result.snapshot.state.text.snapshot.text, 'bet')
  assert.equal(result.snapshot.state.cursor.current, 'b')
  assert.equal(result.snapshot.state.text.composition, null)

  result = controller.handleKeyboardInput({ key: 'Enter' })
  assert.equal(result.snapshot.state.text.snapshot.text, 'Beta')
  assert.equal(result.snapshot.state.popupOpen, false)
  assert.equal(result.snapshot.state.value, 'b')
  assert.deepEqual(result.commands, [{ type: 'dispatch-accept', id: 'b' }, { type: 'close-popup' }])
  // A text that is sent rather than typed opens without a cause; Escape and an accepted candidate close for their own.
  assert.deepEqual(opens, [[true, 'programmatic', undefined], [false, 'keyboard', 'escape'], [true, 'programmatic', undefined], [false, 'keyboard', 'select']])
  type({ type: 'replace', text: 'a', startCodeUnitOffset: 0, endCodeUnitOffset: 4, selection: selection(1) })
  controller.handleEvent('close')
  assert.deepEqual(opens.slice(4).map(([open, , reason]) => [open, reason]), [[true, undefined], [false, 'programmatic']])
})

test('controlled DOM combobox emits full input-state proposals until synchronized', () => {
  const inputStates = []
  const openValues = []
  const highlights = []
  const initial = createTextEditingState()
  const controller = unwrap(createComboboxController({
    ...fixture(),
    inputState: initial,
    open: false,
    highlightedValue: null,
    onInputStateChange(change) {
      inputStates.push(change)
    },
    onOpenChange(change) {
      openValues.push(change)
    },
    onHighlightedValueChange(change) {
      highlights.push(change)
    },
  }))
  const result = controller.handleEvent({
    type: 'text', event: { type: 'replace', text: 'be', startCodeUnitOffset: 0, endCodeUnitOffset: 0, selection: selection(2) },
  })
  assert.equal(result.ok, true)
  assert.equal(result.snapshot.state.text.snapshot.text, '')
  assert.equal(result.snapshot.state.popupOpen, false)
  assert.equal(result.snapshot.state.cursor.current, null)
  assert.equal(inputStates[0].value.snapshot.text, 'be')
  assert.deepEqual(openValues, [{ inputMethod: 'programmatic', value: true, previousValue: false }])
  assert.deepEqual(highlights, [{ value: 'b', previousValue: null }])
  const synchronized = unwrap(controller.syncControlledValues({
    inputState: inputStates[0].value,
    open: true,
    highlightedValue: 'b',
  }))
  assert.equal(synchronized.state.text.snapshot.text, 'be')
  assert.equal(synchronized.state.popupOpen, true)
  assert.equal(synchronized.state.cursor.current, 'b')
})

test('DOM combobox rejects malformed state and an unknown edit atomically', () => {
  const malformed = createComboboxController({
    ...fixture(),
    inputState: { snapshot: null, composition: null },
  })
  assert.equal(malformed.ok, false)
  const controller = unwrap(createComboboxController(fixture()))
  const initial = controller.getSnapshot()
  const result = controller.handleEvent({ type: 'text', event: { type: 'beforeinput', inputType: 'historyUndo' } })
  assert.equal(result.ok, false)
  assert.equal(result.error.code, 'invalid-text-event')
  assert.equal(result.snapshot, initial)
})

function fixture() {
  return {
    items: items(),
    policies: {
      matches: (label, query) => label.toLowerCase().startsWith(query.toLowerCase()),
    },
  }
}

function items() {
  return [
    { id: 'a', label: 'Alpha' },
    { id: 'b', label: 'Beta' },
    { id: 'c', label: 'Alpine' },
  ]
}

function selection(offset) {
  return { anchorCodeUnitOffset: offset, focusCodeUnitOffset: offset }
}

function write(input, text, inputType) {
  input.value = text
  input.selectionStart = input.selectionEnd = text.length
  input.emit('input', { inputType })
}

async function commitComposition(input, text) {
  input.emit('compositionstart', { data: '' })
  input.value += text
  input.selectionStart = input.value.length
  input.selectionEnd = input.value.length
  input.emit('input', { inputType: 'insertCompositionText' })
  input.emit('compositionend', { data: text })
  input.emit('input', { inputType: 'insertCompositionText' })
  await Promise.resolve()
}

function keyboardEvent(key, overrides = {}) {
  return {
    key,
    altKey: false,
    ctrlKey: false,
    metaKey: false,
    isComposing: false,
    preventDefault() {},
    ...overrides,
  }
}

class FakeElement {
  attributes = new Map()
  dataset = {}
  listeners = new Map()
  id = ''
  hidden = false

  addEventListener(type, listener) {
    const listeners = this.listeners.get(type) ?? new Set()
    listeners.add(listener)
    this.listeners.set(type, listeners)
  }

  removeEventListener(type, listener) {
    this.listeners.get(type)?.delete(listener)
  }

  emit(type, event = {}) {
    const dispatched = { ...event, type }
    for (const listener of this.listeners.get(type) ?? []) {
      if (typeof listener === 'function') listener.call(this, dispatched)
      else listener.handleEvent(dispatched)
    }
  }

  setAttribute(name, value) {
    this.attributes.set(name, value)
  }

  getAttribute(name) {
    return this.attributes.get(name) ?? null
  }

  removeAttribute(name) {
    this.attributes.delete(name)
  }
}

class FakeTextElement extends FakeElement {
  value = ''
  selectionStart = 0
  selectionEnd = 0
  selectionDirection = 'none'

  setSelectionRange(start, end) {
    this.selectionStart = start
    this.selectionEnd = end
  }
}

class TrackingTextElement extends FakeElement {
  #value = ''
  valueWrites = 0
  selectionStart = 0
  selectionEnd = 0

  get value() {
    return this.#value
  }

  set value(value) {
    this.#value = value
    this.valueWrites += 1
  }

  setNativeValue(value) {
    this.#value = value
  }

  setSelectionRange(start, end) {
    this.selectionStart = start
    this.selectionEnd = end
  }
}

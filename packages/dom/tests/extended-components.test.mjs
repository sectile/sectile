import assert from 'node:assert/strict'
import test from 'node:test'
import { createCheckboxGroup } from '../.verification-dist/checkbox-group.js'
import { createToggleGroup } from '../.verification-dist/toggle-group.js'
import { createSelect as connectSelect } from '../.verification-dist/select.js'
import { createPagination, reconcilePaginationPage } from '../.verification-dist/pagination.js'
import { createPinInput } from '../.verification-dist/pin-input.js'

const createSelect = options => connectSelect({ list: options.popup, ...options })

test('DOM selection facades project checkbox, select, pagination, and step semantics', () => {
  const groupRoot = new FakeElement()
  const group = createCheckboxGroup({ root: groupRoot, items: ['alpha', 'beta'], defaultValue: ['alpha'] })
  const alpha = new FakeElement()
  group.setItemAttributes(alpha, { id: 'alpha' })
  assert.equal(groupRoot.attributes.get('role'), 'group')
  assert.equal(alpha.attributes.get('role'), 'checkbox')
  assert.equal(alpha.attributes.get('aria-checked'), 'true')
  group.handleEvent({ type: 'toggle', id: 'beta' })
  assert.deepEqual(group.getSnapshot().state.selection.selected, ['alpha', 'beta'])

  const selectRoot = new FakeElement()
  const trigger = new FakeElement()
  const popup = new FakeElement()
  const select = createSelect({ root: selectRoot, trigger, popup, items: ['alpha', 'beta'], defaultValue: 'alpha' })
  select.handleEvent('next')
  assert.equal(select.getSnapshot().state.open, true)
  assert.equal(select.getSnapshot().state.choice.cursor.current, 'alpha', 'the key that opens the popup does not move in it')
  select.handleEvent('next')
  select.handleEvent('select')
  assert.deepEqual(select.getSnapshot().state.choice.selection.selected, ['beta'])
  assert.equal(popup.hidden, true)

  const paginationRoot = new FakeElement()
  const pagination = createPagination({ root: paginationRoot, total: 30, defaultPage: 1, defaultItemsPerPage: 10 })
  const page = new FakeElement()
  pagination.setItemAttributes(page, pagination.getItems().find((item) => item.type === 'page' && item.page === 1))
  assert.equal(paginationRoot.attributes.get('role'), 'navigation')
  assert.equal(page.attributes.get('aria-current'), 'page')
  pagination.handleEvent({ type: 'go-to-page', page: 3 })
  assert.equal(pagination.getSnapshot().state.page, 3)
})

test('DOM select drains committed publication before rethrowing the first callback failure', () => {
  const trace = []
  const firstError = new Error('value callback failed')
  const root = new FakeElement()
  const trigger = new FakeElement()
  const popup = new FakeElement()
  const select = createSelect({
    root, trigger, popup,
    items: ['a', 'b'],
    defaultValue: 'a',
    defaultHighlightedValue: 'a',
    defaultOpen: true,
    position: false,
    onValueChange: (value) => { trace.push(`value:${value}`); throw firstError },
    onHighlightedValueChange: (value) => { trace.push(`highlight:${value}`) },
    onOpenChange: (open) => { trace.push(`open:${open}`) },
    onUpdate: () => trace.push('update'),
  })
  select.subscribe((snapshot) => trace.push(`subscriber:${snapshot.revision}`))
  assert.throws(() => select.handleEvent({ type: 'select', id: 'b' }), (error) => error === firstError)
  assert.deepEqual(trace, ['value:b', 'highlight:b', 'open:false', 'subscriber:1', 'update'])
  assert.deepEqual(select.getSnapshot().state.choice.selection.selected, ['b'])
  assert.equal(select.getSnapshot().state.choice.cursor.current, 'b')
  assert.equal(select.getSnapshot().state.open, false)
  assert.equal(trigger.attributes.get('aria-expanded'), 'false')
  select.disconnect()
})

test('DOM select handles keyboard and typeahead events on a portalled popup', () => {
  const root = new FakeElement()
  const trigger = new FakeElement()
  const popup = new FakeElement()
  const select = createSelect({ root, trigger, popup, items: ['alpha', 'beta', 'gamma'], textValue: (id) => ({ alpha: 'Apple', beta: 'Banana', gamma: 'Grape' })[id], position: false })
  let prevented = false
  popup.emit('keydown', { key: 'b', target: popup, altKey: false, ctrlKey: false, metaKey: false, preventDefault() { prevented = true } })
  assert.equal(prevented, true)
  assert.equal(select.getSnapshot().state.open, true)
  assert.equal(select.getSnapshot().state.choice.cursor.current, 'beta')
  popup.emit('keydown', { key: 'ArrowDown', target: popup, altKey: false, ctrlKey: false, metaKey: false, preventDefault() {} })
  assert.equal(select.getSnapshot().state.choice.cursor.current, 'gamma')
  select.disconnect()
})

test('DOM select keeps the option a longer name still matches and goes round the matches of one letter', () => {
  const popup = new FakeElement()
  const select = createSelect({ root: new FakeElement(), trigger: new FakeElement(), popup, items: ['San Diego', 'San Francisco', 'École', 'Été'], textValue: (id) => id, position: false })
  const type = (...keys) => keys.map((key) => {
    popup.emit('keydown', { key, target: popup, altKey: false, ctrlKey: false, metaKey: false, preventDefault() {} })
    return select.getSnapshot().state.choice.cursor.current
  })
  try {
    assert.deepEqual(type('s', 'a', 'n'), ['San Diego', 'San Diego', 'San Diego'])
    select.handleEvent('close'); select.handleEvent('open')
    assert.deepEqual(type('s', 's', 's'), ['San Francisco', 'San Diego', 'San Francisco'])
    select.handleEvent('close'); select.handleEvent('open')
    assert.deepEqual(type('é', 'c'), ['École', 'École'], 'a letter that normalizes to two characters is still one letter')
  } finally { select.disconnect() }
})

test('DOM select restores exact hidden ownership and opt-out never restores consumer state', () => {
  const root = new FakeElement()
  const trigger = new FakeElement()
  const popup = new FakeElement()
  popup.setAttribute('hidden', 'until-found')
  popup.hidden = true
  const select = createSelect({ root, trigger, popup, items: ['alpha'] })

  assert.equal(popup.getAttribute('hidden'), '')
  select.handleEvent('open')
  assert.equal(popup.getAttribute('hidden'), null)
  select.disconnect()
  assert.equal(popup.getAttribute('hidden'), 'until-found')

  const unmanagedPopup = new FakeElement()
  unmanagedPopup.setAttribute('hidden', 'until-found')
  unmanagedPopup.hidden = true
  const unmanaged = createSelect({ root: new FakeElement(), trigger: new FakeElement(), popup: unmanagedPopup, items: ['alpha'], manageVisibility: false })
  unmanagedPopup.removeAttribute('hidden')
  unmanagedPopup.hidden = false
  unmanaged.disconnect()
  assert.equal(unmanagedPopup.getAttribute('hidden'), null)
})

test('DOM toggle group projects pressed buttons and toggles single values', () => {
  const root = new FakeElement()
  const group = createToggleGroup({ root, items: ['bold', 'italic'], defaultValue: ['bold'] })
  const bold = new FakeElement()
  group.setItemAttributes(bold, { id: 'bold' })
  assert.equal(root.attributes.get('role'), 'group')
  assert.equal(root.attributes.get('aria-orientation'), undefined)
  assert.equal(root.attributes.get('data-orientation'), 'horizontal')
  assert.equal(bold.attributes.get('aria-pressed'), 'true')
  assert.equal(bold.attributes.get('aria-selected'), undefined)
  group.handleEvent({ type: 'press', id: 'bold' })
  assert.deepEqual(group.getSnapshot().state.selection.selected, [])
  group.disconnect(); assert.equal(root.attributes.get('data-orientation'), undefined)

  const readOnlyRoot = new FakeElement()
  const readOnly = createToggleGroup({ root: readOnlyRoot, items: ['bold', 'italic'], defaultValue: ['bold'], readOnly: true, orientation: 'vertical' })
  try {
    assert.equal(readOnlyRoot.attributes.get('aria-readonly'), undefined)
    assert.equal(readOnlyRoot.attributes.get('data-readonly'), '')
    assert.equal(readOnlyRoot.attributes.get('data-orientation'), 'vertical')
    assert.equal(readOnly.handleEvent({ type: 'press', id: 'bold' }), false)
    assert.deepEqual(readOnly.getSnapshot().state.selection.selected, ['bold'])
    assert.equal(readOnly.handleEvent({ type: 'focus', id: 'bold' }), true)
    assert.equal(readOnly.handleEvent('next'), true)
    assert.equal(readOnly.getSnapshot().state.cursor.current, 'italic')
  } finally { readOnly.disconnect() }
})

test('DOM pagination owns item projection, delegated clicks, and boundary availability', () => {
  const root = new FakeElement()
  const pagination = createPagination({
    root,
    total: 250,
    defaultItemsPerPage: 10,
    defaultPage: 1,
    siblingCount: 1,
    showEdges: true,
  })
  assert.equal(pagination.getPageCount(), 25)
  assert.deepEqual(pagination.getItemRange(), { start: 1, end: 10, total: 250 })

  const firstControl = pagination.getItems().find((item) => item.type === 'control' && item.control === 'first-page')
  const firstButton = new FakeElement()
  pagination.setItemAttributes(firstButton, firstControl)
  assert.equal(firstButton.disabled, false, 'a boundary control stays focusable; only a disabled pagination is natively disabled')
  assert.equal(firstButton.tabIndex, -1)
  assert.equal(firstButton.attributes.get('aria-disabled'), 'true')
  root.emit('click', { target: firstButton })
  assert.equal(pagination.getSnapshot().state.page, 1, 'a boundary control that is not natively disabled still ignores activation')

  const pageFive = { type: 'page', page: 5, selected: false }
  const pageButton = new FakeElement()
  pagination.setItemAttributes(pageButton, pageFive)
  assert.equal(pageButton.attributes.get('role'), undefined)
  assert.equal(pageButton.attributes.get('aria-label'), 'Page 5')
  assert.equal(pageButton.tabIndex, 0)
  pageButton.setAttribute('aria-label', 'Results page five')
  pagination.setItemAttributes(pageButton, pageFive)
  assert.equal(pageButton.getAttribute('aria-label'), 'Results page five')
  root.emit('click', { target: pageButton })
  assert.equal(pagination.getSnapshot().state.page, 5)
  assert.deepEqual(pagination.getItemRange(), { start: 41, end: 50, total: 250 })

  const projected = pagination.getItems()
  assert.ok(projected.some((item) => item.type === 'ellipsis' && item.side === 'start'))
  assert.ok(projected.some((item) => item.type === 'ellipsis' && item.side === 'end'))

  pagination.handleEvent({ type: 'set-items-per-page', itemsPerPage: 25 })
  assert.deepEqual(pagination.getSnapshot().state, { page: 2, itemsPerPage: 25 })
  assert.equal(pagination.getPageCount(), 10)
  assert.deepEqual(pagination.getItemRange(), { start: 26, end: 50, total: 250 })

  pagination.disconnect()
  assert.equal(root.listeners.get('click')?.size ?? 0, 0)
})

test('DOM pagination proposes and synchronizes controlled page-size changes atomically', () => {
  const root = new FakeElement()
  const proposals = []
  const pagination = createPagination({
    root,
    total: 100,
    page: 4,
    itemsPerPage: 10,
    onPageChange: (page) => proposals.push(['page', page]),
    onItemsPerPageChange: (size) => proposals.push(['size', size]),
  })
  pagination.handleEvent({ type: 'set-items-per-page', itemsPerPage: 25 })
  assert.deepEqual(pagination.getSnapshot().state, { page: 4, itemsPerPage: 10 })
  assert.deepEqual(proposals, [['page', 2], ['size', 25]])
  assert.equal(pagination.syncControlledValues({ page: 2, itemsPerPage: 25 }).ok, true)
  assert.deepEqual(pagination.getSnapshot().state, { page: 2, itemsPerPage: 25 })
})

test('DOM pagination lets an owner hold the page or the page size alone', () => {
  const proposals = [], create = (options) => createPagination({
    root: new FakeElement(), total: 100, ...options,
    onPageChange: (page) => proposals.push(['page', page]),
    onItemsPerPageChange: (size) => proposals.push(['size', size]),
  })
  const taken = () => proposals.splice(0)

  const byPage = create({ page: 9 })
  byPage.handleEvent('next-page')
  assert.deepEqual([byPage.getSnapshot().state, taken()], [{ page: 9, itemsPerPage: 10 }, [['page', 10]]])
  // Two pages of fifty hold no ninth one, so the last one shows until the owner answers.
  byPage.handleEvent({ type: 'set-items-per-page', itemsPerPage: 50 })
  assert.deepEqual([byPage.getSnapshot().state, taken()], [{ page: 2, itemsPerPage: 50 }, [['page', 2], ['size', 50]]])
  assert.equal(byPage.syncControlledValues({ page: 1 }).ok, true)
  assert.deepEqual([byPage.getSnapshot().state, taken()], [{ page: 1, itemsPerPage: 50 }, []])
  assert.equal(byPage.syncControlledValues({ page: 1, itemsPerPage: 50 }).ok, false)

  const bySize = create({ itemsPerPage: 10, defaultPage: 4 })
  bySize.handleEvent('next-page')
  assert.deepEqual([bySize.getSnapshot().state, taken()], [{ page: 5, itemsPerPage: 10 }, [['page', 5]]])
  // The page that belongs to the other size waits for the owner of the size.
  bySize.handleEvent({ type: 'set-items-per-page', itemsPerPage: 20 })
  assert.deepEqual([bySize.getSnapshot().state, taken()], [{ page: 5, itemsPerPage: 10 }, [['size', 20]]])
  assert.equal(bySize.syncControlledValues({ itemsPerPage: 20 }).ok, true)
  assert.deepEqual([bySize.getSnapshot().state, taken()], [{ page: 3, itemsPerPage: 20 }, [['page', 3]]])

  // An owner that changes the size alone gave a page past the end, and hears of the last one.
  const byBoth = create({ page: 10, itemsPerPage: 10 })
  assert.equal(byBoth.syncControlledValues({ page: 10, itemsPerPage: 25 }).ok, true)
  assert.deepEqual([byBoth.getSnapshot().state, taken()], [{ page: 4, itemsPerPage: 25 }, [['page', 4]]])
  assert.equal(byBoth.syncControlledValues({ page: 4, itemsPerPage: 25 }).ok, true)
  assert.deepEqual(taken(), [])
  assert.equal(byBoth.syncControlledValues({ page: 0, itemsPerPage: 25 }).ok, false)

  const list = { total: 100, itemsPerPage: 25 }
  assert.deepEqual([reconcilePaginationPage(list, 10), reconcilePaginationPage(list, 7, 10), reconcilePaginationPage(list, 2)], [4, 3, 2])
})

test('DOM pagination removes globally disabled items from pointer and tab interaction', () => {
  const root = new FakeElement()
  const pagination = createPagination({ root, total: 30, defaultPage: 2, disabled: true })
  const page = new FakeElement()
  pagination.setItemAttributes(page, { type: 'page', page: 3, selected: false })
  assert.equal(page.disabled, true)
  assert.equal(page.tabIndex, -1)
  root.emit('click', { target: page })
  assert.equal(pagination.getSnapshot().state.page, 2)
})

test('DOM structured input facades expose complete state transitions', async () => {
  const inputs = [new FakeElement(), new FakeElement(), new FakeElement(), new FakeElement()]
  const completed = []
  const pin = createPinInput({ root: new FakeElement(), inputs, onComplete: (value) => completed.push(value) })
  for (const value of ['1', '2', '3', '4']) pin.handleEvent({ type: 'input', value })
  assert.deepEqual(pin.getSnapshot().state.values, ['1', '2', '3', '4'])
  assert.deepEqual(completed, ['1234'])
})

test('DOM PIN input turns a paste into one fill of every cell from the focused one', async () => {
  const inputs = [new FakeElement(), new FakeElement(), new FakeElement(), new FakeElement()]
  const values = [], completed = []
  const pin = createPinInput({ root: new FakeElement(), inputs, policies: { accept: part => /^\d$/.test(part) },
    onValueChange: value => values.push(value), onComplete: value => completed.push(value) })
  const paste = (input, text) => {
    const event = { prevented: false, clipboardData: { getData: () => text }, preventDefault() { this.prevented = true } }
    input.emit('paste', event); return event.prevented
  }
  inputs[1].emit('focus')
  assert.equal(paste(inputs[1], ''), false)
  assert.equal(paste(inputs[1], '12'), true)
  assert.deepEqual(inputs.map(input => input.value), ['', '1', '2', '']); assert.deepEqual(values, ['12'])
  await Promise.resolve(); assert.equal(inputs[3].focused, true)
  assert.equal(paste(inputs[3], 'x9'), true); assert.deepEqual(values, ['12'])
  assert.equal(paste(inputs[3], '1 2 3 4'), true)
  assert.deepEqual(inputs.map(input => input.value), ['1', '2', '3', '4']); assert.deepEqual(completed, ['1234'])
  pin.disconnect()
  assert.ok(inputs.every(input => [...input.listeners.values()].every(listeners => listeners.size === 0)))
})

test('DOM PIN input replaces a filled cell typed at a collapsed caret and moves on', async () => {
  const inputs = Array.from({ length: 4 }, () => Object.assign(new FakeElement(), {
    selectionStart: 0, selectionEnd: 0,
    setSelectionRange(start, end) { this.selectionStart = start; this.selectionEnd = end },
  }))
  const values = []
  const pin = createPinInput({ root: new FakeElement(), inputs, defaultValue: '123', policies: { accept: part => /^\d$/.test(part) },
    onValueChange: value => values.push(value) })
  const key = (input, value) => {
    const event = { key: value, prevented: false, preventDefault() { this.prevented = true } }
    input.emit('keydown', event); return event
  }
  const beforeInput = (input, data) => {
    const event = { inputType: 'insertText', data, cancelable: true, isComposing: false, prevented: false, preventDefault() { this.prevented = true } }
    input.emit('beforeinput', event); return event.prevented
  }

  // A key with a value selects the digit, so the native insertion replaces it through the input path.
  inputs[0].emit('focus'); inputs[0].setSelectionRange(1, 1)
  assert.equal(key(inputs[0], '9').prevented, false)
  assert.deepEqual([inputs[0].selectionStart, inputs[0].selectionEnd], [0, 1])
  assert.equal(beforeInput(inputs[0], '9'), false)
  inputs[0].value = '9'; inputs[0].emit('input', { inputType: 'insertText', isComposing: false })
  assert.deepEqual(values, ['923']); await Promise.resolve(); assert.equal(inputs[1].focused, true)

  // Keyboards without key values reach the transition from the announced insertion before the caret.
  inputs[1].emit('focus'); inputs[1].setSelectionRange(0, 0)
  assert.equal(beforeInput(inputs[1], '8'), true)
  assert.deepEqual(inputs.map(input => input.value), ['9', '8', '3', '']); assert.deepEqual(values, ['923', '983'])
  await Promise.resolve(); assert.equal(inputs[2].focused, true)

  // Empty cells, a refused character and a modified key keep their native or rejected outcome.
  inputs[3].emit('focus')
  assert.equal(beforeInput(inputs[3], '4'), false)
  inputs[2].emit('focus'); inputs[2].setSelectionRange(1, 1)
  assert.equal(beforeInput(inputs[2], 'x'), true); assert.equal(inputs[2].value, '3'); assert.deepEqual(values, ['923', '983'])
  key(inputs[2], 'ArrowLeft'); assert.deepEqual([inputs[2].selectionStart, inputs[2].selectionEnd], [1, 1])
  inputs[1].setSelectionRange(1, 1); inputs[1].emit('keydown', { key: 'c', ctrlKey: true, preventDefault() {} })
  assert.deepEqual([inputs[1].selectionStart, inputs[1].selectionEnd], [1, 1])
  pin.disconnect()
  assert.ok(inputs.every(input => [...input.listeners.values()].every(listeners => listeners.size === 0)))
})

test('DOM PIN input preserves caller cell names and releases only its generated labels', () => {
  const inputs = [new FakeElement(), new FakeElement()]
  inputs[0].setAttribute('aria-label', '인증 코드 첫 번째 자리')
  const first = createPinInput({ root: new FakeElement(), inputs, label: 'Code' })
  assert.equal(inputs[0].getAttribute('aria-label'), '인증 코드 첫 번째 자리')
  assert.equal(inputs[1].getAttribute('aria-label'), 'Code digit 2 of 2')
  first.disconnect(); first.disconnect()
  assert.ok(inputs.every(input => [...input.listeners.values()].every(listeners => listeners.size === 0)))
  assert.equal(inputs[0].getAttribute('aria-label'), '인증 코드 첫 번째 자리')
  assert.equal(inputs[1].getAttribute('aria-label'), null)
  const second = createPinInput({ root: new FakeElement(), inputs, label: 'New code' })
  assert.equal(inputs[1].getAttribute('aria-label'), 'New code digit 2 of 2')
  inputs[1].setAttribute('aria-label', '호출자가 변경한 이름'); second.disconnect()
  assert.ok(inputs.every(input => [...input.listeners.values()].every(listeners => listeners.size === 0)))
  assert.equal(inputs[1].getAttribute('aria-label'), '호출자가 변경한 이름')
})

test('DOM controlled PIN input keeps its active cell while values synchronize', () => {
  const inputs = Array.from({ length: 6 }, () => new FakeElement())
  let value = ''
  const pin = createPinInput({
    root: new FakeElement(),
    inputs,
    value,
    onValueChange: (next) => { value = next },
  })

  for (const character of '123456') {
    pin.handleEvent({ type: 'input', value: character })
    assert.equal(pin.getSnapshot().state.current, Math.min(value.length, 5))
    assert.equal(pin.syncControlledValue(value).ok, true)
  }

  assert.equal(value, '123456')
  assert.deepEqual(pin.getSnapshot().state.values, ['1', '2', '3', '4', '5', '6'])
  assert.equal(pin.getSnapshot().state.current, 5)
})

test('DOM scheduled focus is inert after disconnect', async () => {
  const inputs = [new FakeElement(), new FakeElement()]
  const pin = createPinInput({ root: new FakeElement(), inputs })
  pin.handleEvent('next')
  pin.disconnect()
  await Promise.resolve()
  assert.equal(inputs[1].focused, false)
  assert.equal(inputs.every((input) => [...input.listeners.values()].every((set) => set.size === 0)), true)
})

test('DOM extended facades reject mutations while read-only', () => {
  const selectRoot = new FakeElement(), popup = new FakeElement()
  const pinRoot = new FakeElement(), inputs = [new FakeElement(), new FakeElement()]
  const paginationRoot = new FakeElement()
  const select = createSelect({ root: selectRoot, trigger: new FakeElement(), popup, items: ['a', 'b'], defaultValue: 'a', readOnly: true })
  const pin = createPinInput({ root: pinRoot, inputs, defaultValue: '1', readOnly: true })
  const pagination = createPagination({ root: paginationRoot, total: 30, defaultItemsPerPage: 10, readOnly: true })
  try {
    for (const root of [selectRoot, pinRoot, paginationRoot]) assert.equal(root.getAttribute('aria-readonly'), null)
    assert.equal(popup.getAttribute('aria-readonly'), 'true')
    assert.ok(inputs.every(field => field.readOnly))
    assert.equal(select.handleEvent({ type: 'select', id: 'b' }), false)
    assert.deepEqual(select.getSnapshot().state.choice.selection.selected, ['a'])
    assert.equal(pin.handleEvent({ type: 'input', value: '2' }), false)
    assert.deepEqual(pin.getSnapshot().state.values, ['1', ''])
    assert.equal(pagination.handleEvent({ type: 'go-to-page', page: 2 }), false)
  } finally { select.disconnect(); pin.disconnect(); pagination.disconnect() }
})

class FakeElement {
  attributes = new Map()
  dataset = {}
  listeners = new Map()
  hidden = false
  disabled = false
  readOnly = false
  focused = false
  tabIndex = -1
  value = ''
  maxLength = -1
  inputMode = ''

  setAttribute(name, value) { this.attributes.set(name, String(value)) }
  getAttribute(name) { return this.attributes.get(name) ?? null }
  removeAttribute(name) { this.attributes.delete(name) }
  addEventListener(type, listener) { const listeners = this.listeners.get(type) ?? new Set(); listeners.add(listener); this.listeners.set(type, listeners) }
  removeEventListener(type, listener) { this.listeners.get(type)?.delete(listener) }
  emit(type, event) { for (const listener of this.listeners.get(type) ?? []) listener(event) }
  querySelectorAll() { return [] }
  querySelector() { return null }
  contains(target) { return target === this }
  focus() { this.focused = true }
}

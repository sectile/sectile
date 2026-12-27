import assert from 'node:assert/strict'
import test from 'node:test'
import { unwrap } from '@sectile/core/result'
import { createGrid } from '@sectile/core/grid'
import { createTree } from '@sectile/core/tree'
import { createTreeGridModel } from '@sectile/core/tree-grid'
import {
  createTreeGrid,
  tryCreateTreeGrid,
  createTreeGridController,
  toTreeGridEffect,
  toTreeGridEvent,
} from '../.verification-dist/tree-grid.js'

test('DOM tree-grid connection owns ARIA, edit rollback, and IME Enter commit', async () => {
  const root = new FakeElement()
  const values = new Map([['root-name', 'Root']])
  const events = []
  const connection = createTreeGrid({
    rows: modelRows(),
    root,
    defaultHighlightedValue: 'root-name',
    getCellValue: (id) => values.get(id) ?? '',
    setCellValue: (id, value) => values.set(id, value),
    onTransition: ({ event }) => events.push(event),
  })
  assert.equal(connection.model.tree.parentOf('child'), 'root')

  assert.equal(root.attributes.get('role'), 'treegrid')
  assert.equal(root.attributes.get('aria-rowcount'), '1', 'the row of a closed branch is not counted')
  connection.setGridAttributes({ label: 'Projects', headerRows: 1 })
  assert.equal(root.attributes.get('aria-label'), 'Projects')
  assert.equal(root.attributes.get('aria-rowcount'), '2')
  assert.equal(root.attributes.get('aria-colcount'), '2')
  const row = new FakeElement()
  connection.setRowAttributes(row, 'root')
  assert.equal(row.attributes.get('aria-expanded'), 'false')
  assert.equal(row.attributes.get('aria-rowindex'), '2')
  assert.equal(row.attributes.get('aria-level'), '1')
  const cell = new FakeElement()
  connection.setCellAttributes(cell, 'root-name')
  assert.equal(cell.attributes.get('aria-colindex'), '1')
  assert.equal(cell.tabIndex, 0)
  assert.equal(cell.attributes.get('aria-selected'), 'false')

  assert.equal(connection.handleKeyboardEvent(keyboardEvent('Enter')), true)
  const input = new FakeInput()
  connection.bindEditor(input, { id: 'root-name' })
  assert.equal(input.getAttribute('aria-label'), 'Edit root-name')
  input.setAttribute('aria-label', 'Edit project name')
  connection.bindEditor(input, { id: 'root-name' })
  assert.equal(input.getAttribute('aria-label'), 'Edit project name')
  assert.equal(input.listeners.get('input')?.size, 1)
  assert.equal(input.listeners.get('compositionstart')?.size, 1)
  assert.equal(input.listeners.get('compositionend')?.size, 1)
  input.emit('compositionstart')
  input.value = '한'
  connection.bindEditor(input, { id: 'root-name' })
  assert.equal(input.value, '한')
  assert.equal(input.listeners.get('input')?.size, 1)
  assert.equal(input.listeners.get('compositionstart')?.size, 1)
  assert.equal(input.listeners.get('compositionend')?.size, 1)
  input.value = '한글'
  input.emit('input')
  const composed = keyboardEvent('Enter', { isComposing: true })
  input.emit('keydown', composed)
  assert.equal(connection.handleKeyboardEvent(composed), false)
  input.emit('compositionend')
  await new Promise((resolve) => setTimeout(resolve, 5))

  assert.equal(values.get('root-name'), '한글')
  assert.equal(connection.getSnapshot().state.editMode, 'navigation')
  connection.handleKeyboardEvent(keyboardEvent('Enter'))
  const cancelledInput = new FakeInput()
  connection.bindEditor(cancelledInput, { id: 'root-name' })
  cancelledInput.value = 'discard me'
  cancelledInput.emit('input')
  connection.handleKeyboardEvent(keyboardEvent('Escape'))
  assert.equal(values.get('root-name'), '한글')
  assert.deepEqual(events, ['start-edit', 'commit-edit', 'start-edit', 'cancel-edit'])
  connection.disconnect()
  assert.equal(root.listeners.get('keydown')?.size ?? 0, 0)
  assert.equal(input.listeners.get('input')?.size ?? 0, 0)
  assert.equal(input.listeners.get('compositionstart')?.size ?? 0, 0)
  assert.equal(input.listeners.get('compositionend')?.size ?? 0, 0)
  assert.equal(cancelledInput.listeners.get('input')?.size ?? 0, 0)

  const invalid = tryCreateTreeGrid({
    rows: [{ id: 'child', parentID: 'missing', cells: ['child-name'] }],
    root: new FakeElement(),
    getCellValue: () => '',
    setCellValue: () => {},
  })
  assert.equal(invalid.ok, false)
  assert.equal(invalid.error.code, 'missing-parent')

  let renders = 0
  const controlled = createTreeGrid({
    rows: modelRows(),
    root: new FakeElement(),
    value: null,
    getCellValue: () => '',
    setCellValue: () => {},
    onUpdate: () => { renders += 1 },
  })
  const synchronized = unwrap(controlled.syncControlledValues({ value: 'root-name' }))
  assert.deepEqual(synchronized.state.selection.selected, ['root-name'])
  assert.equal(renders, 1)
})

test('DOM tree-grid releases editor listeners and pending composition work', async () => {
  let value = 'Root'
  const connection = createTreeGrid({
    rows: modelRows(), root: new FakeElement(), defaultHighlightedValue: 'root-name',
    getCellValue: () => value, setCellValue: (_id, next) => { value = next },
  })
  for (let cycle = 0; cycle < 12; cycle += 1) {
    const input = new FakeInput()
    connection.bindEditor(input, { id: 'root-name' })
    input.value = `Edit ${cycle}`; input.emit('input')
    assert.equal(value, `Edit ${cycle}`)
    connection.unbindEditor(input); connection.unbindEditor(input)
    for (const type of ['input', 'compositionstart', 'compositionend']) assert.equal(input.listeners.get(type)?.size ?? 0, 0)
    input.value = 'Detached'; input.emit('input')
    assert.equal(value, `Edit ${cycle}`, 'released input cannot change application values')
  }
  const input = new FakeInput()
  connection.bindEditor(input, { id: 'root-name' })
  connection.handleKeyboardEvent(keyboardEvent('Enter'))
  input.emit('compositionstart')
  input.emit('keydown', keyboardEvent('Enter', { isComposing: true }))
  input.emit('compositionend')
  connection.unbindEditor(input)
  await new Promise(resolve => setTimeout(resolve, 5))
  assert.equal(connection.getSnapshot().state.editMode, 'editing', 'removed editor cannot commit deferred composition')
  assert.equal(connection.handleKeyboardEvent(keyboardEvent('Escape')), true, 'released composition cannot block navigation')
  const replacement = new FakeInput()
  connection.bindEditor(input, { id: 'root-name' }); connection.bindEditor(replacement, { id: 'root-name' })
  connection.handleKeyboardEvent(keyboardEvent('Enter'))
  input.emit('compositionstart'); input.emit('keydown', keyboardEvent('Enter', { isComposing: true })); input.emit('compositionend')
  replacement.emit('compositionstart'); connection.unbindEditor(input)
  await new Promise(resolve => setTimeout(resolve, 5))
  assert.equal(connection.getSnapshot().state.editMode, 'editing', 'a previous editor cannot commit the replacement composition')
  replacement.emit('compositionend'); assert.equal(connection.handleKeyboardEvent(keyboardEvent('Escape')), true)
  connection.bindEditor(input, { id: 'root-name' })
  assert.equal(input.listeners.get('input')?.size, 1, 'released input can be bound again')
  connection.disconnect(); connection.disconnect()
  assert.equal(input.listeners.get('input')?.size ?? 0, 0)
})

test('DOM keys map onto tree-grid navigation and edit modes', () => {
  assert.equal(toTreeGridEvent({ key: 'ArrowDown' }), 'down')
  assert.equal(toTreeGridEvent({ key: 'ArrowRight', altKey: true }), 'expand')
  assert.equal(toTreeGridEvent({ key: 'ArrowLeft', altKey: true }), 'collapse')
  assert.equal(toTreeGridEvent({ key: ' ' }), 'select')
  assert.equal(toTreeGridEvent({ key: 'Enter' }), 'start-edit')
  assert.equal(toTreeGridEvent({ key: 'Enter' }, 'editing'), 'commit-edit')
  assert.equal(toTreeGridEvent({ key: 'Escape' }, 'editing'), 'cancel-edit')
  assert.equal(toTreeGridEvent({ key: 'Enter', isComposing: true }, 'editing'), null)
  assert.equal(toTreeGridEvent({ key: 'ArrowRight' }, 'editing'), null)
  assert.equal(toTreeGridEvent({ key: 'ArrowRight', ctrlKey: true }), null)
})

test('DOM Home and End map onto the row and grid edges of a tree grid and stay out of an edit', () => {
  assert.equal(toTreeGridEvent({ key: 'Home' }), 'row-start')
  assert.equal(toTreeGridEvent({ key: 'End' }), 'row-end')
  assert.equal(toTreeGridEvent({ key: 'Home', ctrlKey: true }), 'first')
  assert.equal(toTreeGridEvent({ key: 'End', metaKey: true }), 'last')
  assert.equal(toTreeGridEvent({ key: 'Home', altKey: true }), null)
  assert.equal(toTreeGridEvent({ key: 'Home', isComposing: true }), null)
  assert.equal(toTreeGridEvent({ key: 'Home' }, 'editing'), null)
  assert.equal(toTreeGridEvent({ key: 'End', ctrlKey: true }, 'editing'), null)
})

test('DOM tree-grid delegates disclosure, cell click, and double-click editing', () => {
  const root = new FakeElement()
  const connection = createTreeGrid({
    rows: modelRows(),
    root,
    defaultHighlightedValue: 'root-name',
    getCellValue: () => '',
    setCellValue: () => {},
  })
  const disclosure = new FakeElement()
  connection.setDisclosureAttributes(disclosure, 'root')
  const button = new FakeElement(); button.tagName = 'BUTTON'
  connection.setDisclosureAttributes(button, 'root')
  assert.equal(disclosure.attributes.get('aria-hidden'), 'true'); assert.equal(button.attributes.has('aria-hidden'), false)
  assert.equal(button.attributes.get('aria-expanded'), 'false')
  root.emit('click', { target: disclosure })
  assert.deepEqual(connection.getSnapshot().state.expansion.ids, ['root'])
  const cell = new FakeElement()
  connection.setCellAttributes(cell, 'child-name')
  root.emit('click', { target: cell, timeStamp: 100 })
  assert.deepEqual(connection.getSnapshot().state.selection.selected, ['child-name'])
  root.emit('click', { target: cell, timeStamp: 200 })
  assert.equal(connection.getSnapshot().state.editMode, 'editing')
})

test('DOM tree-grid commands project into focus and cell edit effects', () => {
  assert.deepEqual(toTreeGridEffect({ type: 'focus', id: 'a' }), {
    type: 'focus-element',
    id: 'a',
  })
  assert.deepEqual(toTreeGridEffect({ type: 'begin-edit', id: 'a' }), {
    type: 'begin-cell-edit',
    id: 'a',
  })
  assert.deepEqual(toTreeGridEffect({ type: 'commit-edit', id: 'a' }), {
    type: 'commit-cell-edit',
    id: 'a',
  })
  assert.deepEqual(toTreeGridEffect({ type: 'cancel-edit', id: 'a' }), {
    type: 'cancel-cell-edit',
    id: 'a',
  })
})

test('uncontrolled DOM tree-grid owns expansion, highlight, selection, and edit mode', () => {
  const controller = unwrap(createTreeGridController({
    model: model(),
    defaultHighlightedValue: 'root-name',
  }))
  const expanded = controller.handleKeyboardInput({ key: 'ArrowRight', altKey: true })
  assert.equal(expanded.ok, true)
  assert.deepEqual(expanded.snapshot.state.expansion.ids, ['root'])

  const moved = controller.handleKeyboardInput({ key: 'ArrowDown' })
  assert.equal(moved.ok, true)
  assert.equal(moved.snapshot.state.cursor.current, 'child-name')
  assert.deepEqual(moved.commands, [{ type: 'focus-element', id: 'child-name' }])

  const selected = controller.handleKeyboardInput({ key: ' ' })
  assert.equal(selected.ok, true)
  assert.deepEqual(selected.snapshot.state.selection.selected, ['child-name'])

  const editing = controller.handleKeyboardInput({ key: 'Enter' })
  assert.equal(editing.ok, true)
  assert.equal(editing.snapshot.state.editMode, 'editing')
  assert.deepEqual(editing.commands, [{ type: 'begin-cell-edit', id: 'child-name' }])
  const unsupported = controller.handleKeyboardInput({ key: 'ArrowRight' })
  assert.equal(unsupported.ok, false)
  assert.equal(unsupported.snapshot, editing.snapshot)

  const committed = controller.handleKeyboardInput({ key: 'Enter' })
  assert.equal(committed.ok, true)
  assert.equal(committed.snapshot.state.editMode, 'navigation')
  assert.deepEqual(committed.commands, [{ type: 'commit-cell-edit', id: 'child-name' }])
})

test('read-only DOM tree-grid keeps navigation and expansion while rejecting mutation', () => {
  const controller = unwrap(createTreeGridController({
    model: model(),
    readOnly: true,
    defaultHighlightedValue: 'root-name',
  }))
  const expanded = controller.handleKeyboardInput({ key: 'ArrowRight', altKey: true })
  assert.equal(expanded.ok, true)
  const moved = controller.handleKeyboardInput({ key: 'ArrowDown' })
  assert.equal(moved.ok, true)
  assert.equal(moved.snapshot.state.cursor.current, 'child-name')
  const selected = controller.handleKeyboardInput({ key: ' ' })
  assert.equal(selected.ok, false)
  assert.equal(selected.error.code, 'interaction-read-only')
  const editing = controller.handleKeyboardInput({ key: 'Enter' })
  assert.equal(editing.ok, false)
  assert.equal(editing.error.code, 'interaction-read-only')
})

test('controlled DOM tree-grid emits proposals until every controlled field is synchronized', () => {
  const expansions = []
  const highlights = []
  const values = []
  const editModes = []
  const controller = unwrap(createTreeGridController({
    model: model(),
    value: null,
    expandedValues: [],
    highlightedValue: 'root-name',
    editMode: 'navigation',
    onExpandedValuesChange(change) {
      expansions.push(change)
    },
    onHighlightedValueChange(change) {
      highlights.push(change)
    },
    onValueChange(change) {
      values.push(change)
    },
    onEditModeChange(change) {
      editModes.push(change)
    },
  }))

  const expanded = controller.handleKeyboardInput({ key: 'ArrowRight', altKey: true })
  assert.equal(expanded.ok, true)
  assert.deepEqual(expanded.snapshot.state.expansion.ids, [])
  assert.deepEqual(expansions, [{ value: ['root'], previousValue: [] }])
  unwrap(controller.syncControlledValues({
    value: null,
    expandedValues: ['root'],
    highlightedValue: 'root-name',
    editMode: 'navigation',
  }))

  const moved = controller.handleKeyboardInput({ key: 'ArrowDown' })
  assert.equal(moved.snapshot.state.cursor.current, 'root-name')
  assert.deepEqual(highlights, [{ value: 'child-name', previousValue: 'root-name' }])
  unwrap(controller.syncControlledValues({
    value: null,
    expandedValues: ['root'],
    highlightedValue: 'child-name',
    editMode: 'navigation',
  }))

  controller.handleKeyboardInput({ key: ' ' })
  assert.deepEqual(values, [{ value: 'child-name', previousValue: null }])
  controller.handleKeyboardInput({ key: 'Enter' })
  assert.deepEqual(editModes, [{ value: 'editing', previousValue: 'navigation' }])
})

test('DOM tree-grid: Escape restores the cell when a controlled edit mode or the initial state opened editing', () => {
  for (const opened of ['initial', 'controlled']) {
    const values = new Map([['root-name', 'Root']])
    const connection = createTreeGrid({
      rows: modelRows(),
      root: new FakeElement(),
      defaultHighlightedValue: 'root-name',
      editMode: opened === 'initial' ? 'editing' : 'navigation',
      getCellValue: (id) => values.get(id) ?? '',
      setCellValue: (id, value) => values.set(id, value),
    })
    if (opened === 'controlled') {
      assert.equal(connection.syncControlledValues({ editMode: 'editing' }).ok, true)
    }
    assert.equal(connection.getSnapshot().state.editMode, 'editing')
    const input = new FakeInput()
    connection.bindEditor(input, { id: 'root-name' })
    input.value = 'typed'
    input.emit('input')
    assert.equal(values.get('root-name'), 'typed')
    connection.handleKeyboardEvent(keyboardEvent('Escape'))
    assert.equal(values.get('root-name'), 'Root', `${opened}: Escape gives the value back`)
    // Back in navigation the baseline is gone, so a later Escape restores nothing.
    assert.equal(connection.syncControlledValues({ editMode: 'navigation' }).ok, true)
    values.set('root-name', 'kept')
    connection.handleKeyboardEvent(keyboardEvent('Escape'))
    assert.equal(values.get('root-name'), 'kept')
    connection.disconnect()
  }
})

function model() {
  const tree = createTree([
    { id: 'root', parentID: null },
    { id: 'child', parentID: 'root' },
  ])
  const grid = createGrid([
    ['root-name', 'root-value'],
    ['child-name', 'child-value'],
  ])
  return createTreeGridModel(tree, grid, ['root', 'child'])
}

function modelRows() {
  return [
    { id: 'root', parentID: null, cells: ['root-name', 'root-value'] },
    { id: 'child', parentID: 'root', cells: ['child-name', 'child-value'] },
  ]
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
  tabIndex = -1

  addEventListener(type, listener) {
    const listeners = this.listeners.get(type) ?? new Set()
    listeners.add(listener)
    this.listeners.set(type, listeners)
  }

  removeEventListener(type, listener) {
    this.listeners.get(type)?.delete(listener)
  }

  emit(type, event = {}) {
    for (const listener of this.listeners.get(type) ?? []) listener(event)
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

  querySelector() {
    return null
  }

  querySelectorAll() {
    return []
  }

  focus() {}
}

class FakeInput extends FakeElement {
  value = ''

  select() {}
}

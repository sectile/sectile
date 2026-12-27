import assert from 'node:assert/strict'
import test from 'node:test'
import { createCheckboxGroup } from '../.verification-dist/checkbox-group.js'
import { createToggleGroup } from '../.verification-dist/toggle-group.js'
import { createSelect } from '../.verification-dist/select.js'
import { createPagination } from '../.verification-dist/pagination.js'
import { createPinInput } from '../.verification-dist/pin-input.js'
import { createTagsInput } from '../.verification-dist/tags-input.js'
import { createEditable } from '../.verification-dist/editable.js'

test('terminal extended selection facades own conventional keyboard input', () => {
  const group = createCheckboxGroup({ items: ['a', 'b'], defaultValue: ['a'], defaultHighlightedValue: 'a' })
  group.handleKeyboardInput({ key: 'down' })
  group.handleKeyboardInput({ key: 'space' })
  assert.deepEqual(group.getSnapshot().state.selection.selected, ['a', 'b'])

  const select = createSelect({ items: ['a', 'b'], defaultValue: 'a' })
  assert.equal(select.handleKeyboardInput({ key: 'escape' }), false, 'a closed select leaves Escape to what is around it')
  select.handleKeyboardInput({ key: 'down' })
  assert.equal(select.getSnapshot().state.open, true)
  assert.equal(select.getSnapshot().state.choice.cursor.current, 'a', 'the key that opens the popup does not move')
  select.handleKeyboardInput({ key: 'down' })
  select.handleKeyboardInput({ key: 'enter' })
  assert.deepEqual(select.getSnapshot().state.choice.selection.selected, ['b'])
  assert.equal(select.getSnapshot().state.open, false)

  const pagination = createPagination({ total: 30, defaultItemsPerPage: 10, defaultPage: 1 })
  pagination.handleKeyboardInput({ key: 'right' })
  assert.equal(pagination.getSnapshot().state.page, 2)
  assert.deepEqual(pagination.getItemRange(), { start: 11, end: 20, total: 30 })
})

test('terminal select drains committed publication before rethrowing the first callback failure', () => {
  const trace = []
  const firstError = new Error('value callback failed')
  const select = createSelect({
    items: ['a', 'b'],
    defaultValue: 'a',
    defaultHighlightedValue: 'a',
    defaultOpen: true,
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
})

test('terminal toggle group uses Enter and Space as presses', () => {
  const single = createToggleGroup({ items: ['bold', 'italic'], defaultValue: ['bold'], defaultHighlightedValue: 'bold' })
  single.handleKeyboardInput({ key: 'enter' })
  assert.deepEqual(single.getSnapshot().state.selection.selected, [])

  const multiple = createToggleGroup({ items: ['bold', 'italic'], selectionMode: 'multiple', defaultHighlightedValue: 'bold' })
  multiple.handleKeyboardInput({ key: 'space' })
  multiple.handleKeyboardInput({ key: 'right' })
  multiple.handleKeyboardInput({ key: 'enter' })
  assert.deepEqual(multiple.getSnapshot().state.selection.selected, ['bold', 'italic'])
})

test('terminal pagination exposes edge and ellipsis projection without enumerating every page', () => {
  const pagination = createPagination({
    total: 1_000,
    defaultItemsPerPage: 10,
    defaultPage: 50,
    siblingCount: 1,
    showEdges: true,
  })
  assert.equal(pagination.getPageCount(), 100)
  assert.deepEqual(
    pagination.getItems().filter((item) => item.type !== 'control'),
    [
      { type: 'page', page: 1, selected: false },
      { type: 'ellipsis', side: 'start' },
      { type: 'page', page: 49, selected: false },
      { type: 'page', page: 50, selected: true },
      { type: 'page', page: 51, selected: false },
      { type: 'ellipsis', side: 'end' },
      { type: 'page', page: 100, selected: false },
    ],
  )
  pagination.handleKeyboardInput({ key: 'home' })
  assert.equal(pagination.getSnapshot().state.page, 1)
  pagination.handleKeyboardInput({ key: 'end' })
  assert.equal(pagination.getSnapshot().state.page, 100)
  pagination.handleEvent({ type: 'set-items-per-page', itemsPerPage: 25 })
  assert.deepEqual(pagination.getSnapshot().state, { page: 40, itemsPerPage: 25 })
  assert.equal(pagination.getPageCount(), 40)
})

test('terminal pagination walks the known pages of a list without a total', () => {
  const pages = []
  const pagination = createPagination({ total: null, pageCount: 3, firstPage: 2, page: 3, onPageChange: (page) => pages.push(page) })
  assert.equal(pagination.getPageCount(), 3)
  pagination.handleKeyboardInput({ key: 'right' })
  pagination.handleKeyboardInput({ key: 'end' })
  assert.deepEqual(pages, [], 'nothing is known after page 3, and the end is not')
  pagination.handleKeyboardInput({ key: 'left' })
  assert.deepEqual(pages, [2])
  assert.equal(pagination.getSnapshot().state.page, 3, 'the page belongs to its owner')
  assert.equal(pagination.syncControlledValues({ page: 2 }).ok, true)
  assert.deepEqual(pagination.getSnapshot().state, { page: 2, itemsPerPage: 10 })
})

test('terminal pagination tells an owner whose page lies past the end which one is shown', () => {
  const pages = []
  const pagination = createPagination({ total: 30, page: 1, onPageChange: (page) => pages.push(page) })
  assert.equal(pagination.syncControlledValues({ page: 9 }).ok, true)
  assert.deepEqual([pagination.getSnapshot().state.page, pages], [3, [3]])
  assert.equal(pagination.syncControlledValues({ page: 3 }).ok, true)
  assert.deepEqual(pages, [3])
})

test('terminal pin input takes keys and pasted codes, and corrects in the middle', () => {
  const completed = [], values = []
  const pin = createPinInput({
    length: 4, policies: { accept: (character) => /^\d$/.test(character) },
    onValueChange: (value) => values.push(value), onComplete: (value) => completed.push(value),
  })
  const read = () => { const { values: cells, current, inserting } = pin.getSnapshot().state; return [cells.join(''), current, inserting] }
  for (const text of ['1', '2', '3', '4']) assert.equal(pin.handleKeyboardInput({ key: text, text }), true)
  assert.deepEqual([read(), completed], [['1234', 3, false], ['1234']])
  assert.equal(pin.handleKeyboardInput({ key: 'x', text: 'x' }), false)
  pin.handleKeyboardInput({ key: 'left' }); pin.handleKeyboardInput({ key: 'left' })
  pin.handleKeyboardInput({ key: 'delete' })
  assert.deepEqual(read(), ['134', 1, true])
  assert.equal(pin.handleKeyboardInput({ key: 'left', altKey: true }), false)
  assert.equal(pin.handleKeyboardInput({ key: 'c', text: '9', ctrlKey: true }), false)
  assert.equal(pin.handleKeyboardInput({ key: 'enter' }), false)
  assert.equal(pin.handleKeyboardInput({ key: 'paste', text: ' 56 - 78\n' }), true)
  assert.deepEqual([read(), completed], [['5678', 3, false], ['1234', '5678']])
  pin.handleKeyboardInput({ key: 'backspace' })
  assert.deepEqual([read(), values.at(-1)], [['567', 3, false], '567'], 'behind the text there is nothing to insert before')
})

test('a terminal pin input whose owner answers later keeps the place of the person', () => {
  let held = '1234', updates = 0
  const completed = []
  const pin = createPinInput({
    length: 4, value: held, onValueChange: (value) => { held = value }, onComplete: (value) => completed.push(value),
    onUpdate: () => { updates += 1 },
  })
  const send = (input) => { pin.handleKeyboardInput(input); assert.equal(pin.syncControlledValues({ value: held }).ok, true) }
  for (const key of ['left', 'left', 'delete']) send({ key })
  assert.deepEqual([held, pin.getSnapshot().state.current], ['134', 1])
  send({ key: '2', text: '2' })
  assert.deepEqual([held, pin.getSnapshot().state.current, completed], ['1234', 2, ['1234']])
  assert.ok(updates > 0)
  assert.equal(pin.configure({ length: 3, readOnly: true }, { value: held }).ok, true)
  assert.deepEqual([held, pin.getSnapshot().state.values], ['123', ['1', '2', '3']], 'its owner hears of the code that fits')
  assert.equal(pin.handleKeyboardInput({ key: 'backspace' }), false)
  assert.equal(pin.handleKeyboardInput({ key: 'left' }), true)
  assert.equal(pin.configure({ length: 3 }).ok, false)
})

test('terminal tags input handles text, deletion, and completion', () => {
  const tags = createTagsInput({ defaultValue: ['dom'] })
  for (const text of ['t', 'u', 'i']) tags.handleKeyboardInput({ text })
  tags.handleKeyboardInput({ key: 'backspace' })
  assert.equal(tags.getSnapshot().state.draft, 'tu')
  tags.handleKeyboardInput({ text: 'i' })
  tags.handleKeyboardInput({ key: 'enter' })
  assert.deepEqual(tags.getSnapshot().state.tags, ['dom', 'tui'])
  tags.handleKeyboardInput({ key: 'backspace' })
  assert.deepEqual(tags.getSnapshot().state.tags, ['dom'])
  tags.handleKeyboardInput({ key: 'backspace' })
  assert.deepEqual(tags.getSnapshot().state.tags, [])
  assert.equal(tags.handleKeyboardInput({ key: 'backspace' }), false)
})

test('terminal extended facades keep navigation but reject read-only mutation', () => {
  const select = createSelect({ items: ['a', 'b'], defaultValue: 'a', readOnly: true })
  assert.equal(select.handleKeyboardInput({ key: 'down' }), true)
  assert.equal(select.handleKeyboardInput({ key: 'enter' }), false)
  assert.deepEqual(select.getSnapshot().state.choice.selection.selected, ['a'])

  const tags = createTagsInput({ defaultValue: ['dom'], readOnly: true })
  assert.equal(tags.handleKeyboardInput({ text: 'x' }), false)
  assert.deepEqual(tags.getSnapshot().state.tags, ['dom'])
})

test('terminal editable enters, edits, commits, and cancels with conventional keys', () => {
  const editable = createEditable({ defaultValue: 'Alpha' })
  editable.handleKeyboardInput({ key: 'enter' })
  for (const text of ['B', 'e', 't', 'a']) editable.handleKeyboardInput({ text })
  editable.handleKeyboardInput({ key: 'enter' })
  assert.equal(editable.getSnapshot().state.value, 'AlphaBeta')
  editable.handleKeyboardInput({ key: 'enter' })
  editable.handleKeyboardInput({ key: 'backspace' })
  assert.equal(editable.handleKeyboardInput({ key: 'escape' }), true)
  assert.equal(editable.getSnapshot().state.value, 'AlphaBeta')
  assert.equal(editable.handleKeyboardInput({ key: 'escape' }), false, 'without an edit the key is not its own')
})

test('terminal editable commits when a person leaves, unless the text is refused', () => {
  const values = []
  const editable = createEditable({
    value: 'Alpha', policies: { validate: (value) => value !== 'Alpha!' }, onValueChange: (value) => values.push(value),
  })
  assert.equal(editable.handleEvent('leave'), true)
  editable.handleKeyboardInput({ key: 'enter' })
  editable.handleKeyboardInput({ text: '!' })
  assert.equal(editable.canCommit(), false)
  assert.equal(editable.handleEvent('leave'), false)
  assert.equal(editable.getSnapshot().state.editing, true)
  editable.handleKeyboardInput({ text: '😀' })
  editable.handleKeyboardInput({ text: '👨‍👩‍👧' })
  editable.handleKeyboardInput({ key: 'backspace' })
  assert.equal(editable.getSnapshot().state.draft, 'Alpha!😀')
  assert.equal(editable.handleEvent('leave'), true)
  assert.deepEqual(values, ['Alpha!😀'])
  assert.deepEqual(editable.getSnapshot().state, { value: 'Alpha', draft: 'Alpha', editing: false }, 'the owner has the word')
  assert.equal(editable.configure({ readOnly: true }, { value: 'Beta' }).ok, true)
  assert.equal(editable.getSnapshot().state.value, 'Beta')
  assert.equal(editable.handleKeyboardInput({ key: 'enter' }), false)
})

test('terminal tags input deletes whole characters, then the tag that a person stands on', () => {
  const changes = []
  const tags = createTagsInput({ defaultValue: ['one', 'two', 'three'], onAnnounce: (change) => changes.push(change) })
  assert.equal(tags.handleKeyboardInput({ key: 'right' }), false, 'nothing follows the text')
  tags.handleKeyboardInput({ text: '한' })
  tags.handleKeyboardInput({ text: '👍🏽' })
  tags.handleKeyboardInput({ key: 'backspace' })
  assert.equal(tags.getSnapshot().state.draft, '한')
  tags.handleKeyboardInput({ key: 'left' })
  tags.handleKeyboardInput({ key: 'left' })
  tags.handleKeyboardInput({ key: 'backspace' })
  assert.deepEqual(tags.getSnapshot().state, { tags: ['one', 'three'], draft: '한', current: 1 })
  tags.handleKeyboardInput({ key: 'delete' })
  assert.deepEqual(tags.getSnapshot().state, { tags: ['one'], draft: '한', current: 0 })
  tags.handleKeyboardInput({ text: ',' })
  assert.deepEqual(tags.getSnapshot().state, { tags: ['one', '한'], draft: '', current: null })
  assert.equal(tags.handleKeyboardInput({ text: 'x', ctrlKey: true }), false)
  tags.handleEvent('clear')
  assert.deepEqual(changes, [
    { added: [], removed: ['two'], skipped: [] }, { added: [], removed: ['three'], skipped: [] },
    { added: ['한'], removed: [], skipped: [] }, { added: [], removed: ['one', '한'], skipped: [] },
  ])
})

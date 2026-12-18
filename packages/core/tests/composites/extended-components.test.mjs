import assert from 'node:assert/strict'
import test from 'node:test'
import { createSequence } from '../../.verification-dist/structures/sequence.js'
import { applyCheckboxGroupEvent, createCheckboxGroupState } from '../../.verification-dist/checkbox-group.js'
import { applyToggleGroupEvent, createToggleGroupState, tryCreateToggleGroupState } from '../../.verification-dist/toggle-group.js'
import { applySelectEvent, createSelectState, tryCreateSelectState } from '../../.verification-dist/select.js'
import { createTree } from '../../.verification-dist/structures/tree.js'
import { createCascadeListState, applyCascadeListEvent } from '../../.verification-dist/cascade-list.js'
import { createCascadeSelectState, applyCascadeSelectEvent } from '../../.verification-dist/cascade-select.js'
import {
  applyPaginationEvent,
  createPaginationModel,
  createPaginationState,
  getPaginationItemRange,
  getPaginationItems,
  getPaginationPageCount, tryCreatePaginationModel
} from '../../.verification-dist/pagination.js'
import { applyPinInputEvent, createPinInputState } from '../../.verification-dist/pin-input.js'
import { applyTagsInputEvent, createTagsInputState } from '../../.verification-dist/tags-input.js'
import { unwrap } from '../support.mjs'

const domain = createSequence(['a', 'b', 'c'])

test('checkbox group composes multiple selection without coupling focus and value', () => {
  const initial = createCheckboxGroupState(domain, { current: 'a', selected: ['a'] })
  const moved = unwrap(applyCheckboxGroupEvent(domain, initial, 'next'))
  assert.equal(moved.state.cursor.current, 'b')
  assert.deepEqual(moved.state.selection.selected, ['a'])
  const toggled = unwrap(applyCheckboxGroupEvent(domain, moved.state, 'toggle'))
  assert.deepEqual(toggled.state.selection.selected, ['a', 'b'])
})

test('toggle group supports deselectable single and independent multiple pressed values', () => {
  const single = createToggleGroupState(domain, { current: 'a', selected: ['a'] })
  const released = unwrap(applyToggleGroupEvent(domain, single, 'press'))
  assert.deepEqual(released.state.selection.selected, [])
  const fixed = unwrap(applyToggleGroupEvent(domain, single, 'press', { deselectable: false }))
  assert.deepEqual(fixed.state.selection.selected, ['a'])

  const multiple = createToggleGroupState(domain, { current: 'a', selected: ['a'] }, true)
  const moved = unwrap(applyToggleGroupEvent(domain, multiple, 'next', { multiple: true }))
  const pressed = unwrap(applyToggleGroupEvent(domain, moved.state, 'press', { multiple: true }))
  assert.deepEqual(pressed.state.selection.selected, ['a', 'b'])
  assert.equal(tryCreateToggleGroupState(domain, {}, 'yes').ok, false)
  assert.equal(applyToggleGroupEvent(domain, single, 'press', { multiple: 'yes' }).ok, false)
})

test('select keeps navigation open and closes only after selection', () => {
  const initial = createSelectState(domain, { value: 'a' })
  const moved = unwrap(applySelectEvent(domain, initial, 'next'))
  assert.equal(moved.state.open, true)
  assert.equal(moved.state.choice.cursor.current, 'b')
  const selected = unwrap(applySelectEvent(domain, moved.state, 'select'))
  assert.equal(selected.state.open, false)
  assert.deepEqual(selected.state.choice.selection.selected, ['b'])
  assert.deepEqual(selected.commands.at(-1), { type: 'close-popup' })
})

test('Select preserves independent null cursors through construction and popup transitions', () => {
  const items = createSequence([0, '0', 'last'])
  for (const value of [null, 0, '0', 'last']) {
    for (const input of [{}, { current: undefined }, { current: null }, { current: 0 }]) {
      const state = createSelectState(items, { value, ...input })
      assert.equal(state.choice.cursor.current, input.current === undefined ? value : input.current)
      assert.deepEqual(state.choice.selection.selected, value === null ? [] : [value])
    }
    let state = createSelectState(items, { value, current: null })
    for (const event of ['open', 'close', 'toggle']) {
      state = unwrap(applySelectEvent(items, state, event)).state
      assert.equal(state.choice.cursor.current, null)
      assert.deepEqual(state.choice.selection.selected, value === null ? [] : [value])
    }
    const moved = unwrap(applySelectEvent(items, state, 'next', { eligible: (id) => id !== 0 }))
    assert.equal(moved.state.choice.cursor.current, '0')
    assert.deepEqual(moved.state.choice.selection.selected, value === null ? [] : [value])
  }
  assert.equal(tryCreateSelectState(items, { value: 'missing', current: null }).ok, false)
  assert.equal(tryCreateSelectState(items, { value: 'last', current: 'missing' }).ok, false)
})

test('Cascade choices preserve null highlights while retaining selected paths and branch navigation', () => {
  const tree = createTree([{ id: 'root', parentID: null }, { id: 0, parentID: 'root' }, { id: '0', parentID: 'root' }])
  for (const [create, apply] of [[createCascadeListState, applyCascadeListEvent], [createCascadeSelectState, applyCascadeSelectEvent]]) {
    for (const value of [null, 0, '0']) {
      for (const input of [{}, { highlighted: undefined }, { highlighted: null }, { highlighted: 0 }]) {
        const state = create(tree, { value, ...input })
        assert.equal(state.value, value)
        assert.equal(state.highlighted, input.highlighted === undefined ? value : input.highlighted)
        assert.deepEqual(state.path, value === null ? [] : ['root'])
      }
    }
    const state = create(tree, { value: '0', highlighted: null })
    assert.equal(unwrap(apply(tree, state, 'right')).state.highlighted, null)
    assert.equal(unwrap(apply(tree, state, 'left')).state.highlighted, null)
    const moved = unwrap(apply(tree, state, 'next', { eligible: (id) => id !== 0 }))
    assert.equal(moved.state.highlighted, '0')
    assert.equal(moved.state.value, '0')
    const branch = unwrap(apply(tree, create(tree, { highlighted: 'root' }), 'right'))
    assert.equal(branch.state.highlighted, 0)
    assert.deepEqual(branch.state.path, ['root'])
    const chosen = unwrap(apply(tree, branch.state, 'select'))
    assert.equal(chosen.state.value, 0)
  }
})

test('pagination derives page count, bounded movement, and item ranges from totals', () => {
  const model = createPaginationModel({ total: 23, itemsPerPage: 10 })
  const initial = createPaginationState(model, 1)
  const moved = unwrap(applyPaginationEvent(model, initial, 'next-page'))
  assert.equal(moved.state.page, 2)
  const direct = unwrap(applyPaginationEvent(model, moved.state, { type: 'go-to-page', page: 3 }))
  assert.equal(direct.state.page, 3)
  assert.deepEqual(unwrap(getPaginationItemRange(model, direct.state)), { start: 21, end: 23, total: 23 })
  assert.equal(unwrap(applyPaginationEvent(model, direct.state, 'next-page')).state.page, 3)
  assert.equal(applyPaginationEvent(model, direct.state, { type: 'go-to-page', page: 4 }).ok, false)
})

test('pagination changes page size while preserving the first visible item', () => {
  const model = createPaginationModel({ total: 100, itemsPerPage: 10 })
  const initial = createPaginationState(model, 4)
  const larger = unwrap(applyPaginationEvent(model, initial, { type: 'set-items-per-page', itemsPerPage: 25 }))
  assert.deepEqual(larger.state, { page: 2, itemsPerPage: 25 })
  assert.deepEqual(larger.commands, [
    { type: 'items-per-page-changed', itemsPerPage: 25 },
    { type: 'page-changed', page: 2 },
  ])
  assert.equal(unwrap(getPaginationPageCount(model, larger.state)), 4)
  assert.deepEqual(unwrap(getPaginationItemRange(model, larger.state)), { start: 26, end: 50, total: 100 })

  const smaller = unwrap(applyPaginationEvent(model, larger.state, { type: 'set-items-per-page', itemsPerPage: 5 }))
  assert.deepEqual(smaller.state, { page: 6, itemsPerPage: 5 })
  assert.deepEqual(unwrap(getPaginationItemRange(model, smaller.state)), { start: 26, end: 30, total: 100 })
  assert.equal(applyPaginationEvent(model, smaller.state, { type: 'set-items-per-page', itemsPerPage: 0 }).ok, false)
})

test('pagination projects sibling windows, edges, ellipses, and controls', () => {
  const model = createPaginationModel({
    total: 250,
    itemsPerPage: 10,
    siblingCount: 1,
    showEdges: true,
  })
  const state = createPaginationState(model, 13)
  assert.deepEqual(unwrap(getPaginationItems(model, state)), [
    { type: 'control', control: 'first-page', targetPage: 1, disabled: false },
    { type: 'control', control: 'previous-page', targetPage: 12, disabled: false },
    { type: 'page', page: 1, selected: false },
    { type: 'ellipsis', side: 'start' },
    { type: 'page', page: 12, selected: false },
    { type: 'page', page: 13, selected: true },
    { type: 'page', page: 14, selected: false },
    { type: 'ellipsis', side: 'end' },
    { type: 'page', page: 25, selected: false },
    { type: 'control', control: 'next-page', targetPage: 14, disabled: false },
    { type: 'control', control: 'last-page', targetPage: 25, disabled: false },
  ])

  const windowed = createPaginationModel({
    total: 250,
    itemsPerPage: 10,
    siblingCount: 1,
    showControls: false,
  })
  assert.deepEqual(
    unwrap(getPaginationItems(windowed, createPaginationState(windowed, 13))),
    [
      { type: 'page', page: 12, selected: false },
      { type: 'page', page: 13, selected: true },
      { type: 'page', page: 14, selected: false },
    ],
  )
})

test('pagination handles empty collections and rejects unsafe projection inputs', () => {
  const empty = createPaginationModel({ total: 0 })
  const state = createPaginationState(empty)
  assert.equal(unwrap(getPaginationPageCount(empty, state)), 1)
  assert.deepEqual(unwrap(getPaginationItemRange(empty, state)), { start: 0, end: 0, total: 0 })
  assert.equal(tryCreatePaginationModel({ total: -1 }).ok, false)
  assert.equal(tryCreatePaginationModel({ total: 10, itemsPerPage: 0 }).ok, false)
  assert.equal(tryCreatePaginationModel({ total: 10, siblingCount: 1_001 }).ok, false)
})

test('pin input advances cells and emits completion', () => {
  let state = createPinInputState(4)
  for (const value of ['1', '2', '3', '4']) state = unwrap(applyPinInputEvent(4, state, { type: 'input', value }, { accept: (part) => /^\d$/.test(part) })).state
  assert.deepEqual(state.values, ['1', '2', '3', '4'])
  const rejected = applyPinInputEvent(4, state, { type: 'input', value: 'x' }, { accept: (part) => /^\d$/.test(part) })
  assert.equal(rejected.ok, false)
})
test('pin input paste fills from the current cell, or every cell, and rejects refused text whole', () => {
  const digits = { accept: (part) => /^\d$/.test(part) }
  const focused = unwrap(applyPinInputEvent(4, createPinInputState(4, '9'), { type: 'focus', index: 1 })).state
  const partial = unwrap(applyPinInputEvent(4, focused, { type: 'paste', value: ' 1 2\n' }, digits))
  assert.deepEqual(partial.state.values, ['9', '1', '2', '']); assert.equal(partial.state.current, 3)
  assert.deepEqual(partial.commands, [{ type: 'focus-cell', index: 3 }])
  const full = unwrap(applyPinInputEvent(4, partial.state, { type: 'paste', value: '4321' }, digits))
  assert.deepEqual(full.state.values, ['4', '3', '2', '1']); assert.equal(full.state.current, 3)
  assert.deepEqual(full.commands, [{ type: 'complete', value: '4321' }])
  const tail = unwrap(applyPinInputEvent(4, partial.state, { type: 'paste', value: '567' }, digits))
  assert.deepEqual(tail.state.values, ['9', '1', '2', '5'])
  for (const value of ['12a', ' ', '']) assert.equal(applyPinInputEvent(4, focused, { type: 'paste', value }, digits).error.code, 'pin-input-value-rejected')
  assert.equal(applyPinInputEvent(4, focused, { type: 'paste', value: 1 }).error.code, 'invalid-pin-input-event')
})

test('tags input add-all adds every accepted value in order and reports the skipped ones', () => {
  const initial = createTagsInputState(['dom'], 'draft')
  const update = unwrap(applyTagsInputEvent(initial, { type: 'add-all', values: [' vue ', 'dom', '', 'core', 'vue', 'terminal'] }, { maxTags: 3 }))
  assert.deepEqual(update.state.tags, ['dom', 'vue', 'core']); assert.equal(update.state.draft, '')
  assert.deepEqual(update.commands, [{ type: 'announce-tags', added: ['vue', 'core'], skipped: ['dom', '', 'vue', 'terminal'] }])
  const none = unwrap(applyTagsInputEvent(initial, { type: 'add-all', values: ['dom'] }))
  assert.equal(none.state, initial); assert.deepEqual(none.commands, [{ type: 'announce-tags', added: [], skipped: ['dom'] }])
  assert.equal(applyTagsInputEvent(initial, { type: 'add-all', values: 'dom' }).ok, false)
})
test('tags input normalizes additions, rejects duplicates, and preserves focus after removal', () => {
  const initial = createTagsInputState(['dom'], ' terminal ')
  const added = unwrap(applyTagsInputEvent(initial, { type: 'add' }))
  assert.deepEqual(added.state.tags, ['dom', 'terminal'])
  assert.equal(applyTagsInputEvent(added.state, { type: 'add', value: 'dom' }).ok, false)
  const focused = unwrap(applyTagsInputEvent(added.state, { type: 'focus-tag', index: 0 }))
  const removed = unwrap(applyTagsInputEvent(focused.state, 'remove-current'))
  assert.deepEqual(removed.state.tags, ['terminal'])
})
test('tags input removes the last tag from the text input and leaves the focus there', () => {
  const state = createTagsInputState(['dom', 'terminal'])
  const first = unwrap(applyTagsInputEvent(state, 'remove-last'))
  assert.deepEqual(first.state.tags, ['dom'])
  assert.equal(first.state.current, null)
  assert.deepEqual(first.commands, [{ type: 'announce-tag', action: 'removed', value: 'terminal' }])
  const second = unwrap(applyTagsInputEvent(first.state, 'remove-last'))
  assert.deepEqual(second.state.tags, [])
  const empty = applyTagsInputEvent(second.state, 'remove-last')
  assert.equal(empty.ok, false)
  assert.equal(empty.error.code, 'tags-input-index-outside-domain')
})

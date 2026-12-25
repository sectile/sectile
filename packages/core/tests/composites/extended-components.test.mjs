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
  getPaginationPageCount, holdPaginationState, movesPaginationPage, takePaginationValues, tryCreatePaginationModel, tryCreatePaginationState,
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
  const opened = unwrap(applySelectEvent(domain, initial, 'next'))
  assert.equal(opened.state.open, true)
  assert.equal(opened.state.choice.cursor.current, 'a')
  assert.deepEqual(opened.commands, [{ type: 'focus', id: 'a' }])
  const moved = unwrap(applySelectEvent(domain, opened.state, 'next'))
  assert.equal(moved.state.choice.cursor.current, 'b')
  const selected = unwrap(applySelectEvent(domain, moved.state, 'select'))
  assert.equal(selected.state.open, false)
  assert.deepEqual(selected.state.choice.selection.selected, ['b'])
  assert.deepEqual(selected.commands.at(-1), { type: 'close-popup' })
})

test('Select keeps a null cursor from construction and starts from the value when it opens', () => {
  const items = createSequence([0, '0', 'last'])
  for (const value of [null, 0, '0', 'last']) {
    for (const input of [{}, { current: undefined }, { current: null }, { current: 0 }]) {
      const state = createSelectState(items, { value, ...input })
      assert.equal(state.choice.cursor.current, input.current === undefined ? value : input.current)
      assert.deepEqual(state.choice.selection.selected, value === null ? [] : [value])
    }
    let state = createSelectState(items, { value, current: null })
    for (const [event, current] of [['open', value ?? 0], ['close', value], ['toggle', value ?? 0]]) {
      state = unwrap(applySelectEvent(items, state, event)).state
      assert.equal(state.choice.cursor.current, current)
      assert.deepEqual(state.choice.selection.selected, value === null ? [] : [value])
    }
    const given = createSelectState(items, { value, current: null, open: true })
    const moved = unwrap(applySelectEvent(items, given, 'next', { eligible: (id) => id !== 0 }))
    assert.equal(moved.state.choice.cursor.current, value === 'last' ? 'last' : '0')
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
        // The columns show the highlight, and the value when nothing is highlighted.
        assert.deepEqual(state.path, value === null && state.highlighted === null ? [] : ['root'])
      }
    }
    const state = create(tree, { value: '0', highlighted: null, open: true })
    for (const event of ['next', 'previous', 'right', 'left']) {
      const entered = unwrap(apply(tree, state, event))
      assert.equal(entered.state.highlighted, '0')
      assert.equal(entered.state.value, '0')
      assert.deepEqual(entered.commands, [{ type: 'focus', id: '0' }])
    }
    const moved = unwrap(apply(tree, state, 'next', { eligible: (id) => id !== '0' }))
    // A value that cannot be used is passed over inside the column that shows it.
    assert.equal(moved.state.highlighted, 0)
    assert.equal(moved.state.value, '0')
    const branch = unwrap(apply(tree, create(tree, { highlighted: 'root', open: true }), 'right'))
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

test('pagination of an unknown total offers the pages known so far and no last page', () => {
  const pages = (model, page) => unwrap(getPaginationItems(model, createPaginationState(model, page)))
    .filter((item) => item.type !== 'control').map((item) => item.type === 'page' ? item.page : item.side)
  const open = createPaginationModel({ total: null, pageCount: 9, siblingCount: 1, showEdges: true })
  assert.deepEqual(pages(open, 1), [1, 2, 3, 4, 5, 'end'])
  assert.deepEqual(pages(open, 8), [1, 'start', 7, 8, 9, 'end'])
  // The shown page counts as known, also before the list answered for it.
  assert.equal(unwrap(getPaginationPageCount(open, createPaginationState(open, 12))), 12)

  const items = unwrap(getPaginationItems(open, createPaginationState(open, 9)))
  assert.deepEqual(items.filter((item) => item.type === 'control').map((item) => [item.control, item.disabled]),
    [['first-page', false], ['previous-page', false], ['next-page', true]])
  assert.equal(applyPaginationEvent(open, createPaginationState(open, 2), 'last-page').error.code, 'pagination-end-unknown')
  assert.deepEqual(unwrap(getPaginationItemRange(open, createPaginationState(open, 3))), { start: 21, end: null, total: null })

  const ended = createPaginationModel({ total: null, pageCount: 9, ended: true, siblingCount: 1, showEdges: true })
  assert.deepEqual(pages(ended, 1), [1, 2, 3, 4, 5, 'end', 9])
  assert.equal(unwrap(applyPaginationEvent(ended, createPaginationState(ended, 2), 'last-page')).state.page, 9)
  assert.equal(applyPaginationEvent(ended, createPaginationState(ended, 2), { type: 'go-to-page', page: 10 }).ok, false)

  // A list may tell its total and still not lead to every page of it.
  const partial = createPaginationModel({ total: 95, itemsPerPage: 10, pageCount: 2, siblingCount: 1, showEdges: true })
  assert.deepEqual(pages(partial, 1), [1, 2, 'end'])
  assert.deepEqual(unwrap(getPaginationItemRange(partial, createPaginationState(partial, 1))), { start: 1, end: 10, total: 95 })
  assert.equal(applyPaginationEvent(partial, createPaginationState(partial, 1), 'last-page').error.code, 'pagination-end-unknown')
  assert.equal(tryCreatePaginationState(partial, 11).ok, false)
  assert.equal(tryCreatePaginationModel({ total: undefined }).ok, false)
  assert.equal(tryCreatePaginationModel({ total: null, pageCount: 0 }).error.code, 'invalid-pagination-pages')
})

test('pagination leaves out the pages that nothing leads back to', () => {
  const model = createPaginationModel({ total: null, pageCount: 8, firstPage: 5, siblingCount: 2, showEdges: true })
  const at = (page) => unwrap(getPaginationItems(model, createPaginationState(model, page)))
  assert.deepEqual(at(5).filter((item) => item.type !== 'control').map((item) => item.page ?? item.side), [1, 'start', 5, 6, 7, 'end'])
  assert.deepEqual(at(5).find((item) => item.control === 'previous-page'), { type: 'control', control: 'previous-page', targetPage: 5, disabled: true })
  assert.equal(at(5).find((item) => item.control === 'first-page').disabled, false)
  assert.equal(unwrap(applyPaginationEvent(model, createPaginationState(model, 5), 'previous-page')).state.page, 5)
  assert.equal(unwrap(applyPaginationEvent(model, createPaginationState(model, 6), 'previous-page')).state.page, 5)

  // Page 1 does not lead to pages 2 to 4 either.
  const shown = (page, itemsPerPage) => unwrap(getPaginationItems(model, createPaginationState(model, page, itemsPerPage)))
    .flatMap((item) => item.type === 'page' ? [item.page] : item.type === 'ellipsis' ? [item.side] : item.disabled ? [] : [item.control])
  assert.deepEqual(shown(1), [1, 'start', 5, 6, 7, 'end'])
  assert.equal(unwrap(applyPaginationEvent(model, createPaginationState(model, 1), 'next-page')).state.page, 1)
  assert.equal(applyPaginationEvent(model, createPaginationState(model, 1), { type: 'go-to-page', page: 3 }).error.code, 'pagination-page-unreachable')
  assert.equal(unwrap(applyPaginationEvent(model, createPaginationState(model, 1), { type: 'go-to-page', page: 5 })).state.page, 5)
  // Items 41 and on can be reached, which are pages 3 and on of 20 items.
  assert.deepEqual(shown(4, 20), ['first-page', 'previous-page', 1, 'start', 3, 4, 'end'])
  assert.equal(unwrap(applyPaginationEvent(model, createPaginationState(model, 3, 20), 'previous-page')).state.page, 3)
})

test('a page past the end gives way to the last one, whoever owns it', () => {
  const model = createPaginationModel({ total: 100, itemsPerPage: 10 })
  const state = createPaginationState(model, 10)
  assert.deepEqual(unwrap(takePaginationValues(model, state, { page: 10, itemsPerPage: 25 })), { page: 4, itemsPerPage: 25 })
  assert.deepEqual(unwrap(takePaginationValues(model, state, { page: 99 })), { page: 10, itemsPerPage: 10 })
  for (const page of [0, -1, 1.5, NaN]) assert.equal(takePaginationValues(model, state, { page }).ok, false)
  // An event that changes nothing leaves the state as it is.
  assert.equal(unwrap(applyPaginationEvent(model, state, 'next-page')).state, state)
  assert.equal(applyPaginationEvent(model, state, { type: 'set-items-per-page', itemsPerPage: 2.5 }).error.code, 'invalid-items-per-page')
})

test('pagination leaves a held value to its owner and moves the other one', () => {
  const model = createPaginationModel({ total: 100, itemsPerPage: 10 })
  const previous = createPaginationState(model, 4)
  const resized = { previous, proposed: unwrap(applyPaginationEvent(model, previous, { type: 'set-items-per-page', itemsPerPage: 25 })).state }
  const at = (result) => { const { page, itemsPerPage } = unwrap(result); return [page, itemsPerPage] }
  const hold = (page, itemsPerPage) => holdPaginationState(model, resized, { page, itemsPerPage })

  assert.deepEqual(at(hold(false, false)), [2, 25])
  assert.deepEqual(at(hold(true, true)), [4, 10])
  // The page meant for 25 items waits for the owner of the size, and keeps item 31 in view once that takes it.
  assert.equal(movesPaginationPage(resized, { page: false, itemsPerPage: true }), false)
  assert.deepEqual(at(hold(false, true)), [4, 10])
  assert.deepEqual(at(takePaginationValues(model, previous, { itemsPerPage: 25 })), [2, 25])
  // The owner of the page is told at once. Until it answers, its page is shown at the new size as far as that has it.
  assert.equal(movesPaginationPage(resized, { page: true, itemsPerPage: false }), true)
  assert.deepEqual(at(hold(true, false)), [4, 25])
  assert.deepEqual(at(takePaginationValues(model, unwrap(hold(true, false)), { page: 2 })), [2, 25])
  assert.deepEqual(at(holdPaginationState(model, { previous: createPaginationState(model, 9), proposed: { page: 3, itemsPerPage: 40 } }, { page: true, itemsPerPage: false })), [3, 40])

  assert.equal(movesPaginationPage({ previous, proposed: { page: 5, itemsPerPage: 10 } }, { page: false, itemsPerPage: true }), true)
  assert.equal(movesPaginationPage({ previous, proposed: previous }, { page: true, itemsPerPage: true }), false)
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

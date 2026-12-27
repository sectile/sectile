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

  const multiple = createToggleGroupState(domain, { current: 'a', selected: ['a'] }, 'multiple')
  const moved = unwrap(applyToggleGroupEvent(domain, multiple, 'next', { selectionMode: 'multiple' }))
  const pressed = unwrap(applyToggleGroupEvent(domain, moved.state, 'press', { selectionMode: 'multiple' }))
  assert.deepEqual(pressed.state.selection.selected, ['a', 'b'])
  assert.equal(tryCreateToggleGroupState(domain, {}, 'several').error.code, 'invalid-selection-mode')
  assert.equal(applyToggleGroupEvent(domain, single, 'press', { selectionMode: 'several' }).error.code, 'invalid-selection-mode')
})

test('a toggle group presses by its selection mode in every state, and a move presses nothing', () => {
  const items = ['a', 'b', 'c'], events = ['next', 'previous', 'first', 'last', 'press', ...items.flatMap(id => [{ type: 'focus', id }, { type: 'press', id }])]
  const subsets = items.reduce((sets, id) => [...sets, ...sets.map(set => [...set, id])], [[]])
  let presses = 0
  for (const selectionMode of [undefined, 'single', 'multiple']) for (const deselectable of [undefined, true, false]) {
    for (const disabled of subsets) for (const selected of subsets) for (const current of [null, ...items]) for (const event of events) {
      if (selectionMode !== 'multiple' && selected.length > 1) continue
      const policies = { eligible: id => !disabled.includes(id), ...(selectionMode === undefined ? {} : { selectionMode }), ...(deselectable === undefined ? {} : { deselectable }) }
      const state = createToggleGroupState(domain, { current, selected }, selectionMode)
      const result = applyToggleGroupEvent(domain, state, event, policies), where = JSON.stringify({ selectionMode, deselectable, disabled, selected, current, event })
      const pressed = event === 'press' ? current : event.type === 'press' ? event.id : null
      if (pressed === null || disabled.includes(pressed)) {
        if (result.ok) assert.deepEqual(result.value.state.selection.selected, selected, where)
        continue
      }
      presses += 1
      const held = selected.includes(pressed)
      const expected = held
        ? deselectable === false && (selectionMode !== 'multiple' || selected.length === 1) ? selected : selected.filter(id => id !== pressed)
        : selectionMode === 'multiple' ? items.filter(id => id === pressed || selected.includes(id)) : [pressed]
      assert.deepEqual([unwrap(result).state.selection.selected, unwrap(result).state.cursor.current], [expected, pressed], where)
    }
  }
  assert.ok(presses > 1000, `${presses} presses`)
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

test('every window of pages is as wide as it says, holds the page and hides nothing without an ellipsis', () => {
  for (const showEdges of [false, true]) for (let pages = 1; pages <= 14; pages += 1) for (let siblings = 0; siblings <= 3; siblings += 1) {
    const model = createPaginationModel({ total: pages, itemsPerPage: 1, siblingCount: siblings, showEdges, showControls: false })
    for (let page = 1; page <= pages; page += 1) {
      const items = unwrap(getPaginationItems(model, createPaginationState(model, page)))
      const where = JSON.stringify({ showEdges, pages, siblings, page, items: items.map((item) => item.page ?? '..') })
      const shown = items.filter(({ type }) => type === 'page').map((item) => item.page)
      assert.deepEqual(items.filter(({ selected }) => selected === true).map((item) => item.page), [page], where)
      assert.equal(items.length, Math.min(siblings * 2 + (showEdges ? 5 : 1), pages), where)
      for (let near = Math.max(1, page - siblings); near <= Math.min(pages, page + siblings); near += 1) assert.ok(shown.includes(near), where)
      if (showEdges) assert.deepEqual([shown[0], shown.at(-1)], [1, pages], where)
      for (const [index, item] of items.entries()) {
        const before = items[index - 1], after = items[index + 1]
        if (item.type === 'ellipsis') assert.ok(after.page - before.page > 2, `it stands for more than one page: ${where}`)
        else if (before?.type === 'page') assert.equal(item.page, before.page + 1, where)
      }
    }
  }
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

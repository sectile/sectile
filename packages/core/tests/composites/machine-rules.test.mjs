/*
 * Rules that hold in every machine with a cursor. They are sentences about what a person may see happen and say
 * nothing of how a machine gets there, so a machine and its reference model cannot agree on a mistake here.
 * A new machine joins with a row in MACHINES.
 */
import assert from 'node:assert/strict'
import test from 'node:test'
import { applyAccordionEvent, createAccordionState } from '../../.verification-dist/accordion.js'
import { applyCarouselEvent, createCarouselState } from '../../.verification-dist/carousel.js'
import { applyCascadeListEvent, createCascadeListState } from '../../.verification-dist/cascade-list.js'
import { applyComboboxEvent, createComboboxItems, createComboboxState } from '../../.verification-dist/combobox.js'
import { applyLinearChoiceEvent } from '../../.verification-dist/internal/composites/linear-choice.composite.js'
import { applyGridEvent, createGridState } from '../../.verification-dist/grid-control.js'
import { applyListboxEvent, createListboxState } from '../../.verification-dist/listbox.js'
import { applyMenuEvent, createMenuState } from '../../.verification-dist/menu.js'
import { applyRadioGroupEvent, createRadioGroupState } from '../../.verification-dist/radio-group.js'
import { applySelectEvent, createSelectState } from '../../.verification-dist/select.js'
import { createGrid } from '../../.verification-dist/structures/grid.js'
import { createSequence } from '../../.verification-dist/structures/sequence.js'
import { createTree } from '../../.verification-dist/structures/tree.js'
import { applyTabsEvent, createTabsState } from '../../.verification-dist/tabs.js'
import { applyToolbarEvent, createToolbarState } from '../../.verification-dist/toolbar.js'
import { applyTreeGridEvent, createTreeGridModelFromRows, createTreeGridState } from '../../.verification-dist/tree-grid.js'
import { applyTreeSelectEvent, createTreeSelectState } from '../../.verification-dist/tree-select.js'
import { applyTreeViewEvent, createTreeViewState } from '../../.verification-dist/tree-view.js'
import { createFeedState, applyFeedEvent } from '../../.verification-dist/feed.js'

const LINE = ['a', 'b', 'c', 'd']
const LEVELS = [
  { id: 'a', parentID: null }, { id: 'b', parentID: null }, { id: 'c', parentID: 'b' },
  { id: 'd', parentID: 'c' }, { id: 'e', parentID: 'b' }, { id: 'f', parentID: null },
]
const line = createSequence(LINE), tree = createTree(LEVELS)
const candidates = createComboboxItems(LINE.map((id) => ({ id, label: id })))
const cells = createGrid([['a', 'b', 'c'], ['d', null, 'e']])
const cellRows = createTreeGridModelFromRows([
  { id: 'r1', parentID: null, cells: ['a', 'b'] }, { id: 'r2', parentID: 'r1', cells: ['c', 'd'] }, { id: 'r3', parentID: null, cells: ['e', 'f'] },
])
const each = (ids, ...types) => ids.flatMap((id) => types.map((type) => ({ type, id })))
const MOVES = ['next', 'previous', 'first', 'last']
const CELL_EVENTS = [
  'left', 'right', 'up', 'down', 'row-start', 'row-end', 'first', 'last', 'select', 'start-edit', 'commit-edit', 'cancel-edit', 'leave',
]
const current = (state) => state.cursor.current
const selected = (state) => state.selection.selected
const withCursor = (state, id) => ({ ...state, cursor: { current: id } })
const withSelected = (state, ids) => ({ ...state, selection: { ...state.selection, selected: ids, size: ids.length } })
const choice = { cursor: current, chosen: selected, withCursor, withSelected }

/**
 * `domain` is what `apply` works on, `cursor` and `chosen` read a state, and `withCursor` and `withSelected` write one
 * that Core did not make. `policies` are the ones that every run takes, `variants` one run each.
 */
const MACHINES = {
  listbox: {
    ...choice, domain: line, ids: LINE, apply: applyListboxEvent,
    events: [...MOVES, 'toggle', 'activate', 'clear', 'leave', ...each(LINE, 'focus', 'toggle', 'activate')],
    starts: [createListboxState(line), createListboxState(line, { current: 'c', selected: ['a', 'c'] }, 'multiple')],
    variants: [
      { selectionMode: 'multiple' }, { selectionMode: 'multiple', selectionFollowsFocus: true, boundary: 'wrap' },
      { selectionMode: 'multiple', selectOnActivate: false, deselectable: false },
    ],
  },
  'listbox of one': {
    ...choice, domain: line, ids: LINE, apply: applyListboxEvent,
    events: [...MOVES, 'toggle', 'activate', 'clear', 'leave', ...each(LINE, 'focus', 'toggle', 'activate')],
    starts: [createListboxState(line), createListboxState(line, { current: 'c', selected: ['a'] })],
    variants: [{}, { selectionFollowsFocus: true }, { deselectable: true, boundary: 'wrap' }],
  },
  select: {
    domain: line, ids: LINE, apply: applySelectEvent, cursor: ({ choice }) => current(choice), chosen: ({ choice }) => selected(choice),
    withCursor: (state, id) => ({ ...state, choice: withCursor(state.choice, id) }),
    withSelected: (state, ids) => ({ ...state, choice: withSelected(state.choice, ids) }),
    events: ['open', 'close', 'toggle', ...MOVES, 'select', 'activate', ...each(LINE, 'focus', 'select')],
    starts: [createSelectState(line), createSelectState(line, { value: 'c', open: true })], variants: [{}, { boundary: 'wrap' }],
  },
  toolbar: {
    domain: line, ids: LINE, apply: applyToolbarEvent, cursor: current, chosen: () => [], withCursor,
    events: [...MOVES, 'invoke', ...each(LINE, 'focus', 'invoke')],
    starts: [createToolbarState(line), createToolbarState(line, { current: 'b' })], variants: [{}, { boundary: 'wrap' }],
  },
  tabs: {
    ...choice, domain: line, ids: LINE, apply: applyTabsEvent,
    events: [...MOVES, 'select', 'activate', 'leave', ...each(LINE, 'focus', 'select', 'activate')],
    starts: [createTabsState(line), createTabsState(line, { current: 'b', selected: ['b'] })],
    variants: [{}, { activation: 'automatic', boundary: 'stop' }],
  },
  'linear choice': {
    ...choice, domain: line, ids: LINE, apply: applyLinearChoiceEvent,
    events: [...MOVES, 'select', 'activate', 'leave', ...each(LINE, 'focus', 'select', 'activate')],
    starts: [createTabsState(line), createTabsState(line, { current: 'b', selected: ['b'] })],
    variants: [{}, { selectionFollowsFocus: true, boundary: 'wrap' }],
  },
  'radio group': {
    ...choice, domain: line, ids: LINE, apply: applyRadioGroupEvent,
    events: [...MOVES, 'select', 'leave', ...each(LINE, 'focus', 'select')],
    starts: [createRadioGroupState(line), createRadioGroupState(line, { current: 'b', selected: ['b'] })], variants: [{}],
  },
  accordion: {
    ...choice, domain: line, ids: LINE, apply: applyAccordionEvent,
    events: [...MOVES, 'toggle', ...each(LINE, 'focus', 'toggle')],
    starts: [createAccordionState(line, {}, 'multiple'), createAccordionState(line, { current: 'b', selected: ['a', 'b'] }, 'multiple')],
    variants: [{ expansion: 'multiple' }, { expansion: 'multiple', collapsible: false, boundary: 'wrap' }],
  },
  carousel: {
    domain: line, ids: LINE, apply: applyCarouselEvent, cursor: current, chosen: () => [], withCursor,
    events: [...MOVES, 'toggle-pause', ...each(LINE, 'focus')], starts: [createCarouselState(line)],
    variants: [{}, { wrap: false }], everyItemIsUsable: true,
  },
  feed: {
    domain: line, ids: LINE, apply: applyFeedEvent, cursor: current, chosen: () => [], withCursor,
    events: ['next', 'previous', 'first', 'last', ...each(LINE, 'focus')], starts: [createFeedState(line)],
    variants: [{}], everyItemIsUsable: true,
  },
  tree: {
    ...choice, domain: tree, ids: LEVELS.map(({ id }) => id), apply: applyTreeViewEvent,
    chosen: (state) => [...selected(state), ...state.expansion.ids],
    events: [
      ...MOVES, 'right', 'left', 'toggle-select', ...each(LEVELS.map(({ id }) => id), 'focus', 'toggle-select'),
      ...LEVELS.flatMap(({ id }) => [{ type: 'set-expanded', id, open: true }, { type: 'set-expanded', id, open: false }]),
    ],
    starts: [createTreeViewState(tree), createTreeViewState(tree, { expanded: ['b', 'c'], current: 'd', selected: ['e'] })],
    variants: [{}],
  },
  'tree select': {
    domain: tree, ids: LEVELS.map(({ id }) => id), apply: applyTreeSelectEvent,
    cursor: (state) => state.view.cursor.current, chosen: selected,
    events: ['open', 'close', 'toggle', ...MOVES, 'right', 'left', 'select', 'clear', ...each(LEVELS.map(({ id }) => id), 'select')],
    starts: [createTreeSelectState(tree), createTreeSelectState(tree, { open: true, selected: ['d'] })],
    // A person may look at a branch that nobody can choose.
    variants: [{}], cursorMayRestOnDisabled: true, onlyOwnStates: true,
  },
  'cascade list': {
    domain: tree, ids: LEVELS.map(({ id }) => id), apply: applyCascadeListEvent,
    cursor: (state) => state.highlighted, chosen: ({ value }) => value === null ? [] : [value],
    withCursor: (state, id) => ({ ...state, highlighted: id }), withSelected: (state, [value]) => ({ ...state, value }),
    events: [...MOVES, 'right', 'left', 'select', ...each(LEVELS.map(({ id }) => id), 'focus', 'select')],
    starts: [createCascadeListState(tree), createCascadeListState(tree, { value: 'd' })], variants: [{}],
  },
  combobox: {
    domain: candidates, ids: LINE, apply: applyComboboxEvent, cursor: current, chosen: ({ value }) => value === null ? [] : [value],
    withCursor: (state, id) => ({ ...state, popupOpen: true, cursor: { current: id } }),
    events: ['open', 'close', 'toggle', 'next', 'previous', 'accept', 'clear', ...each(LINE, 'accept')],
    starts: [createComboboxState(candidates), createComboboxState(candidates, { value: 'c' })], variants: [{}, { boundary: 'wrap' }],
  },
  grid: {
    ...choice, domain: cells, ids: ['a', 'b', 'c', 'd', 'e'], apply: applyGridEvent,
    events: [...CELL_EVENTS, ...each(['a', 'b', 'c', 'd', 'e'], 'focus', 'select', 'start-edit')],
    starts: [createGridState(cells), createGridState(cells, { current: 'a', editMode: 'editing' })],
    variants: [{}, { boundary: 'wrap-axis' }, { editLeave: 'keep' }],
  },
  'tree grid': {
    ...choice, domain: cellRows, ids: ['a', 'b', 'c', 'd', 'e', 'f'], apply: applyTreeGridEvent,
    events: [
      ...CELL_EVENTS, 'expand', 'collapse', ...each(['a', 'b', 'c', 'd', 'e', 'f'], 'focus', 'select', 'start-edit'),
      ...['r1', 'r2'].flatMap((id) => [{ type: 'set-expanded', id, open: true }, { type: 'set-expanded', id, open: false }]),
    ],
    starts: [createTreeGridState(cellRows), createTreeGridState(cellRows, { expanded: ['r1'], current: 'c', editMode: 'editing' })],
    variants: [{}, { editLeave: 'cancel' }],
  },
  menu: {
    domain: tree, ids: LEVELS.map(({ id }) => id), apply: applyMenuEvent, cursor: current, chosen: (state) => state.openPath, withCursor,
    events: [
      'open-popup', 'close-popup', ...MOVES, 'next-root', 'previous-root', 'open-submenu', 'close-submenu', 'invoke', 'escape',
      ...each(LEVELS.map(({ id }) => id), 'focus'),
    ],
    starts: [createMenuState(tree), createMenuState(tree, true), createMenuState(tree, true, 'd', ['b', 'c'])],
    // A person reaches a disabled item of a menu, reads it and gets nothing from it.
    variants: [{}, { persistent: true }], cursorMayRestOnDisabled: true, disabled: true,
  },
}

const usabilityOf = (machine, unusable) => machine.everyItemIsUsable || unusable === null ? {}
  : machine.disabled ? { disabled: (id) => id === unusable }
    : { eligible: (id) => id !== unusable }

/** Every transition from the states that the starts lead to. Another item may have been unusable on the way. */
function* transitions(machine, variant) {
  const seen = new Set(), queue = []
  const meet = (state) => {
    const key = JSON.stringify([machine.cursor(state), machine.chosen(state), state.path, state.expansion?.ids, state.open, state.popupOpen, state.editMode, state.paused])
    if (seen.has(key)) return
    seen.add(key)
    queue.push(state)
  }
  if (variant.persistent) meet(createMenuState(tree, true, 'a'))
  else for (const start of machine.starts) meet(start)
  for (let at = 0; at < queue.length && at < 400; at += 1) {
    const state = queue[at]
    for (const unusable of [null, 'b', 'c']) {
      const policies = { ...variant, ...usabilityOf(machine, unusable) }
      for (const event of machine.events) {
        const result = machine.apply(machine.domain, state, event, policies)
        yield { state, event, policies, unusable, result }
        if (result.ok) meet(result.value.state)
      }
    }
  }
}

for (const [name, machine] of Object.entries(MACHINES)) {
  test(`${name}: nothing happens to a disabled item, whatever a person does`, () => {
    let refused = 0, steps = 0
    for (const variant of machine.variants) {
      for (const { state, event, unusable, result } of transitions(machine, variant)) {
        steps += 1
        const where = JSON.stringify({ event, unusable, cursor: machine.cursor(state), chosen: machine.chosen(state), variant })
        if (!result.ok) {
          assert.equal(result.error.class, 'transition-rejection', where)
          if (event.id === unusable) refused += 1
          continue
        }
        if (unusable === null || machine.everyItemIsUsable) continue
        const { state: after, commands } = result.value
        assert.ok(machine.chosen(state).includes(unusable) || !machine.chosen(after).includes(unusable), `chosen or opened: ${where}`)
        // A closed select rests on its value, whether or not a person could choose it again.
        const rests = name === 'select' && !after.open
        if (!machine.cursorMayRestOnDisabled && !rests && machine.cursor(after) !== machine.cursor(state)) {
          assert.notEqual(machine.cursor(after), unusable, `reached: ${where}`)
        }
        for (const { type, id } of commands) {
          // An edit that runs in a cell ends there, also when the cell was disabled meanwhile.
          if (type === 'commit-edit' || type === 'cancel-edit') continue
          if (type === 'focus' && (machine.cursorMayRestOnDisabled || machine.cursor(state) === id)) continue
          assert.notEqual(id, unusable, `${type}: ${where}`)
        }
        if (event.id === unusable && !(machine.cursorMayRestOnDisabled && event.type === 'focus')) {
          // `set-expanded` of a tree grid names a row, and only cells are disabled there.
          assert.fail(`an event that names it was taken: ${where}`)
        }
      }
    }
    assert.ok(steps > 100)
    if (!machine.everyItemIsUsable && !machine.disabled) assert.ok(refused > 0)
  })

  test(`${name}: the cursor and the choice stay within the items, and a refusal names what was asked`, () => {
    for (const variant of machine.variants) {
      for (const { state, event, policies, result } of transitions(machine, variant)) {
        if (!result.ok) continue
        const { state: after } = result.value, cursor = machine.cursor(after)
        assert.ok(cursor === null || machine.ids.includes(cursor))
        assert.deepEqual(machine.chosen(after).filter((id) => !machine.ids.includes(id) && !id.startsWith('r')), [])
        assert.equal(Object.isFrozen(after), true)
        // The same step from an equal state that Core did not make gives the same.
        if (machine.onlyOwnStates || typeof event !== 'string') continue
        const copy = machine.apply(machine.domain, { ...state }, event, policies)
        assert.equal(copy.ok, true, JSON.stringify({ event, error: copy.error?.code }))
        assert.deepEqual([machine.cursor(copy.value.state), machine.chosen(copy.value.state)], [cursor, machine.chosen(after)])
      }
    }
  })

  test(`${name}: an event that is none, and a state that fits no item, are refused`, () => {
    const [state] = machine.starts, [variant] = machine.variants
    for (const event of [null, undefined, 1, '', 'bogus', [], {}, { type: 'bogus' }, { type: 'bogus', id: 'a' }, { type: 'focus' }, { type: 'focus', id: 'missing' }, { type: 'focus', id: null }]) {
      const result = machine.apply(machine.domain, state, event, variant)
      assert.equal(result.ok, false, JSON.stringify(event))
      assert.equal(result.error.class, 'transition-rejection', JSON.stringify(event))
    }
    const foreign = [
      ...(machine.withCursor === undefined ? [] : [machine.withCursor(machine.starts.at(-1), 'missing')]),
      ...(machine.withSelected === undefined ? [] : [machine.withSelected(machine.starts.at(-1), ['missing'])]),
      ...(machine.onlyOwnStates ? [{ ...state }] : []),
    ]
    assert.ok(foreign.length > 0)
    for (const given of foreign) for (const event of machine.events.filter((entry) => typeof entry === 'string')) {
      const result = machine.apply(machine.domain, given, event, variant)
      assert.equal(result.ok, false, `${event} from ${JSON.stringify([machine.cursor(given), machine.chosen(given)])}`)
      assert.equal(result.error.class, 'transition-rejection')
    }
  })
}

test('without a policy a movement stops at the ends and chooses nothing', () => {
  const atEnd = {
    listbox: createListboxState(line, { current: 'd' }), toolbar: createToolbarState(line, { current: 'd' }),
    'linear choice': createTabsState(line, { current: 'd', selected: ['a'] }), accordion: createAccordionState(line, { current: 'd' }),
  }
  for (const [name, state] of Object.entries(atEnd)) {
    for (const policies of [undefined, {}]) {
      assert.equal(MACHINES[name].apply(line, state, 'next', policies).value.state, state, name)
      const back = MACHINES[name].apply(line, state, 'previous', policies).value.state
      assert.equal(current(back), 'c')
      if (state.selection !== undefined) assert.equal(back.selection, state.selection, `${name} chooses nothing`)
    }
  }
  const open = applyComboboxEvent(candidates, createComboboxState(candidates), 'previous').value.state
  assert.equal(current(open), 'd')
  assert.equal(applyComboboxEvent(candidates, open, 'next').value.state, open)
  const corner = createGridState(cells, { current: 'c' })
  assert.equal(applyGridEvent(cells, corner, 'right').value.state, corner)
  assert.equal(current(applyCarouselEvent(line, createCarouselState(line, { current: 'd' }), 'next').value.state), 'a', 'a carousel goes round')
  assert.equal(current(applyCarouselEvent(line, createCarouselState(line, { current: 'd' }), 'next', { wrap: false }).value.state), 'd')
  assert.equal(current(applyCarouselEvent(line, createCarouselState(line, { current: 'a' }), 'previous', { wrap: false }).value.state), 'a')
})

test('a running edit ends by its own two events, or because the person goes elsewhere', () => {
  for (const name of ['grid', 'tree grid']) {
    const machine = MACHINES[name]
    for (const variant of machine.variants) {
      for (const { state, event, result } of transitions(machine, variant)) {
        if (!result.ok || state.editMode !== 'editing') continue
        const { state: after, commands } = result.value, ends = commands.filter(({ type }) => type === 'commit-edit' || type === 'cancel-edit')
        const where = JSON.stringify({ name, event, cursor: current(state), variant })
        const elsewhere = current(after) !== current(state) || after.editMode !== 'editing'
        assert.equal(ends.length, elsewhere ? 1 : 0, where)
        if (ends.length > 0) assert.equal(ends[0].id, current(state), where)
        if (event === 'commit-edit' || event === 'cancel-edit') assert.deepEqual([after.editMode, ends[0].type, current(after)], ['navigation', event, current(state)], where)
      }
      for (const event of ['commit-edit', 'cancel-edit']) {
        const [idle] = machine.starts
        const result = machine.apply(machine.domain, idle, event, variant)
        assert.ok(!result.ok || result.value.state === idle, `${event} without an edit`)
        assert.deepEqual(result.value?.commands ?? [], [])
      }
    }
  }
})

test('the open submenus of a menu are the ancestors of the current item, or end at the item itself', () => {
  const { domain, variants } = MACHINES.menu
  for (const variant of variants) {
    for (const { event, unusable, result } of transitions(MACHINES.menu, variant)) {
      if (!result.ok) continue
      const { cursor: { current: id }, openPath, open } = result.value.state
      const above = id === null ? [] : [...domain.ancestorsOf(id)].reverse(), where = JSON.stringify({ event, unusable, id, openPath })
      if (!open) assert.deepEqual([id, openPath], [null, []], where)
      else if (id !== null) assert.deepEqual(openPath.at(-1) === id ? openPath.slice(0, -1) : openPath, above, where)
      for (const [depth, branch] of openPath.entries()) assert.equal(domain.parentOf(branch), openPath[depth - 1] ?? null, where)
    }
  }
})

test('a multiple accordion that keeps one section open closes every other one', () => {
  const policies = { expansion: 'multiple', collapsible: false }
  const two = createAccordionState(line, { selected: ['a', 'b'] }, 'multiple')
  const one = applyAccordionEvent(line, two, { type: 'toggle', id: 'a' }, policies)
  assert.deepEqual(selected(one.value.state), ['b'])
  const last = applyAccordionEvent(line, one.value.state, { type: 'toggle', id: 'b' }, policies)
  assert.deepEqual(last.ok ? selected(last.value.state) : ['b'], ['b'])
})

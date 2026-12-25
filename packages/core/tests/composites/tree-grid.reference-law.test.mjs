/* Composite evidence: authoritative row/cell mapping, visible navigation, expansion, selection, edit mode */
import assert from 'node:assert/strict'
import test from 'node:test'
import {
  applyTreeGridEvent,
  createTreeGridModel,
  createTreeGridState, tryCreateTreeGridState, tryCreateTreeGridModel
} from '../../.verification-dist/internal/composites/tree-grid.composite.js'
import {
  applyReferenceTreeGridEvent,
  createReferenceTreeGridState,
} from '../../.verification-dist/internal/reference/composites/tree-grid.reference.js'
import { createGrid } from '../../.verification-dist/structures/grid.js'
import { createTree } from '../../.verification-dist/structures/tree.js'
import { createTreeGridModelFromRows, tryCreateTreeGridModelFromRows } from '../../.verification-dist/tree-grid.js'
import { enumerateOrderedForests, powerset, unwrap } from '../support.mjs'

const EVENTS = [
  'left',
  'right',
  'up',
  'down',
  'row-start',
  'row-end',
  'first',
  'last',
  'expand',
  'collapse',
  'select',
  'start-edit',
  'commit-edit',
  'cancel-edit',
  'leave',
]
const secondColumn = (id) => id.endsWith('-1')
const MOVING = [
  {},
  { boundary: 'wrap-axis' },
  { eligible: secondColumn },
  { boundary: 'wrap-axis', eligible: secondColumn, maxScan: 1 },
]
const EDITING = [
  {},
  { editValid: secondColumn },
  { editLeave: 'cancel', eligible: secondColumn },
  { editLeave: 'keep' },
]

test('tree-grid direct events target cells, editing, and row expansion', () => {
  const model = createTreeGridModelFromRows([
    { id: 'root', parentID: null, cells: ['root-name'] },
    { id: 'child', parentID: 'root', cells: ['child-name'] },
  ])
  const state = createTreeGridState(model, { expanded: ['root'] })
  const selected = unwrap(applyTreeGridEvent(model, state, { type: 'select', id: 'child-name' }))
  assert.equal(selected.state.cursor.current, 'child-name')
  assert.deepEqual(selected.state.selection.selected, ['child-name'])
  const editing = unwrap(applyTreeGridEvent(
    model,
    selected.state,
    { type: 'start-edit', id: 'child-name' },
  ))
  assert.equal(editing.state.editMode, 'editing')
  const collapsed = unwrap(applyTreeGridEvent(
    model,
    selected.state,
    { type: 'set-expanded', id: 'root', open: false },
  ))
  assert.equal(collapsed.state.cursor.current, 'root-name')
})

test('tree-grid row input constructs and validates its tree, grid, and mapping atomically', () => {
  const result = createTreeGridModelFromRows([
    { id: 'root', parentID: null, cells: ['root-name', 'root-status'] },
    { id: 'child', parentID: 'root', cells: ['child-name', null] },
  ])
  assert.deepEqual(result.rowIDs, ['root', 'child'])
  assert.equal(result.tree.parentOf('child'), 'root')
  assert.equal(result.grid.cellAt(1, 0), 'child-name')

  const invalid = tryCreateTreeGridModelFromRows([
    { id: 'child', parentID: 'missing', cells: ['child-name'] },
  ])
  assert.equal(invalid.ok, false)
  assert.equal(invalid.error.code, 'missing-parent')
})

test('tree-grid rows may be given in any order and stand below their parents', () => {
  const model = createTreeGridModelFromRows([
    { id: 'leaf', parentID: 'child', cells: ['leaf-name'] },
    { id: 'second', parentID: null, cells: ['second-name'] },
    { id: 'child', parentID: 'root', cells: ['child-name'] },
    { id: 'root', parentID: null, cells: ['root-name'] },
    { id: 'other', parentID: 'root', cells: ['other-name'] },
  ])
  assert.deepEqual(model.rowIDs, ['second', 'root', 'child', 'leaf', 'other'])
  assert.deepEqual(model.rowIDs.map((_, row) => model.grid.cellAt(row, 0)), ['second-name', 'root-name', 'child-name', 'leaf-name', 'other-name'])
  const many = Array.from({ length: 3 }, (_, index) => ({ id: `r${index}`, parentID: null, cells: [`c${index}`] }))
  assert.equal(tryCreateTreeGridModelFromRows(many, { maxItems: 2 }).error.code, 'item-ceiling-exceeded')
  assert.equal(tryCreateTreeGridModelFromRows(many, { grid: { maxRows: 2 } }).ok, false)
  assert.equal(tryCreateTreeGridModelFromRows(many, { maxItems: 3 }).value.grid.rowCount, 3)
})

test('a closed row moves the cursor to the nearest cell above it, and settles an edit that it would hide', () => {
  const model = createTreeGridModelFromRows([
    { id: 'root', parentID: null, cells: ['root-a', null, 'root-c'] },
    { id: 'child', parentID: 'root', cells: [null, null, null] },
    { id: 'leaf', parentID: 'child', cells: ['leaf-a', 'leaf-b', 'leaf-c'] },
    { id: 'second', parentID: null, cells: ['second-a', 'second-b', 'second-c'] },
  ])
  const at = (current, more = {}) => createTreeGridState(model, { expanded: ['root', 'child'], current, ...more })
  const close = (state, id, policies) => applyTreeGridEvent(model, state, { type: 'set-expanded', id, open: false }, policies)
  assert.equal(unwrap(close(at('leaf-b'), 'root')).state.cursor.current, 'root-c', 'a later column stands in for an empty one')
  assert.equal(unwrap(close(at('leaf-c'), 'root', { eligible: (id) => id !== 'root-c' })).state.cursor.current, 'root-a', 'then an earlier one')
  assert.equal(unwrap(close(at('leaf-a'), 'child')).state.cursor.current, 'root-a', 'a row without cells gives way to the one above it')
  assert.equal(unwrap(close(at('leaf-a'), 'root', { eligible: (id) => !id.startsWith('root') })).state.cursor.current, 'second-a')

  const editing = at('leaf-b', { editMode: 'editing' })
  assert.deepEqual(unwrap(close(editing, 'root')).commands, [{ type: 'commit-edit', id: 'leaf-b' }, { type: 'focus', id: 'root-c' }])
  assert.deepEqual(unwrap(close(editing, 'root', { editLeave: 'cancel' })).commands[0], { type: 'cancel-edit', id: 'leaf-b' })
  assert.equal(close(editing, 'root', { editLeave: 'keep' }).error.code, 'tree-grid-edit-active')
  assert.equal(close(editing, 'root', { editValid: () => false }).error.code, 'tree-grid-edit-invalid')
  const shown = unwrap(applyTreeGridEvent(model, at('second-a', { editMode: 'editing' }), { type: 'set-expanded', id: 'root', open: false }))
  assert.deepEqual([shown.state.editMode, shown.state.cursor.current, shown.commands], ['editing', 'second-a', []], 'an edit in a row that stays goes on')
})

test('every event in every state of every small tree grid matches the independent reference', () => {
  let states = 0
  let transitions = 0
  for (let size = 0; size <= 3; size += 1) {
    for (const raw of enumerateOrderedForests(size)) {
      const tree = createTree(stringTree(raw))
      const rowIDs = tree.preorder().ids
      for (let mask = 0; mask < 2 ** (size * 2); mask += 1) {
        const rows = rowIDs.map((_, row) => [0, 1].map((column) => {
          const index = row * 2 + column
          return (mask & 2 ** index) === 0 ? null : `c${row}-${column}`
        }))
        const model = createTreeGridModel(tree, createGrid(rows, { columnCount: 2 }), rowIDs)
        const all = cells(model)
        const events = [
          ...EVENTS,
          ...rowIDs.flatMap((id) => [{ type: 'set-expanded', id, open: true }, { type: 'set-expanded', id, open: false }]),
          ...all.flatMap((id) => [{ type: 'focus', id }, { type: 'start-edit', id }]),
          ...all.slice(0, 1).map((id) => ({ type: 'select', id })),
        ]
        for (const expanded of powerset(rowIDs.filter((id) => tree.isLeaf(id) === false))) {
          const visibleRows = new Set(tree.visible(expanded).ids)
          for (const current of [null, ...all.filter((id) => visibleRows.has(model.rowOfCell(id)))]) {
            for (const selected of size < 3 ? [[], all.slice(-1)] : [all.slice(-1)]) {
              for (const editMode of current === null ? ['navigation'] : ['navigation', 'editing']) {
                const input = { expanded, current, selected, editMode }
                const state = createTreeGridState(model, input)
                assert.deepEqual(stateObservation(state), stateObservation(createReferenceTreeGridState(model, input)))
                states += 1
                for (const policies of editMode === 'editing' ? EDITING : MOVING) {
                  for (const event of events) {
                    const result = applyTreeGridEvent(model, state, event, policies)
                    assert.deepEqual(observe(result), observeReference(applyReferenceTreeGridEvent(model, state, event, policies)))
                    transitions += 1
                    if (!result.ok) continue
                    assertState(model, result.value.state)
                    assertEditEnds(state, result.value)
                    if (JSON.stringify(stateObservation(result.value.state)) === JSON.stringify(stateObservation(state))) {
                      assert.equal(result.value.state, state, 'an event that changes nothing keeps the state itself')
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
  }
  assert.equal(states, 10_330)
  assert.equal(transitions, 1_180_840)
})

test('tree-grid keeps expansion, cell movement, selection, and editing distinct', () => {
  const tree = createTree([
    { id: 'root', parentID: null },
    { id: 'child', parentID: 'root' },
    { id: 'leaf', parentID: 'child' },
  ])
  const grid = createGrid([
    ['root-name', 'root-value'],
    ['child-name', 'child-value'],
    ['leaf-name', 'leaf-value'],
  ])
  const model = createTreeGridModel(tree, grid, ['root', 'child', 'leaf'])
  const start = createTreeGridState(model, { current: 'root-name' })

  const opened = unwrap(applyTreeGridEvent(model, start, 'expand'))
  assert.deepEqual(opened.state.expansion.ids, ['root'])
  assert.equal(opened.state.cursor.current, 'root-name')

  const down = unwrap(applyTreeGridEvent(model, opened.state, 'down'))
  assert.equal(down.state.cursor.current, 'child-name')
  assert.deepEqual(down.commands, [{ type: 'focus', id: 'child-name' }])

  const right = unwrap(applyTreeGridEvent(model, down.state, 'right'))
  assert.equal(right.state.cursor.current, 'child-value')
  const selected = unwrap(applyTreeGridEvent(model, right.state, 'select'))
  assert.deepEqual(selected.state.selection.selected, ['child-value'])

  const editing = unwrap(applyTreeGridEvent(model, selected.state, 'start-edit'))
  assert.equal(editing.state.editMode, 'editing')
  assert.deepEqual(editing.commands, [{ type: 'begin-edit', id: 'child-value' }])
  assert.equal(applyTreeGridEvent(model, editing.state, 'left').error.code, 'tree-grid-edit-active')

  const committed = unwrap(applyTreeGridEvent(model, editing.state, 'commit-edit'))
  assert.equal(committed.state.editMode, 'navigation')
  assert.deepEqual(committed.commands, [{ type: 'commit-edit', id: 'child-value' }])
})

test('tree-grid validates mapping and rejects malformed state atomically', () => {
  const tree = createTree([
    { id: 'root', parentID: null },
    { id: 'child', parentID: 'root' },
  ])
  const grid = createGrid([
    ['a', 'b'],
    ['c', 'd'],
  ])
  assert.equal(
    tryCreateTreeGridModel(tree, grid, ['root']).error.code,
    'tree-grid-row-count-mismatch',
  )
  assert.equal(
    tryCreateTreeGridModel(tree, grid, ['root', 'root']).error.code,
    'duplicate-tree-grid-row',
  )
  assert.equal(
    tryCreateTreeGridModel(tree, grid, ['root', 'missing']).error.code,
    'tree-grid-row-outside-tree',
  )

  const reversed = tryCreateTreeGridModel(tree, grid, ['child', 'root'])
  assert.deepEqual([reversed.error.code, reversed.error.details], [
    'tree-grid-row-order-mismatch',
    { index: 0, id: 'child', expected: 'root' },
  ])

  const model = createTreeGridModel(tree, grid, ['root', 'child'])
  assert.equal(tryCreateTreeGridState(model, { current: 'c' }).error.code, 'tree-grid-cursor-hidden')
  assert.equal(
    tryCreateTreeGridState(model, { editMode: 'editing' }).error.code,
    'tree-grid-edit-without-cursor',
  )
  const start = createTreeGridState(model)
  assert.equal(applyTreeGridEvent(model, start, 'select').error.code, 'no-cursor')
  assert.equal(applyTreeGridEvent(model, start, 'commit-edit').error.code, 'tree-grid-not-editing')
  assert.equal(applyTreeGridEvent(model, start, 'unknown').error.code, 'invalid-tree-grid-event')
  assert.equal(
    applyTreeGridEvent(model, start, 'right', { boundary: 'wrap' }).error.code,
    'invalid-tree-grid-boundary',
  )

  const closed = createTreeGridState(model, { current: 'a' })
  assert.equal(unwrap(applyTreeGridEvent(model, closed, 'down', { maxScan: 0 })).state, closed, 'a hidden row costs no scan')
  const current = createTreeGridState(model, { expanded: ['root'], current: 'a' })
  const ceiling = applyTreeGridEvent(model, current, 'down', { maxScan: 0 })
  assert.equal(ceiling.ok, false)
  assert.equal(ceiling.error.class, 'resource-rejection')
  assert.equal(ceiling.error.code, 'scan-ceiling-reached')

  const hidden = Object.freeze({
    ...start,
    cursor: Object.freeze({ current: 'c' }),
  })
  const rejected = applyTreeGridEvent(model, hidden, 'down')
  assert.equal(rejected.ok, false)
  assert.equal(rejected.error.code, 'tree-grid-cursor-hidden')
  assert.equal(hidden.cursor.current, 'c')
})

function stringTree(nodes) {
  return nodes.map(({ id, parentID }) => ({
    id: `r${id}`,
    parentID: parentID === null ? null : `r${parentID}`,
  }))
}

function cells(model) {
  const result = []
  for (let row = 0; row < model.grid.rowCount; row += 1) {
    for (let column = 0; column < model.grid.columnCount; column += 1) {
      const id = model.grid.cellAt(row, column)
      if (id !== null) result.push(id)
    }
  }
  return result
}

function assertState(model, state) {
  const visibleRows = new Set(model.tree.visible(state.expansion).ids)
  assert.equal(
    state.cursor.current === null || visibleRows.has(model.rowOfCell(state.cursor.current)),
    true,
  )
  assert.equal(state.selection.selected.length <= 1, true)
  assert.equal(state.selection.selected.every((id) => model.grid.positionOf(id) !== null), true)
  assert.equal(state.editMode !== 'editing' || state.cursor.current !== null, true)
}

/** A running edit ends with exactly one word about it, before anything else happens. */
function assertEditEnds(before, { state, commands }) {
  const ends = commands.filter(({ type }) => type === 'commit-edit' || type === 'cancel-edit')
  const ended = before.editMode === 'editing' && (state.editMode !== 'editing' || state.cursor.current !== before.cursor.current)
  assert.deepEqual(ends.map(({ id }) => id), ended ? [before.cursor.current] : [])
  if (ended) assert.equal(commands[0], ends[0])
}

function stateObservation(state) {
  return {
    expanded: state.expansion.ids,
    current: state.cursor.current,
    selected: state.selection.selected,
    anchor: state.selection.anchor,
    editMode: state.editMode,
  }
}

function observe(result) {
  return result.ok
    ? { ok: true, ...stateObservation(result.value.state), commands: result.value.commands }
    : { ok: false, errorClass: result.error.class, errorCode: result.error.code }
}

function observeReference(result) {
  return result.ok
    ? { ok: true, ...stateObservation(result.value.state), commands: result.value.commands }
    : { ok: false, errorClass: result.errorClass, errorCode: result.errorCode }
}

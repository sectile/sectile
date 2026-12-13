import assert from 'node:assert/strict'; import test from 'node:test'
import { createGrid } from '../../.verification-dist/structures/grid.js'
import { createGridState, applyGridEvent } from '../../.verification-dist/grid-control.js'
import { createReferenceGridState, applyReferenceGridEvent } from '../../.verification-dist/internal/reference/composites/grid-control.reference.js'
import { unwrap } from '../support.mjs'

test('grid interaction matches an independent coordinate reference', () => {
  const grid = createGrid([['a', 'b'], ['c', 'd']])
  const events = ['left', 'right', 'up', 'down', 'row-start', 'row-end', 'first', 'last', 'select', 'start-edit', { type: 'focus', id: 'd' }, { type: 'select', id: 'c' }, { type: 'start-edit', id: 'b' }]
  for (const current of [null, 'a', 'b', 'c', 'd']) for (const selected of [[], ['a']]) for (const event of events) {
    const input = { current, selected, anchor: selected[0] ?? null }
    const actual = applyGridEvent(grid, createGridState(grid, input), event, { boundary: 'wrap-axis' })
    const expected = applyReferenceGridEvent(grid, createReferenceGridState(grid, input), event, { boundary: 'wrap-axis' })
    assert.deepEqual(observe(actual), observeReference(expected))
  }
})

test('the edge events move to the first or last eligible cell of the row or of the grid and keep a cursor that already is there', () => {
  const grid = createGrid([['a', 'b', 'c'], [null, 'd', 'e']])
  const move = (current, event, eligible) => {
    const update = unwrap(applyGridEvent(grid, createGridState(grid, { current }), event, eligible === undefined ? {} : { eligible }))
    return [update.state.cursor.current, update.commands.length]
  }
  assert.deepEqual(move('e', 'row-start'), ['d', 1], 'Home goes to the first cell of the row, past the hole before it')
  assert.deepEqual(move('a', 'row-end'), ['c', 1])
  assert.deepEqual(move('a', 'row-end', id => id !== 'c'), ['b', 1], 'a cell that cannot take the cursor is skipped')
  assert.deepEqual(move('d', 'row-start', id => id !== 'd'), ['e', 1], 'the first eligible cell is the other one in the row')
  assert.deepEqual(move('c', 'first'), ['a', 1], 'Ctrl+Home goes to the first cell of the first row')
  assert.deepEqual(move('a', 'last'), ['e', 1])
  assert.deepEqual(move(null, 'row-start'), ['a', 1], 'without a cursor the row edges are the grid edges')
  assert.deepEqual(move(null, 'last'), ['e', 1])
  assert.deepEqual(move('b', 'row-start'), ['a', 1])
  assert.deepEqual(move('a', 'row-start'), ['a', 0], 'a cursor that already is at the edge stays and emits no command')
  const editing = applyGridEvent(grid, createGridState(grid, { current: 'a', editMode: 'editing' }), 'last')
  assert.equal(editing.ok, false)
  assert.equal(editing.error.code, 'grid-edit-active')
})

function stateOf(state) { return { cursor: state.cursor, selection: { selected: state.selection.selected, anchor: state.selection.anchor, size: state.selection.size }, editMode: state.editMode } }
function observe(result) { return result.ok ? { ok: true, state: stateOf(result.value.state), commands: result.value.commands } : { ok: false, errorClass: result.error.class, errorCode: result.error.code } }
function observeReference(result) { return result.ok ? { ok: true, state: stateOf(result.value.state), commands: result.value.commands } : { ok: false, errorClass: result.errorClass, errorCode: result.errorCode } }

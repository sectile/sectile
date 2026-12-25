import assert from 'node:assert/strict'; import test from 'node:test'
import { createGrid } from '../../.verification-dist/structures/grid.js'
import { createGridState, applyGridEvent } from '../../.verification-dist/grid-control.js'
import { createReferenceGridState, applyReferenceGridEvent } from '../../.verification-dist/internal/reference/composites/grid-control.reference.js'
import { unwrap } from '../support.mjs'

test('every event in every state of every small grid matches the independent reference', () => {
  const words = ['left', 'right', 'up', 'down', 'row-start', 'row-end', 'first', 'last', 'select', 'start-edit', 'commit-edit', 'cancel-edit', 'leave']
  const names = [['a', 'b', 'c'], ['d', 'e', 'f']], ids = names.flat()
  const usable = id => id !== 'b' && id !== 'd'
  const moving = [{}, { boundary: 'wrap-axis' }, { eligible: usable }, { boundary: 'wrap-axis', eligible: usable, maxScan: 1 }]
  const editing = [{}, { editValid: usable }, { editLeave: 'cancel', eligible: usable }, { editLeave: 'keep' }]
  let transitions = 0
  for (let mask = 0; mask < 2 ** ids.length; mask++) {
    const grid = createGrid(names.map(row => row.map(id => mask & 2 ** ids.indexOf(id) ? id : null)), { columnCount: 3 })
    const cells = ids.filter((_, index) => mask & 2 ** index)
    const events = [...words, ...['focus', 'select', 'start-edit'].flatMap(type => ids.map(id => ({ type, id })))]
    for (const current of [null, ...cells]) for (const chosen of [null, ...cells]) for (const editMode of current === null ? ['navigation'] : ['navigation', 'editing']) {
      const input = { current, selected: chosen === null ? [] : [chosen], anchor: chosen, editMode }
      const state = createGridState(grid, input)
      assert.deepEqual(stateOf(state), stateOf(createReferenceGridState(grid, input)))
      for (const policies of editMode === 'editing' ? editing : moving) for (const event of events) {
        const actual = applyGridEvent(grid, state, event, policies)
        assert.deepEqual(observe(actual), observeReference(applyReferenceGridEvent(grid, state, event, policies)))
        if (actual.ok && JSON.stringify(stateOf(actual.value.state)) === JSON.stringify(stateOf(state))) assert.equal(actual.value.state, state)
        transitions++
      }
    }
  }
  assert.equal(transitions, 246_016)
})

test('a running edit is settled before the person goes elsewhere', () => {
  const grid = createGrid([['a', 'b'], ['c', 'd']])
  const state = createGridState(grid, { current: 'a', editMode: 'editing' })
  const go = (event, policies) => applyGridEvent(grid, state, event, policies)
  for (const [type, commands] of [
    ['focus', [{ type: 'focus', id: 'b' }]],
    ['select', [{ type: 'focus', id: 'b' }]],
    ['start-edit', [{ type: 'focus', id: 'b' }, { type: 'begin-edit', id: 'b' }]],
  ]) {
    assert.deepEqual(unwrap(go({ type, id: 'b' })).commands, [{ type: 'commit-edit', id: 'a' }, ...commands])
    assert.deepEqual(unwrap(go({ type, id: 'b' }, { editLeave: 'cancel' })).commands, [{ type: 'cancel-edit', id: 'a' }, ...commands])
    assert.equal(go({ type, id: 'b' }, { editLeave: 'keep' }).error.code, 'grid-edit-active')
    assert.equal(go({ type, id: 'b' }, { editValid: () => false }).error.code, 'grid-edit-invalid')
  }
  assert.deepEqual(unwrap(go('leave')).commands, [{ type: 'commit-edit', id: 'a' }])
  assert.equal(unwrap(go('leave')).state.editMode, 'navigation')
  for (const policies of [{ editLeave: 'keep' }, { editValid: () => false }]) assert.equal(unwrap(go('leave', policies)).state, state, 'nobody can hold a person who left')
  assert.equal(unwrap(go('cancel-edit', { editValid: () => false })).state.editMode, 'navigation')
  assert.equal(go('commit-edit', { editValid: () => false }).error.code, 'grid-edit-invalid')
  assert.equal(go('leave', { editLeave: 'save' }).error.code, 'invalid-grid-edit-policy')
  assert.equal(unwrap(go({ type: 'focus', id: 'a' })).state, state, 'a press inside the edited cell changes nothing')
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

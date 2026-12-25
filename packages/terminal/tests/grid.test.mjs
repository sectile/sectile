import assert from 'node:assert/strict'
import test from 'node:test'
import { createGrid } from '@sectile/core/grid'
import { unwrap } from '@sectile/core/result'
import { createGridControl } from '../.verification-dist/grid.js'

const read = (grid) => {
  const { cursor, selection, editMode } = grid.getSnapshot().state
  return [cursor.current, selection.selected, editMode]
}

test('terminal grid owns coordinate keys and edit mode', () => {
  const grid = createGridControl({ rows: [['a', 'b'], ['c', 'd']], defaultHighlightedValue: 'a' })
  for (const key of ['right', 'down', 'space', 'enter']) assert.equal(grid.handleKeyboardInput({ key }), true)
  assert.deepEqual(read(grid), ['d', ['d'], 'editing'])
  assert.equal(grid.handleKeyboardInput({ key: 'left' }), false, 'an edit keeps the arrows')
  assert.equal(grid.handleKeyboardInput({ key: 'escape' }), true)
  assert.deepEqual(read(grid), ['d', ['d'], 'navigation'])
})

test('home and end go to the ends of the row, and with the control key to the ends of the grid', () => {
  const grid = createGridControl({ rows: [['a', 'b', 'c'], ['d', 'e', 'f']], defaultHighlightedValue: 'b', disabledItems: ['a'] })
  const seen = [['end'], ['home'], ['end', true], ['home', true]].map(([key, ctrlKey = false]) => {
    grid.handleKeyboardInput({ key, ctrlKey })
    return grid.getSnapshot().state.cursor.current
  })
  assert.deepEqual(seen, ['c', 'b', 'f', 'b'])
})

test('terminal grid drains committed publication before rethrowing the first callback failure', () => {
  const trace = [], firstError = new Error('highlight callback failed')
  const grid = createGridControl({
    rows: [['a', 'b']], defaultValue: 'a', defaultHighlightedValue: 'a', defaultEditMode: 'navigation',
    onValueChange: (value) => trace.push(`value:${value}`),
    onHighlightedValueChange: (value) => { trace.push(`highlight:${value}`); throw firstError },
    onEditModeChange: (mode) => trace.push(`mode:${mode}`),
    onEditStart: (id) => trace.push(`start:${id}`),
    onUpdate: () => trace.push('update'),
  })
  grid.subscribe((snapshot) => trace.push(`subscriber:${snapshot.revision}`))
  assert.throws(() => grid.handleEvent({ type: 'start-edit', id: 'b' }), (error) => error === firstError)
  assert.deepEqual(trace, ['highlight:b', 'mode:editing', 'start:b', 'subscriber:1', 'update'])
  assert.deepEqual(read(grid), ['b', ['a'], 'editing'], 'an edit chooses nothing')
})

test('terminal grid skips disabled cells and preserves controlled ownership', () => {
  const changes = []
  const grid = createGridControl({
    rows: [['a', 'b', 'c']], highlightedValue: 'a', value: null, editMode: 'navigation', disabledItems: ['b'],
    onHighlightedValueChange: (value) => changes.push(['highlight', value]),
    onValueChange: (value) => changes.push(['value', value]),
    onEditModeChange: (value) => changes.push(['mode', value]),
    onEditStart: (id) => changes.push(['start', id]),
  })
  grid.handleKeyboardInput({ key: 'right' })
  assert.equal(grid.getSnapshot().state.cursor.current, 'a')
  unwrap(grid.syncControlledValues({ highlightedValue: 'c', value: null, editMode: 'navigation' }))
  grid.handleKeyboardInput({ key: 'space' })
  grid.handleKeyboardInput({ key: 'enter' })
  assert.deepEqual(changes, [['highlight', 'c'], ['value', 'c'], ['mode', 'editing'], ['start', 'c']])
  assert.equal(unwrap(grid.syncControlledValues({ highlightedValue: 'c', value: 'c', editMode: 'editing' })).state.editMode, 'editing')
  assert.equal(grid.syncControlledValues({ highlightedValue: 'c' }).error.code, 'controlled-shape-mismatch')
})

test('a person moves through a read-only grid but neither chooses nor edits in it', () => {
  const grid = createGridControl({ rows: [['a', 'b']], defaultValue: 'a', defaultHighlightedValue: 'a', readOnly: true })
  assert.deepEqual(['right', 'enter', 'space'].map((key) => grid.handleKeyboardInput({ key })), [true, false, false])
  assert.deepEqual(read(grid), ['b', ['a'], 'navigation'])
})

test('other cells keep the person and the edit, and a cell that is gone ends its edit with a word', () => {
  const trace = []
  const grid = createGridControl({
    rows: [['a', 'b'], ['c', 'd']], defaultHighlightedValue: 'd', defaultEditMode: 'editing',
    onEditCancel: (id) => trace.push(`cancel ${id}`), onUpdate: () => trace.push('update'),
  })
  unwrap(grid.configure({ grid: createGrid([['d', 'c']]) }))
  assert.deepEqual([read(grid), grid.grid.positionOf('d')], [['d', [], 'editing'], { row: 0, column: 0 }])
  assert.deepEqual(trace.splice(0), ['update'])
  unwrap(grid.configure({ grid: createGrid([['c']]), disabled: true }))
  assert.equal(grid.getSnapshot().state.editMode, 'navigation')
  assert.deepEqual(trace, ['cancel d', 'update'])
  assert.equal(grid.handleKeyboardInput({ key: 'home' }), false)
})

import assert from 'node:assert/strict'
import test from 'node:test'
import { unwrap } from '@sectile/core/result'
import { createTree } from '@sectile/core/tree'
import {
  createTreeView,
  tryCreateTreeView,
  createTreeViewController,
  toTreeViewEffect,
  toTreeViewEvent,
} from '../.verification-dist/tree-view.js'

test('terminal tree-view facade constructs the tree and owns keyboard updates', () => {
  let updates = 0
  const connection = createTreeView({
    nodes: nodes(),
    defaultHighlightedValue: 'root',
    onUpdate: () => { updates += 1 },
  })
  assert.equal(connection.tree.size, 4)
  assert.equal(connection.handleKeyboardInput({ key: 'right' }), true)
  assert.equal(connection.handleKeyboardInput({ key: 'enter' }), false)
  assert.deepEqual(connection.getSnapshot().state.expansion.ids, ['root'])
  assert.equal(updates, 1)

  const invalid = tryCreateTreeView({ nodes: [{ id: 'child', parentID: 'missing' }] })
  assert.equal(invalid.ok, false)
})

test('terminal keys map onto tree-view semantic events', () => {
  assert.equal(toTreeViewEvent({ key: 'down' }), 'next')
  assert.equal(toTreeViewEvent({ key: 'up' }), 'previous')
  assert.equal(toTreeViewEvent({ key: 'right' }), 'right')
  assert.equal(toTreeViewEvent({ key: 'left' }), 'left')
  assert.equal(toTreeViewEvent({ key: 'space' }), 'toggle-select')
  assert.equal(toTreeViewEvent({ key: 'home' }), 'first')
  assert.equal(toTreeViewEvent({ key: 'end' }), 'last')
  assert.equal(toTreeViewEvent({ key: 'enter' }), null)
  assert.equal(toTreeViewEvent({ key: 'down', altKey: true }), null)
})

test('terminal tree-view commands project into highlight effects', () => {
  assert.deepEqual(toTreeViewEffect({ type: 'focus', id: 'root' }), {
    type: 'move-highlight',
    id: 'root',
  })
})

test('terminal tree-view skips disabled items without host policy glue', () => {
  const connection = createTreeView({ nodes: nodes(), defaultExpandedValues: ['root', 'child-a'], defaultHighlightedValue: 'child-a', disabledItems: ['child-b'] })
  connection.handleKeyboardInput({ key: 'down' })
  assert.equal(connection.getSnapshot().state.cursor.current, 'grandchild')
  connection.handleKeyboardInput({ key: 'down' })
  assert.equal(connection.getSnapshot().state.cursor.current, 'grandchild')
})

test('terminal tree-view supports mixed controlled state', () => {
  const selections = []
  const controller = unwrap(createTreeViewController({
    tree: tree(),
    value: [],
    defaultExpandedValues: ['root'],
    defaultHighlightedValue: 'child-a',
    onValueChange(change) {
      selections.push(change)
    },
  }))
  const selected = controller.handleKeyboardInput({ key: 'space' })
  assert.equal(selected.ok, true)
  assert.deepEqual(selected.snapshot.state.selection.selected, [])
  assert.deepEqual(selections, [{ value: ['child-a'], previousValue: [] }])
  assert.deepEqual(
    unwrap(controller.syncControlledValues({ value: ['child-a'] })).state.selection.selected,
    ['child-a'],
  )
})

test('terminal tree-view accumulates values only in multiple selection mode', () => {
  const connection = createTreeView({
    nodes: nodes(),
    selectionMode: 'multiple',
    defaultExpandedValues: ['root', 'child-a'],
    defaultHighlightedValue: 'child-a',
  })
  connection.handleKeyboardInput({ key: 'space' })
  connection.handleKeyboardInput({ key: 'down' })
  connection.handleKeyboardInput({ key: 'space' })
  assert.deepEqual(connection.getSnapshot().state.selection.selected, ['child-a', 'grandchild'])
})

test('a tree that is closed or replaced around the person keeps them on a row that is shown', () => {
  const trace = []
  const connection = createTreeView({
    nodes: nodes(),
    expandedValues: ['root', 'child-a'],
    defaultHighlightedValue: 'grandchild',
    onTransition: ({ event, result }) => trace.push([event, result.ok]),
    onUpdate: () => trace.push(connection.getSnapshot().state.cursor.current),
  })
  unwrap(connection.syncControlledValues({ expandedValues: ['root'] }))
  assert.deepEqual(trace.splice(0), ['child-a'])
  unwrap(connection.syncControlledValues({ expandedValues: ['root'] }))
  assert.deepEqual(trace, [], 'the same values are no update')
  unwrap(connection.configure({ tree: createTree(nodes().filter(({ id }) => id === 'root' || id === 'child-b')) }, { expandedValues: ['root'] }))
  assert.equal(connection.tree.size, 2)
  assert.deepEqual(trace.splice(0), ['root'], 'the row is gone, and its parent is left')
  assert.equal(connection.handleEvent({ type: 'focus', id: 'child-a' }), false)
  assert.deepEqual(trace, [[{ type: 'focus', id: 'child-a' }, false]], 'a refused event is told as well')
})

test('unsupported terminal tree-view input is failure-atomic', () => {
  const controller = unwrap(createTreeViewController({ tree: tree() }))
  const initial = controller.getSnapshot()
  const result = controller.handleKeyboardInput({ key: 'enter' })
  assert.equal(result.ok, false)
  assert.equal(result.snapshot, initial)
})

function tree() {
  return createTree(nodes())
}

function nodes() {
  return [
    { id: 'root', parentID: null },
    { id: 'child-a', parentID: 'root' },
    { id: 'grandchild', parentID: 'child-a' },
    { id: 'child-b', parentID: 'root' },
  ]
}

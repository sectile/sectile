import assert from 'node:assert/strict'
import test from 'node:test'
import { createReorder } from '../.verification-dist/reorder.js'

test('terminal sequence reorder exposes explicit identity movement keys', () => {
  const reorder = createReorder({ ids: ['a', 'b', 'c'], currentID: 'b' })
  assert.equal(reorder.handleKeyboardInput({ key: 'move-down' }), true)
  assert.deepEqual(reorder.getSnapshot().state.ids, ['a', 'c', 'b'])
  assert.equal(reorder.handleKeyboardInput({ key: 'move-start' }), true)
  assert.deepEqual(reorder.getSnapshot().state.ids, ['b', 'a', 'c'])
})

test('terminal reorder tells what changed once and leaves a key without a place to the application', () => {
  const told = []
  const reorder = createReorder({ ids: ['a', 'b', 'c'], onOrderChange: ids => told.push(ids.join('')), onCurrentChange: id => told.push(`current ${id}`), onUpdate: () => told.push('update') })
  const press = key => reorder.handleKeyboardInput({ key })
  for (const key of ['move-up', 'indent', 'down']) assert.equal(press(key), false, key)
  assert.deepEqual(told.splice(0), [])
  // The start is a place also for the item that is there; it changes no order, so none is told.
  assert.equal(press('move-start'), true)
  assert.deepEqual(told.splice(0), ['update'])
  assert.equal(press('move-end'), true)
  assert.deepEqual(told.splice(0), ['bca', 'update'])
  assert.equal(reorder.focus('z'), false); assert.equal(reorder.focus('c'), true)
  assert.deepEqual(told.splice(0), ['current c', 'update'])
  assert.equal(reorder.syncOrder(['b', 'a']).ok, true)
  assert.equal(reorder.currentID, 'b'); assert.deepEqual(told.splice(0), ['current b', 'update'])
  assert.equal(reorder.syncOrder(['b', 'b']).ok, false)
  assert.equal(reorder.handleEvent({ type: 'sideways' }), false); assert.deepEqual(told, [])
  // A current item that the order does not have moves nothing.
  assert.equal(createReorder({ ids: ['a', 'b'], currentID: 'z' }).handleKeyboardInput({ key: 'move-end' }), false)
  assert.equal(createReorder({ nodes: [{ id: 'a', parentID: null }], currentID: 'z' }).handleKeyboardInput({ key: 'move-end' }), false)
})

test('terminal tree reorder moves siblings and changes hierarchy explicitly', () => {
  const reorder = createReorder({
    currentID: 'c',
    nodes: [
      { id: 'a', parentID: null },
      { id: 'b', parentID: null },
      { id: 'c', parentID: null },
    ],
  })
  assert.equal(reorder.handleKeyboardInput({ key: 'move-up' }), true)
  assert.deepEqual(reorder.getSnapshot().state.nodes.map((node) => node.id), ['a', 'c', 'b'])
  assert.equal(reorder.handleKeyboardInput({ key: 'indent' }), true)
  assert.equal(reorder.getSnapshot().state.nodes.find((node) => node.id === 'c').parentID, 'a')
  assert.equal(reorder.handleKeyboardInput({ key: 'outdent' }), true)
  assert.equal(reorder.getSnapshot().state.nodes.find((node) => node.id === 'c').parentID, null)
})

test('terminal tree reorder moves the records that its application holds now', () => {
  const told = [], reorder = createReorder({ currentID: 'b', nodes: [{ id: 'a', parentID: null }, { id: 'b', parentID: null, title: 'Draft' }], onOrderChange: nodes => told.push(nodes) })
  const held = [{ id: 'a', parentID: null }, { id: 'b', parentID: null, title: 'Final' }]
  assert.equal(reorder.syncOrder(held).ok, true)
  assert.equal(reorder.getSnapshot().state.nodes[1], held[1]); assert.equal(reorder.currentID, 'b')
  assert.equal(reorder.handleKeyboardInput({ key: 'indent' }), true)
  assert.deepEqual(told, [[{ id: 'a', parentID: null }, { id: 'b', parentID: 'a', title: 'Final' }]])
})

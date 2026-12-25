/* Composite evidence: visible navigation, expansion ownership, selection ownership, focus commands */
import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createTreeViewState,
  applyTreeViewEvent, tryCreateTreeViewState
} from '../../.verification-dist/internal/composites/tree-view.composite.js'
import {
  createReferenceTreeViewState,
  applyReferenceTreeViewEvent,
} from '../../.verification-dist/internal/reference/composites/tree-view.reference.js'
import { createTree } from '../../.verification-dist/structures/tree.js'
import { enumerateOrderedForests, powerset, unwrap } from '../support.mjs'

const MOVES = ['next', 'previous', 'first', 'last', 'right', 'left', 'toggle-select']
const FAMILY = [
  { id: 'root', parentID: null },
  { id: 'child', parentID: 'root' },
  { id: 'leaf', parentID: 'child' },
  { id: 'second', parentID: null },
]

test('tree-view direct events target visible nodes and expansion', () => {
  const tree = createTree([
    { id: 'root', parentID: null },
    { id: 'child', parentID: 'root' },
  ])
  const state = createTreeViewState(tree, { expanded: ['root'], current: 'root' })
  const selected = unwrap(applyTreeViewEvent(tree, state, { type: 'toggle-select', id: 'child' }))
  assert.equal(selected.state.cursor.current, 'child')
  assert.deepEqual(selected.state.selection.selected, ['child'])
  const collapsed = unwrap(applyTreeViewEvent(
    tree,
    selected.state,
    { type: 'set-expanded', id: 'root', open: false },
  ))
  assert.deepEqual(collapsed.state.expansion.ids, [])
  assert.equal(collapsed.state.cursor.current, 'root')
})

test('tree-view selection mode separates replacement from accumulation', () => {
  const tree = createTree([
    { id: 'first', parentID: null },
    { id: 'second', parentID: null },
  ])
  const single = createTreeViewState(tree, { selected: ['first'], current: 'first' }, 'single')
  const replaced = unwrap(applyTreeViewEvent(tree, single, { type: 'toggle-select', id: 'second' }, { selectionMode: 'single' }))
  assert.deepEqual(replaced.state.selection.selected, ['second'])
  const retained = unwrap(applyTreeViewEvent(tree, replaced.state, 'toggle-select', { selectionMode: 'single' }))
  assert.deepEqual(retained.state.selection.selected, ['second'])

  const multiple = createTreeViewState(tree, { selected: ['first'], current: 'second' })
  const accumulated = unwrap(applyTreeViewEvent(tree, multiple, 'toggle-select'))
  assert.deepEqual(accumulated.state.selection.selected, ['first', 'second'])
})

test('every event in every state of every small tree matches the independent reference', () => {
  let states = 0
  let transitions = 0
  for (let size = 0; size <= 4; size += 1) {
    for (const raw of enumerateOrderedForests(size)) {
      const tree = createTree(stringTree(raw))
      const ids = tree.preorder().ids
      const events = [...MOVES, ...ids.flatMap((id) => [
        { type: 'focus', id },
        { type: 'toggle-select', id },
        { type: 'set-expanded', id, open: true },
        { type: 'set-expanded', id, open: false },
      ])]
      const selections = size < 4 ? [...powerset(ids)] : [[], ...ids.map((id) => [id])]
      for (const expanded of powerset(ids.filter((id) => tree.isLeaf(id) === false))) {
        for (const current of [null, ...tree.visible(expanded).ids]) {
          for (const selected of selections) {
            const state = createTreeViewState(tree, { expanded, current, selected })
            assert.deepEqual(stateObservation(state), stateObservation(createReferenceTreeViewState(tree, { expanded, current, selected })))
            states += 1
            for (const selectionMode of ['multiple', 'single']) {
              for (const eligible of [undefined, (id) => id !== 'i0', (id) => id === 'i1']) {
                const policies = { selectionMode, ...(eligible === undefined ? {} : { eligible }) }
                for (const event of events) {
                  const result = applyTreeViewEvent(tree, state, event, policies)
                  assert.deepEqual(resultObservation(result), referenceResultObservation(applyReferenceTreeViewEvent(tree, state, event, policies)))
                  transitions += 1
                  if (!result.ok) continue
                  assertState(tree, result.value.state)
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
  assert.equal(states, 5_536)
  assert.equal(transitions, 744_384)
})

test('a branch opens and closes wherever it stands, and the cursor stays while its row is shown', () => {
  const tree = createTree(FAMILY)
  const closed = createTreeViewState(tree, { current: 'root' })
  const inner = unwrap(applyTreeViewEvent(tree, closed, { type: 'set-expanded', id: 'child', open: true }))
  assert.deepEqual([inner.state.expansion.ids, inner.state.cursor.current, inner.commands], [['child'], 'root', []])
  assert.equal(unwrap(applyTreeViewEvent(tree, inner.state, { type: 'set-expanded', id: 'child', open: true })).state, inner.state)

  const deep = createTreeViewState(tree, { expanded: ['root', 'child'], current: 'leaf', selected: ['second'] })
  const above = unwrap(applyTreeViewEvent(tree, deep, { type: 'set-expanded', id: 'child', open: false }))
  assert.deepEqual([above.state.cursor.current, above.commands], ['child', [{ type: 'focus', id: 'child' }]])
  const far = unwrap(applyTreeViewEvent(tree, deep, { type: 'set-expanded', id: 'root', open: false }))
  assert.deepEqual([far.state.expansion.ids, far.state.cursor.current], [['child'], 'root'], 'an inner branch stays open in a closed one')

  const fresh = unwrap(applyTreeViewEvent(tree, createTreeViewState(tree), { type: 'set-expanded', id: 'root', open: true }))
  assert.deepEqual([fresh.state.cursor.current, fresh.commands], ['root', []], 'a first press on a branch starts there and moves no focus')
})

test('a first arrow key enters at the chosen row', () => {
  const tree = createTree(FAMILY)
  const chosen = createTreeViewState(tree, { selected: ['second'] })
  for (const event of ['next', 'previous']) {
    assert.equal(unwrap(applyTreeViewEvent(tree, chosen, event)).state.cursor.current, 'second')
  }
  const hidden = createTreeViewState(tree, { selected: ['leaf'] })
  assert.equal(unwrap(applyTreeViewEvent(tree, hidden, 'next')).state.cursor.current, 'root')
  assert.equal(unwrap(applyTreeViewEvent(tree, hidden, 'previous')).state.cursor.current, 'second')
})

test('no direct event acts on a disabled row, and a disabled current row keeps its branch as it is', () => {
  const tree = createTree(FAMILY)
  const policies = { eligible: (id) => id !== 'root' }
  const state = createTreeViewState(tree, { current: 'root' })
  for (const event of [{ type: 'focus', id: 'root' }, { type: 'toggle-select', id: 'root' }, { type: 'set-expanded', id: 'root', open: true }, 'toggle-select']) {
    assert.equal(applyTreeViewEvent(tree, state, event, policies).error.code, 'tree-view-target-ineligible')
  }
  assert.equal(unwrap(applyTreeViewEvent(tree, state, 'right', policies)).state, state)
})

test('tree-view right and left separate expansion from focus movement', () => {
  const tree = createTree([
    { id: 'root', parentID: null },
    { id: 'child', parentID: 'root' },
    { id: 'leaf', parentID: 'child' },
  ])
  const root = createTreeViewState(tree, { current: 'root' })
  const opened = unwrap(applyTreeViewEvent(tree, root, 'right'))
  assert.deepEqual(opened.state.expansion.ids, ['root'])
  assert.equal(opened.state.cursor.current, 'root')
  assert.deepEqual(opened.commands, [])

  const child = unwrap(applyTreeViewEvent(tree, opened.state, 'right'))
  assert.equal(child.state.cursor.current, 'child')
  assert.deepEqual(child.commands, [{ type: 'focus', id: 'child' }])

  const returned = unwrap(applyTreeViewEvent(tree, child.state, 'left'))
  assert.equal(returned.state.cursor.current, 'root')
  const closed = unwrap(applyTreeViewEvent(tree, returned.state, 'left'))
  assert.deepEqual(closed.state.expansion.ids, [])
  assert.equal(closed.state.cursor.current, 'root')

  const selected = unwrap(applyTreeViewEvent(tree, child.state, 'toggle-select'))
  assert.deepEqual(selected.state.selection.selected, ['child'])
  assert.equal(selected.state.cursor.current, 'child')
})

test('tree-view eligibility skips disabled visible nodes and rejects direct targeting', () => {
  const tree = createTree([
    { id: 'root', parentID: null },
    { id: 'disabled', parentID: null },
    { id: 'target', parentID: null },
  ])
  const state = createTreeViewState(tree, { current: 'root' })
  const policies = { eligible: (id) => id !== 'disabled' }
  const moved = unwrap(applyTreeViewEvent(tree, state, 'next', policies))
  assert.equal(moved.state.cursor.current, 'target')
  const direct = applyTreeViewEvent(tree, state, { type: 'toggle-select', id: 'disabled' }, policies)
  assert.equal(direct.ok, false)
  assert.equal(direct.error.code, 'tree-view-target-ineligible')
})

test('tree-view rejects hidden cursors and unknown events atomically', () => {
  const tree = createTree([
    { id: 'root', parentID: null },
    { id: 'child', parentID: 'root' },
  ])
  assert.equal(tryCreateTreeViewState(tree, { current: 'child' }).error.code, 'tree-view-cursor-hidden')
  const empty = createTreeViewState(tree)
  assert.equal(applyTreeViewEvent(tree, empty, 'toggle-select').error.code, 'no-cursor')
  assert.equal(applyTreeViewEvent(tree, empty, 'unknown').error.code, 'invalid-tree-view-event')

  const hidden = Object.freeze({ ...empty, cursor: Object.freeze({ current: 'child' }) })
  const result = applyTreeViewEvent(tree, hidden, 'next')
  assert.equal(result.ok, false)
  assert.equal(result.error.code, 'tree-view-cursor-hidden')
  assert.equal(hidden.cursor.current, 'child')
  assert.deepEqual(hidden.expansion.ids, [])
})

function stringTree(nodes) {
  return nodes.map(({ id, parentID }) => ({
    id: `i${id}`,
    parentID: parentID === null ? null : `i${parentID}`,
  }))
}

function assertState(tree, state) {
  const visible = tree.visible(state.expansion).ids
  assert.equal(state.cursor.current === null || visible.includes(state.cursor.current), true)
  assert.equal(state.selection.selected.every((id) => tree.has(id)), true)
}

function stateObservation(state) {
  return {
    expanded: state.expansion.ids,
    current: state.cursor.current,
    selected: state.selection.selected,
    anchor: state.selection.anchor,
  }
}

function resultObservation(result) {
  return result.ok
    ? { ok: true, ...stateObservation(result.value.state), commands: result.value.commands }
    : { ok: false, errorClass: result.error.class, errorCode: result.error.code }
}

function referenceResultObservation(result) {
  return result.ok
    ? { ok: true, ...stateObservation(result.value.state), commands: result.value.commands }
    : { ok: false, errorClass: result.errorClass, errorCode: result.errorCode }
}

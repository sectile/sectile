/* Composite evidence: the columns of a cascade always show the highlighted item, through every event and owner step */
import assert from 'node:assert/strict'
import test from 'node:test'
import {
  applyCascadeListEvent, cascadeListIntent, createCascadeListState, getCascadeListColumns,
  isCascadeListSelectable, reconcileCascadeListState, synchronizeCascadeListState, tryCreateCascadeListState,
} from '../../.verification-dist/cascade-list.js'
import { createTree } from '../../.verification-dist/structures/tree.js'
import { powerset, unwrap } from '../support.mjs'

const nodes = [
  { id: 'x', parentID: null }, { id: 'y', parentID: null }, { id: 'z', parentID: null },
  { id: 'x1', parentID: 'x' }, { id: 'x2', parentID: 'x' }, { id: 'y1', parentID: 'y' },
  { id: 'x1a', parentID: 'x1' }, { id: 'x1b', parentID: 'x1' },
]
const tree = createTree(nodes)
const all = nodes.map((node) => node.id)
const events = ['next', 'previous', 'first', 'last', 'left', 'right', 'select',
  ...all.flatMap((id) => [{ type: 'focus', id }, { type: 'select', id }])]

function assertShown(owner, state, context) {
  const columns = getCascadeListColumns(owner, state)
  if (state.highlighted !== null) assert.equal(columns.flat().includes(state.highlighted), true, context)
  for (const [index, id] of state.path.entries()) {
    assert.equal(owner.isLeaf(id), false, context)
    assert.equal(owner.parentOf(id), state.path[index - 1] ?? null, context)
  }
}

/** Every state that a person can reach, and every state that an owner can create. */
function everyState(owner, policies) {
  const queue = [null, ...owner.preorder().ids].flatMap((value) =>
    [undefined, null, ...owner.preorder().ids].map((highlighted) => createCascadeListState(owner, { value, highlighted })))
  const seen = new Map(queue.map((state) => [JSON.stringify(state), state]))
  for (const state of seen.values()) {
    for (const event of events) {
      const result = applyCascadeListEvent(owner, state, event, policies)
      if (result.ok && !seen.has(JSON.stringify(result.value.state))) seen.set(JSON.stringify(result.value.state), result.value.state)
    }
  }
  return [...seen.values()]
}

/** The rules of a cascade as sentences about plain lists of nodes. */
function expected({ value, highlighted, path }, event, { usable, picks }) {
  const above = (id) => { const { parentID } = nodes.find((node) => node.id === id); return parentID === null ? [] : [...above(parentID), parentID] }
  const below = (parent) => nodes.filter(({ parentID }) => parentID === parent).map(({ id }) => id)
  const beside = (id) => below(above(id).at(-1) ?? null)
  const stay = { value, highlighted, path, commands: [] }
  const go = (id, open) => ({ value, highlighted: id, path: open, commands: [{ type: 'focus', id }] })
  // The column of an item that a person moves to stays open, and the columns of the items beside it close.
  const move = (id) => id === undefined ? stay : go(id, [...above(id), id].every((branch, index) => path[index] === branch) ? [...above(id), id] : above(id))
  const open = (id) => go(below(id).find(usable) ?? id, [...above(id), id])
  const start = (from) => {
    const columns = [null, ...path].reverse().map((branch) => below(branch).filter(usable))
    return move([highlighted, value].find((id) => id !== null && usable(id)) ?? columns.find((column) => column.length > 0)?.at(from))
  }
  if (event === 'first' || event === 'last') {
    const column = highlighted === null ? below(path.at(-1) ?? null) : beside(highlighted)
    return move(column.filter(usable).at(event === 'first' ? 0 : -1))
  }
  if (highlighted === null && typeof event === 'string' && event !== 'select') return start(event === 'previous' ? -1 : 0)
  if (event === 'next' || event === 'previous') {
    const column = beside(highlighted), place = column.indexOf(highlighted)
    return move(event === 'next' ? column.slice(place + 1).find(usable) : column.slice(0, place).findLast(usable))
  }
  if (event === 'left') {
    if (path.includes(highlighted)) return go(highlighted, above(highlighted))
    for (const branch of above(highlighted).reverse()) {
      const column = beside(branch), place = column.indexOf(branch)
      const target = usable(branch) ? branch : column.slice(place).find(usable) ?? column.slice(0, place).findLast(usable)
      if (target !== undefined) return go(target, above(target))
    }
    return stay
  }
  const id = typeof event === 'object' ? event.id : highlighted
  if (id === null) return 'no-cursor'
  if (!usable(id)) return 'cascade-list-target-disabled'
  if (event.type === 'focus') return move(id)
  const leaf = below(id).length === 0
  if (event === 'right') return leaf ? stay : open(id)
  if (picks(id, leaf)) return { value: id, highlighted: id, path: above(id), commands: [{ type: 'select-value', id }] }
  return leaf ? 'cascade-list-target-unselectable' : open(id)
}

test('every event in every state does what the sentences of the model say', () => {
  let steps = 0
  const columns = [['x', 'y', 'z'], ['x1', 'x2'], ['x1a', 'x1b'], ['x', 'y', 'z', 'x1', 'x2'], all]
  for (const blocked of [...[...powerset(all)].filter((ids) => ids.length <= 2), ...columns]) {
    for (const selectable of [undefined, (id) => id === 'x' || id === 'x1a']) {
      const usable = (id) => !blocked.includes(id), policies = { eligible: usable, ...(selectable === undefined ? {} : { selectable }) }
      for (const state of everyState(tree, policies)) for (const event of events) {
        const result = applyCascadeListEvent(tree, state, event, policies)
        const actual = result.ok ? { ...result.value.state, commands: result.value.commands } : result.error.code
        assert.deepEqual(actual, expected(state, event, { usable, picks: selectable ?? ((_, leaf) => leaf) }), JSON.stringify({ blocked, state, event }))
        steps += 1
      }
    }
  }
  assert.ok(steps > 100_000, `${steps} steps`)
})

test('the highlighted item is always in a column, and only a pick changes the value', () => {
  let steps = 0
  for (const blocked of [null, ...all]) {
    for (const selectable of [undefined, () => true, (id) => id === 'x']) {
      const policies = { eligible: (id) => id !== blocked, ...(selectable === undefined ? {} : { selectable }) }
      for (const state of everyState(tree, policies)) {
        for (const event of events) {
          const context = JSON.stringify({ blocked, selectable: selectable?.toString(), state, event })
          const result = applyCascadeListEvent(tree, state, event, policies)
          steps += 1
          const intent = cascadeListIntent(tree, event, { ...policies, highlighted: state.highlighted })
          if (!result.ok) {
            assert.equal(result.error.class, 'transition-rejection', context)
            continue
          }
          const next = result.value.state
          assertShown(tree, next, context)
          const picks = result.value.commands.filter((command) => command.type === 'select-value')
          assert.equal(picks.length, intent === 'mutate' ? 1 : 0, context)
          if (picks.length === 0) assert.equal(next.value, state.value, context)
          else {
            assert.equal(next.value, picks[0].id, context)
            assert.equal(isCascadeListSelectable(tree, picks[0].id, policies), true, context)
          }
          if (next.highlighted !== state.highlighted) assert.notEqual(next.highlighted, blocked, context)
        }
      }
    }
  }
  assert.equal(steps > 10_000, true)
})

test('a branch opens the same way by the arrow key, by a click and by Enter', () => {
  for (const id of ['x', 'y', 'x1']) {
    for (const blocked of [null, 'x1', 'y1', 'x1a', 'x1b']) {
      if (blocked === id) continue
      const policies = { eligible: (item) => item !== blocked }
      const state = createCascadeListState(tree, { highlighted: id })
      const ways = ['right', 'select', { type: 'select', id }].map((event) => unwrap(applyCascadeListEvent(tree, state, event, policies)))
      for (const way of ways) assert.deepEqual(way, ways[0])
      assert.equal(ways[0].state.path.at(-1), id)
      assert.deepEqual(ways[0].commands, [{ type: 'focus', id: ways[0].state.highlighted }])
      // Nothing usable is below, so the person stays on the branch, whose column is open.
      const below = tree.childrenOf(id).ids.find((item) => item !== blocked)
      assert.equal(ways[0].state.highlighted, below ?? id)
    }
  }
})

test('the left arrow always gets back to the first column', () => {
  for (const blocked of [null, ...all]) {
    const policies = { eligible: (id) => id !== blocked }
    for (const state of everyState(tree, policies)) {
      let current = state.highlighted === null ? unwrap(applyCascadeListEvent(tree, state, 'left', policies)).state : state
      for (let press = 0; press < 6; press += 1) current = unwrap(applyCascadeListEvent(tree, current, 'left', policies)).state
      assert.equal(tree.roots.contains(current.highlighted), true, JSON.stringify({ blocked, state }))
      // Its own column is closed too, so the next arrow key opens it again.
      assert.equal(current.path.includes(current.highlighted), false)
    }
  }
})

test('an owner step keeps the highlighted item in a column when the items change', () => {
  const trees = all.map((gone) => {
    const left = new Set(all)
    for (const node of nodes) if (node.id === gone || !left.has(node.parentID) && node.parentID !== null) left.delete(node.id)
    return createTree(nodes.filter((node) => left.has(node.id)))
  })
  trees.push(createTree([]), createTree(nodes.map((node) => node.id === 'x1' ? { ...node, parentID: 'y' } : node)))
  for (const state of everyState(tree, {})) {
    for (const owner of trees) {
      const present = [undefined, null, ...owner.preorder().ids]
      for (const value of present) {
        for (const highlighted of present) {
          for (const focused of [false, true]) {
            const input = { focused, ...(value === undefined ? {} : { value }), ...(highlighted === undefined ? {} : { highlighted }) }
            const context = JSON.stringify({ state, items: owner.preorder().ids, input })
            const next = unwrap(synchronizeCascadeListState(owner, state, input))
            assertShown(owner, next, context)
            const kept = state.value !== null && owner.has(state.value) ? state.value : null
            assert.equal(next.value, value === undefined ? kept : value, context)
            if (highlighted !== undefined) assert.equal(next.highlighted, highlighted, context)
            else if (value !== undefined && value !== null && value !== state.value && !focused) assert.equal(next.highlighted, value, context)
            else if (state.highlighted === null || owner.has(state.highlighted)) assert.equal(next.highlighted, state.highlighted, context)
            assert.equal(unwrap(synchronizeCascadeListState(owner, next, input)), next, context)
          }
        }
      }
    }
  }
})

test('a refused highlight keeps its own columns, and a refused value keeps the open ones', () => {
  for (const state of everyState(tree, {})) {
    for (const event of events) {
      const result = applyCascadeListEvent(tree, state, event)
      if (!result.ok) continue
      const proposed = result.value.state
      for (const value of [false, true]) {
        for (const highlighted of [false, true]) {
          const next = reconcileCascadeListState(tree, state, proposed, { value, highlighted })
          const context = JSON.stringify({ state, proposed, value, highlighted, next })
          assertShown(tree, next, context)
          assert.equal(next.value, (value ? state : proposed).value, context)
          assert.equal(next.highlighted, (highlighted ? state : proposed).highlighted, context)
          if (!highlighted) assert.deepEqual(next.path, proposed.path, context)
        }
      }
    }
  }
})

test('a path that hides the highlighted item is refused', () => {
  assert.equal(tryCreateCascadeListState(tree, { highlighted: 'x1a', path: ['x'] }).error.code, 'invalid-cascade-list-path')
  assert.deepEqual(createCascadeListState(tree, { value: 'y1', highlighted: 'x1a' }).path, ['x', 'x1'])
  assert.deepEqual(createCascadeListState(tree, { value: 'x1a', highlighted: 'z' }).path, ['x', 'x1'])
})

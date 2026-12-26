import assert from 'node:assert/strict'
import test from 'node:test'
import {
  applySequenceReorderEvent,
  applyTreeReorderEvent,
  canMoveTreeReorderNode,
  canMoveTreeReorderNodes,
  createSequenceReorderState,
  createTreeReorderState,
  tryCreateTreeReorderState,
  getSequenceReorderOrder,
  getTreeReorderHierarchy,
  getTreeReorderCohort,
  getSequenceReorderCohort,
  stepSequenceReorder,
  stepTreeReorder,
  synchronizeTreeReorderState,
} from '../../.verification-dist/reorder.js'

/** Every subset of the items, each in every order. */
function selections(items) {
  const all = [[]]
  const extend = (chosen, rest) => rest.forEach((item, index) => {
    const next = [...chosen, item]
    all.push(next)
    extend(next, rest.filter((_, other) => other !== index))
  })
  extend([], items)
  return all
}

/** The plain rule: take the items out, then put them before the first item from the anchor on that stayed. */
function movedOrder(order, ids, beforeID) {
  const rest = order.filter(id => !ids.includes(id))
  const anchor = beforeID === null ? undefined : order.slice(order.indexOf(beforeID)).find(id => !ids.includes(id))
  const at = anchor === undefined ? rest.length : rest.indexOf(anchor)
  return [...rest.slice(0, at), ...ids, ...rest.slice(at)]
}

function patched(order, patch) {
  const next = [...order]
  if (patch.type === 'move') next.splice(patch.to, 0, ...next.splice(patch.from, patch.count))
  else next.splice(patch.index, patch.deleteCount, ...patch.inserted)
  return next
}

test('ORD-01: every group of up to five items moves before every anchor as taking out and putting in', () => {
  let moved = 0, stayed = 0, single = 0
  for (let size = 0; size <= 5; size++) {
    const order = Array.from({ length: size }, (_, index) => `i${index}`), state = createSequenceReorderState(order)
    for (const ids of selections(order)) for (const beforeID of [...order, null]) {
      const expected = movedOrder(order, ids, beforeID), label = JSON.stringify({ order, ids, beforeID })
      const { state: next, commands } = applySequenceReorderEvent(state, { type: 'move-items', ids, beforeID }).value
      assert.deepEqual(next.ids, expected, label)
      if (expected.every((id, index) => id === order[index])) {
        assert.equal(next, state, label); assert.deepEqual(commands, [], label); stayed++
        continue
      }
      moved++
      assert.equal(commands.length, 1, label)
      const [{ type, patch }] = commands
      assert.equal(type, 'sequence-order-changed')
      assert.deepEqual(patched(order, patch), expected, label)
      const from = order.indexOf(ids[0]), together = ids.every((id, index) => order[from + index] === id)
      assert.equal(patch.type, together ? 'move' : 'splice', label)
      if (together) { assert.deepEqual([patch.from, patch.count], [from, ids.length], label); single++ }
      else {
        assert.equal(patch.inserted.length, patch.deleteCount, label)
        assert.notEqual(patch.inserted[0], order[patch.index], label)
        assert.notEqual(patch.inserted.at(-1), order[patch.index + patch.deleteCount - 1], label)
      }
    }
  }
  assert.ok(moved > 1000 && stayed > 100 && single > 50, JSON.stringify({ moved, stayed, single }))
})

test('ORD-01: a move of one item is a move of a group of one', () => {
  const order = ['a', 'b', 'c', 'd'], state = createSequenceReorderState(order)
  const same = (event, move) => {
    const single = applySequenceReorderEvent(state, event).value, group = applySequenceReorderEvent(state, { type: 'move-items', ...move }).value
    assert.deepEqual([single.state.ids, single.commands], [group.state.ids, group.commands], JSON.stringify(event))
  }
  for (const id of order) {
    same({ type: 'move-to-start', id }, { ids: [id], beforeID: 'a' })
    same({ type: 'move-to-end', id }, { ids: [id], beforeID: null })
    for (const targetID of order) {
      same({ type: 'move-before', id, targetID }, { ids: [id], beforeID: targetID })
      same({ type: 'move-after', id, targetID }, { ids: [id], beforeID: targetID === id ? id : order[order.indexOf(targetID) + 1] ?? null })
    }
  }
})

test('ORD-02: a sequence refuses unknown, repeated and malformed moves without a change', () => {
  const state = createSequenceReorderState(['a', 'b', 'c'])
  for (const [event, code] of [
    [{ type: 'move-items', ids: ['a', 'x'], beforeID: null }, 'reorder-id-missing'],
    [{ type: 'move-items', ids: ['a'], beforeID: 'x' }, 'reorder-id-missing'],
    [{ type: 'move-items', ids: [], beforeID: 'x' }, 'reorder-id-missing'],
    [{ type: 'move-items', ids: ['a', 'a'], beforeID: null }, 'reorder-ids-duplicate'],
    [{ type: 'move-items', ids: ['a', 'b', 'c', 'a'], beforeID: null }, 'reorder-ids-duplicate'],
    [{ type: 'move-items', ids: 'a', beforeID: null }, 'invalid-reorder-event'],
    [{ type: 'move-items', beforeID: null }, 'invalid-reorder-event'],
    [{ type: 'move-to-start', id: 'x' }, 'reorder-id-missing'],
    [{ type: 'move-after', id: 'a', targetID: 'x' }, 'reorder-id-missing'],
    [{ type: 'move-sideways', id: 'a' }, 'invalid-reorder-event'],
    [undefined, 'invalid-reorder-event'],
  ]) {
    const refused = applySequenceReorderEvent(state, event)
    assert.equal(refused.ok, false, JSON.stringify(event)); assert.equal(refused.error.code, code, JSON.stringify(event))
    assert.deepEqual(state.ids, ['a', 'b', 'c'])
  }
})

test('a cohort keeps the order of the list and leaves out what is not there', () => {
  const order = ['a', 'b', 'c', 'd'], state = createSequenceReorderState(order)
  for (const ids of selections([...order, 'gone'])) {
    assert.deepEqual(getSequenceReorderCohort(state, [...ids, ...ids]), order.filter(id => ids.includes(id)))
  }
  const tree = createTreeReorderState([{ id: 'p', parentID: null }, { id: 'q', parentID: null }, { id: 'a', parentID: 'p' }, { id: 'b', parentID: 'q' }])
  assert.deepEqual(getTreeReorderCohort(tree, ['gone', 'b', 'a', 'gone', 'b']), ['a', 'b'])
  assert.deepEqual(getTreeReorderCohort(tree, ['b', 'q', 'gone', 'a']), ['a', 'q'])
  assert.deepEqual(getTreeReorderCohort(tree, ['gone']), [])
})

test('steps walk every place among the items that stay, from where the first asked item stands', () => {
  const order = ['a', 'b', 'c', 'd', 'e'], state = createSequenceReorderState(order)
  for (const ids of selections(order).filter(ids => ids.length > 0)) for (const beforeID of [...order, null]) {
    const rest = order.filter(id => !ids.includes(id)), places = [...rest, null]
    const start = { type: 'move-items', ids, beforeID }, label = JSON.stringify(start)
    const at = beforeID === null ? rest.length : places.indexOf(order.slice(order.indexOf(beforeID)).find(id => !ids.includes(id)) ?? null)
    const step = (move, name) => stepSequenceReorder(state, move, name)?.beforeID
    assert.equal(step(start, 'first'), places[0], label); assert.equal(step(start, 'last'), null, label)
    assert.equal(step(start, 'stay'), places[at], label); assert.equal(step(start, 'sideways'), undefined, label)
    assert.equal(step(start, 'previous'), at === 0 ? undefined : places[at - 1], label)
    assert.equal(step(start, 'next'), at === rest.length ? undefined : places[at + 1], label)
    const walked = []
    for (let move = stepSequenceReorder(state, start, 'first'); move !== null; move = stepSequenceReorder(state, move, 'next')) {
      walked.push(move.beforeID)
      assert.deepEqual(applySequenceReorderEvent(state, move).value.state.ids, movedOrder(order, ids, move.beforeID), label)
    }
    assert.deepEqual(walked, places, label)
  }
  for (const move of [{ ids: [], beforeID: null }, { ids: ['x'], beforeID: null }, { ids: ['a'], beforeID: 'x' }]) {
    assert.equal(stepSequenceReorder(state, { type: 'move-items', ...move }, 'first'), null)
  }
})

/** Every forest of `size` nodes, as the parent of each node, where a parent comes before its children. */
function forests(size) {
  let all = [[]]
  for (let index = 0; index < size; index++) all = all.flatMap(parents => [null, ...parents.keys()].map(parent => [...parents, parent]))
  return all.map(parents => parents.map((parent, index) => ({ id: `n${index}`, parentID: parent === null ? null : `n${parent}`, label: `Node ${index}` })))
}
const ancestors = (nodes, id) => {
  const path = []
  for (let at = id; at !== null; at = nodes.find(node => node.id === at).parentID) path.push(at)
  return path
}
const childIDs = (nodes, parentID) => nodes.filter(node => node.parentID === parentID).map(node => node.id)

test('ORD-03 ORD-04: every group in every small forest moves as taking out and putting in, or is refused for its reason', () => {
  const counts = {}
  for (let size = 1; size <= 4; size++) for (const forest of forests(size)) for (const nodes of [forest, [...forest].reverse()]) {
    const state = createTreeReorderState(nodes), ids = nodes.map(node => node.id)
    for (const moved of selections(ids).filter(moved => moved.length < 4)) for (const parentID of [...ids, null]) for (const beforeID of [...ids, null]) {
      const event = { type: 'move-nodes', ids: moved, parentID, beforeID }, label = JSON.stringify({ nodes, event })
      const under = ancestors(nodes, parentID ?? ids[0])
      const code = beforeID !== null && nodes.find(node => node.id === beforeID).parentID !== parentID ? 'reorder-tree-sibling-invalid'
        : parentID !== null && moved.some(id => under.includes(id)) ? 'reorder-tree-cycle'
          : moved.some(id => ancestors(nodes, id).slice(1).some(parent => moved.includes(parent))) ? 'reorder-tree-move-overlap' : undefined
      const result = applyTreeReorderEvent(state, event)
      assert.equal(result.ok ? undefined : result.error.code, code, label)
      assert.equal(canMoveTreeReorderNodes(state, event), code === undefined, label)
      if (moved.length === 1) {
        const single = applyTreeReorderEvent(state, { type: 'move-node', id: moved[0], parentID, beforeID })
        assert.deepEqual(single.ok ? single.value.state.nodes : single.error, result.ok ? result.value.state.nodes : result.error, label)
        assert.equal(canMoveTreeReorderNode(state, { type: 'move-node', id: moved[0], parentID, beforeID }), code === undefined, label)
      }
      counts[code ?? 'moved'] = (counts[code ?? 'moved'] ?? 0) + 1
      if (code !== undefined) continue
      const next = result.value.state, tree = getTreeReorderHierarchy(next)
      const siblings = childIDs(nodes, parentID), stay = siblings.filter(id => !moved.includes(id))
      const anchor = beforeID === null ? undefined : siblings.slice(siblings.indexOf(beforeID)).find(id => !moved.includes(id))
      const at = anchor === undefined ? stay.length : stay.indexOf(anchor)
      const expected = [...stay.slice(0, at), ...moved, ...stay.slice(at)]
      const changed = moved.length > 0 && JSON.stringify(expected) !== JSON.stringify(siblings)
      assert.equal(next === state, !changed, label)
      assert.deepEqual(result.value.commands, changed ? [{ type: 'tree-order-changed', nodes: next.nodes }] : [], label)
      for (const parent of [...ids, null]) {
        const children = parent === parentID ? expected : childIDs(nodes, parent).filter(id => !moved.includes(id))
        assert.deepEqual([...(parent === null ? tree.roots : tree.childrenOf(parent)).ids], children, label)
      }
      assert.equal(next.nodes.length, nodes.length, label)
      for (const node of next.nodes) {
        const before = state.nodes.find(other => other.id === node.id)
        if (before.parentID === node.parentID) assert.equal(node, before, label)
        else assert.deepEqual(node, { ...before, parentID }, label)
      }
    }
  }
  assert.ok(Object.values(counts).length === 4 && Object.values(counts).every(count => count > 1000), JSON.stringify(counts))
})

test('tree steps name the nearest place that the policies allow, each judged from the state', () => {
  const seen = { allowed: 0, refused: 0, none: 0, passed: 0 }
  for (const nodes of forests(4)) {
    const state = createTreeReorderState(nodes), ids = nodes.map(node => node.id)
    const parentOf = id => nodes.find(node => node.id === id).parentID
    for (const id of ids) for (const parentID of [...ids, null]) for (const beforeID of [...childIDs(nodes, parentID), null]) {
      if (parentID !== null && ancestors(nodes, parentID).includes(id)) continue
      const stay = parent => childIDs(nodes, parent).filter(child => child !== id)
      const siblings = childIDs(nodes, parentID), anchor = beforeID === null ? undefined : siblings.slice(siblings.indexOf(beforeID)).find(other => other !== id)
      const places = [...stay(parentID), null], at = anchor === undefined ? places.length - 1 : places.indexOf(anchor)
      const outward = [], beside = { 'previous-parent': [], 'next-parent': [] }
      for (let parent = parentID; parent !== null; parent = parentOf(parent)) {
        const order = childIDs(nodes, parentOf(parent))
        outward.push([parentOf(parent), order.slice(order.indexOf(parent) + 1).find(other => other !== id) ?? null])
      }
      if (parentID !== null) {
        const order = childIDs(nodes, parentOf(parentID)), index = order.indexOf(parentID)
        beside['previous-parent'] = order.slice(0, index).reverse().filter(other => other !== id).map(parent => [parent, null])
        beside['next-parent'] = order.slice(index + 1).filter(other => other !== id).map(parent => [parent, null])
      }
      const candidates = {
        first: [[parentID, places[0]]], last: [[parentID, null]], stay: [[parentID, places[at]]], sideways: [],
        previous: at === 0 ? [] : [[parentID, places[at - 1]]], next: at === places.length - 1 ? [] : [[parentID, places[at + 1]]],
        inward: at === 0 ? [] : [[places[at - 1], null]], outward, ...beside,
      }
      for (const refused of [undefined, ...ids, null]) for (const [step, all] of Object.entries(candidates)) {
        const asked = []
        const policies = refused === undefined ? undefined : { canMove: move => { asked.push(move.previousParentID); return move.parentID !== refused } }
        const move = { type: 'move-nodes', ids: [id], parentID, beforeID }, label = JSON.stringify({ nodes, move, step, refused })
        const found = refused === undefined ? all[0] : all.find(([parent]) => parent !== refused), result = stepTreeReorder(state, { move, step }, policies)
        const expected = found ?? all[0]
        if (expected === undefined) { assert.equal(result, null, label); seen.none++; continue }
        assert.deepEqual(result, { move: { type: 'move-nodes', ids: [id], parentID: expected[0], beforeID: expected[1] }, allowed: found !== undefined }, label)
        assert.ok(asked.every(parent => parent === parentOf(id)), label)
        assert.equal(applyTreeReorderEvent(state, result.move, policies).ok, result.allowed, label)
        seen[result.allowed ? 'allowed' : 'refused']++
        if (found !== undefined && found !== all[0]) seen.passed++
      }
    }
  }
  assert.ok(Object.values(seen).every(count => count > 50), JSON.stringify(seen))
})

test('a step carries a group along and passes over the nodes that move', () => {
  const state = createTreeReorderState([{ id: 'todo', parentID: null }, { id: 'doing', parentID: null }, { id: 'done', parentID: null },
    ...['a', 'b', 'c', 'd'].map(id => ({ id, parentID: 'todo' })), { id: 'e', parentID: 'done' }])
  const from = { type: 'move-nodes', ids: ['a', 'c'], parentID: 'todo', beforeID: 'a' }
  const place = (step, policies) => { const next = stepTreeReorder(state, { move: from, step }, policies); return next && [next.move.parentID, next.move.beforeID, next.allowed] }
  assert.deepEqual(place('next'), ['todo', 'd', true])
  assert.equal(place('previous'), null)
  assert.deepEqual(place('next-parent'), ['doing', null, true])
  assert.deepEqual(place('next-parent', { capacity: parent => parent === 'doing' ? 1 : undefined }), ['done', null, true])
  assert.deepEqual(place('next-parent', { capacity: () => 1 }), ['doing', null, false])
  assert.deepEqual(place('outward'), [null, 'doing', true])
  assert.deepEqual(place('outward', { preserveRoots: true }), [null, 'doing', false])
  assert.deepEqual(place('next', { maxDepth: -1 }), ['todo', 'd', false])
  assert.equal(stepTreeReorder(state, { move: { ...from, ids: ['todo'], parentID: 'a' }, step: 'first' }), null)
  assert.equal(stepTreeReorder(state, { move: { ...from, ids: [] }, step: 'last' }), null)
})

test('tree batch admission checks only the moved roots and does not construct a next tree', () => {
  const state = createTreeReorderState([
    { id: 'parent', parentID: null },
    { id: 'child', parentID: 'parent' },
    { id: 'other', parentID: null },
    { id: 'target', parentID: null },
    ...Array.from({ length: 4096 }, (_, index) => ({ id: index, parentID: null })),
  ])
  const hierarchy = getTreeReorderHierarchy(state)
  const cohort = getTreeReorderCohort(state, ['child', 'other', 'parent'])
  assert.deepEqual(cohort, ['parent', 'other'])
  const event = { type: 'move-nodes', ids: cohort, parentID: 'target' }
  let policyCalls = 0, writes = 0
  const set = Map.prototype.set
  Map.prototype.set = function (...args) { writes++; return set.apply(this, args) }
  try {
    for (let index = 0; index < 100; index++) {
      assert.equal(canMoveTreeReorderNodes(state, event, { canMove() { policyCalls++; return true } }), true)
    }
  } finally { Map.prototype.set = set }
  assert.equal(policyCalls, 200)
  assert.equal(writes, 0)
  assert.equal(getTreeReorderHierarchy(state), hierarchy)
  assert.equal(canMoveTreeReorderNodes(state, { ...event, ids: ['child', 'parent'] }), false)
})
test('Reorder borrows canonical owners and revalidates structural caller states', () => {
  const ids = ['a', 'b', 'c']
  const state = createSequenceReorderState(ids)
  const order = getSequenceReorderOrder(state)
  assert.equal(order, getSequenceReorderOrder(state))
  assert.equal(order.ids, state.ids)
  assert.equal(order.indexOf('c'), 2)
  const next = applySequenceReorderEvent(state, { type: 'move-to-start', id: 'c' }).value.state
  assert.equal(getSequenceReorderOrder(next).indexOf('c'), 0)
  assert.equal(order.indexOf('c'), 2)
  const external = { ids }
  assert.deepEqual(getSequenceReorderOrder(external).ids, ids)
  ids.reverse()
  assert.equal(getSequenceReorderOrder(external).indexOf('c'), 0)
  ids.push('a')
  assert.throws(() => getSequenceReorderOrder(external))

  const nodes = [{ id: 'root', parentID: null }, { id: 'a', parentID: 'root' }, { id: 'b', parentID: 'root' }]
  const treeState = createTreeReorderState(nodes)
  const tree = getTreeReorderHierarchy(treeState)
  assert.equal(tree, getTreeReorderHierarchy(treeState))
  assert.equal(tree.childrenOf('root'), tree.childrenOf('root'))
  assert.equal(tree.childrenOf('root').indexOf('b'), 1)
  assert.equal(tree.depthOf('b'), 1)
  nodes[2] = { id: 'b', parentID: null }
  assert.equal(getTreeReorderHierarchy({ nodes }).depthOf('b'), 0)
  assert.equal(tree.depthOf('b'), 1)
  nodes[0] = { id: 'root', parentID: 'a' }
  assert.throws(() => getTreeReorderHierarchy({ nodes }))
})

test('tree movement availability borrows admission without changing state or bypassing policy', () => {
  const state = createTreeReorderState([{ id: 'left', parentID: null }, { id: 'right', parentID: null },
    { id: 'a', parentID: 'left' }, { id: 'child', parentID: 'a' }, { id: 'b', parentID: 'left' }])
  const before = state.nodes
  const cases = [
    [{ id: 'b', parentID: 'right' }, undefined, true],
    [{ id: 'missing', parentID: 'right' }, undefined, false],
    [{ id: 'b', parentID: 'missing' }, undefined, false],
    [{ id: 'a', parentID: 'child' }, undefined, false],
    [{ id: 'b', parentID: 'right', beforeID: 'a' }, undefined, false],
    [{ id: 'a', parentID: 'right' }, { maxDepth: 1 }, false],
    [{ id: 'a', parentID: 'right' }, { maxDepth: 2 }, true],
    [{ id: 'left', parentID: 'right' }, { preserveRoots: true }, false],
    [{ id: 'left', parentID: null, beforeID: 'right' }, { preserveRoots: true }, true],
    [{ id: 'b', parentID: 'right' }, { capacity: () => 0 }, false],
    [{ id: 'b', parentID: 'right' }, { capacity: () => 1 }, true],
    [{ id: 'b', parentID: 'right' }, { capacity: () => -1 }, false],
    [{ id: 'b', parentID: 'right' }, { canMove: () => false }, false],
    [{ id: 'b', parentID: 'left', beforeID: 'b' }, undefined, true],
    [{ id: 'b', parentID: 'left', beforeID: 'b' }, { canMove: () => false }, false],
    [{ id: 'b', parentID: 'right', beforeID: 'b' }, undefined, false],
  ]
  for (const [placement, policy, expected] of cases) {
    const event = { type: 'move-node', ...placement }
    assert.equal(canMoveTreeReorderNode(state, event, policy), expected, JSON.stringify(placement))
    assert.equal(state.nodes, before)
    assert.equal(applyTreeReorderEvent(state, event, policy).ok, expected)
  }
  assert.equal(getTreeReorderHierarchy(state).parentOf('b'), 'left')
})
test('tree availability validates structural callers and captures event and policy fields once', () => {
  const nodes = [{ id: 'left', parentID: null }, { id: 'right', parentID: null }, { id: 'a', parentID: 'left' }]
  const reads = { id: 0, parent: 0, before: 0, permission: 0, capacity: 0 }; let calls = 0
  assert.equal(canMoveTreeReorderNode({ nodes }, { type: 'move-node', get id() { reads.id++; return 'a' },
    get parentID() { reads.parent++; return 'right' }, get beforeID() { reads.before++; return null } }, {
    get canMove() { reads.permission++; return () => { calls++; return true } }, get capacity() { reads.capacity++; return () => 1 },
  }), true)
  assert.deepEqual(reads, { id: 1, parent: 1, before: 1, permission: 1, capacity: 1 }); assert.equal(calls, 1)
  assert.equal(nodes[2].parentID, 'left')
  assert.equal(canMoveTreeReorderNode({ nodes: [...nodes, nodes[2]] }, { type: 'move-node', id: 'a', parentID: 'right' }), false)
  for (const policy of [null, [], { maxDepth: -1 }, { canMove: true }, { capacity: 1 }])
    assert.equal(canMoveTreeReorderNode({ nodes }, { type: 'move-node', id: 'a', parentID: 'right' }, policy), false)
})
test('tree availability propagates application failures and rechecks mutable permissions at commit', () => {
  const state = createTreeReorderState([{ id: 'left', parentID: null }, { id: 'right', parentID: null }, { id: 'a', parentID: 'left' }])
  const event = { type: 'move-node', id: 'a', parentID: 'right' }, failure = Error('move permission')
  assert.throws(() => canMoveTreeReorderNode(state, event, { canMove: () => { throw failure } }), error => error === failure)
  let allowed = true; const policy = { canMove: () => allowed }
  assert.equal(canMoveTreeReorderNode(state, event, policy), true); allowed = false
  assert.equal(applyTreeReorderEvent(state, event, policy).error.code, 'reorder-tree-move-rejected')
  assert.equal(getTreeReorderHierarchy(state).parentOf('a'), 'left')
})
test('warm canonical leaf availability never constructs a next-tree position index', () => {
  const nodes = [{ id: 'left', parentID: null }, { id: 'right', parentID: null },
    ...Array.from({ length: 512 }, (_, index) => ({ id: `card-${index}`, parentID: 'left' }))]
  const state = createTreeReorderState(nodes), tree = getTreeReorderHierarchy(state)
  void tree.childrenOf('right').ids
  const event = { type: 'move-node', id: 'card-0', parentID: 'right' }, policy = { maxDepth: 1, preserveRoots: true, capacity: () => 1 }
  const original = Map.prototype.set; let writes = 0, accepted = 0
  Map.prototype.set = function(...args) { writes++; return original.apply(this, args) }
  try { for (let index = 0; index < 100; index++) if (canMoveTreeReorderNode(state, event, policy)) accepted++ }
  finally { Map.prototype.set = original }
  assert.equal(accepted, 100); assert.equal(writes, 0)
  assert.deepEqual(tree.childrenOf('right').ids, []); assert.equal(state.nodes.length, 514)
})

test('ORD-01: sequence reorder preserves identity and applies before, after, and edge moves', () => {
  let state = createSequenceReorderState(['a', 'b', 'c', 'd'])
  state = applySequenceReorderEvent(state, {
    type: 'move-before', id: 'd', targetID: 'b',
  }).value.state
  assert.deepEqual(state.ids, ['a', 'd', 'b', 'c'])
  state = applySequenceReorderEvent(state, {
    type: 'move-after', id: 'a', targetID: 'c',
  }).value.state
  assert.deepEqual(state.ids, ['d', 'b', 'c', 'a'])
  assert.deepEqual(applySequenceReorderEvent(state, {
    type: 'move-to-start', id: 'a',
  }).value.state.ids, ['a', 'd', 'b', 'c'])
})

test('ORD-02: sequence reorder rejects unknown identities without partial state', () => {
  const state = createSequenceReorderState(['a', 'b'])
  const result = applySequenceReorderEvent(state, {
    type: 'move-before', id: 'a', targetID: 'missing',
  })
  assert.equal(result.ok, false)
  assert.equal(result.error.code, 'reorder-id-missing')
  assert.deepEqual(state.ids, ['a', 'b'])
})

test('sequence reorder captures caller-owned event fields once before semantic decisions', () => {
  const state = createSequenceReorderState(['a', 'b', 'c'])
  const reads = { type: 0, id: 0, targetID: 0 }
  const result = applySequenceReorderEvent(state, {
    get type() {
      reads.type += 1
      return reads.type === 1 ? 'move-before' : 'move-to-end'
    },
    get id() {
      reads.id += 1
      return reads.id === 1 ? 'a' : 'c'
    },
    get targetID() {
      reads.targetID += 1
      return reads.targetID === 1 ? 'c' : 'a'
    },
  })

  assert.equal(result.ok, true)
  assert.deepEqual(reads, { type: 1, id: 1, targetID: 1 })
  assert.deepEqual(result.value.state.ids, ['b', 'a', 'c'])
  assert.deepEqual(result.value.commands, [{
    type: 'sequence-order-changed',
    patch: { type: 'move', from: 0, to: 1, count: 1 },
  }])

  let invalidIDReads = 0
  let invalidTargetReads = 0
  const invalid = applySequenceReorderEvent(state, {
    type: 'move-before',
    get id() {
      invalidIDReads += 1
      return invalidIDReads === 1 ? 'missing' : 'a'
    },
    get targetID() {
      invalidTargetReads += 1
      return invalidTargetReads === 1 ? 'c' : 'b'
    },
  })
  assert.equal(invalid.ok, false)
  assert.equal(invalid.error.code, 'reorder-id-missing')
  assert.equal(invalidIDReads, 1)
  assert.equal(invalidTargetReads, 1)
})

test('ORD-04: tree reorder changes parent and sibling order atomically', () => {
  let state = createTreeReorderState([
    { id: 'root', parentID: null },
    { id: 'a', parentID: 'root' },
    { id: 'b', parentID: 'root' },
    { id: 'leaf', parentID: 'a' },
  ])
  state = applyTreeReorderEvent(state, {
    type: 'move-node', id: 'leaf', parentID: 'root', beforeID: 'b',
  }).value.state
  assert.deepEqual(state.nodes, [
    { id: 'root', parentID: null },
    { id: 'a', parentID: 'root' },
    { id: 'leaf', parentID: 'root' },
    { id: 'b', parentID: 'root' },
  ])
})

test('a tree holds the records of its caller and takes other ones over without another hierarchy', () => {
  class Card { constructor(id, parentID, title) { Object.assign(this, { id, parentID, title }) } }
  const nodes = [new Card('left', null, 'Left'), new Card('right', null, 'Right'), new Card('a', 'left', 'A')]
  const state = createTreeReorderState(nodes), tree = getTreeReorderHierarchy(state)
  assert.ok(state.nodes.every((node, index) => node === nodes[index] && !Object.isFrozen(node)))
  assert.notEqual(state.nodes, nodes); assert.equal(Object.isFrozen(nodes), false)
  const moved = applyTreeReorderEvent(state, { type: 'move-node', id: 'a', parentID: 'right' }).value.state
  assert.deepEqual({ ...moved.nodes[2] }, { id: 'a', parentID: 'right', title: 'A' }); assert.equal(nodes[2].parentID, 'left')
  assert.equal(moved.nodes[0], nodes[0])

  assert.equal(synchronizeTreeReorderState(state, nodes).value, state)
  assert.equal(synchronizeTreeReorderState(state, [...nodes]).value, state)
  const renamed = [nodes[0], nodes[1], new Card('a', 'left', 'Final')]
  const next = synchronizeTreeReorderState(state, renamed).value
  assert.notEqual(next, state); assert.equal(next.nodes[2], renamed[2]); assert.equal(getTreeReorderHierarchy(next), tree)
  assert.equal(applyTreeReorderEvent(next, { type: 'move-node', id: 'a', parentID: 'right' }).value.state.nodes[2].title, 'Final')
  // A record that its caller moved itself counts by where it says it is.
  const own = createTreeReorderState(nodes); nodes[2].parentID = 'right'
  assert.deepEqual(getTreeReorderHierarchy(synchronizeTreeReorderState(own, nodes).value).childrenOf('right').ids, ['a'])
})

test('a tree that takes the nodes of its caller answers as one that is made of them', () => {
  const trees = [
    [['p', null], ['q', null], ['a', 'p']], [['q', null], ['p', null], ['a', 'p']], [['p', null], ['q', null], ['a', 'q']],
    [['p', null], ['a', 'p'], ['q', null]], [['p', null], ['q', null]], [['p', null], ['q', null], ['a', 'p'], ['b', 'a']], [],
    [['p', null], ['q', null], ['p', null]], [['p', null], ['q', null], ['a', 'z']], [['p', null], ['q', 'a'], ['a', 'q']], [['p', null], ['q', null], ['a', undefined]],
  ].map(list => list.map(([id, parentID]) => ({ id, parentID })))
  const shape = result => result.ok ? { nodes: result.value.nodes, order: getTreeReorderHierarchy(result.value).preorder().ids } : result.error
  for (const from of trees) {
    const state = tryCreateTreeReorderState(from)
    if (!state.ok) continue
    for (const nodes of trees) for (const constraints of [undefined, { maxDepth: 0 }, { maxDepth: 1 }, { maxDepth: -1 }]) {
      assert.deepEqual(shape(synchronizeTreeReorderState(state.value, nodes, constraints)), shape(tryCreateTreeReorderState(nodes, constraints)))
      assert.deepEqual(shape(synchronizeTreeReorderState({ nodes: from }, nodes, constraints)), shape(tryCreateTreeReorderState(nodes, constraints)))
    }
    if (from.length > 0) assert.equal(synchronizeTreeReorderState(state.value, new Array(from.length)).error.code, 'invalid-node')
  }
})

test('tree reorder captures caller-owned structural fields once before validation and output', () => {
  const state = createTreeReorderState([
    { id: 'root', parentID: null },
    { id: 'a', parentID: 'root' },
    { id: 'b', parentID: 'root' },
    { id: 'leaf', parentID: 'a' },
    { id: 'other', parentID: null },
  ])
  const reads = { id: 0, parentID: 0, beforeID: 0 }
  const result = applyTreeReorderEvent(state, {
    type: 'move-node',
    get id() {
      reads.id += 1
      return reads.id === 1 ? 'leaf' : 'other'
    },
    get parentID() {
      reads.parentID += 1
      return reads.parentID === 1 ? 'root' : null
    },
    get beforeID() {
      reads.beforeID += 1
      return reads.beforeID === 1 ? null : 'b'
    },
  })

  assert.equal(result.ok, true)
  assert.deepEqual(reads, { id: 1, parentID: 1, beforeID: 1 })
  assert.equal(result.value.state.nodes.find((node) => node.id === 'leaf').parentID, 'root')

  let invalidParentReads = 0
  let invalidBeforeReads = 0
  const invalid = applyTreeReorderEvent(state, {
    type: 'move-node',
    id: 'leaf',
    get parentID() {
      invalidParentReads += 1
      return invalidParentReads === 1 ? 'missing' : 'root'
    },
    get beforeID() {
      invalidBeforeReads += 1
      return invalidBeforeReads === 1 ? null : 'b'
    },
  })
  assert.equal(invalid.ok, false)
  assert.equal(invalid.error.code, 'reorder-id-missing')
  assert.equal(invalidParentReads, 1)
  assert.equal(invalidBeforeReads, 1)
})

test('ORD-03: tree reorder rejects cycles and unrelated sibling targets', () => {
  const state = createTreeReorderState([
    { id: 'root', parentID: null },
    { id: 'branch', parentID: 'root' },
    { id: 'leaf', parentID: 'branch' },
    { id: 'other', parentID: null },
  ])
  assert.equal(applyTreeReorderEvent(state, {
    type: 'move-node', id: 'branch', parentID: 'leaf',
  }).error.code, 'reorder-tree-cycle')
  assert.equal(applyTreeReorderEvent(state, {
    type: 'move-node', id: 'leaf', parentID: 'root', beforeID: 'other',
  }).error.code, 'reorder-tree-sibling-invalid')
})

test('tree batch reorder moves disjoint subtrees in requested order with one atomic command', () => {
  const state = createTreeReorderState([
    { id: 'left', parentID: null }, { id: 'right', parentID: null },
    { id: 'a', parentID: 'left' }, { id: 'child', parentID: 'a' },
    { id: 'b', parentID: 'left' }, { id: 'c', parentID: 'right' },
  ])
  const result = applyTreeReorderEvent(state, { type: 'move-nodes', ids: ['b','a'], parentID: 'right', beforeID: 'c' })
  assert.equal(result.ok, true)
  const next = result.value.state, tree = getTreeReorderHierarchy(next)
  assert.deepEqual(tree.childrenOf('left').ids, [])
  assert.deepEqual(tree.childrenOf('right').ids, ['b','a','c'])
  assert.deepEqual(tree.childrenOf('a').ids, ['child'])
  assert.deepEqual(getTreeReorderHierarchy(state).childrenOf('left').ids, ['a','b'])
  assert.equal(result.value.commands.length, 1)
  assert.equal(result.value.commands[0].nodes, next.nodes)
  assert.equal(Object.isFrozen(next.nodes), true)
  const external = applyTreeReorderEvent({ nodes: state.nodes }, { type: 'move-nodes', ids: ['b','a'], parentID: 'right', beforeID: 'c' })
  assert.deepEqual(external.value.state.nodes, next.nodes)
})

test('tree batch reorder rejects invalid roots and destinations without a partial source change', () => {
  const state = createTreeReorderState([
    { id: 'left', parentID: null }, { id: 'right', parentID: null },
    { id: 'a', parentID: 'left' }, { id: 'child', parentID: 'a' }, { id: 'b', parentID: 'left' },
  ])
  for (const [event, code] of [
    [{ ids: ['b','missing'], parentID: 'right' }, 'reorder-id-missing'],
    [{ ids: ['a','a'], parentID: 'right' }, 'reorder-ids-duplicate'],
    [{ ids: ['child','a'], parentID: 'right' }, 'reorder-tree-move-overlap'],
    [{ ids: ['a','b'], parentID: 'child' }, 'reorder-tree-cycle'],
    [{ ids: ['a','b'], parentID: 'right', beforeID: 'b' }, 'reorder-tree-sibling-invalid'],
    [{ ids: ['a'], parentID: 'right', beforeID: 'b' }, 'reorder-tree-sibling-invalid'],
    [{ ids: [], parentID: 'missing' }, 'reorder-id-missing'],
  ]) {
    const rejected = applyTreeReorderEvent(state, { type: 'move-nodes', ...event })
    assert.equal(rejected.ok, false); assert.equal(rejected.error.code, code)
    assert.deepEqual(getTreeReorderHierarchy(state).childrenOf('left').ids, ['a','b'])
  }
  let reads = 0
  const oversized = Array(6); Object.defineProperty(oversized, 0, { get() { reads++; throw Error('not admitted') } })
  assert.equal(applyTreeReorderEvent(state, { type: 'move-nodes', ids: oversized, parentID: 'right' }).error.code, 'reorder-ids-duplicate')
  assert.equal(reads, 0)
  const invalidLength = new Proxy([], { get(target,key) { return key === 'length' ? NaN : Reflect.get(target,key) } })
  assert.equal(applyTreeReorderEvent(state, { type: 'move-nodes', ids: invalidLength, parentID: 'right' }).error.code, 'invalid-reorder-event')
  assert.equal(applyTreeReorderEvent(state, { type: 'move-tree', ids: ['a'], parentID: 'right' }).error.code, 'invalid-reorder-event')
})

test('tree batch reorder preserves empty and unchanged state identity across interleaved source records', () => {
  const state = createTreeReorderState([
    { id: 'left', parentID: null }, { id: 'right', parentID: null },
    { id: 'a', parentID: 'left' }, { id: 'c', parentID: 'right' }, { id: 'b', parentID: 'left' },
  ])
  for (const event of [
    { ids: [], parentID: 'right' },
    { ids: ['a','b'], parentID: 'left' },
    { ids: ['a'], parentID: 'left', beforeID: 'b' },
  ]) {
    const update = applyTreeReorderEvent(state, { type: 'move-nodes', ...event }).value
    assert.equal(update.state, state); assert.deepEqual(update.commands, [])
  }
  const roots = applyTreeReorderEvent(state, { type: 'move-nodes', ids: ['b','a'], parentID: null, beforeID: 'right' }).value.state
  assert.deepEqual(getTreeReorderHierarchy(roots).roots.ids, ['left','b','a','right'])
})

test('tree batch reorder captures caller fields once and never rereads mutable IDs', () => {
  const state = createTreeReorderState([{ id: 'left', parentID: null }, { id: 'right', parentID: null }, { id: 'a', parentID: 'left' }])
  const reads = { ids: 0, id: 0, parent: 0, before: 0 }
  const ids = []; Object.defineProperty(ids, 0, { get() { reads.id++; return reads.id === 1 ? 'a' : 'missing' } })
  const result = applyTreeReorderEvent(state, { type: 'move-nodes',
    get ids() { reads.ids++; return ids }, get parentID() { reads.parent++; return 'right' }, get beforeID() { reads.before++; return null },
  })
  assert.equal(result.ok, true); assert.deepEqual(reads, { ids: 1, id: 1, parent: 1, before: 1 })
  assert.deepEqual(getTreeReorderHierarchy(result.value.state).childrenOf('right').ids, ['a'])
})

test('tree batch reorder constructs one next owner rather than one tree per selected root', () => {
  for (const size of [16,128,4096]) for (const policies of [undefined, { maxDepth: 1, preserveRoots: true, capacity: () => size, canMove: () => true }]) {
    const ids = Array.from({ length: size }, (_, i) => i)
    const state = createTreeReorderState([{ id: 'left', parentID: null }, { id: 'right', parentID: null }, ...ids.map(id => ({ id, parentID: 'left' }))])
    let writes = 0; const set = Map.prototype.set
    Map.prototype.set = function(...args) { writes++; return set.apply(this, args) }
    let result
    try { result = applyTreeReorderEvent(state, { type: 'move-nodes', ids, parentID: 'right' }, policies) }
    finally { Map.prototype.set = set }
    assert.equal(result.ok, true)
    assert.ok(writes <= 16 * (size + 2), JSON.stringify({ size, writes }))
    assert.deepEqual(getTreeReorderHierarchy(result.value.state).childrenOf('right').ids, ids)
  }
})

test('constrained tree moves keep columns rooted while cards move into empty columns', () => {
  const state = createTreeReorderState([{ id: 'left', parentID: null }, { id: 'right', parentID: null },
    { id: 'a', parentID: 'left' }, { id: 'b', parentID: 'left' }], { maxDepth: 1 })
  const policy = { maxDepth: 1, preserveRoots: true }
  const move = (id, parentID, beforeID = null) => applyTreeReorderEvent(state, { type: 'move-node', id, parentID, beforeID }, policy)
  const reordered = move('right', null, 'left'); assert.equal(reordered.ok, true)
  assert.deepEqual(getTreeReorderHierarchy(reordered.value.state).roots.ids, ['right','left'])
  const assigned = move('a', 'right'); assert.equal(assigned.ok, true)
  assert.deepEqual(getTreeReorderHierarchy(assigned.value.state).childrenOf('right').ids, ['a'])
  assert.equal(move('a', null).error.code, 'reorder-tree-move-rejected')
  assert.equal(move('right', 'left').error.code, 'reorder-tree-move-rejected')
  assert.equal(move('a', 'b').error.code, 'reorder-tree-depth-exceeded')
  assert.deepEqual(getTreeReorderHierarchy(state).childrenOf('left').ids, ['a','b'])
  assert.deepEqual(getTreeReorderHierarchy(state).childrenOf('right').ids, [])
  assert.equal(tryCreateTreeReorderState(state.nodes, { maxDepth: 0 }).error.code, 'reorder-tree-depth-exceeded')
})

test('tree destination capacity counts only incoming roots and permits overfull local reordering', () => {
  const state = createTreeReorderState([{ id: 'left', parentID: null }, { id: 'middle', parentID: null }, { id: 'right', parentID: null },
    { id: 'a', parentID: 'left' }, { id: 'b', parentID: 'middle' }, { id: 'c', parentID: 'right' }, { id: 'd', parentID: 'right' }])
  const calls = [], policy = { preserveRoots: true, maxDepth: 1, capacity: parent => { calls.push(parent); return 3 } }
  const refused = applyTreeReorderEvent(state, { type: 'move-nodes', ids: ['a','b','c'], parentID: 'right' }, policy)
  assert.equal(refused.error.code, 'reorder-tree-capacity-exceeded'); assert.deepEqual(calls, ['right'])
  assert.equal(refused.error.details.incoming, 2); assert.equal(refused.error.details.size, 2)
  const accepted = applyTreeReorderEvent(state, { type: 'move-nodes', ids: ['c','a'], parentID: 'right' }, policy)
  assert.equal(accepted.ok, true); assert.deepEqual(getTreeReorderHierarchy(accepted.value.state).childrenOf('right').ids, ['d','c','a'])
  let checked = 0
  const local = applyTreeReorderEvent(state, { type: 'move-node', id: 'd', parentID: 'right', beforeID: 'c' }, { capacity: () => { checked++; return 0 } })
  assert.equal(local.ok, true); assert.equal(checked, 0); assert.deepEqual(getTreeReorderHierarchy(local.value.state).childrenOf('right').ids, ['d','c'])
  assert.equal(applyTreeReorderEvent(state, { type: 'move-node', id: 'a', parentID: 'right' }, { capacity: () => undefined }).ok, true)
  for (const capacity of [0, -1, NaN, Infinity, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
    const result = applyTreeReorderEvent(state, { type: 'move-node', id: 'a', parentID: 'right' }, { capacity: () => capacity })
    assert.equal(result.error.code, capacity === 0 ? 'reorder-tree-capacity-exceeded' : 'invalid-reorder-policy')
  }
})

test('tree permissions and policy getters are captured once before any next owner is constructed', () => {
  const state = createTreeReorderState([{ id: 'left', parentID: null }, { id: 'right', parentID: null }, { id: 'a', parentID: 'left' }, { id: 'b', parentID: 'left' }])
  const fields = { maxDepth: 0, preserveRoots: 0, canMove: 0, capacity: 0 }, seen = []
  const policies = Object.fromEntries(Object.entries({ maxDepth: 1, preserveRoots: true,
    canMove: move => { seen.push(move); return move.id !== 'b' }, capacity: () => { throw Error('capacity must not run after a refusal') },
  }).map(([key,value]) => [key, { get() { fields[key]++; return value } }]))
  const supplied = Object.defineProperties({}, policies)
  let writes = 0; const set = Map.prototype.set; Map.prototype.set = function(...args) { writes++; return set.apply(this,args) }
  let rejected
  try { rejected = applyTreeReorderEvent(state, { type: 'move-nodes', ids: ['a','b'], parentID: 'right' }, supplied) }
  finally { Map.prototype.set = set }
  assert.equal(rejected.error.code, 'reorder-tree-move-rejected'); assert.equal(writes, 0)
  assert.deepEqual(fields, { maxDepth: 1, preserveRoots: 1, canMove: 1, capacity: 1 })
  assert.deepEqual(seen, [{ id: 'a', previousParentID: 'left', parentID: 'right' }, { id: 'b', previousParentID: 'left', parentID: 'right' }])
  const fault = Error('application permission failure')
  assert.throws(() => applyTreeReorderEvent(state, { type: 'move-node', id: 'a', parentID: 'right' }, { canMove: () => { throw fault } }), error => error === fault)
  assert.deepEqual(getTreeReorderHierarchy(state).childrenOf('right').ids, [])
})

test('tree depth constraints cover the entire moved subtree and reject invalid configuration', () => {
  const state = createTreeReorderState([{ id: 'left', parentID: null }, { id: 'right', parentID: null }, { id: 'a', parentID: 'left' }, { id: 'child', parentID: 'a' }])
  const deep = applyTreeReorderEvent(state, { type: 'move-node', id: 'left', parentID: 'right' }, { maxDepth: 2 })
  assert.equal(deep.error.code, 'reorder-tree-depth-exceeded')
  const lifted = applyTreeReorderEvent(state, { type: 'move-nodes', ids: ['a'], parentID: null }, { maxDepth: 1 })
  assert.equal(lifted.ok, true); assert.equal(getTreeReorderHierarchy(lifted.value.state).depthOf('child'), 1)
  for (const maxDepth of [-1, NaN, Infinity, 0.5, Number.MAX_SAFE_INTEGER + 1]) {
    assert.equal(tryCreateTreeReorderState(state.nodes, { maxDepth }).error.code, 'invalid-reorder-policy')
    assert.equal(applyTreeReorderEvent(state, { type: 'move-node', id: 'a', parentID: 'right' }, { maxDepth }).error.code, 'invalid-reorder-policy')
  }
  for (const policy of [null, false, [], { preserveRoots: 1 }, { canMove: true }, { capacity: 1 }]) {
    assert.equal(applyTreeReorderEvent(state, { type: 'move-node', id: 'a', parentID: 'right' }, policy).error.code, 'invalid-reorder-policy')
  }
  assert.equal(tryCreateTreeReorderState(state.nodes, []).error.code, 'invalid-reorder-policy')
  let reads = 0; assert.equal(tryCreateTreeReorderState(state.nodes, { get maxDepth() { reads++; return 2 } }).ok, true); assert.equal(reads, 1)
})

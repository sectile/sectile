/* Runtime evidence: two lists in one tree, what may go from one to the other, and an owner that agrees, refuses or answers late */
import assert from 'node:assert/strict'
import test from 'node:test'
import {
  applyTransferEvent, canMoveTransferItems, createTransferController, createTransferState, getTransferItems,
  synchronizeTransferState, transferIntent, tryCreateTransferState,
} from '../../.verification-dist/transfer.js'
import { powerset, unwrap } from '../support.mjs'

const NODES = [
  { id: 'available', parentID: null }, { id: 'chosen', parentID: null },
  { id: 'a', parentID: 'available' }, { id: 'b', parentID: 'available' },
  { id: 'c', parentID: 'chosen' }, { id: 'child', parentID: 'a' },
]
const LISTS = { sourceID: 'available', targetID: 'chosen' }
const SIDES = ['source', 'target']
const create = (input) => createTransferState(NODES, { ...LISTS, ...input })
const items = (state, side) => getTransferItems(state, side).ids
const apply = (state, event, policies) => unwrap(applyTransferEvent(state, event, policies))
const inList = (side, event) => ({ type: 'listbox', side, event })
/** Two lists with the given items, and a third top node that belongs to neither. */
const listsOf = (source, target) => [
  { id: 'S', parentID: null }, { id: 'T', parentID: null }, { id: 'other', parentID: null },
  ...source.map((id) => ({ id, parentID: 'S' })), ...target.map((id) => ({ id, parentID: 'T' })),
]
const read = (state) => SIDES.map((side) => [items(state, side), state[side].selection.selected, state[side].cursor.current])

test('a transfer admits one tree with two lists at its top and borrows their items', () => {
  const state = create()
  assert.deepEqual(read(state), [[['a', 'b'], [], null], [['c'], [], null]])
  assert.equal(getTransferItems(state, 'source'), getTransferItems(state, 'source'))
  assert.equal(Object.isFrozen(state), true)
  assert.equal(state.nodes[2], NODES[2], 'the records are those of the caller')
  for (const lists of [
    { sourceID: 'a', targetID: 'chosen' }, { sourceID: 'available', targetID: 'available' }, { sourceID: 'missing', targetID: 'chosen' },
  ]) assert.equal(tryCreateTransferState(NODES, lists).error.code, 'transfer-bucket-invalid')
  assert.equal(tryCreateTransferState(NODES, { ...LISTS, source: { selected: ['c'] } }).error.code, 'selected-id-outside-domain')
  assert.equal(tryCreateTransferState(NODES, { ...LISTS, target: { current: 'a' } }).error.code, 'listbox-cursor-outside-domain')
  assert.equal(applyTransferEvent({ ...state }, { type: 'move', from: 'source' }).error.code, 'transfer-state-owner-mismatch')
  assert.throws(() => getTransferItems(state, 'side'), TypeError)
})

test('each list takes the events of a list with several choices', () => {
  const state = create()
  const first = apply(state, inList('source', 'first'))
  assert.equal(first.state.source.cursor.current, 'a')
  assert.deepEqual(first.commands, [{ type: 'focus', id: 'a', side: 'source' }])
  assert.equal(first.state.target, state.target)
  assert.deepEqual(apply(first.state, inList('source', 'toggle')).state.source.selection.selected, ['a'])
  assert.equal(apply(state, inList('source', 'first'), { eligible: (id) => id !== 'a' }).state.source.cursor.current, 'b')
  assert.deepEqual(apply(state, inList('target', { type: 'activate', id: 'c' })).commands, [
    { type: 'focus', id: 'c', side: 'target' }, { type: 'activate', id: 'c', side: 'target' },
  ])
  assert.equal(apply(state, inList('source', 'clear')).state, state)
  for (const event of [inList('side', 'first'), { type: 'move', from: 'side' }, { type: 'move', from: 'source', ids: null }, { type: 'other', from: 'source' }]) {
    assert.equal(applyTransferEvent(state, event).error.code, 'invalid-transfer-event')
  }
  for (const [event, intent] of [
    [inList('source', 'next'), 'navigate'], [inList('source', { type: 'focus', id: 'a' }), 'navigate'], [inList('target', 'toggle'), 'mutate'],
    [inList('source', 'clear'), 'mutate'], [{ type: 'move', from: 'source' }, 'mutate'], [{ type: 'move-all', from: 'target' }, 'mutate'],
  ]) assert.equal(transferIntent(event), intent)
  for (const policies of [{ capacity: { target: -1 } }, { capacity: [] }, { maxScan: -1 }, { eligible: 1 }]) {
    assert.equal(applyTransferEvent(state, { type: 'move', from: 'source' }, policies).ok, false)
  }
})

test('a move changes the lists, the choice and the place as one', () => {
  const state = create({ source: { selected: ['a'], current: 'a' }, target: { selected: ['c'], current: 'c' } })
  const moved = apply(state, { type: 'move', from: 'source' })
  assert.deepEqual(read(moved.state), [[['b'], [], 'b'], [['c', 'a'], ['c'], 'c']])
  assert.equal(moved.state.nodes.find(({ id }) => id === 'child').parentID, 'a')
  assert.deepEqual(moved.commands, [
    { type: 'focus', side: 'source', id: 'b' }, { type: 'items-moved', from: 'source', ids: ['a'], nodes: moved.state.nodes },
  ])
  const empty = apply(moved.state, { type: 'move', from: 'source', ids: ['b'] })
  assert.deepEqual(read(empty.state)[0], [[], [], null])
  assert.deepEqual(empty.commands[0], { type: 'focus', side: 'source', id: null })
  assert.deepEqual(items(state, 'source'), ['a', 'b'])
  assert.equal(apply(create(), { type: 'move', from: 'source' }).commands.length, 0)
})

test('a move takes the fields of a record along', () => {
  const nodes = NODES.map((node) => ({ ...node, label: node.id.toUpperCase() }))
  const state = createTransferState(nodes, LISTS)
  const { nodes: next } = apply(state, { type: 'move', from: 'source', ids: ['b'] }).state
  assert.deepEqual(next.find(({ id }) => id === 'b'), { id: 'b', parentID: 'chosen', label: 'B' })
  assert.equal(next.find(({ id }) => id === 'a'), nodes[2])
})

test('a move that names its items is refused as a whole, and every other move leaves out what cannot go', () => {
  const state = create({ source: { selected: ['a', 'b'], current: 'a' } })
  for (const [event, policies, code] of [
    [{ ids: ['a', 'c'] }, {}, 'transfer-item-outside-source'],
    [{ ids: ['a', 'a'] }, {}, 'reorder-ids-duplicate'],
    [{ ids: ['a', 'b', 'c'] }, {}, 'transfer-item-outside-source'],
    [{ ids: ['a', 'b'] }, { eligible: (id) => id !== 'b' }, 'transfer-target-unavailable'],
    [{ ids: ['a', 'b'] }, { canMove: (id) => id !== 'a' }, 'transfer-target-unavailable'],
    [{ ids: ['a', 'b'] }, { capacity: { target: 2 } }, 'transfer-capacity-exceeded'],
    [{}, { capacity: { target: 2 } }, 'transfer-capacity-exceeded'],
    [{}, { capacity: { target: 0 } }, 'transfer-capacity-exceeded'],
  ]) {
    const move = { type: 'move', from: 'source', ...event }
    assert.equal(applyTransferEvent(state, move, policies).error?.code, code)
    assert.equal(canMoveTransferItems(state, move, policies), false)
  }
  assert.deepEqual(read(state)[0], [['a', 'b'], ['a', 'b'], 'a'])
  const partly = apply(state, { type: 'move', from: 'source' }, { canMove: (id) => id !== 'a' })
  assert.deepEqual(read(partly.state), [[['a'], ['a'], 'a'], [['c', 'b'], [], null]])
  assert.deepEqual(partly.commands.map(({ type }) => type), ['items-moved'])
  const from = []
  apply(state, { type: 'move-all', from: 'target' }, { canMove: (id, ...sides) => { from.push([id, ...sides]); return true } })
  assert.deepEqual(from, [['c', 'target', 'source']])
  const long = createTransferState(listsOf(['a', 'b', 'c', 'd', 'e'], []), { sourceID: 'S', targetID: 'T' }), asked = []
  const policies = { capacity: { target: 1 }, eligible: (id) => { asked.push(id); return true } }
  assert.equal(canMoveTransferItems(long, { type: 'move-all', from: 'source' }, policies), false)
  assert.deepEqual(asked, ['a', 'b'], 'the second one is one too many')
})

test('the question whether a move does something agrees with the move in every small case', () => {
  let asked = 0
  for (const count of [0, 1, 2, 3]) for (const others of [0, 1, 2]) {
    const own = ['a', 'b', 'c'].slice(0, count), other = ['x', 'y'].slice(0, others)
    for (const from of SIDES) for (const free of powerset(own)) for (const chosen of powerset(own)) for (const capacity of [undefined, 0, 1, 2, 3, 4, 5]) {
      const to = from === 'source' ? 'target' : 'source'
      const state = createTransferState(from === 'source' ? listsOf(own, other) : listsOf(other, own), {
        sourceID: 'S', targetID: 'T', [from]: { selected: chosen },
      })
      const policies = { eligible: (id) => free.includes(id), ...(capacity === undefined ? {} : { capacity: { [to]: capacity } }) }
      const room = capacity === undefined ? Infinity : Math.max(0, capacity - others)
      for (const [event, meant] of [
        [{ type: 'move-all', from }, own.filter((id) => free.includes(id))],
        [{ type: 'move', from }, chosen.filter((id) => free.includes(id))],
        [{ type: 'move', from, ids: chosen }, chosen.every((id) => free.includes(id)) ? chosen : null],
      ]) {
        const moves = meant !== null && meant.length > 0 && meant.length <= room
        const result = applyTransferEvent(state, event, policies)
        assert.equal(canMoveTransferItems(state, event, policies), moves)
        assert.equal(result.ok, moves || meant?.length === 0)
        assert.equal(result.ok && result.value.state !== state, moves)
        if (moves) assert.deepEqual(items(result.value.state, to), [...other, ...meant])
        asked += 1
      }
    }
  }
  assert.ok(asked > 10_000, String(asked))
})

test('a person whose item leaves goes on at the next one, or else at the one before', () => {
  const list = ['a', 'b', 'c', 'd', 'e']
  for (const gone of powerset(list)) for (const refused of powerset(list)) for (const current of list) for (const how of ['move', 'owner']) {
    if (gone.length === 0 || (how === 'move' && gone.some((id) => refused.includes(id)))) continue
    const state = createTransferState(listsOf(list, []), { sourceID: 'S', targetID: 'T', source: { current } })
    const policies = { eligible: (id) => !refused.includes(id) }
    const next = how === 'move'
      ? apply(state, { type: 'move', from: 'source', ids: gone }, policies).state
      : unwrap(synchronizeTransferState(state, { nodes: listsOf(list.filter((id) => !gone.includes(id)), []) }, policies))
    const usable = (id) => !gone.includes(id) && !refused.includes(id), at = list.indexOf(current)
    const expected = !gone.includes(current) && usable(current)
      ? current
      : gone.includes(current)
        ? list.slice(at).find(usable) ?? list.slice(0, at).findLast(usable) ?? null
        : list.find(usable) ?? null
    assert.equal(next.source.cursor.current, expected, JSON.stringify({ gone, refused, current, how }))
  }
})

test('the owner takes nodes and values together, and what left a list is left out of its values', () => {
  const state = create({ source: { selected: ['a'], current: 'a' }, target: { selected: ['c'], current: 'c' } })
  const moved = NODES.map((node) => node.id === 'a' ? { ...node, parentID: 'chosen' } : node)
  const sync = (input, policies) => synchronizeTransferState(state, input, policies)
  assert.deepEqual(read(unwrap(sync({ nodes: moved }))), [[['b'], [], 'b'], [['a', 'c'], ['c'], 'c']])
  assert.deepEqual(read(unwrap(sync({ nodes: moved, source: { selected: ['a'], current: 'a' }, target: { selected: ['a', 'c'] } }))), [
    [['b'], [], 'b'], [['a', 'c'], ['a', 'c'], 'c'],
  ])
  assert.deepEqual(read(unwrap(sync({ nodes: NODES.filter(({ id }) => id !== 'a' && id !== 'child'), source: { selected: ['a', 'b'] } })))[0], [['b'], ['b'], 'b'])
  assert.deepEqual(read(unwrap(sync({ source: { selected: ['c', 'b'], current: null } })))[0], [['a', 'b'], ['b'], null])
  const list = createTransferState(listsOf(['a', 'b', 'c', 'd'], []), { sourceID: 'S', targetID: 'T', source: { current: 'a' } })
  const pointed = unwrap(synchronizeTransferState(list, { nodes: listsOf(['a', 'b', 'd'], []), source: { current: 'c' } }))
  assert.equal(pointed.source.cursor.current, 'd', 'the place that the owner gave decides, not the one before it')
  assert.equal(sync({ source: { selected: ['missing'] } }).error.code, 'selected-id-outside-domain')
  assert.equal(sync({ source: { current: 'missing' } }).error.code, 'choice-cursor-outside-domain')
  // An item that cannot be used is no place to go to, but the owner may point at it.
  assert.equal(unwrap(sync({ source: { current: 'b' } }, { eligible: (id) => id !== 'b' })).source.cursor.current, 'b')
  assert.equal(unwrap(sync({})), state)
  assert.equal(unwrap(sync({ nodes: NODES.map((node) => node) })), state)
  assert.equal(sync({ nodes: NODES.filter(({ id }) => id !== 'available') }).ok, false)
  const swapped = unwrap(sync({ sourceID: 'chosen', targetID: 'available' }))
  assert.deepEqual(read(swapped), [[['c'], [], null], [['a', 'b'], [], null]].map(([ids], index) => [ids, [], index === 0 ? 'c' : 'a']))
})

test('other records with the same places keep the items of both lists', () => {
  const state = create({ source: { selected: ['a'], current: 'a' } })
  const renamed = NODES.map((node) => ({ ...node, label: node.id }))
  const next = unwrap(synchronizeTransferState(state, { nodes: renamed }))
  assert.equal(next.nodes[2], renamed[2])
  for (const side of SIDES) {
    assert.equal(getTransferItems(next, side), getTransferItems(state, side))
    assert.equal(next[side], state[side])
  }
})

test('a refused repair of the place changes nothing', () => {
  const nodes = [...NODES, { id: 'd', parentID: 'available' }]
  const state = createTransferState(nodes, { ...LISTS, source: { current: 'a' } })
  const refused = applyTransferEvent(state, { type: 'move', from: 'source', ids: ['a'] }, { eligible: (id) => id !== 'b', maxScan: 1 })
  assert.equal(refused.error.code, 'scan-ceiling-reached')
  assert.deepEqual(items(state, 'source'), ['a', 'b', 'd'])
})

test('a step in a list builds no index, and a dense move builds one next tree', () => {
  for (const size of [16, 128, 4096]) {
    const ids = Array.from({ length: size }, (_, id) => id)
    const nodes = [{ id: 'left', parentID: null }, { id: 'right', parentID: null }, ...ids.map((id) => ({ id, parentID: 'left' }))]
    const state = createTransferState(nodes, { sourceID: 'left', targetID: 'right', source: { selected: ids, current: 0 } })
    let writes = 0, stepped, moved
    const { set } = Map.prototype
    Map.prototype.set = function (...args) { writes += 1; return set.apply(this, args) }
    try {
      stepped = apply(state, inList('source', 'next'))
      assert.equal(writes, 0)
      moved = apply(state, { type: 'move', from: 'source' })
    } finally { Map.prototype.set = set }
    assert.ok(writes <= 18 * (size + 2), JSON.stringify({ size, writes }))
    assert.equal(getTransferItems(stepped.state, 'source'), getTransferItems(state, 'source'))
    assert.deepEqual(items(moved.state, 'target'), ids)
    assert.deepEqual(items(moved.state, 'source'), [])
  }
})

test('a state that nobody holds is released while its successor stays', { skip: typeof global.gc !== 'function' }, async () => {
  let retired
  const successor = (() => {
    const state = create({ source: { selected: ['a'] } })
    retired = new WeakRef(state)
    return apply(state, { type: 'move', from: 'source' }).state
  })()
  for (let attempt = 0; attempt < 25; attempt += 1) { await new Promise((resolve) => setImmediate(resolve)); global.gc() }
  assert.equal(retired.deref(), undefined)
  assert.deepEqual(items(successor, 'source'), ['b'])
})

const HOST = {
  toEvent: ({ side, input }) => input === 'move'
    ? { type: 'move', from: side }
    : ({ down: 'next', space: 'toggle', enter: 'activate', escape: 'clear' })[input] === undefined
      ? null
      : inList(side, ({ down: 'next', space: 'toggle', enter: 'activate', escape: 'clear' })[input]),
  toEffect: (command) => command,
  toText: ({ input }) => input.length === 1 ? input : null,
  unsupported: ({ input }, name) => ({ class: 'transition-rejection', code: 'unsupported-dom-key', message: `${name} has no use for ${input}.` }),
}
const VALUES = ['nodes', 'sourceValue', 'targetValue', 'sourceHighlightedValue', 'targetHighlightedValue']
const upper = (name) => `${name[0].toUpperCase()}${name.slice(1)}`

/** A transfer that writes down everything that it says, in the order in which it does. */
function traced(options = {}, more = {}) {
  const trace = []
  const { onMove, ...rest } = options
  const listeners = Object.fromEntries(VALUES.map((name) => [`on${upper(name)}Change`, (change) => {
    trace.push(`${name} ${JSON.stringify(name === 'nodes' ? change.value.filter(({ parentID }) => parentID === 'T').map(({ id }) => id) : change.value)}`)
    options[`on${upper(name)}Change`]?.(change)
  }]))
  const controller = unwrap(createTransferController({
    sourceID: 'S', targetID: 'T', ...(rest.nodes === undefined ? { defaultNodes: listsOf(['a', 'b', 'c'], ['x']) } : {}), ...rest, ...listeners,
    onMove: (move) => { trace.push(`move ${move.from} ${move.ids}`); onMove?.(move) },
    onActivate: (side, id) => { trace.push(`activate ${side} ${id}`) },
  }, { ...HOST, publishEffect: ({ type, side, id }) => { if (type !== 'items-moved') trace.push(`!${type} ${side} ${id}`) }, ...more }))
  return { controller, said: () => trace.splice(0), state: () => read(controller.getSnapshot().state) }
}

function random(seed) {
  let state = seed
  return (limit) => {
    state = (Math.imul(state, 1103515245) + 12345) >>> 0
    return Math.floor((state / 2 ** 32) * limit)
  }
}

test('an owner that accepts everything gets the same transfer as no owner, and hears of every value', () => {
  let moves = 0
  const all = ['a', 'b', 'c', 'd', 'e', 'f'], nodes = listsOf(all.slice(0, 4), all.slice(4))
  const policies = { eligible: (id) => id !== 'c', canMove: (id, from) => id !== 'e' || from === 'source', capacity: { target: 4 } }
  for (const held of powerset(VALUES)) for (const answers of ['at once', 'inside']) for (let seed = 1; seed <= 8; seed += 1) {
    const next = random(seed * 7919)
    const start = { nodes, sourceValue: [], targetValue: [], sourceHighlightedValue: null, targetHighlightedValue: null }
    const known = { ...start }, heard = { ...start }
    let owned
    const given = () => Object.fromEntries(held.map((name) => [name, known[name]]))
    const learn = (to, name, answer) => ({ value, previousValue }) => {
      if (!(answer && held.includes(name))) assert.deepEqual(previousValue, to[name], name)
      to[name] = value
      if (answer && answers === 'inside' && held.includes(name)) unwrap(owned.syncControlledValues(given()))
    }
    const listen = (to, answer) => Object.fromEntries(VALUES.map((name) => [`on${upper(name)}Change`, learn(to, name, answer)]))
    const free = unwrap(createTransferController({ sourceID: 'S', targetID: 'T', policies, defaultNodes: nodes, ...listen(heard, false) }, HOST))
    owned = unwrap(createTransferController({
      sourceID: 'S', targetID: 'T', policies, ...(held.includes('nodes') ? {} : { defaultNodes: nodes }), ...given(), ...listen(known, true),
    }, HOST))
    for (let step = 0; step < 30; step += 1) {
      const side = SIDES[next(2)], id = all[next(all.length)]
      const event = [
        inList(side, 'next'), inList(side, 'previous'), inList(side, 'toggle'), inList(side, 'clear'), inList(side, { type: 'toggle', id }),
        { type: 'move', from: side }, { type: 'move', from: side, ids: [id] }, { type: 'move-all', from: side },
      ][next(8)]
      const [alone, together] = [free, owned].map((controller) => controller.handleEvent(event))
      if (answers === 'at once') for (let round = 0; round < 3; round += 1) unwrap(owned.syncControlledValues(given()))
      assert.equal(alone.ok, together.ok)
      const state = free.getSnapshot().state
      assert.deepEqual(read(owned.getSnapshot().state), read(state), JSON.stringify({ held, answers, seed, step, event }))
      for (const picture of [known, heard]) assert.deepEqual(
        [picture.nodes.map(({ id: node, parentID }) => [node, parentID]), picture.sourceValue, picture.targetValue, picture.sourceHighlightedValue, picture.targetHighlightedValue],
        [state.nodes.map(({ id: node, parentID }) => [node, parentID]), state.source.selection.selected, state.target.selection.selected, state.source.cursor.current, state.target.cursor.current],
      )
      if (alone.ok && event.type !== 'listbox') moves += 1
    }
  }
  assert.ok(moves > 1000, String(moves))
})

test('an owner of the nodes hears of the move, and of the choice only once it has agreed', () => {
  let asked
  const { controller, said, state } = traced({
    nodes: listsOf(['a', 'b', 'c'], ['x']), defaultSourceValue: ['b'], defaultSourceHighlightedValue: 'b', onMove: (move) => { asked = move },
  })
  const before = controller.getSnapshot().state
  assert.equal(controller.handleKeyboardInput('source', 'move').ok, true)
  assert.equal(controller.getSnapshot().state, before)
  assert.deepEqual(said(), ['nodes ["x","b"]', 'move source b'])
  unwrap(controller.syncControlledValues({ nodes: before.nodes }))
  assert.deepEqual(said(), [])
  assert.deepEqual(state()[0], [['a', 'b', 'c'], ['b'], 'b'])
  unwrap(controller.syncControlledValues({ nodes: asked.nodes }))
  assert.deepEqual(said(), ['sourceValue []', 'sourceHighlightedValue "c"'])
  assert.deepEqual(state(), [[['a', 'c'], [], 'c'], [['x', 'b'], [], null]])

  const nodes = listsOf(['a', 'b'], [])
  const refusing = traced({ nodes, sourceValue: ['a'], sourceHighlightedValue: 'a' })
  refusing.controller.handleKeyboardInput('source', 'move')
  unwrap(refusing.controller.syncControlledValues({ nodes, sourceValue: ['a'], sourceHighlightedValue: 'a' }))
  assert.deepEqual(refusing.said(), ['nodes ["a"]', 'move source a'], 'a refused move changes nothing else')
  assert.deepEqual(refusing.state()[0], [['a', 'b'], ['a'], 'a'])
})

test('an owner that agrees inside the callback hears everything in the order in which it became true', () => {
  const run = (held) => {
    let owned
    const nodes = listsOf(['a', 'b'], [])
    const known = { nodes, sourceValue: ['a'], sourceHighlightedValue: 'a' }
    const given = () => Object.fromEntries(held.map((name) => [name, known[name]]))
    const learn = (name) => ({ value }) => { known[name] = value; if (held.includes(name)) unwrap(owned.syncControlledValues(given())) }
    const { controller, said } = traced({
      ...given(), ...(held.includes('nodes') ? {} : { defaultNodes: nodes }),
      ...(held.includes('sourceValue') ? {} : { defaultSourceValue: ['a'] }), ...(held.includes('sourceHighlightedValue') ? {} : { defaultSourceHighlightedValue: 'a' }),
      onNodesChange: learn('nodes'), onSourceValueChange: learn('sourceValue'), onSourceHighlightedValueChange: learn('sourceHighlightedValue'),
    })
    owned = controller
    controller.handleKeyboardInput('source', 'move')
    controller.handleEvent(inList('source', { type: 'activate', id: 'b' }))
    return { said: said(), state: read(controller.getSnapshot().state) }
  }
  const alone = run([])
  assert.deepEqual(alone.said, [
    '!focus source b', 'sourceValue []', 'sourceHighlightedValue "b"', 'nodes ["a"]', 'move source a',
    '!focus source b', '!activate source b', 'sourceValue ["b"]', 'activate source b',
  ])
  for (const held of powerset(['nodes', 'sourceValue', 'sourceHighlightedValue'])) {
    const { said, state } = run(held)
    assert.deepEqual(state, alone.state, String(held))
    // Whoever holds the nodes is asked before the place can change. An owner that answers the choice with the place
    // from before the move hears of the new place twice.
    const same = (lines) => [...new Set(lines.filter((line) => line !== '!focus source b'))].sort()
    assert.deepEqual(same(said), same(alone.said), String(held))
  }
})

test('an owner that keeps a value is told again what does not fit it', () => {
  const nodes = listsOf(['a', 'b'], ['x'])
  const { controller, said, state } = traced({ nodes, sourceValue: ['a', 'b'], sourceHighlightedValue: 'a' })
  const moved = nodes.map((node) => node.id === 'a' ? { ...node, parentID: 'T' } : node)
  for (let round = 0; round < 2; round += 1) {
    unwrap(controller.syncControlledValues({ nodes: moved, sourceValue: ['a', 'b'], sourceHighlightedValue: 'a' }))
    assert.deepEqual(said(), ['sourceValue ["b"]', 'sourceHighlightedValue "b"'])
  }
  assert.deepEqual(state()[0], [['b'], ['b'], 'b'])
  assert.equal(controller.syncControlledValues({ nodes: moved }).ok, false)
})

test('a disabled or read-only transfer refuses by the rules of every control', () => {
  const { controller, said } = traced({ defaultSourceValue: ['a'], readOnly: true })
  const rules = { sourceID: 'S', targetID: 'T' }
  assert.equal(controller.canMove({ type: 'move', from: 'source' }), false)
  assert.equal(controller.handleEvent({ type: 'move', from: 'source' }).error.code, 'interaction-read-only')
  assert.equal(controller.handleKeyboardInput('source', 'space').error.code, 'interaction-read-only')
  assert.equal(controller.handleKeyboardInput('source', 'escape').error.code, 'unsupported-dom-key')
  assert.equal(controller.handleKeyboardInput('source', 'down').ok, true)
  assert.equal(controller.available('a'), true)
  said()
  unwrap(controller.configure({ ...rules, disabled: true }))
  assert.equal(controller.handleKeyboardInput('source', 'down').error.code, 'interaction-disabled')
  assert.equal(controller.available('a'), false)
  unwrap(controller.configure({ ...rules, disabledItems: ['a', 'gone'] }))
  assert.deepEqual([controller.available('a'), controller.available('b'), controller.available('gone'), controller.available('S')], [false, true, false, false])
  assert.equal(controller.canMove({ type: 'move', from: 'source' }), false)
  assert.equal(controller.canMove({ type: 'move-all', from: 'source' }), true)
  unwrap(controller.configure({ ...rules, policies: { capacity: { target: 2 } } }))
  assert.equal(controller.canMove({ type: 'move', from: 'source' }), true)
  assert.equal(controller.canMove({ type: 'move-all', from: 'source' }), false)
  assert.deepEqual(said(), ['sourceHighlightedValue "b"'], 'only the place on the disabled item had to change')
  assert.equal(controller.configure({ ...rules, policies: { capacity: { target: 0.5 } } }).error.code, 'invalid-count')
})

test('an item that is disabled where the person is keeps the transfer usable', () => {
  const { controller, state } = traced({ disabledItems: ['a'], defaultSourceHighlightedValue: 'a' })
  assert.equal(state()[0][2], 'a')
  assert.equal(controller.handleKeyboardInput('source', 'down').ok, true)
  assert.equal(state()[0][2], 'b')
})

test('Escape clears a choice and is left to what is around when there is none', () => {
  const { controller, state } = traced({ defaultSourceValue: ['a'], disabledItems: ['b'] })
  assert.equal(controller.handleKeyboardInput('target', 'escape').error.code, 'unsupported-dom-key')
  assert.equal(controller.handleKeyboardInput('source', 'escape').ok, true)
  assert.deepEqual(state()[0][1], [])
  assert.equal(controller.handleKeyboardInput('source', 'escape').error.code, 'unsupported-dom-key')
})

test('letters find an item of the list that they are typed in', () => {
  const names = { a: 'Anna', b: 'Bert', c: 'Bernd', x: 'Emil', y: 'Bea' }
  const { controller, state } = traced({ defaultNodes: listsOf(['a', 'b', 'c'], ['x', 'y']), typeahead: { textValue: (id) => names[id] } })
  for (const key of ['b', 'e', 'r', 'n']) assert.equal(controller.handleKeyboardInput('source', key).ok, true)
  assert.equal(state()[0][2], 'c')
  assert.equal(controller.handleKeyboardInput('target', 'e').ok, true, 'the letters of the other list are over')
  assert.equal(state()[1][2], 'x')
  assert.equal(controller.handleKeyboardInput('target', 'z').error.code, 'typeahead-no-match')
  assert.equal(controller.handleKeyboardInput('source', 'a').ok, true)
  assert.equal(state()[0][2], 'a')
})

test('a letter that a callback sends in the other list does not mix with the key that is being read', () => {
  const names = { a: 'Anna', b: 'Bert', x: 'Emil', y: 'Bea' }
  let sent = false
  const { controller, state } = traced({
    defaultNodes: listsOf(['a', 'b'], ['x', 'y']), typeahead: { textValue: (id) => names[id] },
    onSourceHighlightedValueChange: () => { if (!sent) { sent = true; controller.handleKeyboardInput('target', 'b') } },
  })
  controller.handleKeyboardInput('source', 'a')
  assert.deepEqual([state()[0][2], state()[1][2]], ['a', 'y'])
  controller.handleKeyboardInput('source', 'b')
  assert.deepEqual([state()[0][2], state()[1][2]], ['b', 'y'])
})

test('a transfer without two lists cannot be made', () => {
  assert.equal(createTransferController({ sourceID: 'S', targetID: 'T' }, HOST).error.code, 'transfer-bucket-invalid')
  assert.equal(createTransferController({ nodes: listsOf(['a'], []), sourceID: 'S', targetID: 'T', targetValue: ['a'] }, HOST).error.code, 'selected-id-outside-domain')
})

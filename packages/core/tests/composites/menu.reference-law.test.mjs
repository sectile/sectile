/* Composite evidence: every menu event over whole small trees, against a model that knows only where the person is */
import assert from 'node:assert/strict'
import test from 'node:test'
import { applyReferenceMenuEvent } from '../../.verification-dist/internal/reference/composites/menu.reference.js'
import { menuIntent } from '../../.verification-dist/internal/composites/menu.composite.js'
import { applyMenuEvent, createMenuState, tryCreateMenuState } from '../../.verification-dist/menu.js'
import { applyMenuButtonEvent, createMenuButtonState } from '../../.verification-dist/menu-button.js'
import { applyMenubarEvent, createMenubarState } from '../../.verification-dist/menubar.js'
import { applyNavigationMenuEvent, createNavigationMenuState } from '../../.verification-dist/navigation-menu.js'
import { createTree } from '../../.verification-dist/structures/tree.js'
import { powerset, unwrap } from '../support.mjs'

const TREES = {
  empty: [],
  one: [['a', null]],
  branch: [['a', null], ['b', 'a']],
  nested: [
    ['file', null], ['new', 'file'], ['recent', 'file'], ['one', 'recent'], ['two', 'recent'], ['open', 'file'],
    ['edit', null], ['undo', 'edit'], ['help', null],
  ],
}
const treeOf = (nodes) => createTree(nodes.map(([id, parentID]) => ({ id, parentID })))
const trees = Object.entries(TREES).map(([name, nodes]) => [name, treeOf(nodes), nodes.map(([id]) => id)])

/** Every state that a menu can be in: closed, without a current item, on an item, and on an item whose submenu is open. */
function* states(tree, ids) {
  const way = (id) => id === null ? [] : [...way(tree.parentOf(id)), id]
  yield [false, null, []]
  for (const id of [null, ...ids]) if (id === null || tree.isLeaf(id) === false) yield [true, null, way(id)]
  for (const id of ids) {
    yield [true, id, way(tree.parentOf(id))]
    if (tree.isLeaf(id) === false) yield [true, id, way(id)]
  }
}
const events = (ids) => [
  'open-popup', 'close-popup', 'next', 'previous', 'next-root', 'previous-root', 'first', 'last', 'open-submenu', 'close-submenu',
  'invoke', 'escape', { type: 'invoke', close: false }, { type: 'open-submenu', focus: false },
  ...[false, 'first', 'last'].map((focus) => ({ type: 'open-popup', focus })),
  { type: 'close-popup', focus: false },
  ...[...ids, 'nowhere'].flatMap((id) => [{ type: 'focus', id }, { type: 'switch-submenu', id }]),
  'jump', { type: 'jump' },
]
const observe = (result) => result.ok
  ? {
      ok: true,
      state: { open: result.value.state.open, current: result.value.state.cursor.current, openPath: result.value.state.openPath },
      commands: result.value.commands,
    }
  : { ok: false, errorClass: result.error.class, errorCode: result.error.code }
const observeReference = (result) => result.ok
  ? { ok: true, state: result.value.state, commands: result.value.commands }
  : { ok: false, errorClass: result.errorClass, errorCode: result.errorCode }

test('every event in every state of a menu does what the independent model does', () => {
  let compared = 0
  for (const [name, tree, ids] of trees) {
    const disabledSets = ids.length < 4 ? [...powerset(ids)] : [[], ['file'], ['recent', 'new'], ['edit', 'one'], ['help', 'open'], ids]
    for (const disabledItems of disabledSets) for (const persistent of [false, true]) {
      const rules = { persistent, disabled: (id) => disabledItems.includes(id) }
      for (const [open, current, path] of states(tree, ids)) for (const event of events(ids)) {
        // A persistent menu has no closed state.
        if (persistent && !open) continue
        const state = createMenuState(tree, open, current, path)
        const actual = applyMenuEvent(tree, state, event, rules)
        const where = `${name} ${JSON.stringify({ open, current, path, event, persistent, disabledItems })}`
        assert.deepEqual(observe(actual), observeReference(applyReferenceMenuEvent(tree, state, event, rules)), where)
        if (actual.ok) {
          const { state: next } = actual.value
          // Every state that a menu reaches is one that it could be created in, and nothing new is made for no change.
          const same = tryCreateMenuState(tree, next.open, next.cursor.current, next.openPath)
          assert.equal(same.ok, true, `${where} leads to a state that no menu may have: ${same.error?.message}`)
          const unchanged = next.open === open && next.cursor.current === current && next.openPath.length === path.length
          if (unchanged) assert.ok(next === state, `${where} makes a new state for no change`)
          if (persistent) assert.equal(next.open, true, `${where} closes a menu that is a part of the page`)
        }
        compared += 1
      }
    }
  }
  assert.ok(compared > 5_000, `${compared} transitions compared`)
})

test('a menu bar and a navigation menu are menus that never close', () => {
  const [, tree, ids] = trees.at(-1)
  for (const [create, apply] of [[createMenubarState, applyMenubarEvent], [createNavigationMenuState, applyNavigationMenuEvent]]) {
    assert.equal(create(tree).open, true)
    for (const [open, current, path] of states(tree, ids)) for (const event of events(ids)) {
      if (!open) continue
      const state = create(tree, current, path), policies = { disabled: (id) => id === 'edit' }
      assert.deepEqual(observe(apply(tree, state, event, policies)), observe(applyMenuEvent(tree, state, event, { ...policies, persistent: true })))
    }
  }
})

test('the menu of a menu button is a menu that opens and closes', () => {
  const [, tree, ids] = trees.at(-1), policies = { disabled: (id) => id === 'edit' }
  assert.equal(createMenuButtonState(tree).open, false)
  for (const [open, current, path] of states(tree, ids)) for (const event of events(ids)) {
    const state = createMenuButtonState(tree, open, current, path)
    assert.deepEqual(observe(applyMenuButtonEvent(tree, state, event, policies)), observeReference(applyReferenceMenuEvent(tree, state, event, { ...policies, persistent: false })))
  }
})

test('a person leaves a submenu for its item, and a menu for the place that they came from', () => {
  const [, tree] = trees.at(-1), inside = createMenuState(tree, true, 'two', ['file', 'recent'])
  const run = (state, event, rules) => {
    const { state: next, commands } = unwrap(applyMenuEvent(tree, state, event, rules))
    return [next.open, next.cursor.current, next.openPath, commands]
  }
  assert.deepEqual(run(inside, 'escape'), [true, 'recent', ['file'], [{ type: 'focus', id: 'recent' }]])
  assert.deepEqual(run(createMenuState(tree, true, 'file'), 'close-submenu'), [true, 'file', [], []])
  assert.deepEqual(run(createMenuState(tree, true, 'file'), 'escape'), [false, null, [], [{ type: 'restore-focus' }]])
  assert.deepEqual(run(inside, 'invoke'), [false, null, [], [{ type: 'invoke', id: 'two' }, { type: 'restore-focus' }]])
  assert.deepEqual(run(inside, 'invoke', { persistent: true }), [true, 'file', [], [{ type: 'invoke', id: 'two' }, { type: 'focus', id: 'file' }]])
  assert.deepEqual(run(createMenuState(tree, true, 'help'), 'invoke', { persistent: true }), [true, 'help', [], [{ type: 'invoke', id: 'help' }]])
  // An item with a submenu opens it, also when the menu should stay open for a plain item.
  assert.deepEqual(run(createMenuState(tree, true, 'recent', ['file']), { type: 'invoke', close: false }),
    [true, 'one', ['file', 'recent'], [{ type: 'focus', id: 'one' }]])
  assert.deepEqual(run(createMenuState(tree), { type: 'open-popup', focus: 'last' }), [true, 'help', [], [{ type: 'focus', id: 'help' }]])
})

test('a menu refuses a state in which the open submenus and the current item do not agree', () => {
  const [, tree] = trees.at(-1)
  const code = (...input) => { const result = tryCreateMenuState(tree, ...input); return result.ok ? null : result.error.code }
  assert.equal(code('yes'), 'invalid-menu-open')
  assert.equal(code(true, null, ['new']), 'invalid-menu-open-path')
  assert.equal(code(true, null, ['nowhere']), 'invalid-menu-open-path')
  assert.equal(code(true, null, ['recent']), 'disconnected-menu-open-path')
  assert.equal(code(true, null, ['file', 'edit']), 'disconnected-menu-open-path')
  assert.equal(code(false, 'file'), 'closed-menu-has-active-state')
  assert.equal(code(false, null, ['file']), 'closed-menu-has-active-state')
  assert.equal(code(true, 'new'), 'menu-cursor-hidden')
  assert.equal(code(true, 'nowhere'), 'menu-cursor-hidden')
  assert.equal(code(true, 'edit', ['file']), 'menu-cursor-beside-open-path')
  assert.equal(code(true, 'file', ['file', 'recent']), 'menu-cursor-beside-open-path')
  assert.equal(code(true, 'file', ['file']), null)
})

test('a state that Core did not make is checked and then copied', () => {
  const [, tree] = trees.at(-1), openPath = ['file']
  const foreign = (more) => ({ open: true, cursor: { current: 'new', anchor: null }, openPath, ...more })
  const taken = unwrap(applyMenuEvent(tree, foreign(), 'open-popup')).state
  openPath.push('recent')
  assert.deepEqual(taken.openPath, ['file']); assert.ok(Object.isFrozen(taken.openPath))
  for (const [state, code] of [
    [{ open: true, cursor: { current: 'new' }, openPath: [] }, 'menu-cursor-hidden'],
    [{ open: 1, cursor: { current: null }, openPath: [] }, 'invalid-menu-open'],
    [{ open: false, cursor: { current: 'file' }, openPath: [] }, 'closed-menu-has-active-state'],
  ]) {
    const result = applyMenuEvent(tree, state, 'next')
    assert.deepEqual([result.ok, result.error?.class, result.error?.code], [false, 'transition-rejection', code])
  }
})

test('only the ways out of a menu stay open to a person while it is disabled', () => {
  const [, , ids] = trees.at(-1)
  assert.deepEqual(events(ids).filter((event) => menuIntent(event) !== 'navigate'),
    ['close-popup', 'close-submenu', 'escape', { type: 'close-popup', focus: false }])
})

test('a person who is somewhere else already is not brought back, and one who looks along a row sees each submenu', () => {
  const [, tree] = trees.at(-1), inside = createMenuState(tree, true, 'two', ['file', 'recent'])
  const run = (state, event, rules) => {
    const { state: next, commands } = unwrap(applyMenuEvent(tree, state, event, rules))
    return [next.open, next.cursor.current, next.openPath, commands]
  }
  const away = { type: 'close-popup', focus: false }, to = (id) => ({ type: 'switch-submenu', id })
  assert.deepEqual(run(inside, away, { persistent: true }), [true, 'file', [], []])
  assert.deepEqual(run(inside, away), [false, null, [], []])
  assert.deepEqual(run(inside, to('edit')), [true, 'edit', ['edit'], [{ type: 'focus', id: 'edit' }]])
  // An item without a submenu, or one that does nothing, does not end the look around.
  assert.deepEqual(run(inside, to('help')), [true, 'two', ['file', 'recent'], []])
  assert.deepEqual(run(inside, to('edit'), { disabled: (id) => id === 'edit' }), [true, 'two', ['file', 'recent'], []])
  // Nothing is open beside this item, so there is nothing to pass on.
  assert.deepEqual(run(createMenuState(tree, true, 'file'), to('edit')), [true, 'file', [], []])
})

test('menu root movement publishes one root focus and the destination branch only', () => {
  const tree = createTree([{ id: 'file', parentID: null }, { id: 'recent', parentID: 'file' }, { id: 'one', parentID: 'recent' },
    { id: 'edit', parentID: null }, { id: 'undo', parentID: 'edit' }, { id: 'help', parentID: null }])
  const nested = createMenuState(tree, true, 'one', ['file', 'recent'])
  const moved = unwrap(applyMenuEvent(tree, nested, 'next-root'))
  assert.equal(moved.state.cursor.current, 'edit'); assert.deepEqual(moved.state.openPath, ['edit'])
  assert.deepEqual(moved.commands, [{ type: 'focus', id: 'edit' }])
  const leaf = unwrap(applyMenuEvent(tree, moved.state, 'next-root'))
  assert.equal(leaf.state.cursor.current, 'help'); assert.deepEqual(leaf.state.openPath, [])
  const wrapped = unwrap(applyMenuEvent(tree, leaf.state, 'next-root'))
  assert.equal(wrapped.state.cursor.current, 'file'); assert.deepEqual(wrapped.state.openPath, [])
  const disabled = unwrap(applyMenuEvent(tree, nested, 'next-root', { disabled: id => id === 'edit' }))
  assert.equal(disabled.state.cursor.current, 'edit'); assert.deepEqual(disabled.state.openPath, [])
})

/** A tree that counts what is read from it and has no list of everything that is shown. */
function counted(nodes) {
  const actual = createTree(nodes), work = { parent: 0, depth: 0, rank: 0, at: 0 }
  const level = (sequence) => sequence === null ? null : {
    size: sequence.size,
    indexOf(id) { work.rank++; return sequence.indexOf(id) },
    at(index) { work.at++; return sequence.at(index) },
    get ids() { throw new Error('a menu must use the indexed view of a level') },
  }
  const tree = {
    ...Object.fromEntries(['has', 'isLeaf', 'ancestorsOf'].map(name => [name, actual[name].bind(actual)])),
    size: actual.size, roots: level(actual.roots),
    parentOf(id) { work.parent++; return actual.parentOf(id) },
    depthOf(id) { work.depth++; return actual.depthOf(id) },
    childrenOf: (id) => level(actual.childrenOf(id)),
    visible() { throw new Error('a menu must not list everything that is shown') },
  }
  return { tree, work, reset() { for (const key of Object.keys(work)) work[key] = 0 } }
}

test('menu root movement work follows ancestor depth instead of unrelated tree cardinality', () => {
  for (const count of [1_000, 10_000, 100_000]) {
    const depth = 32, nodes = [{ id: 'root', parentID: null }]
    for (let i = 1; i <= depth; i++) nodes.push({ id: 'nested-' + i, parentID: i === 1 ? 'root' : 'nested-' + (i - 1) })
    for (let i = nodes.length; i < count; i++) nodes.push({ id: 'root-' + i, parentID: null })
    const { tree, work, reset } = counted(nodes)
    const path = ['root', ...Array.from({ length: depth - 1 }, (_, i) => 'nested-' + (i + 1))]
    const state = createMenuState(tree, true, 'nested-' + depth, path)
    reset()
    const result = unwrap(applyMenuEvent(tree, state, 'next-root'))
    assert.equal(result.state.cursor.current, 'root-' + (depth + 1)); assert.equal(result.commands.length, 1)
    assert.deepEqual(work, { parent: depth + 1, depth: 0, rank: 1, at: 1 })
  }
})

test('an arrow, a pointer and an opened submenu read a fixed number of items of a menu of any size', () => {
  const seen = new Set()
  for (const count of [10, 1_000, 99_000]) {
    const nodes = [{ id: 'file', parentID: null }, ...Array.from({ length: count }, (_, i) => ({ id: 'item-' + i, parentID: 'file' }))]
    nodes.push({ id: 'deep', parentID: 'item-5' })
    const { tree, work, reset } = counted(nodes), state = createMenuState(tree, true, 'item-5', ['file']), costs = []
    for (const event of ['next', 'previous', 'last', { type: 'focus', id: 'item-9' }, 'open-submenu', 'close-submenu', 'escape']) {
      reset()
      assert.equal(applyMenuEvent(tree, state, event).ok, true)
      costs.push({ ...work })
    }
    seen.add(JSON.stringify(costs))
  }
  assert.equal(seen.size, 1, [...seen].join('\n'))
})

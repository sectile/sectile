/* Composite evidence: the controllers that every host of a grid, a tree grid or a tree shares, driven by a made-up host */
import assert from 'node:assert/strict'
import test from 'node:test'
import { createGridController } from '../../.verification-dist/grid-control.js'
import { createGrid } from '../../.verification-dist/structures/grid.js'
import { createTree } from '../../.verification-dist/structures/tree.js'
import { createTreeGridController, createTreeGridModelFromRows } from '../../.verification-dist/tree-grid.js'
import { createCheckboxTreeController, createTreeViewController } from '../../.verification-dist/tree-view.js'
import { powerset, unwrap } from '../support.mjs'

const NODES = [
  { id: 'root', parentID: null }, { id: 'child', parentID: 'root' }, { id: 'leaf', parentID: 'child' },
  { id: 'other', parentID: 'root' }, { id: 'second', parentID: null }, { id: 'last', parentID: 'second' },
]
// The same branches, where one of them stands in another one.
const MOVED = NODES.map((node) => node.id === 'child' ? { ...node, parentID: 'second' } : node)
const WITHOUT = (...ids) => NODES.filter(({ id }) => !ids.includes(id))
const model = (nodes) => createTreeGridModelFromRows(nodes.map((node) => ({ ...node, cells: [`${node.id}-0`, `${node.id}-1`] })))
const CELLS = NODES.flatMap(({ id }) => [`${id}-0`, `${id}-1`])

const host = (more = {}) => ({
  toEvent: (input) => (input === '?' ? null : input),
  toEffect: (command) => `${command.type}:${command.id}${command.reason === undefined ? '' : `:${command.reason}`}`,
  unsupported: (input, name) => ({ class: 'transition-rejection', code: 'unsupported-dom-key', message: `${name} has no use for ${input}.` }),
  ...more,
})
const cellEvents = (cells) => [
  'left', 'right', 'up', 'down', 'row-start', 'row-end', 'first', 'last', 'select', 'start-edit', 'commit-edit', 'cancel-edit', 'leave',
  ...cells.flatMap((id) => ['focus', 'select', 'start-edit'].map((type) => ({ type, id }))),
]
const branchEvents = ['root', 'child', 'second'].flatMap((id) => [true, false].map((open) => ({ type: 'set-expanded', id, open })))
const treeEvents = [
  'next', 'previous', 'first', 'last', 'right', 'left', 'toggle-select', ...branchEvents,
  ...NODES.flatMap(({ id }) => ['focus', 'toggle-select'].map((type) => ({ type, id }))),
]
const cellFields = { value: 'onValueChange', highlightedValue: 'onHighlightedValueChange', editMode: 'onEditModeChange' }
const treeFields = { value: 'onValueChange', expandedValues: 'onExpandedValuesChange', highlightedValue: 'onHighlightedValueChange' }

/** Each control with its items, a second set of the same items in another place, and the values an owner can hold. */
const CONTROLS = {
  grid: {
    create: createGridController,
    items: { grid: createGrid([['a', 'b', null], [null, 'c', 'd']]) },
    others: { grid: createGrid([['d', null, 'c'], ['b', 'a', null]]) },
    fewer: { grid: createGrid([['a', 'b']]) },
    start: 'c', next: 'b', gone: 'c', chosen: 'c',
    fields: cellFields, empty: { value: null, highlightedValue: null, editMode: 'navigation' }, plain: true,
    events: cellEvents(['a', 'b', 'c', 'd']), pick: 'select', move: 'up',
  },
  'tree grid': {
    create: createTreeGridController,
    items: { model: model(NODES) },
    others: { model: model(MOVED) },
    fewer: { model: model(WITHOUT('leaf', 'second', 'last')) },
    start: 'second-1', next: 'root-0', gone: 'second-1', chosen: 'second-1',
    fields: { value: cellFields.value, expandedValue: 'onExpandedValueChange', highlightedValue: cellFields.highlightedValue, editMode: cellFields.editMode },
    empty: { value: null, expandedValue: [], highlightedValue: null, editMode: 'navigation' },
    events: [...cellEvents(CELLS), 'expand', 'collapse', ...branchEvents], pick: 'select', move: 'up',
  },
  tree: {
    create: createTreeViewController,
    items: { tree: createTree(NODES), selectionMode: 'multiple' },
    others: { tree: createTree(MOVED), selectionMode: 'multiple' },
    fewer: { tree: createTree(WITHOUT('leaf', 'second', 'last')), selectionMode: 'multiple' },
    start: 'second', next: 'root', gone: 'second', chosen: 'second',
    fields: treeFields, empty: { value: [], expandedValues: [], highlightedValue: null },
    events: treeEvents, pick: 'toggle-select', move: 'previous',
  },
  'checkbox tree': {
    create: createCheckboxTreeController,
    items: { tree: createTree(NODES) },
    others: { tree: createTree(MOVED) },
    fewer: { tree: createTree(WITHOUT('leaf', 'second', 'last')) },
    start: 'second', next: 'root', gone: 'second', chosen: 'last',
    fields: treeFields, empty: { value: [], expandedValues: [], highlightedValue: null },
    events: treeEvents, pick: 'toggle-select', move: 'previous',
  },
}
const read = (controller) => {
  const { cursor, selection, expansion, editMode } = controller.getSnapshot().state
  return { current: cursor.current, selected: [...selection.selected], expanded: [...expansion?.ids ?? []], editMode }
}
function random(seed) {
  let state = seed
  return (limit) => {
    state = (Math.imul(state, 1103515245) + 12345) >>> 0
    return Math.floor((state / 2 ** 32) * limit)
  }
}

/** A control whose owner holds the named values and accepts each change that it hears of. */
function agreeing(control, held) {
  const store = Object.fromEntries(held.map((field) => [field, control.empty[field]]))
  const effects = []
  const listeners = Object.fromEntries(held.map((field) => [
    control.fields[field], (change) => { store[field] = control.plain ? change : change.value },
  ]))
  const controller = unwrap(control.create({ ...control.items, ...store, ...listeners }, host({ publishEffect: (effect) => effects.push(effect) })))
  return { controller, effects, store }
}

for (const [name, control] of Object.entries(CONTROLS)) {
  const held = Object.keys(control.fields)

  test(`${name}: an owner that accepts everything gets the same control as no owner`, () => {
    let steps = 0
    for (const shape of powerset(held)) for (let seed = 1; seed <= 40; seed += 1) {
      const next = random(seed * 7919), free = agreeing(control, []), owned = agreeing(control, shape)
      let items = control.items
      for (let step = 0; step < 40; step += 1) {
        if (next(12) === 0) {
          items = items === control.items ? control.others : control.items
          unwrap(free.controller.configure(items))
          unwrap(owned.controller.configure(items, { ...owned.store }))
        } else {
          const event = control.events[next(control.events.length)]
          assert.equal(owned.controller.handleEvent(event).ok, free.controller.handleEvent(event).ok, JSON.stringify(event))
        }
        // The owner may answer more than once, as a framework that renders in between does.
        for (let answers = next(2) + 1; answers > 0; answers -= 1) unwrap(owned.controller.syncControlledValues({ ...owned.store, focused: true }))
        assert.deepEqual(read(owned.controller), read(free.controller), `${shape.join()} seed ${seed} step ${step}`)
        assert.deepEqual(owned.effects, free.effects, `${shape.join()} seed ${seed} step ${step}`)
        steps += 1
      }
    }
    assert.equal(steps, 2 ** held.length * 1600)
  })

  test(`${name}: an owner that accepts nothing keeps every value that it holds`, () => {
    for (const shape of powerset(held)) {
      const values = Object.fromEntries(shape.map((field) => [field, control.empty[field]]))
      const controller = unwrap(control.create({ ...control.items, ...values }, host()))
      for (const event of control.events) {
        controller.handleEvent(event)
        const { current, selected, expanded, editMode } = read(controller)
        if (shape.includes('value')) assert.deepEqual(selected, [])
        if (shape.includes('expandedValue') || shape.includes('expandedValues')) assert.deepEqual(expanded, [])
        if (shape.includes('highlightedValue')) assert.equal(current, null)
        if (shape.includes('editMode')) assert.equal(editMode, 'navigation')
      }
    }
  })

  test(`${name}: one event runs its effects, the notices of its changes and completion in order`, () => {
    const trace = []
    const listeners = Object.fromEntries(Object.entries(control.fields).map(([field, listener]) => [listener, () => trace.push(field)]))
    const controller = unwrap(control.create({ ...control.items, ...listeners }, host({
      publishEffect: (effect) => trace.push(effect), complete: (effects) => trace.push(`complete:${effects.length}`),
    })))
    unwrap(controller.handleEvent({ type: control.pick, id: control.start }))
    assert.deepEqual(trace, [`focus:${control.start}`, 'value', 'highlightedValue', 'complete:1'])
  })

  test(`${name}: takes other items in place, together with the values that belong to them`, () => {
    const heard = []
    const controller = unwrap(control.create({
      ...control.items, defaultHighlightedValue: control.start, onHighlightedValueChange: (change) => heard.push(change),
    }, host()))
    const before = controller.getSnapshot()
    unwrap(controller.configure(control.fewer))
    assert.equal(controller.getSnapshot().revision, before.revision + 1)
    assert.notEqual(read(controller).current, control.gone, 'the row or cell is gone')
    assert.equal(controller.available(control.gone), false)
    assert.deepEqual(heard, [], 'an owner that holds no value hears of nothing that it did itself')
    assert.equal(controller.handleEvent({ type: 'focus', id: control.gone }).ok, false)
    unwrap(controller.handleEvent({ type: 'focus', id: control.next }))
  })

  test(`${name}: refuses a configuration as a whole`, () => {
    const controller = unwrap(control.create(control.items, host()))
    const before = controller.getSnapshot()
    for (const [configuration, values] of [
      [{ ...control.fewer, disabledItems: ['elsewhere'] }],
      [{ ...control.fewer, disabled: 'yes' }],
      [control.fewer, { value: Array.isArray(control.empty.value) ? ['elsewhere'] : 'elsewhere' }],
    ]) assert.equal(controller.configure(configuration, values).ok, false)
    assert.equal(controller.getSnapshot(), before)
    unwrap(controller.handleEvent({ type: 'focus', id: control.start }))
    assert.equal(read(controller).current, control.start, 'the old items are still in place')
  })

  test(`${name}: takes a value that waited for its item together with the item`, () => {
    const heard = [], chosen = Array.isArray(control.empty.value) ? [control.chosen] : control.chosen
    const listeners = Object.fromEntries(Object.values(control.fields).map((listener) => [listener, () => heard.push(listener)]))
    const free = unwrap(control.create({ ...control.fewer, ...listeners }, host()))
    assert.equal(free.syncControlledValues({ value: chosen }).error.code, 'controlled-shape-mismatch')
    unwrap(free.configure(control.items, { value: chosen, highlightedValue: control.start }))
    assert.deepEqual([read(free).selected, read(free).current], [[control.chosen], control.start])
    unwrap(free.configure(control.items))
    assert.deepEqual([read(free).selected, read(free).current], [[control.chosen], control.start], 'a value that is left out stays')
    assert.deepEqual(heard, [], 'it is what the application itself gave')
    const owned = unwrap(control.create({ ...control.fewer, value: control.empty.value }, host()))
    assert.equal(owned.configure(control.items).error.code, 'controlled-shape-mismatch', 'the owner still gives what it holds')
    unwrap(owned.configure(control.items, { value: chosen, highlightedValue: control.start }))
    assert.deepEqual([read(owned).selected, read(owned).current], [[control.chosen], control.start])
  })

  test(`${name}: an owner whose highlight is gone hears where the person is`, () => {
    const heard = []
    const controller = unwrap(control.create({
      ...control.items, highlightedValue: control.gone, onHighlightedValueChange: (change) => heard.push(control.plain ? change : change.value),
    }, host()))
    unwrap(controller.configure(control.fewer, { highlightedValue: control.gone }))
    const { current } = read(controller)
    assert.equal(controller.available(current), true)
    assert.deepEqual(heard, [current])
    unwrap(controller.syncControlledValues({ highlightedValue: current }))
    assert.deepEqual(heard, [current])
  })

  test(`${name}: becomes disabled or read-only in place, and takes the values of its owner all the same`, () => {
    const controller = unwrap(control.create({ ...control.items, value: control.empty.value }, host()))
    unwrap(controller.handleEvent({ type: 'focus', id: control.start }))
    unwrap(controller.configure({ ...control.items, readOnly: true }, { value: control.empty.value }))
    assert.equal(controller.available(control.next), true)
    assert.equal(controller.handleEvent({ type: control.pick, id: control.next }).error.code, 'interaction-read-only')
    assert.equal(controller.handleKeyboardInput(control.pick).error.code, 'interaction-read-only')
    unwrap(controller.handleKeyboardInput(control.move))
    unwrap(controller.configure({ ...control.items, disabled: true }, { value: control.empty.value }))
    assert.equal(controller.available(control.next), false)
    assert.equal(controller.handleKeyboardInput(control.move).error.code, 'interaction-disabled')
    assert.equal(controller.handleKeyboardInput('?').error.code, 'interaction-disabled')
    const chosen = Array.isArray(control.empty.value) ? [control.chosen] : control.chosen
    unwrap(controller.syncControlledValues({ value: chosen }))
    assert.deepEqual(read(controller).selected, [control.chosen])
    unwrap(controller.configure(control.items, { value: chosen }))
    assert.equal(controller.handleKeyboardInput('?').error.message, `${name} has no use for ?.`)
    unwrap(controller.handleKeyboardInput(control.move))
  })

  test(`${name}: an update that changes nothing makes no new revision`, () => {
    const controller = unwrap(control.create({ ...control.items, highlightedValue: control.start }, host()))
    const before = controller.getSnapshot()
    unwrap(controller.syncControlledValues({ highlightedValue: control.start }))
    assert.equal(controller.getSnapshot(), before)
    assert.equal(controller.syncControlledValues({}).error.code, 'controlled-shape-mismatch')
    assert.equal(controller.syncControlledValues({ highlightedValue: control.start, value: control.empty.value }).error.details.field, 'value')
  })

}

test('a rule of the owner that runs during its update cannot change the state', () => {
  const nested = []
  const policies = { eligible: () => {
    nested.push(controller.handleKeyboardInput('down'), controller.configure(CONTROLS.grid.others, { value: null }))
    return true
  } }
  const controller = unwrap(createGridController({ ...CONTROLS.grid.items, policies, value: null }, host()))
  unwrap(controller.syncControlledValues({ value: 'b' }))
  assert.ok(nested.length > 0)
  for (const result of nested) assert.equal(result.error.code, 'controller-busy')
  assert.deepEqual([read(controller).current, read(controller).selected], ['b', ['b']])
})

test('reading the values of an owner cannot run an event in between', () => {
  const controller = unwrap(createTreeViewController({ tree: createTree(NODES), selectionMode: 'multiple', value: [] }, host()))
  const nested = [], value = ['second']
  Object.defineProperty(value, 0, { enumerable: true, get() {
    nested.push(controller.handleEvent({ type: 'focus', id: 'root' }), controller.syncControlledValues({ value: [] }))
    return 'second'
  } })
  unwrap(controller.syncControlledValues({ value }))
  assert.ok(nested.length > 0)
  for (const result of nested) assert.equal(result.error.code, 'controller-busy')
  assert.deepEqual(read(controller).selected, ['second'])
  assert.equal(read(controller).current, null)
})

test('an owner that closes the branch of the highlight that it holds hears where the highlight went', () => {
  for (const [control, field, held, current, parent] of [
    [CONTROLS.tree, 'expandedValues', ['root', 'child'], 'leaf', 'child'],
    [CONTROLS['checkbox tree'], 'expandedValues', ['root', 'child'], 'leaf', 'child'],
    [CONTROLS['tree grid'], 'expandedValue', ['root', 'child'], 'leaf-1', 'child-1'],
  ]) {
    const heard = []
    const controller = unwrap(control.create({
      ...control.items, [field]: held, highlightedValue: current, onHighlightedValueChange: (change) => heard.push(change),
    }, host()))
    unwrap(controller.syncControlledValues({ [field]: ['root'], highlightedValue: current }))
    assert.equal(read(controller).current, parent)
    assert.deepEqual(heard, [{ value: parent, previousValue: current }])
    unwrap(controller.syncControlledValues({ [field]: ['root'], highlightedValue: parent }))
    assert.equal(heard.length, 1)
  }
})

test('a control that starts with a highlight in a closed branch stands at the row that hides it', () => {
  const heard = []
  const start = { onHighlightedValueChange: (change) => heard.push(change) }
  const tree = unwrap(createTreeViewController({ ...CONTROLS.tree.items, ...start, highlightedValue: 'leaf' }, host()))
  assert.equal(read(tree).current, 'root')
  assert.deepEqual(heard, [], 'a control that is being made tells nobody yet')
  unwrap(tree.syncControlledValues({ highlightedValue: 'leaf' }))
  assert.deepEqual(heard, [{ value: 'root', previousValue: 'leaf' }])
  const grid = unwrap(createTreeGridController({ ...CONTROLS['tree grid'].items, defaultHighlightedValue: 'leaf-1' }, host()))
  assert.equal(read(grid).current, 'root-1')
  assert.equal(createTreeViewController({ ...CONTROLS.tree.items, highlightedValue: 'elsewhere' }, host()).error.code, 'tree-view-cursor-outside-tree')
  assert.equal(createTreeGridController({ ...CONTROLS['tree grid'].items, highlightedValue: 'elsewhere' }, host()).error.code, 'tree-grid-cursor-outside-grid')
})

test('an edit goes on through a change of the rows, and ends once with a word when its cell goes away', () => {
  for (const control of [CONTROLS.grid, CONTROLS['tree grid']]) for (const [policies, effect] of [
    [{}, `cancel-edit:${control.gone}:cell-removed`],
    [{ editLeave: 'cancel' }, `cancel-edit:${control.gone}:cell-removed`],
  ]) {
    const trace = []
    const controller = unwrap(control.create({
      ...control.items, policies, onEditModeChange: () => trace.push('mode'),
    }, host({ publishEffect: (entry) => trace.push(entry), complete: () => trace.push('complete') })))
    unwrap(controller.handleEvent({ type: 'start-edit', id: control.gone }))
    trace.length = 0
    unwrap(controller.configure({ ...control.others, policies }))
    assert.deepEqual([read(controller).editMode, read(controller).current, trace], control === CONTROLS.grid
      ? ['editing', control.gone, []]
      : ['editing', control.gone, []])
    unwrap(controller.configure({ ...control.fewer, policies }))
    assert.equal(read(controller).editMode, 'navigation')
    assert.deepEqual(trace, [effect, 'complete'], 'the owner changed the rows itself, so it hears only what became of the edit')
  }
})

test('a grid tells of each edit after its new values, also when a callback fails or sends the next event', () => {
  const trace = [], failure = new Error('refused'), hear = {
    onHighlightedValueChange: (id) => trace.push(`highlight ${id}`), onEditModeChange: (mode) => trace.push(mode),
    onEditStart: (id) => trace.push(`start ${id}`), onEditCancel: (id) => trace.push(`cancel ${id}`),
    onEditCommit: (id) => { trace.push(`commit ${id}`); throw failure },
  }
  const parts = () => trace.splice(0)
  const grid = unwrap(createGridController({ ...CONTROLS.grid.items, ...hear }, host({ complete: () => trace.push('complete') })))
  unwrap(grid.handleEvent({ type: 'start-edit', id: 'a' }))
  assert.deepEqual(parts(), ['highlight a', 'editing', 'start a', 'complete'])
  assert.throws(() => grid.handleEvent({ type: 'start-edit', id: 'b' }), (error) => error === failure)
  assert.deepEqual(parts(), ['highlight b', 'commit a', 'start b', 'complete'], 'the edit that follows is told of all the same')
  assert.equal(read(grid).editMode, 'editing')
  unwrap(grid.configure({ grid: createGrid([['a']]) }))
  assert.deepEqual(parts(), ['cancel b', 'complete'], 'the owner took the cell away')

  const answering = unwrap(createGridController({
    ...CONTROLS.grid.items, ...hear,
    onEditModeChange: (mode) => { trace.push(mode); if (mode === 'editing') unwrap(answering.handleEvent('cancel-edit')) },
  }, host()))
  unwrap(answering.handleEvent({ type: 'start-edit', id: 'a' }))
  assert.deepEqual(parts(), ['highlight a', 'editing', 'start a', 'navigation', 'cancel a'], 'the start of an edit is told before its end')
})

test('an edit in another cell is told whole, also when the owner holds only one half of it', () => {
  for (const shape of powerset(['highlightedValue', 'editMode'])) {
    const trace = [], store = { highlightedValue: 'a', editMode: 'navigation' }
    const given = () => Object.fromEntries(shape.map((field) => [field, store[field]]))
    const grid = unwrap(createGridController({
      ...CONTROLS.grid.items, defaultHighlightedValue: 'a', ...given(),
      onHighlightedValueChange: (id) => { trace.push(id); store.highlightedValue = id },
      onEditModeChange: (mode) => { trace.push(mode); store.editMode = mode },
      onEditStart: (id) => trace.push(`start ${id}`), onEditCommit: (id) => trace.push(`commit ${id}`),
    }, host()))
    const step = (event) => {
      unwrap(grid.handleEvent(event)); unwrap(grid.syncControlledValues(given()))
      const { cursor, editMode } = grid.getSnapshot().state
      assert.deepEqual([cursor.current, editMode], [store.highlightedValue, store.editMode], shape.join())
      return trace.splice(0)
    }
    assert.deepEqual(step({ type: 'start-edit', id: 'b' }), ['b', 'editing', 'start b'], shape.join())
    assert.deepEqual(step({ type: 'focus', id: 'c' }), ['c', 'navigation', 'commit b'], shape.join())
  }
})

test('an edit of a control that became read-only is dropped when the person leaves, and Escape still ends it', () => {
  for (const [event, effect] of [['leave', 'cancel-edit:b'], ['cancel-edit', 'cancel-edit:b']]) {
    const effects = []
    const controller = unwrap(createGridController(CONTROLS.grid.items, host({ publishEffect: (entry) => effects.push(entry) })))
    unwrap(controller.handleEvent({ type: 'start-edit', id: 'b' }))
    unwrap(controller.configure({ ...CONTROLS.grid.items, readOnly: true }))
    assert.equal(controller.handleKeyboardInput('commit-edit').error.code, 'interaction-read-only')
    effects.length = 0
    unwrap(controller.handleKeyboardInput(event))
    assert.deepEqual(effects, [effect])
    assert.equal(read(controller).editMode, 'navigation')
  }
})

test('a cancelled edit of a tree grid gives the cell back the text from before the edit, whoever holds the edit', () => {
  const owners = {
    nobody: () => ({}),
    // The owner answers inside its callback, before the event has been published to its end.
    'an owner that answers at once': (sync) => ({ editMode: 'navigation', onEditModeChange: ({ value }) => sync(value) }),
    // The owner answers later, as a component that renders first.
    'an owner that answers later': (_sync, later) => ({ editMode: 'navigation', onEditModeChange: ({ value }) => later.push(value) }),
  }
  for (const [name, owner] of Object.entries(owners)) {
    const text = new Map(CELLS.map((id) => [id, `${id} text`])), later = []
    const sync = (editMode) => { unwrap(controller.syncControlledValues({ editMode })) }
    const answer = () => { for (const mode of later.splice(0)) sync(mode) }
    const controller = unwrap(createTreeGridController({
      ...CONTROLS['tree grid'].items, defaultHighlightedValue: 'root-0',
      getCellValue: (id) => text.get(id), setCellValue: (id, value) => text.set(id, value),
      ...owner(sync, later),
    }, host()))
    const send = (event) => { unwrap(controller.handleEvent(event)); answer() }
    send('start-edit')
    text.set('root-0', 'typed')
    send('cancel-edit')
    assert.deepEqual([text.get('root-0'), read(controller).editMode], ['root-0 text', 'navigation'], name)
    send('start-edit')
    text.set('root-0', 'kept')
    send('commit-edit')
    assert.equal(text.get('root-0'), 'kept', name)
    send({ type: 'start-edit', id: 'second-1' })
    assert.equal(read(controller).editMode, 'editing')
    text.set('second-1', 'typed')
    unwrap(controller.configure({ ...CONTROLS['tree grid'].items, policies: { editLeave: 'cancel' } }, name === 'nobody' ? {} : { editMode: 'editing' }))
    send('leave')
    assert.equal(text.get('second-1'), 'second-1 text', name)
    text.set('second-1', 'written by the application')
    assert.equal(controller.handleEvent('cancel-edit').ok, false)
    assert.equal(text.get('second-1'), 'written by the application', name)
  }
})

test('the text from before an edit is known when the edit was there from the start, and is dropped with its cell', () => {
  const text = new Map(CELLS.map((id) => [id, `${id} text`]))
  const cells = { getCellValue: (id) => text.get(id), setCellValue: (id, value) => text.set(id, value) }
  const started = unwrap(createTreeGridController({
    ...CONTROLS['tree grid'].items, ...cells, defaultHighlightedValue: 'root-0', defaultEditMode: 'editing',
  }, host()))
  text.set('root-0', 'typed')
  unwrap(started.handleEvent('cancel-edit'))
  assert.equal(text.get('root-0'), 'root-0 text')
  const removed = unwrap(createTreeGridController({ ...CONTROLS['tree grid'].items, ...cells }, host()))
  unwrap(removed.handleEvent({ type: 'start-edit', id: 'second-1' }))
  text.set('second-1', 'typed')
  unwrap(removed.configure(CONTROLS['tree grid'].fewer))
  assert.equal(text.get('second-1'), 'typed', 'nothing is written to a cell that the owner removed')
})

test('a control says whether a person may use it and change something in it', () => {
  for (const control of Object.values(CONTROLS)) {
    const controller = unwrap(control.create({ ...control.items, disabled: true }, host()))
    assert.deepEqual({ ...controller.getInteraction() }, { disabled: true, readOnly: false })
    unwrap(controller.configure({ ...control.items, readOnly: true }))
    assert.deepEqual({ ...controller.getInteraction() }, { disabled: false, readOnly: true })
  }
})

test('a tree with checkboxes keeps focus and branches of rows whose checkbox is disabled', () => {
  const controller = unwrap(createCheckboxTreeController({ ...CONTROLS['checkbox tree'].items, disabledItems: ['root'], defaultValue: ['last'] }, host()))
  assert.deepEqual(NODES.map(({ id }) => controller.isDisabled(id)), [true, true, true, true, false, false])
  assert.equal(controller.isDisabled('elsewhere'), null)
  assert.equal(controller.available('root'), true)
  assert.equal(controller.available('leaf'), false, 'it is not shown yet')
  unwrap(controller.handleEvent({ type: 'set-expanded', id: 'root', open: true }))
  unwrap(controller.handleEvent({ type: 'focus', id: 'child' }))
  assert.equal(controller.handleKeyboardInput('toggle-select').error.code, 'tree-selection-target-disabled')
  assert.deepEqual(controller.rows().ids, ['root', 'child', 'other', 'second'])
  assert.deepEqual([controller.getChecked('root'), controller.getChecked('second')], [false, true])
  unwrap(controller.configure({ ...CONTROLS['checkbox tree'].items, disabledItems: ['root'], disabledPropagation: 'self' }))
  assert.deepEqual(NODES.map(({ id }) => controller.isDisabled(id)), [true, false, false, false, false, false])
  unwrap(controller.handleKeyboardInput('toggle-select'))
  assert.deepEqual([controller.getChecked('root'), controller.getChecked('child')], ['mixed', true])
})

test('checkboxes show the values that the owner accepted, also inside its callback', () => {
  const seen = []
  const controller = unwrap(createCheckboxTreeController({
    ...CONTROLS['checkbox tree'].items, value: [], onValueChange: ({ value }) => {
      seen.push(controller.getChecked('second'))
      unwrap(controller.syncControlledValues({ value }))
      seen.push(controller.getChecked('second'))
    },
  }, host()))
  unwrap(controller.handleEvent({ type: 'toggle-select', id: 'second' }))
  assert.deepEqual(seen, [false, true])
  assert.equal(controller.syncControlledValues({ value: ['root'] }).ok, false, 'a row with children has no value of its own')
  assert.equal(controller.getChecked('second'), true)
})

test('rows that get children lose the checkbox value of their own', () => {
  const controller = unwrap(createCheckboxTreeController({ tree: createTree(NODES), defaultValue: ['other', 'last'] }, host()))
  assert.equal(controller.getChecked('second'), true)
  unwrap(controller.configure({ tree: createTree([...NODES, { id: 'new', parentID: 'last' }]) }))
  assert.deepEqual(read(controller).selected, ['other'])
  assert.equal(controller.getChecked('second'), false)
})

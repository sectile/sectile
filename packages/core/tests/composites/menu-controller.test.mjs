/* Composite evidence: the menu that every host shares, with an owner that agrees, refuses, answers late or changes the items */
import assert from 'node:assert/strict'
import test from 'node:test'
import { createMenuController, createMenuModel } from '../../.verification-dist/menu.js'
import { powerset, unwrap } from '../support.mjs'

const ITEMS = [
  ['file', null], ['new', 'file'], ['recent', 'file'], ['one', 'recent'], ['two', 'recent'], ['open', 'file'], ['edit', null], ['undo', 'edit'], ['help', null],
].map(([id, parentID]) => ({ id, parentID }))
const model = (items = ITEMS) => createMenuModel(items)
const without = (...ids) => model(ITEMS.filter(({ id }) => !ids.includes(id)))
const EVENTS = [
  'open-popup', 'close-popup', 'next', 'previous', 'next-root', 'previous-root', 'first', 'last', 'open-submenu', 'close-submenu', 'invoke', 'escape',
  { type: 'invoke', close: false }, { type: 'open-submenu', focus: false }, { type: 'open-popup', focus: false }, { type: 'open-popup', focus: 'last' },
  ...ITEMS.map(({ id }) => ({ type: 'focus', id })),
]
const host = (more = {}) => ({
  toEvent: (input) => (input === '?' || input.length === 1 ? null : input),
  toText: (input) => (input.length === 1 ? input : null),
  unsupported: (input, name) => ({ class: 'transition-rejection', code: 'unsupported-dom-key', message: `${name} has no use for ${input}.` }),
  ...more,
})
const read = (controller) => {
  const { open, cursor, openPath } = controller.getSnapshot().state
  return [open, cursor.current, openPath.join('/')]
}
const named = ({ type, id }) => (id === undefined ? type : `${type}:${id}`)

/** A menu that writes down everything that it asks for, in the order in which it does. */
function traced(options = {}, more = {}) {
  const trace = []
  const controller = unwrap(createMenuController({
    model: model(), onOpenChange: (open) => trace.push(open ? 'opens' : 'closes'), onInvoke: (id) => trace.push(`runs ${id}`), ...options,
  }, host({ publishEffect: (command) => trace.push(named(command)), complete: () => trace.push('complete'), ...more })))
  return { controller, trace, said: () => trace.splice(0) }
}
function random(seed) {
  let state = seed
  return (limit) => {
    state = (Math.imul(state, 1103515245) + 12345) >>> 0
    return Math.floor((state / 2 ** 32) * limit)
  }
}

test('an owner that accepts everything gets the same menu as no owner', () => {
  let opened = 0
  for (let seed = 1; seed <= 200; seed += 1) {
    const next = random(seed * 7919), store = { open: false }, commands = { free: [], owned: [] }, ran = { free: [], owned: [] }
    const free = unwrap(createMenuController({ model: model(), onInvoke: (id) => ran.free.push(id) }, host({ publishEffect: (command) => commands.free.push(named(command)) })))
    const owned = unwrap(createMenuController({
      model: model(), open: false, onOpenChange: (open) => { store.open = open }, onInvoke: (id) => ran.owned.push(id),
    }, host({ publishEffect: (command) => commands.owned.push(named(command)) })))
    for (let step = 0; step < 60; step += 1) {
      if (next(12) === 0) {
        const items = [model(), without('new'), without('recent', 'one', 'two'), without('undo')][next(4)]
        unwrap(free.configure({ model: items })); unwrap(owned.configure({ model: items }, { ...store }))
      } else {
        const event = EVENTS[next(EVENTS.length)], before = [owned.getSnapshot(), free.getSnapshot()]
        const leads = [owned.preview(event), free.preview(event)]
        assert.deepEqual([owned.getSnapshot(), free.getSnapshot()], before); assert.equal(owned.getSnapshot(), before[0])
        assert.equal(owned.handleEvent(event).ok, free.handleEvent(event).ok, JSON.stringify(event))
        assert.deepEqual(leads.map(({ ok }) => ok), [free.getSnapshot() !== before[1], free.getSnapshot() !== before[1]], JSON.stringify(event))
        for (const lead of leads) if (lead.ok) assert.deepEqual(lead.value, free.getSnapshot().state, JSON.stringify(event))
      }
      for (let answers = next(2) + 1; answers > 0; answers -= 1) unwrap(owned.syncControlledValues({ ...store }))
      const where = `seed ${seed} step ${step}`
      assert.deepEqual(read(owned), read(free), where); assert.deepEqual(commands.owned, commands.free, where); assert.deepEqual(ran.owned, ran.free, where)
      opened += free.getSnapshot().state.open ? 1 : 0
    }
  }
  assert.ok(opened > 3_000, `${opened} steps in an open menu`)
})

test('a menu that its owner keeps open stays as it was, and one that it keeps closed asks for no focus', () => {
  const { controller, said } = traced({ open: true, defaultHighlightedValue: 'two', defaultOpenPath: ['file', 'recent'] })
  const kept = controller.getSnapshot().state
  for (const [event, ...expected] of [
    ['close-popup', 'closes', 'complete'],
    ['invoke', 'invoke:two', 'closes', 'runs two', 'complete'],
    [{ type: 'invoke', close: false }, 'invoke:two', 'runs two', 'complete'],
  ]) {
    unwrap(controller.handleEvent(event)); unwrap(controller.syncControlledValues({ open: true }))
    assert.deepEqual(said().filter((entry) => entry !== 'complete' || expected.includes(entry)), expected.length === 2 ? ['closes', 'complete'] : expected)
    assert.ok(controller.getSnapshot().state === kept, 'the submenus and the current item stay')
  }
  const closed = traced({ open: false })
  unwrap(closed.controller.handleEvent('open-popup')); unwrap(closed.controller.syncControlledValues({ open: false }))
  assert.deepEqual(closed.said(), ['opens', 'complete']); assert.deepEqual(read(closed.controller), [false, null, ''])
})

test('a menu that opens starts where the person asked for, as long as the owner answers that request', () => {
  const { controller, said } = traced({ open: false })
  const answer = (open, more) => { unwrap(controller.syncControlledValues({ open, ...more })); return [read(controller), said()] }
  unwrap(controller.handleEvent({ type: 'open-popup', focus: 'last' }))
  assert.deepEqual(said(), ['opens', 'complete'])
  assert.deepEqual(answer(true), [[true, 'help', ''], ['focus:help', 'complete']])
  assert.deepEqual(answer(true), [[true, 'help', ''], []], 'the same answer says nothing new')
  assert.deepEqual(answer(false), [[false, null, ''], ['restore-focus', 'complete']])
  // Refused, and later opened by the application itself: the person did not ask for that.
  unwrap(controller.handleEvent('open-popup')); said()
  assert.deepEqual(answer(false), [[false, null, ''], []])
  assert.deepEqual(answer(true), [[true, null, ''], []])
  answer(false)
  // Taken back before the owner answered.
  unwrap(controller.handleEvent('open-popup')); unwrap(controller.handleEvent('close-popup')); said()
  assert.deepEqual(answer(true), [[true, null, ''], []])
  answer(false)
  assert.deepEqual(answer(true, { focused: true }), [[true, 'file', ''], ['focus:file', 'complete']], 'the application takes the person into the menu')
  answer(false)
  // Other items come while the owner still thinks about it, and then the item that was asked for goes as well.
  unwrap(controller.handleEvent({ type: 'open-popup', focus: 'last' }))
  unwrap(controller.configure({ model: without('undo') }, { open: false })); unwrap(controller.configure({ model: without('help') }, { open: false })); said()
  assert.deepEqual(answer(true), [[true, 'edit', ''], ['focus:edit', 'complete']])
  answer(false)
  // The person asked for the last item, whichever that is by now.
  for (const [focus, there] of [['last', 'help'], ['first', 'file']]) {
    unwrap(controller.configure({ model: without('file', 'new', 'recent', 'one', 'two', 'open', 'help') }, { open: false }))
    unwrap(controller.handleEvent({ type: 'open-popup', focus })); unwrap(controller.configure({ model: model() }, { open: false })); said()
    assert.deepEqual(answer(true), [[true, there, ''], [`focus:${there}`, 'complete']])
    answer(false)
  }
  // The items and the answer come together.
  unwrap(controller.handleEvent({ type: 'open-popup', focus: 'last' })); said()
  unwrap(controller.configure({ model: without('help') }, { open: true }))
  assert.deepEqual([read(controller), said()], [[true, 'edit', ''], ['focus:edit', 'complete']])
})

test('an owner that answers inside its callback is told in the same order as no owner', () => {
  const free = traced(), owned = traced({ open: false, onOpenChange: (open) => { owned.trace.push(open ? 'opens' : 'closes'); unwrap(owned.controller.syncControlledValues({ open })) } })
  for (const event of ['open-popup', 'open-submenu', 'invoke']) { unwrap(free.controller.handleEvent(event)); unwrap(owned.controller.handleEvent(event)) }
  assert.deepEqual(read(owned.controller), read(free.controller))
  assert.deepEqual(free.said(), ['focus:file', 'opens', 'complete', 'focus:new', 'complete', 'invoke:new', 'restore-focus', 'closes', 'runs new', 'complete'])
  // What the answer asks for follows what the event had still to tell. The host completes the event and the answer.
  assert.deepEqual(owned.said(), [
    'opens', 'focus:file', 'complete', 'complete', 'focus:new', 'complete', 'invoke:new', 'closes', 'runs new', 'restore-focus', 'complete', 'complete',
  ])
})

test('other items take their place while the menu is open', () => {
  const at = (current, path) => ({ defaultOpen: true, defaultHighlightedValue: current, defaultOpenPath: path })
  for (const [start, items, expected] of [
    [at('two', ['file', 'recent']), model(), [true, 'two', 'file/recent']],
    [at('two', ['file', 'recent']), without('two'), [true, 'one', 'file/recent']],
    [at('one', ['file', 'recent']), without('one'), [true, 'two', 'file/recent']],
    [at('one', ['file', 'recent']), without('one', 'two'), [true, 'recent', 'file']],
    [at('one', ['file', 'recent']), without('recent', 'one', 'two'), [true, 'open', 'file']],
    [at('one', ['file', 'recent']), without('file', 'new', 'recent', 'one', 'two', 'open'), [true, 'edit', '']],
    [at('recent', ['file', 'recent']), without('one', 'two'), [true, 'recent', 'file']],
    [at('help', []), without('help'), [true, 'edit', '']],
    [at(null, ['file']), without('new', 'recent', 'one', 'two', 'open'), [true, null, '']],
    [at('file', []), model([]), [true, null, '']],
  ]) {
    const { controller, said } = traced(start), where = JSON.stringify([start, expected])
    unwrap(controller.configure({ model: items }))
    assert.deepEqual(read(controller), expected, where); assert.deepEqual(said(), [], `${where}: the page moves no focus by itself`)
    if (items.tree.size > 0) unwrap(controller.handleEvent('next'))
  }
  const closed = traced()
  unwrap(closed.controller.configure({ model: without('file', 'new', 'recent', 'one', 'two', 'open') })); unwrap(closed.controller.handleEvent('open-popup'))
  assert.deepEqual(read(closed.controller), [true, 'edit', ''])
})

test('a change of the items is refused as a whole, and so is an open state that there is no room for', () => {
  let room = true
  const { controller, said } = traced({ open: false }, { admit: (open) => open && !room ? { ok: false, error: { class: 'resource-rejection', code: 'full', message: 'No layer is left.' } } : { ok: true } })
  const before = controller.getSnapshot()
  for (const [configuration, values] of [
    [{ model: model(), disabledItems: ['nowhere'] }, { open: false }], [{ model: model(), disabled: 'yes' }, { open: false }],
    [{ model: model() }, { open: 'yes' }], [{ model: model() }, {}],
  ]) assert.equal(controller.configure(configuration, values).ok, false)
  assert.ok(controller.getSnapshot() === before)
  room = false
  assert.equal(controller.syncControlledValues({ open: true }).error.code, 'full')
  assert.ok(controller.getSnapshot() === before)
  const free = traced({}, { admit: (open) => open ? { ok: false, error: { class: 'resource-rejection', code: 'full', message: 'No layer is left.' } } : { ok: true } })
  assert.equal(free.controller.handleEvent('open-popup').error.code, 'full')
  assert.deepEqual([read(free.controller), free.said(), said()], [[false, null, ''], [], []])
  assert.equal(createMenuController({ model: model(), defaultOpen: true }, host({ admit: () => ({ ok: false, error: { class: 'resource-rejection', code: 'full', message: '' } }) })).error.code, 'full')
})

test('disabled items and rules of the application do nothing, and a person still goes to them', () => {
  for (const shape of powerset(['list', 'rule'])) {
    const { controller, said } = traced({
      ...(shape.includes('list') ? { disabledItems: ['new', 'recent'] } : {}), ...(shape.includes('rule') ? { policies: { disabled: (id) => id === 'edit' } } : {}),
      defaultOpen: true, defaultHighlightedValue: 'file',
    })
    unwrap(controller.handleEvent('open-submenu')); said()
    assert.equal(controller.getSnapshot().state.cursor.current, 'new')
    unwrap(controller.handleEvent({ type: 'invoke', close: false }))
    assert.deepEqual(said(), [...shape.includes('list') ? [] : ['invoke:new', 'runs new'], 'complete'])
    unwrap(controller.handleEvent({ type: 'focus', id: 'recent' })); unwrap(controller.handleEvent('open-submenu'))
    assert.equal(controller.getSnapshot().state.cursor.current, shape.includes('list') ? 'recent' : 'one')
    assert.deepEqual(['new', 'edit', 'help', 'nowhere'].map((id) => controller.isDisabled(id)), [shape.includes('list'), shape.includes('rule'), false, null])
  }
  assert.equal(createMenuController({ model: model(), disabledItems: ['nowhere'] }, host()).ok, false)
})

test('a disabled menu can only be left, and does not open', () => {
  const { controller, said } = traced({ defaultOpen: true, defaultHighlightedValue: 'new', defaultOpenPath: ['file'], typeahead: { textValue: (id) => id } })
  unwrap(controller.configure({ model: model(), disabled: true, typeahead: { textValue: (id) => id } }))
  for (const key of ['next', 'invoke', 'open-submenu', 'o', '?']) assert.equal(controller.handleKeyboardInput(key).error.code, 'interaction-disabled', key)
  assert.deepEqual(read(controller), [true, 'new', 'file'])
  unwrap(controller.handleKeyboardInput('close-submenu')); unwrap(controller.handleKeyboardInput('escape'))
  assert.deepEqual([read(controller), said()], [[false, null, ''], ['focus:file', 'complete', 'restore-focus', 'closes', 'complete']])
  assert.equal(controller.handleKeyboardInput('open-popup').error.code, 'interaction-disabled')
  assert.deepEqual({ ...controller.getInteraction() }, { disabled: true, readOnly: false })
})

test('a menu that is a part of the page is open from the start and has no owner of that', () => {
  for (const open of [undefined, false, true]) {
    const { controller, said } = traced({ persistent: true, open, defaultHighlightedValue: 'new', defaultOpenPath: ['file'] })
    unwrap(controller.handleEvent('invoke'))
    assert.deepEqual([read(controller), said()], [[true, 'file', ''], ['invoke:new', 'focus:file', 'runs new', 'complete']])
    unwrap(controller.handleEvent('close-popup')); unwrap(controller.handleEvent('escape'))
    assert.deepEqual(read(controller), [true, 'file', ''])
    assert.equal(controller.syncControlledValues({ open: false }).error.code, 'controlled-shape-mismatch')
    unwrap(controller.configure({ model: without('file', 'new', 'recent', 'one', 'two', 'open') }))
    assert.deepEqual(read(controller), [true, 'edit', ''])
  }
})

test('typed letters find the items beside the current one, only while the menu is open', () => {
  let now = 0
  const typeahead = { textValue: (id) => ({ new: 'New file', recent: 'New window', open: 'Open', file: 'File', edit: 'Edit', help: 'Help' })[id] ?? id, now: () => now }
  const { controller, said } = traced({ typeahead })
  assert.equal(controller.handleKeyboardInput('n').error.code, 'unsupported-dom-key')
  unwrap(controller.handleEvent('open-popup')); unwrap(controller.handleEvent('open-submenu')); said()
  for (const key of ['n', 'e', 'w']) controller.handleKeyboardInput(key)
  assert.equal(controller.getSnapshot().state.cursor.current, 'recent', 'one letter goes on to the next name')
  // The page renders other items while the person types.
  unwrap(controller.configure({ model: without('undo'), typeahead }))
  for (const key of [' ', 'f']) controller.handleKeyboardInput(key)
  assert.equal(controller.getSnapshot().state.cursor.current, 'new')
  // What was typed ends with the menu.
  unwrap(controller.handleEvent('close-popup')); unwrap(controller.handleEvent('open-popup')); said()
  unwrap(controller.handleKeyboardInput('e'))
  assert.deepEqual([read(controller), said()], [[true, 'edit', ''], ['focus:edit', 'complete']])
  now += 5_000
  assert.equal(controller.search('h').value.id, 'help')
})

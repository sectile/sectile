/* Composite evidence: the controllers that every host of a choice control shares, driven by a made-up host */
import assert from 'node:assert/strict'
import test from 'node:test'
import { createAccordionController } from '../../.verification-dist/accordion.js'
import { createCheckboxGroupController } from '../../.verification-dist/checkbox-group.js'
import { createListboxController } from '../../.verification-dist/listbox.js'
import { createRadioGroupController } from '../../.verification-dist/radio-group.js'
import { createSequence } from '../../.verification-dist/structures/sequence.js'
import { createTabsController } from '../../.verification-dist/tabs.js'
import { createToggleGroupController } from '../../.verification-dist/toggle-group.js'
import { unwrap } from '../support.mjs'

const IDS = ['a', 'b', 'c']

/** A host whose keys are the names of events. `?` means nothing to it. */
const host = (more = {}) => ({
  toEvent: input => (input === '?' || input.startsWith('text:') ? null : input),
  toEffect: command => `${command.type}:${command.id}`,
  toText: input => (input.startsWith('text:') ? input.slice(5) : null),
  unsupported: (input, name) => ({
    class: 'transition-rejection', code: 'unsupported-dom-key', message: `${name} has no use for ${input}.`,
  }),
  ...more,
})

const CONTROLS = {
  'radio group': { create: createRadioGroupController, pick: 'check', single: true },
  tabs: { create: createTabsController, pick: 'activate', single: true },
  'toggle group': { create: createToggleGroupController, pick: 'press' },
  'checkbox group': { create: createCheckboxGroupController, pick: 'toggle' },
  accordion: { create: createAccordionController, pick: 'toggle', free: true },
  listbox: {
    create: ({ items, ...options }, own) => createListboxController({ domain: createSequence(items), ...options }, own),
    pick: 'toggle',
  },
}
const value = (control, id) => (control.single ? id : [id])
const read = controller => {
  const { cursor, selection } = controller.getSnapshot().state
  return [cursor.current, [...selection.selected]]
}

for (const [name, control] of Object.entries(CONTROLS)) {
  test(`${name}: one event runs its effects, notices, subscribers of the host and completion in order`, () => {
    const trace = []
    const controller = unwrap(control.create({
      items: IDS,
      defaultHighlightedValue: 'a',
      onValueChange: change => trace.push(`value:${control.single ? change : change.value}`),
      onHighlightedValueChange: change => trace.push(`highlight:${control.single ? change : change.value}`),
    }, host({ publishEffect: effect => trace.push(effect), complete: effects => trace.push(`complete:${effects.length}`) })))
    assert.deepEqual(read(controller), ['a', []])
    assert.equal(controller.handleEvent({ type: control.pick, id: 'c' }).ok, true)
    assert.deepEqual(read(controller), ['c', ['c']])
    const notices = trace.filter(entry => entry.startsWith('value') || entry.startsWith('highlight'))
    assert.deepEqual(notices, ['value:c', 'highlight:c'])
    assert.match(trace.at(-1), /^complete:/)
    assert.equal(trace.filter(entry => entry.startsWith('complete')).length, 1)
    assert.ok(trace.indexOf('focus:c') < trace.indexOf('value:c'))
  })

  test(`${name}: completes also when a callback of the application fails, and keeps what it accepted`, () => {
    const failure = new Error('refused by the application')
    let completed = 0
    const controller = unwrap(control.create({
      items: IDS, defaultHighlightedValue: 'a', onValueChange: () => { throw failure },
    }, host({ complete: () => { completed += 1 } })))
    assert.throws(() => controller.handleEvent({ type: control.pick, id: 'b' }), error => error === failure)
    assert.equal(completed, 1)
    assert.deepEqual(read(controller), ['b', ['b']])
  })

  test(`${name}: says which items a person may use now`, () => {
    const options = { items: IDS, disabledItems: ['b'], policies: { eligible: id => id !== 'c' } }
    const open = unwrap(control.create(options, host()))
    assert.deepEqual(['a', 'b', 'c', 'elsewhere'].map(id => open.available(id)), [true, false, false, false])
    const closed = unwrap(control.create({ ...options, disabled: true }, host()))
    assert.equal(closed.available('a'), false)
    assert.equal(closed.handleKeyboardInput('?').error.code, 'interaction-disabled')
    assert.equal(control.create({ ...options, disabledItems: ['elsewhere'] }, host()).error.code, 'disabled-item-outside-domain')
  })

  test(`${name}: refuses a key that means nothing with the words of the host, and changes nothing`, () => {
    const controller = unwrap(control.create({ items: IDS }, host()))
    const before = controller.getSnapshot()
    const refused = controller.handleKeyboardInput('?')
    assert.equal(refused.error.message, `${name} has no use for ?.`)
    assert.equal(controller.getSnapshot(), before)
  })

  test(`${name}: takes the owner's value only when it was created with one`, () => {
    const owned = unwrap(control.create({ items: IDS, value: value(control, 'a') }, host()))
    assert.equal(owned.handleEvent({ type: control.pick, id: 'b' }).ok, true)
    assert.deepEqual(read(owned)[1], ['a'], 'the owner did not accept it yet')
    assert.equal(owned.syncControlledValues({ value: value(control, 'b') }).ok, true)
    assert.deepEqual(read(owned)[1], ['b'])
    assert.equal(owned.syncControlledValues({}).error.details.field, 'value')
    const free = unwrap(control.create({ items: IDS }, host()))
    assert.equal(free.syncControlledValues({ value: value(control, 'b') }).error.code, 'controlled-shape-mismatch')
  })

  test(`${name}: a read-only control moves, and refuses to choose`, () => {
    const controller = unwrap(control.create({
      items: IDS, readOnly: true, defaultHighlightedValue: 'a',
      // The headers of an accordion have no such policy: a section opens only when it is asked for.
      policies: control.free ? {} : control.single ? { activation: 'automatic' } : { selectionFollowsFocus: true },
    }, host()))
    assert.equal(controller.handleKeyboardInput('next').ok, true)
    assert.deepEqual(read(controller), ['b', []])
    assert.equal(controller.handleEvent({ type: control.pick, id: 'c' }).error.code, 'interaction-read-only')
  })
}

for (const name of ['tabs', 'listbox']) test(`${name}: tells of an activation once the owner has heard of the value, also when it was the value before`, () => {
  const control = CONTROLS[name], heard = []
  const controller = unwrap(control.create({
    items: IDS,
    onValueChange: (change) => { heard.push(`value ${control.single ? change : change.value}`) },
    onHighlightedValueChange: () => { heard.push('highlight') },
    onActivate: (id) => {
      heard.push(`activate ${id}`)
      // An application that goes on from here starts from what the owner was told.
      if (id === 'b') assert.equal(controller.handleEvent({ type: 'activate', id: 'c' }).ok, true)
    },
  }, host({ publishEffect: () => { heard.push('effect') }, complete: () => { heard.push('complete') } })))
  controller.handleEvent({ type: 'activate', id: 'b' })
  const once = (id) => [`value ${id}`, 'highlight', `activate ${id}`]
  assert.deepEqual(heard.splice(0).filter((entry) => entry !== 'effect'), [...once('b'), ...once('c'), 'complete', 'complete'])
  controller.handleEvent({ type: 'activate', id: 'c' })
  assert.ok(heard.includes('activate c'))
})

test('listbox: Escape clears a choice, and is refused when there is nothing to clear', () => {
  const create = options => unwrap(CONTROLS.listbox.create({ items: IDS, selectionMode: 'multiple', ...options }, host()))
  const some = create({ defaultValue: ['a', 'b'] })
  assert.equal(some.handleKeyboardInput('clear').ok, true)
  assert.deepEqual(read(some)[1], [])
  for (const options of [
    {}, { defaultValue: ['a'], clearOnEscape: false }, { defaultValue: ['a'], readOnly: true }, { defaultValue: ['a'], disabledItems: ['a'] },
  ]) assert.equal(create(options).handleKeyboardInput('clear').error.code, 'unsupported-dom-key')
})

test('listbox: a letter searches, the same letter again goes on, and a pause starts over', () => {
  let now = 0
  const names = { a: 'Seoul', b: 'Suwon', c: 'Sejong' }
  const controller = unwrap(CONTROLS.listbox.create({
    items: IDS, typeahead: { textValue: id => names[id], now: () => now, timeoutMs: 500 },
  }, host()))
  const type = letter => { controller.handleKeyboardInput(`text:${letter}`); return read(controller)[0] }
  assert.deepEqual([type('s'), type('s'), type('s')], ['a', 'b', 'c'])
  now = 1000
  assert.deepEqual([type('s'), type('u')], ['a', 'b'])
  assert.equal(controller.handleKeyboardInput('text:x').error.code, 'typeahead-no-match')
  assert.equal(controller.handleKeyboardInput('?').error.code, 'unsupported-dom-key')
  const silent = unwrap(CONTROLS.listbox.create({ items: IDS }, host()))
  assert.equal(silent.handleKeyboardInput('text:s').error.code, 'unsupported-dom-key')
})

test('listbox: the activation key toggles in a listbox of toggles', () => {
  const controller = unwrap(CONTROLS.listbox.create({
    items: IDS, activationMode: 'toggle', defaultHighlightedValue: 'a', policies: { deselectable: true },
  }, host()))
  controller.handleKeyboardInput('activate')
  assert.deepEqual(read(controller)[1], ['a'])
  controller.handleKeyboardInput('activate')
  assert.deepEqual(read(controller)[1], [])
})

test('single choices enter at the chosen item, unless another one is named', () => {
  for (const name of ['radio group', 'tabs']) {
    const create = options => read(unwrap(CONTROLS[name].create({ items: IDS, ...options }, host())))[0]
    assert.equal(create({ defaultValue: 'b' }), 'b', name)
    assert.equal(create({ value: 'b' }), 'b', name)
    assert.equal(create({ defaultValue: 'b', defaultHighlightedValue: null }), null, name)
    assert.equal(create({ defaultValue: 'b', highlightedValue: 'c' }), 'c', name)
  }
})

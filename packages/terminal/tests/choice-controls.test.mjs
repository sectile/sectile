import assert from 'node:assert/strict'
import test from 'node:test'
import { createSequence } from '@sectile/core/sequence'
import { createAccordion } from '../.verification-dist/accordion.js'
import { createCascadeList } from '../.verification-dist/cascade-list.js'
import { createCascadeSelect } from '../.verification-dist/cascade-select.js'
import { createCheckboxGroup } from '../.verification-dist/checkbox-group.js'
import { connectListbox, createListbox, createListboxController } from '../.verification-dist/listbox.js'
import { createRadioGroup } from '../.verification-dist/radio-group.js'
import { createSelect } from '../.verification-dist/select.js'
import { createTabs } from '../.verification-dist/tabs.js'
import { createToggleGroup } from '../.verification-dist/toggle-group.js'

const IDS = ['a', 'b', 'c']
const NODES = IDS.map(id => ({ id, parentID: null }))

/** Each control under one shape: how it is created and whether its value is one item or a list. */
const CONTROLS = {
  'radio group': { create: options => createRadioGroup({ items: IDS, orientation: 'horizontal', ...options }), single: true },
  tabs: { create: options => createTabs({ items: IDS, ...options }), single: true },
  'toggle group': { create: options => createToggleGroup({ items: IDS, ...options }) },
  'checkbox group': { create: options => createCheckboxGroup({ items: IDS, orientation: 'horizontal', ...options }) },
  accordion: { create: options => createAccordion({ items: IDS, ...options }), next: 'down' },
  listbox: { create: options => createListbox({ items: IDS, orientation: 'horizontal', ...options }) },
}
const value = (control, id) => (control.single ? id : id === null ? [] : [id])
const cursor = connection => connection.getSnapshot().state.cursor.current
const chosen = connection => [...connection.getSnapshot().state.selection.selected]

for (const [name, control] of Object.entries(CONTROLS)) {
  test(`terminal ${name}: a read-only control moves and reports no value`, () => {
    const values = []
    const connection = control.create({ readOnly: true, defaultHighlightedValue: 'a', onValueChange: change => values.push(change) })
    const { next = 'right' } = control
    for (const key of [next, 'space', 'enter', next]) connection.handleKeyboardInput({ key })
    assert.equal(cursor(connection), 'c')
    assert.deepEqual(chosen(connection), [])
    assert.deepEqual(values, [])
  })

  test(`terminal ${name}: tells of each state once, also when the owner answers inside a notice`, () => {
    let updates = 0
    const connection = control.create({
      value: value(control, null),
      defaultHighlightedValue: 'a',
      onValueChange: (change) => {
        connection.syncControlledValues({ value: control.single ? change : change.value })
      },
      onUpdate: () => { updates += 1 },
    })
    connection.handleKeyboardInput({ key: 'space' })
    assert.deepEqual(chosen(connection), ['a'])
    assert.equal(updates, 1)
    connection.syncControlledValues({ value: value(control, 'b') })
    assert.equal(updates, 2)
  })

  test(`terminal ${name}: names the value whose control changed hands`, () => {
    const owned = control.create({ value: value(control, 'a') })
    const free = control.create({})
    for (const [connection, values, field] of [
      [owned, {}, 'value'],
      [owned, { value: value(control, 'a'), highlightedValue: 'a' }, 'highlightedValue'],
      [free, { value: value(control, 'a') }, 'value'],
    ]) {
      const result = connection.syncControlledValues(values)
      assert.equal(result.ok, false)
      assert.equal(result.error.code, 'controlled-shape-mismatch')
      assert.equal(result.error.details.field, field)
    }
    assert.equal(free.syncControlledValues({}).ok, true)
  })

  test(`terminal ${name}: an owner that holds nothing starts with nothing`, () => {
    const connection = control.create({ value: value(control, null), defaultValue: value(control, 'b'), highlightedValue: null })
    assert.deepEqual(chosen(connection), [])
    assert.equal(cursor(connection), null)
  })
}

test('terminal single choices put the highlight on the value that the owner gives', () => {
  for (const name of ['radio group', 'tabs']) {
    const connection = CONTROLS[name].create({ value: 'a' })
    connection.syncControlledValues({ value: 'c' })
    assert.equal(cursor(connection), 'c')
    connection.syncControlledValues({ value: 'b', focused: true })
    assert.equal(cursor(connection), 'c', 'the highlight stays where the person put it')
  }
})

test('terminal checkbox groups leave Enter and Escape to what is around them', () => {
  const connection = createCheckboxGroup({ items: IDS, defaultValue: ['a', 'b'], defaultHighlightedValue: 'c' })
  assert.equal(connection.handleKeyboardInput({ key: 'escape' }), false)
  assert.equal(connection.handleKeyboardInput({ key: 'enter' }), false)
  assert.deepEqual(chosen(connection), ['a', 'b'])
})

test('terminal toggle groups keep the last pressed item in both modes when it cannot be released', () => {
  for (const multiple of [false, true]) {
    const connection = createToggleGroup({ items: IDS, multiple, deselectable: false, defaultValue: ['a'], defaultHighlightedValue: 'a' })
    connection.handleKeyboardInput({ key: 'space' })
    assert.deepEqual(chosen(connection), ['a'])
  }
})

test('terminal listboxes report no transition for a key that means nothing', () => {
  const transitions = [], activated = []
  const options = {
    onTransition: ({ event, result }) => transitions.push([event, result.ok]),
    onActivate: id => activated.push(id),
  }
  const controller = createListboxController({
    domain: createSequence(IDS), defaultHighlightedValue: 'a', typeahead: { textValue: id => id, now: () => 0 },
  })
  assert.equal(controller.ok, true)
  const connection = connectListbox({ controller: controller.value, typeahead: { textValue: id => id }, ...options })
  assert.equal(connection.handleKeyboardInput({ key: 'escape' }), false, 'there is nothing to clear')
  assert.deepEqual(transitions, [])
  assert.equal(connection.handleKeyboardInput({ key: 'c', text: 'c' }), true)
  assert.equal(connection.handleKeyboardInput({ key: 'enter' }), true)
  assert.deepEqual(activated, ['c'])
  assert.deepEqual(transitions, [[{ type: 'typeahead', query: 'c' }, true], ['activate', true]])
  assert.equal(connection.handleKeyboardInput({ key: 'escape' }), true)
  assert.deepEqual(chosen(connection), [])
})

test('terminal popup choices open on the current item and choose only while they are open', () => {
  const kinds = {
    select: {
      create: options => createSelect({ items: IDS, ...options }),
      read: ({ state }) => [state.open, state.choice.selection.selected[0] ?? null, state.choice.cursor.current],
    },
    'cascade select': {
      create: options => createCascadeSelect({ nodes: NODES, ...options }),
      read: ({ state }) => [state.open, state.value, state.highlighted],
    },
  }
  for (const [name, { create, read }] of Object.entries(kinds)) {
    const values = []
    let updates = 0
    const connection = create({ defaultValue: 'b', onValueChange: next => values.push(next), onUpdate: () => { updates += 1 } })
    const state = () => read(connection.getSnapshot())
    assert.equal(connection.handleEvent('select'), false, name)
    assert.equal(connection.handleKeyboardInput({ key: 'escape' }), false, name)
    assert.deepEqual([state(), updates], [[false, 'b', 'b'], 0], name)
    connection.handleKeyboardInput({ key: 'enter' })
    assert.deepEqual(state(), [true, 'b', 'b'], name)
    connection.handleKeyboardInput({ key: 'down' })
    assert.deepEqual([state(), values], [[true, 'b', 'c'], []], name)
    connection.handleKeyboardInput({ key: 'escape' })
    assert.deepEqual([state(), values], [[false, 'b', 'b'], []], name)
    connection.handleKeyboardInput({ key: 'down' })
    connection.handleKeyboardInput({ key: 'down' })
    connection.handleKeyboardInput({ key: 'space' })
    assert.deepEqual([state(), values, updates], [[false, 'c', 'c'], ['c'], 6], name)
  }
})

test('terminal popup choices let a read-only select open and refuse a value', () => {
  for (const connection of [
    createSelect({ items: IDS, readOnly: true, defaultValue: 'a' }),
    createCascadeSelect({ nodes: NODES, readOnly: true, defaultValue: 'a' }),
  ]) {
    assert.equal(connection.handleKeyboardInput({ key: 'enter' }), true)
    assert.equal(connection.handleKeyboardInput({ key: 'enter' }), false)
    assert.equal(connection.getSnapshot().state.open, true)
  }
})

test('terminal cascades take what their owner gives', () => {
  const list = createCascadeList({ nodes: NODES, value: 'a' })
  list.syncControlledValues({ value: 'c' })
  assert.equal(list.getSnapshot().state.highlighted, 'c')
  list.syncControlledValues({ value: 'b', focused: true })
  assert.equal(list.getSnapshot().state.highlighted, 'c')
  for (const connection of [list, createSelect({ items: IDS, value: 'a' }), createCascadeSelect({ nodes: NODES, value: 'a' })]) {
    assert.equal(connection.syncControlledValues({}).error?.code, 'controlled-shape-mismatch')
  }
})

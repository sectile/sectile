import assert from 'node:assert/strict'
import test from 'node:test'
import { unwrap } from '../../.verification-dist/result.js'
import {
  applyEditableEvent,
  createEditableController,
  createEditableState,
  synchronizeEditableState,
} from '../../.verification-dist/editable.js'

const policies = { normalize: (draft) => draft.trim(), validate: (draft) => draft !== 'bad', allowEmpty: false }
const EVENTS = ['start-edit', 'commit', 'leave', 'cancel', ...['Beta', '  Gamma ', 'bad', ' '].map((text) => ({ type: 'input', text }))]
const focusPreview = { type: 'focus-preview' }

/** What an event does, read from a table by whether an edit is open and what the policies make of its text. */
function expected({ value, draft, editing }, event) {
  if (event === 'start-edit') return editing ? [value, draft, true] : [value, value, true, { type: 'focus-input' }]
  if (typeof event === 'object') return editing ? [value, event.text, true] : 'editable-not-editing'
  if (!editing) return [value, value, false]
  if (event === 'cancel') return [value, value, false, focusPreview]
  const next = draft.trim()
  if (next === '') return 'editable-empty-value'
  if (next === 'bad') return 'editable-invalid-value'
  return [next, next, false, { type: 'commit', value: next }, ...(event === 'commit' ? [focusPreview] : [])]
}

test('every event of an editable does what its open edit allows', () => {
  for (const state of [
    createEditableState('Alpha'), createEditableState(''),
    ...['Alpha', 'Beta', ' Beta ', 'bad', ''].map((draft) => createEditableState('Alpha', draft, true)),
  ]) {
    for (const event of EVENTS) {
      const result = applyEditableEvent(state, event, policies), outcome = expected(state, event)
      if (typeof outcome === 'string') {
        assert.deepEqual([result.error?.class, result.error?.code], ['transition-rejection', outcome], JSON.stringify({ state, event }))
        continue
      }
      const [value, draft, editing, ...commands] = outcome, next = unwrap(result)
      assert.deepEqual([next.state, next.commands], [{ value, draft, editing }, commands], JSON.stringify({ state, event }))
      assert.equal(next.state === state, value === state.value && draft === state.draft && editing === state.editing)
    }
  }
  assert.equal(unwrap(applyEditableEvent(createEditableState('Alpha', '', true), 'commit')).state.value, '')
})

test('an event that an editable does not know is refused, and leaves an edit that can still be ended', () => {
  const state = createEditableState('Alpha', 'Beta', true)
  for (const event of ['bogus', undefined, null, 1, {}, { type: 'other', text: 'x' }]) {
    const { error } = applyEditableEvent(state, event)
    assert.deepEqual([error.class, error.code], ['transition-rejection', 'invalid-editable-event'], JSON.stringify(event))
  }
  for (const text of [5, null, undefined]) {
    assert.equal(applyEditableEvent(state, { type: 'input', text }).error.code, 'invalid-editable-text')
  }
  for (const editing of ['yes', 1, null]) assert.throws(() => createEditableState('Alpha', 'Beta', editing), { code: 'invalid-option' })
})

test('the owner changes the value under an open edit, whose text stays', () => {
  const open = createEditableState('Alpha', 'Beta', true)
  assert.deepEqual(unwrap(synchronizeEditableState(open, { value: 'New' })), { value: 'New', draft: 'Beta', editing: true })
  assert.deepEqual(unwrap(synchronizeEditableState(open, { value: 'New', editable: false })), { value: 'New', draft: 'New', editing: false })
  assert.deepEqual(unwrap(synchronizeEditableState(createEditableState('Alpha'), { value: 'New' })), { value: 'New', draft: 'New', editing: false })
  assert.equal(unwrap(synchronizeEditableState(open)), open)
  assert.equal(synchronizeEditableState(open, { value: 5 }).error.code, 'invalid-editable-text')
})

function editable(options = {}) {
  const heard = [], effects = []
  const controller = unwrap(createEditableController({
    policies, ...options,
    onValueChange: (value) => { heard.push(['value', value]) },
    onEditingChange: (editing) => { heard.push(['editing', editing]) },
  }, {
    toEvent: (input) => input,
    toEffect: ({ type }) => type,
    unsupported: (input, name) => ({ class: 'transition-rejection', code: 'unsupported-key', message: `${name} has no use for ${input}.` }),
    publishEffect: (effect) => effects.push(effect),
  }))
  return { controller, heard, effects, state: () => controller.getSnapshot().state }
}

test('an application hears of a value and of the end of its edit, in that order', () => {
  const { controller, heard, effects, state } = editable({ defaultValue: 'Alpha' })
  for (const event of ['start-edit', { type: 'input', text: ' Beta ' }]) unwrap(controller.handleEvent(event))
  assert.equal(controller.canCommit(), true)
  unwrap(controller.handleEvent({ type: 'input', text: 'bad' }))
  assert.equal(controller.canCommit(), false)
  assert.equal(controller.handleEvent('leave').error.code, 'editable-invalid-value')
  assert.equal(state().editing, true)
  unwrap(controller.handleEvent({ type: 'input', text: 'Beta' }))
  unwrap(controller.handleEvent('leave'))
  assert.deepEqual(state(), { value: 'Beta', draft: 'Beta', editing: false })
  assert.deepEqual(heard, [['editing', true], ['value', 'Beta'], ['editing', false]])
  assert.deepEqual(effects, ['focus-input', 'commit'])
})

test('an owner that holds the value decides whether a commit counts', () => {
  const { controller, heard, state } = editable({ value: 'Alpha' })
  for (const event of ['start-edit', { type: 'input', text: 'Beta' }, 'commit']) unwrap(controller.handleEvent(event))
  assert.deepEqual(state(), { value: 'Alpha', draft: 'Alpha', editing: false })
  assert.deepEqual(heard, [['editing', true], ['value', 'Beta'], ['editing', false]])
  unwrap(controller.syncControlledValues({ value: 'Beta' }))
  assert.deepEqual(state(), { value: 'Beta', draft: 'Beta', editing: false })
  assert.equal(controller.syncControlledValues({}).error.code, 'controlled-shape-mismatch')
})

test('an edit ends without its text once nobody may edit any more', () => {
  for (const interaction of [{ disabled: true }, { readOnly: true }]) {
    const { controller, heard, effects, state } = editable({ defaultValue: 'Alpha' })
    for (const event of ['start-edit', { type: 'input', text: 'Beta' }]) unwrap(controller.handleEvent(event))
    unwrap(controller.configure({ policies, ...interaction }))
    assert.deepEqual(state(), { value: 'Alpha', draft: 'Alpha', editing: false })
    assert.deepEqual([heard, effects], [[['editing', true], ['editing', false]], ['focus-input', 'focus-preview']])
    assert.equal(controller.handleEvent('start-edit').ok, false)
    unwrap(controller.handleEvent('cancel'))
    unwrap(controller.configure({ policies }))
    unwrap(controller.handleEvent('start-edit'))
    // The same rules again leave the edit alone.
    unwrap(controller.configure({ policies: { ...policies } }))
    assert.equal(state().editing, true)
  }
})

test('the key that cancels belongs to the surroundings while no edit is open', () => {
  const { controller } = editable({ defaultValue: 'Alpha' })
  assert.equal(controller.handleKeyboardInput('cancel').error.code, 'unsupported-key')
  unwrap(controller.handleKeyboardInput('start-edit'))
  unwrap(controller.handleKeyboardInput('cancel'))
  assert.equal(controller.handleKeyboardInput('cancel').error.code, 'unsupported-key')
})

import assert from 'node:assert/strict'
import test from 'node:test'
import * as checkbox from '../../.verification-dist/checkbox.js'
import { referenceApplyCheckedEvent, referenceCheckedState } from '../../.verification-dist/internal/reference/state/checked.reference.js'
import * as switches from '../../.verification-dist/switch.js'
import * as toggleButton from '../../.verification-dist/toggle-button.js'
import { unwrap } from '../support.mjs'

const { applyCheckboxEvent, createCheckboxState } = checkbox

test('checked algebra matches independent reference for binary and mixed values', () => {
  for (const checked of [false, true, 'mixed']) for (const mixedToggle of [false, true]) for (const event of ['toggle',
    { type: 'set-checked', checked: false }, { type: 'set-checked', checked: true }, { type: 'set-checked', checked: 'mixed' }]) {
    const policies = { allowMixed: true, mixedToggle }
    assert.deepEqual(observe(applyCheckboxEvent(createCheckboxState(checked, policies), event, policies)), observeReference(referenceApplyCheckedEvent(referenceCheckedState(checked), event, policies)))
  }
})

/** The two controls with one of two values, and how each names it. */
const BINARY = {
  switch: {
    create: switches.tryCreateSwitchState, apply: switches.applySwitchEvent, control: switches.createSwitchController,
    names: ['checked', 'defaultChecked', 'onCheckedChange'], event: 'set-checked', command: 'checked-changed',
  },
  'toggle button': {
    create: toggleButton.tryCreateToggleButtonState, apply: toggleButton.applyToggleButtonEvent, control: toggleButton.createToggleButtonController,
    names: ['pressed', 'defaultPressed', 'onPressedChange'], event: 'set-pressed', command: 'pressed-changed',
  },
}

test('a switch and a toggle button take their own events and return the same state for no change', () => {
  for (const [name, { create, apply, names: [key], event: set, command }] of Object.entries(BINARY)) for (const value of [false, true]) {
    const state = unwrap(create(value))
    assert.deepEqual(state, { [key]: value }, name)
    for (const event of ['toggle', { type: set, [key]: false }, { type: set, [key]: true }]) {
      const next = event === 'toggle' ? !value : event[key], update = unwrap(apply(state, event)), label = `${name} ${value} ${JSON.stringify(event)}`
      assert.deepEqual(update.state, { [key]: next }, label); assert.equal(update.state === state, next === value, label)
      assert.deepEqual(update.commands, next === value ? [] : [{ type: command, [key]: next }], label)
      for (const part of [update, update.state, update.commands, ...update.commands]) assert.ok(Object.isFrozen(part), label)
    }
    for (const event of ['press', undefined, {}, { [key]: true }, { type: 'other', [key]: !value }, { type: set }, { type: set, [key]: 'mixed' }]) {
      assert.equal(apply(state, event).error?.code, 'invalid-checked-event', `${name} ${JSON.stringify(event)}`)
    }
    assert.equal(create('mixed').ok, false, name); assert.equal(apply({ [key]: 'mixed' }, 'toggle').ok, false, name)
  }
})

test('a checked control asks its owner, and keeps its value itself without one', () => {
  const families = {
    ...BINARY,
    checkbox: { control: checkbox.createCheckboxController, names: ['checked', 'defaultValue', 'onValueChange', 'value'], event: 'set-checked', command: 'checked-changed' },
  }
  for (const [name, { control, names: [key, first, change, held = key], event: set, command }] of Object.entries(families)) for (const start of [false, true]) {
    const trace = [], options = { [change]: (value) => trace.push(value) }, host = { publishEffect: (effect) => trace.push(effect) }
    const free = unwrap(control({ ...options, [first]: start }, host)), owned = unwrap(control({ ...options, [held]: start }, host))
    const read = (controller) => controller.getSnapshot().state[key]
    unwrap(free.handleEvent('toggle'))
    assert.equal(read(free), !start, name); assert.deepEqual(trace.splice(0), [{ type: command, [key]: !start }, !start], name)
    unwrap(owned.handleEvent('toggle'))
    assert.equal(read(owned), start, name); assert.deepEqual(trace.splice(0), [!start], name)
    unwrap(owned.syncControlledValue(!start))
    assert.equal(read(owned), !start, name); assert.deepEqual(trace.splice(0), [{ type: command, [key]: !start }], name)
    const before = owned.getSnapshot()
    assert.equal(unwrap(owned.syncControlledValue(!start)), before, name); assert.equal(owned.syncControlledValue('no').ok, false, name)
    assert.equal(free.syncControlledValue(start).ok, false, name)
    unwrap(free.handleEvent({ type: set, [key]: !start })); assert.deepEqual(trace.splice(0), [], name)
    for (const [interaction, code] of [[{ disabled: true }, 'interaction-disabled'], [{ readOnly: true }, 'interaction-read-only']]) {
      unwrap(owned.syncInteraction(interaction))
      assert.equal(owned.handleEvent('toggle').error.code, code, name)
      unwrap(owned.syncControlledValue(start)); assert.equal(read(owned), start, name)
    }
  }
})

test('a checkbox follows its policies for the mixed value, whoever sets it', () => {
  const mixed = unwrap(checkbox.createCheckboxController({ defaultValue: 'mixed', policies: { mixedToggle: false } }))
  unwrap(mixed.handleEvent('toggle')); assert.equal(mixed.getSnapshot().state.checked, false)
  assert.equal(checkbox.createCheckboxController({ value: 'mixed', policies: { allowMixed: false } }).ok, false)
  const plain = unwrap(checkbox.createCheckboxController({ value: false, policies: { allowMixed: false } }))
  assert.equal(plain.syncControlledValue('mixed').error.code, 'invalid-checked-value'); assert.equal(plain.getSnapshot().state.checked, false)
})

function observe(result) { return result.ok ? { ok: true, checked: result.value.state.checked, commands: result.value.commands } : { ok: false, errorClass: result.error.class, errorCode: result.error.code } }
function observeReference(result) { return result.ok ? { ok: true, checked: result.value.state.checked, commands: result.value.commands } : { ok: false, errorClass: result.errorClass, errorCode: result.errorCode } }

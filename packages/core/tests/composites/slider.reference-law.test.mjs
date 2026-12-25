/* Composite evidence: values on the range, determinism, purity, failure atomicity, the step of the owner */
import assert from 'node:assert/strict'
import test from 'node:test'
import {
  applySliderEvent,
  createSliderController,
  createSliderState,
  tryCreateSliderState,
} from '../../.verification-dist/slider.js'
import {
  applyReferenceSliderEvent,
  createReferenceSliderState,
} from '../../.verification-dist/internal/reference/composites/slider.reference.js'
import { createRange } from '../../.verification-dist/structures/range.js'
import { unwrap } from '../support.mjs'

const STEPS = ['increment', 'decrement', 'page-up', 'page-down', 'home', 'end']
const quantizedRange = (count) => createRange({ origin: '-2', step: '0.5', count })
const observe = (result) => result.ok
  ? { ok: true, state: result.value.state, commands: result.value.commands }
  : { ok: false, class: result.error?.class ?? result.errorClass, code: result.error?.code ?? result.errorCode }

test('slider composition is deterministic, bounded, and matches its independent reference', () => {
  let transitions = 0
  for (let count = 0; count <= 8; count += 1) {
    const range = quantizedRange(count)
    const events = [...STEPS, 'unknown', null, {}, ...[-1, 0, 3, 8, 9, 0.5, Number.NaN, Infinity].map((tick) => ({ type: 'set-tick', tick }))]
    for (let tick = 0; tick <= count; tick += 1) {
      const state = createSliderState(range, range.valueAt(tick))
      assert.deepEqual(state, createReferenceSliderState(range.valueAt(tick)))
      for (const event of events) {
        for (const page of [undefined, 1, 2, 3, Number.MAX_SAFE_INTEGER, 0, -1, 1.5]) {
          const result = applySliderEvent(range, state, event, page)
          assert.deepEqual(observe(result), observe(applySliderEvent(range, state, event, page)))
          assert.deepEqual(observe(result), observe(applyReferenceSliderEvent(range, state, event, page)))
          transitions += 1
          if (!result.ok) continue
          assert.notEqual(range.tickOf(result.value.state.value), null)
          assert.equal(result.value.state === state, result.value.state.value === state.value)
          assert.ok(Object.isFrozen(result.value) && Object.isFrozen(result.value.state))
        }
      }
    }
  }
  assert.equal(transitions, 45 * 17 * 8)
})

test('slider refuses a state that is not on its range', () => {
  const range = quantizedRange(5)
  for (const value of ['-2.5', '1', '0.25', 'x', '', null, 3]) {
    const { error } = tryCreateSliderState(range, value)
    assert.deepEqual([error.class, error.code], ['construction', 'slider-value-off-range'])
    const rejected = applySliderEvent(range, Object.freeze({ value }), 'home').error
    assert.deepEqual([rejected.class, rejected.code], ['transition-rejection', 'slider-value-off-range'])
  }
  assert.deepEqual(createSliderState(range), { value: '-2' })
  assert.deepEqual(createSliderState(range, '-1.50'), { value: '-1.5' })
})

const host = {
  toEvent: (key) => (STEPS.includes(key) ? key : null),
  toEffect: (command) => command,
  unsupported: (key, name) => ({ class: 'transition-rejection', code: 'no-key', message: `${name} ${key}` }),
}
const percent = { min: '0', max: '100', step: '1' }

test('a slider takes the nearest value of its range for the value of the owner', () => {
  // The value sanitization of a range input in HTML: into the bounds, to the nearest step, and up from the middle.
  for (const [value, expected] of [['47', '45'], ['47.5', '50'], ['48', '50'], ['-10', '0'], ['1000', '100'], ['50.00', '50']]) {
    for (const given of [{ value }, { defaultValue: value }]) {
      const controller = unwrap(createSliderController({ ...percent, step: '5', ...given }, host))
      assert.equal(controller.getSnapshot().state.value, expected)
    }
  }
  assert.equal(unwrap(createSliderController(percent, host)).getSnapshot().state.value, '0')
  assert.equal(createSliderController({ ...percent, value: 'x' }, host).error.code, 'invalid-decimal')
  assert.equal(createSliderController({ ...percent, page: 0 }, host).error.code, 'invalid-slider-page')
})

test('another range keeps the value where it can and else the nearest one', () => {
  const heard = []
  const controller = unwrap(createSliderController({ ...percent, defaultValue: '40', onValueChange: (change) => heard.push(change) }, host))
  unwrap(controller.configure({ ...percent, max: '200' }))
  assert.deepEqual([controller.getSnapshot().state.value, controller.range.upper], ['40', '200'])
  unwrap(controller.configure({ min: '50', max: '90', step: '20' }))
  assert.equal(controller.getSnapshot().state.value, '50')
  unwrap(controller.configure({ min: '0', max: '90', step: '30' }))
  assert.equal(controller.getSnapshot().state.value, '60')
  assert.equal(controller.configure({ min: '0', max: '90', step: '7' }).ok, false)
  assert.equal(controller.range.step, '30')
  // A value that the slider keeps itself changes in silence.
  assert.deepEqual(heard, [])
  unwrap(controller.handleEvent('increment'))
  assert.deepEqual(heard, [{ value: '90', previousValue: '60' }])
})

test('the owner of a value hears which one took its place, and keeps the last word', () => {
  const heard = []
  const controller = unwrap(createSliderController({
    ...percent, value: '40', onValueChange: ({ value, previousValue }) => heard.push([previousValue, value]),
  }, host))
  const { revision } = controller.getSnapshot()
  assert.ok(controller.handleKeyboardInput('page-up').ok)
  assert.deepEqual([heard.splice(0), controller.getSnapshot().state.value], [[['40', '50']], '40'])
  unwrap(controller.syncControlledValues({ value: '40.0' }))
  assert.deepEqual([heard, controller.getSnapshot().state.value], [[], '40'])
  unwrap(controller.configure({ ...percent, step: '25' }, { value: '40' }))
  assert.deepEqual([heard.splice(0), controller.getSnapshot().state.value], [[['40', '50']], '50'])
  assert.ok(controller.getSnapshot().revision > revision)
  assert.equal(controller.configure(percent).error.code, 'controlled-shape-mismatch')
  assert.equal(controller.syncControlledValues({ value: 'x' }).error.code, 'invalid-decimal')
  assert.equal(controller.getSnapshot().state.value, '50')
})

test('a slider that is disabled or read-only moves for its owner only', () => {
  for (const flag of ['disabled', 'readOnly']) {
    const controller = unwrap(createSliderController({ ...percent, [flag]: true }, host))
    assert.equal(controller.handleEvent('increment').ok, false)
    assert.equal(controller.handleKeyboardInput('increment').ok, false)
    unwrap(controller.configure(percent, { value: '7' }))
    assert.ok(controller.handleEvent('increment').ok)
    assert.equal(controller.getSnapshot().state.value, '8')
  }
  assert.equal(unwrap(createSliderController(percent, host)).handleKeyboardInput('a').error.code, 'no-key')
})

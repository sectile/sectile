/* Composite evidence: the committed value, the typed text and the reason why it is refused, the step of the owner */
import assert from 'node:assert/strict'
import test from 'node:test'
import { createRange } from '../../.verification-dist/structures/range.js'
import {
  applySpinButtonEvent,
  createSpinButtonController,
  createSpinButtonState,
  tryCreateSpinButtonState,
} from '../../.verification-dist/spin-button.js'
import { applyReferenceSpinButtonEvent, createReferenceSpinButtonState } from '../../.verification-dist/internal/reference/composites/spin-button.reference.js'
import { unwrap } from '../support.mjs'

const STEPS = ['increment', 'decrement', 'page-up', 'page-down', 'home', 'end']
const DRAFTS = [null, '', ' ', '0', '2', ' 2.5 ', '2.25', '3', '3.0', '9', '-1', '-0.25', 'abc', '1 2', '1e0x', '\t3\n']
const observe = (result) => result.ok
  ? { ok: true, state: result.value.state, commands: result.value.commands }
  : { ok: false, class: result.error?.class ?? result.errorClass, code: result.error?.code ?? result.errorCode }

test('spin button value, draft and refusal match an independent reference', () => {
  for (const range of [createRange({ origin: '0', step: '0.5', count: 6 }), createRange({ origin: '2', step: '1', count: 0 })]) {
    for (let tick = 0; tick <= range.count; tick += 1) {
      const value = range.valueAt(tick)
      for (const draft of DRAFTS) {
        for (const policies of [{ page: 2 }, {}, { page: 0 }, { parse: (text) => text.endsWith('5') ? text : null }, { parse: (text) => text === '' ? '0' : text }]) {
          for (const event of [...STEPS, 'commit', 'cancel', { type: 'input', text: '3' }, { type: 'set-tick', tick: 1 }, { type: 'set-tick', tick: 9 }, 'unknown']) {
            const state = createSpinButtonState(range, value, draft)
            const left = applySpinButtonEvent(range, state, event, policies)
            const right = applyReferenceSpinButtonEvent(range, createReferenceSpinButtonState(value, draft), event, policies)
            assert.deepEqual(observe(left), observe(right), JSON.stringify([value, draft, event, policies]))
            if (left.ok) assert.equal(left.value.state === state, left.value.state.value === value && left.value.state.draft === draft)
          }
        }
      }
    }
  }
})

test('a refused text says why, with the bounds and the step', () => {
  const range = createRange({ origin: '-1', step: '0.5', count: 4 })
  const refuse = (draft, policies) => applySpinButtonEvent(range, createSpinButtonState(range, '0', draft), 'commit', policies).error
  for (const [draft, code] of [
    ['', 'empty'], ['  ', 'empty'], ['a', 'invalid'], ['1,5', 'invalid'], ['1.5', 'outside-range'], ['-1.5', 'outside-range'], ['0.25', 'off-step'],
  ]) {
    const error = refuse(draft)
    assert.deepEqual([error.class, error.code], ['transition-rejection', `spin-button-draft-${code}`])
    assert.deepEqual(error.details, { draft, lower: '-1', upper: '1', step: '0.5' })
  }
  assert.equal(refuse('1', { parse: () => null }).code, 'spin-button-draft-invalid')
  for (const event of [null, undefined, 3, {}, { type: 'type', text: 'a' }]) {
    assert.equal(applySpinButtonEvent(range, createSpinButtonState(range), event).error.code, 'invalid-spin-button-event')
  }
  assert.equal(applySpinButtonEvent(range, createSpinButtonState(range), { type: 'input', text: 3 }).error.code, 'invalid-spin-button-input')
  for (const value of ['0.25', '7', 'x', null, 1]) {
    assert.equal(tryCreateSpinButtonState(range, value).error.code, 'spin-button-value-outside-lattice')
    assert.equal(applySpinButtonEvent(range, { value, draft: null }, 'increment').error.class, 'transition-rejection')
  }
  assert.equal(tryCreateSpinButtonState(range, '0', 3).error.code, 'invalid-spin-button-draft')
})

test('a spin button steps from typed text that is a value of the range', () => {
  const range = createRange({ origin: '0', step: '0.5', count: 100 })
  const parse = text => text.endsWith('%') ? text.slice(0, -1) : null
  const step = (draft, event, policies) => unwrap(applySpinButtonEvent(range, createSpinButtonState(range, '3', draft), event, policies)).state
  assert.deepEqual(step('40', 'increment'), { value: '40.5', draft: null })
  assert.deepEqual(step(' 40 ', 'page-down', { page: 4 }), { value: '38', draft: null })
  assert.deepEqual(step('40', 'page-down'), { value: '35', draft: null })
  assert.deepEqual(step('40% ', 'decrement', { parse }), { value: '39.5', draft: null })
  for (const draft of ['', 'abc', '4.25', '51']) assert.deepEqual(step(draft, 'increment'), { value: '3.5', draft: null }, draft)
  assert.deepEqual(step('40', 'increment', { parse }), { value: '3.5', draft: null })
  // The last step and none at all still commit the text, which is then the bound.
  assert.deepEqual(step('50', 'increment'), { value: '50', draft: null })
})

const KEYS = [...STEPS, 'commit', 'cancel']
const host = {
  toEvent: (key) => (KEYS.includes(key) ? key : null),
  toEffect: (command) => command,
  unsupported: () => ({ class: 'transition-rejection', code: 'no-key', message: '' }),
}
const bounds = { min: '0', max: '10', step: '1' }
const create = (options) => createSpinButtonController({ ...bounds, ...options }, host)
const read = (controller) => { const { value, draft } = controller.getSnapshot().state; return [value, draft] }

test('a step is left until its start stands at the bound', () => {
  const controller = unwrap(create({ defaultValue: '9' }))
  const left = () => STEPS.map((step) => controller.canStep(step))
  assert.deepEqual(left(), [true, true, true, true, true, true])
  unwrap(controller.handleEvent({ type: 'input', text: '10 ' }))
  assert.deepEqual(left(), [false, true, false, true, true, false])
  unwrap(controller.handleEvent({ type: 'input', text: '11' }))
  assert.deepEqual(left(), [true, true, true, true, true, true])
  assert.ok(controller.handleEvent('home').ok)
  assert.deepEqual([read(controller), left()], [['0', null], [true, false, true, false, false, true]])
})

test('a typed text tells its value exactly while a commit would take it', () => {
  const controller = unwrap(create({ defaultValue: '9', policies: { parse: (text) => text.replace(',', '') } }))
  assert.equal(controller.getDraftValue(), null)
  for (const [draft, value] of [[' 1,0 ', '10'], ['07.0', '7'], ['', null], ['12', null], ['1.5', null], ['x', null]]) {
    unwrap(controller.handleEvent({ type: 'input', text: draft }))
    assert.equal(controller.getDraftValue(), value, draft)
    assert.equal(controller.handleEvent('commit').ok, value !== null, draft)
    if (value !== null) assert.deepEqual(read(controller), [value, null])
  }
})

test('the owner of the value and the text keeps the last word on each', () => {
  const heard = [], on = { onValueChange: (value) => heard.push(value), onDraftChange: (draft) => heard.push([draft]) }
  const both = unwrap(create({ value: '4', draft: '5', ...on }))
  assert.ok(both.handleEvent('commit').ok)
  assert.deepEqual([heard.splice(0), read(both)], [['5', [null]], ['4', '5']])
  unwrap(both.syncControlledValues({ value: '5', draft: null }))
  assert.deepEqual([heard, read(both)], [[], ['5', null]])
  assert.equal(both.syncControlledValues({ value: '5' }).error.code, 'controlled-shape-mismatch')
  unwrap(both.configure({ ...bounds, max: '3' }, { value: '5', draft: '7' }))
  assert.deepEqual([heard.splice(0), read(both)], [['3'], ['3', '7']])

  const value = unwrap(create({ value: '4', ...on }))
  unwrap(value.handleEvent({ type: 'input', text: '6' }))
  unwrap(value.handleEvent('commit'))
  assert.deepEqual([heard.splice(0), read(value)], [[['6'], '6', [null]], ['4', null]])
})

test('other bounds keep the value where they can, and a text stays only while it can be edited', () => {
  const heard = [], controller = unwrap(create({ defaultValue: '7.5', defaultDraft: '3', onValueChange: (value) => heard.push(value) }))
  assert.deepEqual(read(controller), ['8', '3'])
  unwrap(controller.configure({ min: '0', max: '6', step: '3' }))
  assert.deepEqual([read(controller), controller.range.upper], [['6', '3'], '6'])
  for (const flag of ['disabled', 'readOnly']) {
    unwrap(controller.handleEvent({ type: 'input', text: '3' }))
    unwrap(controller.configure({ ...bounds, [flag]: true }))
    assert.deepEqual(read(controller), ['6', null])
    assert.equal(controller.handleEvent('increment').ok, false)
    assert.ok(controller.handleEvent('cancel').ok)
    unwrap(controller.configure(bounds))
  }
  assert.deepEqual(heard, [])
  for (const [options, code] of [
    [{ value: 'x' }, 'invalid-decimal'], [{ draft: 3 }, 'invalid-spin-button-draft'], [{ policies: { page: 0 } }, 'invalid-slider-page'], [{ step: '0' }, 'non-positive-step'],
  ]) assert.equal(create(options).error.code, code)

  const drafts = [], owned = unwrap(create({ draft: '4', onDraftChange: (draft) => drafts.push(draft) }))
  unwrap(owned.configure({ ...bounds, readOnly: true }, { draft: '4' }))
  assert.deepEqual([drafts, read(owned)], [[null], ['0', null]])
})

test('Escape belongs to the spin button only while there is a text to give up', () => {
  const controller = unwrap(create({}))
  assert.equal(controller.handleKeyboardInput('cancel').error.code, 'no-key')
  unwrap(controller.handleEvent({ type: 'input', text: '4' }))
  assert.ok(controller.handleKeyboardInput('cancel').ok)
  assert.deepEqual(read(controller), ['0', null])
  assert.ok(controller.handleKeyboardInput('commit').ok)
})

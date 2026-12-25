import assert from 'node:assert/strict'
import test from 'node:test'
import { createRange } from '../../.verification-dist/structures/range.js'
import { applySpinButtonEvent, createSpinButtonState, getSpinButtonStepStart } from '../../.verification-dist/spin-button.js'
import { applyReferenceSpinButtonEvent, createReferenceSpinButtonState } from '../../.verification-dist/internal/reference/composites/spin-button.reference.js'
import { unwrap } from '../support.mjs'

test('spin button committed decimal value and invalid draft authority match an independent reference', () => {
  const range = createRange({ origin: '0', step: '0.5', count: 6 })
  for (let tick = 0; tick <= range.count; tick += 1) {
    const value = range.valueAt(tick)
    for (const draft of [null, '', '0', '2', '2.25', '3', '9']) {
      for (const event of ['increment', 'decrement', 'page-up', 'page-down', 'home', 'end', 'commit', 'cancel', { type: 'input', text: '3' }]) {
        const left = applySpinButtonEvent(range, createSpinButtonState(range, value, draft), event, { page: 2 })
        const right = applyReferenceSpinButtonEvent(range, createReferenceSpinButtonState(value, draft), event, { page: 2 })
        assert.deepEqual(observe(left), observeReference(right))
      }
    }
  }
})

test('a spin button steps from typed text that is a value of the range', () => {
  const range = createRange({ origin: '0', step: '0.5', count: 100 })
  const parse = text => text.endsWith('%') ? text.slice(0, -1) : null
  const step = (draft, event, policies) => unwrap(applySpinButtonEvent(range, createSpinButtonState(range, '3', draft), event, policies)).state
  assert.deepEqual(step('40', 'increment'), { value: '40.5', draft: null })
  assert.deepEqual(step('40', 'page-down', { page: 4 }), { value: '38', draft: null })
  assert.deepEqual(step('40%', 'decrement', { parse }), { value: '39.5', draft: null })
  for (const draft of ['', 'abc', '4.25', '51']) assert.deepEqual(step(draft, 'increment'), { value: '3.5', draft: null }, draft)
  assert.deepEqual(step('40', 'increment', { parse }), { value: '3.5', draft: null })

  // The last step and none at all still commit the text, which is then the bound.
  const last = unwrap(applySpinButtonEvent(range, createSpinButtonState(range, '3', '50'), 'increment'))
  assert.deepEqual(last.state, { value: '50', draft: null })
  assert.deepEqual(last.commands, [{ type: 'draft-changed', text: null }, { type: 'announce-value', value: '50' }])
  assert.equal(getSpinButtonStepStart(range, createSpinButtonState(range, '3', '50')), 100)
  assert.equal(getSpinButtonStepStart(range, createSpinButtonState(range, '3', '51')), 6)
})

function observe(result) {
  return result.ok
    ? { ok: true, state: result.value.state, commands: result.value.commands }
    : { ok: false, errorClass: result.error.class, errorCode: result.error.code }
}

function observeReference(result) {
  return result.ok
    ? { ok: true, state: result.value.state, commands: result.value.commands }
    : result
}

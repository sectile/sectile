import assert from 'node:assert/strict'
import test from 'node:test'
import { applyDisclosureEvent, createDisclosureState } from '../../.verification-dist/disclosure.js'
import { accordionIntent, applyAccordionEvent, createAccordionState, tryCreateAccordionState } from '../../.verification-dist/accordion.js'
import { referenceApplyOpenEvent, referenceOpenState } from '../../.verification-dist/internal/reference/state/open.reference.js'
import { applyReferenceAccordionEvent } from '../../.verification-dist/internal/reference/composites/accordion.reference.js'
import { createSequence } from '../../.verification-dist/structures/sequence.js'
import { powerset } from '../support.mjs'

test('disclosure boolean algebra is idempotent and matches its reference', () => {
  for (const open of [false, true]) for (const event of [
    'toggle', 'open', 'close', { type: 'set-open', open: false }, { type: 'set-open', open: true },
  ]) {
    const left = applyDisclosureEvent(createDisclosureState(open), event)
    const right = referenceApplyOpenEvent(referenceOpenState(open), event)
    assert.deepEqual(observeOpen(left), observeReference(right))
  }
})

test('accordion matches an independent model over every state, policy and event of small domains', () => {
  let transitions = 0
  for (let size = 0; size <= 4; size += 1) {
    const ids = Array.from({ length: size }, (_, index) => `i${index}`)
    const domain = createSequence(ids)
    const events = ['next', 'previous', 'first', 'last', 'toggle', ...[...ids, 'missing'].flatMap(id => [
      { type: 'focus', id }, { type: 'toggle', id }, { type: 'set-open', id, open: true }, { type: 'set-open', id, open: false },
    ])]
    for (const policies of policiesOver(ids)) for (const open of powerset(ids)) {
      if (policies.expansion === 'single' && open.length > 1) continue
      for (const current of [null, ...ids]) {
        const state = createAccordionState(domain, { current, selected: open }, policies.expansion)
        for (const event of events) {
          const label = JSON.stringify({ ids, current, open, event, ...policies })
          const result = applyAccordionEvent(domain, state, event, policies)
          assert.deepEqual(observeAccordion(result), applyReferenceAccordionEvent(ids, { current, open }, event, policies), label)
          if (result.ok) assertUnchangedParts(state, result.value.state, label)
          transitions += 1
        }
      }
    }
  }
  assert.ok(transitions > 40_000, String(transitions))
})

test('accordion keeps the last open section of a person, and lets an owner close it', () => {
  const domain = createSequence(['a', 'b'])
  for (const expansion of ['single', 'multiple']) {
    const policies = { expansion, collapsible: false }
    const state = createAccordionState(domain, { current: 'a', selected: ['a'] }, expansion)
    for (const event of ['toggle', { type: 'set-open', id: 'a', open: false }]) {
      const kept = applyAccordionEvent(domain, state, event, policies)
      assert.equal(kept.ok, true)
      assert.equal(kept.value.state, state)
    }
    assert.equal(tryCreateAccordionState(domain, { current: 'a', selected: [] }, expansion).ok, true)
  }
})

test('accordion names its open sections in the order of the items, whatever opened first', () => {
  const domain = createSequence(['a', 'b', 'c'])
  let state = createAccordionState(domain, {}, 'multiple')
  for (const id of ['c', 'a']) state = applyAccordionEvent(domain, state, { type: 'toggle', id }, { expansion: 'multiple' }).value.state
  assert.deepEqual([...state.selection.selected], ['a', 'c'])
})

test('accordion refuses what is not an event or a policy, and says which event may change it', () => {
  const domain = createSequence(['a'])
  const state = createAccordionState(domain, { current: 'a' })
  for (const event of ['open', 'close', '', null, undefined, 1, {}, { type: 'open', id: 'a' }, { type: 'set-open', id: 'a' }, { type: 'set-open', id: 'a', open: 'yes' }]) {
    assert.equal(applyAccordionEvent(domain, state, event).error?.code, 'invalid-accordion-event', JSON.stringify(event))
  }
  for (const policies of [{ expansion: 'many' }, { collapsible: 'no' }]) {
    assert.equal(applyAccordionEvent(domain, state, 'toggle', policies).error?.code, 'invalid-accordion-policy')
  }
  assert.equal(tryCreateAccordionState(domain, {}, 'many').error?.code, 'invalid-accordion-policy')
  assert.deepEqual(
    ['next', 'last', { type: 'focus', id: 'a' }, 'toggle', { type: 'toggle', id: 'a' }, { type: 'set-open', id: 'a', open: true }].map(accordionIntent),
    ['navigate', 'navigate', 'navigate', 'mutate', 'mutate', 'mutate'],
  )
})

function* policiesOver(ids) {
  for (const expansion of ['single', 'multiple']) for (const collapsible of [true, false]) for (const boundary of ['stop', 'wrap']) {
    for (const disabled of [null, ids[0], ids[1]]) {
      if (disabled === undefined) continue
      yield { expansion, collapsible, boundary, ...(disabled === null ? {} : { eligible: id => id !== disabled }) }
    }
  }
}
function assertUnchangedParts(before, after, label) {
  if (sameList(before.selection.selected, after.selection.selected)) assert.equal(after.selection.selected, before.selection.selected, label)
  if (before.cursor.current === after.cursor.current) assert.equal(after.cursor, before.cursor, label)
}
function sameList(left, right) {
  return left.length === right.length && left.every((id, index) => id === right[index])
}
function observeOpen(result) {
  return result.ok ? { ok: true, open: result.value.state.open, commands: result.value.commands }
    : { ok: false, errorClass: result.error.class, errorCode: result.error.code }
}
function observeAccordion(result) {
  if (!result.ok) return { ok: false, code: result.error.code }
  const { state: { cursor, selection }, commands } = result.value
  return { ok: true, state: { current: cursor.current, open: [...selection.selected] }, commands: [...commands] }
}
function observeReference(result) {
  return result.ok ? { ok: true, open: result.value.state.open, commands: result.value.commands }
    : { ok: false, errorClass: result.errorClass, errorCode: result.errorCode }
}

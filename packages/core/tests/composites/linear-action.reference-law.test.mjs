/* Composite evidence: cursor-only linear action algebra and independent reference equivalence */
import assert from 'node:assert/strict'
import test from 'node:test'
import {
  applyLinearActionEvent,
  createLinearActionState,
} from '../../.verification-dist/internal/composites/linear-action.composite.js'
import {
  applyReferenceLinearActionEvent,
  createReferenceLinearActionState,
} from '../../.verification-dist/internal/reference/composites/linear-action.reference.js'
import { applyToolbarEvent, createToolbarController, createToolbarState } from '../../.verification-dist/toolbar.js'
import { createSequence } from '../../.verification-dist/structures/sequence.js'
import { powerset, unwrap } from '../support.mjs'

test('linear action matches its independent reference across movement and direct invocation', () => {
  let transitions = 0
  for (let size = 0; size <= 5; size += 1) {
    const ids = Array.from({ length: size }, (_, index) => `i${index}`)
    const domain = createSequence(ids)
    for (const eligibleIDs of powerset(ids)) {
      const eligible = new Set(eligibleIDs)
      for (const boundary of ['stop', 'wrap']) {
        for (const current of [null, ...ids]) {
          const optimized = createLinearActionState(domain, { current })
          const reference = createReferenceLinearActionState(domain, { current })
          const events = [
            'next', 'previous', 'first', 'last', 'invoke',
            ...[...ids, 'missing'].flatMap((id) => [{ type: 'focus', id }, { type: 'invoke', id }]),
          ]
          const policies = { eligible: (id) => eligible.has(id), boundary }
          for (const event of events) {
            const left = applyLinearActionEvent(domain, optimized, event, policies)
            const right = applyReferenceLinearActionEvent(domain, reference, event, policies)
            assert.deepEqual(observe(left), observeReference(right))
            transitions += 1
            if (!left.ok) continue
            // Said without the model: nothing runs or takes the cursor that a person cannot use, and nothing changes silently.
            for (const { id } of left.value.commands) assert.equal(eligible.has(id), true)
            const moved = left.value.state.cursor.current !== current
            assert.equal(left.value.state === optimized, !moved)
            if (moved) assert.deepEqual(left.value.commands[0], { type: 'focus', id: left.value.state.cursor.current })
          }
        }
      }
    }
  }
  assert.ok(transitions > 8_000)
})

/** A host whose keys are the names of events. `?` means nothing to it. */
const host = (more = {}) => ({
  toEvent: (input) => input === '?' ? null : input,
  unsupported: (input, name) => ({ class: 'transition-rejection', code: 'unsupported-dom-key', message: `${name} has no use for ${input}.` }),
  ...more,
})

test('a toolbar controller reports the move, then runs the action, and then the host goes on', () => {
  const trace = [], failure = new Error('refused by the application')
  const make = (options, own) => unwrap(createToolbarController({ items: ['a', 'b', 'c'], ...options }, host(own)))
  const toolbar = make({
    defaultHighlightedValue: 'a', onHighlightedValueChange: (id) => trace.push(`highlight:${id}`), onInvoke: (id) => trace.push(`invoke:${id}`),
  }, { complete: (commands) => trace.push(commands.map(({ type }) => type).join('+')) })
  toolbar.handleEvent({ type: 'invoke', id: 'c' })
  toolbar.handleKeyboardInput('invoke')
  assert.deepEqual(trace, ['highlight:c', 'invoke:c', 'focus+invoke', 'invoke:c', 'invoke'])
  let ran = 0
  const failing = make({ onHighlightedValueChange: () => { throw failure }, onInvoke: () => { ran += 1 } })
  assert.throws(() => failing.handleEvent({ type: 'invoke', id: 'b' }), (error) => error === failure)
  assert.equal(ran, 1, 'the action of an accepted event still runs')
})

test('a toolbar controller never runs or reaches a disabled action, and an owner keeps the highlight it holds', () => {
  const run = [], options = { items: ['a', 'b', 'c'], disabledItems: ['b'], onInvoke: (id) => run.push(id) }
  const toolbar = unwrap(createToolbarController({ ...options, defaultHighlightedValue: 'b' }, host()))
  assert.equal(toolbar.handleKeyboardInput('invoke').error.code, 'linear-action-target-unavailable')
  assert.deepEqual(['a', 'b', 'missing'].map((id) => toolbar.available(id)), [true, false, false])
  toolbar.handleKeyboardInput('next')
  assert.equal(toolbar.getSnapshot().state.cursor.current, 'c', 'the arrows go on from an action that became disabled')
  assert.equal(toolbar.handleKeyboardInput('?').error.message, 'toolbar has no use for ?.')
  assert.equal(toolbar.syncControlledValues({ highlightedValue: 'a' }).error.code, 'controlled-shape-mismatch')
  const closed = unwrap(createToolbarController({ ...options, disabled: true }, host()))
  assert.equal(closed.available('a'), false)
  assert.equal(closed.handleKeyboardInput('?').error.code, 'interaction-disabled')

  const moves = []
  const owned = unwrap(createToolbarController({ ...options, highlightedValue: 'a', onHighlightedValueChange: (id) => moves.push(id) }, host()))
  owned.handleKeyboardInput('next')
  assert.deepEqual([moves, owned.getSnapshot().state.cursor.current], [['c'], 'a'])
  assert.equal(owned.syncControlledValues({}).error.details.field, 'highlightedValue')
  const { revision } = owned.getSnapshot()
  assert.equal(owned.syncControlledValues({ highlightedValue: 'a' }).value.revision, revision, 'the same answer is no change')
  assert.equal(owned.syncControlledValues({ highlightedValue: null }).value.state.cursor.current, null)
  assert.deepEqual(run, [])
})

test('toolbar facade exposes cursor-only focus and invocation', () => {
  const domain = createSequence(['bold', 'italic'])
  const state = createToolbarState(domain, { current: 'bold' })
  const moved = unwrap(applyToolbarEvent(domain, state, 'next'))
  assert.equal(moved.state.cursor.current, 'italic')
  assert.deepEqual(moved.commands, [{ type: 'focus', id: 'italic' }])
  const invoked = unwrap(applyToolbarEvent(domain, moved.state, 'invoke'))
  assert.deepEqual(invoked.commands, [{ type: 'invoke', id: 'italic' }])
  assert.equal('selection' in invoked.state, false)
})

function observe(result) {
  return result.ok
    ? {
        ok: true,
        current: result.value.state.cursor.current,
        commands: result.value.commands,
      }
    : { ok: false, errorClass: result.error.class, errorCode: result.error.code }
}

function observeReference(result) {
  return result.ok
    ? {
        ok: true,
        current: result.value.state.cursor.current,
        commands: result.value.commands,
      }
    : { ok: false, errorClass: result.errorClass, errorCode: result.errorCode }
}

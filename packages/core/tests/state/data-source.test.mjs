import assert from 'node:assert/strict'
import test from 'node:test'

import { applyDataSourceEvent, createDataSourceState, getContentView } from '../../.verification-dist/data-source.js'
import { unwrap } from '../support.mjs'

const apply = (state, event) => unwrap(applyDataSourceEvent(state, event))
const kinds = (commands) => commands.map((command) => `${command.type} ${command.requestID}`)

test('a value stays while another one is awaited, after a failure and after a cancellation', () => {
  let { state, commands } = apply(createDataSourceState(), { type: 'request', query: 'a' })
  assert.deepEqual(kinds(commands), ['read 1'])
  assert.deepEqual(state.snapshot, { status: 'pending', query: 'a' })
  state = apply(state, { type: 'receive', requestID: 1, result: ['A'] }).state
  const data = { query: 'a', result: ['A'] }
  assert.deepEqual(state.snapshot, { status: 'ready', query: 'a', data })

  const pending = apply(state, { type: 'request', query: 'b' }).state
  assert.deepEqual(pending.snapshot, { status: 'pending', query: 'b', data })
  assert.deepEqual(apply(pending, { type: 'fail', requestID: 2, error: 'offline' }).state.snapshot, { status: 'failed', query: 'b', data, error: 'offline' })
  const canceled = apply(pending, { type: 'cancel' })
  assert.deepEqual(kinds(canceled.commands), ['abort 2'])
  assert.deepEqual(canceled.state.snapshot, { status: 'ready', query: 'a', data })
})

test('a later request takes the place of the awaited one, whose answer is refused', () => {
  const first = apply(createDataSourceState(), { type: 'request', query: 'a' }).state
  const { state, commands } = apply(first, { type: 'request', query: 'b' })
  assert.deepEqual(kinds(commands), ['abort 1', 'read 2'])
  assert.equal(applyDataSourceEvent(state, { type: 'receive', requestID: 1, result: 'A' }).error.code, 'stale-data-request')
  assert.equal(applyDataSourceEvent(state, { type: 'fail', requestID: 1, error: 'late' }).error.code, 'stale-data-request')
  const settled = apply(state, { type: 'receive', requestID: 2, result: 'B' }).state
  assert.equal(applyDataSourceEvent(settled, { type: 'receive', requestID: 2, result: 'again' }).error.code, 'stale-data-request')
})

test('what the caller gave stays theirs to change', () => {
  const initial = { query: { page: 1 }, result: { items: ['a'] } }
  createDataSourceState(initial)
  assert.deepEqual([Object.isFrozen(initial), Object.isFrozen(initial.query), Object.isFrozen(initial.result)], [false, false, false])
})

test('another source starts without the values of the former one', () => {
  const ready = createDataSourceState({ query: 'a', result: 'A' })
  assert.equal(ready.snapshot.status, 'ready')
  const pending = apply(ready, { type: 'request', query: 'b' }).state
  const { state, commands } = apply(pending, { type: 'replace-source' })
  assert.deepEqual([state.snapshot, kinds(commands)], [{ status: 'idle' }, ['abort 1']])
  // A request keeps its own id, so a late answer to the former source stays refused.
  assert.equal(apply(state, { type: 'request', query: 'a' }).state.awaited, 2)
  assert.equal(apply(state, { type: 'cancel' }).state, state)
  assert.equal(applyDataSourceEvent(state, { type: 'reset' }).error.code, 'invalid-data-source-event')
})

for (const [title, state, empty, expected] of [
  ['before the first request', { status: 'idle' }, undefined, [false, null, false]],
  ['during the first load', { status: 'pending' }, undefined, [false, 'loading', true]],
  ['with content', { status: 'ready', data: ['a'] }, undefined, [true, null, false]],
  ['with an empty list', { status: 'ready', data: [] }, undefined, [false, 'empty', false]],
  ['with no data at all', { status: 'ready', data: null }, undefined, [false, 'empty', false]],
  ['with data that says it is empty', { status: 'ready', data: { items: [] } }, true, [false, 'empty', false]],
  ['with a value such as zero', { status: 'ready', data: 0 }, undefined, [true, null, false]],
  ['during a reload', { status: 'pending', data: ['a'] }, undefined, [true, null, true]],
  ['while an empty list is read again', { status: 'pending', data: [] }, undefined, [false, 'empty', true]],
  ['while a value that was read as null is read again', { status: 'pending', data: null, loaded: true }, undefined, [false, 'empty', true]],
  ['while a value is read of which nothing arrived yet', { status: 'pending', data: null, loaded: false }, undefined, [false, 'loading', true]],
  ['after a failed first load', { status: 'failed' }, undefined, [false, 'error', false]],
  ['after a failed reload', { status: 'failed', data: ['a'] }, undefined, [true, 'error', false]],
]) {
  test(`content ${title}`, () => {
    const [hasContent, notice, busy] = expected
    assert.deepEqual(getContentView(state, empty), { hasContent, notice, busy })
  })
}

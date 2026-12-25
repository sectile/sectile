import assert from 'node:assert/strict'
import test from 'node:test'
import {
  applyCollectionWindowEvent,
  canRequestCollectionWindow,
  createCollectionWindowState,
  synchronizeCollectionWindow,
  tryCreateCollectionWindowState,
} from '../../.verification-dist/collection-window.js'

test('WIN-01: collection window emits one generation-bound request at a time', () => {
  const state = createCollectionWindowState({ revision: 3, start: 20, size: 10, total: 100 })
  const requested = applyCollectionWindowEvent(state, {
    type: 'request-window', direction: 'after', anchor: 'item-29',
  }).value
  assert.deepEqual(requested.commands, [{
    type: 'request-window',
    request: { generation: 1, direction: 'after', anchor: 'item-29', revision: 3 },
  }])
  assert.equal(applyCollectionWindowEvent(requested.state, {
    type: 'request-window', direction: 'before', anchor: 'item-20',
  }).value.state, requested.state)
})

test('WIN-02, WIN-03: collection window accepts only newer matching replacements', () => {
  const requested = applyCollectionWindowEvent(
    createCollectionWindowState({ revision: 3, start: 20, size: 10, total: 100 }),
    { type: 'request-window', direction: 'after', anchor: 'item-29' },
  ).value.state
  assert.equal(synchronizeCollectionWindow(requested, {
    revision: 4, requestGeneration: 2, start: 30, size: 10, total: 100,
  }).ok, false)
  const accepted = synchronizeCollectionWindow(requested, {
    revision: 4, requestGeneration: 1, start: 30, size: 10, total: 100,
  }).value
  assert.equal(accepted.pending, null)
  assert.equal(accepted.requestGeneration, 1)
  assert.equal(synchronizeCollectionWindow(accepted, {
    revision: 4, start: 40, size: 10, total: 100,
  }).ok, false)
})

test('WIN-05: pending collection replacement requires its request generation', () => {
  const requested = applyCollectionWindowEvent(
    createCollectionWindowState({ revision: 1, start: 0, size: 2, total: 4 }),
    { type: 'request-window', direction: 'after', anchor: 'b' },
  ).value.state
  const missing = synchronizeCollectionWindow(requested, {
    revision: 2, start: 2, size: 2, total: 4,
  })
  assert.equal(missing.ok, false)
  assert.equal(missing.error.code, 'collection-window-request-generation-required')
})

test('WIN-02, WIN-06: a window that answers no request keeps the pending one and may keep the revision', () => {
  const requested = applyCollectionWindowEvent(
    createCollectionWindowState({ revision: 3, start: 20, size: 10, total: 100 }),
    { type: 'request-window', direction: 'before', anchor: 'item-20' },
  ).value.state
  for (const revision of [3, 7]) {
    const changed = synchronizeCollectionWindow(requested, { revision, requestGeneration: null, start: 20, size: 11, total: 101 }).value
    assert.deepEqual(changed, {
      revision, requestGeneration: 1, start: 20, size: 11, total: 101,
      pending: { generation: 1, direction: 'before', anchor: 'item-20', revision },
    })
    // The answer still finds its request, and an older window does not come through.
    assert.equal(synchronizeCollectionWindow(changed, { revision: revision + 1, requestGeneration: 1, start: 10, size: 21, total: 101 }).value.pending, null)
    assert.equal(synchronizeCollectionWindow(changed, { revision: revision - 1, requestGeneration: null, start: 20, size: 10 }).error.code, 'collection-window-revision-stale')
  }
  assert.equal(synchronizeCollectionWindow(requested, { revision: 3, requestGeneration: 1, start: 10, size: 20 }).error.code, 'collection-window-revision-stale')
})

test('WIN-04: known collection bounds suppress impossible requests', () => {
  for (const start of [0, 1, 5]) {
    for (const [size, total] of [[5, null], [5, start + 5], [5, start + 6], [0, start]]) {
      const state = createCollectionWindowState({ start, size, total })
      for (const [direction, open] of [['before', total === null || start > 0], ['after', total === null || start + size < total]]) {
        assert.equal(canRequestCollectionWindow(state, direction), open)
        const update = applyCollectionWindowEvent(state, { type: 'request-window', direction, anchor: null }).value
        assert.equal(update.commands.length, open ? 1 : 0)
        if (!open) assert.equal(update.state, state)
      }
    }
  }
  assert.equal(applyCollectionWindowEvent(createCollectionWindowState(), {
    type: 'request-window', direction: 'sideways', anchor: null,
  }).error.code, 'collection-window-direction-invalid')
  const first = createCollectionWindowState({ start: 0, size: 10, total: 10 })
  assert.equal(canRequestCollectionWindow(first, 'before'), false)
  assert.equal(canRequestCollectionWindow(first, 'after'), false)
  assert.equal(applyCollectionWindowEvent(first, {
    type: 'request-window', direction: 'after', anchor: 'last',
  }).value.state, first)
  assert.equal(tryCreateCollectionWindowState({ start: 5, size: 6, total: 10 }).ok, false)
  assert.equal(tryCreateCollectionWindowState({
    start: Number.MAX_SAFE_INTEGER, size: 1,
  }).ok, false)
  assert.equal(applyCollectionWindowEvent(createCollectionWindowState(), {
    type: 'request-window', direction: 'after', anchor: '',
  }).ok, false)
})

test('WIN-05: a window keeps its own copy of a pending request', () => {
  const pending = { generation: 1, direction: 'after', anchor: 'b', revision: 2 }
  const state = createCollectionWindowState({ revision: 2, requestGeneration: 1, start: 0, size: 2, pending })
  pending.generation = 9
  pending.anchor = ''
  assert.deepEqual(state.pending, { generation: 1, direction: 'after', anchor: 'b', revision: 2 })
  assert.equal(Object.isFrozen(state.pending), true)
})

test('a request stands on every id that the collection of its owner may hold', () => {
  const anchor = 'long '.repeat(500)
  const asked = applyCollectionWindowEvent(createCollectionWindowState({ size: 1 }), { type: 'request-window', direction: 'after', anchor })
  assert.equal(asked.value.state.pending.anchor, anchor)
  assert.equal(createCollectionWindowState(asked.value.state).pending.anchor, anchor)
})

test('WIN-04: a window that leaves the total out keeps the one that is known', () => {
  const state = createCollectionWindowState({ revision: 1, start: 0, size: 2, total: 4 })
  assert.equal(synchronizeCollectionWindow(state, { revision: 2, start: 2, size: 2 }).value.total, 4)
  assert.equal(synchronizeCollectionWindow(state, { revision: 2, start: 2, size: 2, total: null }).value.total, null)
  assert.equal(synchronizeCollectionWindow(state, { revision: 2, start: 2, size: 2, total: 5 }).value.total, 5)
})

test('a window and an event that cannot be taken are refused as transitions', () => {
  const state = createCollectionWindowState({ revision: 1, start: 0, size: 2, total: 4 })
  const refused = synchronizeCollectionWindow(state, { revision: 2, start: 4, size: 2 })
  assert.deepEqual([refused.error.class, refused.error.code], ['transition-rejection', 'collection-window-total-invalid'])
  for (const event of [{ type: 'other' }, { type: 'other', direction: 'after', anchor: null }]) {
    const { error } = applyCollectionWindowEvent(state, event)
    assert.deepEqual([error.class, error.code], ['transition-rejection', 'invalid-collection-window-event'])
  }
})

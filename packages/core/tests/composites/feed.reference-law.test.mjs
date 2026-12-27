import assert from 'node:assert/strict'
import test from 'node:test'
import { createSequence } from '../../.verification-dist/structures/sequence.js'
import {
  applyFeedEvent,
  createFeedController,
  createFeedState,
  synchronizeFeedWindow,
} from '../../.verification-dist/feed.js'
import {
  applyReferenceFeedEvent,
  synchronizeReferenceFeed,
} from '../../.verification-dist/internal/reference/composites/feed.reference.js'
import { powerset, unwrap } from '../support.mjs'

const observe = (result) => result.ok
  ? { ok: true, value: result.value }
  : { ok: false, errorClass: result.error?.class ?? result.errorClass, errorCode: result.error?.code ?? result.errorCode }

/** Every state of a feed over the ids, with windows at the start, in the middle and at the end of the collection. */
function* feedStates(ids, revision) {
  const items = createSequence(ids)
  for (const current of [null, ...ids]) {
    for (const pending of [null, 'before', 'after']) {
      for (const start of [0, 1, 3]) {
        for (const total of [null, start + ids.length, start + ids.length + 2]) {
          yield { items, state: createFeedState(items, current, revision, pending, { requestGeneration: 4, start, total }) }
        }
      }
    }
  }
}

test('every event of a feed matches an independent reference, also at the known ends', () => {
  let transitions = 0
  const seen = new Set()
  for (const ids of [[], ['a'], ['a', 'b'], ['a', 'b', 'c']]) {
    const events = [
      'next', 'previous', 'request-before', 'request-after',
      ...[3, 4, 5].map((requestGeneration) => ({ type: 'clear-request', requestGeneration })),
      ...['a', 'b', 'c', 'missing'].map((id) => ({ type: 'focus', id })),
    ]
    for (const { items, state } of feedStates(ids, 2)) {
      for (const event of events) {
        const actual = applyFeedEvent(items, state, event)
        assert.deepEqual(observe(actual), observe(applyReferenceFeedEvent(items, state, event)))
        // Hosts compare the state itself to find out whether there is anything to show.
        if (actual.ok && actual.value.commands.length === 0 && event.type !== 'clear-request') assert.equal(actual.value.state, state)
        seen.add(actual.ok ? actual.value.commands[0]?.type ?? 'nothing' : actual.error.code)
        transitions += 1
      }
    }
  }
  assert.equal(transitions, 2_970)
  assert.deepEqual([...seen].sort(), ['collection-window-request-stale', 'feed-target-unavailable', 'focus', 'nothing', 'request-window'])
})

test('a feed refuses an event that it does not know, and moves nothing', () => {
  const items = createSequence(['a', 'b'])
  for (const event of ['first', 'nxt', undefined, 1, { type: 'other', id: 'b' }, {}]) {
    const { error } = applyFeedEvent(items, createFeedState(items, 'a'), event)
    assert.deepEqual([error.class, error.code], ['transition-rejection', 'invalid-feed-event'], JSON.stringify(event))
  }
})

test('every other window of a feed matches an independent reference', () => {
  let windows = 0
  const seen = new Set()
  const previousIDs = ['a', 'b', 'c']
  const changes = [...powerset(['a', 'b', 'c', 'd'])]
  for (const { items, state } of feedStates(previousIDs, 2)) {
    for (const ids of changes) {
      for (const revision of [1, 2, 3]) {
        for (const requestGeneration of [undefined, null, 3, 4]) {
          for (const place of [{}, { start: 0 }, { start: 2 }, { start: 2, total: 4 }, { total: null }, { start: 1, total: null }]) {
            for (const current of [undefined, null, 'b']) {
              const window = { revision, requestGeneration, ...place, current }
              const actual = synchronizeFeedWindow(createSequence(ids), state, { ...window, previousItems: items })
              const expected = synchronizeReferenceFeed(previousIDs, ids, state, window)
              if (actual.ok !== expected.ok || !actual.ok || actual.value !== state) {
                assert.deepEqual(observe(actual), observe(expected), JSON.stringify({ state, ids, window }))
              } else assert.deepEqual(state, expected.value)
              seen.add(actual.ok ? 'window' : actual.error.code)
              windows += 1
            }
          }
        }
      }
    }
  }
  assert.equal(windows, 373_248)
  assert.deepEqual([...seen].sort(), [
    'collection-window-request-generation-required', 'collection-window-request-stale', 'collection-window-revision-stale',
    'collection-window-total-invalid', 'feed-cursor-outside-window', 'feed-start-required', 'window',
  ])
})

test('feed replacement distinguishes explicit null from omitted and undefined cursors', () => {
  const items = createSequence([0, '0', 'last'])
  for (const previous of [null, 0, '0', 'last']) {
    const state = createFeedState(items, previous, 1)
    for (const replacement of [{}, { current: undefined }, { current: null }, { current: 0 }, { current: '0' }]) {
      const next = unwrap(synchronizeFeedWindow(items, state, { revision: 2, ...replacement }))
      const expected = replacement.current === undefined ? previous ?? 0 : replacement.current
      assert.equal(next.cursor.current, expected)
      assert.equal(next.revision, 2)
      assert.equal(next.size, items.size)
      assert.equal(state.cursor.current, previous)
      assert.equal(state.revision, 1)
    }
    assert.equal(synchronizeFeedWindow(items, state, { revision: 2, current: 'missing' }).error.code, 'feed-cursor-outside-window')
  }
})

test('feed accepts an explicit empty replacement and navigates from a cleared cursor', () => {
  const items = createSequence(['a', 'b'])
  const state = createFeedState(items, 'b', 1)
  const cleared = unwrap(synchronizeFeedWindow(items, state, { revision: 2, current: null }))
  assert.equal(cleared.cursor.current, null)
  for (const [event, id] of [['next', 'a'], ['previous', 'b']]) {
    const next = unwrap(applyFeedEvent(items, cleared, event))
    assert.equal(next.state.cursor.current, id)
    assert.deepEqual(next.commands, [{ type: 'focus', id }])
  }
  const emptyItems = createSequence([])
  const empty = unwrap(synchronizeFeedWindow(emptyItems, state, { revision: 2, current: null, start: 0, total: 0 }))
  assert.equal(empty.cursor.current, null)
  assert.equal(empty.size, 0)
  assert.equal(empty.total, 0)
  assert.equal(unwrap(applyFeedEvent(emptyItems, empty, 'next')).state, empty)
  assert.equal(unwrap(synchronizeFeedWindow(items, empty, { revision: 3, total: null })).cursor.current, 'a')
  assert.equal(unwrap(synchronizeFeedWindow(emptyItems, state, { revision: 2 })).cursor.current, null)
})

test('explicit null keeps Feed generation, revision, range and total validation intact', () => {
  const items = createSequence(['a', 'b'])
  const initial = createFeedState(items, 'b', 1, null, { total: 4 })
  const pending = unwrap(applyFeedEvent(items, initial, 'request-after')).state
  const before = structuredClone(pending)
  const valid = { revision: 2, requestGeneration: 1, current: null, start: 0, total: 4 }
  for (const [change, code] of [
    [{ revision: 1 }, 'collection-window-revision-stale'],
    [{ requestGeneration: undefined }, 'collection-window-request-generation-required'],
    [{ requestGeneration: 2 }, 'collection-window-request-stale'],
    [{ start: undefined }, 'feed-start-required'],
    [{ start: -1 }, 'collection-window-start-invalid'],
    [{ start: Number.MAX_SAFE_INTEGER, total: null }, 'collection-window-range-invalid'],
    [{ total: 1 }, 'collection-window-total-invalid'],
  ]) {
    const result = synchronizeFeedWindow(items, pending, { ...valid, ...change })
    assert.equal(result.ok, false)
    assert.equal(result.error.code, code)
    assert.deepEqual(pending, before)
  }
  const empty = unwrap(synchronizeFeedWindow(createSequence([]), pending, { ...valid, total: 0 }))
  assert.equal(empty.cursor.current, null)
  assert.equal(empty.pending, null)
  assert.equal(empty.requestGeneration, 1)
  assert.equal(empty.revision, 2)
})

function createFeed(options) {
  const requests = [], highlights = []
  const controller = unwrap(createFeedController({
    items: ['b', 'c', 'd'],
    onRequestWindow: (request) => { requests.push(request) },
    onHighlightedValueChange: (id) => { highlights.push(id) },
    ...options,
  }, {
    toEvent: (key) => ({ down: 'next', up: 'previous' })[key] ?? null,
    toEffect: (command) => command,
    unsupported: (_key, name) => ({ class: 'transition-rejection', code: 'unsupported-key', message: name }),
  }))
  return { controller, requests, highlights, state: () => controller.getSnapshot().state }
}

test('a feed asks from the edge of its window, wherever the person is', () => {
  const { controller, requests, state } = createFeed({ defaultHighlightedValue: 'c', start: 1, total: 6 })
  assert.equal(controller.canRequest('before'), true)
  controller.handleEvent('request-before')
  assert.deepEqual(requests, [{ direction: 'before', anchor: 'b', revision: 0, requestGeneration: 1 }])
  assert.equal(Object.isFrozen(requests[0]), true)
  assert.equal(controller.canRequest('before'), false, 'one request at a time')
  unwrap(controller.syncWindow({ items: ['a', 'b', 'c', 'd'], revision: 1, requestGeneration: 1, start: 0 }))
  assert.equal(state().cursor.current, 'c')
  assert.equal(controller.canRequest('before'), false, 'nothing stands before the first item')
  controller.handleEvent('request-before')
  controller.handleEvent('request-after')
  assert.deepEqual(requests.slice(1), [{ direction: 'after', anchor: 'd', revision: 1, requestGeneration: 2 }])
})

test('a feed that takes over from another one numbers its requests after it', () => {
  const { controller, requests, state } = createFeed({ requestGeneration: 4, revision: 2 })
  controller.handleEvent('request-after')
  assert.deepEqual(requests, [{ direction: 'after', anchor: 'd', revision: 2, requestGeneration: 5 }])
  assert.equal(controller.syncWindow({ items: ['b', 'c', 'd', 'x'], revision: 3, requestGeneration: 4 }).ok, false, 'an answer to the feed before')
  unwrap(controller.syncWindow({ items: ['b', 'c', 'd', 'e'], revision: 3, requestGeneration: 5 }))
  assert.deepEqual([state().pending, controller.items.ids], [null, ['b', 'c', 'd', 'e']])
  for (const requestGeneration of [-1, 1.5, Number.NaN]) {
    assert.equal(createFeedController({ items: ['b'], requestGeneration }, {}).ok, false)
  }
})

test('an item that the application adds leaves the request of a feed open', () => {
  const { controller, state } = createFeed({})
  controller.handleEvent('request-after')
  for (const [items, revision] of [[['live', 'b', 'c', 'd'], 1], [['live', 'b', 'c'], 1]]) {
    unwrap(controller.syncWindow({ items, revision, requestGeneration: null }))
    assert.deepEqual([state().pending, state().requestGeneration, state().revision], ['after', 1, 1])
  }
  unwrap(controller.syncWindow({ items: ['live', 'b', 'c', 'e'], revision: 2, requestGeneration: 1 }))
  assert.equal(state().pending, null)
})

test('a failure ends its own request, also one that comes too late or while the feed is disabled', () => {
  const { controller, state } = createFeed({})
  controller.handleEvent('request-after')
  assert.equal(controller.handleEvent({ type: 'clear-request', requestGeneration: 1 }).ok, true)
  controller.handleEvent('request-before')
  assert.equal(controller.handleEvent({ type: 'clear-request', requestGeneration: 1 }).error.code, 'collection-window-request-stale')
  assert.equal(state().pending, 'before')
  unwrap(controller.configure({ disabled: true }))
  assert.equal(controller.handleEvent('next').error.code, 'interaction-disabled')
  assert.equal(controller.handleKeyboardInput('down').error.code, 'interaction-disabled')
  assert.equal(controller.handleEvent({ type: 'clear-request', requestGeneration: 2 }).ok, true)
  assert.deepEqual([state().pending, controller.canRequest('before'), controller.available('b')], [null, false, false])
})

test('a person whose item leaves the window goes to the nearest one that is left', () => {
  for (const [current, items, expected] of [
    ['d', ['a', 'b', 'c'], 'c'], ['b', ['c', 'd', 'e'], 'c'], ['c', ['b', 'd'], 'd'], ['c', ['x'], 'x'], ['c', [], null],
  ]) {
    const { controller, highlights, state } = createFeed({ defaultHighlightedValue: current })
    unwrap(controller.syncWindow({ items, revision: 1 }))
    assert.equal(state().cursor.current, expected)
    assert.deepEqual(highlights, [], 'the window came from the application')
    assert.deepEqual(controller.items.ids, items)
  }
})

test('an owner that agrees to every move gets the same feed as no owner, and is asked before each', () => {
  const windows = [['b', 'c', 'd'], ['a', 'b', 'c', 'd'], ['c', 'd', 'e'], ['d', 'b'], ['x'], []]
  let moves = 0
  for (let seed = 1; seed <= 60; seed += 1) {
    let state = seed * 7919, revision = 0, held = [undefined, null, 'c'][seed % 3] ?? null
    const next = (limit) => { state = (Math.imul(state, 1103515245) + 12345) >>> 0; return Math.floor((state / 2 ** 32) * limit) }
    const free = createFeed({ defaultHighlightedValue: held })
    const owned = createFeed({ highlightedValue: held, onHighlightedValueChange: (id) => { held = id } })
    const answer = () => {
      const { revision: known, start, total } = owned.state()
      unwrap(owned.controller.syncWindow({ items: owned.controller.items.ids, revision: known, requestGeneration: null, start, total, highlightedValue: held }))
    }
    for (let step = 0; step < 40; step += 1) {
      const where = JSON.stringify({ seed, step }), before = owned.state().cursor.current
      if (next(5) === 0) {
        const pending = free.state().pending !== null && next(2) === 0 ? free.state().requestGeneration : null
        const window = { items: windows[next(windows.length)], revision: revision += 1, requestGeneration: pending }
        // Items that come to a feed without a place give it one, unless the application says that there is none.
        unwrap(free.controller.syncWindow({ ...window, ...(held === null ? { highlightedValue: null } : {}) }))
        unwrap(owned.controller.syncWindow({ ...window, highlightedValue: held }))
        assert.equal(held, owned.state().cursor.current, where)
      } else {
        const event = ['next', 'previous', 'request-before', 'request-after', { type: 'focus', id: 'c' }][next(5)]
        assert.equal(owned.controller.handleEvent(event).ok, free.controller.handleEvent(event).ok, where)
        assert.equal(owned.state().cursor.current, before, 'a move waits for its owner')
        moves += held === before ? 0 : 1
        answer()
      }
      assert.deepEqual(owned.state(), free.state(), where)
      assert.deepEqual([owned.controller.items.ids, owned.requests], [free.controller.items.ids, free.requests], where)
    }
  }
  assert.ok(moves > 500, `${moves} moves`)
})

test('an owner may keep the person where they are, or send them elsewhere', () => {
  const { controller, highlights, state } = createFeed({ highlightedValue: 'b' })
  const give = (highlightedValue, more = {}) => controller.syncWindow({ items: ['b', 'c', 'd'], revision: 0, requestGeneration: null, highlightedValue, ...more })
  // The host moves the focus once the owner has agreed, so it hears of the move at once.
  const moved = controller.handleEvent('next'), before = controller.getSnapshot()
  assert.deepEqual([moved.commands, before.state.cursor.current, highlights], [[{ type: 'focus', id: 'c' }], 'b', ['c']])
  assert.equal(unwrap(give('b')), before); assert.equal(controller.getSnapshot(), before)
  unwrap(give('d')); assert.deepEqual([state().cursor.current, highlights], ['d', ['c']])
  unwrap(give(null)); assert.deepEqual([state().cursor.current, highlights], [null, ['c']])
  unwrap(give('d')); unwrap(controller.configure({ disabled: true })); unwrap(controller.configure({ disabled: false })); assert.equal(state().cursor.current, 'd')
  assert.equal(controller.syncWindow({ items: ['b'], revision: 1 }).error.code, 'controlled-shape-mismatch')
  assert.equal(give('gone').error.code, 'feed-cursor-outside-window')
  unwrap(give('d', { items: ['a', 'b'], revision: 1 })); assert.deepEqual([state().cursor.current, highlights], ['b', ['c', 'b']])
})

test('a window that changes nothing makes no revision, and one that is refused leaves everything', () => {
  const { controller } = createFeed({ total: 3 })
  const before = controller.getSnapshot()
  assert.equal(unwrap(controller.syncWindow({ items: ['b', 'c', 'd'], revision: 0, requestGeneration: null, start: 0 })), before)
  for (const window of [
    { items: ['b', 'b'], revision: 1, start: 0 }, { items: ['b'], revision: 1 }, { items: ['b', 'c', 'd', 'e'], revision: 1, start: 0 },
  ]) {
    assert.equal(controller.syncWindow(window).ok, false)
    assert.equal(controller.getSnapshot(), before)
    assert.deepEqual(controller.items.ids, ['b', 'c', 'd'])
  }
  const reordered = unwrap(controller.syncWindow({ items: ['d', 'c', 'b'], revision: 0, requestGeneration: null, start: 0 }))
  assert.notEqual(reordered, before)
  assert.deepEqual(controller.items.ids, ['d', 'c', 'b'])
})

import assert from 'node:assert/strict'
import test from 'node:test'
import { unwrap } from '@sectile/core/result'
import { createFeed, tryCreateFeed } from '../.verification-dist/feed.js'

const current = (feed) => feed.getSnapshot().state.cursor.current

test('the keys of a terminal move through a feed and ask for more items', () => {
  const requests = [], highlights = []
  const feed = createFeed({
    items: ['a', 'b'], onRequestWindow: (request) => requests.push(request), onHighlightedValueChange: (id) => highlights.push(id),
  })
  assert.equal(feed.handleKeyboardInput({ key: 'down' }), true)
  assert.equal(feed.handleKeyboardInput({ key: 'page-up' }), true)
  assert.equal(feed.handleKeyboardInput({ key: 'down', altKey: true }), false)
  assert.equal(feed.handleKeyboardInput({ key: 'enter' }), false)
  assert.deepEqual(highlights, ['b', 'a'])
  assert.equal(feed.handleKeyboardInput({ key: 'load-after' }), true)
  assert.deepEqual(requests, [{ direction: 'after', anchor: 'b', revision: 0, requestGeneration: 1 }])
  assert.equal(feed.canRequest('before'), false, 'an answer is still open')
})

test('a feed keeps the person near their item when the application replaces the items', () => {
  let updates = 0
  const feed = createFeed({ items: ['a', 'b', 'c'], revision: 1, defaultHighlightedValue: 'b', onUpdate: () => { updates += 1 } })
  unwrap(feed.syncWindow({ items: ['a', 'c'], revision: 2 }))
  assert.equal(current(feed), 'c')
  unwrap(feed.syncWindow({ items: ['c', 'd'], revision: 3, highlightedValue: 'd' }))
  assert.equal(current(feed), 'd')
  assert.equal(updates, 2)
  unwrap(feed.syncWindow({ items: ['c', 'd'], revision: 3, requestGeneration: null }))
  assert.equal(updates, 2, 'a window that changes nothing is no update')
})

test('an answer names its request, and a change of the application says that it answers none', () => {
  const requests = []
  const feed = createFeed({ items: ['a', 'b'], revision: 1, total: 4, onRequestWindow: (request) => requests.push(request) })
  feed.handleEvent('request-after')
  const [{ requestGeneration }] = requests
  assert.equal(feed.syncWindow({ items: ['b', 'c'], revision: 2 }).error.code, 'feed-start-required')
  assert.equal(feed.syncWindow({ items: ['b', 'c'], revision: 2, start: 1 }).error.code, 'collection-window-request-generation-required')
  unwrap(feed.syncWindow({ items: ['b'], revision: 2, start: 1, total: 3, requestGeneration: null }))
  assert.equal(feed.getSnapshot().state.pending, 'after')
  unwrap(feed.syncWindow({ items: ['b', 'c'], revision: 3, start: 1, requestGeneration }))
  assert.equal(feed.getSnapshot().state.pending, null)
  assert.deepEqual([feed.canRequest('before'), feed.canRequest('after')], [true, false], 'the window ends at the known total')
})

test('a request that failed is taken back also while the feed is disabled', () => {
  const requests = []
  const feed = createFeed({ items: ['a'], onRequestWindow: (request) => requests.push(request) })
  feed.handleEvent('request-after')
  unwrap(feed.configure({ disabled: true }))
  assert.equal(feed.handleKeyboardInput({ key: 'load-after' }), false)
  assert.equal(feed.handleEvent({ type: 'clear-request', requestGeneration: requests[0].requestGeneration }), true)
  assert.equal(feed.getSnapshot().state.pending, null)
  assert.equal(feed.canRequest('after'), false)
  unwrap(feed.configure({}))
  assert.equal(feed.canRequest('after'), true)
})

test('an application may answer at once, and a callback that fails does not hide the new state', () => {
  const seen = [], failure = new Error('no')
  const feed = createFeed({
    items: ['a'],
    onRequestWindow: ({ revision, requestGeneration }) => {
      unwrap(feed.syncWindow({ items: ['a', 'b'], revision: revision + 1, requestGeneration }))
    },
    onHighlightedValueChange: () => { throw failure },
    onUpdate: () => seen.push(current(feed)),
  })
  feed.handleEvent('request-after')
  assert.deepEqual(seen, ['a'], 'the answer and its request are one update')
  assert.throws(() => feed.handleKeyboardInput({ key: 'down' }), (error) => error === failure)
  assert.deepEqual(seen, ['a', 'b'])
})

test('a feed refuses items that are given twice', () => {
  assert.equal(tryCreateFeed({ items: ['a', 'a'] }).ok, false)
})

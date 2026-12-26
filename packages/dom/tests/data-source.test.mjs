import assert from 'node:assert/strict'
import test from 'node:test'
import { setImmediate } from 'node:timers/promises'
import { createDataSource, createPagedSource, isRetryableError, startAsyncWork } from '../.verification-dist/data-source.js'

/** A source whose answers a test gives, by the order they were asked for. */
function answered() {
  const reads = []
  return {
    reads,
    read: (query, { signal }) => new Promise((resolve, reject) => { reads.push({ query, signal, resolve, reject }) }),
  }
}

test('DOM data source: only the latest request is shown, and the former value stays until it answers', async () => {
  const source = answered()
  const shown = []
  const data = createDataSource(source, {
    initial: { query: '', result: ['initial'] }, key: (query) => query, onChange: (snapshot) => shown.push(snapshot.status),
  })
  const first = data.request('a')
  assert.equal(first, data.request('a'), 'the same query joins the awaited request')
  const latest = data.request('b')
  assert.equal(source.reads[0].signal.aborted, true)
  assert.equal(source.reads.length, 2)
  assert.deepEqual(data.getSnapshot(), { status: 'pending', query: 'b', data: { query: '', result: ['initial'] } })
  source.reads[1].resolve([])
  assert.deepEqual(await latest, { status: 'succeeded', result: [] })
  source.reads[0].resolve(['late'])
  assert.equal((await first).status, 'canceled')
  assert.deepEqual(data.getSnapshot().data, { query: 'b', result: [] })
  assert.deepEqual(shown, ['pending', 'pending', 'ready'])
})

test('DOM data source: whoever hears the abort can ask for something else, which then wins', async () => {
  const reads = []
  let latest
  const data = createDataSource({
    read(query, { signal }) {
      reads.push(query)
      if (query === 'first') signal.addEventListener('abort', () => { latest = data.request('latest') }, { once: true })
      return query
    },
  })
  const first = data.request('first')
  const replaced = data.request('replaced')
  assert.deepEqual(reads, ['first', 'latest'])
  assert.deepEqual([(await first).status, (await replaced).status], ['canceled', 'canceled'])
  assert.deepEqual(await latest, { status: 'succeeded', result: 'latest' })
})

test('DOM data source: a retry asks for the query that failed, and another source drops the values', async () => {
  const error = new Error('offline')
  let attempts = 0
  const data = createDataSource({ read: () => { attempts += 1; if (attempts === 1) throw error; return attempts } })
  assert.equal(await data.retry(), undefined, 'nothing failed yet')
  assert.deepEqual(await data.request('a'), { status: 'failed', error })
  assert.deepEqual(data.getSnapshot(), { status: 'failed', query: 'a', error })
  assert.deepEqual(await data.retry(), { status: 'succeeded', result: 2 })
  const pending = data.request('b')
  data.replaceSource({ read: () => 'other' })
  assert.deepEqual(data.getSnapshot(), { status: 'idle' })
  assert.equal((await pending).status, 'canceled')
  assert.deepEqual(await data.request('a'), { status: 'succeeded', result: 'other' })
})

test('DOM data source: a canceled request goes back to the last value, and an ended source reads nothing', async () => {
  const source = answered()
  const data = createDataSource(source, { initial: { query: 'a', result: 'A' } })
  const pending = data.request('b')
  data.cancel()
  assert.deepEqual([(await pending).status, source.reads[0].signal.aborted], ['canceled', true])
  assert.equal(data.getSnapshot().status, 'ready')
  const last = data.request('c')
  data.disconnect()
  assert.equal((await last).status, 'canceled')
  assert.equal((await data.request('d')).status, 'canceled')
  assert.equal(source.reads.length, 2)
})

test('DOM data source: a key that throws fails the request without touching an awaited one', async () => {
  const source = answered()
  const error = new Error('no key')
  const data = createDataSource(source, { key: (query) => { if (query === 'bad') throw error; return query } })
  assert.deepEqual(await data.request('bad'), { status: 'failed', error })
  assert.deepEqual(data.getSnapshot(), { status: 'failed', query: 'bad', error })
  const pending = data.request('good')
  assert.equal((await data.request('bad')).status, 'failed')
  assert.equal(data.getSnapshot().query, 'good')
  source.reads[0].resolve(1)
  assert.equal((await pending).status, 'succeeded')
})

test('DOM data source: a request out of time aborts and fails, and leaves no timer', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const source = answered()
  const data = createDataSource(source, { timeoutMs: 50 })
  const slow = data.request('a')
  t.mock.timers.tick(50)
  const outcome = await slow
  assert.deepEqual([outcome.status, outcome.error.name, source.reads[0].signal.aborted], ['failed', 'TimeoutError', true])
  const quick = data.request('a')
  source.reads[1].resolve('A')
  assert.equal((await quick).status, 'succeeded')
  t.mock.timers.tick(100)
  assert.equal(data.getSnapshot().status, 'ready')
  assert.throws(() => createDataSource(source, { timeoutMs: 0 }), TypeError)
})

test('DOM async work: a throw, a rejection and a cancellation are outcomes', async () => {
  assert.deepEqual(await startAsyncWork({ work: () => { throw 'now' }, input: 1 }).outcome, { status: 'failed', error: 'now' })
  assert.deepEqual(await startAsyncWork({ work: () => Promise.reject('later'), input: 1 }).outcome, { status: 'failed', error: 'later' })
  const run = startAsyncWork({ work: () => new Promise(() => {}), input: 1 })
  run.cancel('enough')
  assert.deepEqual(await run.outcome, { status: 'canceled', reason: 'enough' })
  assert.deepEqual([isRetryableError(new Error('x')), isRetryableError({ retryable: false }), isRetryableError(undefined)], [true, false, true])
})

/** Ten letters read by cursor, three at a time unless asked otherwise. */
const letters = (list = 'abcdefghij') => {
  const reads = []
  return {
    reads,
    read({ page, cursor, itemsPerPage, query }) {
      reads.push([page, cursor])
      const items = [...list].filter((letter) => !query?.includes(letter))
      const start = cursor === null ? 0 : items.indexOf(cursor)
      const next = items[start + itemsPerPage]
      return { items: items.slice(start, start + itemsPerPage), nextCursor: next ?? null }
    },
  }
}
const shownBy = (paged) => {
  const { content, pagination } = paged.getSnapshot()
  return [content.data?.result.items.join(''), pagination]
}

test('DOM paged source: it walks a list by cursor and hands the pager what it needs', async () => {
  const source = letters()
  const paged = createPagedSource(source, { query: '', itemsPerPage: 3 })
  assert.equal(paged.getSnapshot().content.status, 'idle')
  await paged.load()
  assert.deepEqual(shownBy(paged), ['abc', { itemsPerPage: 3, total: null, firstPage: 1, pageCount: 2, ended: false }])
  assert.equal(paged.goToPage(3), false, 'no cursor leads there yet')
  assert.equal(paged.goToPage(2), true)
  // The pager moves at once; the former page stays until the next one is here.
  assert.deepEqual([paged.getSnapshot().request, paged.getSnapshot().content.status, shownBy(paged)[0]], [{ page: 2, itemsPerPage: 3, cursor: 'd' }, 'pending', 'abc'])
  await setImmediate()
  paged.goToPage(3); await setImmediate()
  paged.goToPage(4); await setImmediate()
  // Every page before the last one was full, so its end counts the list.
  assert.deepEqual(shownBy(paged), ['j', { itemsPerPage: 3, total: 10, firstPage: 1, pageCount: 4, ended: true }])
  paged.goToPage(2); await setImmediate()
  assert.equal(shownBy(paged)[0], 'def')
  assert.deepEqual(source.reads, [[1, null], [2, 'd'], [3, 'g'], [4, 'j'], [2, 'd']])
})

test('DOM paged source: another query, page size or source starts over', async () => {
  const paged = createPagedSource(letters(), { query: '', itemsPerPage: 3 })
  await paged.load()
  paged.goToPage(2); await setImmediate()
  paged.setQuery('ab'); await setImmediate()
  assert.deepEqual([paged.getSnapshot().request.page, shownBy(paged)[0]], [1, 'cde'])
  paged.goToPage(2); await setImmediate()
  paged.setItemsPerPage(5); await setImmediate()
  assert.deepEqual([paged.getSnapshot().request.page, shownBy(paged)[0]], [1, 'cdefg'])
  paged.replaceSource(letters('xyz'))
  assert.equal(paged.getSnapshot().content.status, 'idle')
  await paged.load()
  assert.equal(shownBy(paged)[0], 'xyz')
  const both = letters('vwxyz')
  assert.equal(paged.replaceSource(both, { query: 'v', itemsPerPage: 2 }), true)
  await paged.load()
  assert.deepEqual([shownBy(paged)[0], both.reads.length], ['wx', 1])
  assert.equal(paged.setQuery('w', { itemsPerPage: 3 }), true); await setImmediate()
  assert.deepEqual([shownBy(paged)[0], both.reads.length], ['vxy', 2], 'one read for a query and a page size')
  assert.equal(paged.setQuery('', { itemsPerPage: 0 }), false); await setImmediate()
  assert.equal(shownBy(paged)[0], 'vwx', 'a page size that is none does not hold the query back')
})

test('DOM paged source: a page past the end is not shown, and the last page that remains is read instead', async () => {
  const shown = []
  let total = 41
  const paged = createPagedSource({
    read: ({ page, itemsPerPage }) => ({ items: Array.from({ length: Math.max(0, Math.min(itemsPerPage, total - (page - 1) * itemsPerPage)) }, (_, index) => (page - 1) * itemsPerPage + index), total }),
  }, { query: undefined, onChange: ({ content, request }) => shown.push(`${content.status} ${request.page} ${content.data?.result.items.length ?? '-'}`) })
  await paged.load()
  total = 23
  paged.goToPage(5); await setImmediate()
  assert.deepEqual(paged.getSnapshot().pagination, { itemsPerPage: 10, total: 23, firstPage: 1, pageCount: 3, ended: true })
  assert.deepEqual(shown, ['pending 1 -', 'ready 1 10', 'pending 5 10', 'pending 3 10', 'ready 3 3'])
})

test('DOM paged source: a request that went on to another page is one for that page', async () => {
  const source = answered()
  const paged = createPagedSource(source, { query: undefined, page: 5 })
  const first = paged.load()
  source.reads[0].resolve({ items: [], total: 23 }); await setImmediate()
  assert.equal(source.reads[1].query.page, 3)
  assert.equal(paged.load(), first, 'it joins the page that is awaited now')
  assert.equal(source.reads.length, 2)
  source.reads[1].resolve({ items: [21, 22, 23], total: 23 })
  assert.equal((await first).status, 'succeeded')
})

test('DOM data source: a reload never joins a read that began before it', async () => {
  const source = answered()
  const data = createDataSource(source, { key: (query) => query })
  assert.equal(await data.reload(), undefined, 'nothing was asked for yet')
  const first = data.request('a')
  const again = data.reload()
  assert.equal(source.reads[0].signal.aborted, true)
  assert.equal((await first).status, 'canceled')
  source.reads[0].resolve('before the change'); source.reads[1].resolve('after it')
  assert.deepEqual(await again, { status: 'succeeded', result: 'after it' })
  void data.reload()
  assert.deepEqual([data.getSnapshot().status, data.getSnapshot().data.result, source.reads[2].query], ['pending', 'after it', 'a'])

  const pages = answered()
  const paged = createPagedSource(pages, { query: '' })
  void paged.load(); void paged.load()
  assert.equal(pages.reads.length, 1)
  void paged.reload()
  assert.deepEqual([pages.reads.length, pages.reads[0].signal.aborted], [2, true])
})

test('DOM paged source: a move before the first load only says where the list begins', async () => {
  const source = answered(), told = []
  const paged = createPagedSource(source, { query: 'a', itemsPerPage: 3, onChange: ({ content, query, request }) => told.push([content.status, query, request.page, request.itemsPerPage]) })
  assert.equal(paged.setItemsPerPage(5), true)
  paged.setQuery('b')
  paged.replaceSource(source, { query: 'c' })
  assert.deepEqual([source.reads.length, told], [0, [['idle', 'a', 1, 5], ['idle', 'b', 1, 5], ['idle', 'c', 1, 5]]])
  void paged.load()
  assert.deepEqual([source.reads[0].query.query, source.reads[0].query.itemsPerPage, told.at(-1)[0]], ['c', 5, 'pending'])
  paged.setItemsPerPage(4)
  assert.equal(source.reads.length, 2, 'from then on a move reads')
})

test('DOM paged source: a canceled change of the query is taken back, also after another source brought its own', async () => {
  const source = answered()
  const paged = createPagedSource(source, { query: 'open' })
  void paged.load(); source.reads[0].resolve({ items: ['a'] }); await setImmediate()
  paged.setQuery('closed')
  assert.equal(paged.getSnapshot().query, 'closed')
  paged.cancel()
  assert.deepEqual([paged.getSnapshot().query, paged.getSnapshot().content.status], ['open', 'ready'])
  paged.replaceSource(source, { query: 'closed' })
  void paged.load()
  paged.cancel()
  assert.equal(paged.getSnapshot().query, 'closed', 'the other source was never asked for the former query')
})

test('DOM paged source: a canceled first request is asked again for the same page of the same query', () => {
  const source = answered()
  const paged = createPagedSource(source, { query: 'A', page: 3, cursor: 'cursor of A' })
  paged.setQuery('B')
  for (const _ of [1, 2]) { void paged.load(); paged.cancel() }
  assert.deepEqual(source.reads.map(({ query: { query, page, cursor } }) => [query, page, cursor]), [['B', 1, null], ['B', 1, null]])

  const numbered = createPagedSource(source, { query: 'A' })
  numbered.goToPage(3); void numbered.load(); numbered.cancel()
  assert.deepEqual([numbered.getSnapshot().request.page, numbered.getSnapshot().query], [3, 'A'])
})

test('DOM paged source: an answer that contradicts itself fails for good', async () => {
  const paged = createPagedSource({ read: () => ({ items: [1, 2, 3] }) }, { query: undefined, itemsPerPage: 2 })
  const { status, error } = await paged.load()
  assert.deepEqual([status, error.code, isRetryableError(error)], ['failed', 'invalid-page-answer', false])
})

test('DOM paged source: a failed page can be read again, and a canceled one returns to the page that is shown', async () => {
  let online = true
  const source = letters()
  const paged = createPagedSource({ read: (query) => { if (!online) throw new Error('offline'); return source.read(query) } }, { query: '', itemsPerPage: 3 })
  await paged.load()
  online = false
  paged.goToPage(2); await setImmediate()
  const { content, request } = paged.getSnapshot()
  assert.deepEqual([content.status, content.data.result.items.join(''), request.page], ['failed', 'abc', 2])
  online = true
  await paged.load()
  assert.equal(shownBy(paged)[0], 'def')
  paged.goToPage(3)
  paged.cancel()
  assert.deepEqual([paged.getSnapshot().request.page, paged.getSnapshot().content.status, shownBy(paged)[0]], [2, 'ready', 'def'])
})

test('DOM paged source: a first page that is there from the start is shown and not read', async () => {
  const source = letters()
  const paged = createPagedSource(source, { query: '', itemsPerPage: 3, initial: { items: ['a', 'b', 'c'], nextCursor: 'd' } })
  assert.equal(paged.getSnapshot().content.status, 'ready')
  paged.goToPage(2); await setImmediate()
  assert.deepEqual(source.reads, [[2, 'd']])
  const missing = createPagedSource(source, { query: '', page: 9, initial: { items: [], total: 12 } })
  assert.deepEqual([missing.getSnapshot().content.status, missing.getSnapshot().request.page], ['idle', 2])
})

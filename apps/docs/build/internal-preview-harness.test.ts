import assert from 'node:assert/strict'
import test, { mock } from 'node:test'
import { effectScope } from 'vue'
import {
  createInternalPreviewHarness,
  internalEmptyRows,
  internalLeafRows,
  internalPreviewAccess,
  InternalPreviewError,
  type InternalPreviewRows,
  type InternalPreviewTabularRequest,
} from '../app/utils/internal-preview-harness.ts'

const settle = async () => { for (let turn = 0; turn < 4; turn++) await Promise.resolve() }

function outcome(promise: Promise<unknown>) {
  const state: { status: 'pending' | 'resolved' | 'rejected'; value?: unknown } = { status: 'pending' }
  promise.then(value => { state.status = 'resolved'; state.value = value }, reason => { state.status = 'rejected'; state.value = reason })
  return state
}

const rows = Array.from({ length: 25 }, (_, index) => ({
  kind: 'leaf' as const, id: `row-${index + 1}`, cells: { name: `행 ${index + 1}` },
})) as unknown as InternalPreviewRows

const request = (access: unknown) => ({ access }) as unknown as InternalPreviewTabularRequest

test('the harness answers after the configured delay and counts the request', async context => {
  context.after(() => mock.timers.reset())
  mock.timers.enable({ apis: ['setTimeout'] })
  const harness = createInternalPreviewHarness((value: string) => `${value}: 응답`, { settings: { delayMs: 600 } })
  const pending = outcome(harness.read('목록'))
  await settle()
  assert.equal(pending.status, 'pending')
  assert.deepEqual({ ...harness.counts }, { started: 1, active: 1, succeeded: 0, failed: 0, aborted: 0 })
  mock.timers.tick(599)
  await settle()
  assert.equal(pending.status, 'pending')
  mock.timers.tick(1)
  await settle()
  assert.deepEqual([pending.status, pending.value], ['resolved', '목록: 응답'])
  assert.deepEqual({ ...harness.counts }, { started: 1, active: 0, succeeded: 1, failed: 0, aborted: 0 })
})

test('a request reads its settings when it starts', async context => {
  context.after(() => mock.timers.reset())
  mock.timers.enable({ apis: ['setTimeout'] })
  const harness = createInternalPreviewHarness(() => 'ok', { settings: { delayMs: 100 } })
  const first = outcome(harness.read(1))
  harness.settings.delayMs = 1000
  harness.settings.failure = 'always'
  mock.timers.tick(100)
  await settle()
  assert.deepEqual([first.status, first.value], ['resolved', 'ok'])
})

test('aborting the signal rejects with its reason and stops the timer and the work', async context => {
  context.after(() => mock.timers.reset())
  mock.timers.enable({ apis: ['setTimeout'] })
  let work = 0
  const harness = createInternalPreviewHarness(() => { work += 1; return 'late' }, { settings: { delayMs: 500 } })
  const controller = new AbortController()
  const pending = outcome(harness.read(1, { signal: controller.signal }))
  controller.abort(new DOMException('새 검색어로 바뀌었습니다.', 'AbortError'))
  await settle()
  assert.equal(pending.status, 'rejected')
  assert.equal((pending.value as DOMException).name, 'AbortError')
  mock.timers.runAll()
  await settle()
  assert.equal(work, 0)
  assert.deepEqual({ ...harness.counts }, { started: 1, active: 0, succeeded: 0, failed: 0, aborted: 1 })
  const rejected = outcome(harness.read(2, { signal: controller.signal }))
  await settle()
  assert.equal(rejected.status, 'rejected')
  assert.equal(harness.counts.aborted, 2)
})

test('an abort while the work is still running ignores its late answer', async () => {
  let release!: (value: string) => void
  const harness = createInternalPreviewHarness(() => new Promise<string>(resolve => { release = resolve }))
  const controller = new AbortController()
  const pending = outcome(harness.read(1, { signal: controller.signal }))
  await settle()
  controller.abort()
  release('late')
  await settle()
  assert.equal(pending.status, 'rejected')
  assert.deepEqual({ ...harness.counts }, { started: 1, active: 0, succeeded: 0, failed: 0, aborted: 1 })
})

test('disposing, or stopping the scope that created the harness, aborts waiting requests and rejects later ones', async context => {
  context.after(() => mock.timers.reset())
  mock.timers.enable({ apis: ['setTimeout'] })
  const scope = effectScope()
  const harness = scope.run(() => createInternalPreviewHarness(() => 'ok', { settings: { delayMs: 1000 } }))!
  const pending = outcome(harness.read(1))
  const another = outcome(harness.read(2))
  scope.stop()
  await settle()
  assert.deepEqual([pending.status, another.status], ['rejected', 'rejected'])
  assert.equal(harness.counts.active, 0)
  assert.equal(harness.counts.aborted, 2)
  const later = outcome(harness.read(3))
  await settle()
  assert.equal(later.status, 'rejected')
  harness.dispose()
  mock.timers.runAll()
  await settle()
  assert.equal(harness.counts.succeeded, 0)
})

test('fail-next, fail-every-n and permanent failure produce retryable and non-retryable errors', async () => {
  const harness = createInternalPreviewHarness(() => 'ok')
  harness.failNext()
  const first = outcome(harness.read(1))
  const second = outcome(harness.read(2))
  await settle()
  assert.equal(first.status, 'rejected')
  assert.ok(first.value instanceof InternalPreviewError)
  assert.equal((first.value as InternalPreviewError).retryable, true)
  assert.equal(second.status, 'resolved')

  harness.failNext('permanent')
  const permanent = outcome(harness.read(3))
  await settle()
  assert.equal((permanent.value as InternalPreviewError).retryable, false)
  assert.equal(harness.settings.failureKind, 'permanent')

  harness.reset()
  harness.settings.failure = 'every'
  harness.settings.failureEvery = 3
  const answers = [harness.read(1), harness.read(2), harness.read(3), harness.read(4), harness.read(5), harness.read(6)].map(outcome)
  await settle()
  assert.deepEqual(answers.map(answer => answer.status), ['resolved', 'resolved', 'rejected', 'resolved', 'resolved', 'rejected'])

  harness.settings.failure = 'always'
  const forever = [outcome(harness.read(7)), outcome(harness.read(8))]
  await settle()
  assert.deepEqual(forever.map(answer => answer.status), ['rejected', 'rejected'])
  assert.deepEqual({ ...harness.counts }, { started: 8, active: 0, succeeded: 4, failed: 4, aborted: 0 })
})

test('a fail-next request aborted before it answers leaves the failure for the next request', async context => {
  context.after(() => mock.timers.reset())
  mock.timers.enable({ apis: ['setTimeout'] })
  const harness = createInternalPreviewHarness(() => 'ok', { settings: { delayMs: 500 } })
  harness.failNext()
  const controller = new AbortController()
  const canceled = outcome(harness.read(1, { signal: controller.signal }))
  // A request that starts while the first one holds the failure answers normally.
  const meanwhile = outcome(harness.read(2))
  controller.abort()
  mock.timers.tick(500)
  await settle()
  assert.equal(canceled.status, 'rejected')
  assert.equal(meanwhile.status, 'resolved')
  assert.equal(harness.settings.failure, 'next')

  const failing = outcome(harness.read(3))
  mock.timers.tick(500)
  await settle()
  assert.equal(failing.status, 'rejected')
  assert.ok(failing.value instanceof InternalPreviewError)
  assert.equal(harness.settings.failure, 'off')

  const normal = outcome(harness.read(4))
  mock.timers.tick(500)
  await settle()
  assert.deepEqual([normal.status, normal.value], ['resolved', 'ok'])
  assert.deepEqual({ ...harness.counts }, { started: 4, active: 0, succeeded: 2, failed: 1, aborted: 1 })
})

test('fail-next armed again while an earlier holder waits fails one more request', async context => {
  context.after(() => mock.timers.reset())
  mock.timers.enable({ apis: ['setTimeout'] })
  const harness = createInternalPreviewHarness(() => 'ok', { settings: { delayMs: 500 } })
  harness.failNext()
  const first = outcome(harness.read(1))
  harness.failNext()
  const second = outcome(harness.read(2))
  const third = outcome(harness.read(3))
  mock.timers.tick(500)
  await settle()
  assert.deepEqual([first.status, second.status, third.status], ['rejected', 'rejected', 'resolved'])
  assert.equal(harness.settings.failure, 'off')
})

test('an error thrown by the work is counted as a failure and passed through', async () => {
  const harness = createInternalPreviewHarness(() => { throw new Error('저장소 오류') })
  const pending = outcome(harness.read(1))
  await settle()
  assert.equal(pending.status, 'rejected')
  assert.equal((pending.value as Error).message, '저장소 오류')
  assert.equal(harness.counts.failed, 1)
})

test('the empty mode empties a Tabular source result and accepts a custom emptier', async () => {
  const harness = createInternalPreviewHarness(() => ({ rows, matchingLeafCount: 25, visibleRowCount: 25 }))
  harness.settings.empty = true
  const empty = outcome(harness.read(1))
  await settle()
  assert.deepEqual(empty.value, { rows: [], matchingLeafCount: 0, visibleRowCount: 0 })

  const custom = createInternalPreviewHarness(() => ({ items: [1, 2] }), { empty: () => ({ items: [] }), settings: { empty: true } })
  const answer = outcome(custom.read(1))
  await settle()
  assert.deepEqual(answer.value, { items: [] })

  assert.equal(internalEmptyRows(undefined, 'text'), 'text')
  assert.deepEqual(internalEmptyRows(undefined, { rows, pageInfo: { hasNextPage: true } }),
    { rows: [], matchingLeafCount: 0, visibleRowCount: 0, pageInfo: { hasNextPage: false } })
  assert.deepEqual(internalEmptyRows(undefined, { rows, matchingLeafCount: 'unknown', visibleRowCount: 'unknown', pageInfo: { hasNextPage: true } }),
    { rows: [], matchingLeafCount: 'unknown', visibleRowCount: 'unknown', pageInfo: { hasNextPage: false } })
})

test('reset restores the initial settings and zeroes the counters but not the waiting requests', async context => {
  context.after(() => mock.timers.reset())
  mock.timers.enable({ apis: ['setTimeout'] })
  const harness = createInternalPreviewHarness(() => 'ok', { settings: { delayMs: 50 } })
  harness.settings.delayMs = 900
  harness.settings.empty = true
  const waiting = outcome(harness.read(1))
  harness.reset()
  assert.equal(harness.settings.delayMs, 50)
  assert.equal(harness.settings.empty, false)
  assert.deepEqual({ ...harness.counts }, { started: 0, active: 1, succeeded: 0, failed: 0, aborted: 0 })
  mock.timers.tick(900)
  await settle()
  assert.equal(waiting.status, 'resolved')
  assert.deepEqual({ ...harness.counts }, { started: 0, active: 0, succeeded: 1, failed: 0, aborted: 0 })
})

test('leaf rows carry the record id and fields', () => {
  assert.deepEqual(internalLeafRows([{ id: 'a', name: '가', count: 2 } as { id: string }]), [{ kind: 'leaf', id: 'a', cells: { id: 'a', name: '가', count: 2 } }])
})

test('access helper pages with a known total, an unknown total and cursors, and reads windows and exports', () => {
  const page = (number: number, cursor: string | null = null) => request({ kind: 'page', page: number, itemsPerPage: 10, cursor })
  const known = internalPreviewAccess(rows, page(3))
  assert.deepEqual([known.rows.map(row => row.id), known.visibleRowCount, known.matchingLeafCount, known.pageInfo],
    [['row-21', 'row-22', 'row-23', 'row-24', 'row-25'], 25, 25, undefined])

  const unknown = internalPreviewAccess(rows, page(1), { total: 'unknown' })
  assert.deepEqual([unknown.visibleRowCount, unknown.pageInfo], ['unknown', { hasNextPage: true }])
  assert.deepEqual(internalPreviewAccess(rows, page(3), { total: 'unknown' }).pageInfo, { hasNextPage: false })

  const cursors = { total: 'unknown', cursors: true } as const
  const middle = internalPreviewAccess(rows, page(2), cursors)
  assert.deepEqual(middle.pageInfo, { hasNextPage: true, nextCursor: 'at:20', previousCursor: 'at:0' })
  const last = internalPreviewAccess(rows, page(3, 'at:20'), cursors)
  assert.deepEqual([last.rows.length, last.pageInfo], [5, { hasNextPage: false, nextCursor: null, previousCursor: 'at:10' }])
  assert.throws(() => internalPreviewAccess(rows, page(2, 'broken'), cursors), RangeError)

  const window = internalPreviewAccess(rows, request({ kind: 'window', start: 20, count: 10 }), { total: 'unknown' })
  assert.deepEqual([window.rows.length, window.visibleRowCount], [5, 'unknown'])
  const exported = internalPreviewAccess(rows, request({ kind: 'rows', rowIDs: ['row-2', 'row-9'] }))
  assert.deepEqual(exported.rows.map(row => row.id), ['row-2', 'row-9'])
})

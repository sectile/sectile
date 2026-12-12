import assert from 'node:assert/strict'
import test from 'node:test'
import { Window } from 'happy-dom'
import { createDataTable } from '../.verification-dist/tabular/data-table.js'
import { createDataGrid } from '../.verification-dist/tabular/data-grid.js'
import { connectTabularSource } from '../.verification-dist/tabular/source.js'
import { createTabularViewResponse } from '@sectile/tabular/source'

const columns = [{ id: 'name', label: 'Name', capabilities: ['filter'] }]
const rows = [{ kind: 'leaf', id: 'a', cells: { name: 'Alpha' } }, { kind: 'leaf', id: 'b', cells: { name: 'Beta' } }]
const respond = (request, answered = rows) => createTabularViewResponse(request, { columns, rows: answered })
const tick = () => new Promise((resolve) => setImmediate(resolve))
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** Counts the timers and controllers the executor holds at once. Native time stays real. */
function instrument(t) {
  const timers = new Set()
  const stats = { peakTimers: 0, controllers: [], get liveTimers() { return timers.size } }
  const setTimeoutNative = globalThis.setTimeout
  const clearTimeoutNative = globalThis.clearTimeout
  t.mock.method(globalThis, 'setTimeout', (callback, delay, ...args) => {
    const handle = setTimeoutNative(() => { timers.delete(handle); callback(...args) }, delay)
    timers.add(handle)
    stats.peakTimers = Math.max(stats.peakTimers, timers.size)
    return handle
  })
  t.mock.method(globalThis, 'clearTimeout', (handle) => { timers.delete(handle); clearTimeoutNative(handle) })
  const NativeController = globalThis.AbortController
  t.mock.method(globalThis, 'AbortController', class extends NativeController {
    constructor() { super(); stats.controllers.push(this) }
  })
  return stats
}

function setup(create = createDataTable, options = {}) {
  const window = new Window()
  const { document } = window
  const element = document.createElement(create === createDataTable ? 'table' : 'div')
  document.body.append(element)
  const connection = create === createDataTable ? create({ columns, table: element, ...options }) : create({ columns, root: element, ...options })
  return { window, document, element, connection, status: () => element.getAttribute('data-state') }
}

for (const create of [createDataTable, createDataGrid]) {
  const name = create === createDataTable ? 'DataTable' : 'DataGrid'

  test(`DOM source ${name}: the root projects the status and is busy only while loading`, async (t) => {
    const stats = instrument(t)
    const { window, element, connection, status } = setup(create)
    let release
    const source = connectTabularSource(connection, (request) => new Promise((resolve) => { release = () => resolve(respond(request)) }), { timeoutMs: 1000 })
    try {
      connection.requestView()
      assert.equal(status(), 'loading-initial')
      assert.equal(element.getAttribute('aria-busy'), 'true')
      await tick()
      release()
      await tick()
      assert.equal(status(), 'ready')
      assert.equal(element.hasAttribute('aria-busy'), false)
      assert.equal(stats.liveTimers, 0, 'settling releases the timeout')

      source.reload()
      assert.equal(status(), 'refetching')
      assert.equal(element.getAttribute('aria-busy'), 'true', 'a refetch is busy even though stale rows stay')
      await tick()
      release()
      await tick()
      assert.equal(status(), 'ready')
    } finally { source.dispose(); connection.disconnect(); await window.happyDOM.close() }
    assert.equal(element.hasAttribute('data-state'), false, 'disconnecting removes the projection')
  })

  test(`DOM source ${name}: a rejection fails the request, keeps the view and retry recovers`, async (t) => {
    const stats = instrument(t)
    const { window, connection, status } = setup(create)
    const errors = []
    let fail = false
    const source = connectTabularSource(connection, (request) => {
      if (fail) throw new Error('down')
      return respond(request)
    }, { timeoutMs: 1000, onError: (error) => errors.push(error) })
    try {
      connection.requestView()
      await tick()
      assert.equal(status(), 'ready')
      fail = true
      source.reload()
      await tick()
      assert.equal(status(), 'error-refetch')
      assert.deepEqual(errors.map((error) => error.message), ['down'])
      const snapshot = connection.getSnapshot()
      const state = (snapshot.tabular ?? snapshot).state
      assert.equal(state.requestState.kind, 'failed')
      assert.equal(state.acceptedViewState.view.rows.length, 2)
      assert.equal(stats.liveTimers, 0)
      fail = false
      source.reload()
      await tick()
      assert.equal(status(), 'ready')
    } finally { source.dispose(); connection.disconnect(); await window.happyDOM.close() }
  })

  test(`DOM source ${name}: a rejection marked retryable false, or a malformed response, is not retryable`, async (t) => {
    instrument(t)
    const { window, connection } = setup(create)
    const errors = []
    let mode = 'fatal'
    const source = connectTabularSource(connection, (request) => {
      if (mode === 'fatal') throw Object.assign(new Error('gone'), { retryable: false })
      return { ...respond(request), requestID: request.requestID + 100 }
    }, { onError: (error) => errors.push(error) })
    const failure = () => {
      const snapshot = connection.getSnapshot()
      return (snapshot.tabular ?? snapshot).state.requestState
    }
    try {
      connection.requestView()
      await tick()
      assert.equal(failure().kind, 'failed')
      assert.equal(failure().retryable, false)
      mode = 'malformed'
      source.reload()
      await tick()
      assert.equal(failure().kind, 'failed')
      assert.equal(failure().retryable, false, 'a response Tabular rejects would fail the same way again')
      assert.equal(errors.length, 2)
    } finally { source.dispose(); connection.disconnect(); await window.happyDOM.close() }
  })

  test(`DOM source ${name}: a request the table ended itself neither reports an error nor times out later`, async (t) => {
    const stats = instrument(t)
    const { window, connection } = setup(create)
    const errors = []
    const source = connectTabularSource(connection, () => new Promise(() => {}), { timeoutMs: 30, onError: (error) => errors.push(error) })
    try {
      connection.requestView()
      await tick()
      const snapshot = connection.getSnapshot()
      assert.equal(connection.abandonRequest((snapshot.tabular ?? snapshot).state.requestState.pendingRequest.requestID).ok, true)
      await sleep(80)
      assert.deepEqual(errors, [], 'nothing failed after the table abandoned the request')
      assert.equal(stats.liveTimers, 0)
    } finally { source.dispose(); connection.disconnect(); await window.happyDOM.close() }
  })

  test(`DOM source ${name}: a request past timeoutMs aborts and fails with a retryable TimeoutError`, async (t) => {
    const stats = instrument(t)
    const { window, connection, status } = setup(create)
    const errors = []
    let seen
    const source = connectTabularSource(connection, (_request, { signal }) => new Promise((_resolve, reject) => {
      seen = signal
      signal.addEventListener('abort', () => reject(signal.reason))
    }), { timeoutMs: 20, onError: (error) => errors.push(error) })
    try {
      connection.requestView()
      await tick()
      assert.equal(stats.liveTimers, 1)
      await sleep(60)
      assert.equal(status(), 'error-initial')
      assert.equal(errors.length, 1, 'the abort rejection after the timeout is not reported again')
      assert.equal(errors[0].name, 'TimeoutError')
      assert.equal(seen.aborted, true)
      const snapshot = connection.getSnapshot()
      assert.equal((snapshot.tabular ?? snapshot).state.requestState.retryable, true)
      assert.equal(stats.liveTimers, 0)
    } finally { source.dispose(); connection.disconnect(); await window.happyDOM.close() }
  })

  test(`DOM source ${name}: cancel aborts the work, keeps the accepted view and drops the late answer`, async (t) => {
    const stats = instrument(t)
    const { window, connection, status } = setup(create)
    let release
    let signalOf
    let first = true
    const source = connectTabularSource(connection, (request, { signal }) => {
      if (first) { first = false; return respond(request) }
      signalOf = signal
      return new Promise((resolve) => { release = () => resolve(respond(request, rows.slice(0, 1))) })
    }, { timeoutMs: 1000 })
    try {
      connection.requestView()
      await tick()
      source.reload()
      await tick()
      assert.equal(stats.liveTimers, 1)
      source.cancel()
      assert.equal(signalOf.aborted, true)
      assert.equal(stats.liveTimers, 0)
      assert.equal(status(), 'stale')
      release()
      await tick()
      assert.equal(status(), 'stale', 'a canceled request does not update the view')
      const snapshot = connection.getSnapshot()
      assert.equal((snapshot.tabular ?? snapshot).state.acceptedViewState.view.rows.length, 2)
      source.cancel()
    } finally { source.dispose(); connection.disconnect(); await window.happyDOM.close() }
  })

  test(`DOM source ${name}: a newer request supersedes the older one and at most one timer exists`, async (t) => {
    const stats = instrument(t)
    const { window, connection, status } = setup(create)
    const releases = []
    const signals = []
    const source = connectTabularSource(connection, (request, { signal }) => new Promise((resolve) => {
      signals.push(signal)
      releases.push(() => resolve(respond(request, rows.slice(0, releases.length))))
    }), { timeoutMs: 1000 })
    try {
      connection.requestView()
      await tick()
      source.reload()
      source.reload()
      await tick()
      assert.equal(stats.peakTimers, 1)
      assert.equal(releases.length, 2, 'the request superseded before it began never reached the resolver')
      assert.equal(signals[0].aborted, true)
      assert.equal(signals[1].aborted, false)
      releases[0]()
      await tick()
      assert.equal(status(), 'loading-initial', 'the superseded answer is dropped')
      releases[1]()
      await tick()
      assert.equal(status(), 'ready')
      assert.equal(stats.liveTimers, 0)
    } finally { source.dispose(); connection.disconnect(); await window.happyDOM.close() }
  })

  test(`DOM source ${name}: replaceResolver cancels the pending request and answers later ones`, async (t) => {
    const stats = instrument(t)
    const { window, connection, status } = setup(create)
    let firstSignal
    const source = connectTabularSource(connection, (_request, { signal }) => { firstSignal = signal; return new Promise(() => {}) }, { timeoutMs: 1000 })
    try {
      connection.requestView()
      await tick()
      source.replaceResolver((request) => respond(request))
      assert.equal(firstSignal.aborted, true)
      assert.equal(stats.liveTimers, 0)
      source.reload()
      await tick()
      assert.equal(status(), 'ready')
    } finally { source.dispose(); connection.disconnect(); await window.happyDOM.close() }
  })

  test(`DOM source ${name}: dispose leaves no timer or controller work and drops late answers`, async (t) => {
    const stats = instrument(t)
    const { window, connection, status } = setup(create)
    let release
    let signalOf
    const source = connectTabularSource(connection, (request, { signal }) => {
      signalOf = signal
      return new Promise((resolve) => { release = () => resolve(respond(request)) })
    }, { timeoutMs: 1000 })
    try {
      connection.requestView()
      await tick()
      assert.equal(stats.liveTimers, 1)
      source.dispose()
      assert.equal(stats.liveTimers, 0)
      assert.equal(signalOf.aborted, true)
      assert.ok(stats.controllers.every((controller) => controller.signal.aborted))
      source.dispose()
      release()
      await tick()
      assert.notEqual(status(), 'ready', 'a disposed executor does not synchronize')
      assert.doesNotThrow(() => connectTabularSource(connection, (request) => respond(request)).dispose(), 'the attachment is free again')
    } finally { connection.disconnect(); await window.happyDOM.close() }
  })

  test(`DOM source ${name}: invalid timeouts and a second executor fail loudly`, async () => {
    const { window, connection } = setup(create)
    const source = connectTabularSource(connection, (request) => respond(request))
    try {
      for (const timeoutMs of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
        assert.throws(() => connectTabularSource(connection, (request) => respond(request), { timeoutMs }), TypeError)
      }
      assert.throws(() => connectTabularSource(connection, (request) => respond(request)), TypeError)
    } finally { source.dispose(); connection.disconnect(); await window.happyDOM.close() }
  })

  test(`DOM source ${name}: the live region coalesces a burst and leaves nothing after disconnect`, async (t) => {
    const stats = instrument(t)
    const messages = []
    const { window, element, connection } = setup(create, {
      liveRegion: { throttleMs: 15, message: (announcement) => { messages.push(announcement.status); return `${announcement.status}:${announcement.loadedRowCount}` } },
    })
    const region = element.nextElementSibling
    assert.equal(region.getAttribute('role'), 'status')
    assert.equal(region.getAttribute('aria-live'), 'polite')
    const source = connectTabularSource(connection, (request) => respond(request))
    try {
      connection.requestView()
      await tick()
      source.reload()
      await tick()
      source.reload()
      await tick()
      assert.equal(region.textContent, '', 'the throttle has not elapsed')
      assert.equal(stats.liveTimers, 1, 'one throttle timer')
      await sleep(40)
      assert.equal(region.textContent, 'ready:2')
      assert.equal(stats.liveTimers, 0)
      assert.deepEqual(messages, ['ready'], 'an unchanged view is not announced again')

      source.cancel()
      connection.requestView()
      await tick()
      connection.requestView()
      source.dispose()
    } finally {
      connection.disconnect()
      assert.equal(element.nextElementSibling, null, 'the region leaves with the connection')
      assert.equal(stats.liveTimers, 0)
      await window.happyDOM.close()
    }
  })

  test(`DOM source ${name}: a pending announcement does not outlive disconnect`, async (t) => {
    const stats = instrument(t)
    const { window, element, connection } = setup(create, { liveRegion: { throttleMs: 15, message: () => 'ready' } })
    const region = element.nextElementSibling
    const source = connectTabularSource(connection, (request) => respond(request))
    try {
      connection.requestView()
      await tick()
      assert.equal(stats.liveTimers, 1)
    } finally {
      source.dispose()
      connection.disconnect()
      assert.equal(stats.liveTimers, 0)
      await sleep(30)
      assert.equal(region.textContent, '', 'a late timer writes nothing')
      await window.happyDOM.close()
    }
  })

  test(`DOM source ${name}: no liveRegion option means no region and no timer`, async (t) => {
    const stats = instrument(t)
    const { window, element, connection } = setup(create)
    const source = connectTabularSource(connection, (request) => respond(request))
    try {
      connection.requestView()
      await tick()
      assert.equal(element.nextElementSibling, null)
      assert.equal(stats.peakTimers, 0)
    } finally { source.dispose(); connection.disconnect(); await window.happyDOM.close() }
  })
}

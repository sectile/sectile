import assert from 'node:assert/strict'
import test from 'node:test'
import { createSSRApp, effectScope, h, watch } from 'vue'
import { Drawer, DrawerContent, DrawerTitle, DrawerTrigger, Sheet, SheetContent, SheetTitle, SheetTrigger, useOverlay } from '@sectile/opus'
import { renderToString } from 'vue/server-renderer'
import { overlayRuntime } from '../dist/components/overlay/overlay.controller.js'
import { renderedElements } from './rendered.markup.mjs'

test('a nested Sheet owns its parts and renders its own layout', async () => {
  const warnings = []
  function renderApp(app) {
    app.config.warnHandler = message => warnings.push(message)
    return renderToString(app)
  }
  function render(trigger) {
    return renderApp(createSSRApp({
      render: () => h(Drawer, { defaultOpen: true }, () => h(DrawerContent, null, () => [
        h(DrawerTitle, null, () => 'Outer panel'),
        h(Sheet, { defaultOpen: true }, () => [
          h(trigger, null, () => 'Open sheet'),
          h(SheetContent, { size: 'sm', block: true }, () => h(SheetTitle, null, () => 'Inner sheet')),
        ]),
      ])),
    }))
  }
  const html = await render(SheetTrigger)
  const elements = renderedElements(html)
  const outer = elements.find(({ attrs }) => attrs.get('class')?.split(' ').includes('opus-drawer-panel'))
  const inner = elements.find(({ attrs }) => attrs.get('class')?.split(' ').includes('opus-sheet-panel'))
  assert.ok(outer && inner)
  assert.equal(inner.attrs.get('data-size'), 'sm')
  assert.equal(inner.attrs.get('data-block'), 'true')
  assert.match(html, /Open sheet/)
  assert.match(html, /Inner sheet/)
  assert.deepEqual(warnings, [])
  // Drawer and Sheet share the drawer scope, so the nearest root owns either trigger.
  assert.equal(DrawerTrigger, SheetTrigger)
  await assert.rejects(renderApp(createSSRApp({ render: () => h(DrawerTrigger) })), /Trigger must be used inside drawer Root/)
  assert.ok(warnings.some(message => message.startsWith('Unhandled error during execution of setup function')))
})

test('requests coalesce by key, replace only preparation, and retain data until exit', async () => {
  const loads = []
  const controller = useOverlay({
    key: input => input.id,
    load: (input, { signal }) => new Promise(resolve => loads.push({ input, signal, resolve })),
  })
  const runtime = controller[overlayRuntime]
  const port = { available: () => true, presented: () => true }
  const detach = runtime.attach(port)
  const sourceA = { id: Symbol('first') }
  const sourceB = { id: Symbol('second') }

  const first = controller.requestOpen({ id: 'A' })
  const latest = controller.requestOpen({ id: 'B' }, sourceA)
  assert.equal(controller.requestOpen({ id: 'B' }, sourceB), latest)
  assert.equal(loads.length, 2)
  assert.equal(loads[0].signal.aborted, true)
  assert.deepEqual(await first, { status: 'canceled' })
  assert.equal(controller.open.value, false)
  assert.equal(runtime.feedback.value.source, sourceA)
  loads[0].resolve('outdated')
  loads[1].resolve('prepared')
  assert.deepEqual(await latest, { status: 'accepted', data: 'prepared' })
  assert.deepEqual(runtime.view.value, { open: true, ready: true, data: 'prepared', source: sourceA })
  assert.deepEqual(await controller.requestOpen({ id: 'A' }), { status: 'busy' })

  const closing = controller.close()
  assert.equal(controller.close(), closing)
  assert.equal(runtime.view.value.data, 'prepared')
  runtime.afterClose(port)
  await closing
  assert.equal(runtime.view.value.ready, false)
  detach()
})

test('a request during the exit prepares at once and opens after one closed render', async () => {
  const loads = []
  const controller = useOverlay({ load: (input, { signal }) => new Promise((resolve, reject) => loads.push({ input, signal, resolve, reject })) })
  const runtime = controller[overlayRuntime]
  let available = true
  const port = { available: () => available, presented: () => true }
  const detach = runtime.attach(port)
  const opened = controller.requestOpen('A')
  loads[0].resolve('first'); await opened
  const seen = []
  const stop = watch(runtime.view, view => seen.push([view.open, view.ready, view.data]), { flush: 'sync' })

  // The key of the leaving panel does not count, and its opener may be inert until the exit has finished.
  let closing = controller.close()
  available = false
  const waiting = controller.requestOpen('A'), joined = controller.requestOpen('A')
  assert.equal(joined, waiting)
  assert.equal(loads.length, 2)
  assert.equal(controller.pending.value, true)
  loads[1].resolve('again'); await flush()
  assert.equal(controller.open.value, false)
  assert.equal(controller.pending.value, true, 'the feedback lasts until the panel opens')

  // Another key replaces the waiting one although its data is ready.
  const replacing = controller.requestOpen('B')
  assert.deepEqual(await waiting, { status: 'canceled' })
  loads[2].resolve('second'); await flush()
  available = true
  runtime.afterClose(port); await closing
  assert.deepEqual(await replacing, { status: 'accepted', data: 'second' })
  assert.deepEqual(seen, [[false, true, 'first'], [false, false, undefined], [true, true, 'second']])
  assert.equal(controller.pending.value, false)

  // `close()` drops what waits and resolves with the running exit.
  closing = controller.close()
  const dropped = controller.requestOpen('C')
  assert.equal(controller.close(), closing)
  assert.deepEqual(await dropped, { status: 'canceled' })
  assert.equal(loads[3].signal.aborted, true)
  assert.equal(controller.pending.value, false)
  runtime.afterClose(port); await closing; await flush()
  assert.equal(controller.open.value, false)

  // A failure during the exit is reported, and an opener that is gone afterwards refuses the opening.
  loads.length = 0
  let next = controller.requestOpen('D'); loads[0].resolve('fourth'); await next
  closing = controller.close()
  next = controller.requestOpen('E'); loads[1].reject(new Error('offline'))
  assert.equal((await next).status, 'failed')
  assert.equal(controller.error.value.message, 'offline')
  next = controller.requestOpen('F'); loads[2].resolve('sixth')
  available = false
  runtime.afterClose(port); await closing
  assert.deepEqual(await next, { status: 'canceled' })
  assert.equal(controller.open.value, false)
  stop(); detach()
})

test('a release of the root during the exit cancels a waiting request', async () => {
  const { controller, detach } = await openedController()
  void controller.close()
  const waiting = controller.requestOpen('next')
  detach()
  assert.deepEqual(await waiting, { status: 'canceled' })
  assert.equal(controller.open.value, false)
})

test('a synchronous close at commit and a disappearing display cancel the request', async () => {
  const owner = effectScope()
  let available = true
  let resolve
  const controller = owner.run(() => useOverlay({ load: () => new Promise(ready => { resolve = ready }) }))
  const runtime = controller[overlayRuntime]
  const port = { available: () => available, presented: () => false }
  assert.deepEqual(await controller.requestOpen(), { status: 'unavailable' })
  runtime.attach(port)
  const stop = watch(controller.open, open => { if (open) void controller.close() }, { flush: 'sync' })
  const interrupted = controller.requestOpen()
  resolve(undefined)
  assert.deepEqual(await interrupted, { status: 'canceled' })
  assert.equal(runtime.view.value.ready, false)
  stop()

  const removed = controller.requestOpen()
  available = false
  runtime.availabilityChanged(port)
  resolve('too late')
  assert.deepEqual(await removed, { status: 'canceled' })
  assert.equal(controller.pending.value, false)
  owner.stop()
})

test('an input error subscriber can start a new request without losing its pending feedback', async () => {
  const error = new Error('invalid key')
  let resolve
  const controller = useOverlay({
    key(input) { if (input === 'invalid') throw error; return input },
    load: () => new Promise(ready => { resolve = ready }),
  })
  const detach = controller[overlayRuntime].attach({ available: () => true, presented: () => false })
  let replacement
  const stop = watch(controller.error, cause => {
    if (cause) replacement = controller.requestOpen('valid')
  }, { flush: 'sync' })

  assert.deepEqual(await controller.requestOpen('invalid'), { status: 'failed', error })
  assert.ok(replacement)
  assert.equal(controller.pending.value, true)
  assert.equal(controller.error.value, undefined)
  resolve('prepared')
  assert.deepEqual(await replacement, { status: 'accepted', data: 'prepared' })
  stop()
  detach()
})

test('disposing the overlay while resolving a key prevents the load', async () => {
  const scope = effectScope()
  let loads = 0
  const controller = scope.run(() => useOverlay({
    load: () => { loads++ },
    key(input) { scope.stop(); return input },
  }))
  controller[overlayRuntime].attach({ available: () => true, presented: () => false })

  assert.deepEqual(await controller.requestOpen('query'), { status: 'canceled' })
  assert.equal(loads, 0)
  assert.equal(controller.pending.value, false)
})

test('an overlay without load opens with its input as data, and its trigger needs no input', async () => {
  const warn = console.warn
  const warnings = []
  console.warn = message => warnings.push(message)
  try {
    const controller = useOverlay()
    const runtime = controller[overlayRuntime]
    const port = { available: () => true, presented: () => false }
    const detach = runtime.attach(port)
    assert.deepEqual(await controller.requestOpen('note'), { status: 'accepted', data: 'note' })
    assert.deepEqual(runtime.view.value.data, 'note')
    await controller.close()
    assert.deepEqual(await runtime.trigger.invoke(), { status: 'accepted', data: undefined })
    assert.equal(controller.open.value, true)
    detach()

    for (const options of [{ load: id => id }, { key: id => id }]) {
      const typed = useOverlay(options)
      const detachTyped = typed[overlayRuntime].attach(port)
      assert.deepEqual(await typed[overlayRuntime].trigger.invoke(), { status: 'unavailable' })
      detachTyped()
    }
    assert.equal(warnings.length, 2, 'overlays that read an input still ask for triggerInput')
  } finally {
    console.warn = warn
  }
})

function deferredWork() {
  const runs = []
  const work = (input, { signal }) => new Promise((resolve, reject) => runs.push({ input, signal, resolve, reject }))
  return { runs, work }
}

async function openedController(scope, presented = true) {
  const controller = (scope ?? effectScope()).run(() => useOverlay({ load: input => input }))
  const runtime = controller[overlayRuntime]
  const port = { available: () => true, presented: () => presented }
  const detach = runtime.attach(port)
  assert.deepEqual(await controller.requestOpen('draft'), { status: 'accepted', data: 'draft' })
  return { controller, runtime, port, detach }
}

const flush = () => new Promise(resolve => setTimeout(resolve, 0))

test('closeAfter keeps the overlay open while work runs and resolves after the exit finishes', async () => {
  const { runs, work } = deferredWork()
  const { controller, runtime, port, detach } = await openedController()

  assert.deepEqual(await useOverlay({ load: () => 1 }).closeAfter(work, 'none'), { status: 'unavailable' })
  const saving = controller.closeAfter(work, 'saved text')
  assert.equal(runs[0].input, 'saved text')
  assert.equal(controller.pending.value, true)
  assert.equal(runtime.settling.value, true)
  assert.equal(controller.open.value, true)
  assert.deepEqual(await controller.closeAfter(work, 'again'), { status: 'busy' })
  assert.deepEqual(await controller.requestOpen('other'), { status: 'busy' })

  let settled = false
  void saving.then(() => { settled = true })
  runs[0].resolve('stored')
  await flush()
  // The exit motion is running: dismissal is no longer refused, but the work is still pending.
  assert.equal(controller.open.value, false)
  assert.equal(runtime.settling.value, false)
  assert.equal(controller.pending.value, true)
  assert.equal(settled, false)
  const reopening = controller.requestOpen('draft')
  assert.deepEqual(await controller.closeAfter(work, 'during exit'), { status: 'busy' })
  runtime.afterClose(port)
  assert.deepEqual(await saving, { status: 'accepted', data: 'stored' })
  assert.deepEqual(await reopening, { status: 'accepted', data: 'draft' })
  assert.equal(controller.pending.value, false)
  detach()
})

test('closeAfter resolves at once when the overlay has no exit to wait for', async () => {
  const { controller, detach } = await openedController(undefined, false)
  assert.deepEqual(await controller.closeAfter(input => input.toUpperCase(), 'done'), { status: 'accepted', data: 'DONE' })
  assert.equal(controller.open.value, false)
  assert.equal(controller.pending.value, false)
  detach()
})

test('a synchronous pending subscriber cannot start new work while close cancels closeAfter', async () => {
  const { runs, work } = deferredWork()
  const { controller, runtime, port, detach } = await openedController()
  const restarts = []
  const stop = watch(controller.pending, pending => {
    if (!pending) restarts.push(controller.closeAfter(work))
  }, { flush: 'sync' })

  const saving = controller.closeAfter(work)
  assert.equal(runs[0].input, undefined)
  const closing = controller.close()
  assert.deepEqual(await saving, { status: 'canceled' })
  assert.equal(runs.length, 1)
  assert.deepEqual(await Promise.all(restarts), [{ status: 'busy' }])
  runtime.afterClose(port)
  await closing
  stop()
  detach()
})

test('a failed closeAfter stays open with its error and a later attempt clears it', async () => {
  const { runs, work } = deferredWork()
  const { controller, runtime, port, detach } = await openedController()
  const cause = new Error('save failed')

  const failing = controller.closeAfter(work, 'first')
  runs[0].reject(cause)
  assert.deepEqual(await failing, { status: 'failed', error: cause })
  assert.equal(controller.open.value, true)
  assert.equal(controller.error.value, cause)
  assert.equal(controller.pending.value, false)
  assert.equal(runtime.settling.value, false)
  assert.equal(runtime.feedback.value, undefined)

  const retry = controller.closeAfter(work, 'second')
  assert.equal(controller.error.value, undefined)
  runs[1].resolve('ok')
  await flush()
  assert.equal(controller.open.value, false)
  runtime.afterClose(port)
  assert.deepEqual(await retry, { status: 'accepted', data: 'ok' })
  detach()
})

test('close and disposal cancel closeAfter work, and disposal during the exit still accepts', async () => {
  const { runs, work } = deferredWork()
  const { controller, runtime, port } = await openedController()

  const canceled = controller.closeAfter(work, 'draft')
  const closing = controller.close()
  assert.equal(runs[0].signal.aborted, true)
  assert.deepEqual(await canceled, { status: 'canceled' })
  assert.equal(controller.pending.value, false)
  runs[0].resolve('too late')
  runtime.afterClose(port)
  await closing

  const scope = effectScope()
  const disposed = await openedController(scope)
  const removed = disposed.controller.closeAfter(work, 'draft')
  scope.stop()
  assert.equal(runs[1].signal.aborted, true)
  assert.deepEqual(await removed, { status: 'canceled' })
  assert.equal(disposed.controller.open.value, false)

  const exiting = effectScope()
  const unmounted = await openedController(exiting)
  const saving = unmounted.controller.closeAfter(work, 'draft')
  runs[2].resolve('stored')
  await flush()
  assert.equal(unmounted.controller.open.value, false)
  exiting.stop()
  assert.deepEqual(await saving, { status: 'accepted', data: 'stored' })
  assert.equal(unmounted.controller.pending.value, false)
})
